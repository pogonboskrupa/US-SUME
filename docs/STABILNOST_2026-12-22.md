# Stabilnost aplikacije: šta je provjereno, šta je popravljeno (v6.1.2 – v6.1.4)

Povod: aplikacija na terenu zna zakočiti, najviše dok se snima vlaka.
Mjerenja su iz Chromiuma sa procesorom usporenim 4 puta (približno srednji telefon), nad stvarnim kodom aplikacije. **Na pravom telefonu nije mjereno.**

## Uzroci štekanja

| Uzrok | Prije | Poslije | Verzija |
|---|---|---|---|
| Red za slanje čuvao do 5 suvišnih kopija svake vlake i prepisivao se poslije skoro svake GPS tačke | ~0,5 s po tački (25 vlaka), memorija puna | jedan upis od ~0,1 s u 30 s | 6.1.2 |
| Zum karte je svaki put sastavljao skrivenu listu projekta | ~0,23 s | ~0,02 s | 6.1.2 |
| Krug tačnosti i živi trag su ponovo crtali KML i tragove ispod sebe | svaki GPS signal | zaseban canvas (nije posebno mjereno) | 6.1.2 |
| Native servis je GPS tačku pisao na glavnoj niti i čekao disk svake 2 s | zaustavljao dodir | zasebna nit, `fsync` najviše svakih 15 s (nije mjereno) | 6.1.3 |
| Pojas doznake: puni račun svakih 15 s | do 1,2 s | do 0,6 s, na sporom telefonu i rjeđe | 6.1.3 |
| Bafer vlaka uključen: pri svakom „Završi” račun svih preklapanja odjednom | 4,8 s (30 vlaka) | 0,7 s u komadima; ponovo 0,09 s | 6.1.4 |

## Rušenja i gubitak podataka

- Servis za lokaciju bez dozvole (Android 14) ili pri sistemskom obnavljanju iz pozadine (Android 12+): izuzetak se hvata, a servis čeka dozvolu (6.1.3).
- Dijeljenje predugog teksta je bacalo izuzetak na glavnoj niti van `try`: sada poruka umjesto rušenja (6.1.4).
- Prevelik fajl pri čuvanju/dijeljenju (`OutOfMemoryError`): jasna poruka (6.1.4).
- Puna lokalna memorija: oslobodi se ono što se može ponovo napraviti, upozorenje stiže prije snimanja, a „sačuvana” se ne piše kad upis padne (6.1.3).
- Oštećena lista tragova se prepisivala praznom pri prvom upisu: original se čuva u `tvlake_tragovi_ostecen`, a jedan neispravan trag ne sakriva ostale (6.1.4).
- „Sačuvano u Downloads” je pisalo i kad fajl nije nastao; na Android 7–9 je falila dozvola za upis (6.1.4).
- Izbor vlake za snimanje je pamtio redni broj: ako se spisak u međuvremenu promijeni, snimalo se u pogrešnu ili nepostojeću vlaku. Sada se pamti sama vlaka (6.1.4, našao nasumični test).
- Kopije podijeljenih fajlova se nisu nikad brisale: brišu se poslije dva dana (6.1.4).
- „Moja lokacija” i Izmjeri su se otvarali iznad ekrana na telefonima bez `backdrop-filter` (6.1.2).

## Provjereno bez nalaza

- Preko 3.500 nasumičnih dodira kroz tri profila (projektant uz snimanje, admin, terenski). Nađena je jedna greška (izbor vlake, gore); poslije popravke nijedna.
- Svih 9 ekrana i 45 stavki Menija.
- Po 6 otvaranja i zatvaranja: 3D teren, Explorer, Studio, Štampa, Izvještaj odjela, Slojevi, Stil. Memorija, broj slojeva i osluškivača su stabilni.
- 1.800 GPS fiksova vlake i 2.700 traga: memorija stabilna.
- Povratak poslije sat vremena u pozadini (3.600 fiksova): obrađuje se u komadima.
- Puna memorija tokom snimanja: snimanje se nastavlja.
- Java: pad prikaza (`onRenderProcessGone`), malo memorije, nestanak Activity-ja tokom snimanja.

## Poznata ograničenja (nisu riješena)

1. **Kamera bez aktivnog snimanja na telefonu sa malo RAM-a**: Android zna ugasiti aplikaciju dok je kamera otvorena, pa se ta slika izgubi. Dok se snima, servis u prvom planu to uglavnom sprječava.
2. **OEM štednja baterije** (Xiaomi, Samsung, Huawei) može ugasiti cijelu aplikaciju. Tačke se nastavljaju bilježiti tek uz isključenu optimizaciju baterije; oporavak postoji.
3. **3D teren na slabom GPU-u** nije mjeren na telefonu.
4. **Tragovi postoje samo na telefonu.** Deinstalacija ih briše; izvezi važne.

## Pravila za novi kod

- Ništa što raste sa brojem vlaka/tačaka ne smije ići na svaki GPS fiks ni na svaki zum.
- Kritičan upis: `_localSetKriticno` ili `_lsUpisi`, nikad goli `localStorage.setItem`.
- Geometrija nad parovima (`turf.intersect/union`): prvo okvir (bbox), pa keš, pa komadi do ~40 ms.
- Skrivena lista se ne crta.
- Java: rad sa diskom nikad na glavnoj niti; svaki `startActivity`/`startForeground` van `try` je mogući pad.

## Ako opet zakoči

Meni → Debug → „Terenski rad” i „Lokalna pohrana” → Kopiraj → pošalji. Tu se vidi koja funkcija je držala ekran i koliko je memorije zauzeto.
