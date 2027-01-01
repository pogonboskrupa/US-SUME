# Šta je ostalo nepregledano (v7.3.9, 2027-01-01)

Nije procjena: mjereno je koje funkcije aplikacije testovi stvarno izvrše (170+ testova u pregledniku i 270 testova računa).
**Od 5809 funkcija izvršeno je u testovima 5779 (99,5 %).** U v7.3.8 je bilo 94 %. „Izvršeno" znači da kod radi u testu, ne da je svaki slučaj provjeren.

## 1. Traži pravi telefon (računar to ne može pokazati)

| Šta | Kako provjeriti | Zašto |
|---|---|---|
| Snimanje sa ugašenim ekranom | 10 min hoda s telefonom u džepu, otključaj i odmah Završi | tačke iz pozadine stižu u komadima (v7.3.5) |
| Aplikacija izbačena iz pokrenutih usred snimanja | otvori ponovo, pa Završi | Java strana, nije gledano na telefonu (v7.3.4) |
| Poziv usred snimanja | primi poziv od par minuta | Xiaomi i Samsung znaju ugasiti aplikaciju |
| GPS pod krošnjama | ista vlaka dva puta, uporedi dužinu | pragovi su iz simulacije |
| Kamera, izbor fajla, dijeljenje | slika, .kmz, Viber | zavisi od telefona |
| Štampa i PDF | odjel u 1:10 000, izmjeri lenjirom | mjerilo na papiru nije mjereno |
| Ažuriranje kroz aplikaciju | Meni → Ažuriraj | instalaciju odobrava Android |
| Baterija za cijeli dan | procenat ujutro i popodne | nije mjereno |
| Dijeljenje kretanja, dva telefona | jedan dijeli, drugi prati | stvarna veza nije probana |

## 2. Traži pravi server

- Migracije se provjeravaju na praznoj bazi, ne na vašoj. Poslije pokretanja pusti `supabase/provjera_servera.sql`.
- **Treba pokrenuti `supabase/pokreni_na_serveru_2027-01-01.sql`** (prijava bez kvačica, predaja projekta). Ako ranije nije pokrenut, prvo `pokreni_na_serveru_2026-12-28.sql`.
- Obavijest uživo kad kolega obriše vlaku (Realtime) nije gle## 3. Kod koji nijedan test ne izvršava

Ostalo je 30 funkcija. Pročitane su rukom; većina su pomoćni jednoredni izrazi (npr. ispis veličine, čitanje jednog podatka) ili rezerve za kvar koji se u testu ne može izazvati.
Veća je samo `_sqlmapLoadNative` (velika offline karta kroz Android), a nju provjerava emulator pri svakoj objavi.

**app/glavni.js**: `izDataUrl` 4, `_sendNotif` 5, `_sqlmapLoadNative` 21, `pointToLayer` 1, `cacheKey` 1, `vidjeno` 1

**explorer-navigation.js**: `pao` 1, `engageLite` 7, `session` 1, `tiltDeg` 1

**desktop.js**: `+` 1, `-` 1, `?` 1

**dohvat-vitla.js**: `_za` 1, `popupGrupa` 1

**doznaka-plan.js**: `boundaryFromProject` 1, `selectDay` 1

**map-library.js**: `field` 1, `_libraryMore` 1

**ref-karta.js**: `setRez` 1, `_za` 1

**teren3d.js**: `zatv` 1, `pov` 1

**doznaka-kretanje.js**: `sam` 1

**postavke.js**: `vel` 1

**stare-vlake.js**: `papir` 1

**studio-desktop.js**: `granicaTrase` 1

**studio-uredi.js**: `crtaDio` 1

**ui-editor.js**: `oblikIme` 1

**vlaka-direction.js**: `focusRoute` 1

tenSloja` 4

</details>

## Kako ponoviti mjerenje

```bash
mkdir -p /tmp/cov/py /tmp/cov/n
COV_DIR=/tmp/cov/py PYTHONPATH=tests/perf/pokrivenost tests/browser/run-ci.sh
```

```bash
for t in tests/js/*.test.js; do NODE_V8_COVERAGE=/tmp/cov/n node $t; done; node tests/perf/pokrivenost.cjs /tmp/cov
```

## Nađeno baš ovim mjerenjem (popravljeno u v7.3.8)

- „Predaj projekat" nikad nije mogao uspjeti: pravilo baze ne dozvoljava direktnu promjenu vlasnika.
- Uvoz vlaka iz KML-a u Doznaci je krak „T1.2" upisivao kao vlaku, a broj uzimao po redu u fajlu.
- „Uredi" u tabu Vlake je otvarao staro uređivanje; brisanje tačke i uglačavanje u njemu su krak ostavljali vezan za pogrešnu tačku.
- Automat koji pritišće dugmad je dio preskakao, a vodio ih kao pritisnuta.

## Nađeno pri prelasku zadnjih 6 % (v7.3.9)

- Obrisano oko 1000 redova koda do kojih se više ne može doći: stari alat „Dodaj liniju", stari prozor za SQLite karte, panel Obavještenja, predučitavanje pločica, GeoTIFF visine u 3D-u. `tests/perf/ostrva.cjs` sada traži i funkcije koje zovu samo jedna drugu.
- Razmaknica je na računaru usred snimanja upisivala sirovu GPS tačku mimo svih provjera (mogla je napraviti ravnu liniju). Uklonjeno.
- Razlog zašto se offline karta nije učitala pisao je u prozoru koji se nije mogao otvoriti. Sad se vidi.
- Granice iz GeoJSON fajla su zauzimale do 4 MB memorije za terenske podatke, a fajl u metrima (MGI) se „učitao" na pogrešno mjesto.
- Uz ručno crtanje kraka spoj je bio tamo gdje je prst dodirnuo, a ne na vlaci.
