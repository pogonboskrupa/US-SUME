# Šta je ostalo nepregledano (v7.3.8, 2027-01-01)

Nije procjena: mjereno je koje funkcije aplikacije testovi stvarno izvrše (170+ testova u pregledniku i 270 testova računa).
**Od 5854 funkcija izvršeno je u testovima 5494 (94 %).** „Izvršeno" znači da kod radi u testu, ne da je svaki slučaj provjeren.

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
- Obavijest uživo kad kolega obriše vlaku (Realtime) nije gledana na pravom serveru.

## 3. Kod koji nijedan test ne izvršava

Sitnice (natpisi, kopiranje, skupljanje spiska) nemaju posljedicu na podatke. Vrijedi pregledati kad se taj dio bude mijenjao:

- **Stari alat „Dodaj liniju"** (`mtAddLine`, `_stopAddLine`, `_pickJunctionOnVlaka`, `noviKrakStranaPick`): crtanje van Studija. Studio ga je zamijenio; kandidat za brisanje.
- **Odjeli iz GeoJSON fajla i stari server-slojevi** (`loadGeoJSONOdjeli`, `_srvDownload`, `_registerServerPlaceholder`): granice sada idu iz KML-a. Kandidat za brisanje.
- **Prepoznavanje linija sa karte po boji** (`refKartaRunDetect`, `_refBoldFilter`): zamijenjeno precrtavanjem i novim prepoznavanjem.
- **Prebacivanje dva računa na istom telefonu** (`racuniPrebaci`): traži dvije stvarne prijave.
- **3D: snimanje preleta u video i vlastiti GeoTIFF visina.**
- **Velike offline karte**: čitanje kroz Android se provjerava na emulatoru pri svakoj objavi, ne u ovoj mjeri.

<details><summary>Cijeli spisak (broj je dužina u redovima)</summary>

**app/glavni.js** 2727/2971: `_dozSirocadDodaj` 4, `_serverPrimljenoOtvori` 10, `_zaboravljenPin` 5, `promijeniPin` 1, `_pripZa` 1, `adminSetPripadnost` 14, `_admPripIzbor` 6, `_rmZa` 1, `adminSetRadnoMjesto` 15, `_admRmIzbor` 6, `adminPosaljiAzuriranje` 12, `adminAzurirajKorisnika` 4, `_admToggleKartica` 9, `postavkeLoadEmails` 24, `postavkeAddEmail` 15, `postavkeDeleteEmail` 7, `postavkeTestNotif` 15, `_projRedSet` 1, `_pickJunctionOnVlaka` 39, `onPolyClick` 5, `onKey` 3, `cleanup` 5, `vlakeStudioAutoSet` 4, `nextFree` 6, `transferProjektUI` 30, `ukloniKolVlakeZaProjekat` 10, `_tackaPosalji` 5, `_tackaKopiraj` 4, `_tackaObrisiPitaj` 5, `_izmjeriMoja` 4, `sbDeleteFoto` 4, `_addDismissedFoto` 4, `deleteFotoShared` 20, `izDataUrl` 4, `_onSharePoint` 10, `_followStop` 8, `shareToggleSvi` 4, `shareKolegeStartStop` 9, `shareKodPodijeli` 8, `shareKodKopiraj` 6, `_notifBump` 5, `_notifKolegaName` 4, `_trnUpdOdjel` 7, `_trnSharedSave` 3, `_trnSharedDraw` 34, `_trnSharedBounds` 8, `terenRemoveShared` 6, `terenZoomShared` 6, `terenObrisiTrag` 7, `terenShareTacka` 12, `_copyAndToast` 10, `terenObrisiMsr` 7, `_mapLoadDiagCopy` 10, `_cmgrSampleSize` 12, `_cacheMgrDelete` 20, `_cacheMgrDeleteAll` 12, `_tileThumbUrl` 5, `_mapFavMenu` 13, `_mapFavPomjeri` 7, `mapFavSwitch` 21, `mapFavRename` 6, `mtAddLine` 22, `stopAddLine` 1, `_mcdClick` 7, `_stopAddLine` 34, `_edpColorPicked` 11, `mtUndo` 13, `_pickVlakaForTrag` 13, `_traceFinishAndNext` 6, `_lagerDlgPomjeri` 4, `noviKrakStranaPick` 23, `_updDrawStats` 6, `drawPreviewUpdate` 29, `_radiusNorthPt` 5, `_geodesicCirclePts` 14, `_locLongPress` 8, `_locLongPressStop` 1, `_gpsMedN` 1, `_vlNeupPrikazi` 4, `_stodaljIzletPrikazi` 5, `_stodaljIzletUkloni` 16, `_stodaljIzletVrati` 11, `_vlIzletPrimijeni` 8, `_sendNotif` 5, `_pointInRing` 11, `_findGjForOdjel` 8, `_tqmSave` 9, `_stilSet` 14, `_tragPopupPosalji` 1, `_tragPopupObrisi` 6, `_tragPopupRefresh` 7, `_tragoviPtsHtml` 14, `_tragoviUgladi` 10, `_tragoviObrisi` 6, `_tragoviTogglePts` 7, `_tragRegRename` 12, `_bajtiUBase64` 1, `_vlKrakToggle` 6, `_vlSazmiSveToggle` 7, `mx` 1, `vpToggleNaPutu` 4, `listToggleNaPutu` 3, `_applyNaPutu` 15, `_junctionClick` 8, `_lblKorak` 1, `togglePutevi` 10, `ReferenceVlakePreset` 5, `_refDetModeChanged` 5, `_refPickColorFromMap` 20, `refKartaRunDetect` 21, `_refKartaDoDetect` 3, `_refBoldFilter` 40, `dropK` 1, `fileK` 1, `ldK` 4, `_kmlPointClick` 4, `obidji` 7, `resetLayerToGlobal` 16, `_kmlSlikeKaoTackePostavi` 4, `_kmlAlbumOtvori` 12, `_kmlSlikaObrisi` 9, `_kmlPopSlika` 1, `_kmlPopSlikaProsiri` 1, `_kmlPopSlikaKaoTacka` 1, `_kmlPersistHidden` 7, `_kmlLijenoPozadina` 6, `_demLegX` 1, `_demFilterSve` 7, `exportDnevniKml` 10, `findSnapTarget` 25, `_msrToggleDraw` 14, `_onMapMoveMsr` 10, `_msrVeziZatvori` 7, `_msrVeziSlijedi` 4, `_msrVeziTrag` 6, `_msrMapDblClick` 10, `_msrKopiraj` 6, `_msrProfilPodaci` 15, `_msrRegProfil` 8, `buildPopup` 1, `_stpCbPod` 4, `_guideRenameRoute` 15, `_guideProfilRoute` 8, `_guideMeni` 5, `_guideUspon` 5, `_guideToKml` 12, `sqlmapHandleDrop` 6, `_sqlmapLoadNative` 22, `_mainTileSchedule` 15, `_sqlmapCreateLayerMain` 35, `_bmpCacheSet` 3, `_sqlPrewarmRegion` 27, `_srcToCanvas` 5, `_compositeNudge` 6, `_canvasOpaque` 8, `_decodeToCanvas` 12, `viaImg` 6, `nPokusaj` 34, `sqlmapToggle` 18, `sqlmapSetOpacity` 6, `_mapMgrSearch` 1, `_loadmapErr` 10, `loadmapHandleDrop` 5, `_loadmapSortSet` 1, `_loadmapInfo` 17, `_updZatvori` 6, `_updMin` 7, `_updOtkazi` 5, `_updPonovo` 1, `_extractGraniceOdjeli` 26, `_refreshProjektOdjelHighlight` 5, `_gjPropName` 11, `_gjExtractRing` 12, `_applyGeoJSONOdjeli` 35, `loadGeoJSONOdjeli` 28, `_geojsonOdjeliClear` 7, `_geojsonToggleVis` 9, `_geojsonOdjeliUpdUI` 17, `_bucketFileUrl` 4, `_registerServerPlaceholder` 12, `_srvDecodeKeys` 5, `_srvDownload` 40, `_srvDelete` 22, `pointToLayer` 1, `_reprojectGeometry` 11, `conv` 1, `reprCoords` 5, `cacheKey` 1, `_dozFindVlakeInBoundary` 13, `_dozRenameVlaka` 12, `dozBufChange` 1, `_setDozTreesStyle` 3, `dozTreesStyleChange` 13, `dozTreesExportOut` 16, `dozZoomMarking` 8, `_dozEkipaIdi` 9, `_dozQrScanTick` 20, `_dozQrZoom` 6, `dozCancelSave` 5, `dozCreateLoadGeojson` 27, `_dozMergeOdsjeci` 12, `_onDozDragMove` 10, `helpIdi` 4, `vidjeno` 1, `_primFotoThumb` 3, `_fotoPopup` 15, `_primLogUcitaj` 3, `_kontaktiUkloniDlg` 14, `kontaktiDodaj` 13, `odlSacuvaj` 6, `_layerPosalji` 8, `_poslaniObrisiSpisak` 6, `_primljeniObrisiSpisak` 8, `_odlOtkazi` 4, `_primOdaberiSve` 6, `_primObrisiOdabrano` 5, `_primRazgFiltriraj` 5, `_primRazgPosalji` 14, `_primPrikaziJos` 1, `_primFiltriraj` 8, `_grupeRefreshUI` 4, `_gjAdminDodaj` 11, `_gjAdminObrisi` 8, `_grpTraziPostavi` 1, `_grpProsiri` 1, `_grpChip` 5, `_grpChipovi` 6, `pogodi` 1, `_grpPripIzbor` 5, `_zadanePoruka` 1, `_zadaneObrisi` 10, `_zadaneUredi` 72, `_izvorTxt` 1, `_korisnikJedan` 19, `_grupaObrisiDirektno` 10, `_grupaUredi` 81, `_kontaktiUkloniJednog` 13, `_porukaLokacija` 9, `dijagOtvori` 6, `dijagZatvori` 1, `_dijagTekst` 3, `_dijagRender` 16, `_dijagKopiraj` 5, `racuniPrebaci` 34

**explorer-navigation.js** 96/114: `pitchDeg` 1, `changing` 1, `angle` 1, `revision` 1, `pao` 1, `changing` 1, `angle` 1, `revision` 1, `pitchDeg` 1, `engageLite` 7, `enabledPreference` 1, `following` 1, `angle` 1, `free` 1, `session` 1, `toggleFollow` 1, `yaw` 1, `tiltDeg` 1

**teren3d.js** 201/216: `bojaRealno` 4, `vlastitiVisina` 8, `ucitajVlastitiDem` 17, `nacrtajNebo` 7, `pomakCilja` 4, `zatv` 1, `tkKat` 1, `tkZatvori` 1, `tkKartica` 20, `primijeniReljef` 4, `ponovoVisine` 6, `yv` 1, `snimanje` 38, `pov` 1, `t3Datum` 1

**app/tematska-karta.js** 123/133: `_temRenameCol` 15, `_temTblColToggle` 12, `_temTblColsAll` 8, `_temTblColsNone` 8, `_temTblSearch` 5, `_temTblSearchClear` 4, `_temTblFilteriPonisti` 4, `_temTblNaSkrol` 4, `_temEdAddClass` 12, `_temEdRemoveClass` 10

**department-report.js** 92/98: `roadSrc` 1, `roadClick` 1, `finishRoad` 1, `undoRoad` 1, `shareSummary` 4, `copySummary` 3

**desktop.js** 66/72: `fajlovi` 7, `ext` 1, `+` 1, `-` 1, `?` 1, `nosi` 1

**explorer-teren.js** 63/68: `busy` 1, `pitchDeg` 1, `changing` 1, `angle` 1, `revision` 1

**layer-editor.js** 22/27: `_layerPoligoniToggle` 6, `_kmlPopPosalji` 5, `_kmlPopObrisi` 10, `_kmlPopSakrij` 6, `_layerRemove` 6

**map-downloads.js** 23/27: `saveOvr` 9, `adminSakrij` 4, `adminUredi` 8, `notificationSettings` 1

**ref-karta.js** 137/141: `setRez` 1, `_za` 1, `preuzmi` 12, `srvObrisi` 4

**vlake-tab.js** 55/59: `granice` 1, `preimenuj` 10, `kmlFajl` 1, `posaljiJednu` 1

**izvjestaji.js** 57/60: `_izvSumSet` 1, `_izvPodijeli` 7, `_izvCsv` 5

**teren3d-adapter.js** 23/26: `fotoUrl` 10, `prstenIzPts` 1, `okoMene` 7

**vlaka-direction.js** 67/70: `roadIndex` 4, `nearest` 1, `focusRoute` 1

**dohvat-vitla.js** 87/89: `_za` 1, `popupGrupa` 1

**doznaka-kretanje.js** 68/70: `sam` 1, `medjaNazad` 1

**doznaka-plan.js** 33/35: `boundaryFromProject` 1, `selectDay` 1

**map-catalog.js** 23/25: `findFav` 1, `favoriteAction` 7

**map-library.js** 28/30: `field` 1, `_libraryMore` 1

**studio-desktop.js** 55/57: `granice` 1, `granicaTrase` 1

**studio-uredi.js** 65/67: `preNazad` 1, `crtaDio` 1

**tab-data.js** 19/21: `page` 1, `_tabServerPage` 1

**vlaka-keyboard.js** 6/8: `onDone` 1, `onHide` 1

**doznaka-boundary.js** 25/26: `isBusy` 1

**karte-sekcija.js** 52/53: `geojson` 4

**local-layer-import.js** 73/74: `multi` 1

**plan-kretanja.js** 41/42: `visinaIzPlocica` 5

**postavke.js** 37/38: `vel` 1

**project-terrain.js** 35/36: `invalidateDEM` 1

**sql-document.js** 7/8: `httpSource` 8

**stampa-oznake.js** 27/28: `lagerSvg` 1

**stare-vlake.js** 22/23: `papir` 1

**terrain-workspace.js** 16/17: `explorerSlobodno` 10

**ui-editor.js** 155/156: `oblikIme` 1

**vodi-me.js** 27/28: `prstenSloja` 4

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
