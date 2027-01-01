#!/usr/bin/env bash
# Pušta SVE migracije redom u praznu bazu, provjerava prava i nalaz provjera_servera.sql.
# Veza: PGHOST/PGPORT/PGUSER. Sa --upisi osvježi otiske funkcija u provjera_servera.sql
# (obavezno poslije svake nove migracije koja mijenja funkciju).
set -euo pipefail
cd "$(dirname "$0")/../.."
BAZA=sve_migracije; P="psql -v ON_ERROR_STOP=1 -q"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
$P -d template1 -c "drop database if exists $BAZA" -c "create database $BAZA" -c "alter database $BAZA set search_path = public, extensions" -c "set client_min_messages=error" 2>/dev/null
$P -d $BAZA -f tests/sql/osnova-baze.sql >/dev/null 2>&1 || { echo 'osnova-baze.sql ne prolazi'; $P -d $BAZA -f tests/sql/osnova-baze.sql; }
for f in supabase/migrations/*.sql; do
  sed -E 's/create extension if not exists (pg_net|pg_cron)[^;]*;//I' "$f" > "$T/x.sql"   # postoje samo na Supabase-u
  $P -d $BAZA -1 -f "$T/x.sql" >"$T/log" 2>&1 || { echo "PALA MIGRACIJA $(basename "$f")"; cat "$T/log"; exit 1; }
done
# Zadnja migracija se mora moći pokrenuti opet
$P -d $BAZA -1 -f "$(ls supabase/migrations/*.sql | tail -1)" >/dev/null 2>&1
$P -d $BAZA -At -F '|' -c "select p.proname, md5(regexp_replace(string_agg(p.prosrc,'' order by p.oid::regprocedure::text),'\s+','','g')) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' group by 1 order by 1" > "$T/f"
python3 - "$T/f" "${1:-}" <<'PY'
import sys, re, glob
f = [l.strip().split('|') for l in open(sys.argv[1]) if l.strip()]
mig = {}
for m in sorted(glob.glob('supabase/migrations/*.sql')):
    for n in re.findall(r'create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?(\w+)\s*\(', open(m, encoding='utf8').read(), re.I): mig[n.lower()] = m.split('/')[-1][:-4]
novo = ',\n'.join("  ('%s','%s','%s')" % (n, h, mig.get(n, '?')) for n, h in f)
p = 'supabase/provjera_servera.sql'; s = open(p, encoding='utf8').read()
a, b = '-- <funkcije>\n', '\n-- </funkcije>'; i, j = s.index(a) + len(a), s.index(b)
if sys.argv[2] == '--upisi': open(p, 'w', encoding='utf8').write(s[:i] + novo + s[j:])
elif s[i:j] != novo: sys.exit('provjera_servera.sql nije u skladu sa migracijama: pokreni tests/sql/sve-migracije.sh --upisi')
PY
$P -d $BAZA -f tests/sql/server-zastita.sql
$P -d $BAZA -f tests/sql/uredi-vlaku.sql
$P -d $BAZA -f tests/sql/admin-brise-projekat.sql
$P -d $BAZA -f tests/sql/jedan-vodeci.sql
$P -d $BAZA -f tests/sql/prijava-opozvani.sql
$P -d $BAZA -f tests/sql/predaj-projekat.sql
$P -d $BAZA -At -F ' | ' -f supabase/provjera_servera.sql > "$T/nalaz"
LOSE=$(grep -v '^OK\|^INFO' "$T/nalaz" || true)
[ -z "$LOSE" ] || { echo "Nalaz poslije svih migracija nije čist:"; echo "$LOSE"; exit 1; }
echo "OK sve migracije ($(ls supabase/migrations/*.sql | wc -l)), prava i provjera servera"
