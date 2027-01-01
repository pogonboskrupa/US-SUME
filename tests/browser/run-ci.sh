#!/usr/bin/env bash
# Browser testovi za CI. Nezavisni testovi idu po 3 paralelno (runner ima 4
# jezgra) — redom su trajali ~8 min od ~15 ukupno. Testovi koji MJERE vrijeme
# ili su teški (KML 50 000, 5 sati terena, spori render) idu SAMI na kraju,
# da im paralelni Chromiumi ne kvare mjerenje (lažni istek roka).
set -u
cd "$(dirname "$0")/../.."
SAMI="kml-tacke-canvas field-five-hours field-offline-5400 slow-render-289 resize-img"
PARALELNO=(
  tests/browser/terenski-alati-626.py
  tests/browser/stampa-projekti-izvjestaji-627.py
  tests/browser/izvjestaji-odjel-655.py
  tests/browser/pet-sekcija-628.py
  tests/browser/teren-629.py
  tests/browser/izmjeri-630.py
  tests/browser/msr-editor-702.py
  tests/browser/ucinak-703.py
  tests/browser/vlake-tab-704.py
  tests/browser/rad-po-danima-705.py
  tests/browser/broj-vlake-707.py
  tests/browser/nastavak-hod-708.py
  tests/browser/obrisana-vlaka-709.py
  tests/browser/izvjestaj-odjela-703.py
  tests/browser/kartice-karta-656.py
  tests/browser/tacka-657.py
  tests/browser/uvoz-projekat-664.py
  tests/browser/krak-bez-vlake-665.py
  tests/browser/pregled-vlaka-666.py
  tests/browser/studio-desktop-667.py
  tests/browser/lager-668.py
  tests/browser/word-669.py
  tests/browser/mjerenje-vlaka-670.py
  tests/browser/vijugava-vlaka-714.py
  tests/browser/posalji-primi-715.py
  tests/browser/teren-podtabovi-716.py
  tests/browser/dohvat-vitla-717.py
  tests/browser/stampa-slika-718.py
  tests/browser/ravne-linije-670.py
  tests/browser/snimanje-uredjaj-670.py
  tests/browser/trcanje-711.py
  tests/browser/trag-snimanje-687.py
  tests/browser/zivot-snimanja-670.py
  tests/browser/radni-dan-671.py
  tests/browser/teren3d-zum-673.py
  tests/browser/projekat-drugi-dan-675.py
  tests/browser/studio-uredi-675.py
  tests/browser/spajanje-projekata-676.py
  tests/browser/uredi-vlake-677.py
  tests/browser/stampa-oznake-685.py
  tests/browser/tudje-vlake-678.py
  tests/browser/admin-projekat-679.py
  tests/browser/izvjestaj-snimanja-672.py
  tests/browser/vlake-631.py
  tests/browser/pregled-632.py
  tests/browser/doznaka-640.py
  tests/browser/doznaka-plan-rada-690.py
  tests/browser/desktop-640.py
  tests/browser/server-posta-625.py
  tests/browser/ui-editor.py
  tests/browser/ui-dugmad-682.py
  tests/browser/projekat-tab.py
  tests/browser/vlaka-popup.py
  tests/browser/raspored-617.py
  tests/browser/donja-gornja-traka.py
  tests/browser/meni-mreza.py
  tests/browser/oznake-razmjera.py
  tests/browser/foto-opis.py
  tests/browser/foto-album.py
  tests/browser/primljeni-poruke.py
  tests/browser/trag-popup.py
  tests/browser/primljeni-popup.py
  tests/browser/primljeni-album.py
  tests/browser/foto-odjel.py
  tests/browser/vlake-lista.py
  tests/browser/vlaka-snimanje-615.py
  tests/browser/snimanje-boje-642.py
  tests/browser/pm-pogledi.py
  tests/browser/korisnik-projekti-648.py
  tests/browser/korisnici-spor-682.py
  tests/browser/korisnici-prijava-683.py
  tests/browser/postavke-721.py
  tests/browser/karte-722.py
  tests/browser/moj-izgled-723.py
  tests/browser/prijava-istekla-719.py
  tests/browser/projekat-vodi-688.py
  tests/browser/admin-brise-projekat-683.py
  tests/browser/miruje-nastavi-649.py
  tests/browser/izdanje-650.py
  tests/browser/krak-mjesto-651.py
  tests/browser/nastavak-ravna-653.py
  tests/browser/nasumicno-slanje-654.py
  tests/browser/primljene-fotografije.py
  tests/browser/kml-lijeno.py
  tests/browser/terrain-workspace-243.py
  tests/browser/inline-split-startup.py
  tests/browser/labele-vlaka.py
  tests/browser/explorer-full-239.py
  tests/browser/explorer-glide.py
  tests/browser/explorer-lite.py
  tests/browser/explorer-643.py
  tests/browser/studio-desktop-644.py
  tests/browser/studio-desktop-658.py
  tests/browser/login-659.py
  tests/browser/explorer-brda-659.py
  tests/browser/bez-dodira-660.py
  tests/browser/vlake-studio.py
  tests/browser/explorer-okret.py
  tests/browser/nalog-modal.py
  tests/browser/explorer-239.py
  tests/browser/access-238.py
  tests/browser/overlays-237.py
  tests/browser/explorer-236.py
  tests/browser/measurements-235.py
  tests/browser/server-confirm-234.py
  tests/browser/load-map-233.py
  tests/browser/labels-offline-265.py
  tests/browser/thematic-files-266.py
  tests/browser/thematic-source-268.py
  tests/browser/manual-draw-270.py
  tests/browser/audit-parts-271.py
  tests/browser/audit-parts-272.py
  tests/browser/device-workflow-273.py
  tests/browser/day-layout-274.py
  tests/browser/day-all-panels-275.py
  tests/browser/doznaka-project-boundary-276.py
  tests/browser/kml-editor-277.py
  tests/browser/department-report-277.py
  tests/browser/navigation-design-278.py
  tests/browser/style-library-280.py
  tests/browser/vlaka-style-286.py
  tests/browser/project-auto-sync-287.py
  tests/browser/doznaka-plan-281.py
  tests/browser/photo-settings-281.py
  tests/browser/offline-preview-266.py
  tests/browser/preferences-266.py
  tests/browser/server-design-232.py
  tests/browser/print-styles-232.py
  tests/browser/print-responsive-274.py
  tests/browser/dem-winter-232.py
  tests/browser/doznaka-sixdays-232.py
  tests/browser/doznaka-boundary-231.py
  tests/browser/menu-print-day.py
  tests/browser/menu-tools.py
  tests/browser/server-map-218.py
  tests/browser/map-library-219.py
  tests/browser/project-vlake-220.py
  tests/browser/project-terrain-222.py
  tests/browser/reference-vlake-224.py
  tests/browser/ref-karta-725.py
  tests/browser/ref-izrez-726.py
  tests/browser/precrtaj-727.py
  tests/browser/ref-memorija-728.py
  tests/browser/ref-sire-729.py
  tests/browser/ref-projekat-730.py
  tests/browser/dan-offline-731.py
  tests/browser/stare-vlake-732.py
  tests/browser/podaci-733.py
  tests/browser/zaostala-slika-734.py
  tests/browser/doznaka-dva-telefona-735.py
  tests/browser/doznaka-pojas-735.py
  tests/browser/karte-736.py
  tests/browser/alati-737.py
  tests/browser/ekrani-738.py
  tests/browser/teren3d-mjerenje-738.py
  tests/browser/ekrani-podaci-738.py
  tests/browser/pokrivenost-738.py
  tests/browser/pokrivenost-739.py
  tests/browser/prikazi-vlake-740.py
  tests/browser/stampa-prozor-741.py
  tests/browser/teren3d-ostalo-739.py
  tests/browser/dva-telefona-732.py
  tests/browser/nova-krak-729.py
  tests/browser/project-arrows-226.py
  tests/browser/doznaka-restore-227.py
  tests/browser/doznaka-gps-controls-267.py
)
SAMI_LISTA=(
  tests/browser/offline-import-240.py
  tests/browser/teren3d.py tests/browser/teren3d-alati.py tests/browser/debug-provjere.py tests/browser/debug-snimak.py tests/browser/suma-slab-signal.py
  tests/browser/kml-tacke-canvas.py
  tests/browser/field-five-hours.py
  tests/browser/slow-render-289.py
  tests/browser/resize-img.py
  tests/browser/field-offline-5400.py
)
LOG=$(mktemp -d)
pokreni() { # $1 = test; izlaz u LOG, kod u .rc
  local ime; ime=$(basename "$1" .py)
  local t0=$SECONDS
  timeout 300s python "$1" >"$LOG/$ime.out" 2>&1; local rc=$?
  # Chromium zna pasti pod opterećenjem runnera ("Target page, context or browser has been closed").
  # To je greška okruženja, ne testa: ponovi JEDNOM, i to samo za taj potpis. Pad asercije se ne ponavlja.
  if [ $rc -ne 0 ] && grep -q "Target page, context or browser has been closed" "$LOG/$ime.out"; then
    echo "[ponovo] $1 — Chromium se srušio, pokušavam još jednom"
    timeout 300s python "$1" >"$LOG/$ime.out" 2>&1; rc=$?
  fi
  echo "$rc" >"$LOG/$ime.rc"
  echo "[$((SECONDS-t0))s] $( [ $rc -eq 0 ] && echo OK || echo "PAO($rc)") $1"
}
export -f pokreni; export LOG
printf '%s\n' "${PARALELNO[@]}" | xargs -P 3 -I{} bash -c 'pokreni "$@"' _ {}
for t in "${SAMI_LISTA[@]}"; do pokreni "$t"; done
pali=0
for rc in "$LOG"/*.rc; do
  if [ "$(cat "$rc")" != 0 ]; then
    pali=$((pali+1)); ime=$(basename "$rc" .rc)
    echo "::group::PAO $ime"; tail -40 "$LOG/$ime.out"; echo "::endgroup::"
    echo "##[error]Browser test pao: $ime"
  fi
done
echo "Browser testova: $(( ${#PARALELNO[@]} + ${#SAMI_LISTA[@]} )), palo: $pali"
[ "$pali" -eq 0 ]
