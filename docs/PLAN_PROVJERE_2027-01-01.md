# Plan završne provjere aplikacije

Kod je podijeljen po onome što greška košta na terenu, ne po fajlovima. Svaki dio: stvarni kod se pušta kroz
kvarove koji se na terenu dešavaju, greška se prvo ponovi, pa popravi, i ostaje test koji je čuva.

| # | Dio | Šta se provjerava | Stanje |
|---|---|---|---|
| 1 | Podaci na telefonu | promjena naloga, gašenje usred upisa, oštećen zapis, puna memorija, rezervna kopija | v7.3.3 |
| 2 | Android dio (Java) | GPS servis i dozvole, kamera, izbor fajla, štampa, dijeljenje, preuzimanje karata, ažuriranje | v7.3.4 |
| 3 | Doznaka | pojas, zone, granica, plan rada, stabla, dva telefona na istom odjelu, slanje | v7.3.5 |
| 4 | Karte i slojevi | offline karte, uvoz KML/SHP/GPKG, granice, tematska, teren i 3D, loš i velik fajl | v7.3.6 |
| 5 | Ostali terenski alati | mjerenja, tragovi, tačke, slike, Pošta, dijeljenje kretanja, štampa, izvještaji | v7.3.7 |
| 6 | Svi ekrani i brzina | svako dugme za tri uloge, telefon i računar, dan/noć, širok font, admin, spor telefon | slijedi |

Snimanje vlaka, slanje na server, rad bez signala i referentna karta pregledani su posebno (v7.3.0 – v7.3.2).
Poslije šestog dijela ostaje provjera na pravom telefonu: ono što računar ne može pokazati (GPS pod krošnjama,
ugašen ekran, baterija, kamera, štampač).
