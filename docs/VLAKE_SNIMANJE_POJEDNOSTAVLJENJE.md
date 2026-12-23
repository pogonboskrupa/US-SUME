# Snimanje vlaka — pojednostavljenje (v5.4.6)

Cilj: obična vlaka u 3 dodira (Snimi → hodaj → Završi), bez prozora usred hoda.
Sve je urađeno u jednom izdanju; svaki korak se može vratiti zasebno.

| # | Šta | Gdje | Kako vratiti staro |
|---|-----|------|-------------------|
| 1a | Natpis vlake u baneru traži potvrdu umjesto da odmah zaustavi snimanje | `index.html` `#rec-nm-btn` → `_recPromijeniVlaku()` (glavni.js) | vratiti `onclick="stopRec();_openVlakaPicker('rec');"` |
| 1b | Nastavak od tačke čuva odsječeni kraj; traka "↩ Vrati" 8 s (`_undoSnack`, `_nastaviVrati`). Vraća se samo dok nije snimljeno dalje | `_nastaviOdTacke`, `_nastaviUndo` | ukloniti `_nastaviUndo` granu |
| 2 | Lager više ne iskače: čip u baneru "＋ Lager"/"Lager L5" (`#rec-lager`, `_updLagerChip`, `_recLagerKlik`); `stopRec` ne otvara dijalog; u sažetku "＋ Lager: dodaj broj". Broj se nikad ne dodjeljuje sam — dijalog samo nudi prijedlog (i postojeći lager ≤20 m) | `_updBanner`, `_togRecBegin`, `stopRec`, `_stodaljShow`, `lagerDlgOk` | vratiti `_pendingLagerIdx` poziv u `_togRecBegin` i `_showLagerDlg(actI)` u `stopRec` |
| 3a | "Snimi vlaku" uz aktivan projekat odmah počinje sljedeću T{n} (`dodiISnimi`). Izbornik: dugi dodir ili "⋯" na dugmetu (`togSnimVlakuIzbor`). `_brzoSnimanjeMoguce()` = aktivan projekat, nije pregledni nalog, nije terenski profil | `togSnimVlaku`, `_projQuickRec` | `togSnimVlaku` → samo `_openVlakaPicker()` |
| 3b | Stop sa <2 tačke tiho odbacuje praznu vlaku (toast "Prazna vlaka T5 odbačena") | `stopRec` (`_dropEmptyVlaka`) | ukloniti blok poslije `_recZadnja =` |
| 4 | "Snimanje završeno": velika radnja "Snimi T{sljedeća}", lista drugih vlaka sklopljena (`<details class="sdl-ostalo">`), "Gotovo" | `_stodaljShow`, `_stodaljSljedeca` | vratiti listu van `<details>` |
| 5 | U izborniku dodir na red/„Nastavi“ nastavlja vlaku direktno; L/D dugmad u redu prave krak (`_pickVlakaKrak`). `_showKrakIzbor` ostaje kao rezerva | `_pickVlaka`, `_appendVlakaRows` | `_pickVlaka` → `_showKrakIzbor(i)` |

## Napomena o "redizajnu labela"
Tumačeno kao redizajn **lager oznake** (čip u baneru + red u sažetku). Oznake vlaka/kraka na karti
nisu dirane (njih uređuje "Oznake vlake" iz popupa). Ako je mišljeno to — zasebno izdanje.

## Namjerno NIJE urađeno
Automatsko prepoznavanje grananja iz GPS-a (pogađa pravu vratnju, vidi komentare u `_vlRetrace*`).

## Testovi
`tests/js/vlaka-snimanje-jednostavno.test.js`; prilagođen `vlaka-snimanje-ui.test.js` (sandbox `_stodaljShow`).

# Dopuna v6.1.5 — ispravke i jasnije stanje

Provjereno simulacijom hoda sa GPS šumom nad stvarnim kodom (`tests/browser/vlaka-snimanje-615.py`). Na telefonu nije provjereno.

| Bilo | Sada | Gdje |
|---|---|---|
| Osvježavanje sa servera/iz reda usred snimanja vraćalo stariju vlaku (nestao 51 m, ostala prava crta) | vlaka koja se snima ili čeka upis se ne dira | `_vlakaUToku`, `_applyVlakeRows` |
| Poslije ubijenog procesa vlaka se samo vrati na spisak | snimanje se samo nastavi (do 2 h od zadnje tačke; ako je bila pauza, ostaje pauza) | `_vlakaNastaviOporavak` |
| Tačke iz pozadine upisane sirove (479 m umjesto 150 m) | isti filteri kao uživo | `_vlakaDopuniOporavak` |
| Prazan krak ostaje i troši broj | „Nazad” ga poništi bez pauze, „Završi” ga ukloni | `_vlUkloniPrazanKrak` |
| „Nastavi od tačke” tiho odsiječe i dio sa krakovima | pita i imenuje krakove; „Vrati” vraća i spojeve | `_nastaviOdTacke` |
| Završi pa odmah Snimi (prvih 9 s) ne radi ništa | snimanje krene | `_gpsStabilizeGate` |
| „SNIMA” i kad se ništa ne upisuje | „ČEKA GPS” (tačnost lošija od 15 m ili GPS ćuti 15 s) / „PREBRZO” (preko 9 km/h), uz jednu vibraciju | `_recUpisJavi`, `_recUpisPostavi` |

Izgled: traka bez broja tačaka i sa većom dužinom, mjerilo iznad trake (`--rb-h`), brojčanik u izboru vlake tek na dodir polja, poruka „✓ T4 sačuvana · 140 m”.

Nije mijenjano: tok Snimi → Pauza → Završi, L/D/Nazad, filteri hoda i granica od 9 km/h.

**v6.5.1**: nastavak od tačke (redovi 1b i „tiho odsiječe") je uklonjen — nastavak uvijek ide od kraja vlake, a mjesto se bira samo za krak.
