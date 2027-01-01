# US-SUME — upute za rad na ovom repozitoriju

## Krajnji cilj: APK, ne webapp

**Konačna, isporučena verzija aplikacije mora biti APK fajl** (Android WebView
app u `android/`), ne samo GitHub Pages webapp. Webapp (`index.html` uživo na
Pages) je koristan za brz razvoj/test, ali korisnik u polju (šumar na terenu)
stvarno koristi **APK instaliran na telefonu** — često bez signala. Svaka
izmjena se smatra završenom tek kad:

1. Radi u APK-u (ne samo u browseru/webapp-u).
2. Radi **offline** — GPS snimanje vlaka/traga/doznake, lokalni queue i sync
   čim se pojavi internet, sve mora preživjeti potpuni gubitak signala.
3. Ne kvari ništa što je već izgrađeno (vidi listu mogućnosti ispod).

## Verzija — TRI mjesta, uvijek zajedno

Svaka izmjena koda mora sinhrono podići verziju na sva tri mjesta, inače APK
i webapp prikazuju različite verzije i teško je znati šta je stvarno na
uređaju:

- `index.html` → `const APP_VER = 'vX.Y.Z';` (~linija 4390-ish, traži `grep -n "const APP_VER"`)
- `sw.js` → `const APP_VERSION = 'X.Y.Z';` (bez `v` prefiksa)
- `android/app/build.gradle` → `versionCode` (+1 svaki put, cijeli broj) i `versionName "X.Y.Z"`

**Šema brojeva (od v1.1.0, na eksplicitan zahtjev — resetovano sa v3.128.1)**:
`Z` (patch) raste 0→9 unutar istog `Y` (minor); kad bi `Z` prešao 9, umjesto
toga `Y` se poveća za 1 i `Z` se vrati na 0 (npr. `v1.1.9` → sljedeća izmjena
je `v1.2.0`, NE `v1.1.10`). Isto važi i za prelaz `Y`: poslije `v3.9.9` dolazi `v4.0.0`, NE `v3.10.0` (greška iz 2026-11-10: izdane su `v3.10.0` i `v3.10.1` pa je ispravljeno na `v4.0.0`). Isto pravilo se ponavlja i za `Y` (kad `Y` pređe 9,
`X` raste za 1 i `Y` se vrati na 0). `versionCode` u `build.gradle` OVO NE
PRATI — on je zaseban, čisto monotono rastući cijeli broj (Android to
zahtijeva da bi update uopšte instalirao), raste +1 pri SVAKOJ izmjeni
nezavisno od toga kako se `X.Y.Z` mijenja.

## Release poslije svake izmjene (od 2026-11-07, v3.5.9)

Korisnik je UKINUO raniji zahtjev "release samo na 'ažuriraj aplikaciju'"
(v3.0.0 – v3.5.8). Sada: svaka gotova izmjena koda (testovi prošli) ide
odmah kao release — jedan bump verzije (sva tri mjesta), commit, push na
`claude/inline-js-split` (CI → GitHub Release). Push bez bump-a je i dalje
pogrešan (CI bi pod istim tagom prepisao APK postojećeg releasea, a telefon
sa istim versionCode ne bi ponudio update). Prije javljanja korisniku da je
objavljeno, provjeriti da je release stvarno nastao (CI zelen, APK prilog).

## APK build — assets se NE povlače sami

`android/app/src/main/assets/` **nije git-tracked** i mora se ručno
regenerisati prije svakog builda — inače APK sadrži staru (keširanu) verziju
web koda čak i kad `versionName` u `build.gradle` kaže da je nova.

- **PowerShell (Windows)**: `powershell -ExecutionPolicy Bypass -File android\build-apk.ps1`
  (pull + copy-assets + gradle build u jednom potezu). **Zadana `-Branch` u
  skripti je i dalje stara `CODEX-US-SUME-2026-10-01`** — za trenutni kod
  pokreni sa `-Branch claude/inline-js-split`.
- **Uobičajeni put od 2.8.10 nije lokalni build nego CI**: push na
  `claude/inline-js-split` pokreće `codex-webview.yml` (testovi → APK →
  emulator → GitHub Release `vX.Y.Z`), a telefon ga preuzima kroz
  **Meni → Ažuriraj aplikaciju**. Release nastaje SAMO ako CI prođe zeleno.
- Ili ručno: `android/copy-assets.ps1` / `.sh` pa build kroz Android Studio.
- Kad se mijenja `AndroidManifest.xml` ili bilo koji `.java` fajl (nova
  dozvola, native most i sl.) — **treba pun rebuild u Android Studiju**, samo
  copy-assets nije dovoljan (Java se ne kopira, kompajlira se).

## Mogućnosti izgrađene do sada (ne smiju se pokvariti)

> **Napomena (v1.5.7)**: sekcija **Požari** (FIRMS/GFW/EFFIS detekcije, Sječa/
> vjetroizvale, arhiva po godinama, heatmap, projekcija opožarene površine) i
> **Projektovanje šumskog puta** su UKLONJENE iz ove aplikacije i izdvojene u
> posebnu, zasebnu app — obje su usporavale ovu app, a firma ih dalje razvija
> u novom repozitoriju. Svi bulleti ispod koji opisuju Požari (`_pozi*`,
> `_pov*`, `_sje*`) i Projektovanje šumskog puta (`_rd*`, `static/js/
> road-design.js`) opisuju kod koji VIŠE NE POSTOJI u ovom repozitoriju —
> ostavljeni su kao istorijski zapis (terenske dijagnoze, CORS/API zamke,
> odluke o dizajnu) za slučaj da zatreba u novoj app-i; git historija prije
> ove izmjene ima puni kod na koji se odnose. Ne dodavati nove Požari/
> Projektovanje-puta izmjene ovdje — to ide u novi repozitorij.

- **"Ažuriraj aplikaciju" u Meniju sada instalira najnoviji APK jednim tapom
  (v1.5.2)**: na eksplicitan zahtjev — do tada je taj isti meni-item za APK
  korisnike samo otvarao GitHub Actions listu radnji, a korisnik je morao
  ručno naći zadnji uspješan build, prijaviti se na GitHub (Actions artefakti
  traže login čak i na javnom repou), skinuti `.zip`, raspakovati i ručno
  instalirati `.apk`.
  - **GitHub Release umjesto Actions artefakta**: `codex-webview.yml` sad
    poslije uspješnog builda objavljuje/ažurira GitHub Release (tag `vX.Y.Z`
    iz `versionName`, `prerelease:true` jer su ovo debug buildovi, ne
    zvanični release) sa APK-om kao PRILOGOM — release asset je javno
    dostupan preko stabilnog URL-a BEZ prijave, za razliku od Actions
    artefakta (login + ističe za 90 dana). `softprops/action-gh-release@v2`
    je idempotentan po `tag_name`-u — isti `versionName` u više commit-ova
    (popravka bez bump-a verzije) samo ažurira postojeći release, ne pada na
    "tag already exists". Job je zato dobio `permissions: contents: write`
    (bilo `read`).
  - **`/releases/latest` NAMJERNO NIJE korišten** — taj GitHub API endpoint
    EKSPLICITNO isključuje prerelease objave (dokumentovano ponašanje), a
    ovdje se SVAKI release objavljuje kao prerelease. `MainActivity.
    UpdateBridge` zato čita `/releases?per_page=1` (obična lista, sortirana
    najnovije-prvo, UKLJUČUJE prerelease) i uzima prvi element.
  - **Native `UpdateBridge`** (`AndroidUpdate` JS most, isti obrazac kao
    `NetBridge`/`AppNotifBridge`): dohvati JSON sa GitHub API-ja (obično
    `HttpURLConnection`, GitHub API šalje CORS zaglavlja pa bi i `fetch()`
    iz JS-a radio, ali instalacija APK-a SVEJEDNO mora ići kroz native kod —
    logično je i preuzimanje uraditi tamo, jedan Java put od kraja do kraja),
    poredi `tag_name` (bez `v` prefiksa) sa `BuildConfig.VERSION_NAME`
    (numerička usporedba segment-po-segment, ne leksikografska), preuzme
    `.apk` asset u `getCacheDir()/update/` (već pokriveno postojećim
    `cache-path name="cache" path="."` u `filepaths.xml` — nije trebalo
    mijenjati FileProvider konfiguraciju), i pokrene instalaciju preko
    `Intent.ACTION_VIEW` + `FileProvider` URI.
  - **`REQUEST_INSTALL_PACKAGES` je NOVA dozvola** (Android 8+, "posebna"
    dozvola — ne traži se kroz obični `ActivityCompat.requestPermissions`
    dijalog nego kroz `Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES`). Ako
    korisnik nije odobrio, `UpdateBridge` otvori taj ekran i stane — ne
    pokušava instalirati bez dozvole (Android bi to i tako odbio, ali tiho
    bez objašnjenja).
  - **Kokoška-i-jaje, riješeno starim fallback-om**: APK instaliran PRIJE
    ove izmjene nema `AndroidUpdate` most (nije mogao doći iz budućnosti u
    prošlost) — `azurirajAplikaciju()` u JS-u zato PRVO provjerava
    `window.AndroidUpdate?.checkAndInstall`, i SAMO ako ne postoji pada na
    stari put (otvori GitHub Actions listu). Znači: baš OVU verziju (v1.5.2)
    korisnik mora instalirati ručno JEDNOM (postojećim putem), a SVAKA
    sljedeća ide jednim tapom. Webapp (ne-APK) grana je NETAKNUTA — i dalje
    ide kroz service worker `reg.update()`, ovo se nje ne tiče.
  - **FIKSAN debug ključ je OBAVEZAN dio ove mogućnosti** (`android/app/
    dendromap-debug.keystore`, `signingConfigs.debug` u `build.gradle`, izuzetak
    `!app/dendromap-debug.keystore` u `.gitignore`). Android dozvoljava update
    PREKO postojeće instalacije SAMO uz ISTI potpis, a podrazumijevani AGP debug
    ključ se generiše po MAŠINI (`~/.android/debug.keystore`) — na GitHub
    Actions runneru to znači NOV, nasumičan ključ pri SVAKOM build-u. Bez ovoga
    bi `UpdateBridge` uredno provjerio verziju, preuzeo APK i tek na samom kraju
    pao na "App not installed", bez ijednog objašnjenja. Lozinka je javna i to
    je svjesno prihvaćeno: debug ključ ne potpisuje ništa što ide na Play Store
    (release ključ je zaseban i ostaje VAN repoa, iza `US_SUME_*` env varijabli).
  - **Traži pun rebuild u Android Studiju** (mijenjani `.java` i
    `AndroidManifest.xml`) — sam `copy-assets` NE prenosi ni Javu ni manifest.
  - Test: `tests/js/apk-auto-update.test.js` (7) — JS grana (bridge postoji/
    ne postoji/nepotpun, webapp netaknuta, greška u mostu ne ruši funkciju,
    `_azurirajStatus` prosljeđuje/ignoriše ulaz) nad STVARNIM kodom. Java
    strana (`UpdateBridge`) se ne može kompajlirati iz sandboxa (nema Android
    SDK-a — vidi "Provjereno a NIJE bug" ispod) — provjerena je ručno (brojanje
    zagrada, XML/YAML parsiranje), isti princip kao `NetBridge` (v3.105.0).
- **Offline-first sync**: `_OL` red čekanja (`static/js/offline-layer.js`) —
  sve upisi (vlake, tragovi, doznaka, projekti) rade lokalno prvo, pa se šalju
  na Supabase čim ima interneta. Idempotentno (klijentski UUID-ovi), sa
  retry/backoff i dedup.
- **GPS snimanje** (vlaka, trag, doznaka pojas) — radi bez signala, crash-
  recovery auto-save na 30s, wake lock, foreground service.
- **Tim/kolege**: vlake i doznaka projekti se dijele preko RLS-a i realtime
  kanala; dodatno postoji **share-code** sistem (šifra tipa RK70ABGH) za
  terenski profil bez članstva u projektu — radi i offline (redeem preko RPC-a
  kad se pojavi internet).
- **QR dijeljenje pojaseva** (doznaka) — potpuno offline, peer-to-peer preko
  kamere, bez servera uopšte (ni pošiljalac ni primalac ne trebaju internet).
- **Print/štampanje**: razmjera, format papira, legenda, sjever, mjerilo.
- **Doznaka — analiza stabala**: KML sa tačkama doznačenih stabala se učitava
  po odjelu (keš u localStorage `tvlake_doz_trees_data`), boji se po dosegu
  vitla (buffer vlaka) i automatski re-analizira kad se vlaka snimi/nacrta/
  uveze. Buffer radijus je JEDAN zajednički (`_syncBufRadiusEverywhere`) za
  Vlake alat + Doznaka buffer + analizu stabala — ne dodavati nove nezavisne
  buffer kontrole.
- **Doznaka — uvoz vlaka iz KML-a**: `dozVlakeLoadKml` pravi PUNE vlake (isti
  oblik objekta kao crtanje/snimanje — vidi `_routeToVlaka` obrazac), ne
  poseban "uvozni" tip. Svaki novi način kreiranja vlake mora pratiti isti
  obrazac polja (`nm/br/kr/color/pts/poly/sbId/projektId/...`).
- **Migracije**: `supabase/migrations/*.sql` postoje ali se **ne pokreću
  automatski** — svaku novu migraciju treba ručno pokrenuti u Supabase SQL
  Editoru (nema CI/migration runnera u ovom projektu). Nakon `ALTER TABLE`
  PostgREST keš šeme zna kasniti (`PGRST204 "could not find column"`) — riješi
  se sa `NOTIFY pgrst, 'reload schema';` ili Settings → API → Reload schema.
- **Nagib vlaka (preklopnik na karti)**: checkbox u 🗄 Slojevi karte → Dodatni
  slojevi, funkcija `_vlNagibToggle`. Boji SVE trenutno vidljive vlake bojom po
  strmini (`_gradeColor`/`_updateSteepOverlay`, ista skala kao admin "Analiza
  nagiba"). NAMJERNO je snapshot na klik, ne prati GPS uživo — ne kačiti ga u
  `rndList()` ni GPS hot-path (`_vlakaProcessGpsPoint`), usporilo bi snimanje.
  Dijeli `v._steepPolys` sa admin analizom (`_pmNagibAnaliza`/`_nagibAnalysisStop`
  u modalu nadzora) — zadnji poziv pobjeđuje, bezopasno u rijetkom preklopu.
- **Panel Požari (v3.103.1, iz Menija od v3.103.2)**: detekcija sa satelita (NASA FIRMS), prijava požara
  sa terena, opožarene površine i indeks opasnosti (Copernicus EFFIS), hitni
  brojevi. Detekcije se povlače kao **PODACI (CSV), ne kao rasterski sloj** —
  prva verzija je bila WMS slika i ostala je PRAZNA kod korisnika, a iz prazne
  karte se ne vidi da li nema požara (najčešći i ISPRAVAN ishod), je li pao
  endpoint ili nema CORS-a. Podaci daju jednoznačan odgovor ("0 detekcija u
  krugu 150 km"), udaljenost/azimut od korisnika, popup sa vremenom i FRP-om,
  rade na svakom zumu i keširaju se za offline. `_poziLoad`/`_poziParseCsv`.
  **"Provjeri izvore" (`_poziProvjeriIzvore`) je alat za teren** — testira
  svaki izvor i ispiše HTTP status/CORS grešku, jer se iz razvojnog okruženja
  nijedan vanjski server ne može dozvati. Prijava požara je obična tačka
  (`_createTacka`) — namjerno, jer tačke već imaju offline rad, sync i
  dijeljenje. Test: `tests/js/pozari.test.js`.
- **Požari — "najbolji mogući podaci" (v3.104.0)**: korisnik je sa STVARNOG
  telefona (pravi internet, ne sandbox) prijavio da su sva 4 FIRMS arhivska
  CSV izvora "blokiran (CORS/mreža)". Istraženo (WebSearch, jer sandbox ne
  može dozvati `firms.modaps.eosdis.nasa.gov` ni za dokumentaciju): NASA-in
  arhivski CSV server (`/data/active_fire/.../csv/...`) je napravljen za
  wget/curl direktan preuzimanje, ne za browser `fetch()` — vrlo vjerovatno
  NE šalje `Access-Control-Allow-Origin` zaglavlje, pa ga ISPRAVNO
  konfigurisan browser odbija bez obzira na mrežu. **`fetch()` namjerno NE
  razlikuje CORS blok od mrtve mreže** (obje bacaju istu generičku
  `TypeError` — sigurnosno pravilo browsera), pa se to ne može pouzdano
  utvrditi iz JS-a; poruke u `_poziDohvati`/`_poziProvjeriIzvore` to sada
  eksplicitno objašnjavaju umjesto da pogađaju jedno od dvoje.
  Promjene:
  - **Svi izvori paralelno i SPOJENI** (`Promise.all`, bilo je redom-dok-
    jedan-ne-uspije) — VIIRS S-NPP/NOAA-20/NOAA-21 i MODIS imaju RAZLIČITE
    prelete, uzimanje samo prvog znači svjesno odbacivanje detekcija koje su
    OSTALI vidjeli. I brže javlja grešku (~15s umjesto do 60s).
  - **Grupisanje u požare** (`_poziGrupisi`, prag `_POZ_GRUPA_M`=1500m): isti
    požar vide RAZLIČITI sateliti/preleti — bez grupisanja "12 aktivnih
    detekcija" zvuči kao 12 požara umjesto 1 praćenog. Lista/sažetak/toast
    sad broje POŽARE (`_poziBrojRijecPozar`, muški rod — zaseban od
    `_poziBrojRijec` jer sklonidba mijenja i pridjev, ne samo imenicu).
  - **Vremenski okvir 24h/48h/7d** (`_poziOkvir`/`_POZ_OKVIRI`) — FIRMS iste
    izvore objavljuje u tri prozora, korisnik bira.
  - **"Novo od zadnje provjere"** (`_poziOznaciNove`, `localStorage
    tvlake_pozari_vidjeno`) — ključ požara (zaokružene koordinate) se pamti
    između učitavanja; forester na terenu odmah vidi ŠTA je novo bez da
    upoređuje ručno.
  - **Opcioni FIRMS MAP_KEY** (`_poziMapKey`/`_poziApiUrl`, `localStorage
    tvlake_pozari_mapkey`) — korisnik se SAM besplatno registruje na
    `firms.modaps.eosdis.nasa.gov/api/map_key/` (samo email, aplikacija taj
    email nikad ne vidi ni ne šalje) i zalijepi ključ u panelu. Dodaje Area
    API kao PETI, bbox-scoped izvor na DRUGAČIJOJ ruti servera (`/api/` vs
    `/data/`) — moguće da ima drugačiju CORS politiku od arhive.
  - **Vjetar kod najbližeg požara** (`_poziVrijeme`/`_poziOsvjeziMeteo`,
    Open-Meteo — ISTI API/pattern već dokazano CORS-prijateljski u ovoj app
    za N.V./elevaciju) + `_poziVjetarPrijeti` upozorenje kad vjetar duva OD
    požara KA korisniku (meteorološka konvencija: `wind_direction` je smjer
    ODAKLE vjetar duva, vatra ide u suprotnom). **Namjerno se NE kešira za
    offline** — prikazati JUČERAŠNJI smjer vjetra kao trenutan bi bilo opasno
    pogrešno usred stvarnog požara; bez mreže kartica se jednostavno ne
    prikaže.
  - **Namjerno NIJE dodato**: procjena izgorjele površine u hektarima iz broja
    detekcija — VIIRS/MODIS piksel je "vreo piksel", ne stvarna granica
    požara, i app već ima ISPRAVAN, precizniji alat za to (EFFIS opožarene
    površine, `_OVL.opozareno`). Umjesto toga grupa nosi `spanM` (najveća
    udaljenost između dvije detekcije u grupi) — geometrijska činjenica iz
    GPS koordinata, ne izmišljen broj.
- **Paralelno NIJE uvijek brže — na izgladnjeloj vezi je gore** (v3.104.1):
  drugi terenski test (sa MAP_KEY-em, VPN-om i vezom od ~1.4 KB/s, okvir "7
  dana") dao je 1× "blokiran" + 4× `signal timed out`. To je bio dokaz da
  v3.104.0 paralelizacija ima naličje: arhivski FIRMS CSV-ovi su izvozi za
  CIJELU Evropu (7-dnevni ide u megabajte), pa četiri istovremena preuzimanja
  dijele istu mrvicu propusnosti i **nijedno** ne stigne prije isteka —
  redom bi barem jedno prošlo. Zato sada:
  - Kad MAP_KEY POSTOJI, dohvaća se **samo** bbox Area API (krug oko
    korisnika, djelić veličine), a arhive se preskaču; ako ključ padne,
    arhive ostaju kao rezerva (`_poziDohvati` → `_poziDohvatiArhive`).
    Provjereno u browseru: bez ključa 4 arhive/0 API, sa ključem 0 arhiva/1
    API, sa neispravnim ključem 1 API + 4 arhive (rezerva radi).
  - Timeout za arhive podignut na 30s (veliki fajlovi), API ostaje 20s.
  - **Tip kvara se sada razlikuje i prevodi** (`_poziGreskaTxt`): `TypeError`
    → "odbijeno odmah (CORS ili nema mreže)", `TimeoutError`/`AbortError` →
    "nema odgovora na vrijeme (veza visi)". To su različiti problemi sa
    različitim rješenjima, a ranije je kroz UI curila sirova engleska poruka
    `signal timed out` iz `AbortSignal.timeout()`.
  - `_poziSavjet` bira savjet prema tipu kvara (sve isteklo → skrati okvir na
    24h, isključi VPN, unesi MAP_KEY; sve odbijeno → CORS/nema mreže objašnjenje),
    umjesto da uvijek ispisuje isti tekst o CORS-u.
- **Native HTTP most `AndroidNet` — CORS se NE može zaobići iz JS-a** (v3.105.0):
  treći terenski test je bio presudan — dobra veza (215 KB/s), najmanji okvir
  (24h), unesen MAP_KEY, i **svih pet izvora "odbijeno odmah"**, uključujući
  `/api/` rutu. Time je potvrđeno: FIRMS ne šalje CORS zaglavlja ni za arhivu
  ni za Area API, a CORS je pravilo BROWSERA koje JavaScript ne može zaobići
  nikakvim trikom (proxy servisi su tuđi serveri — nepouzdani i nisu rješenje
  za alat na koji se oslanja neko na terenu).
  - **U APK-u rješenje postoji**: native Java HTTP poziv nema CORS. Dodan je
    `MainActivity.NetBridge` (`webView.addJavascriptInterface(..., "AndroidNet")`,
    isti obrazac kao `AndroidGps`/`AndroidShare`). JS strana:
    `_nativeNetDostupan`/`_nativeNetFetch`/`_nativeNetOdgovor`, a
    `_poziDohvatiJedan` prvo proba most pa tek onda `fetch()`.
  - **Most NIJE opšti proxy** — samo `https` i samo `*.modaps.eosdis.nasa.gov`.
    Bez tog ograničenja bi bilo koji JS na stranici (uključujući nešto ubačeno
    kroz uvezeni KML/GeoJSON) mogao preko native sloja dohvatiti bilo šta,
    zaobilazeći sve zaštite koje browser inače nameće. Novi izvor koji treba
    most = novi unos u `dozvoljenHost`, svjesno i namjerno.
  - Tijelo se prenosi kao **Base64** (`Base64.NO_WRAP` → `atob` + `TextDecoder`)
    jer bi CSV sa navodnicima/prelomima reda/dijakritikom razbio ubacivanje u
    JS; svaki string koji ide u `evaluateJavascript` se escape-uje (`jsStr`).
  - **U web verziji (GitHub Pages) blokada OSTAJE** — tamo `AndroidNet` ne
    postoji pa se koristi stari `fetch()` put. `_poziSavjet` to sad i kaže
    otvoreno umjesto da nudi MAP_KEY kao rješenje (terenski test je dokazao
    da ključ ne pomaže protiv CORS-a). "Provjeri izvore" u prvom redu ispiše
    **način pristupa** (native vs browser) — bez toga se ne može znati koji
    je put uopšte testiran.
  - **Traži pun rebuild u Android Studiju** (mijenjan je `.java`) — sam
    `copy-assets` NE prenosi Javu, vidi pravilo o APK buildu gore.
  - Test: `tests/js/pozari.test.js` (JS polovina mosta — Base64/UTF-8,
    odbijanje, istek kad native strana zanijemi). Java se iz sandboxa ne može
    kompajlirati (nema Android SDK-a), pa je provjerena strukturno.
- **Global Forest Watch kao DRUGI SERVER za iste detekcije (v3.106.0)**: GFW
  preuzima NASA VIIRS podatke i servira ih sa `data-api.globalforestwatch.org`,
  koji ima SVOJU CORS politiku. Pošto je GFW-ova vlastita karta browser-app
  koja zove baš taj API, postoji realna šansa da prolazi tamo gdje NASA-in ne
  prolazi — i to je JEDINI razlog dodavanja (nije "više podataka", nego DRUGI
  PUT do istih). `_poziGfwUrl`/`_poziParseGfwJson`/`_poziGfwKljuc`.
  - Traži besplatan ključ sa GFW naloga, šalje se kao **`x-api-key` zaglavlje**.
    Vlastito zaglavlje u browseru okida **CORS preflight (OPTIONS)** — ako ga
    GFW ne odobri, pada i prije upita. U APK-u ne smeta (native most nema CORS),
    pa `_poziDohvatiJedan` sad prima `opts.headers` i prosljeđuje ih i native
    mostu (`NetBridge.fetchText` četvrti parametar, JSON sa zaglavljima) i
    `fetch()`-u. `data-api.globalforestwatch.org` je dodan u `dozvoljenHost`.
  - Parser je **pluggable** (`opts.parser`/`opts.provjera`) jer FIRMS vraća CSV
    a GFW JSON; sve ostalo (native/fetch put, mjerenje, prevod greške) je isto
    pa se ne duplira. GFW tačka se svede na ISTI oblik kao FIRMS (`la/lo/dt/
    sat/conf/frp/noc/rez`) da grupisanje/keš/prikaz ne moraju znati porijeklo.
  - **FRP je `NaN`, ne 0** — GFW u ovom pogledu ne vraća snagu požara, a 0 bi
    značilo "izmjereno nula", što nije isto kao "nije izmjereno".
  - **NAMJERNO NISU dodati GFW alarmi za sječu (GLAD-L/GLAD-S2/RADD)**, koliko
    god zvučali kao savršena stvar za šumariju: GLAD-L pokriva samo pojas
    30°N–30°S, GLAD-S2 samo Amazon, RADD samo vlažne trope. **Bosna je na
    ~44.9°N — daleko van svih.** Dodati ih značilo bi trajno prazan sloj iz
    kojeg se ne vidi je li mirno ili je pao izvor — tačno ona greška zbog koje
    je rasterski sloj iz v3.103.0 i bačen. Jedini GFW alarm sa GLOBALNOM
    pokrivenošću je **DIST-ALERT** (sve vegetacijske smetnje, ne samo šuma) —
    on bi pokrivao BiH i vrijedan je kandidat, ali je zaseban proizvod (nije
    "požar") pa nije nabacan uz ovu izmjenu.
  - Sažetak sad IMENUJE izvor kad je samo jedan ("Global Forest Watch") umjesto
    da broji ("1 izvor") — sa terena je važnije znati KOJI je server prošao.
    Sklonidba: `_poziBrojRijecIzvora` (1 izvor / 2+ izvora).
- **Udaljenost do požara i klik-navigacija (v3.106.1)**: dva stvarna bug-a sa
  ekipe koja testira na terenu.
  - **Udaljenost je tiho padala na centar karte** kad GPS nema fix
    (`_poziRefTacka` fallback) — za alat o BEZBJEDNOSTI to nije samo manje
    precizno, nego aktivno POGREŠNO: korisnik je mogao ranije pomjeriti/
    zumirati kartu bilo gdje (drugi odjel, drugi kraj karte), pa bi "5 km"
    prikazano na osnovu centra karte moglo biti kilometrima pogrešno u odnosu
    na stvarnu udaljenost. `_poziToggle(true)` sad, ako `lastP` (GPS fix) još
    ne postoji, pokreće GPS (`startGPS()`, ISTI watch koji koristi 📍 dugme na
    karti — `fabLokacija`) i tiho ponovo učita čim stigne prvi fix
    (`_poziCekajGps`, poll na 500ms / odustani nakon 15s, isti obrazac kao
    `fabLokacija`). Dok se čeka, `_poziMeta.refGps` je `false` i `_poziSazetak`
    to NAPADNO ispisuje ("⚠ od centra karte, ne tvoje pozicije") umjesto tihe
    fusnote — ranije je to pisalo SAMO u popup-u pojedinačnog markera, ne i u
    statusnoj liniji/listi/toast-u gdje ga korisnik prvo vidi.
  - **Klik na požar u listi nije vidljivo navigirao nigdje** — `_poziZoom`
    je pomjerao `map.setView(...)`, ali #pozari-panel je OTVOREN PREKO CIJELE
    KARTE (isti obrazac kao Doznaka/Vlake), pa je karta iza njega SAKRIVENA.
    Korisnik klikne, ništa se vidljivo ne desi, i mora ručno otići na Kartu da
    provjeri je li se uopšte nešto pomjerilo. Sad `_poziZoom` prvo zove
    `switchTab('karta')` (isti obrazac kao `_poziPrijavi`), pa TEK POSLIJE
    (unutar `setTimeout` — `switchTab('karta')` sam zove `map.invalidateSize()`
    poslije 50ms jer je karta bila `display:none` i Leaflet ne zna svoju pravu
    veličinu) pomjera pogled i otvara popup markera.
  - Provjereno u browseru (Playwright): klik na požar mijenja aktivni tab na
    "Karta" i centrira TAČNO na koordinate požara; GPS mock koji "uhvati"
    fix poslije 1.5s pokazuje upozorenje prije toga i ispravnu udaljenost
    (5.16 km, ne udaljenost od stare pozicije karte) poslije. 3 nova testa u
    `tests/js/pozari.test.js` (52 ukupno) za `_poziSazetak` upozorenje.
- **Podtab Sječa/vjetroizvale, markeri grupisanja, upozorenja (v3.107.0)**:
  - **Podtabovi u panelu** (`_poziPodtab`/`_poziPostaviPodtab`, `localStorage
    tvlake_pozari_podtab`): "🔥 Požari" i "🪵 Sječa / vjetroizvale". Sječa je
    ZASEBAN satelitski proizvod (smetnja vegetacije), ne požar — ali dijeli
    kontekst "šta se dešava u mojoj šumi", pa dijeli panel umjesto da traži
    svoj tab u traci (koja je puna). `_poziRenderPanel` sad samo crta traku
    podtabova i delegira na `_poziSadrzajHtml`/`_sjeSadrzajHtml`.
  - **Sječa koristi `gfw_integrated_alerts`, NE `umd_glad_dist_alerts`
    zasebno** — integrisani sloj objedinjuje GLAD-L, GLAD-S2, RADD i
    **DIST-ALERT**, a DIST-ALERT je JEDINI od njih sa globalnom pokrivenošću
    (ostali su tropi; BiH je na ~44.9°N). Imena polja su mu dosljedna
    (`gfw_integrated_alerts__date`/`__confidence`), dok dokumentacija za
    zaseban DIST-ALERT dataset miješa `umd_glad_landsat_alerts__*` polja.
    Traži isti GFW ključ kao požari. `_sjeUrl`/`_sjeParse`/`_sjeLoad`.
  - **Parametri grupisanja se RAZLIKUJU po proizvodu**: VIIRS piksel je 375 m
    (prag 1500 m), DIST-ALERT je 30 m (prag `_SJE_GRUPA_M`=300 m). Zato su
    `_poziGrupisi(pts, pragM)` i `_poziOznaciNove(grupe, kljuc, preciznost)`
    parametrizovani. **`_poziEvtKljuc` preciznost je bitna**: podrazumijevanih
    100 (~1.1 km) bi za sječu spojilo dvije sječine na 400 m u isti ključ i
    druga nikad ne bi bila "nova" — zato sječa koristi 1000 (~110 m).
  - **Površina se procjenjuje SAMO za sječu, ne za požare**: DIST-ALERT piksel
    od 30 m označava stvarno izmijenjenu vegetaciju pa `broj × 900 m²` ima
    smisla kao "≈ X ha"; VIIRS piksel je "vreo piksel", ne izgorjela površina,
    i tamo takva računica ostaje NAMJERNO izostavljena (v3.104.0).
  - **Markeri grupisanja na karti**: lista je odavno pokazivala "1 požar, 6
    detekcija", ali karta je i dalje crtala 6 pinova jedan preko drugog. Sad
    grupa ima JEDAN marker sa brojem (`.poz-mk-grupa`), a pojedinačni pikseli
    ostaju kao sitne tačke (`.poz-mk-mala`) — broj kaže koliko puta je viđen,
    tačke pokazuju stvarni doseg (piksel je podatak, ne smije se sakriti).
    Sječa ima kvadratne markere (`.sje-mk*`) da se razlikuje od požara i kad
    su boje slične. `_poziZoom`/`_sjeZoom` sad koriste `g._mk` (referenca
    zakačena pri crtanju) umjesto traženja po indeksu u nizu.
  - **Upozorenje na nov požar** (`_poziNotifToggle`, prag 10/25/50 km,
    provjera na 15 min, `show-pozar-notification` u `sw.js`). **Dometu se ne
    laže**: radi dok je aplikacija pokrenuta (i u pozadini dok je Android ne
    ugasi), NE kad je potpuno zatvorena — CLAUDE.md već dokumentuje da OEM
    battery manager ubija cijeli proces, pa bi obećanje "javićemo ti i ugašeno"
    bilo lažno. UI to kaže otvoreno. `_POZ_NOTIF_SEEN` pamti za šta je već
    javljeno da isti požar ne zvoni pri svakom osvježavanju.
  - Provjereno u browseru: 16 detekcija → 2 požara, marker sa "12", 16 sitnih
    tačaka; sječa 3 alarma → 2 grupe; notifikacija poslana ka SW-u sa tačnim
    naslovom/tijelom; klik na alarm prebacuje na Kartu i centrira. 61 test.
  - **Zamka pri Playwright testiranju**: `p.evaluate(() => map.setView(...))`
    BEZ vitičastih zagrada vraća Leafletov map objekat, koji Playwright
    pokušava serijalizovati (cikličan, sa DOM čvorovima) i pukne uz poruku
    "Execution context was destroyed, most likely because of a navigation" —
    koja navodi na pogrešan trag (nema nikakve navigacije). Uvijek pisati
    `() => { map.setView(...); }`. Usput: app NAMJERNO reloada stranicu kad
    SW preuzme kontrolu (v3.111.4: vremenski prag 5s po tabu, ne "najviše
    jednom ikad" — vidi zamku "Više verzija zaredom u istoj kartici" ispod),
    pa test treba sačekati `sessionStorage.getItem('sw-reloaded-at')` da
    postoji prije mjerenja.
- **Trake udaljenosti u listi požara (v3.108.0)**: lista se RAŠČLANJUJE na tri
  trake (`_POZ_TRAKE` — do 20 km / 20–40 km / preko 40 km), ne filtrira —
  požar na 90 km je i dalje u krugu od 150 km i ostaje vidljiv, samo pod
  zaglavljem "Preko 40 km" da ne konkuriše vizuelno onome na 5 km. `_poziEvts`
  je već sortiran po udaljenosti pa se svaka traka izdvaja jednim filter-om;
  `onclick="_poziZoom(i)"` MORA nositi ORIGINALNI indeks iz `_poziEvts` (ne
  poziciju unutar trake) — ista klasa greške kao dokumentovano "Pozicija u
  DOM-u NIJE indeks u nizu" gore, ovdje pokrivena testom koji namjerno miješa
  redoslijed traka da uhvati baš tu zamku. Svaka traka prikazuje do
  `_POZ_PO_TRACI`=6 požara pa "…i još N", a brojka u zaglavlju ("Preko 40 km
  (12)") uvijek broji SVE u toj traci, ne samo prikazane.
- **Sort/filter liste požara + suženje radijusa na 100 km (v3.110.0)**: na
  eksplicitan zahtjev dodan je `_POZ_SORTOVI` izbor iznad liste — "Bliže prvo"
  (zadano), "Dalje prvo", "Novije prvo" (`_poziSort`/`_poziPostaviSort`,
  `localStorage tvlake_pozari_sort`). **Trake udaljenosti (v3.108.0) imaju
  smisla SAMO za "bliže prvo"** — taj sort ih zadržava nepromijenjene jer je
  `_poziEvts` već rastuće sortiran po udaljenosti; ostala dva načina namjerno
  prikazuju RAVNU listu bez traka (kapa `_POZ_LISTA_MAX`=18, "…i još N") jer bi
  sortiranje po vremenu miješalo bliske i daleke požare pa bi podjela na trake
  bila zbunjujuća. `_poziListaHtml` u sva tri slučaja pravi NOVI poredak nad
  kopijom parova `{g,i}` — `i` (indeks koji `onclick="_poziZoom(i)"` nosi)
  ostaje ORIGINALNI indeks u `_poziEvts`, isti princip kao kod traka. Uz to je
  `_POZ_RADIUS_KM` sužen sa 150 na 100 km (eksplicitan zahtjev) — utiče na sve
  što ga čita (`_poziFilterBlizu`, tekst "krug X km" u statusu/toastu/karticama)
  bez posebne izmjene na tim mjestima jer svi čitaju istu konstantu.
- **Blokirajuća poruka PRIJE pokušaja je gora od greške POSLIJE pokušaja**
  (v3.108.1): podtab Sječa je pri uvođenju (v3.107.0) sakrivao CIJELI prekidač
  i sadržaj iza teksta "za ovaj sloj treba GFW ključ" ako ključ nije unesen —
  korisnik ne bi mogao ni pokušati dok ne ode do drugog podtaba. `_sjeLoad` je
  već imao ISPRAVNO ponašanje (`_sjeMeta.greska='nema-kljuca'` kad se prekidač
  uključi bez ključa) — blokada iznad njega je bila suvišan DRUGI gate koji je
  samo dodavao trenje. Uklonjen: prekidač je sad UVIJEK vidljiv (isti obrazac
  kao Požari), a nedostatak ključa se prikazuje kao obična, čitljiva greška
  TEK kad korisnik stvarno pokuša — sa uputstvom šta uraditi, ne sirovim
  internim kodom `'nema-kljuca'` (taj sentinel se prevodi u `_sjeSadrzajHtml`,
  ne procuri u UI). Isti princip kao Požari-jev `_poziProvjeriIzvore`: pusti
  korisnika da proba, objasni šta je pošlo po zlu tek ako pođe.
- **Panel bez svog taba u traci MORA imati dugme Nazad** (v3.103.2): Požari se
  otvaraju iz Menija (`switchTab('pozari')` u `.mdrop-item`), a ne iz `#tab-bar`
  — traka je već puna sa 7 tabova i požari nisu svakodnevni alat kao Vlake/
  Doznaka. Posljedica: `switchTab` označava aktivni tab tako što traži
  `.tab-btn` čiji `onclick` sadrži `switchTab('<tab>')`, pa kad tog dugmeta nema
  **nijedan tab nije istaknut** — korisnik ostane u panelu bez očitog povratka
  (mora pogoditi da klikne Karta). Zato `#pozari-panel` ima u zaglavlju dugme
  `switchTab('karta')` (`#ic-nazad`). Svaki NOVI panel koji se otvara iz Menija
  umjesto iz trake treba isto dugme.
- **Slojevi karte (v3.103.0)**: Konture (izohipse) i Pokrivenost zemljišta
  (ESA WorldCover — zamijenio EOX Sentinel-2 na istom mjestu u layer-sheetu,
  vidi `TL['🌍 Sentinel']`). Konture su BESPLATNE mrežno
  — crtaju se iz VEĆ preuzetog Terrarium DEM-a (`_getTerrariumTile`/`_TERR_CACHE`,
  isti keš kao Nagib/N.V./Ekspozicija), marching-squares u `_drawContours`/
  `_msCellSegments`. WorldCover i EFFIS slojevi su WMS servisi (bbox `GetMap`, ne XYZ
  predložak) — `makeCachedTileLayer(cacheName, L.TileLayer.WMS)` (drugi
  parametar, opcion) daje im ISTU keš/timeout/retry logiku kao Topo/Satelit/
  Karta. Test: `tests/js/dem-contours.test.js`.
- **Vremenska traka — Esri World Imagery Wayback (v3.111.0)**: na zahtjev "kao
  Google Earth, da mogu vraćati snimak" — Google sam nema besplatan API bez
  ključa za istorijske snimke, ali Esri javno i bez ključa nudi ISTO: arhivu
  prošlih verzija SVOJE World Imagery podloge (ista koju app već koristi kao
  "🛰 Satelit"), unazad do 2014, novi release otprilike mjesečno. Bitno za
  korisnika: ZIMSKI snimak (bez lišća na lišćarima) mnogo jasnije pokazuje
  četinare, šumske puteve i prosjeke nego ljetni — dugme "🌨 Zima" u pikeru
  skače na najnoviji zimski release (`_wbNajblizaZima`, mjesec 12/01/02).
  **NIJE dnevni snimak za bilo koju tačku svijeta** — mozaik se ažurira po
  dijelovima svijeta u različitim intervalima, pa izabrani datum znači "ovo
  je bilo najnovije dostupno u tom release-u", ne garantovano baš taj dan na
  tvojoj lokaciji — status ispod pikera to izričito piše, ne samo datum.
  - Config JSON (`waybackconfig.json`, `s3-us-west-2.amazonaws.com`, javan,
    bez ključa — potvrđeno uživo prije ožičavanja, ne nagađano kao GFW
    prognoza koja je odbijena) daje listu release-a; svaki već nosi PUN tile
    URL template (`{level}/{row}/{col}` = standardni Web Mercator XYZ), ne
    treba ručno slagati URL. Datum je ugniježđen u `itemTitle`
    ("World Imagery (Wayback 2026-08-05)"), NIJE poseban JSON field — prvi
    regex pokušaj (`/\((\d{4}...)\)/`, tražio `(` NEPOSREDNO prije datuma) je
    promašio jer je stvarni format "(Wayback DATUM)" — datum prati "Wayback "
    razmak, ne otvorenu zagradu. Uhvaćeno testom (`tests/js/wayback.test.js`)
    prije push-a, ne na terenu.
  - Wayback PRIVREMENO zamjenjuje bazni sloj (`_wbHideBase`/`_wbRestoreBase`)
    dok je uključen — NAMJERNO ne dira `_saveLastMap`/`_activeLayerKey` stanje
    trajno, jer bi inače ponovno otvaranje app-a moglo tiho pokazati snimak iz
    2019. umjesto trenutnog stanja. Isti `_wbTileLayer` (jedna instanca) mijenja
    URL preko `.setUrl()` kad korisnik promijeni datum — ne pravi se nova
    instanca po datumu.
  - CORS na `wayback.maptiles.arcgis.com` NIJE bilo moguće potvrditi iz
    sandboxa (isti domen-egress limit kao za svaki nov mrežni sloj — vidi
    zamke ispod) — ista ArcGIS Server infrastruktura kao već dokazano radeći
    `server.arcgisonline.com`, razumna pretpostavka, ali treba potvrdu na
    uređaju. `makeCachedTileLayer` (isti obrazac kao Topo/Satelit) već tretira
    pali fetch kao praznu providnu pločicu, ne rušenje.
  - Novi keš bucket `tvlake-wayback-v1` — dodat u `_CMGR_ROWS` (Upravljanje
    keširanim kartama) i u `sw.js` routing (`_tileRespond`), isti obrazac kao
    svaki dosadašnji tile host. Config JSON se NE kešira u Cache Storage —
    ima svoj `localStorage` keš (`_wbUcitajReleases`, offline-first isti
    obrazac kao FIRMS detekcije) jer je to lista release-a, ne pločica.
- **Sentinel-2 (Copernicus Data Space Ecosystem) — svjež snimak za praćenje
  opožarenosti (v3.128.0)**: na zahtjev "ubaci Copernicus Sentinel-2 da pratim
  stanje opožarenosti". `AskUserQuestion` je razriješio dvije razgranate
  odluke PRIJE pisanja koda: (1) svjež pravi Sentinel-2 snimak (istinite
  boje), ne postojeći EFFIS mjereni poligon niti stari cloudless mozaik — ovo
  je DOPUNA postojećoj EFFIS "Opožarene površine" kartici u Požarima, ne
  zamjena; (2) korisnik nema CDSE nalog ali je spreman napraviti ga.
  - **Isti "privremeno zamijeni baznu podlogu" obrazac kao Vremenska traka**
    (`_s2On`/`_s2PrevKey`, NAMJERNO ne u localStorage — isti razlog kao
    Wayback, da app ne otvori stari/nerelevantan snimak tiho pri sljedećem
    pokretanju). `_s2HideBase`/`_s2RestoreBase` MEĐUSOBNO ISKLJUČUJU Wayback
    (dva "zamijeni bazu" alata istovremeno bi se samo preklapala) — provjera
    ide U OBA SMJERA: `_s2HideBase` gasi Wayback ako je uključen, a
    `_wbHideBase` (dopunjen ovom izmjenom) gasi Sentinel-2 ako je uključen.
  - **OAuth2 (client credentials), ne prosta MAP_KEY/x-api-key vrijednost** —
    CDSE zahtijeva token exchange (`_S2_TOKEN_URL`, POST client_id+secret →
    kratkotrajan Bearer token, keširan u memoriji do isteka −30s marže,
    `_s2TokenUzmi`) i taj token ide kao `Authorization` header na WMS GetMap
    poziv — NE može u `<img src>` URL kao FIRMS MAP_KEY. Zato je
    `makeCachedTileLayer` (dijeljena tile-keš/retry/fallback logika za SVE
    slojeve karte) dobio nov, OPCIONI `options.authHeadersFn` (async, vraća
    zaglavlje ili null) čitan u `fetchTile` TAČNO PRIJE svakog zahtjeva —
    SVI dosadašnji slojevi ga nemaju (`undefined`) pa im se ponašanje NE
    mijenja (`headers: undefined` je identično kao prije), a neuspjeh
    (baci/reject) se guta i tretira kao "bez zaglavlja" (server odbije sa
    401, ide kroz ISTI retry/fallback/prazna-pločica put kao svaki drugi
    neuspjeh) — ne kao pad cijelog dohvata.
  - **Dijeljeni pristup za CIJELU firmu, admin ga unosi jednom** — isti
    obrazac kao FIRMS MAP_KEY/GFW ključ (v3.124.0): nova tabela
    `sentinel2_kljucevi` (singleton red, RLS SELECT za `je_odobren()`, upis
    isključivo kroz `admin_set_sentinel2_kljucevi` SECURITY DEFINER gejtovan
    na `je_admin()`). Četiri polja umjesto jednog (`client_id`/`client_secret`/
    `instance_id`/`layer`) jer CDSE traži OAuth klijent + Sentinel Hub
    "Configuration Utility" instancu (koji sloj se traži) + naziv sloja
    unutar nje (admin ga sam imenuje pri kloniranju konfiguracije, zato je
    polje a ne fiksna vrijednost). `client_secret` NIJE tretiran kao
    `app_secrets` tajna (SECURITY DEFINER-only, klijent ga nikad ne vidi) —
    ISTA odluka i isti razlog kao za FIRMS/GFW: token exchange se radi
    KLIJENTSKI sa svakog uređaja, pa ključ mora biti čitljiv svakom odobrenom
    korisniku; server-side (pg_net) exchange bi bio "sigurniji" na papiru, ali
    pg_net je asinhron (fire-and-forget, odgovor u `net._http_response`) bez
    provjerenog sinhronog "zovi pa čekaj" puta — rizik neprovjerenog
    mehanizma je veći od dobiti. UI polje se **NE SAKRIVA CSS-om nego se NE
    GENERIŠE** za ne-admina (`_s2RenderSekcija`), isti princip kao Požari.
  - **CORS na `sh.dataspace.copernicus.eu`/`identity.dataspace.copernicus.eu`
    NIJE bilo moguće potvrditi iz sandboxa** (isti limit kao svaki nov mrežni
    sloj — `WebFetch` na CDSE dokumentaciju je vratio `EGRESS_BLOCKED`, pa je
    WMS URL/OAuth format sastavljen iz `WebSearch` rezultata, ne uživo
    provjerene dokumentacije). "Provjeri pristup" (`_s2ProvjeriPristup`) je
    alat za teren — token pa jedan probni GetMap poziv, čitljiva poruka o
    TIPU kvara (`_poziGreskaTxt`, PONOVO iskorišten, ne dupliran). Ako CORS
    ipak blokira u browseru, isti put kao FIRMS (v3.104.0→v3.105.0): PRVO
    dokazati na terenu da `fetch()` pada, TEK ONDA dodavati native `AndroidNet`
    most (preuranjen native kod bez dokaza da treba je nepotreban rizik/posao)
    — za sada NAMJERNO nema nikakvih `.java`/`AndroidManifest.xml` izmjena.
  - **Vremenski raspon + MAXCC bira korisnik** (`_S2_RASPONI`: 7/14/30/90
    dana, `localStorage`) — Sentinel-2 ne prolazi svaki dan (~5 dana), pa WMS
    `TIME=START/END` raspon (ne fiksan datum) vraća najbolji dostupan snimak
    u tom prozoru; `MAXCC` (10/20/30/50/100%) ograničava oblačnost. Status
    tekst eksplicitno kaže "nije garantovano baš danas" — isti princip kao
    Waybackova napomena o release datumu.
  - Novi keš bucket `tvlake-sentinel2-v1` — `_CMGR_ROWS`, `sw.js` routing
    (`sh.dataspace.copernicus.eu` se kešira; `identity.dataspace.copernicus.eu`,
    OAuth token endpoint, je NAMJERNO ISKLJUČEN iz keša, isti princip kao
    supabase.co/open-meteo). Tile URL nosi Authorization header koji NIJE dio
    cache ključa — sadržaj pločice je isti bez obzira na token, keš i dalje
    radi ispravno.
  - **Migraciju `20260910_sentinel2_kljucevi.sql` treba ručno pokrenuti u
    Supabase SQL Editoru** — bez nje tabela ne postoji i `_s2KljucUcitaj`/
    `_s2AdminSacuvajKljuceve` tiho ne rade ništa (oba su u `try/catch`).
  - Testovi: `tests/js/sentinel2.test.js` (20) — čista logika (vremenski
    raspon, raspon/MAXCC pad na zadano, keš ključeva otporan na korupciju,
    OAuth token keš/istek/greška) + `makeCachedTileLayer`-ov `authHeadersFn`
    (zaglavlje se šalje, greška se guta bez pada dohvata, postojeći slojevi
    bez te opcije rade nepromijenjeno) nad STVARNIM kodom. **Zamka**:
    `tile-bloburl.test.js`-ov mock Leaflet sloja (`makeFakeL`) nije imao
    `this.options` (pravi Leaflet ga uvijek postavlja) — `this.options.
    authHeadersFn` je pucao SAMO u tom testnom mocku, ne u produkciji;
    popravljeno dodavanjem `this.options = opts` u mock, ne u produkcijskom
    kodu.
- **Heatmap gustine detekcija u Požarima (v3.112.2)**: na zahtjev "kao na
  firemap.live" — dodatak ispod postojećih markera/grupa, NE zamjena (zamjena
  bi pokvarila `_poziZoom`-ov klik-iz-liste-otvara-popup mehanizam, `g._mk`,
  koji je već pokriven testovima). NAMJERNO NIJE učitano sa CDN-a (npr.
  Leaflet.heat) — cijela ova sesija je potrošena na probleme sa vanjskim
  mrežnim izvorima (FIRMS/GFW/EFFIS), pa je isti vizuelni efekat napisan
  direktno u `_PoziHeat` (`L.Layer.extend`, ~90 linija) bez ijedne nove mrežne
  zavisnosti. Tehnika je standardna (ista koju interno koristi Leaflet.heat/
  simpleheat.js): svaka tačka crta mek radijalni "blob" na pomoćni canvas s
  NISKOM providnošću (`globalAlpha` podrazumijevano 0.15, ne 1) — preklapajući
  blobovi se PRIRODNO zbrajaju (`source-over` kompozicija), pa gušće mjesto
  (učestale detekcije istog požara) ispadne zasićenije. Alfa kanal se onda čita
  piksel-po-piksel i prevodi u boju preko 256-bojne palete (plava→zelena→
  žuta→crvena).
  **Dvije stvarne greške uhvaćene Playwright reprodukcijom PRIJE push-a** (ne
  nagađane, izmjereno slikom):
  1. Podrazumijevani `globalAlpha=1` po tački — svaki blob je bio odmah
     potpuno neproziran, pa preklapanje nije imalo šta da zbraja (usamljena
     tačka je izgledala identično "vruće" kao gust klaster). Ispravljeno na
     0.15 podrazumijevano.
  2. Paleta boja je bila OBRNUTA (`addColorStop(1 - stop, ...)`) — gušći
     klaster je ispadao PLAVI (hladno), a usamljene tačke ŽUTE/NARANDŽASTE
     (toplije) — potpuno suprotno namjeri. Uzrok: pogrešna pretpostavka da
     `getImageData`/canvas gradient trebaju flip oko Y ose; oba idu u ISTOM
     smjeru (red 0 = vrh = alfa 0), flip nije bio potreban.
  Test reprodukcije: lokalni Leaflet + izvučen `_PoziHeat` iz `index.html`,
  40 nasumičnih tačaka na jednoj lokaciji (gust klaster) + 3 razdvojene
  usamljene tačke, mjereno EKRANOM prije i poslije svake izmjene — tek treći
  screenshot je pokazao ispravan rezultat (crven/vruć klaster, blijedo plave
  usamljene tačke). Prekidač "🔥 Prikaži i kao heatmap" se pojavljuje samo
  dok je uključen glavni prekidač "Prikaži detekcije", `_poziHeatOn`/
  `_poziHeatSet` čuvaju izbor u `localStorage` (`tvlake_pozari_heat`).
- **Heatmap boja → svijetlo narandžasta + okvirni pravac širenja požara
  (v3.112.3)**: dva dijela istog zahtjeva.
  - **Heatmap paleta** promijenjena sa rainbow (plava→zelena→žuta→crvena) na
    monohromatsku svijetlo narandžastu skalu (`#fed7aa`→`#fdba74`→`#fb923c`→
    `#f97316`, isti Tailwind orange-200→600 raspon koji app već koristi za
    "🔥" akcente drugdje u Požarima) — na eksplicitan zahtjev korisnika, čisto
    stilska izmjena, tehnika (blob/alpha/paleta-lookup) iz v3.112.2 je
    nepromijenjena.
  - **Okvirni pravac širenja** (`_poziSmjerAzuriraj`/`_poziSmjerToggle`/
    `_poziSmjerOn`, `localStorage tvlake_pozari_smjer`) — NOVI prekidač u
    kartici vjetra ("🧭 Prikaži okvirni pravac širenja"), crta isprekidanu
    liniju + strelicu od najbližeg požara u smjeru kuda vatra TEŽI da ide.
    **Namjerno NIJE nazvano "prognoza"** — UI eksplicitno piše "Nije
    prognoza širenja — samo pravac kuda vatra TEŽI da ide (uzbrdo i niz
    vjetar)", jer stvarna prognoza širenja požara zahtijeva vlažnost goriva,
    vrstu vegetacije, temperaturu i puno više od dva ulaza; ovo je gruba
    heuristika od dva postojeća, već tačna izvora podataka.
    - **Dva ulaza, oba VEKTORSKI usrednjena** (`_poziSmjerBlend`, atan2 nad
      zbirom sin/cos komponenti — sprječava 0°/360° bug obične aritmetičke
      sredine, npr. prosjek 350° i 10° mora biti ~0°/360°, ne 180°):
      1. **Vjetar** — već postojeći `_poziMet.kodPozara.vjetarSmjer` (Open-
         Meteo, isti izvor kao postojeća kartica vjetra). Meteorološka
         konvencija je smjer ODAKLE vjetar duva, pa se za smjer ŠIRENJA
         koristi suprotan ugao (`+180 % 360`) — isti princip kao već
         dokumentovani `_poziVjetarPrijeti` iz v3.104.0.
      2. **Nagib terena (ekspozicija)** — NOVA funkcija `_poziAspektNaTacki`,
         ponovo koristi POSTOJEĆU Terrarium DEM infrastrukturu
         (`_getTerrariumTile`/`_terrariumDecodeTile`, isti keš kao Nagib/N.V./
         Ekspozicija/Konture) na zoom 12 (dovoljno za grub pravac, ne treba
         fina rezolucija profila puta) — vatra teži da ide UZBRDO (suprotno
         od `_gradeColor`/`_makeDemCanvasLayer` NIZBRDO konvencije, isti
         `atan2(-dzdx,dzdy)` obrazac, samo +180°).
    - **Udaljenost projekcije skalirana brzinom vjetra**
      (`Math.min(0.4 + vjetarMs*0.25, 2.5)` km) preko `turf.destination`
      (već učitana zavisnost u app-u, ista funkcija koja se koristi za
      buffer operacije drugdje) — jači vjetar = duža strelica, kapa na 2.5 km
      da se ne rasteže preko cijele karte na olujnom vjetru.
    - Radi SAMO za najbliži požar (`_poziEvts[0]`, lista je već sortirana po
      udaljenosti u zadanom "Bliže prvo" sortu) i SAMO kad postoji vjetar
      podatak za baš taj požar (`_poziMet.naj === g` provjera) — bez oba
      ulaza (nema DEM pločice, nema vjetra) sloj se tiho ne crta, ne baca
      grešku.
    - Poziva se iz istih mjesta gdje se već crta/briše heatmap (`_poziRender`,
      `_poziOsvjeziMeteo`, `_poziToggle(false)` čisti sloj pri isključivanju
      panela) — isti obrazac kao `_poziHeatLayer`.
    - **Verifikovano Playwright reprodukcijom PRIJE push-a** (izvučene stvarne
      `_termLon2x`/`_termLat2y`/`_terrariumDecodeTile`/`_poziAspektNaTacki`/
      `_poziSmjerBlend`/`_azimutSmjer` iz index.html, sintetički DEM koji
      raste ka istoku [uzbrdo=90°] + sintetički vjetar iz sjevera [gura vatru
      ka jugu=180°]): izračunati spoj je tačno 135° (JI/jugoistok, prosjek
      90° i 180°), a screenshot pokazuje liniju/strelicu koja stvarno ide
      dolje-desno (jugoistočno na karti sa sjeverom gore) — geometrija
      potvrđena, ne samo broj. 4 nova testa za `_poziAspektNaTacki` (ravno→
      null, nedostaje pločica→null, teren raste istočno→uzbrdo≈90°, teren
      raste južno→uzbrdo≈180°) + 3 za `_poziSmjerBlend` (prost prosjek,
      0°/360° wraparound, identični pravci) u `tests/js/pozari.test.js`
      (88 testova ukupno u tom fajlu).
- **Heatmap narandžasta paleta bila je NEVIDLJIVA na stvarnom terenu
  (v3.112.4)**: korisnik je odmah poslije v3.112.3 prijavio "nema oznake
  površine u narandžastoj boji" — ekran je pokazivao samo marker grupe i
  strelicu pravca širenja, bez ikakve heatmap mrlje, iako je (potvrđeno
  preko AskUserQuestion) prekidač "Prikaži i kao heatmap" bio uključen. Prije
  nagađanja napravljena Playwright reprodukcija (izvučen `_PoziHeat` iz
  index.html, simulirana topo podloga — zeleno/braon konturne linije,
  identičan princip kao ranije za grid-lines/tile-bloburl bugove): canvas se
  UREDNO nalazi u `demOverlay` pane-u i piksele ispravno računa — kod NIJE
  bio slomljen. Problem je bio ČISTO VIZUELNI kontrast: `_redraw()` crta
  svaku tačku sa `globalAlpha` podrazumijevano 0.15 (namjerno nisko od
  v3.112.2 — usamljena detekcija treba biti blijeda, "usijanost" dolazi tek
  preklapanjem). Dok je paleta bila rainbow (v3.112.2), najniža gustoća je
  bila PLAVA — hladan ton na toploj zeleno/braon topo podlozi ima prirodan
  kontrast čak i na 15% providnosti. Kad je paleta promijenjena na svijetlo
  narandžastu (v3.112.3, na eksplicitan zahtjev), isti 15% providnosti daje
  blijedu narandžastu na već zeleno/braon/bež pozadini — boje se stapaju,
  praktično nevidljivo, i to gore što su stvarne detekcije na terenu
  RIJETKO piksel-na-piksel preklopljene (grupišu se u isti "požar" unutar
  1500m praga, ali na tipičnom zumu to je razmak od desetina do stotina
  piksela, pa se alfa ne penje visoko preklapanjem).
  Popravka: podrazumijevani alfa podignut sa 0.15 na 0.4 (I DALJE ispod pune
  neprozirnosti — gušći klaster i dalje izgleda "vruće" jače od usamljene
  tačke, samo je usamljena tačka sada stvarno vidljiva). Paleta boja NIJE
  mijenjana (korisnik je eksplicitno tražio svijetlo narandžastu) — problem
  nije bila boja sama po sebi nego kombinacija te boje sa niskim alfa na
  toploj podlozi. Verifikovano sa tri varijante uporedo na istoj simuliranoj
  topo podlozi (trenutno stanje/alfa 0.15 vs alfa 0.4 vs alfa 0.45+zasićenija
  paleta) — alfa 0.15 je bio jedva vidljiva mrlja, alfa 0.4 jasno vidljiva
  narandžasta mrlja iste (svijetle) palete.
  **Pouka**: promjena BOJE vizuelnog sloja se ne može ocijeniti izolovano od
  PROVIDNOSTI i pozadine na kojoj se prikazuje — ista providnost koja je
  dobro funkcionisala sa jednom paletom (kontrastna boja) može biti potpuno
  neupotrebljiva sa drugom (boja bliska pozadini), čak i kad je kod
  identičan. Kad korisnik traži promjenu SAMO boje, provjeriti da li nova
  boja i dalje ima dovoljan kontrast na stvarnoj pozadini prije nego se
  proglasi gotovim — ovdje to nije urađeno prije v3.112.3 push-a (Playwright
  test iz v3.112.2 je koristio drugu paletu, pa test "prošao" ne znači da
  je nova kombinacija boja/alfa provjerena).

- **Projekcija opožarene površine (v3.113.0)**: na zahtjev "pretpostavi koji
  dio je izgorio na osnovu starijih požara, npr. ako požar gori duži vremenski
  period". Ovo je NAMJERNO odstupanje od odluke iz v3.104.0 (koja je odbila
  procjenu hektara iz BROJA detekcija) — i razlika je suštinska: ne množi se
  broj piksela nekim faktorom, nego se koristi GEOMETRIJA i VRIJEME stvarno
  izmjerenih vrelih piksela. `_poziOpozGeom`/`_poziOpozProjekcija`/
  `_poziOpozAzuriraj`, prekidač `_poziOpozToggle` (`localStorage
  tvlake_pozari_opoz_proj`), vlastita kartica iznad EFFIS kartice.
  - **Dva sloja geometrije, oba obavezna**: (1) unija baferovanih piksela
    (bafer = POLA senzorske rezolucije, `p.rez` 375 m VIIRS / 1000 m MODIS) —
    garantuje da nijedna detekcija ne ostane van poligona; (2) concave hull
    odozgo, koji popuni stvarno zatvorenu unutrašnjost gustog požara.
  - **Convex hull se NE koristi nigdje** — popuni sve udubine. Izmjereno na
    požaru u obliku luka (front koji obilazi vrh brda): convex 1145 ha,
    stvarna projekcija 214 ha. Na 24 razbacane detekcije convex tvrdi 3559 ha
    naspram 259 ha stvarno viđenog. To je tačno onaj izmišljeni broj zbog
    kojeg je v3.104.0 odbila procjenu površine.
  - **Bug uhvaćen SCREENSHOT-om, ne brojkama**: prva verzija je koristila SAMO
    concave hull. Unit test "concave < 0.5 × convex" je PROŠAO — ali iz
    pogrešnog razloga: na luku concave daje uzanu krpu oko dva zbijena kraja i
    ostavi desetak detekcija po sredini luka POTPUNO VAN poligona. Poligon koji
    ne pokriva ono što je satelit izmjerio je gori od nikakvog. Vidjelo se tek
    na slici. Popravka je korak (1) gore, a test koji bi to uhvatio je dodat
    (`turf.booleanPointInPolygon` za SVAKU detekciju — dva testa, za lučni i
    za razbacani slučaj). Pouka: asercija o VELIČINI ne zamjenjuje aserciju o
    POKRIVENOSTI.
  - **Vremenska podjela**: detekcije starije od `_POZ_FRONT_MS` (6 h) u odnosu
    na najnoviju u toj grupi = "vjerovatno već izgorjelo" (tamni poligon
    unutar narandžastog). Kad požar nema vremenskog raspona (viđen u jednom
    preletu), `staro` je `null` i UI to KAŽE umjesto da nacrta lažni sloj.
  - **`interactive:false` je obavezan** na oba poligona — inače bi novi canvas
    pane pojeo klikove svemu ispod (dokumentovana zamka iz v3.101.0). Brojke
    zato idu u popup markera grupe (`pozariPane`, iznad) i u karticu panela,
    ne u klik po poligonu. Provjereno Playwright-om: klik na marker i dalje
    prolazi (1 od 1).
  - **Ovo NIJE zamjena za EFFIS "Opožarene površine"** — to je mjerena granica
    i ostaje ispod u panelu; ova projekcija popunjava rupu dok EFFIS (koji
    kasni danima) još nema ništa. Kartica to izričito piše.
  - Testovi: 12 novih u `tests/js/pozari.test.js` (100 ukupno), nad STVARNIM
    turf-om iz `static/libs/turf.min.js`.
- **Projekcija — trake starosti i prikaz površine (v3.113.1)**: na zahtjev
  "unaprijedi trenutnu sekciju, posebno površina koja je opožarena i njen
  prikaz". Binarna podjela iz v3.113.0 ("front ≤ 6 h" / "sve ostalo") je na
  požaru koji gori danima gurala SVE osim zadnjih 6 h u jednu tamnu mrlju — a
  baš je tu informacija koju forester traži (gdje je vatra bila juče, a gdje
  prekjuče). Sada `_POZ_STAROST` definiše četiri trake (≤6 h / 6–24 h / 1–3
  dana / starije), svaka sa svojom geometrijom i bojom.
  - **Starost je RELATIVNA na najnoviju detekciju U TOJ GRUPI**, ne na
    trenutno vrijeme — "1–3 dana" znači isto bez obzira kad korisnik otvori
    kartu, i ne mijenja se dok app stoji otvorena.
  - **Crta se od najstarije ka najnovijoj** (starije dolje): mjesto koje je
    gorjelo i prekjuče i jutros čita se kao aktivno, što je i tačno.
  - **Detekcija bez upotrebljivog `dt` ide u NAJSTARIJU traku**, ne ispada —
    izmjerena je, pa mora biti u projekciji (pokriveno testom).
  - **`ukupno` NIJE zbir traka** nego njihova spojena geometrija: kad isto
    mjesto gori više puta, zbir bi istu površinu brojao dvaput. Test to čuva.
  - **`_poziProj` memoizuje po grupi** (`g._proj`, `undefined` = nije računato,
    `null` = nema projekcije i ne pokušavaj ponovo). `_poziRender` se zove na
    svaki meteo/GPS/toast događaj, a geometrija je najskuplji dio; grupe se pri
    svakom učitavanju grade nanovo (`_poziOznaciNove` pravi nove objekte) pa
    keš prestaje važiti sam od sebe. **Popupi se grade u `_poziRender` PRIJE
    nego `_poziOpozAzuriraj` izračuna projekcije** — zato popup zove
    `_poziProj(g)`, a ne sirovo polje `g._proj` (bilo bi prazno na prvom
    crtanju).
  - **Legenda ide na KARTU, ne samo u panel** — panel prekriva cijelu kartu,
    pa kad korisnik gleda poligone ne vidi nikakvo objašnjenje nijansi.
    Ubačena je u postojeći `#dem-legend` (`_demLegendUpdate`), čime automatski
    nasljeđuje sakrivanje van Karte u `switchTab` i izuzeće iz `@media print`.
    **Rani izlaz `if (!showEkspo && !showNv) return;` je morao biti uklonjen** —
    inače se legenda požara ne bi pojavila kad su DEM slojevi isključeni;
    vidljivost se sad odlučuje na kraju, po tome je li išta sastavljeno.
    `_poziLegendaTrake` vraća samo trake koje su STVARNO nacrtane, uvijek u
    istom redoslijedu (najnovija → najstarija).
  - **Kvadratić u legendi ide PUNOM bojom i sa svijetlim okvirom**: prvi
    pokušaj je preslikavao providnost sa karte (`opacity: t.op + 0.25`) i
    najtamnija traka (`#292524`) je NESTALA na tamnoj podlozi legende — red je
    izgledao kao tekst bez oznake. Uhvaćeno na screenshotu, ne u testu.
    Providnost je stvar karte (da se vidi teren ispod); u legendi je bitan samo
    identitet boje.
  - **`_poziPovrsTxt`** — < 10 ha jedna decimala, 10–1000 ha cijeli broj, preko
    toga km² (100 ha = 1 km²). `213.80266 ha` lažira preciznost koju procjena
    iz satelitskih piksela nema.
  - Površina se sad vidi i **u listi požara** (`_poziRedHtml`) — ranije je za
    poređenje "koji je od ovih velik" trebalo otvarati marker po marker.
  - Testovi liste su morali dobiti `_poziOpozOn: () => false` u sandboxu —
    tiču se traka/indeksa, ne geometrije. 10 novih testova (110 ukupno).
- **Tempo napredovanja i produženje na 1–7 dana (v3.113.2)**: na zahtjev
  "prikaži... s obzirom na prosjek napredovanja koliko će površine izgorjeti
  za 1,2,3 do 7 dana". `_poziTempo`/`_poziPrognoza`/`_poziPrognozaHtml`.
  - **Tempo je NAGIB LINEARNE REGRESIJE kroz (vrijeme, kumulativna površina),
    NE `ukupno / trajanje`.** Ovo je suština: već PRVA detekcija nosi cijeli
    senzorski piksel (~11 ha kod VIIRS-a) koji se pojavio odjednom i nije
    "narastao". Naivno dijeljenje taj početni skok pripisuje rastu i naduvava
    tempo — kod kratko posmatranog požara i višestruko (test: požar koji je
    skočio na 100 ha pa rastao 2 ha/h daje naivno 12 ha/h, regresija tačno 2).
  - **Kumulativna kriva dolazi BESPLATNO iz traka starosti** — `ukupno` se
    ionako gradi unijama, samo se sada akumulira od NAJSTARIJE ka najnovijoj
    (stvarni redoslijed rasta) i bilježi `{h, ha}` na svakoj traci. Jedini
    dodatni trošak je `turf.area` po traci. Vrijeme tačke je `tMax` trake
    (najnovija detekcija u njoj) — trenutak kad je požar dosegao tu površinu.
  - **Odbija se kad nema osnove**, i to se KAŽE umjesto praznog prostora:
    < 2 tačke u vremenu (sve detekcije iz istog perioda), raspon < 6 h
    (`_POZ_TEMPO_MIN_H` — prekratak uzorak), ili nagib ≤ 0 (ne raste, nema šta
    produžavati). Svaki slučaj ima svoju poruku sa razlogom.
  - **Upozorenje stoji IZNAD brojeva, ne kao fusnota ispod** — brojka "za 7
    dana ≈ 424 ha" se pamti i prepričava, pa uslov pod kojim vrijedi mora
    stići do čitaoca prije nje. Tekst izričito kaže da nije model ponašanja
    požara i da ne zna za vjetar, gašenje, prepreke ni za to je li požar već
    ugašen.
  - **NAMJERNO se ne crta na karti** — produžena površina je čista
    ekstrapolacija; poligon na karti bi se čitao kao izmjeren podatak, pored
    trake starosti koje to stvarno jesu. Ostaje kao brojevi u kartici.
  - 9 novih testova (119 u `pozari.test.js`), uključujući onaj koji čuva baš
    regresiju naspram naivnog `ukupno/trajanje`.
- **Projekcija i prognoza — DVA nezavisna prekidača (v3.117.1)**: na terenu je
  screenshot pokazao zbunjujuće preklapanje krugova/poligona uz komentar "nejasno
  ovo duplo prikazivanje" — jedan checkbox ("Prikaži projekciju na karti") je
  uključivao ODJEDNOM i trake starosti NA KARTI i tabelu "za 1–7 dana" u
  kartici, bez načina da se zadrži jedno bez drugog.
  - Razdvojeno na `_poziOpozOn`/`_poziOpozToggle` (isto kao prije — trake
    starosti na karti + razrada po trakama u kartici) i NOV
    `_poziPrognOn`/`_poziPrognToggle` (`localStorage
    tvlake_pozari_prognoza_prikaz`) — kontroliše SAMO tabelu "Ako nastavi ovim
    tempom" u kartici. Prognoza se i dalje NIKAD ne crta na karti (v3.113.2
    odluka ostaje), pa `_poziPrognToggle` namjerno NE zove `_poziOpozAzuriraj`
    — samo `_poziRenderPanel()`.
  - Podaci (`_poziProj`, memoizovano po grupi) se računaju čim je BAR JEDAN od
    dva prekidača uključen (`(_poziOpozOn() || _poziPrognOn()) && _poziOn`) —
    geometrija i tempo dijele istu projekciju, razlika je samo šta se od toga
    PRIKAZUJE. Sadržaj kartice je zato razdvojen u `opozSazetak`/`prognSazetak`,
    svaki punjen samo kad njegov prekidač zove.
  - **Provjereno Playwright-om nad STVARNIM markupom** (izvučen tačan blok
    generisanja sadržaja + `kart`/`prekidac` iz index.html, sve 4 kombinacije
    uklj/isklj): DOM stanje oba checkbox-a (`.checked`) potvrđeno tačno u sve
    4 kombinacije. Napomena iz te provjere: 📈 emoji u headless Chromium-u bez
    color-emoji fonta zna izgledati kao mala zelena kvačica pored teksta —
    lako se pobrka sa DRUGIM checkbox-om na screenshotu; provjera DOM stanja
    (`.checked`), ne izgleda piksela, je razriješila da je to samo font
    fallback, ne bug.
  - 4 nova testa u `tests/js/pozari.test.js` (154 ukupno) — nezavisnost
    localStorage ključeva i da `_poziPrognToggle` ne baca kad
    `_poziOpozAzuriraj` uopšte nije u sandboxu (dokaz da ga ne zove).
- **Trake starosti — šira paleta, ne samo tamnija (v3.117.2)**: na terenu
  prijavljeno "ovako slične boje... bitno da bude svjetla boja" uz screenshot
  gdje se krugovi/poligoni traka jedva razlikuju. Python HSL analiza stare
  skale (`_POZ_STAROST`: `#fb923c→#c2410c→#7c2d12→#292524`) je pokazala PRAVI
  uzrok: nijansa (hue) se kretala u rasponu od svega 15° (27°→12°), a
  zasićenost je prema kraju kolabirala ka sivom (96%→6.5%) — razlika između
  traka se svodila GOTOVO ISKLJUČIVO na zatamnjenje, najteži kanal za oko da
  razdvoji, pogotovo kroz providnost/preklapanje na karti. Skala JESTE bila
  strogo monotona po svjetlini (postojeći test to čuva), ali monotona
  svjetlina ≠ međusobno razlučive boje.
  - Nova paleta širi raspon nijanse (32°→12°) i drži zasićenost visoko do
    kraja umjesto da se gasi u sivo, uz eksplicitan zahtjev da najsvježija
    traka bude vidljivo SVIJETLA:
    `_POZ_STAROST` (poligoni projekcije na karti): front `#fed7aa` (bilo
    `#fb923c`), 6–24h `#fb923c` (bilo `#c2410c`), 1–3 dana `#c2410c` (bilo
    `#7c2d12`), starije `#292524` (nepromijenjeno — već dovoljno različito).
    `_POZ_MK_STAROST` (markeri/lista/legenda): front `#fdba74`, 6–24h
    `#fb923c`, 1–3 dana `#c2410c`, starije `#292524` (nepromijenjeno).
  - **Front NIJE ista nijansa u ova dva niza, namjerno**: tri Playwright
    provjere PRIJE finalnog izbora (izolovana repro, izvučen stvaran CSS/
    marker markup, ne nagađanje):
    1. **Čitljivost teksta na markeru** — grupa markera nosi BIJELI podebljani
       broj preko boje. Najsvjetliji kandidat (`#fed7aa`, ista nijansa kao
       poligonski front) je na screenshotu ispao PREBLIJED — broj postaje
       teško čitljiv. `#fdba74` (jednu nijansu tamnije) je ostao jasno svijetao
       ALI sa dovoljno kontrasta za bijeli tekst — zato marker koristi
       `#fdba74`, a poligon (bez teksta preko sebe) zadržava svjetliji `#fed7aa`.
    2. **Vidljivost poligona na topo podlozi** — direktna primjena pouke iz
       v3.112.4 (promjena boje se ne smije ocijeniti izolovano od providnosti/
       pozadine): renderovan `#fed7aa` na opacity 0.55/0.65/0.75 preko
       simulirane zeleno-braon topo teksture. Postojeći opacity 0.55 (bez
       izmjene) je već jasno vidljiv i na najsvjetlijoj boji — bez potrebe za
       podizanjem providnosti.
    3. **Kombinacija ispune + linije** — Leaflet crta `fillOpacity` i
       stroke/`color` kao DVA odvojena sloja (linija na punoj neprozirnosti);
       repro je to vjerno simulirao (odvojeni `.fill`/`.stroke` div) i
       potvrdio da rub ostaje jasno definisan sa oba kandidata za liniju.
  - **Prsten pulsa (`pozPuls` CSS keyframes) usklađen sa novim markerom** —
    `rgba(249,115,22,...)` (`#f97316`, stara boja) → `rgba(253,186,116,...)`
    (`#fdba74`, nova) — crveni/tamniji prsten oko svjetlijeg markera bi
    izgledao kao druga kategorija svježine, a nije.
  - **Postojeći test "svjetlije = svježije" (v3.113.3) je prošao BEZ izmjene
    testa** — asercija provjerava STROGO OPADAJUĆI zbir RGB komponenti, ne
    hardkodovane hex vrijednosti, pa je automatski potvrdila da nova paleta
    ostaje monotona po svjetlini. Ovo je primjer zašto je vrijedno pisati
    invarijantu umjesto konkretne vrijednosti — test je odmah bio koristan za
    SASVIM drugu paletu bez ijedne izmjene.
- **Jedna detekcija NE dobija broj hektara (v3.118.1)**: terenska prijava
  "opožarena površina se prikazuje pogrešno", potvrđena screenshot-om liste —
  RAZLIČITI, nepovezani požari sa samo JEDNOM detekcijom svi su pokazivali
  identičnih **11 ha**. Provjereno direktno preko `turf`: krug oko jednog
  VIIRS piksela (bafer = pola rezolucije, 375 m) je UVIJEK tačno 11.00 ha,
  MODIS piksel uvijek 78.21 ha — bez obzira GDJE je detekcija i koliki je
  požar stvarno. To je nula informacije obučena u broj, tačno ono što je
  v3.104.0 već odbila ("piksel je vreo piksel, ne stvarna granica požara") —
  samo što je ovdje geometrijski motor iz v3.113.0 (umjesto stare formule)
  tiho proizvodio isti izmišljen broj za N=1. Već od N=2 broj STVARNO zavisi
  od razmaka detekcija (izmjereno: 14.7 ha na 100 m razmaka, 22 ha na 400 m,
  identičnim testom) — prag je zato tačno N=1, ne niže ni više.
  - `_poziOpozProjekcija` sad prepoznaje `samoJedanPiksel` (`pts.length===1`)
    i vraća `haUkupno`/`haStaro`/`haFront` kao `NaN` u tom slučaju — GEOMETRIJA
    (`ukupno`, `trake[].geom`) ostaje netaknuta, jer i dalje treba za crtanje;
    sakriva se SAMO broj. Postojeći `isFinite(pr.haUkupno)` provjere u listi
    (`_poziRedHtml`) i kartici automatski sakriju prazno polje bez dodatnog
    ožičenja — `_poziPovrsTxt` je već vraćao "—" za `NaN`.
  - **Karta također NE crta poligon za N=1** (`_poziOpozAzuriraj` sad rano
    izlazi na `pr.samoJedanPiksel`) — inače bi se i dalje vidio fiksan
    narandžasti krug ISTE veličine svuda, samo bez broja pored njega, što je
    i dalje vizuelno tvrdilo "ovoliko je izgorjelo". Detekcija ostaje vidljiva
    kao SITNA TAČKA (osnovni marker, v3.107.0) — ta sitna tačka već postoji
    nezavisno od ovog sloja i ne sakriva se ničim ovdje.
  - **Kartica objašnjava RAZLOG, ne samo prazno polje** — kad je najbliži
    požar baš takav, `opozSazetak` ispisuje zašto broj nije prikazan ("krug
    oko jednog piksela je uvijek iste veličine... broj bi bio izmišljen")
    umjesto da headline broj tiho postane "—" bez objašnjenja.
  - Dijagnoza je urađena kroz dva kruga `AskUserQuestion` — prva (višestruki
    izbor: koji sloj/kakva greška) korisnik je preskočio i umjesto toga
    poslao screenshot; iz screenshot-a je uzorak (identičnih "11 ha" na više
    NEPOVEZANIH redova) bio dovoljan da se formuliše TAČNA, jednim tapom
    potvrdiva hipoteza umjesto nagađanja koda unaprijed.
  - 6 novih testova u `tests/js/pozari.test.js` (160 ukupno): `N=1` daje
    `NaN`/`samoJedanPiksel:true` a geometrija ostaje; `N=2` i dalje daje broj;
    dvije NEPOVEZANE lokacije sa N=1 daju IDENTIČNU površinu (dokaz da je broj
    bio nula informacije); `_poziRedHtml` sakriva/pokazuje "ha" u skladu s tim;
    `_poziOpozAzuriraj` crta tačno 2 `L.geoJSON` poziva (traka + kontura) za
    JEDAN kvalifikovan požar od dva ulazna, ne 4.
- **Boja markera nosi STAROST, ne pouzdanost (v3.113.3)**: na zahtjev
  "unaprijedi prikaz požara". Do tada je boja markera bila `_poziPouzdanost`
  (crveno = visoka pouzdanost senzora), pa je požar od prije četiri dana bio
  jarko crven, a onaj koji gori SADA sa slabijim signalom žut — **tačno
  obrnuto od hitnosti**. Pouzdanost gotovo nikad ne mijenja odluku na terenu,
  starost je mijenja uvijek. `_POZ_MK_STAROST`/`_poziMkStarost`.
  - Pouzdanost NIJE izgubljena — ostaje kao TEKST u listi (desna kolona) i u
    popup-u. Samo više ne troši najjači vizuelni kanal (boju).
  - **Ista paleta u listi i na karti**: tačka lijevo u redu liste je ranije
    bila boja pouzdanosti — sad je boja starosti, ista kao marker. Inače bi
    ista paleta na dva mjesta značila dvije različite stvari.
  - **Referenca je SADA** (koliko je detekcija stara), dok trake projekcije
    mjere u odnosu na najnoviju detekciju TOG požara. Različite reference, ali
    obje daju isti mentalni model "svjetlije = skorije", što je jedino što
    korisnik stvarno gradi.
  - **Zamka koju test čuva**: `(Date.now() - NaN)/3600000` je `NaN`, a
    `NaN <= 6` je `false`, pa bi `.find` vratio PRVU traku i detekcija bez
    upotrebljivog vremena bi na karti izgledala kao da gori upravo sada.
    `_poziMkStarost` zato eksplicitno šalje nepoznato vrijeme u NAJSTARIJU
    traku.
  - **Test "svjetlije = svježije" je uhvatio stvarnu grešku u paleti**: prvi
    izbor za "starije" (`#44403c`, zbir RGB 192) bio je SVJETLIJI od "1–3
    dana" (`#7c2d12`, 187) — skala nije bila monotona pa bi "tamnije = starije"
    imalo izuzetak. Zamijenjeno sa `#292524` (114), što je usput ista boja kao
    najstarija traka projekcije. Asercija o monotonosti svjetline je jeftin
    način da se ovakav promašaj ne provuče.
  - **Marker grupe raste sa brojem detekcija** (24→36 px, kapa da ne prekrije
    susjedne požare) — "koliko je ovo veliko" se vidi prije nego se pročita broj.
  - **Nova legenda "🔥 Detekcije (starost)"** u istom `#dem-legend` elementu —
    boja bez ključa je gora od nikakve boje, korisnik bi i dalje pretpostavljao
    pouzdanost. `_poziLegendaMarkeri` vraća samo starosti koje na karti stvarno
    postoje. `_poziToggle(false)` mora zvati `_demLegendUpdate()`, inače
    legenda ostane kad se požari isključe.
  - **"aktivan front" se više ne tvrdi za požar koji odavno nije viđen**:
    trake projekcije su relativne na njegovu najnoviju detekciju, pa je kod
    požara zadnji put viđenog prije 4 dana najnovija traka i dalje pisala
    "≤ 6 h (aktivan front)" — što jednostavno nije tačno. Sad u tom slučaju
    piše "najnovije viđeno".
  - Prsten `pozPuls` animacije prebačen sa crvene na narandžastu — crveni
    prsten oko narandžastog markera je izgledao kao druga kategorija, a nije.
  - 11 novih testova (130 u `pozari.test.js`).
- **Detekcije se nisu osvježavale bez obavještenja (v3.114.0)**: sa terena je
  stigla prijava "požar se već prikazao na firemap.live a na našoj app ga
  nema". Dijagnostika kroz pitanja (ne nagađanje) je isključila sve očito:
  APK (dakle native most, nema CORS-a), MAP_KEY unesen (dakle brzi bbox Area
  API, ne spore arhive), "Provjeri izvore" javlja uspjeh, požar bliži od 50 km
  (unutar 100 km) i svjež, a **drugi požari su se uredno prikazivali** — dakle
  dohvat, parsiranje, filter i crtanje rade.
  - Pravi uzrok: **osvježavanje se uopšte nije dešavalo**. `_poziNotifTimerStart`
    je startovao SAMO iz grane `if (_poziNotifOn())` (pri pokretanju i u
    `_poziNotifToggle`), a obavještenja su podrazumijevano ISKLJUČENA. Ko ih
    nema uključena dobio bi podatke **jednom, pri pokretanju app-a**, i nikad
    više dok ručno ne pritisne "Osvježi". Šumar koji drži app otvorenu cijeli
    dan tako nikad ne vidi požar koji je NASA objavila sat vremena kasnije.
  - **Pouka**: "Provjeri izvore" (`_poziProvjeriIzvore`) radi SVOJ, potpuno
    odvojen dohvat i NE upisuje rezultat u `_poziPts`/`_poziEvts`. Zato
    "sve piše OK" dokazuje samo da mreža radi — ne i da je ono na ekranu
    svježe. Kod sljedeće slične prijave to razlikovati odmah.
  - Popravka: `_poziAutoTreba()` (sloj požara UKLJUČEN **ILI** obavještenja
    uključena) + `_poziAutoSync()` koji usklađuje JEDAN timer sa tim stanjem.
    Jedan timer namjerno, ne dva — dva bi na istom uređaju dohvaćala dvaput
    zaredom iste podatke.
  - **Interval 10 min** (`_POZ_AUTO_MS`, bio 15): bitno je koliko brzo
    primijetimo NASA-inu OBJAVU, a ne koliko brzo satelit prođe — objava kasni
    do par sati i dolazi u nepredvidivom trenutku.
  - **Otkucaj u pozadini se preskače** (`document.hidden`) — ne troši podatke
    dok app nije na ekranu; nadoknađuje se pri povratku.
  - **Najveći stvarni dobitak je `_poziOsvjeziAkoJeStaro()`** (prag
    `_POZ_STALE_MS` = 5 min), zakačen na `visibilitychange` (povratak u prvi
    plan) i na otvaranje panela u `switchTab('pozari')`. Šumar izvadi telefon
    ili otvori panel → odmah svježe stanje, umjesto čekanja do sljedećeg
    otkucaja. Tiho (`_poziLoad(true)`), bez toasta, da povratak u app ne
    bljesne porukom.
  - `_poziStatusSet` već zove `_poziRenderPanel()`, pa se lista sama iscrta kad
    tihi dohvat stigne — nije trebalo dodatno ožičenje.
  - 11 novih testova (141 u `pozari.test.js`). **Zamka pri pisanju testa**:
    `let _poziNotifTimer` je samostalna deklaracija (ne `const`), pa je
    `extractConst` ne hvata — bez ručnog dodavanja u sandbox
    `_poziNotifTimerStop` puca na `ReferenceError` pri prvom čitanju.
- **Osvježavanje samo dok je sekcija otvorena + vidljiva svježina (v3.114.1)**:
  korisnik je na v3.114.0 tražio "neka se ovako ponaša samo po uključenju
  požari sekcije".
  - `_poziAutoTreba()` sada gleda `_activeTab === 'pozari'` umjesto `_poziOn`.
    Razlog je dobar: **sloj ostaje uključen danima**, pa je timer u v3.114.0
    kucao i dok je korisnik odavno na Vlakama ili Doznaci — trošio podatke i
    bateriju, a rezultat niko ne gleda. Kad se sekcija otvori, svježe stanje
    ionako stiže odmah preko `_poziOsvjeziAkoJeStaro()`.
  - **Obavještenja su jedini izuzetak** i moraju ostati u uslovu — njihova
    cijela svrha je da jave DOK ne gledaš; bez toga bi ih ova izmjena tiho
    pokvarila.
  - `_poziAutoSync()` se zato zove na SVAKU promjenu taba u `switchTab`, ne
    samo pri ulasku u sekciju — inače timer nikad ne bi stao pri izlasku.
  - **Vidljiva svježina** (`_poziSvjezinaHtml`, prag `_POZ_STARO_MS` = 30 min):
    cijeli bug zbog kojeg je v3.114.0 nastala bio je NEVIDLJIV — podaci stari
    satima, a to je pisalo sitnim sivim slovima usred rečenice sa još pet
    podataka. Sada svježina ima svoj red, a preko praga postaje žuto
    upozorenje sa pozivom na "Osvježi". Bolje jedan suvišan pritisak nego
    gledanje jučerašnjeg stanja u uvjerenju da je današnje.
  - **"N novih od zadnje provjere"** (`_poziNoviHtml`): poslije TIHOG
    automatskog osvježavanja se inače ne vidi da se išta promijenilo — nov
    požar se samo pojavi negdje u listi. Koristi postojeći `g.nov` iz
    `_poziOznaciNove` (koji upisuje skup viđenih pri svakom učitavanju, pa se
    brojka prirodno resetuje na sljedećem osvježavanju) i postojeću sklonidbu
    `_poziBrojRijecNovih` (1 novi / 2 nova / 5 novih).
  - 9 novih testova (150 u `pozari.test.js`); postojeći testovi automatskog
    osvježavanja su prepisani sa `_poziOn` na `_activeTab` semantiku.

## Pozadinsko snimanje (trag/vlaka) kad se izađe iz aplikacije

- **Native bafer se NIJE praznio pri hladnom startu (v3.115.0)** — najskuplja
  posljedica cijelog pozadinskog snimanja. `GpsService` uredno nastavi pisati
  fiksove u `gps_native_buffer.jsonl` i kad OEM battery manager ubije CIJELI
  proces usred snimanja (foreground servis + `START_STICKY` + wake lock — sve
  je to radilo). Ali JEDINI pozivalac `_drainNativeGpsBuffer()` bio je
  `visibilitychange`, a **ponovno otvaranje app-a poslije ubijenog procesa je
  HLADAN START: stranica se učita već vidljiva, pa taj event nikad ne opali.**
  Sve prikupljeno dok je app bio mrtav ostajalo je u fajlu i bilo TRAJNO
  obrisano pri sljedećem `startRecording()` (`clearBuffer` u `GpsService`) —
  dakle tačno onaj period zbog kojeg native bafer uopšte postoji.
  - Popravka: `_nativeBufUzmi()` (jedno destruktivno čitanje, sortirano) +
    poziv iz `_crashCheck()`. Bafer se uzima **JEDNOM** i usmjerava u obje
    grane oporavka (trag i vlaka mogu snimati istovremeno).
  - **Trag** ide kroz `_addTragPoint(..., p.t)` da vrijede isti filteri
    (tačnost, speed-gate, auto-pauza) i da tačke nose STVARNI historijski
    timestamp — bez toga speed-gate cijeli period vidi kao jedan skok i odbije
    sve (ista zamka koju već opisuje komentar uz `_tragLastT` u `_crashCheck`).
  - **Vlaka** se dopunjava tačkama novijim od `snapV.ts` (vrijeme snimka), jer
    tačke u crash-snapshotu NEMAJU vlastiti timestamp. Snimak se piše na 30 s,
    pa se time hvata i onih do 30 s prije nego je proces ubijen.
  - Ako korisnik ODBIJE oporavak, bafer se svejedno pročita (dakle obriše) —
    pripada baš toj prekinutoj sesiji i ne smije iscuriti u sljedeće snimanje.
  - Toast kaže koliko je tačaka došlo iz pozadine ("… (12 iz pozadinskog
    snimanja)") — bez toga korisnik ne zna je li rupa popunjena ili ne.
  - Test: `tests/js/gps-bg-buffer.test.js` (13 testova). **Provjereno da pada
    na starom kodu** prije nego je proglašen dobrim.
  - **Zamka pri pisanju tog testa**: `_crashCheck` REBIND-uje `_tragPts`/
    `_tragOn` (to su parametri sandbox funkcije), pa se unutrašnje stanje ne
    može posmatrati izvana — mock `_addTragPoint` zato bilježi u DIJELJENI niz,
    a `_tragOn` se čita kroz getter koji vraća sama sandbox funkcija.
- **`onTaskRemoved` + `android:stopWithTask="false"` (v3.115.0)**: kad korisnik
  izbaci app iz "recent apps" usred snimanja, servis mora nastaviti. Oba sloja
  su namjerno tu, ne jedan: dio OEM ROM-ova ignoriše manifest atribut, a
  `onTaskRemoved` NAMJERNO ne zove `super` (podrazumijevana implementacija zna
  zaustaviti servis zajedno sa taskom) i preventivno obnavlja foreground
  notifikaciju + wake lock — bez vidljive notifikacije Android smije ugasiti
  servis kao "obični" pozadinski.
- **Traži pun rebuild u Android Studiju** (mijenjani `.java` i
  `AndroidManifest.xml`) — sam `copy-assets` NE prenosi ni Javu ni manifest.

- **Pauza tokom GPS snimanja NIJE bila poznata native replay-u — dva ogledalna
  bug-a (v1.5.8)**: nalazi #2 i #3 iz PR bot recenzije. `GpsService` (native)
  NE ZNA za pauzu — `"pause".equals(action)` samo pošalje broadcast JS-u
  (`sendBroadcastToWeb("pause")`), servis i dalje piše SVAKI GPS fiks u
  native journal dok je snimanje uključeno, uključujući period dok je JS
  strana pauzirana. `_drainNativeGpsBuffer()` je do sada provjeravao SAMO
  trenutno (ne)pauzirano stanje pri replay-u, što je davalo dva suprotna
  ishoda: (a) trenutno PAUZIRAN → čak i tačke snimljene PRIJE pauze se tiho
  odbace (provjera gleda stanje KAO SADA, ne KAO TADA), a bafer se svejedno
  obriše — trajan gubitak; (b) trenutno NASTAVLJEN → tačke snimljene TOKOM
  pauze se pogrešno ubace u trag/vlaku/pojas jer provjera ne zna da je taj
  period bio pauziran.
  - **`_tragPauseWin`/`_recPauseWin`/`_dozPauseWin`** — po tipu snimanja,
    niz intervala `{start, end}` (`end:null` = pauza još traje), pune se u
    `togTragPause()`/`toggleRecPause()`/`dozPauseGPS()`. `_uPauziIntervalu(win,
    t)` provjerava da li ISTORIJSKI TAJMSTAMP tačke pada u neki zabilježeni
    interval — ne trenutno stanje prekidača.
  - `_addTragPoint`/`_vlakaProcessGpsPoint`/`_dozProcessGpsPoint` su dobili
    novi parametar `bypassPauzu` — kad je `true`, tačka se obrađuje ČAK I
    AKO je snimanje TRENUTNO pauzirano (potrebno jer je replay tačke iz
    prije pauze, a stanje se u međuvremenu promijenilo). `_drainNativeGpsBuffer`
    sad za svaku tačku provjerava pripada li pauzi za taj tip PRIJE nego
    odluči da li je ubaci (`bypassPauzu:true`) ili preskoči (unutar pauze) —
    u oba slučaja `_nativeReplayLast.X` napreduje, jer je tačka legitimno
    OBRAĐENA (odluka "preskoči" nije isto što i "izgubljena").
  - Zatvoreni intervali pauze se čiste (`_pauziOcistiZatvorene`) nakon
    uspješnog `_nativeBufPotvrdi()` — inače bi niz rastao neograničeno kroz
    dug terenski dan sa više pauza.
  - **Notifikacija "Stop" nije praznila native bafer prije finalizacije
    (nalaz #2)**: `_nativeRecAction('stop')` je odmah zvao
    `stopRec()`/`fabSnimTrag()`/`dozStopGPS()` — sve tačke koje je servis
    prikupio dok je WebView bio u pozadini (i još nisu stigle preko
    redovnog `visibilitychange` puta) su se gubile jer finalizacija zatvara
    snimanje prije nego bafer dobije priliku. Funkcija je sad `async` i
    prvo zove `await _drainNativeGpsBuffer()` (u `try/catch`, jer stop mora
    proći i ako drain padne) prije finalizacije. Oba pozivaoca (SW poruka i
    `MainActivity.registerRecActionReceiver` preko `evaluateJavascript`) su
    fire-and-forget, pa `async` ne traži izmjenu na Java strani.
- **Doznaka (pojas) nije imala NIKAKAV oporavak nakon ubijenog procesa
  (v1.5.8, nalaz #1)**: `_dozSaveLivePts()` je od ranije pisao snimak u
  `_DOZ_LIVE_KEY` ("ako Android ubije WebView u backgroundu, ne gubimo
  liniju" — postojeći komentar uz ključ), ali ga NIŠTA nikad nije čitalo
  nazad — za razliku od vlake/traga, `_crashCheck()` je taj ključ potpuno
  ignorisao i rano izlazio (`if (!snapV && !snapT) return;`) prije nego je
  doznaka uopšte razmotrena. Praktično: prekid procesa usred snimanja
  pojasa doznake je značio TRAJAN gubitak cijelog snimljenog pojasa, bez
  ijednog dijaloga za oporavak.
  - `_crashCheck()` sad čita i `_DOZ_LIVE_KEY` (`snapD`), uključuje ga u
    dijalog oporavka i granu obrade — potpuno isti obrazac kao vlaka/trag:
    obnovi `_dozGpsPts`/`_dozGpsLen`/`_dozGpsProjId`/`_dozGpsUserId`,
    ponovo nacrta `_dozGpsTrackLayer`, postavi `_dozGpsOn=true`, obnovi
    UI dugmadi/status, pokrene `_bgRecStart` i nov `watchPosition`, pa
    dopuni native baferom (tačke novije od `snapD.ts`, isti prag tačnosti
    ≤20m kao živi put).
  - **`_dozGpsUserId` NIJE bio dio snimka** (`_dozSaveLivePts` čuva samo
    `projId/pts/len/ts`) — oporavak zato zahtijeva da je korisnik i dalje
    prijavljen (`sbUser.id`), isti korisnik koji je snimanje započeo;
    bez sesije oporavak baca čitljivu grešku umjesto da nagađa identitet.
  - Ako korisnik ODBIJE oporavak, `_DOZ_LIVE_KEY` se briše zajedno sa
    vlaka/trag ključevima — isti razlog kao za njih (pripada prekinutoj
    sesiji, ne smije iscuriti u sljedeće snimanje).
  - Native bafer (`bufPts`) je VEĆ uzet jednom u `_crashCheck()` (dijeljen sa
    vlaka/trag granama), pa doznaka grana ne pravi drugi destruktivni poziv.
- **Java `NetBridge`/`AppNotifBridge` uklonjeni (v1.5.8)** — obje klase su
  bile isključivo za FIRMS/GFW CORS-zaobilaženje i Požari notifikacije;
  poslije v1.5.7 (Požari izdvojeni u posebnu app) njihovi JEDINI JS pozivaoci
  (`_nativeNetFetch`/`_nativeNetDostupan`/`_nativeNetOdgovor`,
  `_poziNotifNativnoDostupan` i srodne) su već bili obrisani, pa su ostale
  mrtav kod — registrovane kao `AndroidNet`/`AndroidNotif` JS mostovi koje
  ništa više ne poziva. Uklonjene obje klase, njihove `addJavascriptInterface`
  registracije i sad-nepotrebni importi (`NotificationChannel`/
  `NotificationManager`/`androidx.core.app.NotificationCompat`). `UpdateBridge`/
  `ShareBridge`/`GpsBridge`/`DownloadBridge` nisu dirani.
- **`_loadOdsjeciSQLite` i cijeli "Odsjeci" podsistem obrisani kao mrtav kod
  (v1.5.8)**: praćenje poziva unazad je pokazalo da JEDINO mjesto koje je
  moglo postaviti `_isSqliteVector:true` bilo unutar same `_loadOdsjeciSQLite`
  — a tu funkciju nigdje ništa nije zvalo. Cijeli lanac (`_odsjeciLayerGrp`/
  `_odsjeciFeatures`/`_odsjeciByGj`/`_odsjeciGjVisible`/`_odsjeciSearchQ`,
  `_parseSpatialiteWkb`, `_GJ_COLORS`/`_gjColor`, `_ODSJECI_SQLITE_URL`/
  `_ODSJECI_IDB_KEY`, `_odsjeciTogGj`/`_odsjeciZoom`/`_odsjeciDoSearch`/
  `_odsjeciPanelHtml`, i ternarni poziv `_odsjeciPanelHtml()` u KML editor
  markupu) je bio potpuno nedostižan. Uz njega obrisana i `autoLoadStorageBucket`
  (bucketi za koje je pravljena su davno uklonjeni sa Supabase Storage-a —
  postojeći komentar uz `autoLoadAllKmlBuckets` je to već govorio; funkcija
  se sad ni ne poziva). Helperi `_registerServerPlaceholder`/`_loadOneKml`/
  `_loadOneShp`/`_reprojectGeometry` su PROVJERENI grep-om da ih i dalje
  koristi drugi, živi kod — nisu dirani.
- **build-apk.ps1 — upozorenje na "App not installed" sad objašnjava rizik
  gubitka podataka (v1.5.8, nalaz #4)**: poruka je do sada samo govorila
  "obriši/deinstaliraj stariju verziju" bez napomene da to briše lokalno
  sačuvane terenske podatke (tragovi, vlake, doznaka, red za sync) koji
  nisu sinhronizovani. Sad prvo savjetuje da se PRIJE deinstalacije sačeka/
  izveze sync.

- **"Ova godina" (uživo) i "Zadnjih 5 godina" (lokalna historija) — v3.119.0**:
  na zahtjev "prati požare za duži period, tj. u tekućoj godini... i dodatno
  da se pamti za zadnjih 5 godina", u novoj kartici "📅 Duži period" sa DVA
  nezavisna checkboxa.
  - **"Ova godina" MORA ići preko GFW-a, ne FIRMS-a** — FIRMS arhivski CSV-ovi
    imaju fiksne fajlove (24h/48h/7d) i Area API ima tvrd max od par dana po
    zahtjevu; nijedan ne može vratiti "od 1. januara" u jednom pozivu, a
    lančanje desetina zahtjeva bi na terenskoj vezi vjerovatno propalo (vidi
    "Paralelno NIJE uvijek brže" niže). GFW-ov Data API nema taj limit — ISTI
    SQL upit koji već koristi Sječa (v3.107.0) prima proizvoljan datum u WHERE
    klauzuli, pa "cijela godina" znači samo širi datum u ISTOM upitu, bez
    ijednog dodatnog zahtjeva. `_povGodUrl`/`_povGodLoad` — traži isti GFW
    ključ kao Sječa, LIMIT podignut na 10000 (godina detekcija je mnogo više
    od 7-dnevnog prozora), a kad je limit dostignut UI to izričito kaže
    ("ima ih još") umjesto da tiho prikaže samo prvih 10000 kao da je to sve.
  - **"Zadnjih 5 godina" NIJE dohvat unazad, nego PASIVNO PAMĆENJE unaprijed**
    — uživo dohvat 5 godina unazad ima isti problem kao "cijela godina" samo
    gore (veći period, više redova, nepouzdano na terenskoj vezi). Umjesto
    toga, `_povHistZabiljezi(_poziEvts)` se zove iz `_poziLoad` POSLIJE svakog
    redovnog osvježavanja (24h/48h/7d — mehanizam koji već postoji) i tiho
    upisuje SAMO grupe označene kao `nov` (prvi put viđene BAŠ SAD) u
    `localStorage` (`tvlake_pozari_historija`), obrezano na 5 godina pri
    svakom upisu. Radi BEZ GFW ključa i BEZ mreže (čisto lokalno), ali je
    NAMJERNO neretroaktivno — uključen danas, prazan je za period prije danas.
    UI to kaže otvoreno umjesto da ostavi utisak da će se pojaviti stara
    historija koje zapravo nema.
  - **Zapisuje se SAMO na `nov: true`** — da isti požar koji gori danima ne
    uđe u historiju pri SVAKOM od desetina osvježavanja dok je aktivan
    (pokriveno testom koji simulira tri uzastopna ciklusa: ista grupa se
    upiše TAČNO jednom).
  - **Grupisanje kroz godine namjerno koristi ISTI prag kao požari** (1500 m,
    ne finiji) — ovdje je to čak POŽELJNO: više detekcija na približno istom
    mjestu kroz RAZLIČITE godine se svede u JEDNU tačku "ovdje je gorjelo N
    puta", umjesto da svaka godina bude zaseban marker. Popup i lista
    ispisuju KOJE godine (`_povHistGodine`, izvučeno iz `pts[].dt`), ne samo
    zadnji datum.
  - **Nema wind/tempo/opožarena-projekcija mašinerije** — ta infrastruktura
    (trake starosti, "aktivan front", pravac širenja) pretpostavlja požar
    koji SADA gori; primijenjena na detekciju od prije 8 mjeseci bi bila
    besmislena ili aktivno zavodljiva (npr. strelica pravca širenja za vatru
    koja je odavno ugašena). Zato oba nova prikaza imaju SVOJ, jednostavniji
    popup/listu (samo udaljenost, broj detekcija, datumi/godine) — ne
    dijele `_poziOpozProjekcija`/`_poziSmjerAzuriraj`.
  - **Nova, TREĆA oznaka na karti** (`_povBrojRijecPozar` bez "aktivan" —
    "3 požara", ne "3 aktivna požara", jer historijski pregled ne smije
    tvrditi da nešto još gori): krug plave boje za "Ova godina" (`.pov-mk`,
    `.pov-mk-grupa`) i romb ljubičaste boje za "Zadnjih 5 godina"
    (`.pov-hist-mk`, `.pov-hist-mk-grupa`) — TREĆI oblik pored kruga (požar) i
    kvadrata (sječa), namjerno DALEKO od crveno/narandžaste "aktivno gori"
    palete, da se sve tri vrste markera na karti razlikuju na prvi pogled
    kad su istovremeno uključene. Broj unutar romba mora biti KONTRA-rotiran
    (`.pov-hist-mk-grupa span { transform:rotate(-45deg) }`) da ostane
    uspravan i čitljiv — provjereno Playwright screenshotom.
  - 15 novih testova u `tests/js/pozari.test.js` (172 ukupno): `_povGodUrl`
    sadrži tačan datum 1.1. tekuće godine i prati `_POZ_RADIUS_KM`;
    `_povHistZabiljezi` bilježi samo `nov:true`, ne dira postojeću historiju
    bez novih, ne baca na praznom/nedostajućem ulazu; `_povHistSacuvaj` briše
    zapise starije od 5 godina a čuva novije, odbacuje zapis bez upotrebljivog
    datuma; `_povHistUcitaj` vraća prazno na korumpiran JSON; `_povHistGodine`
    izvlači sve godine bez duplikata; scenario "tri uzastopna ciklusa"
    provjerava tačno 2 zapisa (ne 3) za dvije grupe od kojih je jedna viđena
    dva puta. **Zamka pri pisanju testa**: prvi pokušaj je koristio
    `zadnji: 1000` (epoch+1s = 1970. godina) kao "test timestamp" — 5-godišnje
    obrezivanje ga je ISPRAVNO odbacilo kao prestarog, pa je test "prošao" iz
    pogrešnog razloga dok nije zamijenjen sa `Date.now()`-baziranim vrijednostima.
- **Dvije legende za skoro isti skup boja — prikaži samo jednu (v3.119.2)**:
  terenska prijava "i tačke i prostor označavaš istom bojom a prikazuješ
  legendu za oboje... nema potrebe, prikaži samo jedno". Tačno: `_POZ_MK_STAROST`
  (boja markera/tačaka) i `_POZ_STAROST` (boja poligona projekcije) dijele
  ISTE 4 vremenske trake (≤6h/6-24h/1-3 dana/starije, isti `maxH` prag), a 3
  od 4 boje su DOSLOVNO identične hex vrijednosti — razlikuje se samo "front"
  (namjerno, v3.117.2: marker treba tamniju nijansu za čitljivost bijelog
  broja preko sebe, poligon bez teksta može biti svjetliji). Kad su OBA sloja
  uključena (tačke i projekcija), `_demLegendUpdate` je crtao DVIJE odvojene
  legende ("🔥 Detekcije (starost)" i "🟧 Opožareno (procjena)") za suštinski
  istu informaciju — čist šum na malom ekranu.
  - Poligon legenda ("🟧 Opožareno") sad ima PREDNOST kad je vidljiva —
    bogatija je (objašnjava stvaran NACRTAN oblik na karti, ne samo sitnu
    tačku). Legenda tačaka ("🔥 Detekcije") se prikazuje SAMO kad poligoni
    NEMAJU šta pokazati (projekcija isključena, ili nema podataka) —
    `if (projTrake.length) { ...poligon... } else { ...tačke... }`, umjesto
    ranijeg `if/if` koji je crtao oba nezavisno.
  - **Namjerno NIJE spajanje u JEDNU generičku legendu preko union-a id-jeva**
    — dva niza koriste RAZLIČITE id stringove za iste pragove (`front`/`h6`,
    `d1`/`h24`, `star`/`st`, samo `d3` se poklapa) jer su nastali nezavisno
    (Sječa/Požari v3.107.0 pa Projekcija v3.113.0) — spajanje po id-ju bi
    tiho promašilo tri od četiri trake. Prikazivanje JEDNE od dvije POSTOJEĆE,
    već tačne legende je jednostavnije i pouzdanije od pravljenja treće.
  - 5 novih testova u `tests/js/pozari.test.js` (177 ukupno): oba sloja →
    samo poligon legenda; samo tačke → legenda tačaka; samo poligoni → poligon
    legenda; nijedan → prazno; separator prema Ekspoziciji/N.V. i dalje radi.
- **Bafer opožarene projekcije umanjen za terensku korekciju od 50m
  (v3.119.3)**: terenska prijava "malo si previše uzeo, možda 50m više nego
  što je na terenu" (VIIRS, potvrđeno preko `AskUserQuestion`). Bafer u
  `_poziOpozGeom` je od v3.113.0 bio TAČNO pola nominalne senzorske rezolucije
  (187.5m za VIIRS 375m piksel, 500m za MODIS 1km piksel) — NASA-in objavljeni
  nominalni pixel size, teorijski opravdan, ali stvarno geolociranje
  pojedinačnog piksela ima svoju grešku. Korisnik je terensko mjerenje
  stavio iznad nominalne specifikacije, pa je poluprečnik smanjen za 50m:
  `bufM = Math.max(0, rezM/2 - 50)` — VIIRS 187.5m→137.5m (11.0 ha→5.9 ha za
  N=1), MODIS 500m→450m (78.2 ha→63.4 ha).
  - **Korekcija je UNIFORMNA, ne samo za VIIRS** — korisnik je potvrdio da je
    POREĐENJE bilo za VIIRS, ali pitanje "za koliko smanjiti" je odgovoreno
    generički ("smanji poluprečnik za ~50m"), a formula ne pravi razliku po
    senzoru. Namjerna odluka, ne previd — test eksplicitno provjerava OBA
    senzora da buduća izmjena ne vrati stari MODIS bafer "iz navike" dok
    dira samo VIIRS granu.
  - **`Math.max(0, ...)` je odbrana od NEGATIVNOG poluprečnika**, ne garancija
    da će geometrija uvijek postojati — hipotetički senzor sa rezolucijom
    ispod 100m bi dao bafer 0, a `turf.buffer` sa radius 0 vraća PRAZNU
    FeatureCollection (ne baca grešku, ne pravi degenerisanu tačku-geometriju),
    pa `_poziOpozGeom` u tom slučaju ISPRAVNO vrati `null` (nulta površina se
    ne izmišlja). Nedostižno u stvarnoj upotrebi — jedini `rez` u pipeline-u
    su 375 (VIIRS) i 1000 (MODIS), oba daju pozitivan bafer i poslije umanjenja.
  - Ilustrativne brojke u komentaru iznad `_poziOpozGeom` (poređenje concave
    vs. convex hull na lučnom požaru, originalno iz v3.113.0: "1145 ha
    umjesto ~104 ha") ažurirane na nove vrijednosti sa umanjenim baferom
    (~927 ha vs ~125 ha) — i test `convexHa` pomoćna funkcija (koristila je
    NEZAVISAN hardkodovan bafer 0.1875 km za poređenje) prebačena na isti
    0.1375 km kao stvarni kod, da poređenje concave-vs-convex ostane fer.
  - 3 nova testa u `tests/js/pozari.test.js` (180 ukupno): tačan poluprečnik
    137.5m za VIIRS i 450m za MODIS (ne stari 187.5/500), i da hipotetički
    bafer 0 ne baca grešku (vraća `null`, ne izmišljenu geometriju).
- **Concave hull maxEdge ODVOJEN od praga grupisanja (v3.119.4)**: terenska
  prijava sa screenshot-om — velik taman poligon je premošćavao PRAZAN
  prostor (bez ijedne detekcije unutra) pravim ivicama dužine i do 1.5 km,
  odmah pored tijesnog narandžastog klastera koji je ispravno pratio stvarne
  tačke. "nema tački a vučeš prave linije na duže staze... vuci više obzirom
  na tačke".
  - **Uzrok**: `turf.concave(fc, { maxEdge: ... })` je koristio ISTI broj kao
    `_poziGrupisi` — `_POZ_GRUPA_M` (1500m) — za DVA RAZLIČITA pitanja koja su
    se slučajno poklopila u jednoj konstanti. `_POZ_GRUPA_M` odgovara na "da
    li su ove dvije detekcije ISTI POŽAR" (grupisanje/dedup — namjerno širok
    prag, jer isti front zna preskočiti satelitski piksel između dva
    preleta). `maxEdge` odgovara na sasvim drugo pitanje: "da li treba
    NACRTATI PUNU LINIJU između ove dvije tačke" (oblik poligona) — tu širok
    prag znači da se dvije detekcije unutar iste (široko grupisane) vatre
    spoje pravom ivicom preko kilometra šume koja NIJE gorjela. Dodana je
    zasebna `_POZ_OPOZ_MAXEDGE_M = 500` (samo za oblik poligona; grupisanje
    zadržava svoj širi prag nepromijenjen).
  - **500m izabrano empirijski**, ne nagađano — izolovan Node repro sa
    STVARNIM `static/libs/turf.min.js` (isti fajl kao produkcija), dva
    scenarija:
    1. Gust klaster + izolovana tačka ~1.3 km dalje: na starih 1500m hull se
       premošćava do izolovane tačke; na 500m ostaje tijesan oko klastera, a
       izolovana tačka ostaje pokrivena ZASEBNO (sloj 1 — unija baferovanih
       piksela, nezavisna od maxEdge-a) — dokazano testom preko
       `turf.booleanPointInPolygon`.
    2. Realan kontinuiran front (cik-cak raspored, korak 700m, bočni pomak
       150m — razmak namjerno IZMEĐU 500 i 1500 da SAMO maxEdge odlučuje):
       stari prag daje 187.9 ha (premošćena traka), novi 35.5 ha (tijesan uz
       tačke), obje varijante i dalje pokrivaju SVIH 6 tačaka (0 van
       poligona).
  - **Zamka pri pisanju testa**: prvi pokušaj testa je koristio TAČNO
    kolinearne tačke (ista dužina, samo pomjerane duž jedne linije). Na takvom
    ulazu `turf.concave` vraća degenerisan (nulti) hull za OBA praga
    PODJEDNAKO (interna Delaunay triangulacija ne uspijeva na potpuno ravnoj
    liniji) — geometrija tad ostaje SAMO bafer-unija, ista bez obzira na
    maxEdge, pa je test "prošao" iz pogrešnog razloga (u stvari nije testirao
    ništa). Isto se desilo i sa gustim frontom (100m razmak) korištenim za
    invarijantu pokrivenosti — na tom razmaku bafer krugovi (275m prečnik)
    već sami preklapaju i DOMINIRAJU površinom, pa maxEdge opet nema vidljiv
    efekat na broj (to je i dalje koristan test — pokazuje da tightening ne
    izbacuje tačke iz pokrivenosti — ali ne test razlike u površini). Tek
    cik-cak raspored sa razmakom PREKO prečnika bafer kruga je dao stvaran,
    mjerljiv dokaz.
  - `makeOpoz(maxEdgeM)` u testu sad prima parametar da se produkciona i
    "stara" (1500m) varijanta mogu direktno porediti nad istim ulazom. 4 nova
    testa u `tests/js/pozari.test.js` (185 ukupno).

- **Opožareno po godinama — ukupno kroz cijeli život požara (v3.122.0)**:
  terenski zahtjev "gori požar više od mjesec dana a ja imam kraći prikaz;
  hoću ukupno što je gorilo i da mi se iduće godine prikaže kao opožarena
  površina iz te i te godine". **Nijedan postojeći prikaz na to nije mogao
  odgovoriti**, i to iz tri različita razloga:
  - redovni panel radi nad prozorom 24h/48h/7d, pa je `_poziOpozProjekcija`
    računala površinu samo tog isječka — kod požara od 40 dana to je ~1/6 onoga
    što je stvarno izgorjelo;
  - "Ova godina" (v3.119.0) JESTE cijela godina, ali ISKLJUČIVO preko GFW-a i
    traži besplatan ključ — **korisnik ga nema** (provjereno `AskUserQuestion`
    prije pisanja koda, što je i odlučilo cijeli dizajn: da sam pretpostavio da
    ključ postoji, isporučio bih nešto što kod njega uopšte ne radi);
  - "Zadnjih 5 godina" pamti SAMO CENTROID grupe i SAMO pri prvom viđenju
    (`nov`) — za mjesec dana gorenja to je jedna tačka od prvog dana: nosi
    "ovdje je gorjelo", ali ne i koliko.
  - **Rješenje: arhiva pojedinačnih detekcija iz SVAKOG osvježavanja**
    (`_povArhDodaj`, zakačeno u `_poziLoad`) — radi bez ključa, bez novog
    mrežnog poziva i offline, jer koristi ono što app ionako već dohvaća.
    Površina požara koji gori danima se time gradi dan po dan.
    **Izmjereno na simulaciji požara od 40 dana** (app se otvara svaki dan,
    prozor 7 dana): stari prikaz 70 ha, arhiva **354 ha — 5.1× više**, i to je
    stvarna površina, ne procjena drugog reda.
  - **Dedup po (piksel, dan) je nužan, ne optimizacija**: `_poziLoad` se okida
    na 10 min, pa bi isti vreli piksel ulazio desetak puta dnevno i
    localStorage bi pukao. Isti piksel viđen četiri puta u istom danu JESTE
    jedno izgorjelo mjesto. Isti piksel SLJEDEĆI dan jeste nov zapis — baš
    zato površina i može rasti. Oboje pokriveno testom.
  - **Zapis je kompaktan niz `[la, lo, dan, rez]`**, ne objekat: koordinate na
    4 decimale (~11 m, daleko ispod VIIRS piksela od 375 m), `dan` je redni dan
    u godini (za GODIŠNJU površinu sat ne znači ništa), a `rez` je OBAVEZAN jer
    o njemu zavisi bafer u `_poziOpozGeom`. Izmjereno: 40-dnevni požar = 5.3 KB,
    cijela sezona sa 12 dugotrajnih požara = 65 KB. Udobno za localStorage.
  - **Ukupno je SPOJENA geometrija, NE zbir po požaru** — isto pravilo kao kod
    traka starosti (v3.113.1). Kod požara koji tinja mjesec dana isto mjesto
    gori više puta, pa bi zbir tu površinu brojao dvaput. Test čuva oba smjera:
    isto mjesto kroz 5 dana ostaje ~jedan piksel (5.9 ha), a dva ODVOJENA
    požara se saberu.
  - **Keš se čisti SAMO za pogođenu godinu** (`_povArhKesOcisti(godina)`).
    Redovna osvježavanja mogu dodati jedino u TEKUĆU godinu; bez ovoga bi svako
    osvježavanje na 10 min poništilo izračun za svih 5 godina.
  - **Kartica NE računa godine koje nisu uključene** (`_povArhIzracunata` je
    jeftina provjera bez pokretanja geometrije). Izmjereno: 284 ms po punoj
    sezoni u sandboxu — na telefonu višestruko više, a `_poziRenderPanel` se
    zove na svaki meteo/GPS/toast događaj, pa bi pet godina zaledilo panel na
    nekoliko sekundi pri svakom otvaranju. Neizračunata godina pokazuje broj
    detekcija (`_povArhBrojZapisa`, samo dužina niza) i "uključi da izračunaš".
  - **Boja se izvodi iz SAME godine**, ne iz mjesta u listi — inače bi 2025
    promijenila boju čim se pojavi 2026. Paleta je namjerno HLADNA (plavo/
    ljubičasto/tirkiz), daleko od crveno-narandžaste "gori SADA": ovo je
    zatvoreno poglavlje, ne aktivan požar. Starije godine se crtaju prve pa
    novije preko njih.
  - **`interactive:false` na poligonima** — dokumentovana zamka iz v3.101.0
    (canvas pane iznad drugog pojede sve klikove ispod).
  - **Buduća godina se odbacuje pri upisu** — pokvaren sat na uređaju bi inače
    trajno zauzeo npr. "2074" i to se nikad ne bi samo očistilo (obrezivanje
    gleda samo unazad). Pri punoj kvoti žrtvuje se NAJSTARIJA godina, ne
    tekuća — tekuću korisnik gleda i ona se još puni.
  - **GFW put i dalje puni ISTU arhivu** (`_povGodLoad`) — ako korisnik ikad
    unese besplatan ključ, dobija prošlost retroaktivno. Bez ključa arhiva se
    puni samo unaprijed, i UI to kaže otvoreno ("nije retroaktivno... samo za
    period dok je app korištena").
  - **Vizuelna provjera je uhvatila stvarnu grešku**: kartica je pisala
    "2 **aktivna** požara" jer je korišten `_poziBrojRijecPozar`, a za
    historijski pregled postoji zaseban `_povBrojRijecPozar` bez "aktivan"
    (uvedeno baš zbog toga u v3.119.0 — "historijski pregled ne smije tvrditi
    da nešto još gori"). Nijedan test to nije hvatao; vidjelo se na slici.
  - **Zamka pri pisanju te Playwright provjere**: `page.setContent()` daje
    `about:blank` origin gdje pristup `localStorage` BACA ("Access is denied
    for this document"). Arhiva JE localStorage, pa se stranica mora poslužiti
    preko pravog `http://127.0.0.1` origina (mali `http.createServer` u
    testu) — inače cijela provjera padne na nečemu što nema veze sa kodom.
  - Testovi: `tests/js/pozari-arhiva.test.js` (24), nad STVARNIM kodom i
    STVARNIM turf-om iz `static/libs/turf.min.js`.
- **Arhiva po godinama — sad DIJELJENA za cijelu firmu, ne samo lokalna
  (v1.1.1)**: terenska primjedba "hoću da prikaz požara imaju svi korisnici
  kao što ima admin... stare požare prikaže opožarenu površinu a kod drugih
  samo mjesto i broj detekcija". Uzrok NIJE bio dozvola/pristup — arhiva iz
  v3.122.0 je od početka bila ISKLJUČIVO `localStorage`, po uređaju: svaki
  telefon je gradio SVOJU arhivu tek od trenutka kad je PRVI PUT otvorio
  sekciju Požari. Admin (koristi app najduže, najviše osvježavanja) je prirodno
  sakupio dovoljno zapisa da za stare požare izračuna površinu; noviji
  korisnik za ISTI požar ima prazniju/mlađu arhivu pa vidi samo mjesto i broj
  detekcija — ne bug, nego neizbježna posljedica "svaki uređaj pamti samo ono
  što je SAM vidio".
  - **Rješenje: nova tabela `pozari_arhiva`** (`20260911_pozari_arhiva_
    dijeljena.sql`) — isti (godina,dan,la,lo) oblik zapisa/dedup ključa koji
    `_povArhKljuc()` već koristi lokalno je i PRIMARNI KLJUČ na serveru, pa
    dva uređaja koja vide isti vreo piksel istog dana upisuju IDENTIČAN red;
    klijentski `upsert(..., {ignoreDuplicates:true})` (`ON CONFLICT DO
    NOTHING`) prirodno svede to na "prvi upiše, ostali tiho preskoče", bez
    ijedne posebne provjere. **Upis smije SVAKI odobreni korisnik, ne samo
    admin** (za razliku od `pozari_kljucevi`/`sentinel2_kljucevi`) — telefon
    samo dijeli ono što je ionako već vidio preko FIRMS/GFW-a, ništa tajno.
    Nema UPDATE/DELETE politike — append-only istorijski zapis.
  - **Lokalna arhiva OSTAJE izvor istine za crtanje/računicu** (radi offline,
    bez izmjene postojeće logike) — server je samo dijeljeno skladište koje se
    U NJU stapa. Dva nova komada, oba ISTIM putem kao postojeći kod:
    - **Push**: `_povArhDodaj` (mjesto gdje se NOVI lokalni zapisi već
      otkrivaju) sad, uz lokalni upis, i `_OL.enqueue({type:'insert_pozari_
      arhiva', payload})` — isti offline-first obrazac kao sve ostalo u app-u
      (enqueue je sinhrono/besplatno, stvaran mrežni upis radi
      `_processOfflineQueue` sa svojim retry/backoff). Veliki upis (npr.
      "Ova godina" GFW dohvat, stotine zapisa odjednom) se dijeli na komade
      od 500 (`_povArhEnqueue`) da ne ode kao jedan ogroman zahtjev.
    - **Pull**: `_povArhSpojiServerske(redovi)` spaja server zapise u lokalnu
      arhivu KROZ ISTI dedup/spremanje kod (`_povArhUcitaj`/`_povArhSacuvaj`/
      `_povArhKljuc`) koji `_povArhDodaj` koristi za svježe detekcije — sva
      logika crtanja/računice iznad ostaje netaknuta, ne zna niti treba znati
      odakle je zapis stigao. `_povArhServerSinkOpp()` (async) povlači zadnjih
      `_POV_ARH_GODINA` godina, **pokuša SAMO JEDNOM po sesiji stranice**
      (in-memory zastavica) — panel se crta na svaki meteo/GPS/toast događaj,
      mrežni poziv ide samo prvi put; sljedeće otvaranje app-a (nova sesija)
      pokuša ponovo, pa trajno offline uređaj ne ostaje zaglavljen u
      "pokušanom" stanju preko restarta.
  - **Okidači povlačenja**: `_startupRestore`-ov `korak('povArh', ...)`
    (nezavisno od toga je li neka godina trenutno uključena na karti) I
    `_povArhKarticaHtml()` (kad korisnik prvi put otvori/stigne do kartice u
    ovoj sesiji) — pokriva i "app se pokrenula sa uključenom godinom" i
    "korisnik je uključio panel Požari kasnije u sesiji".
  - **Zašto NE zaseban RPC (SECURITY DEFINER) kao za ključeve**: ovi podaci
    nisu tajna niti trebaju posebnu logiku — obična permissive RLS politika
    (`je_odobren()` za SELECT i INSERT) je dovoljna i jednostavnija, isti
    princip kao `pozari_kljucevi`/`sentinel2_kljucevi` migracije samo bez
    admin-only ograničenja na upis.
  - **Namjerno NIJE dodano**: automatsko brisanje starih redova na serveru
    (za razliku od lokalne `_povArhSacuvaj`, koja agresivno reže zbog
    `localStorage` kvote) — Postgres lako nosi desetine/stotine hiljada
    redova, taj pritisak ne postoji na serveru. `.limit(50000)` na SELECT-u je
    jedina gornja granica, kao dokumentovana, svjesno privremena mjera (isti
    princip kao GFW "Ova godina" LIMIT 10000, v3.119.0) — ako firma preko
    više sezona premaši to, treba paginacija, ne prije.
  - Testovi: `tests/js/pozari-arhiva.test.js` prošireno na 33 (9 novih) —
    `_povArhDodaj` enqueue-uje tačan oblik zapisa, ponovljeno osvježavanje ne
    enqueue-uje ništa, veliki upis se dijeli na komade od 500, nedostajući
    `_OL` ne baca; `_povArhSpojiServerske` spaja nove server zapise u
    računicu, ne duplira već poznate, čisti keš SAMO za pogođene godine, ne
    baca na praznom/nevaljanom ulazu, i NE enqueue-uje nazad ono što je samo
    spojilo (bez ovoga posljednjeg bi push+pull ušli u beskonačnu petlju).
- **Dijeljena arhiva bez filtera udaljenosti je pokazivala TUĐE požare kao
  svoje (v1.1.2)**: terenska prijava, ODMAH poslije v1.1.1 — "kod korisnika
  koji prvi put koristi požari sekciju, prikazuju se požari iz 2026 ali nema
  požara iz zadnjih 7 dana. kaže i obavijest kod osvježi kako nema požara
  zadnjih 7 dana a bilo je". Ovo je DIREKTNA posljedica dijeljenja arhive:
  dok je bila isključivo lokalna (v3.122.0), `_povArhTacke` nikad nije trebala
  filter udaljenosti — telefon je fizički mogao upisati SAMO ono što je bio
  dovoljno blizu da vidi, pa je "moja arhiva" automatski značilo "blizu mene".
  Otkad je arhiva DIJELJENA za cijelu firmu (v1.1.1), ta pretpostavka više ne
  važi: prvi korisnik u novom kraju odmah vidi "2026" požare koje je KOLEGA
  zabilježio stotinama km dalje, dok mu ISTOVREMENO redovni panel (koji svoj
  filter od v3.110.0 već ima, `_poziFilterBlizu`/`_POZ_RADIUS_KM`) ispravno
  javlja da u NJEGOVOJ blizini zadnjih 7 dana nema ničeg — dvije tačne poruke
  koje zajedno izgledaju kao kontradikcija/bug. Potvrđeno pregledom koda, ne
  nagađanjem: `_povHistPrikazi` ("Zadnjih 5 godina", v3.119.0) i `_povGodLoad`
  ("Ova godina", v3.119.0) OBJE već zovu `_poziFilterBlizu` — jedina karika u
  cijelom panelu Požari koja tog filtera nije imala bila je baš
  `_povArhTacke`, i to otkad je (v1.1.1) prvi put mogla dobiti podatke SA
  SERVERA umjesto isključivo od samog uređaja.
  - **`_povArhTacke(godina)` sad filtrira kroz `_poziFilterBlizu(pts,
    _poziRefTacka())`** — ISTI krug (`_POZ_RADIUS_KM`, trenutno 100 km) kao
    svaki drugi prikaz u panelu. Lokalna arhiva (`localStorage`) i dalje pamti
    SVE što stigne sa servera, neisfiltrirano — filter je isključivo na
    ČITANJU/PRIKAZU, ne na upisu, jer uređaj koji putuje između šumarija
    treba da ima podatke već pri ruci bez ponovnog sinka.
  - **`_povArhBrojZapisa`/`_povArhGodine` prate isti filter** — inače bi
    kartica i dalje pisala "300 detekcija" ili nudila godinu za koju je SVE
    daleko, samo bez geometrije na karti. `_povArhBrojZapisa` i dalje NE
    pokreće geometriju (`_povArhTacke` samo mapira+filtrira, ne zove turf) —
    razlika prema staroj verziji je samo TA da broji filtrirano, ne sirovo.
  - **Ključ keša (`_povArhKes`) sad nosi grubo zaokruženu ref. tačku**
    (`_povArhKesKljuc`, `"godina@la,lo"` na ~11 km) — bez toga bi PRVI izračun
    (dok GPS još nema fix pa `_poziRefTacka` pada na centar karte) ostao
    trajno keširan i POSLIJE što stigne stvarna GPS pozicija, ista zamka koju
    je `_poziCekajGps` već riješio za redovni panel (v3.106.1), ovdje riješena
    samim OBLIKOM ključa umjesto posebnim event-om — `_povArhKarticaHtml()`
    već zove `_povArhRender()` pri svakom crtanju panela (i panel se crta
    ponovo poslije GPS fixa preko `_poziStatusSet` → `_poziRenderPanel()`,
    v3.114.0), pa čim ref. tačka istekne, sljedeće crtanje samo od sebe
    pogodi NOVI ključ i preračuna. **Zamka uhvaćena testom**:
    `_povArhSpojiServerske` je (prije ovog popravka) čistila keš po SIROVOJ
    godini (`delete _povArhKes[g]`), a stvarni ključ je već bio u novom
    `"godina@la,lo"` obliku — brisanje bi promašilo, i stara (npr. "prazno")
    vrijednost bi ostala keširana i poslije uspješnog spajanja servera. Test
    "server zapisi se dodaju u lokalnu arhivu i postaju dio računice" je pao
    prije popravka iz TOG razloga, ne iz razloga filtera udaljenosti.
  - **Kartica sad OTVORENO kaže obim** ("Dijeli se sa cijelom firmom — vidiš
    i ono što su kolege već zabilježili, ali SAMO u krugu 100 km od tebe") —
    isti princip kao svuda drugo u ovom panelu (nikad tiho suziti/proširiti
    obim bez da se to kaže).
  - Testovi: `tests/js/pozari-arhiva.test.js` prošireno na 40 (7 novih) —
    `_povArhTacke`/`_povArhBrojZapisa`/`_povArhGodine`/`_povArhRacunaj` sve
    ispravno izbacuju daleki zapis a zadržavaju blizak; godina bez ijednog
    bliskog zapisa se ne nudi; GPS fix koji stigne NAKON prvog izračuna daje
    svjež (ne stari keširan) rezultat. Sandbox testa je dobio mutabilnu ref.
    tačku (`mod._refBox.current`) da simulira "GPS je upravo uhvatio fix"
    unutar iste sesije, umjesto dva odvojena modula.
- **Lista detekcija — kapa smanjena + "Prikaži još" umjesto mrtvog teksta
  (v3.123.0)**: terenska prijava "prikazuje se puno prikaza, prikaži manje ili
  bolje da grupišeš tačke istog požara" uz screenshot liste u sortu "Novije
  prvo". `AskUserQuestion` je poslan da razriješi da li korisnik traži ŠIRE
  spajanje (topi RAZLIČITE požare u komplekse) ili samo manje redova na
  ekranu — odgovor nije jednoznačno biran, pa je odabrana NIŽE-RIZIČNA
  opcija koju sam preporučio: **`_poziGrupisi`/`_POZ_GRUPA_M` (1500 m) se NE
  dira** — to je dijeljena infrastruktura (markeri, heatmap, opožarena
  projekcija, arhiva po godinama iz v3.122.0) i već ispravno spaja detekcije
  koje SU isti požar (vidi v3.104.0); topiti GENUINE različite požare u jedan
  bi sakrilo stvarnu informaciju da ih ima više. Rješenje ide isključivo kroz
  PRIKAZ liste:
  - `_POZ_LISTA_MAX` (kapa ravne liste za sortove "Dalje prvo"/"Novije prvo")
    smanjen sa 18 na **8** — bio je više nego DUPLO veći od kape trake
    "Bliže prvo" (`_POZ_PO_TRACI`=6), pa su baš ta dva sorta ispadala znatno
    gušća bez razloga da budu.
  - **Mrtav tekst "…i još N" zamijenjen KLIKABILNIM dugmetom** "Prikaži još
    (N)" (`_poziListaProsiri`/`_poziProsiriDugme`) — i za ravnu listu i za
    svaku traku posebno. Ranije je "puno prikaza" bio jedini izbor (sve ili
    ništa preko kape); sad korisnik SAM bira da li mu treba ostatak, bez
    dodatnog tapa na "Osvježi".
  - **`_poziListaProsireno` je in-memory `Set`, NAMJERNO se ne pamti u
    localStorage** — riječ je o gustoći TRENUTNOG prikaza, ne trajnoj
    postavci (isti princip razdvajanja kao `_poziOpozOn`/`_poziPrognOn` iz
    v3.117.1, samo ovdje je razlika "traje jednu sesiju" naspram "traje
    trajno"). Čisti se pri promjeni sorta (`_poziPostaviSort`) — sortovi
    imaju RAZLIČITO grupisanje (trake vs. ravna lista), pa "prošireno"
    proizvoljno prenešeno iz jednog u drugi ne bi imalo smisla. NE čisti se
    pri automatskom osvježavanju (10 min) — korisnik koji je namjerno
    proširio listu ne smije je vidjeti da se sama tiho skupi ispod njega.
  - Testovi: prošireni `tests/js/pozari.test.js` (dugme umjesto teksta, tačan
    broj preostalih, `_poziListaProsireno` stvarno otkriva sve retke kad je
    postavljen, kapa=8 zaključana testom).
- **FIRMS MAP_KEY / GFW ključ — sad ih postavlja SAMO ADMIN, za CIJELU firmu
  (v3.124.0)**: na eksplicitan zahtjev — do tada je svaki korisnik unosio
  SVOJ ključ, po uređaju (`localStorage`), pa je svaki šumar morao sam
  napraviti FIRMS/GFW nalog da bi dobio precizniju rutu do detekcija.
  - **Novi izazov**: FIRMS/GFW se zovu DIREKTNO SA UREĐAJA korisnika (native
    most ili `fetch()`, ne preko Supabase servera — vidi `_poziApiUrl`/
    `_poziGfwUrl`), pa ključ mora biti čitljiv SVAKOM odobrenom uređaju, ne
    samo adminovom. Ovo NIJE tajna kao `app_secrets` (20260729) — to je
    vrijednost koju browser ionako šalje NASA/GFW serverima u URL-u/headeru,
    samo se sad čita sa JEDNOG mjesta umjesto da je svako unosi sam.
  - **Nova tabela `pozari_kljucevi`** (singleton red,
    `20260909_pozari_kljucevi_admin.sql`): SELECT dozvoljen svakom odobrenom
    korisniku (`public.je_odobren()`, isti uslov kao svuda), ali NEMA
    insert/update/delete RLS politiku — upis ide ISKLJUČIVO kroz
    `admin_set_pozari_kljucevi(firms, gfw)` (SECURITY DEFINER, sama provjerava
    `je_admin()`). Razlika naspram šablona `app_secrets`: tamo tabela nema
    NIJEDNU politiku (čita je samo SECURITY DEFINER funkcija), ovdje MORA
    imati SELECT za sve, jer čita direktno klijent preko PostgREST-a.
  - **Klijent, offline-first**: `_poziKljucevi` (`{firms, gfw}`) se čita
    SINHRONO iz `localStorage` keša (`tvlake_pozari_kljucevi_kes`) odmah pri
    parsiranju skripte (`_poziKljucKesUcitaj()`, pozvana odmah ispod svoje
    definicije) — stari ključ radi i offline. `_poziKljucUcitaj()` (async)
    tiho osvježava iz Supabase kad ima mreže, pozvano iz `_startupRestore`
    (nezavisno od toga je li panel Požari bio uključen — koristi ga i Sječa i
    "Ova godina"). `_poziMapKey()`/`_poziGfwKljuc()` i dalje imaju ISTI
    potpis (bez argumenata, vraćaju string) — svi dosadašnji pozivaoci
    (`_poziDohvati`, `_sjeLoad`, `_povGodLoad`, `_poziProvjeriIzvore`...)
    ostaju netaknuti.
  - **UI polje se NE SAKRIVA CSS-om nego se NE GENERIŠE za ne-admina**
    (`mapKeyPolje = !sbProfile?.is_admin ? '' : ...` u `_poziSadrzajHtml`) —
    isti princip kao Menu stavke gejtovane na `isAdm` (v3.83.0 i dalje).
    Admin vidi upozorenje da ključ koji upiše vrijedi za SVE korisnike firme.
    Oba polja (FIRMS + GFW) se sad čuvaju JEDNIM dugmetom/RPC pozivom
    (`_poziAdminSacuvajKljuceve`) umjesto dva odvojena "Sačuvaj" — nekad je
    svaki klik bio čist `localStorage.setItem` (besplatno), sad je mrežni RPC
    poziv, pa je spajanje u jedan poziv smisleno.
  - **Tekstovi koji su ranije govorili korisniku "unesi MAP_KEY niže"**
    (`_poziSavjet`, greška-bez-ključa u Sječi i "Ova godina") su prepravljeni
    — običan korisnik više nema to polje pred sobom, pa mu imperativ "unesi"
    ne znači ništa. Sad kažu "provjeri kod admina"/"postavlja ga admin".
  - Testovi: `tests/js/pozari.test.js` — `_poziKljucKesUcitaj`/`_poziMapKey`/
    `_poziGfwKljuc` nad STVARNIM kodom (korumpiran keš ne baca, validan keš
    puni oba polja), plus statička provjera da je `mapKeyPolje` gejtovan na
    `sbProfile?.is_admin` i da postoji `_poziAdminSacuvajKljuceve`.
  - **Migraciju treba ručno pokrenuti u Supabase SQL Editoru** (vidi odjeljak
    "Migracije" ispod) — bez nje `pozari_kljucevi` ne postoji i
    `_poziKljucUcitaj`/`_poziAdminSacuvajKljuceve` tiho ne rade ništa (oba su
    u `try/catch`), a stari (sad prazan) ključ ostaje ono što `_poziMapKey`/
    `_poziGfwKljuc` vraćaju dok se migracija ne pokrene.
- **Bosanska terminologija — "istorija" → "historija" (v3.125.0)**: na
  eksplicitan zahtjev ("historija umjesto istorija"). Dotad je cijeli
  "Zadnjih 5 godina" podsistem koristio srbijanski oblik — funkcije/varijable
  (`_povIstZabiljezi`/`_povIstUcitaj`/`_povIstSacuvaj`/`_povIstGodine`/
  `_povIstPrikazi`/`_povIstRender`/`_povIstPopupHtml`/`_povIstZoom`/
  `_povIstSazetak`/`_povIstListaHtml`/`_povIstToggle`/`_povIstOnStanje`/
  `_povIstOn`/`_povIstEvts`/`_povIstLayer`), konstante (`_POV_IST_KEY`/
  `_POV_IST_ON_KEY`/`_POV_IST_GODINA_MS`), CSS klase (`.pov-ist-mk`/
  `.pov-ist-mk-grupa`) i UI tekst ("📊 Istorija požara", "lokalna istorija").
  Sve preimenovano u `_povHist*`/`_POV_HIST_*`/`.pov-hist-mk*`/"Historija".
  **Namjerno OGRANIČENO na sekciju Požari** (uklj. Sječu, "Ova godina",
  arhivu po godinama — sve pod istim panelom) — korisnik je eksplicitno
  tražio "sad samo u požari sekciju"; ostatak koda (npr. "istorijski
  timestamp" kod GPS/trag koda, koji je već ispravno "historijski") nije
  dirán, terminologija se ubuduće ispravlja postepeno kako se kod dotiče iz
  drugih razloga, ne u jednom prolazu kroz cijeli fajl.
  - **`localStorage` KLJUČEVI su se stvarno zvali `tvlake_pozari_ist_on`/
    `tvlake_pozari_istorija`** — obično preimenovanje bi TIHO OBRISALO već
    sačuvanu historiju požara na telefonu korisnika (novi ključ ne postoji →
    čita se kao prazno, isti obrazac greške kao svaki drugi "preimenovan
    ključ bez migracije" bug u ovom projektu). Dodana `_povHistKljucMigracija()`
    — pri učitavanju skripte (isti obrazac kao `_poziKljucKesUcitaj()`, poziva
    se ODMAH ispod svoje definicije, prije nego `_startupRestore`-ov
    `korak('povHist', ...)` stigne pročitati `_POV_HIST_ON_KEY`) — prekopira
    STARI ključ u NOVI samo ako novi još ne postoji (ne gazi već migrirano
    stanje na sljedećem pokretanju).
  - **Zamka na koju je nagaziо prvi pokušaj preimenovanja**: blind
    `sed 's/istorija/historija/g'` NIJE idempotentan, jer "historija" SADRŽI
    "istorija" kao podstring (h+**istorija**) — kad je jedno pravilo prvo
    zamijenilo `tvlake_pozari_istorija` u `tvlake_pozari_historija`, sljedeće
    (opštije) pravilo u ISTOM sed prolazu je to ponovo pogodilo i proizvelo
    `tvlake_pozari_hhistorija`. Uhvaćeno grep-om PRIJE commit-a
    (`grep -n hhistorija`), ne testom — test bi i dalje "prošao" jer se ključ
    koristi konzistentno kroz kod, samo bi bio ružno pogrešnog imena.
  - Testovi: `tests/js/pozari.test.js` — sva tri testa `_povHistKljucMigracija`
    (prekopira kad novi ključ ne postoji, ne gazi postojeći novi ključ, prazan
    stari ključ ne baca), plus svi postojeći `_povHist*` testovi preimenovani
    zajedno sa kodom (195 ukupno).
- **Ubuduće: bosanska terminologija kroz CIJELI projekat** (v3.125.0+) —
  korisnikov trajni zahtjev, ne jednokratna izmjena: "historija" umjesto
  "istorija", "sistem" umjesto "sustav", i slično za svaku riječ koja je
  srbijanski/hrvatski oblik umjesto bosanskog. Važi za NOVI kod, komentare,
  UI tekst i commit poruke od sada nadalje — postojeći kod van sekcije Požari
  se ne prepravlja u masovnom prolazu, nego postepeno kad se ta linija koda
  ionako dotiče iz drugog razloga (isti princip kao "Kandidati za čišćenje"
  ispod).
- **Uklonjena fusnota "nije retroaktivno" iz popupa markera (v3.127.0)**: na
  eksplicitan zahtjev, obrisan red `App ovo pamti od kad je "Zadnjih 5
  godina" prvi put uključeno na ovom telefonu — nije retroaktivno.` iz
  `_povHistPopupHtml` (popup pojedinačnog markera na karti). **Istovjetna
  napomena ostaje u samoj kartici panela** (`_povHistListaHtml`, red
  `"Ova godina" je pregled uživo... "Zadnjih 5 godina" NIJE retroaktivno —`)
  — nije dirana jer korisnik nije tražio uklanjanje odatle, samo iz popupa
  koji se otvara klikom na marker.

## Požari — implementacioni dnevnik (v1.5.4/v1.5.5/v1.5.6) — UKLONJENO (v1.5.7)

Tri sekcije koje su ovdje ranije stajale ("uvijek vidljivo, teško računanje
u pozadini" v1.5.4, "preostala dva izvora usporenja" v1.5.5, "revert na
opt-in prikaz" v1.5.6) su dokumentovale rad na kodu koji je u v1.5.7 uklonjen
zajedno sa cijelom sekcijom Požari (izdvojena u posebnu app — vidi napomenu
na vrhu "Mogućnosti izgrađene do sada"). Pun tekst tih sekcija (lijeni red za
arhivu po godinama i za projekciju opožarene površine, heatmap downsample,
opt-in vs. uvijek-uključeno rasprava) dostupan je u git historiji ovog fajla
prije v1.5.7 — vrijedan referenci ako se sličan "teško računanje u pozadini"
problem pojavi u novoj app-i, ali ne opisuje kod koji ovdje i dalje postoji.

## Mjerenja — klik ispod požarnog canvasa (v1.5.4)

Terenska prijava, ponovljena kroz više verzija: "i dalje ne mogu kliknuti na
npr. izmjerenu površinu, da imam info modal kolika je površina, i da je mogu
editovati ili obrisati".

**Napomena (v1.5.7)**: `pozariPovrsPane`/`pozariPane` (pomenuti ispod) više
ne postoje — Požari je izdvojena u posebnu app. Fallback mehanizam
(`_msrHitTest` i dalje u kodu) je OSTAO kao opšta odbrana za BILO KOJI budući
interaktivni canvas sloj sa višim z-indexom, ne samo za Požari — istorija
ispod objašnjava ZAŠTO postoji, ne opisuje trenutno stanje slojeva na karti.

- **Popup je SVE TO VEĆ IMAO** — površinu u m² i ha, obim, klizač providnosti,
  dugme Edituj i dugme Obriši. Problem nikad nije bio sadržaj nego to što klik
  do njega ne stiže. Zato nije dodavan nikakav nov modal.
- **Uzrok**: mjerenja su u pane-u `tragMsrLines` (z-index 410), panel Požari
  crta u `pozariPovrsPane` (640) i `pozariPane` (645) — oba IZNAD. Svaki
  Leaflet canvas renderer je JEDAN `<canvas>` preko CIJELE karte koji sam hvata
  DOM klik pa tek onda traži svoj sloj pod prstom. Isti mehanizam koji je
  odavno natjerao vlake i uvezeni KML na proximity fallback (v3.101.0).
- **Dokazano Playwright reprodukcijom nad STVARNIM Leafletom iz `static/libs`**,
  ne nagađano: (1) samo izmjerena površina → direktan klik prolazi (1); (2)
  dodana JEDNA tačka u `pozariPane` → direktan klik **0**, fallback uhvatio
  ispravno mjerenje po imenu. To je tačno prijava sa terena.
- **`_msrPopupHtml(m)` je IZVUČEN** iz `_msrDrawAllSaved`-ovog forEach
  closure-a u samostalnu funkciju. Dok je bio zatvoren, popup se "izvana"
  uopšte nije mogao sastaviti. Sloj i fallback sada dijele ISTI popup — test
  to čuva, jer bi dvije verzije popupa vremenom razišle.
- **`_msrHitTest` traži u PIKSELIMA, ne u metrima** (tolerancija 22 px) — meta
  je prst na ekranu, pa mora biti ista na svakom zumu.
- **`_msrTackaUPoligonu` radi ray casting u EKRANSKIM koordinatama**, ne u
  stepenima: na ~44.9°N je 1° dužine skoro upola kraći od 1° širine, pa bi test
  u stepenima bio izobličen.
- **Poligon se zatvara `(i+1) % n`, linija se NE zatvara** — bez toga lijeva
  stranica poligona ne bi postojala kao meta, a kod linije bi se izmislila
  spojnica zadnje→prve tačke koje na karti nema. Oba smjera pokrivena testom.
- **Mjerenje koje se UPRAVO EDITUJE (`_mqmId`) se preskače** — `_msrDrawAllSaved`
  ga ne crta u sačuvanom sloju, pa ne smije biti ni klikabilno.
- **Redoslijed u `map.on('click')`: mjerenja PRIJE vlaka.** Na karti su i
  iznad njih (`tragMsrLines` 410 > `vlakeLines` 400), pa kad klik stigne
  normalno gornji sloj pobjeđuje — i fallback mora poštovati isti redoslijed,
  inače bi mjerenje nacrtano preko vlake bilo neklikabilno baš u slučaju zbog
  kojeg fallback i postoji. Test čuva i taj redoslijed i odnos z-indeksa na
  kojem počiva.
- Testovi: `tests/js/msr-klik-fallback.test.js` (17) nad STVARNIM kodom.
  **Provjereno da 16 od 17 pada prije izmjene.**
- **Zamka pri pisanju testa**: mock karte je koordinatu čitao kao
  `ll.lng || ll.lo` — a `0 || undefined` je `undefined`, pa je svaka tačka na
  nuli davala `NaN` i test je padao na MOCKU, ne na kodu. `??` umjesto `||`.

## Požari i Projektovanje šumskog puta — izdvojeni u posebnu app (v1.5.7)

**Uzrok**: obje sekcije su usporavale ovu app (mrežni dohvat FIRMS/GFW/EFFIS,
turf.js geometrijski proračuni, DEM routing za trasu puta) i pored optimizacija
iz v1.5.4/v1.5.5/v1.5.6. Firma je odlučila da ih razvija dalje u ZASEBNOJ,
novoj aplikaciji (gdje planira dodati još mogućnosti oko požara), a ova
(glavna terenska app za vlake/doznaku/tragove) da radi brže i bez tog tereta.

- **Uklonjeno iz `index.html`**: sve `_pozi*`/`_POZ_*`/`_pov*`/`_sje*`/
  `_SJE_*`/`_PoziHeat`/`_klikDebug*` identifikatore (dohvat/parsiranje FIRMS/
  GFW/EFFIS, grupisanje, heatmap, projekcija opožarene površine i njen lijeni
  red, notifikacije, admin ključevi, incident/HUD simulacija, arhiva po
  godinama i njen server sink); Leaflet pane-ove `pozariPovrsPane`/
  `pozariPane` i sve slojeve koji su u njih crtali; panel `#pozari-panel` i
  stavku "🔥 Požari" iz menija; korake `korak('poziKljucevi', ...)`/
  `korak('pozari', ...)`/`korak('povArh', ...)`/`korak('sjeca', ...)` iz
  `_startupRestore()`; debug dugmad "Pokreni novi debug požara"/"Pokreni
  debug sječe" i funkcije `_adminDebugRunFire`/`_adminDebugRunSjeca`; debug
  karticu "Klikovi na karti" (`_klikDebugRender`/`_klikOslobodiSada`); CSS
  klase `.poz-*`/`.pov-*`/`.sje-*` i `@keyframes pozPuls`; `_OVL.fwi`/
  `_OVL.opozareno` EFFIS slojeve i `_EFFIS_CACHE`/`CachedEffis`.
- **Uklonjeno**: sav `_rd*` kod i `showRoadDesignModal()` (komentar u kodu je
  eksplicitno govorio "nema veze sa vlaka/projekat konceptom" — čist,
  samostalan blok), HTML modal "PROJEKTOVANJE ŠUMSKOG PUTA", stavka menija,
  i CIJELI fajl `static/js/road-design.js` (bio potpuno samostalan modul,
  ni sa čim drugim nije dijelio kod — vidi njegov vlastiti header komentar).
  **`_rdpSimplify`** (~generička Douglas-Peucker simplifikacija na drugom
  mjestu u fajlu, koristi je i GPS uglačavanje) je NAMJERNO OSTAVLJENA — ime
  liči na road-design prefiks `_rd*`, ali nema veze s njim (provjereno grep-om
  svih poziva prije brisanja).
- **`sw.js`**: uklonjen `EFFIS_CACHE`, EFFIS routing grana u fetch handleru, i
  `static/js/road-design.js` iz `APP_SHELL` precache liste (fajl je obrisan —
  da je ostao u listi, instalacija service workera bi pucala na 404).
- **Testovi obrisani**: `pozari.test.js`, `pozari-arhiva.test.js`,
  `pozari-canvas-klik.test.js`, `pozari-heat-throttle.test.js`,
  `pozari-incident.test.js`, `pozari-lijeni-racun.test.js`,
  `pozari-opoz-lijeni.test.js`, `pozari-panel-throttle.test.js`,
  `firms-api-sources.test.js`, `pozi-hud-simulacija.test.js`,
  `road-design.test.js`. **Djelimično uređeni** (Požari-specifični testovi
  uklonjeni, generički ostali): `admin-debug.test.js` (testovi FIRMS/GFW
  debug ključeva uklonjeni, testovi generičkog DEBUG mehanizma ostali),
  `msr-klik-fallback.test.js` (samo komentar ažuriran — sam mehanizam ostaje).
- **Migracije `20260909_pozari_kljucevi_admin.sql`/
  `20260911_pozari_arhiva_dijeljena.sql` uklonjene iz repoa** — tabele
  `pozari_kljucevi`/`pozari_arhiva` NISU brisane sa produkcijskog Supabase
  servera (nema DROP TABLE), samo se ovaj repo više na njih ne povezuje.
- **Dijeljena infrastruktura koja NIJE dirana** (koristi je i dalje ostatak
  app-e): `_getTerrariumTile`/`_terrariumDecodeTile`/`_TERR_CACHE` (DEM keš —
  Nagib/N.V./Ekspozicija/Konture), `turf` biblioteka, `makeCachedTileLayer`,
  `_msrHitTest`/`_msrTackaUPoligonu` (mjerenja fallback — ostaje kao opšta
  odbrana, vidi sekciju iznad), `_nativeNetFetch`/`_nativeNetDostupan` su
  UKLONJENI (bili su isključivo za FIRMS/GFW), ali Java `MainActivity.
  NetBridge`/`AppNotifBridge` NISU dirani — postali su neiskorišteni sa JS
  strane, ali su bezopasni (mrtav kod, ne pucaju, ne zovu se), a Java izmjena
  bi tražila pun CI rebuild bez jasne koristi. Kandidat za buduće čišćenje.
- **`_demLegendUpdate`** (dijeljena DEM legenda) je izgubila Požari grane
  (`_poziLegendaTrake`/`_poziLegendaMarkeri`) — funkcija se vratila na
  jednostavan oblik (samo Ekspozicija/N.V.), rani-izlaz komentar iz v3.113.1
  ("NEMA ranog izlaza zbog projekcije opožarene površine") je uklonjen jer
  više ne vrijedi.
- Sintaks-provjera i cijela test suita (31 preostalih fajlova) prošli 0/0
  padova poslije uklanjanja.

## DEBUG — sadržaj obrisan, alat ostaje (v1.5.4)

Na zahtjev: "obriši trenutne debugove ali ih upiši u fajl da su provjeravani i
način provjere."

- **`docs/DEBUG_PROVJERE.md`** je trajan zapis: svaki dijagnostički alat, koji
  problem je njime utvrđen, kako je provjeren i sa kakvim ishodom. Uključuje i
  "Provjereno a NIJE bug" spisak, da se ne troši vrijeme na ponovnu istragu.
- **Obrisan je SADRŽAJ** (`localStorage` ključ `tvlake_admin_debug_v1`),
  jednokratno pri prvom pokretanju v1.5.4 (zastavica `tvlake_debug_ocisceno_v154`
  nosi verziju, pa se ne izvrši ponovo i ne briše zapise nastale POSLIJE).
- **Nije obrisana mašinerija** (`_debugUpsert`, kartice "Terenski rad" i
  "Klikovi na karti"). To su terenski alati koji se pale tek kad se problem
  stvarno pojavi. Sandbox ne može dozvati vanjski server, kompajlirati Javu ni
  dotaći OPFS stvarnog telefona — bez njih bi svaka sljedeća prijava sa terena
  ponovo bila nagađanje, a projekat ima dokumentovanu istoriju od pet
  promašenih pretpostavki na istom render-bugu (v3.111.1 → v3.111.7).
- Dodano dugme **"Obriši sve"** u zaglavlju panela — do sada se moglo samo
  jedan po jedan, a kapa je 12 zapisa.

## Sekcija Vlake

- **Dužina MREŽE vlaka je bila UDVOSTRUČENA (v3.118.0)** — najskuplja greška u
  ovoj sekciji, tiha godinama. Na 9 mjesta (zaglavlje liste, kartica projekta,
  detalji projekta, SRD, Terenske statistike, lista kolega, Dnevnik radova, PDF
  izvještaj, email sažetak) računalo se `calcL(vlake.flatMap(v => v.pts))` —
  sve tačke SVIH vlaka spojene u JEDAN niz pa mjerene kao jedna neprekidna
  linija. `calcL` sabira rastojanje između svaka dva susjedna elementa niza, pa
  je između zadnje tačke jedne vlake i prve tačke sljedeće ulazio LAŽAN
  segment — skok preko pola odjela, (n−1) puta.
  - Izmjereno na realnom rasporedu (24 vlake po ~443 m raspoređene po odjelu od
    40 ha): tačno **10623 m**, prikazivalo se **21279 m**; gustoća mreže
    **532 m/ha** umjesto **266 m/ha**. Gustoća je stvarni šumarski pokazatelj
    po kojem se ocjenjuje da li je mreža vlaka dovoljna — greška te veličine
    mijenja ZAKLJUČAK, ne samo prikaz.
  - Zamjenjeno sa `_ukupnoVlakeM(arr)` (zbir `calcL` po vlaci). **Svaki novi
    zbir dužina vlaka mora ići kroz njega** — `flatMap` nad tačkama je za
    dužinu uvijek pogrešan (za bounds/brojanje tačaka je u redu, vidi `allPts`
    u `_calcTerenStats`).
  - Bug je bio vidljiv da se gledalo: `_calcTerenStats` u ISTOJ funkciji
    uspon/pad računa "po svakoj vlaci zasebno, ne cross-vlaka" (postojeći
    komentar!) i prosječnu dužinu preko `reduce`+`calcL` po vlaci — samo je
    `totalLen` ostao na flatMap-u. Email sažetak je ispisivao TAČNU dužinu
    svake vlake pa ispod njih "Ukupno" koje se sa tim spiskom nije slagalo.
  - Test (`tests/js/vlake-nagib.test.js`) namjerno RASPOREDI vlake razmaknuto i
    poredi sa starom formulom — da su nacrtane jedna do druge, bug se ne bi
    vidio.
- **Nagib kao BROJ u listi (v3.118.0)**: nagib se do tada mogao vidjeti samo
  kao BOJA na karti (preklopnik "Nagib vlaka" / admin "Analiza nagiba") ili
  otvaranjem profila JEDNE PO JEDNE vlake. Za odluku koju forester stvarno
  donosi — "je li ova vlaka prohodna za traktor/forvarder" — lista je nudila
  samo ↑uspon/↓pad, a to NE razlikuje blagu trasu od one sa 40% zidom u
  sredini (vlaka sa ↑120 m može biti ravnomjernih 8% kroz 1,5 km ili imati
  60 m preko 30% — isti brojevi).
  - `_vlNagibStat(pts, limit)` je ČISTA funkcija (bez DOM-a/karte, testabilna),
    računa nad ISTIM `_smoothedGrades` koje koristi bojenje na karti — broj u
    listi i boja na karti se ne mogu razići. Vraća `null` kad nema visina
    (nacrtana vlaka bez GPS-a), **ne nulu** — "nije mjereno" ≠ "ravno", ista
    logika kao `_elevHtml`.
  - **Uz max se ispisuje i KOLIKO METARA je preko limita** — max sam po sebi ne
    razlikuje jednu kratku strminu (rješiva na licu mjesta) od 200 m
    neprohodne dionice (traži drugu trasu). Metri su otporniji i na GPS šum:
    jedan loš fiks daje par metara, ne dionicu.
  - **Limit je izbor korisnika** (`_VL_NAGIB_LIMITI`, `localStorage
    tvlake_vl_nagib_limit`) jer ZAVISI OD MEHANIZACIJE — traktor uzbrdo
    podnosi znatno više od forvardera. Podrazumijevanih 20% je isti prag koji
    admin "Analiza nagiba" već koristi ("20–25% Jako strmo" u njenoj legendi),
    pa se dva ekrana slažu dok korisnik sam ne odluči drugačije.
  - **Memoizacija je OBAVEZNA, ne optimizacija**: `rndList()` se tokom snimanja
    zove svake 2 s (`_scheduleOvlRnd`), a `_smoothedGrades` nad svim vlakama
    projekta je izmjereno 5.9 ms u sandboxu (50 vlaka / 42k tačaka) — na
    telefonu višestruko više, baš dok GPS snimanje ima prioritet. `_vlNagib(v, d)`
    keširа po potpisu `pts.length:round(d):limit`.
    - **Potpis NAMJERNO prima već izračunatu dužinu `d`** umjesto da zove
      `calcL` sam — `calcL` je O(n) kao i sam račun nagiba, pa bi potpis koštao
      koliko i posao koji izbjegava. Izmjereno: topao prolaz 2.91 ms
      (= samo `calcL`, isto kao PRIJE izmjene), tokom snimanja 3.00 ms — dakle
      **+0.09 ms** jer se mijenja potpis samo vlake koja raste.
    - Zato `rndList` računa dužinu u JEDNOM prolazu (`dMap`) i prosljeđuje je i
      zaglavlju i redovima; ranije je svaki red računao svoju dužinu sam.
  - **Nacrtana vlaka bez GPS visina koristi već preuzet profil**
    (`v._apiProfile`, keš iz `showElevProfile`) — bedž se pojavi kad korisnik
    jednom otvori "Profil", bez novog mrežnog poziva iz liste. Bez toga bedža
    nema (ne izmišlja se).
  - **Filter "samo te" crta RAVNU listu** (bez hijerarhije) i dubinu izvodi iz
    `v.kr`, ne iz mjesta u stablu — krak koji prelazi limit mora biti vidljiv i
    kad njegova matična vlaka ne prelazi, i mora zadržati svoju oznaku (L/D,
    "završava na putu"). Indeks koji red nosi ostaje STVARNI indeks u `vlake[]`
    (`vlake.indexOf(v)`) — ista klasa greške kao `selI` po poziciji u DOM-u i
    trake udaljenosti u Požarima, ovdje pokrivena testom koji pušta STVARNI
    `rndList` nad lažnim DOM-om.
  - Kad ništa ne prelazi limit, traka to KAŽE ("✓ sve u granici") — prazan
    prostor bi se čitao kao "nije provjereno", što nije isto.
- **Admin "Analiza nagiba" je prijavljivala "Max nagib 0%" (v3.118.0)**:
  `maxGrade` se ažurirao SAMO unutar `if (grade >= 20)`, pa je vlaka čija je
  najstrmija dionica npr. 19% prijavljivala max 0% — isto kao savršeno ravna.
  Isto je vrijedilo za projektni sažetak (`maxG` je maksimum tih vrijednosti),
  pa je cijela analiza na blagom terenu tvrdila da nagiba nema. `maxGrade` je
  izmješten izvan praga; `steepLen`/`steepSegs` ostaju vezani za 20%.

## Oporavak snimanja i ručno slanje na slaboj vezi (v3.0.1)

Nalazi iz pregleda bugova (GPS snimanje + sync), svi popravljeni u jednom
izdanju. Testovi: `tests/js/gps-oporavak-nastavak.test.js`,
`tests/js/sync-brisanje-revizija.test.js`, proširen `gps-bg-buffer.test.js`.

- **Oporavljen trag nije stvarno snimao** — pisalo je "snimanje nastavljeno",
  a nije pokretan ni GPS watch ni native servis. Sad `startGPS()` +
  `_bgRecStart('trag')` POSLIJE dopune (da `_nativeSessionSince` ne odsiječe
  tačke); dopuna ide sa `bypassPauzu` (auto-pauza usred dopune ne gubi ostatak).
- **Auto-pauza otvara prozor pauze** (`_pauziOtvoriProzor(_tragPauseWin, now)`)
  — bez toga je dopuna iz native bafera ubacivala fiksove iz pauze.
- **Prozori pauze su TRAJNI** (`_PAUZE_KEY`, `_pauziSnimi` na svakoj promjeni,
  `_pauziUcitajSnimljene` u `_crashCheck`) — poslije ubijenog procesa oporavak
  je inače dopunjavao i šetnju do vozila snimljenu tokom pauze.
- **Crash snimak se piše odmah pri startu** (`_crashSaveVlaka(true)`,
  `_crashSaveTrag(true)`, `FieldStore.seedSession` za doznaku — UZ await, da
  sjeme ne vrati vrijeme sesije unazad poslije prve tačke) i pri pauzi. Ranije
  bez ≥2 tačke i 30 s nije bilo snimka, pa ni oporavka iz native bafera. Trag
  bez tačke uzima `snapT.ts` kao granicu (ne "sada"); prazna oporavljena vlaka
  se ne pravi.
- **Oporavak vlake ide u POSTOJEĆU vlaku** (`_vlakaZaOporavak`: sbId, pa
  nm/br/kr/projekat), ne u kopiju "ime ↩ vrijeme" koja je dvaput brojala dužinu
  mreže. Kad je lokalna vlaka duža od snimka, dopuna iz bafera kreće tek iza
  tačke najbliže kraju lokalnog repa (`_vlakaOporavakKandidati`, prva unutar
  10 m, inače najbliža).
- **Doznaka: dopuna PRIJE `watchPosition`** — živi fiks je ulazio između
  starijih tačaka (cik-cak); pad dopune ne sprječava nastavak snimanja.
- **Živi fiks tokom native dopune čeka njen kraj** (`_drainLiveQ`, u `onP` i
  oba doznaka watch-a) — inače pomjeri `_onPLastFixTs` na "sada" i dopuna
  ostatak pozadinskog perioda preskoči kao viđen pa potvrdi (obriše) journal.
  `visibilitychange` zato pokreće dopunu PRIJE čekanja na wake lock.
- **Stop iz notifikacije** gasi cijeli GpsService; ako drugo snimanje traje,
  `_nativeRecAction` ponovo zove `AndroidGps.startRecording`.
- **Traka snimanja na Karti** uz vlaku/trag pokazuje doznaku (#action-bar je
  ne pokriva) — `_recBarStanje` je stavlja naprijed samo na Karti.
- **Vječni LOCAL_CONFLICT**: zamjena `upsert_vlaka` u redu nosi
  `_prevPayloads`; kad je red na serveru naša ranija verzija (izgubljen
  odgovor), procesor upisuje preko nje uz STVARNU reviziju servera.
- **Lokalno brisanje vraćalo zapis sa servera**: insert koji je krenuo na mrežu
  dobija `_pokusano` (`_OL.oznaciPokusano`, prije poziva; dedup ga prenosi).
  Brisanje takve stavke šalje i brisanje na server: vlaka bez ID-ja
  (`delete_vlaka` sa `id:null` — procesor je nađe po ključu, nema je = čisto),
  zona po klijentskom UUID-u, projekat novim tipom `delete_projekt` (ID-jevi u
  redu se filtriraju i u `sbLoadProjekti`). "Nema reda" je uspjeh samo uz
  potvrđenu prijavu (`potvrdiPrijavu` — anonimni RLS SELECT je isto prazan).
- **Stavke koje nikad ne mogu proći** više ne stoje vječno u "čeka slanje":
  brisanje nepostojeće/skrivene zone i status obrisanog odjela (bez upisa
  odjela u redu) su gotovi; GPS tačke odjela koji ne postoji na serveru
  (23503 + provjera) idu u `_dozSirocad` — ostaju na telefonu, ne šalju se,
  ne broje se (panel Server ih navodi zasebno).
- `deleteProjektUI` čita red STRIKTNO (oštećen red se ne prepisuje praznim).

## Preglednik oznaka — oker odjeli, vrste po obliku, dodjela odjelu (v3.0.2)

Na zahtjev: zaglavlje odjela svijetlo oker, slike i tragovi se razaznaju, a odjel
se može naknadno dodijeliti (`static/js/map-library.js`, `static/css/map-library.css`).
- **Zaglavlje odjela** (`.ml-group`) je oker (`--ml-ochre`, tamna i dnevna tema
  imaju svoje vrijednosti) sa tamnim tekstom i dugmadima.
- **Vrsta se razlikuje OBLIKOM, ne samo bojom**: lijeva ivica kartice u boji vrste
  (`--ml-*-edge`), slika = okrugla značka/sličica, trag = isprekidan okvir značke,
  uz tekstualnu oznaku tipa (`.ml-type`: Slika / Trag / KML / Server) — boja sama
  nije dovoljna na jakom suncu i za daltoniste.
- **"Dodijeli odjelu"** (`assign`) se pokazuje samo na slici/tragu koji nema odjela;
  otvara uređivač i fokusira polje Odjel. Polje nudi poznate odjele (`<datalist
  id="ml-odjeli">`: već dodijeljeni + odjeli projekata) da se isti odjel ne
  upisuje na tri načina ("105", "odj. 105"). KML nema dugme (ima oznaku odjela iz
  fajla/Granica).
- Test: `tests/js/map-library.test.js` (13).

## Uglačavanje snimljenog traga/vlake ("Ugladi")

- **Douglas-Peucker NE MOŽE ukloniti vraćanje istim putem (v3.120.0)** — ovo je
  suština, i razlog zašto je terenska prijava godinama izgledala kao loše
  podešen regulator. Korisnik je poslao screenshot vlake sa oštrim cik-cakom uz
  opis "vratio sam se istim putem oko 5 metara a uvijek pokaže ovako cik-cak".
  Postojeći "Ugladi trag" je bio SAMO `_dpSimplifyGeo` + `_removeOutliers`, a
  **oba mjere OKOMITO odstupanje tačke od linije kroz susjede**. Povratak istim
  putem leži UZDUŽ te linije — okomito odstupanje mu je ~0, pa je za oba
  algoritma nevidljiv bez obzira koliko se "Jačina" pomjerila. Nije bio propust
  u podešavanju nego **pogrešan alat za taj oblik greške**.
  - Izmjereno (izolovan repro nad STVARNIM `_dpSimplifyGeo` iz `index.html`;
    krivudava vlaka 60 m, povratak 5 m u sredini, bočni šum ±1 m):
    snimljeno 35 tač./82.0 m/3.8 m unazad → DP eps=1 daje 18 tač./80.8 m i
    **3.8 m unazad (cik-cak preživi)** → DP eps=2 ubije cik-cak ali sruši na
    6 tačaka (desetkuje i pravu krivinu) → `_zbijPetlje(5)+DP=1` daje 14 tač./
    69.4 m/0 m unazad. DP je imao JEDAN regulator za DVA posla koja se tuku.
  - **Zamka pri pisanju repro-a**: prvi pokušaj je koristio savršeno PRAVU
    liniju kao "stvarnu" trasu — na njoj DP sve sruši na 2 tačke i cik-cak
    nestane usput, pa bi test "dokazao" da postojeći kod radi. Realna vlaka je
    krivudava; tek sa S-krivinom se vidi da eps koji čuva krivinu ne dira
    cik-cak, a eps koji ubije cik-cak pojede i krivinu.
- **`_zbijPetlje(pts, krugM, maxProlaza)`** — niz uzastopnih tačaka se sažima u
  JEDNU ako je istovremeno (a) ZATVOREN (sve unutar `krugM` od početka niza) i
  (b) NEPRODUKTIVAN (pređeni put ≥ 2× neto pomak). Uslov (b) je ono što
  razdvaja "vrtio se u mjestu" od "prošao kroz" — **bez njega bi se i obično
  pravolinijsko hodanje prorijedilo na svakih `krugM` metara**. Provjereno
  testom: hodanje pravo 100 m (tačka svakih 2 m) prolazi NETAKNUTO, 51 → 51
  tačaka, dužina identična do milimetra.
- **Više prolaza je NUŽNO, ne optimizacija**: kad GPS u mjestu drifta više nego
  što je krug širok, prvi prolaz sažme tek podgrupe pa tek drugi spoji ono što
  je time postalo dovoljno blizu. Izmjereno ("zaboravio pauzu", 40 fiksova u
  mjestu, drift ±3 m, krug 5 m): 1 prolaz → 93.7 m, 2 prolaza → 68.9 m, dalje
  nepromijenjeno (stvarno 60 m). Petlja staje sama čim prolaz ništa ne promijeni.
- **Krug MORA biti veći od amplitude drifta, inače algoritam ne uhvati ništa** —
  na driftu ±5 m sa krugom 5 m nijedan niz nije "zatvoren" (susjedni fiksovi su
  već razmaknuti više od kruga) pa ostane 242 m umjesto 60. To se ne može
  riješiti unaprijed jer se 5 m jittera ne razlikuje od 5 m stvarnog hoda bez
  dodatne informacije — zato je klizač korisnikov, a ne konstanta, i zato info
  linija pokazuje DUŽINU uživo da se može dotjerati na terenu.
- **Poznata granica, mjerena a ne pretpostavljena**: stvarna serpentina
  (špic-okret) UŽA od ~6 m se na krugu 5 m poravna kao da je greška — okret od
  4 m gubi 20.5 m, dok 6 m i širi ostaju netaknuti do zadnjeg metra. Vlaka sa
  okretom užim od 6 m nije prohodna za traktor/forvarder pa je granica u praksi
  van domašaja; klizač se svejedno može spustiti ili staviti na 0 (isključeno).
  Test čuva OBA kraja te granice.
- **Krajevi su SIDRA** — početak vlake se veže na put ili matičnu vlaku, kraj na
  sljedeći krak; pomjeranje na centroid bi tiho raskinulo taj spoj. Unutar trase
  se koristi centroid (usrednji šum cijelog niza), na krajevima originalna tačka.
- **Oznaka GPS prekida (`gap`) se PRENOSI na sažetu tačku.** Prva verzija ju je
  nosila samo u centroid-grani, pa je mirovanje na samom POČETKU traga tiho
  gubilo upozorenje "provjeri ovaj dio traga" — **uhvaćeno testom, ne na terenu**.
- **Sažetak izmjene mora nositi DUŽINU, ne samo broj tačaka** (`_uglInfoTxt`):
  cik-cak i mirovanje NADUVAVAJU izmjerenu dužinu (82 m umjesto 60 m u reprou;
  198 m umjesto 60 m kod zaboravljene pauze), a dužina vlake ulazi u gustoću
  mreže (m/ha) po kojoj se ocjenjuje da li je mreža dovoljna — ista klasa
  posljedice kao udvostručena dužina iz v3.118.0. Broj tačaka sam po sebi ne
  kaže je li išta ispravljeno.
- **Tragovi su do tada imali NULA uglačavanja** — postojalo je samo za vlake,
  iako korisnik snima i jedno i drugo istim hodom i istim GPS-om. Sad oba dijele
  `_uglObradi(pts, krugM, epsM)`; trag ide kroz adapter (`_tragPtsUObj` /
  `_tragPtsIzObj`) jer su mu tačke nizovi `[la, lo, alt, ts, acc]`, a vlake
  objekti. Sažeta tačka nosi vrijeme PRVE tačke niza (trenutak dolaska) — ne
  zadnje, inače bi mirovanje od 4 minute izgledalo kao da je počelo na kraju.
- **Redoslijed obrade je bitan**: prvo petlje (uzdužno), pa okomiti odskoci, pa
  sitan šum. Obrnuto ne radi — DP prvo izbaci tačke koje petlji trebaju da bi se
  uopšte prepoznala kao petlja.
- **Uglačavanje TRAJNO briše izmjerene GPS tačke**, pa postoji jedan nivo
  povratka (`_uglUndo`/`_uglVrati`, dugme "Vrati" uz vlaku i uz trag). Snimak sa
  terena se ne može ponoviti; bez povratka bi jedan pogrešno postavljen klizač
  bio nepovratan. `_uglMoguciPovratak` je u `try/catch` zbog TDZ-a — `_uglUndo`
  je `let`, a listu tragova zna iscrtati kod pokrenut prije nego izvršavanje
  bloka dođe dovde (vidi zamku "Pokretanje dira DOM koji JOŠ NE POSTOJI").
- **Snimanje se NAMJERNO ne mijenja** — filtriranje po uglu zaokreta u realnom
  vremenu je već ranije odbijeno (komentari u `_vlakaProcessGpsPoint` i
  `_addTragPoint`) jer neizbježno pogađa i STVARNU vratnju, ne samo GPS odskok.
  Snima se vjerodostojno, čisti se poslije, ručno i uz pregled — ne tiho.
- `_removeOutliers` je usput očišćen od mrtvog koda: računao je `dists`/`median`/
  `mad` (upravo "detour" signal koji bi vraćanje i vidio) i **nijedno nikad nije
  koristio** — filtrirao je samo po okomitom odstupanju ≥ 15 m.
- Testovi: `tests/js/ugladi.test.js` (18), nad STVARNIM kodom izvučenim iz
  `index.html`. Vizuelno provjereno Playwright reprodukcijom (snimljeno vs.
  postojeće vs. novo, preko stvarne trase kao pozadine) — na slici se jasno vidi
  da ljubičasta linija (postojeći Ugladi) zadržava oštar šiljak, a zelena (novo)
  ga nema i prati trasu.

## Admin — sekcija Korisnici

- **Dva prikaza (v2.9.1)**, na zahtjev "admin da vidi sve zadnje aktivne a ne
  po šumarijama". Zadani **"Po aktivnosti"**: svi korisnici u jednoj listi,
  KALENDARSKE grupe (Danas od lokalne ponoći / 7 / 30 dana / Ranije / Bez
  aktivnosti / Nije dostupno), kartica nosi šumariju i relativno vrijeme.
  **"Po šumarijama"**: abecedno, "aktivno u 7 dana" po grupi, `<details>` se
  sklapa (`tvlake_adm_sum_zatvorene`); sort važi samo ovdje. Izbor u
  `tvlake_adm_prikaz`. Čiste funkcije `_admAktivnostGrupa`,
  `_admGrupisiPoAktivnosti`, `_admRelativno`, `_admGrupisiPoSumariji`.
  `last_active_at === undefined` ("ne znam") se NIKAD ne prikazuje kao "nikad".
  Nove boje u admin listi uzimati iz palete koju Dnevni mod već mapira
  (`#4ade80`, `#fbbf24`…, `field-design.css`) — `#86efac` je pala na
  kontrastu (day-layout-274/day-all-panels-275).

- **Preuređeno zbog preglednosti (v3.121.0)**, na zahtjev. Lista je dotad
  crtala SVE za svakog korisnika odjednom i grupisala isključivo po šumariji.
  Izmjereno na 35 korisnika: lista je poslije **28% kraća** uz nepromijenjen
  skup mogućnosti (ništa nije uklonjeno, samo presloženo).
- **Registracije na čekanju IDU NA VRH, izdvojene iz grupisanja po šumariji.**
  One imaju ROK — brišu se same za 7 dana (`20260730_isticanje_registracije`)
  — a bile su razbacane među odobrenima pa ih je trebalo tražiti. `_admSortiraj`
  ih gura naprijed **bez obzira na izabrani sort**, a unutar njih prvi je onaj
  kojem rok ističe najprije. Test to čuva za sva tri sorta.
- **"ČEKA ODOBRENJE" i "OPOZVAN" su se prikazivali IDENTIČNO** — oba imaju
  `odobren === false`, pa je nalog kojem je admin SVJESNO oduzeo pristup pisao
  "⏳ ČEKA ODOBRENJE" kao da traži akciju. Razlikuju se po `istice_at`
  (popunjen SAMO za naloge koji čekaju PRVO odobrenje). `_admStatus` sad vraća
  `ceka`/`opozvan`/`odobren`/`admin`, opozvan ima svoju crvenu oznaku i dugme
  **"Vrati pristup"** umjesto "Odobri". **Kad migracija nije primijenjena**
  (`istice_at === undefined` za sve) namjerno se vraća staro ponašanje
  (sve neodobreno = čeka) — bolje poznato staro nego tvrditi "opozvan" za
  nekoga ko to nije.
- **"Neaktivan" se broji SAMO za onoga ko se MOŽE prijaviti**
  (`_admMozeSePrijaviti`: odobren ili admin). Prva verzija je brojala i naloge
  na čekanju — a oni se po definiciji nisu prijavili jer im pristup još nije
  odobren; sažetak je pisao "2 čekaju odobrenje · 4 neaktivnih" gdje su ta ista
  dva bila brojana dvaput, a na kartici je uz "⏳ ČEKA ODOBRENJE" stajalo još i
  "nije se prijavio". **Uhvaćeno na screenshot-u, ne u brojkama — svi testovi
  su prije toga prolazili.** Ista pouka kao kod heatmap palete (v3.112.4):
  jedinični test potvrđuje da se broji ono što je traženo, ne i da je traženo
  imalo smisla.
- **`_admDanaNeaktivan` razlikuje `null` (nikad se nije prijavio) od
  `undefined` (podatak ne postoji, starija migracija)** — spojiti ih u jedno
  bi značilo tvrditi "nikad" tamo gdje se samo ne zna.
- **Rijetko korištene kontrole su iza prekidača "Upravljaj" po kartici**
  (Reset PIN, šumarija+Prebaci, Obriši, Vodeći projektant). Odobri/Opozovi
  ostaje vidljivo jer je to jedina svakodnevna radnja. Šest kontrola × broj
  korisnika je bio zid dugmadi kroz koji se ime jedva nazire.
  `_admToggleKartica` mijenja `display` DIREKTNO, bez ponovnog crtanja liste —
  inače bi se skrol vratio na vrh baš kad admin otvori karticu na dnu.
  Otvorene kartice se pamte u `_admOtvorene` (Set) da prežive ponovno crtanje
  pri promjeni filtera.
- **Sažetak i chip-filteri po statusu** (Svi / Čeka / Odobreni / Opozvani /
  Neaktivni / Admini) + sort (ime / zadnja prijava / najnovija registracija),
  izbor se pamti (`tvlake_adm_status`, `tvlake_adm_sort`). **Sažetak se računa
  nad OPSEGOM (šumarija + ime), ne nad statusnim filterom** — inače bi brojka
  "3 čekaju" nestala čim admin izabere traku "Odobreni", a to je baš podatak
  zbog kojeg bi se vratio nazad.
- **Statistika po šumariji je sad sklopljena** (`tvlake_adm_stats`) — 7 redova
  je stajalo uvijek otvoreno i guralo listu korisnika ispod pregiba.
- **`_escHtml` NE escape-uje apostrof**, a ime korisnika ide u
  `onclick="fn('IME')"` — ime tipa O'Brien bi prekinulo JS string i dugme bi
  tiho prestalo raditi, bez greške u konzoli (kao i sve u atributima). Dodan
  `_jsAttr` (prvo JS-escape `\` i `'`, pa tek onda HTML-escape). **Svako novo
  dugme koje nosi korisnički tekst u `onclick` mora kroz njega.**
- **Lista šumarija se puni iz `_SUMARIJE`** u `adminLoadUsers()` — bila je i u
  markupu prepisana ručno, pa bi nova šumarija radila samo na pola mjesta.
- **`_admLS` (localStorage u try/catch)**: čitanje je na nivou bloka, a u
  privatnom prozoru / sa blokiranim kolačićima sam pristup BACA i oborio bi
  cijeli JS blok ispod.
- Testovi: `tests/js/admin-korisnici.test.js` (30), nad STVARNIM kodom iz
  `index.html`. Vizuelno provjereno Playwright reprodukcijom sa rekonstrukcijom
  starog prikaza uporedo. **Zamka pri pisanju te reprodukcije**: rekonstrukcija
  je prvo pisana ugniježđenim template literalima unutar template literala —
  troduplo escape-ovanje je razbilo stranicu uz `Failed to execute 'write' on
  'Document'`, a mjerenja su tiho ispala 0 px i "false" za sve provjere (dakle
  test bi "prošao" kao da ništa ne valja). Prepisano običnom konkatenacijom.

## Terenski rad — mjerenje kvaliteta veze

- **"Slab signal" je bio POTPUNO nevidljiv stanje (v1.4.6)**: na zahtjev
  "provjeri terenski rad... kako app radi bez neta ali kako radi i sa slabim
  signalom". Audit je pokazao da je offline put zdrav, ali da app **nije imala
  nikakav pojam o kvalitetu veze** — postojala su samo dva stanja, i to izvedena
  iz `navigator.onLine`, koji je već dokumentovano **LAŽE `true` na mrtvoj vezi**
  (OS-S4). Posljedica na terenu: crvena tačkica se palila SAMO kad OS sam
  prizna offline; na slaboj/mrtvoj-ali-`true` vezi korisnik je vidio "online"
  dok je svaki poziv tiho čekao 15 s do isteka i ništa se nije sinkronizovalo.
  - **Ono što JESTE bilo ispravno i nije dirano**: transport je već bio ograničen.
    `reliableFetch` (`static/js/reliable-fetch.js`) je Supabase klijentu predan
    kao `global:{fetch:...}`, pa SVAKI od ~121 `await sb.*` poziva ima rok od
    15 s — **uključujući čitanje tijela odgovora** (bez toga bi spor curak bajtova
    visio i nakon što zaglavlja stignu). Prva sumnja je bila da 121 poziv visi
    nezaštićeno; provjera je tu sumnju oborila i nijedan gate nije preprav­ljan.
  - **Mjeri se PASIVNO, bez ijednog dodatnog zahtjeva** — `reliableFetch` je
    jedina tačka kroz koju prolazi sav Supabase saobraćaj, pa se ishod (`ok`,
    trajanje, vrsta kvara) bilježi TU, iz poziva koje app ionako pravi.
    NAMJERNO nema periodičnog "ping"-a: na vezi od ~1.4 KB/s svaki sintetički
    zahtjev otima propusnost onome što korisnik stvarno čeka (ista pouka kao
    paralelni FIRMS dohvat, v3.104.1). `setNetObserver` je opcion i greška
    posmatrača se guta — mjerenje ne smije oboriti prenos koji mjeri.
  - **HTTP 500 se broji kao ISPRAVNA veza** (`ok:true`) — bajtovi su protekli,
    link radi, buni se server. Miješanje ta dva bi "server ima bug" prikazalo
    kao "nemaš signal".
  - **Prekid koji je tražio POZIVALAC se NE broji kao loša veza** — korisnik koji
    napusti ekran bi inače svojim `AbortController`-om obojio link kao mrtav.
  - **Tri stanja umjesto dva** (`_netKvalitet`): `nema` (ništa ne prolazi),
    `slaba` (prolazi, ali sporo/sa ispadima), `dobra`, plus `nepoznato` dok nema
    uzoraka. Tačkica `#offline-badge` je sad crvena/**žuta**/skrivena — element,
    ID i `_setOfflineMode` ostaju (v1.1.4 pravilo), mijenja se samo boja/title,
    a `_netBadgeSync` je JEDINO mjesto koje o izgledu odlučuje (inače bi
    `_setOfflineMode` i mjerenje gazili isti element).
  - **`_isOfflineMode` ima zadnju riječ** — kad je auth/startup sloj odlučio da
    se radi offline, par brzih uzoraka to ne smije poništiti.
  - **Stari uzorci se ne broje** (`_NET_SVJEZE_MS` = 10 min) — neuspjeh od prije
    pola sata ne opisuje teren na kojem korisnik stoji sada.
  - **Gate-ovi (`navigator.onLine`, ~30 mjesta) NISU mijenjani** — prioritet je
    "kad ima neta, koristi online značajke", a sužavanje gate-ova na izmjereno
    stanje bi online funkcije GASILO na slaboj vezi na kojoj one još rade (samo
    sporije). Mjerenje je za sada ISKLJUČIVO vidljivost, ne odlučivanje.
    **Prevaziđeno u v1.8.8**: odluke sad prate izmjereno stanje, ali slaba veza
    i dalje propušta lagane radnje — gase se samo na IZMJERENO mrtvoj vezi (vidi
    "Offline i slab signal" u Poznatim zamkama).
  - **Debug sekcija "Terenski rad"** (`_netDebugRender`, kartica u `#debug-panel`):
    izmjereno stanje, medijan odziva, broj neuspjelih, dubina reda za sync, broj
    otvorenih offline karata — i `navigator.onLine` ISPISAN pored toga, crvenom
    kad se razilazi sa mjerenjem, baš da se laž VIDI. Uz to spisak "radi i bez
    veze" / "traži vezu", da se sa terena ne nagađa šta je pokvareno a šta po
    prirodi stvari traži mrežu.
  - **"Testiraj vezu sada"** je JEDINI zahtjev koji ta sekcija sama napravi, i to
    tek na izričit klik — ide kroz STVARAN Supabase put (isti kojim ide sync),
    ne "ping" na tuđi server koji o sync-u ne dokazuje ništa. Razlikuje istek
    ("veza visi") od odbijanja, isti princip kao `_poziGreskaTxt`.
  - Testovi: `tests/js/net-kvalitet.test.js` (19) nad STVARNIM kodom iz
    index.html i STVARNIM `reliable-fetch.js`. Vizuelno provjereno Playwright
    reprodukcijom sva tri stanja uporedo. **Zamka pri pisanju testa**: prvi
    prolaz je async testove registrovao kroz sinhroni `t()` koji ne čeka
    Promise — pala asercija bi prošla kao "uspjeh" uz neuhvaćeno odbijanje sa
    strane; zato postoji zaseban `ta()` runner. Druga zamka (Playwright repro):
    generisana funkcija je prepisala `document.getElementById` GLOBALNO, pa je
    druga iteracija dobila `null` — original se mora vratiti poslije svakog
    scenarija.

- **Nepovratan terenski snimak je mogao TIHO propasti (v1.4.7)**: nastavak
  audita ("najbitnije je da radi offline"). `_tragRegSave` i `_msrRegSave` su
  imali goli `catch(e) {}` — kad localStorage kvota pukne, snimljeni tragovi i
  mjerenja se NISU sačuvali, bez ijednog znaka korisniku, bez povratne
  vrijednosti koju bi pozivalac mogao provjeriti. Trag se ne može ponovo
  prehodati, a proces koji OEM battery manager ubije (dokumentovano, često)
  odnio bi nesačuvano sa sobom. To je bio jedini put u app-u kojim se terenski
  dan mogao izgubiti bez poruke.
  - **Rizik je IZMJEREN, ne pretpostavljen**: tačka traga (`[la,lo,alt,ts,acc]`)
    je ~51 B, sat snimanja ~72 KB, terenski dan od 6 h ~433 KB. Uz to queue
    čuva ISTE tačke još jednom (`upsert_trag` payload nosi `pts`), pa je
    efektivni budžet upola manji — ~6 terenskih dana do ~5 MB kvote, prije
    vlaka i arhive požara. Dedup u `_OL.enqueue` sprječava da se isti trag
    gomila VIŠE puta (to radi ispravno), ali dvostruko čuvanje ostaje.
  - `_localSetKriticno(key, vrijednost, opis)` — zajednički siguran upis:
    razlikuje punu kvotu od druge greške (različit problem, različito
    rješenje), GLASNO javlja da snimak NIJE sačuvan i imenuje ŠTA je izgubljeno,
    i vraća `false` da pozivalac MOŽE reagovati. Neuspjeh se uz toast upisuje i
    u DEBUG (`local-quota`) — na jakom terenskom suncu se toast lako previdi, a
    ovo je gubitak podataka, ne kozmetika.
  - **`navigator.storage.estimate()` NE mjeri localStorage kvotu** — prijavljuje
    origin kvotu (red veličine GB, to je ono što pokazuje pregled offline
    karata), dok localStorage nezavisno staje na ~5 MB. Pregled bi tvrdio "2 GB
    slobodno" dok je localStorage do vrha pun. Zato `_lsZauzetoKB()` mjeri
    direktno (zbir ključ+vrijednost × 2 za UTF-16) i kartica "Terenski rad"
    prikazuje zauzeće sa upozorenjem preko 80 %.
  - Testovi: `tests/js/offline-kriticni-upis.test.js` (12) nad STVARNIM kodom.
    Uz asercije ponašanja, jedan test grepa CIJELI `index.html` da nijedan upis
    `_TRAG_REG_KEY`/`_MSR_REG_KEY` više ne guta grešku — invarijanta, ne
    konkretna vrijednost (isti princip kao test "svjetlije = svježije" iz
    v3.113.3, koji je poslije bez izmjene potvrdio SASVIM drugu paletu).
  - **Provjereno da padaju na starom kodu** — i to ciljano: goli `catch` je
    potvrđen u obje funkcije prije izmjene, pa asercije nisu prošle slučajno.

- **Zaostao canvas u `pozariPane` je gutao SVE klikove na karti (v1.4.8)**:
  terenska prijava "prikazane oznake nisu klikabilne... izmjere površine i
  ostalo nije klikabilno". Ovo je dokumentovana zamka v3.101.0 u NAJGOREM
  obliku — blokada traje i danima nakon što su požari zadnji put prikazani.
  - **Uzrok DOKAZAN Playwright reprodukcijom nad STVARNIM Leafletom iz
    `static/libs`, ne nagađan** (ista metoda kao v3.101.0/v3.111.3):
    1. samo izmjerena površina → klik radi
    2. + jedna tačka u `pozariPane` → klik MRTAV
    3. tačka uklonjena sa karte → **I DALJE MRTAV**, 1 canvas zaostao
    4. renderer uklonjen sa mape → klik ponovo radi, 0 canvasa
  - **Leaflet NIKAD sam ne ukloni canvas renderer** kad nestane zadnji sloj
    koji ga koristi: `map.getRenderer()` ga DODA u mapu (`if (!this.hasLayer
    (renderer)) this.addLayer(renderer)`), ali ga ništa ne vraća nazad. Taj
    canvas je JEDAN element preko CIJELE karte na z-index **645** — iznad
    mjerenja (`tragMsrLines` 410), vlaka (`vlakeLines` 400) i oznaka
    (`vlakeLabels` 401) — pa i potpuno PRAZAN canvas hvata svaki dodir.
  - **`_povArhSimRender` je pravio NOV `L.canvas` pri SVAKOM crtanju** — a
    Leaflet stari nikad ne ukloni, pa se u panelu gomilao sloj po sloj i svaki
    od njih je gutao klikove. Sad koristi dijeljeni `_povArhSimRenderer`
    (isti obrazac kao `_poziCanvasRenderer`/`_povArhTackeRenderer`).
  - **`_poziCanvasOslobodi()` oslobađa SAMO kad je `_poziPaneZauzet()` false** —
    tj. kad nijedan sloj koji crta u taj pane (`_poziLayer`, `_povArhLayer`,
    `_povArhSimLayer`, `_sjeLayer`, `_povGodLayer`, `_poziIncLayer`) više nije
    na karti. Bezuslovno uklanjanje bi obrisalo tačke sloja koji se JOŠ
    prikazuje — zato je taj uslov test, ne detalj. Ukopčano u `_poziToggle
    (false)`, `_povArhSimZatvori()` i rani izlaz `_povArhRender`-a kad nijedna
    godina nije uključena.
  - **Debug kartica "Klikovi na karti"** (`_klikDebugRender`): broj canvasa u
    panelu + je li sloj požara stvarno prikazan. Kad canvas postoji a sloj NIJE
    prikazan, to je blokada — kartica to kaže crvenim i nudi dugme "Oslobodi
    klikove" (`_klikOslobodiSada`) da se stanje popravi odmah na terenu, bez
    restarta app-a. Kad je sloj prikazan, canvas je legitiman i nema lažne
    uzbune.
  - **Preostalo ograničenje, svjesno**: dok su tačke požara STVARNO prikazane,
    njihov canvas je i dalje iznad i klik na mjerenje ispod njega ne prolazi.
    To je cijena interaktivnih tačaka iz v1.4.3; rješenje bi bio proximity
    fallback u `map.on('click')` (obrazac koji vlake i KML već imaju,
    v3.101.0) — nije rađeno sad jer je dominantan, stalno prisutan slučaj bio
    zaostao PRAZAN canvas, a fallback nosi rizik za popupe pokrivene testovima.
  - Testovi: `tests/js/pozari-canvas-klik.test.js` (18) nad STVARNIM kodom —
    uklj. da se canvas NE dira dok je sloj prikazan, da `_povArhSimRender`
    više ne pravi nov canvas po crtanju, i da debug kartica razlikuje blokadu
    od legitimnog canvasa. Provjereno da padaju na starom kodu.

- **Ista blokada klikova postojala je i na DRUGOM panelu — v1.4.8 ju je
  promašila (v1.4.9)**: nastavak istrage ("istraži dalje eventualne bugove").
  `pozariPovrsPane` (z-index **640**) nosi INTERAKTIVNE poligone projekcije
  (`_poziOpozLayer`, trake starosti), ali oni nemaju `renderer:` opciju — pa im
  Leaflet SAM napravi renderer po pane-u (`map._paneRenderers`), kešira ga
  zauvijek i nikad ne pusti. `_poziCanvasOslobodi` je oslobađala samo TRI
  renderera koje app pravi eksplicitno, pa ovaj nije ni bio dotaknut.
  - **Dokazano istom Playwright reprodukcijom**: poligon dodan u
    `pozariPovrsPane` → klik na mjerenje mrtav; poligon UKLONJEN → i dalje
    mrtav, canvas ostao, `map._paneRenderers['pozariPovrsPane']` i dalje
    postoji. Poslije oslobađanja: klik radi, 0 canvasa.
  - Praktično: korisnik koji je ijednom uključio "Prikaži projekciju na karti"
    bi i poslije v1.4.8 imao mrtve klikove — ista prijava, drugi izvor.
  - **`delete map._paneRenderers[ime]` je OBAVEZAN**, ne kozmetika — bez njega
    `_getPaneRenderer` vrati već uklonjen renderer i sljedeći poligon crta u
    odvojen, otkačen canvas.
  - **v1.4.8 je usput imala i defekt u vlastitoj zaštiti**: `_poziPaneZauzet()`
    nije nabrajao `_poziOpozLayer` ni `_povHistLayer`. `_poziOpozLayer` je
    JEDINI sloj koji stvarno zavisi od pane-level renderera — bez njega u toj
    listi bi ga oslobađanje obrisalo ispod nogu dok je prikazan. Pokriveno
    testom.
  - Testovi: `tests/js/pozari-canvas-klik.test.js` (24, +6). Sandbox oponaša
    `map._paneRenderers` vjerno, da se testira stvarna grana.

- **Crash-zaštita snimanja doznake je mogla TIHO nestati (v1.4.9)**: nastavak
  audita tihih upisa iz v1.4.7. `_dozSaveLivePts` ima komentar iznad ključa —
  *"Spasi live trag lokalno — ako Android ubije WebView u backgroundu, ne
  gubimo liniju"* — a neuspjeh je gutala golim `catch {}`. Kad kvota pukne
  (izmjereno: realno za ~6 terenskih dana, v1.4.7), zaštita tiho prestane
  postojati, i pri sljedećem ubistvu WebView-a (OEM battery manager, redovno)
  nestane cijeli snimljeni pojas — a korisnik nikad nije saznao da zaštite
  nema. To je gore od v1.4.7 slučaja: tu je tiho padao SAM SNIMAK, ovdje pada
  MREŽA KOJA SNIMAK ČUVA.
  - **Javlja se JEDNOM po snimanju, ne po GPS tački** (`_dozLiveUpisPao`) —
    funkcija se zove na svaki fiks, pa bi toast po tački bio neupotrebljiv
    usred rada. Zastavica se resetuje na prvi uspješan upis, da se sljedeći
    kvar opet smije javiti. Pokriveno testom sa 20 uzastopnih tačaka.
  - Testovi: `tests/js/offline-kriticni-upis.test.js` (17, +5).

- **Provjereno a NIJE bug** (da se ne troši vrijeme na ponovnu istragu):
  Nijedno duplo ime funkcije (zamka v3.102.1 čista). Tačan broj deklaracija
  raste sa svakom izmjenom pa se ovdje ne upisuje — mjeri se skenom iz
  "Mrtav kod, runda 2" (v1.6.2); u v1.6.2 ih je bilo 1515.
  Nema localStorage ključa koji se čita a nigdje ne piše osim četiri
  namjerna (pišu se preko konstanti, a dva su samo-za-migraciju iz v3.125.0).
  `_loadOdsjeciSQLite` IMA `fetch` bez roka iznad offline IDB fallbacka
  (klasičan OS-S4 obrazac), ali je **dead code** — komentar uz
  `autoLoadAllKmlBuckets` kaže da su ti bucketi obrisani sa Storage-a i da se
  funkcija namjerno više ne poziva. Kandidat za brisanje, ne za popravku.
  Preostalih ~60 tihih `localStorage.setItem` nose UI postavke (sort, filter,
  providnost) gdje je gubitak bezopasan i tišina ispravna.

## Gornja traka — #tab-bar

- **`#offline-badge` — tekstualna pilula → sitna crvena tačkica (v1.1.4)**: na
  eksplicitan zahtjev ("ukloni oznaku offline... neka bude samo crvena tačkica
  u gornjem desnom uglu"). Ranije je `_setOfflineMode` prikazivala/skrivala
  crvenu pilulu sa tekstom "📴 OFFLINE" (`#offline-badge`, desni kraj `#tab-bar`-a,
  `margin-left:auto` je gura na sam kraj trake — vizuelno gornji desni ugao
  app-a). **Element, ID i `_setOfflineMode`/`_isOfflineMode` logika koja
  odlučuje KAD se prikazuje su NETAKNUTI** — mijenjan je isključivo IZGLED:
  tekstualni sadržaj uklonjen, `background`/`padding`/`border-radius` sveden na
  sitan krug (9×9px) sa blagim `box-shadow` prstenom radi vidljivosti na
  svjetlim/tamnim podlogama, uz `title="Nema signala — radi lokalno"` (hover/
  long-press objašnjenje bez teksta na samoj traci koja je već puna — vidi
  komentar iz v3.83.0 "traka je već puna sa 7 tabova").
  - **Nijedan drugi kod ne zavisi od teksta bedža** — provjereno grep-om, nema
    testova ni druge logike koja čita `textContent`/`innerHTML` tog elementa
    (za razliku od NEPOVEZANOG `.oz-offline-badge` — "✓ offline"/"↻ djel."
    bedž u drugom panelu, drugo ime klase, nije dirán).
  - Mobilni media-query red `#offline-badge { margin-left:4px !important; }`
    (bio tu da tekstualna pilula ne razvuče usku traku preko `margin-left:auto`)
    je ostavljen nepromijenjen — bezopasan i za sitnu tačku, i dalje daje
    razmak od susjednog bedža.
  - Izmjena samo dokumentacije/CSS-a — nema sintaksne/logičke promjene u JS-u,
    pa nije trebalo dodatnih testova (postojeći `auth-offline-first.test.js`
    testira KADA se offline stanje postavlja, ne kako izgleda; taj dio je
    netaknut i i dalje prolazi).

## Donja traka — #action-bar (Karta) i #rec-bar (svi paneli)

- **`#action-bar` postoji SAMO na Karti** (`_updFabVisibility`:
  `ab.style.display = (onKarta && !hideBars) ? 'flex' : 'none'`). To je namjerno
  — sadrži alate nad kartom (Snimi vlaku, Tragovi, Izmjeri, Lokacija) i mijenja
  se u modove snimanja (krak L/D, Pauza, Završi, Vrati se; `trag-mode`).
- **`#rec-bar` — traka snimanja na SVIM panelima (v3.116.0)**: prije nje je čim
  bi korisnik otišao sa Karte na Vlake/Projekat/Doznaku snimanje NESTAJALO iz
  vidokruga — ni indikacije da nešto snima, ni načina da se pauzira/završi bez
  vraćanja na Kartu. Traka nosi tri stvari koje su tada jedine bitne: šta se
  snima, koliko je snimljeno, i Pauza/Završi.
  - **Pravilo vidljivosti** (`_recBarSync`): prikaži kad išta snima, OSIM kad
    smo na Karti i `#action-bar` već pokriva taj tip. **Pojas doznake je
    izuzetak** — `#action-bar` ga ne pokriva ni na Karti (u `!inRec` grani nema
    doznaka kontrola), pa je traka tamo jedini način da se vidi i zaustavi.
  - **Prioritet vlaka → trag → doznaka, a ostali se BROJE** u natpisu
    (`(+2)`). Bez toga bi korisnik završio ono što traka pokazuje i mislio da
    je gotov, dok drugo snimanje i dalje troši bateriju.
  - **Završi PRVO prebaci na svoj ekran pa tek onda završi** (`switchTab` +
    `setTimeout`) — dijalozi završetka (ime vlake, spašavanje traga, sync
    pojasa) pripadaju svom ekranu i ne smiju iskočiti na tuđem panelu.
  - **`_recBarSync()` se zove PRIJE ranih `return`-a u `_updFabVisibility`** —
    ta funkcija izlazi ranije baš u modovima snimanja, pa bi traka inače
    ostala neosvježena tačno kad je najpotrebnija.
  - **Preklapanje sadržaja**: traka je `position:fixed` (isti obrazac kao
    `#action-bar`), pa bi prekrila zadnji red panela koji se skroluje. Rješeno
    JEDNIM pravilom `body.recbar-on #main { padding-bottom: 54px; }` umjesto
    nabrajanja svakog panela — djeca `#main`-a su `height:100%` pa se skupe
    zajedno sa content boxom roditelja. Klasa se stavlja SAMO kad je traka
    stvarno vidljiva, pa se na Karti `#main` ne mijenja i Leaflet ne treba
    dodatni `invalidateSize()` (tab switch ga ionako već zove).
  - **Novi element u donjem dijelu ekrana mora ući i u `@media print`**
    pravilo koje skriva `#action-bar` — inače iskoči na štampi.
  - U sprite-u **nema `#ic-play`**; za "Nastavi" se koristi znak `▶`, isto kao
    `ab-pauza-ico` u `#action-bar`.
  - Testovi: `tests/js/rec-bar.test.js` (15) — težište na tome da se ostala
    snimanja broje i da se Pauza/Završi rutiraju na ISPRAVAN tip.
- **"Snimi trag" prečica u popupu "Moja lokacija" (v3.126.0)**: na zahtjev
  — dugme dodano u `#ab-loc-popup` (otvara se preko `#ab-loc`/📡 dugmeta u
  `#action-bar`), odmah ispod 🧭 Kompas/pravac reda. Korisnik koji je već
  otvorio taj popup (radi GPS-a/kompasa/radijusa) je ranije morao zatvoriti
  ga i tražiti Tragovi tab da počne snimati trag.
  - **`_locPopupSnimiTrag()` NE duplira logiku snimanja** — zatvori popup pa
    pozove POSTOJEĆI `fabSnimTrag()` (već TOGGLE: start kad ne snima, spremi/
    završi kad snima, isti obrazac kao `_locPopupCentriraj()`/`fabLokacija()`
    par iznad). Nula novog koda za sam GPS/trag put.
  - **Tekst i boja dugmeta prate STVARNO stanje** (`_updGpsSwitch()`, zove se
    svaki put kad se popup otvori) — trag je mogao biti započet NEGDJE DRUGO
    (npr. Tragovi tab), pa bi statičko "Snimi trag" ovdje bilo laž koja vodi
    na tiho gašenje tuđeg snimanja umjesto pokretanja novog. "Snimi trag"
    (narandžasto) / "Završi trag" (crveno) — ista dva stanja kao `ab-trag-
    kraj` dugme u `#action-bar` tokom aktivnog snimanja.
  - Testovi: `tests/js/loc-popup-trag.test.js` (5), nad STVARNIM kodom —
    `_locPopupSnimiTrag` zatvara popup i zove `fabSnimTrag()` TAČNO jednom;
    `_updGpsSwitch` postavlja tekst/boju prema `_tragOn` u oba smjera; poziv
    bez elemenata u DOM-u (popup nikad otvoren) ne baca.

## Login ekran

- **Redizajn (v1.5.3)** — na zahtjev "redizajniraj login screen". Nije bila samo
  estetika: ekran je iznosio TRI TVRDNJE koje nisu bile potkrijepljene ničim, a
  po njima korisnik na terenu odlučuje je li problem u vezi ili u nalogu.
  - **Verzija je bila HARDKODOVANA `v2.4`** u markupu, gore desno — broj koji ne
    postoji nigdje drugdje u projektu, dok je isti ekran DOLJE ispisivao stvarni
    `APP_VER`. Dvije različite verzije na istom ekranu. Sad se puni iz `APP_VER`,
    i to na TAČNO JEDNOM mjestu (statusni red gore); zaseban `#auth-app-ver` red u
    podnožju je uklonjen — dvije iste brojke jedna ispod druge su šum, a
    oslobođen red je vrijedan na niskom ekranu sa otvorenom tastaturom.
  - **"SISTEM AKTIVAN" sa zelenom pulsirajućom tačkom BEZ IJEDNE PROVJERE** —
    fiksan tekst u markupu. Na mrtvoj vezi (dokumentovano: `navigator.onLine`
    LAŽE `true`, OS-S4) ekran je i dalje tvrdio da je sistem aktivan, pa bi
    korisnik neuspjelu prijavu pripisao nalogu/PIN-u umjesto vezi. Sad to radi
    `_authStatusSync()` nad `_netKvalitet()` (IZMJERENO stanje, v1.4.6 — isti
    izvor koji puni tačkicu u gornjoj traci app-a): crveno "NEMA VEZE — OFFLINE",
    žuto "SLABA VEZA", zeleno "VEZA U REDU". `navigator.onLine` je samo gruba
    rezerva dok nema nijednog izmjerenog uzorka, i tad se čita kao "ima signala",
    ne kao "sve radi".
  - **Zove se i iz `_showAuthScreen()` i jednom odmah pri parsiranju** — korisnik
    bez keširanog profila vidi login od prvog trenutka, a tada ga ne otvara
    nijedan `_showAuthScreen()` poziv. Uz `online`/`offline` listenere, pa se
    oznaka mijenja i dok korisnik stoji na ekranu.
  - **Emoji ikonice u poljima (👤/📋/🔐) → SVG sprite** (`#ic-korisnik`,
    `#ic-dokument`, `#ic-kljuc`) — dokumentovana OEM WebView zamka (v3.83.0/
    v3.84.0) koju je login ekran jedini u app-u još nosio. Usput su bile plave/
    narandžaste, jedine dvije boje van zeleno-zlatne palete na ekranu.
  - **Kvačica u "Ostani prijavljen" se CRTA CSS-om** (`.auth-cbx::after`,
    rotiran ugao), ne ispisuje kao znak "✓" — isti razlog kao ikonice. Prije je
    kvadratić bio PRAZAN zelen kvadrat: **uhvaćeno na screenshotu, ne testom** —
    stanje "uključeno" se čitalo samo kao obojena kutija. Cijeli red je dodirna
    meta (`onclick` na redu, NE i na kvadratiću — inače bi klik na kvadratić
    okinuo dvaput i tiho se vratio nazad).
  - **Dodirne mete podignute na Android minimum**: polja 37→48 px (`font-size`
    15 px — ispod 16 px WebView zumira formu), primarno dugme 40→50 px,
    sekundarno 46 px, kvadratić 22 px. Mjereno Playwright-om, nije procijenjeno.
  - **`@media (max-height:700px)` i `(max-height:560px)`** — sa otvorenom
    tastaturom ekran ostane na ~40 % visine; logo/razmaci se skupljaju. Ekran je
    `overflow-y:auto`, pa i na 420 px ništa nije nedostupno (provjereno:
    `scrollHeight > clientHeight` na svakoj visini ispod 915 px).
  - **`.auth-org-name` uklonjen** — ispisivao je "ŠPD UNSKO-SANSKE ŠUME D.O.O."
    tačno ispod logotipa koji taj isti tekst već sadrži kao dio slike.
  - Testovi: `tests/js/auth-login-redizajn.test.js` (18) nad STVARNIM kodom —
    ponašanje (`_authStatusSync` za sva tri stanja + prelaz koji mora očistiti
    staru klasu + `_netKvalitet` koji BACA ne smije oboriti login, `_authToggle
    Zapamti` drži vizuelno i stvarno stanje usklađenim) i INVARIJANTE nad
    markupom (nijedna ručno upisana verzija, verzija na tačno jednom mjestu,
    nijedan emoji u ikonicama polja, svaka dodirna meta ≥ 44 px, kvačica se
    crta a ne ispisuje). **Provjereno da svih 18 pada na kodu prije izmjene.**
  - **Zamka pri pisanju tih testova**: asercija "nema "SISTEM AKTIVAN" u
    markupu" je pala na KOMENTARU koji objašnjava da je taj tekst uklonjen —
    slice markupa mora prvo izbaciti HTML komentare, inače dokumentacija
    izmjene obara test te iste izmjene.

## Kamera direktno iz app-e (Uslikaj lokaciju) + N.V./crosshair popravke (v1.5.9)

- **"Uslikaj lokaciju" je otvarala Galeriju umjesto Kamere na APK-u**: JS strana
  (`startLocPhoto`) je oduvijek ispravno nudila `<input type="file"
  capture="environment">` za granu "Kamera" — ali Android WebView-ov
  `onShowFileChooser` je u `MainActivity.java` samo zvao
  `fileChooserParams.createIntent()`, a taj standardni WebView helper gradi
  OBIČAN `ACTION_GET_CONTENT` chooser koji na mnogim OEM WebView verzijama
  IGNORIŠE `capture` atribut — dobro poznato, dugo dokumentovano ograničenje
  WebView-a (podrška za `capture` kroz `createIntent()` je nepouzdana), ne bug
  u JS-u. Popravljeno u `onShowFileChooser`: kad `fileChooserParams
  .isCaptureEnabled()` javi da je `capture` traženo, sami gradimo
  `ACTION_IMAGE_CAPTURE` intent na FileProvider fajl (`getCacheDir()/camera/`,
  već pokriven postojećim `cache-path name="cache" path="."` u
  `filepaths.xml`) i pokrećemo ga DIREKTNO umjesto chooser-a — ako na uređaju
  nema kamera app-a (`resolveActivity` vrati null), tiho pada nazad na stari
  `createIntent()` chooser. `onActivityResult` sad zna da `ACTION_IMAGE_CAPTURE`
  ne vraća URI kroz `Intent data` (fajl je već napisan na `EXTRA_OUTPUT`), pa
  novo polje `cameraPhotoUri` nosi taj URI kroz taj poziv. Galerija grana
  (`loc-photo-gal`, bez `capture`) je NETAKNUTA — i dalje ide kroz obični
  chooser. **Traži pun rebuild u Android Studiju** (mijenjan `.java`).
- **Crosshair (`#map-center-dot`) je bio TRAJNO nevidljiv, a N.V. se nije
  ažurirala dok se karta pomjera uz uključenu lokaciju** — terenska prijava
  "nadmorska visina ne radi kako pomičem centar, i tačke nema, a treba da bude
  dok je uključena lokacija". Dva NEZAVISNA uzroka, oba u istoj funkcionalnoj
  cjelini (crosshair na centru karte + N.V. badge):
  1. **`msrStop()`/`mdpFinish()`/`_dozDrawCleanup()` su tvrdo gasile dijeljeni
     crosshair** (`dot.style.display = 'none'`) bez obzira je li karta i dalje
     u punom prikazu. `switchTab('karta')` (`_startupRestore` je zove pri
     SVAKOM pokretanju) prvo zove `_setMapUIVisible(false, true)` (postavi
     dot na `'flex'`) pa ODMAH ZATIM `msrStop(true)` (čisti eventualno
     zaglavljen alat Izmjeri) — a `msrStop` je tu istu vrijednost odmah
     prepisivala nazad na `'none'`, u ISTOM pozivu funkcije. Rezultat: dot
     nikad nije bio vidljiv na svježe pokrenutoj app-i, čak ni na Karta tabu,
     bez obzira je li GPS uključen ili ne — dokazano Playwright reprodukcijom
     (offline-first ulazak preko keširanog profila + mock geolokacije):
     `#map-center-dot` je ostajao `'none'` i poslije eksplicitnog
     `switchTab('karta')` poziva. Isti obrazac (tvrdo `'none'` poslije
     privremenog preuzimanja crosshair-a za svoj alat) je bio i u
     `mdpFinish()` (ručno crtanje vlake) i `_dozDrawCleanup()` (crtanje
     pojasa/granice doznake) — sve troje popravljeno novom
     `_mcdRestoreVisibility()` (vraća `'flex'`/`'none'` prema `_mapFullScreen`,
     ne na tvrdo) umjesto direktnog pisanja `'none'`.
  2. **N.V. je bila zaglavljena na GPS visini i van konteksta gdje GPS prati
     kartu**: `onP()` (svaki GPS fiks) postavlja `_gpsAlt=true` i prikazuje
     TVOJU živu visinu (📡 ikonica) SVAKI PUT kad fiks nosi visinu — a mapa se
     NE pomjera automatski dok se ništa ne snima (`map.panTo` u `onP()` radi
     SAMO tokom `recOn`/`_tragOn`). Van snimanja korisnik koji ručno panuje na
     drugi odjel dobija fiks za fiksom (GPS watch radi cijelo vrijeme dok je
     "lokacija" uključena), pa `_gpsAlt` nikad sam ne padne na `false`, a
     `moveend`-ov uslov `(!_gpsAlt || _recFreeView)` (drugi dio vezan
     isključivo za AKTIVNO snimanje) ostaje trajno neispunjen — N.V. badge
     ostaje zaglavljen na GPS visini bez obzira koliko se karta pomjeri.
     Nov `_userPannedAway` prati da li je korisnik SVJESNO odmakao kartu
     (`map.on('dragstart', ...)`, postavlja se bez obzira na snimanje) — dok
     je `true`, `moveend`/`mousemove` osvježavaju N.V. za centar karte bez
     obzira na `_gpsAlt`; `onP()` prestaje prepisivati N.V. GPS-visinom dok
     je `_userPannedAway` (mapa je namjerno odmaknuta od tvoje pozicije).
     Vraća se na `false` (opet prati živu GPS visinu) na `fabLokacija()`
     (dugme "Centriraj"/"Moja lokacija") i na `stopGPS()`.
  - Provjereno Playwright reprodukcijom (offline-first ulazak preko keširanog
    profila, mock geolokacije, `page.route` blokiran mrežni saobraćaj van
    same-origin static fajlova): dot je `'flex'` odmah pri pokretanju na Karta
    tabu, ostaje `'flex'` poslije `msrStart()`→`msrStop(true)` ciklusa (prije
    popravke padao na `'none'`); ručni `dragstart`+`moveend` poziva
    `debouncedUpdElev` bez obzira na `_gpsAlt`; `fabLokacija()` vraća
    `_userPannedAway` na `false`.
  - Test `tests/js/msr-povrsina.test.js` — "msrStop uklanja drawing-active i
    sakriva crosshair" je EKSPLICITNO tražio staro (pogrešno) ponašanje
    (`dot.style.display = 'none'`) — prepisan da traži `_mcdRestoreVisibility()`
    poziv i da GRC (asercija) eksplicitno provjerava da tvrdo `'none'` NIJE
    prisutno; dodan i test za samu `_mcdRestoreVisibility`.

## Java strana (android/) — sandbox je NE kompajlira

- **Dva CI pada zaredom na `.java` koji je "strukturno provjeren"** (v1.5.2 →
  v1.5.3). Sandbox nema Android SDK, pa je Java do sada provjeravana ručno
  (brojanje zagrada, čitanje) — to hvata sintaksu, ali NE hvata pravila tipova.
  Oba pada su bila baš to:
  1. `BuildConfig.VERSION_NAME` — od AGP 8.0 se `BuildConfig` NE generiše
     podrazumijevano (traži `buildFeatures { buildConfig true }`), projekat je na
     8.2.2. Riješeno čitanjem iz `PackageManager`-a (usput tačniji izvor —
     verzija APK-a koji je STVARNO instaliran).
  2. `unreported exception JSONException` — u Androidovom `org.json` su
     `new JSONObject(String)`, `new JSONArray(String)`, `getJSONObject`,
     `getString`, `put(String,Object)` PROVJERENI (checked) izuzeci. Pozivalac
     jeste imao `catch (Exception e)`, ali javac provjerava PO METODI: pomoćna
     `dohvatiJson` je deklarisala samo `throws IOException`, pa je JSONException
     "pobjegao" kroz njenu granicu.
- **Pravilo**: svaki novi `org.json` poziv u `.java` mora biti ILI unutar
  `try/catch` U ISTOJ METODI, ILI ta metoda mora deklarisati
  `throws org.json.JSONException`. `opt*` varijante (`optString`, `optJSONArray`)
  NE bacaju — koristiti njih gdje god vrijednost smije nedostajati.
- **Praktična posljedica**: CI je JEDINI kompajler za ovaj kod. Java izmjena se
  ne smije proglasiti gotovom dok `codex-webview.yml` ne prođe zeleno — a kad
  padne, log imenuje tačan red (`mcp__github__get_job_logs` sa
  `failed_only:true`), pa se ne nagađa.

## Audit terenskog rizika — Dio 1: gubitak podataka i zaglavljivanje (v1.6.0)

Sistematski prolaz kroz četiri klase kvara koje su u historiji ovog projekta
ujele po dvaput ili više. Nijedna nije došla kao terenska prijava — tražene su
namjerno, prije nego što se jave.

- **Rok mrežnog poziva je TIHO nestajao na starijem WebView-u** — najskuplji
  nalaz, jer je poništavao zaštitu koja je izgledala kao da postoji. `_fetchT`
  (uveden u v3.102.1 baš protiv OS-S4 "poziv VISI umjesto da padne") rok je
  pravio preko `AbortSignal.timeout()`, a ta metoda postoji tek od Chrome/
  WebView **103 (2022)**. `minSdk` je 24 (Android 7) i WebView na terenskom
  uređaju zna biti godinama star bez Play Store update-a — tamo je provjera
  `typeof AbortSignal.timeout === 'function'` bila `false` i helper je padao na
  `undefined` signal, dakle na `fetch` **bez ikakvog roka**. Bug je bio sakriven
  u fallback grani: u sandboxu i na svakom modernom browseru rok radi, pa se ne
  bi vidio nikad osim na stvarnom starom uređaju.
  - Dokazano izvlačenjem STARE funkcije iz git HEAD-a i puštanjem u sandboxu
    bez `AbortSignal.timeout`: 300 ms poslije isteka roka od 30 ms poziv **još
    nije pao**, a `signal` uopšte nije bio proslijeđen `fetch`-u.
  - `reliableFetch` (Supabase transport) je OD POČETKA radio ispravno —
    `AbortController` + `setTimeout` + `Promise.race`, radi svuda. `_fetchT` je
    sad prebačen na isti obrazac, a tri mjesta koja su imala vlastitu kopiju
    degradirajuće grane (`fetchElev`, `_getTerrariumTile`, batch visine) idu
    kroz njega.
  - **Tajmer se NAMJERNO ne čisti** kad odgovor stigne: `AbortSignal.timeout` se
    gasi u roku bez obzira na fazu, pa štiti i ČITANJE TIJELA odgovora (spor
    curak bajtova poslije zaglavlja je isti kvar — vidi zašto `reliableFetch`
    tijelo izričito štiti). Prekid već završenog zahtjeva je no-op.
  - **Tri poziva nisu imala rok uopšte**, svi popravljeni: bulk preuzimanje
    offline karte (sekvencijalna petlja — jedna pločica koja visi zaustavi
    CIJELO preuzimanje, korisnik gleda zamrznut progress bar), fallback provjera
    verzije (zaglavi na toastu "Provjeravam verziju…", a `catch` se nikad ne
    izvrši jer poziv koji visi ne baca) i `_checkLatestVersion`.
  - **`fetch(_refImg.src)` je NAMJERNO ostao bez roka** — to je `blob:` URL iz
    `URL.createObjectURL`, lokalni fajl bez mreže.
  - Provjereno da mrežnu površinu više ništa ne zaobilazi: `XMLHttpRequest` nema
    nigdje (0), `fetchTile` u `makeCachedTileLayer` već koristi `AbortController`.
  - Test: `tests/js/fetch-rok.test.js` (8) — ponašanje u sandboxu BEZ
    `AbortSignal.timeout` (veza koja visi stvarno pada, signal se prosljeđuje,
    prekid pozivaoca se poštuje uz njegov razlog) + invarijanta da se
    `AbortSignal.timeout` više ne pojavljuje u kodu.

- **Crash-zaštita snimanja VLAKE i TRAGA je mogla tiho nestati** — ista klasa
  koju je doznaka dobila popravljenu u v1.4.9, samo za dva NAJKORIŠTENIJA
  snimanja. `_crashSaveVlaka`/`_crashSaveTrag` su neuspjeh upisa gutali u
  `console.warn`. Kad localStorage kvota pukne (izmjereno u v1.4.7: realno već
  za ~6 terenskih dana), jedina mreža koja hvata snimanje pri ubijenom procesu
  prestane postojati — a korisnik to sazna TEK kad izgubi cijelo snimanje.
  Sada idu kroz `_localSetKriticno`, uz zastavicu da se javi JEDNOM po snimanju
  (tajmer kuca na 30 s, toast po otkucaju bi bio neupotrebljiv).
- **`_saveTacke` nije imao NIKAKAV try/catch** — gola `setItem` pri punoj kvoti
  BACA, pa bi greška izletjela usred pozivaoca i prekinula ga na pola, a tačke
  obilježene na terenu ostale nesačuvane.
- **`_dozQrSave` je gutao grešku golim `catch(e) {}`** — QR dijeljenje je
  NAMJERNO potpuno offline i peer-to-peer, što znači da primljeni pojas ne
  postoji nigdje drugdje: jedini način da se vrati je da kolega ponovo pokaže
  QR kod, a on je do tada obično već otišao. Nenadoknadivo isto kao snimljen trag.
- **Trijaža ostalih ~350 tihih `catch` blokova**: kriterij je bio "može li
  korisnik izgubljeno ponovo napraviti". Sve što ostaje tiho (sort, filter,
  providnost, stilovi, keš tema, sačuvane rute vodiča, keš stabala) je ili
  ponovo dohvatljivo ili ponovo podesivo — tišina je tamo ispravna, ne previd.
- Testovi: `tests/js/offline-kriticni-upis.test.js` prošireno na 24 (+7).

- **Zaostao canvas renderer je i dalje gutao SVE dodire — živ slučaj, bez
  zaštite** (v1.4.8/v1.4.9 klasa). Mehanizam koji je to čistio
  (`_poziCanvasOslobodi`) uklonjen je u v1.5.7 zajedno sa Požarima, pa je od
  tada `map._paneRenderers` bio potpuno nečuvan (grep: 0 pogodaka).
  - **Uzrok: JEDNA linija.** Kalibracija referentne karte je plavu tačku crtala
    kao `L.circleMarker(..., pane:'refKarte')`. Karta radi sa
    `preferCanvas:true`, pa Leaflet za taj pane sam napravi canvas renderer,
    kešira ga i NIKAD ne vrati. Pane `refKarte` je na **z-indexu 620** — iznad
    mjerenja (410), vlaka (400) i oznaka (401) — a taj canvas je JEDAN element
    preko CIJELE karte.
  - **Dokazano Playwright reprodukcijom nad STVARNIM Leafletom iz `static/libs`**,
    sa istim rasporedom pane-ova kao produkcija: (1) samo izmjerena površina →
    klik prolazi (1 hvatanje); (2) dodana JEDNA kalibraciona tačka → **0
    hvatanja**; (3) markeri obrisani i sloj uklonjen sa karte → **I DALJE 0**,
    canvas ostaje, `map._paneRenderers['refKarte']` i dalje postoji; (4)
    renderer oslobođen → klik ponovo radi. Dakle: jedna kalibraciona tačka je
    ubijala sve klikove na karti do kraja sesije.
  - Popravka ima dva sloja: plava tačka je sad `divIcon` marker (DOM, bez
    canvasa — zeleni marker u `_refCalibRedrawMarkers` je oduvijek bio takav,
    pa je cijeli kalibracioni tok sada dosljedan), a vraćena je i OPŠTA
    `_oslobodiPaneRenderer(ime)` koju `_refCalibStop` zove kao pojas sigurnosti
    za uređaje koji su kalibrirali PRIJE ovog update-a. `delete
    map._paneRenderers[ime]` je obavezan dio — bez njega `_getPaneRenderer`
    vrati već uklonjen renderer i sljedeći sloj crta u otkačen canvas.
  - Ista reprodukcija poslije popravke: canvas se u `refKarte` **uopšte ne
    stvara**, klik prolazi u sva četiri koraka.
  - Test: `tests/js/pane-renderer-klik.test.js` (8), uklj. invarijantu da
    nijedan `circleMarker`/`polyline`/`polygon` više ne ide u pane 620.

- **`dozConfirmSave` je imao `try` sa `finally` ali BEZ `catch`** — unutrašnji
  `try/catch` uredno hvata mrežni neuspjeh i sprema u red čekanja, ali sve što
  pukne PRIJE njega (npr. `sbUser.id` kad sesija u međuvremenu nestane, ili
  nedostajuće polje u DOM-u) izletjelo bi nečujno: modal ostane otvoren, dugme
  "Sačuvaj" izgleda mrtvo (sljedeći tap samo ponovi isti pad), a `#tab-bar` i
  `#action-bar` OSTAJU SAKRIVENI jer `dozCancelDraw()` nikad ne stigne — korisnik
  ostane bez navigacije i bez objašnjenja.
- **Provjereno a NIJE bug** (da se ne troši vrijeme na ponovnu istragu):
  `#tab-bar` nema z-index, pa ga svih 38 full-screen overlay-a prekriva — znači
  korisnik NE MOŽE otići na drugi tab dok je modal otvoren, pa se overlay ne
  može "zaboraviti" navigacijom (v1.5.1 klasa je zatvorena). `#map-center-dot`
  poslije v1.5.9 više nigdje nema tvrdo `display='none'`. `_refShowSnapTargets`
  i `_refCalibRedrawMarkers` koriste `divIcon`, ne canvas. `AffineImageOverlay`
  postavlja `pointerEvents:'none'`, a `L.imageOverlay` put `interactive:false`.

## Audit terenskog rizika — Dio 2: doznaka (pojas) i prozori pauze (v1.6.1)

Sekcija doznake je imala 116 `doz*` funkcija i **nijedan vlastiti test**, a
grana oporavka poslije ubijenog procesa (v1.5.8) nikad nije bila provjerena.
Nijedan od pet nalaza ispod nije došao kao terenska prijava — traženi su
namjerno, prije nego se jave.

- **Snimanje zaustavljeno DOK JE PAUZIRANO gasilo je native replay SLJEDEĆE
  sesije** — najskuplji nalaz, i pogađa SVA TRI tipa snimanja (vlaka, trag,
  doznaka), ne samo doznaku. `_pauziOtvoriProzor` upisuje `{start, end:null}`,
  a `_uPauziIntervalu` takav interval čita kao "traje i dalje" za SVAKO buduće
  vrijeme. `_pauziOcistiZatvorene` ga NAMJERNO ne briše (inače bi se tekuća
  pauza izgubila usred snimanja), a **nijedan stop ga nije zatvarao**:
  `stopRec`, `fabSnimTrag` i `dozStopGPS` resetuju samo zastavicu
  (`recPaused`/`_tragPaused`/`_dozGpsPaused`), ne i prozor. Posljedica: korisnik
  koji pauzira, vrati se do vozila i tamo zaustavi snimanje ostavlja vječno
  otvoren interval — u sljedećem snimanju `_drainNativeGpsBuffer` za svaku
  tačku iz native journala zaključi "unutar pauze", preskoči je, **a
  `_nativeReplayLast` svejedno napreduje** (po dizajnu: "preskočeno" nije isto
  što i "izgubljeno"), pa nema ni ponovnog pokušaja. To je tačno onaj trajni
  gubitak zbog kojeg su prozori pauze u v1.5.8 i uvedeni.
  - `_pauziZavrsi(win)` se zove na SVAKOM stopu (zatvara tekući interval, pa
    tačke iz te zadnje pauze i dalje budu ispravno prosuđene ako drain stigne
    odmah poslije), `_pauziResetuj(win)` na SVAKOM startu (tačke nove sesije po
    definiciji ne mogu pripadati pauzi prethodne). Oba su nužna: čišćenje
    poslije drain-a se na webapp-u (nema `AndroidGps`) ne desi nikad.
  - `_pauziResetuj` mijenja niz NA MJESTU (`win.length = 0`) — `_tragPauseWin`/
    `_recPauseWin`/`_dozPauseWin` su `const`, ne mogu se prevezati.
- **Uživo watch doznake nije hvatao izuzetak iz `_dozProcessGpsPoint`**: ta
  funkcija NAMJERNO baca kad lokalni upis ne uspije (`_dozBufferTrackPoint`
  vrati `false`) — to je signal koji native replay-u treba, jer bez njega bi
  `_drainNativeGpsBuffer` potvrdio journal za tačke koje nisu nigdje spremljene.
  Ali `watchPosition(async pos => { ... await _dozProcessGpsPoint(...) })` nije
  imao `try/catch`, pa je pri punoj kvoti SVAKI fiks postajao neuhvaćeno
  odbijanje obećanja (od v3.128.1 to usput budi i `_sigurnosnaMrezaPokusaj`),
  a `_dozUpdGpsStats`/`_dozCheckBandCross` se nikad nisu izvršili — statistika
  zamrzne bez objašnjenja. Oba callbacka (start i grana oporavka) sad hvataju i
  svejedno osvježe statistiku; korisnik je već upozoren iz `_dozBufferTrackPoint`.
- **`_nativeBufPotvrdi()` se NIJE zvao na putu PRIHVATANJA oporavka**
  (`_crashCheck`) — samo na putu odbijanja. Journal je zato preživljavao
  oporavak i čekao neki kasniji `_drainNativeGpsBuffer`, koji se na webapp-u
  ili poslije odmah zaustavljenog snimanja ne desi nikad (rasla bi localStorage
  kvota — izmjereno u v1.4.7 da je realno tijesna). Potvrda je sad na kraju,
  ali **uslovljena** `_svePersistirano`: sve tri grane oporavka gutaju greške u
  `showToast`, pa bi bezuslovna potvrda za palu granu značila trajan gubitak.
- **Oporavljen pojas je tiho ispadao iz izvoza GPX**: grana `snapD` je
  postavljala `_dozGpsFullPts = []`, a to je JEDINI izvor za `dozExportGPX` i
  za uslov pod kojim se dugme izvoza uopšte pojavi (`dozStopGPS` traži `>= 2`).
  Pojas bi bio uredno vraćen na kartu, a izvoz bi sadržavao samo tačke
  snimljene POSLIJE oporavka. Sad se `_dozGpsFullPts` obnavlja iz snimka;
  snimak nosi samo `[lat, lon]`, pa visina ide kao 0 (isto kao živi put kad
  `alt` nedostaje), a **vrijeme ostaje `null` — upisati "sad" bi bio lažan
  podatak**. `dozExportGPX` zato izostavlja `<time>` element kad vrijeme nije
  poznato, umjesto da piše neispravan prazan `<time></time>`.
- **`_dozLiveUpisPao` se nije resetovao po snimanju**: zastavica postoji da se
  kvar lokalnog upisa javi JEDNOM po snimanju, a ne po GPS tački (v1.4.9), i
  resetuje se na prvi uspješan upis. Ako se nikad ne oporavi, drugo snimanje
  prolazi bez IJEDNOG upozorenja da mu crash-zaštita uopšte ne radi. Sad se
  resetuje u `_dozStartGPSBegin` i u grani oporavka.
- **Provjereno a NIJE bug** (da se ne troši vrijeme na ponovnu istragu): red
  čekanja doznake (`_DOZ_TRACK_BUF_KEY` u `_processOfflineQueue`) je bezbjedan
  — dodjela `_qid`-eva i upis nazad nemaju `await` između sebe (nema
  ispreplitanja u jednonitnom JS-u), a poslije svakog uspješnog slanja se
  bafer ČITA NANOVO i filtrira, pa tačka pristigla tokom `await`-a preživi.
  `_nativeSessionSince` (postavlja se u `_bgRecStart`) već čini ZATVORENE
  prozore prethodne sesije bezopasnim — samo otvoren interval je bio problem.
  Replay u `_crashCheck` ne provjerava prozore pauze, i to je ispravno: hladan
  start poslije ubijenog procesa počinje sa praznim nizom.
- Testovi: `tests/js/doznaka-gps.test.js` (21) nad STVARNIM kodom — ponašanje
  prozora pauze (puštaju se stvarni helperi, bez ijednog mocka; jedan test
  namjerno dokazuje da bi BEZ zatvaranja ista tačka bila odbačena, da asercija
  ne prođe iz pogrešnog razloga) i invarijante nad izvučenim funkcijama.
  **Provjereno da 20 od 21 pada na kodu prije izmjene** (prolazi samo
  invarijanta "`_dozProcessGpsPoint` i dalje baca", koja nikad nije bila
  pokvarena).

## Audit terenskog rizika — Dio 3: vrući put, dijeljeni tajmer, mrtav kod (v1.6.2)

- **Dijeljeni crash tajmer se gasio kad stane BILO KOJE od dva snimanja** —
  jedini nalaz ovog dijela koji može koštati podatke. `_crashSaveTimer` je
  JEDAN interval koji na 30 s zove `_crashSaveVlaka()` **i** `_crashSaveTrag()`,
  a i `stopRec()` i stop-grana `fabSnimTrag()` su zvale `_crashStopTimer()`
  BEZUSLOVNO — resetuju samo svoju zastavicu, ne provjeravaju drugu. Scenario
  sa terena je sasvim običan: šumar pusti trag da snima cijeli obilazak, usput
  snimi vlaku, završi vlaku i nastavi hodati — **od tog trenutka trag nema
  crash-zaštitu**. Ako OEM battery manager tada ubije proces (dokumentovano
  kao redovno), `_CRASH_TRAG_KEY` nosi snimak od trenutka kad je vlaka stala,
  pa `_crashCheck` ponudi oporavak koji IZGLEDA uspješno a ćutke je izgubio
  sve pređeno otad.
  - `_crashStopIfIdle()` gasi tajmer tek kad ni vlaka ni trag ne snimaju, i
    zove se TEK POSLIJE što je pozivalac spustio svoju zastavicu — isti
    obrazac kao `_bgRecStopIfIdle()` koji stoji red iznad. Test čuva i taj
    redoslijed: poziv prije `recOn = false` bi uvijek vidio `recOn:true` i
    tajmer se ne bi ugasio nikad.
  - Doznaka ne koristi ovaj tajmer (ima svoj `_dozSaveLivePts` po fiksu), pa
    namjerno nije u uslovu.
- **`updOvl()` je svake 2 s radio posao za element koji NIŠTA ne prikazuje**:
  `#ovl-lines` je u markupu `display:none`, u bloku doslovno naslovljenom
  "Sakriveni elementi koje JS još koristi", a grep nad cijelim fajlom daje
  TAČNO dvije pojave tog id-a — sam element i ova funkcija. Funkcija ipak
  prolazi `calcL` kroz SVE tačke SVIH vlaka (bez memoizacije, za razliku od
  `rndList`-ovog `dMap` iz v3.118.0) i sastavlja HTML. **Izmjereno u
  Chromium-u**: 0.47 ms za projekat od 24 vlake × 450 tačaka, 3.79 ms za
  50 × 800 — na telefonu višestruko više, i to baš dok GPS snimanje ima
  prioritet. Dodan rani izlaz na sakriven element; funkcija se NE briše (18
  pozivalaca) pa nastavlja raditi ako se element ikad prikaže. Test čuva i
  brojku pojava id-a — ako ga nešto ubuduće prikaže, test pada i tjera da se
  rani izlaz preispita.
- **`rndList()` se u istom otkucaju crtao i kad tab Vlake nije otvoren**:
  `_scheduleOvlRnd` je GPS vrući put (svake 2 s cijelo snimanje), a tokom
  snimanja je korisnik gotovo uvijek na Karti — tamo je `#action-bar` sa
  kontrolama snimanja. Cijela lista se sastavljala i upisivala u DOM koji
  niko ne gleda. **Izmjereno**: 1.86 ms po ciklusu za 24 vlake, 8.05 ms za
  50 × 800 (od toga 5.93 ms sam DOM upis).
  - Uslov je SAMO u `_scheduleOvlRnd`, ne u samoj `rndList` — ostalih ~40
    pozivalaca (`selI`, brisanje, preimenovanje) mora proći bez obzira na tab.
  - `updOvl` u istom otkucaju NAMJERNO ostaje van uslova (meta mu je karta,
    ne panel) — test čuva i to, da ga buduća izmjena ne uvuče pod isti uslov.
  - `switchTab('vlake')` sad zove `rndList()`. Usput popravlja i stariji
    propust: ta grana dotad uopšte nije crtala listu, pa je i bez snimanja
    ostajala na onome što je nacrtao neki drugi pozivalac.
  - **`rndList` je zato morala dobiti `if (!el) return;`** — `switchTab` se
    prvi put zove iz `_startupRestore` dok se markup možda još parsira, a
    `el.innerHTML=''` nad nepostojećim `#vl` bi oborilo cijelo pokretanje
    (dokumentovana zamka v3.102.2). **Uhvaćeno postojećim testom**
    (`startup-restore.test.js`, slučaj "nijedan panel još ne postoji"), ne na
    terenu — dokaz da se isplatilo napisati ga u v3.102.2.
- **Mrtav kod, runda 2**: sken nad cijelim fajlom (1515 `function` deklaracija;
  ime koje se pojavljuje samo na svojoj deklaraciji, uz izbacivanje redova koji
  su cijeli komentar) našao je **67 funkcija bez ijednog pozivaoca**. Dvije su
  lažno pozitivne — imenovani IIFE-ovi (`registerSW`, `_restoreLastMap`), koji
  se pozivaju na licu mjesta.
  - Uklonjeno je pet provjerenih preteča koje su zamijenjene živim funkcijama:
    `fabSnimVlaku`, `mojaLokacija`, `togSnimTrag`, `nacrtajVlaku` (svi tanki
    omotači oko `_openVlakaPicker`/`fabLokacija`/`fabSnimTrag`/`addV`) i
    `toggleOvl`, koja je bila doslovno prazno tijelo `{}`. **Provjereno da
    NIJE riječ o pokvarenim dugmadima**: živa dugmad zovu `fabSnimTrag()`,
    `fabLokacija()` i `_projQuickRec()` — test to i čuva, da buduće čišćenje
    ne ukloni zamjenu umjesto preteče.
  - Ostalih ~60 NIJE dirano u ovom prolazu — svako traži praćenje vlastitog
    lanca poziva (v1.5.8 obrazac), a pogrešno brisanje ruši terensku app bez
    ikakve dobiti. Sken se ponavlja ovako:
    `python3 -c "import re,io;s=io.open('index.html',encoding='utf8').read();b='\n'.join('' if re.match(r'\s*//',r) else r for r in s.split('\n'));print([n for n in sorted(set(re.findall(r'\bfunction (\w+)\s*\(',s))) if len(n)>2 and len(re.findall(r'\b'+n+r'\b',b))<=1])"`
- **Provjereno a NIJE bug** (da se ne troši vrijeme na ponovnu istragu):
  svih 35 `map.on(...)` registracija je uredno — imenovani handleri
  (`_mdpOnMove`, `_onMapMoveDraw`, `_onMapMoveMsr`, `_onDozDragMove`,
  `_refCalibClick`, `_msrMapClick`) imaju svoj `map.off`, a `_onLagerPlaceClick`/
  `_routeOnStartClick`/`_routeOnEndClick` koriste `map.once` uz `off` kao
  otkazivanje. Anonimni `this._map.on('zoomend moveend', …)` u
  `makeCachedTileLayer` je gejtovan `this._hooked`-om i sloj je singleton u
  `TL`, pa se ne gomila. Svi intervali koji se mogu pokrenuti više puta
  (`_crashStartTimer`, `_startGpsWatchdog`, `_startSWHeartbeat`, `_liveBarTimer`)
  prvo gase prethodni; `_recBarTimer` ima `if (!_recBarTimer)` branu. Sva
  četiri `removeEventListener` para su uravnotežena, a listeneri na
  `#share-loc-sheet` umiru sa elementom koji se `.remove()`-a.
- Testovi: `tests/js/vruci-put.test.js` (22) nad STVARNIM kodom — ponašanje
  `_crashStopIfIdle` u sve četiri kombinacije, `updOvl` nad vidljivim i
  sakrivenim elementom, stvarni otkucaj `_scheduleOvlRnd` pušten u sandboxu
  (van taba jedan poziv, na tabu dva), i invarijante nad markupom.
  **Provjereno da 18 od 21 pada na kodu prije izmjene.**

## Izdvajanje glavnog inline bloka u `static/js/app/*.js` (grana `claude/inline-js-split`)

Mjerenja i odluke: `docs/IZDVAJANJE_JS_2026-10-24.md`.

- **Glavni JS (~1,7 MB) više NIJE u `index.html`** nego u
  `static/js/app/glavni.js`, učitan SINHRONO na istom mjestu
  (`<script src="…" data-izdvojeno-blok>`) — semantika identična, ali HTML je
  561 KB umjesto 2,3 MB (u APK-u prvi `<script>` čeka CIJELI HTML). **Izmjene
  JS koda idu u `glavni.js`**; `grep -n` po `index.html` ga više ne nalazi.
  Helper ga vraća na mjesto za testove; `izdvoji.py`/`split-analiza.cjs` rade
  samo nad inline blokom i za njega više ne važe.

- **Testovi NE čitaju `index.html` direktno** — `require('./_izvor').izvor()`
  (Node) / `from _izvor import izvor` (Python, `tests/browser/_izvor.py`). Helper
  zamjenjuje marker `/* @izdvojeno static/js/app/X.js */` sadržajem fajla, pa je
  rekonstruisani izvor bajt-identičan stanju prije izdvajanja. Novi test koji
  čita tekst izvora mora ići kroz helper, inače ne vidi izdvojeni kod.
- **Izdvajanje samo kroz `tests/perf/izdvoji.py`** (doslovan rez, marker,
  `<script defer>` iza glavnog bloka, `sw.js` APP_SHELL, `assets-manifest.json`
  required) i **tek poslije `tests/perf/split-analiza.cjs <od> <do>`**: defer se
  izvršava POSLIJE cijelog parsiranja, pa svako ime koje glavni blok koristi
  sinhrono tokom parsiranja (top-level ili tranzitivno pozvana funkcija, npr.
  `showApp → _checkDeviceUserSwitch → _fieldArchiveKeys`) mora ostati u glavnom
  bloku. Zato su ključevi `_TEM_*_KEY` ostali inline iako je ostatak Tematske
  karte izdvojen.
- Izmjena koda u izdvojenom fajlu se radi U FAJLU; prvi red
  `// @izdvojeno-iz index.html …` je obavezan (helper ga skida).
- `tests/js/izvor-helper.test.js` pada ako izdvojeni fajl nije u APP_SHELL /
  manifestu / nije učitan; `tests/browser/inline-split-startup.py` provjerava
  pokretanje (keširan profil, login, promjena korisnika) bez ReferenceError-a.
- Mjerenje: `tests/perf/startup.cjs` (desktop), `tests/android/startup-timing.sh`
  (CI emulator, `startup-timing.txt` u artefaktu `Android-provjera-<sha>`),
  `[DENDRO-START]` u konzoli i admin Debug → "Terenski rad" → "Zadnje pokretanje".

## Zamke specifične za dodavanje NOVOG mrežnog sloja karte

- **Sandbox ne može provjeriti NIJEDAN vanjski tile server** — čak ni
  `tile.opentopomap.org`/`tiles.maps.eox.at` (postojeći, uredno rade na
  telefonu) vraćaju `HTTP 000` odavde; `curl -sS "$HTTPS_PROXY/__agentproxy/
  status"` pokaže `connect_rejected` za SVAKI novi domen (allowlist je uzak i
  ne znači da servis ne radi). Jedini domen koji je do sada odgovarao je
  `elevation-tiles-prod.s3.amazonaws.com`. Zaključak: nemoguće je uživo
  potvrditi da je WMS layer-name/endpoint tačan prije nego korisnik proba na
  telefonu — zato svaki takav sloj mora imati graceful failure (postojeći
  `makeCachedTileLayer` već tretira pali fetch kao "prazna providna pločica",
  ne rušenje) i jasan komentar u kodu da endpoint treba terensku potvrdu.
  Umjesto uživo provjere, testirati END-TO-END kroz Playwright `page.route()`
  presretanje (mock 200 odgovor) — potvrđuje da app GRADI ispravan URL (bbox,
  layer-name, format), ne da server stvarno postoji.
- **Novi `TL[key]` ili `_OVL[key]` mora ući na SVA mjesta koja CLAUDE.md već
  navodi za postojeće slojeve** (`iconSvg` ×2, `map2id`/`map2row`, `_CMGR_ROWS`,
  `layer-opt` dugme) — ALI ako se KLJUČ ne mijenja (samo sadržaj ispod njega,
  kao kod WorldCover zamjene za Sentinel), sva ta mjesta koja čitaju ključ kao
  string ostaju netaknuta; mijenjaju se samo VIDLJIVI tekstovi (dugme, sub-
  labela) i `_CMGR_ROWS` red (id/name/cache/host). Provjeriti prije nego se
  ključ mijenja: da li je ijedan JS `const TL = {...}` blok definisan PRIJE
  keš-konstante koju referenciše (JS `const` nije hoistovan — vidi kako su
  `_WC_CACHE`/`CachedWCover` morali biti pomjereni ISPRED `const TL = {`).

## Poznate zamke (naučeno na stvarnim bugovima)

- **Slabiji telefoni — WebView renderer i memorija (v2.8.10)**:
  - **Nikad `webView.setLayerType(LAYER_TYPE_HARDWARE)`** — tjera cijeli WebView
    kroz dodatnu ekransku GPU teksturu; na slabom GPU-u daje prazne dijelove
    panela/karte. Prozor je već ubrzan (manifest). Test to čuva
    (`ExplorerNavigationTest`: `FLAG_HARDWARE_ACCELERATED` prozora +
    `LAYER_TYPE_NONE`). **Ne provjeravati `view.isHardwareAccelerated()` na
    RESUMED** — true je tek kad je view priključen, pa test bude povremen.
  - **`onRenderProcessGone`** pravi novi WebView i ponovo učita stranicu
    (najviše 3× u 2 min, log `DendroRender`); bez njega OOM renderera ruši
    CIJELI app. Snimanje vraća postojeći `_crashCheck` + native bafer.
  - **`_renderRecover` pri memorijskom pritisku samo prazni bitmap keš i smanjuje
    limite** — ne `close()` (D1-16) i NE prazni redove pločica: red drži
    VIDLJIVE pločice, `_odustani` bi ih ostavio praznim do pomaka karte.
  - Lite profil (`render-health.js`, ≤4 GB/`lowRam`) gasi beskonačne ukrasne
    pulseve indikatora (box-shadow animacije = paint u svakom frame-u satima).
    Spinneri učitavanja ostaju.
- **Dodaj fajl na kartu (KML/SHP) — pregled u samom prozoru (v2.9.2)**: lista
  "Na ovom uređaju" (`layerImportRenderList`, `static/js/local-layer-import.js`)
  radi nad `kmlLs` (lokalni = bez `_key`) i poziva postojeće `togK`/`delK` —
  ne dodavati paralelno stanje. Uvezeni sloj nosi opcionalno `fmt:'shp'` (u
  `_LOCAL_KML_KEY` i na sloju) samo za oznaku izvora; stari zapisi bez polja =
  KML. Poruka uspjeha je "N sloj(a) učitan(o)" (test `menu-tools` je čeka).
  Brisanje ide kroz `_dlgConfirm` i ponovo traži indeks (`kmlLs.indexOf`) jer
  se lista može promijeniti dok je dijalog otvoren.
- **Katalog KML-a: preuzet sloj se prepoznaje i po NAZIVU (v2.9.3)**: GitHub
  `/releases` vraća SVE releaseove KARTE, a id je `github-kml-<asset id>` — isti
  fajl iz starijeg releasea je bio zaseban red sa "Preuzmi i dodaj" iako je
  sloj već na telefonu. Sad GitHub lista nudi samo najnoviji primjerak naziva
  (`newestOnly`), a sloj sačuvan pod drugim id-jem istog naziva/izvora
  (`localByName`) daje "Ažuriraj"; zamjena (`replaceOlder`) briše staru verziju
  tek POSLIJE trajnog upisa nove i prenosi naziv/stil/vidljivost. Bez interneta
  "Ažuriraj" otvara sačuvanu staru verziju. Lista "Na ovom uređaju" ima
  "Linija i ispuna" (`layerImportStil`) — isti `_layerStyleControls` kao
  Granice/popup, otvoreni editor se pamti po objektu sloja, ne po indeksu.
- **Vodi me / Server / Granice (v2.9.4)**:
  - **Novi `*HitTest` u `map.on('click')` mora dobiti stub u `tests/browser/server-map-218.py`** (red sa `_msrHitTest=()=>null`) — taj harness izvlači handler klika bez ostalih funkcija; v2.9.4 je pao na CI-ju baš zbog `_guideHitTest`.
  - **Klik na rutu "Vodi me" nije stizao** — ruta je u podrazumijevanom canvasu
    (overlayPane), a vlake/mjerenja u canvasima iznad (zamka v3.101.0). Sad
    `_guideHitTest` u `map.on('click')` (prije vlaka, poslije mjerenja); popup
    ima i markere START/ODREDIŠTE, čita rutu iz registra pri svakom otvaranju
    (preimenovanje), nudi Profil, Preimenuj, Skloni sa karte. `_guideResultLayer`
    je sad `[obrub, linija, start, kraj]` — linija je indeks 1.
  - **Server**: ponovljeno slanje iste stavke je JEDAN red sa "poslano N×"
    (`sameItem` u `grouped`), broj na tabu = broj prikazanih redova
    (`_serverTransferCount`); sklonidba stavka/stavke/stavki i GPS tačka/e;
    vlaka koja čeka slanje otvara se na karti iz lokalnih podataka
    (`_serverPendingMap`, radi bez mreže).
  - **Granice**: kartice (`.gp-*`) umjesto inline stilova, svi stari ID-jevi
    ostaju; **Pronađi odjel** (`static/js/granice-trazi.js`) pretražuje
    UČITANE poligone po nazivu i atributima (offline), `105.000000` iz SHP-a
    = 105, rezultat se istakne žutim obrubom i kad je sloj sakriven/"Samo za
    poligon". Novi fajl je u `assets-manifest.json` required i u `sw.js`.
- **Teren, Tragovi i limit na Serveru (v2.9.5)**: "Prikaz na karti" u
  Tragovima je SKLOPIV (`<details class="tv-vis-det">`, `tvlake_tv_vis_otvoreno`)
  samo unutar `#tragovi-panel` — pet redova prekidača je guralo listu ispod
  ruba; drugdje (`#tv-visibility` van panela) ostaje otvoren. Grupisanje "Po
  datumu" ide po PERIODU (`_tvPeriod`: Danas/Jučer/Ova sedmica/mjesec, vrijeme
  iz prve GPS tačke `_tvTragMs`), najnovije prvo, zaglavlje nosi zbir dužine.
  Teren: zaglavlje nije više ljepljivo (`terrain-workspace.css`), trag nosi
  trajanje i odjel, pane Tragovi ima red "Danas · N tragova · km". Server:
  prikaz zadnjih 30 razmjena poslije spajanja ponavljanja (`TRANSFER_SHOW_MAX`),
  čuva se 200 (`TRANSFER_STORE_MAX`, bilo 500) da "poslano N×" ostane tačno.
- **Uređivanje traga tokom snimanja + brisanje korisnika (v3.0.0)**: snimani
  trag nije u registru dok se ne završi, pa naziv/boja/stil čekaju u
  `_tragLiveMeta` (dodir na `#ab-trag-stats` → list `#trag-ured`) i prelaze na
  sačuvani trag preko `_tragRegAdd(pts, meta)`. Crash snimak traga ima JEDNOG
  pisca oblika (`_crashTragTekst`, nosi `meta`) — tajmer, oporavak i drain
  povratka u prvi plan svi idu kroz njega. `_tragUkloniZadnje` piše snimak i u
  pauzi (`_crashSaveTrag(true)`), a brzinsku kapiju vraća na VRIJEME nove zadnje
  tačke (inače sljedeći fiks izgleda kao nemoguć skok). Izričito izabrana boja
  traga (`t.colorRucno`) pobjeđuje globalnu `_lineStyle.tragCol`. Sačuvani trag
  sad čuva vrijeme i tačnost tačaka (`fabSnimTrag` → `[la,lo,al,t,ac]`) — bez
  toga kartica nije znala početak ni trajanje. Brisanje korisnika:
  `admin_delete_user` (migracija `20261013_admin_delete_user_fk.sql`, ručno u
  SQL Editoru) sam razriješi svaki blokirajući FK prema auth.users/korisnici —
  lične tabele (`loc_fotos`, `tragovi`, `dnevni_log`, `text_labels`,
  `share_codes`) se brišu, sve ostalo prelazi na admina koji briše (zajednički
  podaci ne nestaju). Granice "Pronađi odjel": slušalac `popupclose` se skida u
  `clear()` — `map.once` prethodnog rezultata je brisao obrub sljedećeg. Test:
  `tests/js/trag-ured.test.js`.
- **Traka koordinata i "Moja lokacija" (v2.9.9)**: traka je JEDAN nizak red
  (~34 px, `⛰ 208 m │ Y … X … │ 1:12 500 ▾`), pozadina 55 % providna uz
  `backdrop-filter`; ID-jevi (`nv-val`, `omgi-y/x`, `nv-koord`,
  `map-scale-click/val`) i kopiranje dodirom su isti. Popup lokacije: tačka u
  boji preciznosti (≤5 m zelena, ≤15 žuta, više crvena, fiks stariji od 30 s =
  "traži") i starost fiksa (`_locStatusRender`, svake sekunde dok je popup
  otvoren — `_locPopTimerStart` sam staje kad se popup sakrije), dvije radnje
  (Centriraj, Snimi trag) i čipovi Kompas/Radijus/Šumski (ID-jevi
  `compass/radius/forest-switch` su sad na čipovima, `.on` ih boji). Bez GPS-a
  klasa `gps-off` ostavlja samo "Uključi lokaciju". Dug dodir na Šumski
  objašnjava mod (`_locLongPress`), a klik poslije njega se guta. `gps-info`
  više nema prefiks "GPS:".
- **Karta — toast, popup lokacije, koordinate, mjerilo, Slojevi (v2.9.8)**:
  `_toastDno` računa i `#action-bar`/`#rec-bar`/`#ab-loc-popup`/
  `#ab-izmjeri-menu`, a vidljiv toast se preračunava svakih 300 ms (popup
  otvoren poslije toasta ga više ne prekriva). `.ab-pop` (Lokacija, Izmjeri)
  nosi boje teme (`--field-*`); "Snimi trag" boju dobija klasom
  (`.abp-trag.on`), ne inline stilom. `#nv-badge` su ćelije sa natpisom
  (N.V. / Y · X (MGI) / Razmjera), ID-jevi isti; dodir na koordinate
  (`_nvKopirajKoord`) kopira "Y … X …" — badge je `pointer-events:none`, pa
  ćelija mora imati svoj `pointer-events:auto`. Grafičko mjerilo je
  `L.control.scale` DOLJE DESNO (lijevo je `#dem-legend`), iznad donje trake
  preko `--ab-h`; štampa ga sakriva kroz `.leaflet-control-container`.
  `#sync-status-dot` je bio sitna siva tačka bez značenja — sad je skriven
  osim kad je realtime aktivan ("● uživo"). Slojevi → Karte: podloge prve,
  memorija (`#ls-cache-box`) ispod i `hidden` dok `_lsRenderCache` ne izračuna
  (bez Cache API-ja je trajno pisalo "💾 …"). Test: `tests/js/karta-ui.test.js`.
- **Login: prvo uloga, šumarija padajućom listom (v2.9.7)**: v2.9.6 je nudio
  terenski profil i 6 šumarija kao 7 kartica jednu do druge — terenac bi
  dodirnuo "svoju" šumariju i registrovao se kao projektant. Sad se bira
  ULOGA (`_regUloga`: Terenski radnik / Projektant); `#reg-sum-wrap` sa
  `#reg-sum-izbor` se pokaže samo za projektanta. Promjena uloge briše raniji
  izbor. `#reg-sumarija` (skriven) ostaje jedini izvor za `doRegister()`, koji
  sad imenuje šta nedostaje (uloga / šumarija). Nova šumarija mora ući i u
  skriveni select i u `#reg-sum-izbor` (test `login-registracija`).
- **Doznaka — pregled i raspored (v2.9.7)**: traka `#doz-pregled` ispod
  zaglavlja (% pokrivenosti pojasevima, ha unutar granice, zone, trag, preklop)
  računa se u `dozRenderDetail` iz ISTE `_dozPokrivenost` kao statistika.
  Redoslijed: GPS → Pregled odjela (`doz-section-stats`) → Projektanti →
  Projekcija → Zone (dugme Nacrtaj u zaglavlju; zasebna "Obilježi zonu"
  kartica uklonjena) → Vlake → Stabla → `<details id="doz-postavke">`
  (Pojasevi + Stil poligona, sklopljeno, `tvlake_doz_postavke_otvoreno`) → QR.
  GPS mora ostati PRVI `.sec` (test 227) — pregled je zato `div`, ne `.sec`.
  `doz-context` više ne ponavlja ime odjela. Brojači iznad liste odjela su
  filter statusa (`_dozListaFilterGet/Set`, `tvlake_doz_filter`); **`var
  _dozListaFilter`, ne `let`** — `dozRenderOdjeli` se zna pozvati pri
  pokretanju prije te linije (TDZ). Test: `tests/js/doznaka-pregled.test.js`.
- **Login, Projekat i Vlake (v2.9.6)**: registracija je zlatno dugme
  (`.auth-btn-reg`, boja grba) — prozirno sekundarno dugme novi korisnici nisu
  vidjeli. Izbor profila su kartice (`_regProfil`): terenski profil
  narandžasto (`.reg-prof-teren`), šumarije zeleno u mreži 2×3; **native
  `<select>` se u WebView-u ne može bojiti po opciji**, pa `#reg-sumarija`
  ostaje SKRIVEN kao jedini izvor vrijednosti za `doRegister()` — nova
  šumarija mora ući i u select i kao kartica (test `login-registracija`).
  Projekat: GJ zaglavlje samo kad grupiše više projekata (inače GJ u kartici);
  lista vlaka uvlači krak (`.project-vl-row.krak`), ime piše samo za kolegine
  vlake, brojač nosi ukupnu dužinu. Vlake: uklonjen red `vph-top` (gornja
  `.data-context` traka već nosi projekat i "Projekti"); "☁ Na serveru" se
  više ne ispisuje na svakoj kartici — samo "⬆ Čeka slanje", a dugme "Za
  slanje (N)" nosi broj. `tests/browser/tab-data.cjs` (nije u CI-ju) pada i
  na starijem kodu (`metrics.rows` 0≠60) — zastario, ne mjerodavan.
- **`turf` se učitava u POZADINI (v2.9.0)**: u zaglavlju više nema
  `<script src=turf.min.js>`; `window.turf` je do učitavanja Proxy koji pri
  ranom sinhronom pristupu učita lokalni fajl sinhrono (XHR + indirect eval),
  a UMD omotač sam zamijeni Proxy. Izmjereno CPU 4×: load ~3,8 s → ~2,4 s.
  Novi kod smije zvati `turf.*` sinhrono kao i prije; `typeof turf` je sad
  uvijek `'object'`. Workeri i dalje `importScripts` — nisu dirani.
- **Izmjereno a NE isplati se (v2.9.0)**: premještanje rijetkih modala (Pomoć,
  723 elementa) u `<template>` smanji DOM 16 % ali NE ubrzava start ni promjenu
  taba (u šumu mjerenja) — skriveni `display:none` elementi su jeftini. Ne
  raditi bez novog mjerenja. Sljedeći stvarni trošak pri startu je glavni JS
  blok (1,68 MB inline, ~0,6 s blokiranja na CPU 4×) — izdvajanje traži
  prepravku ~57 testova koji čitaju funkcije iz `index.html`.
- **Mjerenje performansi** (scratchpad skripte, ne repo): Playwright 360×740,
  keširan profil, `navigator.onLine=false`, `Emulation.setCPUThrottlingRate 4`,
  CDP Tracing (`ParseHTML`/`EvaluateScript`/`v8.compile`) i Profiler; uvijek
  2–3 ponavljanja jer je šum ±300 ms. Paralelno pokrenuti browser testovi
  (dva Chromiuma) izazivaju lažne isteke roka.

- **N.V. (nadmorska visina) iz DEM-a, uživo i offline (v1.7.8)**: prijava
  "kako idem po karti želim da se mijenja nadmorska visina". Tri uzroka:
  (1) N.V. je dolazila ISKLJUČIVO sa Open-Meteo API-ja — bez signala nikad;
  (2) `fetchElev` je visinu centra upisivao samo uz `!_gpsAlt`, a `onP` pri
  odmaknutoj karti `_gpsAlt` ostavlja `true` — visina se dohvati pa BACI, pa
  se pomjeranjem karte uz uključen GPS N.V. nikad nije mijenjala; (3) GPS
  visina iz Geolocation API-ja je iznad WGS84 ELIPSOIDA (~45 m više od
  nadmorske u BiH). Sad `_nvZaTacku`/`_nvZaPoziciju` čitaju Terrarium DEM
  (`_TERR_CACHE`, isti keš kao Nagib/Konture) — prvo SAMO keš (z12, pa
  z13/14/11/10), tek onda mreža (obrnuto bi na mrtvoj vezi čekalo 10 s);
  dekodirane pločice su u memoriji (LRU 12), pa `map.on('move')` mijenja broj
  u svakom frame-u bez I/O. GPS visina (📡) je samo rezerva kad DEM nema
  pločicu; bez ijednog izvora piše "— m", ne stari broj sa drugog mjesta.
  Visina SNIMLJENIH tačaka (uspon/pad) NIJE dirana. Test:
  `tests/js/nv-dem.test.js`.
  - **Preuzimanje visina unaprijed (v1.7.9)**: dugme "Preuzmi nadmorske
    visine za offline" u Slojevima karte (kartica memorije) i u Upravljanju
    offline podacima (`nvDemPreuzmiUi`). Područje se bira: okolina prikaza
    (najmanje ~20 km), odjel projekta, ili `meta.bounds` učitane SQLite karte;
    uz svako piše broj pločica i ≈ MB, a preko 600 pločica (~54 MB) se odbija.
    Preuzima se samo z12 (`_NV_DEM_Z`). NAMJERNO na klik, ne automatski uz
    SQLite kartu — karta regije zna pokriti stotine pločica, tiho trošenje
    mobilnih podataka nije prihvatljivo. Ne-slika odgovor se ne kešira, puna
    kvota prekida. **Stari "📥 Preuzmi kartu za offline" modal
    (`showOfflineModal`/`startOfflineDownload`) NEMA NIJEDNOG pozivaoca** — mrtav
    UI; zato preuzimanje visina nije kačeno na njega.
  - **Paket za Nagib i Konture (v1.8.0)**: drugi korak izbora nudi "Samo
    N.V." (z12) ili "N.V. + Nagib + Konture" (z12–z14) — DEM slojevi čitaju
    pločicu na zumu karte do `maxNativeZoom:14`, pa im sam z12 offline ne
    pomaže na terenskom zumu. Test čuva da paket prati `maxNativeZoom`.

- **Na server idu SAMO vlake projekta i doznaka (v1.9.6)**: prijava "tragovi…
  javlja da nije poslano na server… vlake u projektu i pojas doznake bi trebale
  biti samo slane na server". Obim razriješen kroz `AskUserQuestion`: na server
  idu vlake projekta, projekti i sve iz doznake (pojas, zone, odjeli, status) +
  odjeli šumarije; **tragovi, dnevnik rada, tekstualne oznake i fotografije
  ostaju SAMO na telefonu** — ne šalju se i ne broje se u "čeka slanje".
  Zamjenjuje sve što v1.9.2–v1.9.5 unosi ispod kažu o slanju tragova/foto.
  - **Serverski put tragova je UKLONJEN, ne ugašen** (`sbFlushTrag`,
    `_sbFlushTragImpl`, `sbDeleteTrag`, `_tragZaSlanje`, `_tragRegSaveUskoro`,
    `_serverTragoviURed`, grane `upsert_trag`/`delete_trag` u procesoru) — app
    tragove sa servera NIKAD nije čitala nazad (provjereno grep-om i nad
    migracijama), pa bi ostao samo mrtav kod. Stari redovi u tabeli `tragovi`
    na serveru nisu brisani.
  - **Zaostale stavke u redu** (`_SERVER_SAMO_LOKALNO`: `upsert_trag`,
    `delete_trag`, `upsert_log`, `upsert_labels`) se izbacuju: pri pokretanju
    (`korak('syncBadge')`), na početku ručnog slanja i u procesoru (bez slanja).
    Nije gubitak — podatak je u svom lokalnom registru, u redu je bila kopija.
  - **Dnevnik: serverska lista je ZAMJENJIVALA lokalnu** (`_applyLogRows`), pa bi
    bez slanja svaki novi unos nestao pri sljedećem pokretanju. Sad se spaja:
    lokalni dan/projektant (`tvlake_log`) ima prednost, stari serverski zapisi
    ostaju vidljivi (nov telefon), rezultat se upisuje lokalno. `sbClearLog`
    (izričito brisanje) i dalje briše i na serveru — inače bi spajanje vratilo
    obrisano.
  - **Tekstualne oznake**: `sbSaveTextLabels` piše samo `_OL.LABELS`;
    `sbLoadTextLabelsDB` čita server SAMO kad lokalnog zapisa nema (inače bi
    server vraćao stari set preko novog). `_syncTextLabelsServer` uklonjen.
  - **Fotografija** se ne šalje sama (`sbUploadFoto`/`_flushPendingFotos`
    uklonjeni; puna slika trajno ostaje u IDB-u `fotofull:`). Izričito
    "Podijeli sa kolegama" (`sbSaveFoto`) i dalje radi — to je korisnikov izbor.
  - "Maloprijed" → "Maloprije" (`_fmtAgo`).
  - Provjereno u browseru: stari red (trag + dnevnik + oznake + vlaka) poslije
    pokretanja ima samo vlaku, lokalni dnevnik ostaje, slanje ide samo `vlake`.
  - Test: `tests/js/server-rucno.test.js` (50; 12 novih, 11 pada na v1.9.5 —
    jedan je kontrolni). Testovi slanja tragova/fotografija uklonjeni iz
    `brzina`, `server-komunikacija`, `slab-signal`.

- **Brzina (srednji telefon) + ispravke ručnog slanja (v1.9.5)**: na zahtjev
  "provjeri još jednom brzinu… i provjeri bugove i optimiziraj ručno slanje".
  Mjereno Playwright-om uz CPU 4× (`perf/teski.cjs`, `brojac-browser.cjs`,
  `slanje-cpu.cjs` u scratchpadu).
  - **Pokretanje je nepromijenjeno i ne dira se ovdje**: vlake za 2,3–2,7 s,
    najduži zastoj ~0,35 s — to je jednokratno izvršavanje glavnog JS bloka
    (1,54 MB INLINE; trace: ~1,1 s parsiranja/kompajliranja na hladnom startu).
    Izdvajanje u vanjski fajl bi dalo V8 code cache, ali APK servira kroz
    `WebViewAssetLoader` (`shouldInterceptRequest`), gdje taj keš nije
    zagarantovan, a svi testovi čitaju `index.html` — zaseban posao, ne usput.
  - **Ručni režim (v1.9.4) je pustio red da raste cijeli dan** — ranije se
    praznio čim ima mreže. Izmjereno sa 1,1 MB reda (20 tragova + 40 vlaka):
    **brojač 38,9 ms → 0,2 ms** po crtanju (`_lsJsonMemo`: parsira samo kad se
    string u localStorage stvarno promijenio, ko god da je pisao; `_OL.enqueue`
    predaje upravo upisan red `_updSyncBadge(q)`). Brojač se crta pri svakom
    upisu u red, na Terenu svakih 5 s i tokom doznake.
  - **Procesor reda čita red JEDNOM po stavci** (bila su dva čitanja: `some` pa
    `find`). Slanje cijelog dana (60 stavki): dugi zadaci 825 → 343 ms,
    najduži 216 → 95 ms. Upis u red i dalje košta ~120 ms na 1,1 MB (parsiraj +
    zapiši cijeli niz) — dešava se pri završetku snimanja/spremanju, ne po GPS
    tački; trajno rješenje (tačke traga van reda / IndexedDB) je zaseban posao.
  - `updMGI` (koordinate na karti) ide kroz `_stpBroj`, ne `toLocaleString('bs')`
    — bio je PRVI Intl poziv pri pokretanju, a WebView bez bs lokala ionako daje
    "6,354,662".
  - **Bug: kapija je imala rok od 3 min** — na slaboj vezi pun dan traje duže, pa
    se kapija zatvarala usred slanja i ostatak je tiho čekao sljedeći pritisak.
    Sad je `_serverSlanjeDozvoljeno()` = `_serverSaljem` (otvorena tačno dok
    traje `serverPosalji`, zatvara se u `finally`); zaglavljeno slanje nije
    moguće jer svaki zahtjev ima rok u transportu.
  - **Bug: odjava je tiho ostavljala neposlano** — `doLogout` je prije odjave
    zvao `_processOfflineQueue(true)`, a to od v1.9.4 udara u zatvorenu kapiju.
    Sad pita (`_dlgActions`): "Pošalji pa se odjavi" / "Odjavi se bez slanja";
    "Odustani" dijalog ima sam. Prije odjave tragovi van reda idu u red
    (`_serverTragoviURed`) — red je vezan za korisnika (`_uid`) i preživljava
    tuđu prijavu, a registar tragova i lista fotografija NE (`_wipeAllLocalUserData`),
    što dijalog kaže kad ima fotografija. Neodobren/opozvan nalog se ne pita.
  - **Tragovi pri slanju staju na prvom padu MREŽE** (`_sbFlushTragImpl` vraća
    `'ok'|'red'|'mreza'|'greska'`, `sbFlushTrag` ga prosljeđuje) — ranije bi
    svaki trag čekao svoj rok na istoj mrtvoj vezi; greška baze za jedan trag ne
    zaustavlja ostale. Poslije pada mreže red se u istom slanju ni ne pokušava.
  - **Dodatni prolazi reda samo za NEPOKUŠANE stavke** (npr. vlake koje dobiju
    pravi ID projekta tek kad projekat prođe) — ranije je do 3 prolaza ponovo
    gađalo i ono što je upravo palo (sa `sila` razmak ne važi). Staje i kad
    prolaz javi pad mreže (`_syncMrezaPalaU`).
  - Brojke u panelu i na traci se osvježavaju tokom slanja (1,5 s) — na slaboj
    vezi slanje traje minutama. Procesor tokom ručnog slanja ne javlja svoju
    poruku (bile su dvije jedna preko druge).
  - **Podsjetnik** `_serverPodsjetnik` na vraćenu vezu (`_netVezaVracena`,
    `online` event): "Signal je tu — čeka slanje: N", najviše jednom u 30 min.
  - Provjereno u browseru: 0 automatskih upisa; mrtva veza → stane poslije prvog
    traga, ostalo sačuvano; podsjetnik; slanje; odjava sa dijalogom (Odustani
    ostaje u app-u, "Pošalji pa se odjavi" pošalje pa login).
  - Test: `tests/js/server-rucno.test.js` (55; 24 nova, svi padaju na v1.9.4).

- **Slanje na server SAMO ručno — Meni → Server (v1.9.4)**: na zahtjev "sync
  uradi da korisnik mora ručno poslati… u meni dodaj sekciju Server". Do sada
  je app slala sama: otkucaj na 60 s, pokretanje, povratak u prvi plan, vraćena
  veza, i red na SVAKU GPS tačku doznake. Sad se sve i dalje čuva ODMAH lokalno
  i u redu (`_OL`), a na server ide tek na "⬆ Pošalji na server".
  - **Jedna kapija**: `_serverSlanjeDozvoljeno()` je istina samo dok traje
    `serverPosalji()` (zatvara se u `finally`; rok od 3 min iz v1.9.4 je
    uklonjen u v1.9.5 — zatvarao je kapiju usred dugog slanja). `_processOfflineQueue`
    je provjerava PRIJE svega — i `sila=true` (online event, `_netVezaVracena`)
    je automatski put, pa ne otvara kapiju. Van nje samo osvježi brojač
    (`_updSyncBadgeUskoro`, najviše jednom u 5 s — doznaka zove red na svaku tačku).
  - **Direktni upisi idu u red** kad kapija nije otvorena (`_serverURed(op)`):
    trag (`_sbFlushTragImpl`), dnevni log, odjel (već poznat se ni ne stavlja),
    tekstualne oznake, brisanje vlake/traga, status/zone doznake, preimenovanje
    vlake (novo ime nosi upis iz reda po id-ju), fotografija pri slikanju. **Novi
    upis zajedničkih podataka mora ići kroz `_serverURed` ili red** — nikad
    direktno van ručnog slanja.
  - **Namjerno NIJE dirano** (izričite radnje, rade odmah kao i prije):
    kreiranje projekta na dobroj vezi, članovi projekta, šifre za dijeljenje,
    brisanje odjela doznake, dijeljenje fotografije sa kolegama, admin,
    referentne karte. Preuzimanje (vlake kolega, realtime, projekti) je netaknuto.
  - **Brisanje neposlanog ne smije vaskrsnuti na serveru** (`_redUkloni`):
    vlaka/trag obrisan prije slanja imao je upis i dalje u redu, pa bi "Pošalji"
    napravilo ono što je korisnik obrisao. Bug je postojao i ranije (offline),
    ručni režim ga čini svakodnevnim.
  - **Prazan set tekstualnih oznaka**: brisanje ZADNJE oznake stavljalo je `[]`
    koji (a) nije zamjenjivao stariji pun set u redu (dedup je čitao korisnika
    iz `payload[0]`) i (b) u redu nije radio ništa — oznake bi se vratile. Op
    sad nosi `korisnik_id`, dedup i procesor ga čitaju.
  - **Brojač** (`_serverNaCekanju`): red + tragovi van reda + pojas doznake kao
    JEDNA stavka + fotografije (bez onih čija puna slika ne postoji nigdje —
    `f._nemaFull`, inače bi brojač zauvijek stajao). Isti broj je na `#sync-badge`,
    u Meniju i na Terenu.
  - Ručno slanje: resetuje razmake/blokade (izričit zahtjev), šalje tragove
    jedan po jedan, pa red do 3 prolaza dok napreduje (upis projekta dodaje
    vlake sa pravim ID-jem); fotografije idu i na slaboj vezi (korisnik je tražio).
    Vrijeme zadnjeg slanja `tvlake_server_zadnje_slanje`.
  - Provjereno u browseru: 9 s poslije pokretanja 0 upisa (red + neposlan trag
    čekaju, brojač 2), klik → `POST tragovi` + `POST dnevni_log`, "Sve poslano".
  - Test: `tests/js/server-rucno.test.js` (31, 29 pada na starom kodu);
    sandboxi `slab-signal`, `server-komunikacija`, `brzina` dobili otvorenu kapiju.

- **Brzina — zaleđen ekran pri pokretanju i periodičnom sync-u (v1.9.3)**: na
  pitanje "može li se optimizovati da app radi brže". Prvo MJERENO, ne nagađano:
  Playwright harness sa realnim teškim podacima (40 vlaka × 225 tačaka, 20
  neposlanih tragova × 1000 tačaka, aktivan projekat, keširan profil), CPU
  usporen 4× (srednji Android telefon), CPU profil pokretanja.
  - **Prije**: vlake vidljive tek za 7,5–9,2 s; najduži zadatak (ekran ne
    reaguje na dodir) 1,8–2,8 s; ukupno blokirano 2,6–3,7 s. **Poslije**: 2,3–2,6 s;
    0,27–0,52 s; 1,1–1,5 s.
  - **Najveći krivac (3,2 s): `_sbFlushTragImpl` je na SVAKOM pokušaju slanja
    JEDNOG traga zvao `_tragRegSave()`** — prepis CIJELOG registra (sve tačke
    svih tragova, ~1 MB JSON) u localStorage, a poslije uspjeha još jednom.
    Pokretanje šalje svaki neposlani trag, a periodični otkucaj (60 s) isto —
    dakle na terenu BEZ signala (tragovi ostaju neposlani) zamrzavanje se
    ponavljalo svake minute. Sad se registar upisuje samo kad je `uuid` tek
    dodijeljen (MORA biti trajan prije slanja — inače izgubljen odgovor +
    restart = drugi uuid = duplikat), a dobijeni `sbId` ide kroz
    `_tragRegSaveUskoro` (jedan spojeni upis za više tragova; gubitak `sbId`-a
    nije gubitak podataka — sljedeće slanje ga nađe po `client_uuid`).
  - **0,7 s: linija vlake se gradila tačku po tačku** (`v.pts.forEach(p =>
    poly.addLatLng(...))` u `_applyVlakeRows`) — Leaflet poslije SVAKE tačke
    ponovo projektuje i iscrta cijelu liniju, dakle kvadratno. Sad se linija
    pravi odjednom (`L.polyline(sve tačke)`); isto u grani oporavka prekinute
    vlake (`_crashCheck`). **Novi kod koji puni liniju iz niza tačaka ne smije
    koristiti `addLatLng` u petlji** — `addLatLng` je za JEDNU tačku uživo (GPS).
  - **`_tragZaSlanje()`**: periodični otkucaj i pokretanje šalju direktno samo
    tragove koji NISU već u redu za sync. Trag u redu ima razmak između
    pokušaja (v1.9.2) i dedup; direktno slanje uz to je na slaboj vezi svake
    minute ponovo slalo cijeli trag (~50 KB) uzalud.
  - **Dedup `upsert_trag` u redu sad uključuje `client_uuid`** — ime traga je
    samo DATUM, pa su dva neposlana traga istog dana imala isti ključ i drugi
    je tiho izbacivao prvog iz reda (lokalno je ostajao, ali nije se slao kroz
    red).
  - `_appLifecycleDebug` (debug zapis na SVAKOM pokretanju) je vrijeme pisao
    preko `toLocaleString('bs-BA')` — prvi Intl poziv učitava podatke o lokalu
    (33–86 ms uz CPU 4×). Sad ručno formatirano.
  - **Mjereno i NAMJERNO nije dirano**: prelaz tabova ~120–200 ms uz CPU 4×
    (većinom stilovi/layout, 5659 DOM elemenata, ~2000 CSS pravila — ~35 ms na
    pravom telefonu); zum karte je Leaflet koji projektuje ~29 000 tačaka
    (inherentno); `turf.min.js` (604 KB, sinhrono u zaglavlju) košta ~50 ms
    evaluacije uz CPU 4× — `defer` bi promijenio redoslijed izvršavanja prema
    inline skriptama, rizik veći od dobiti. Glavni JS blok (1,56 MB INLINE) se
    kompajlira pri svakom pokretanju (V8 code cache radi samo za vanjske
    skripte) — izdvajanje u vanjski fajl bi pomoglo, ali svih 57 testova čita
    funkcije iz `index.html`, pa je to zaseban, veliki posao.
  - Test: `tests/js/brzina.test.js` (10) — svih 10 pada na starom kodu.
    Harness: scratchpad `perf/teski.cjs` (PROFIL_START / PROFIL_ZUM / TRACE_TAB).

- **Povratak istim putem i kod TRAGA + audit komunikacije sa serverom
  (v1.9.2)**: na zahtjev "uradi isto i za snimanje traga… i detaljno provjeri
  kako app komunicira sa serverom… bez signala ili na slabijem signalu".
  - **Trag** (`_tragRetraceKorak`, poziva se iz `_addTragPoint` prije upisa):
    ista geometrija kao vlaka (`_vlRetraceTest` & co. sad čitaju koordinatu
    kroz `_rtLa`/`_rtLo`, pa rade i nad nizom `[la,lo,…]` traga i nad objektom
    vlake). **Razlika je namjerna**: trag je HISTORIJA hoda, vlaka geometrija
    puta. Povratak dalji od `_TRAG_RETRACE_MAX_M` (30 m) je stvarno kretanje i
    SNIMA se: prva tačka ide NA liniju (tetiva leži preko snimljenog, ne preko
    šume), a `_tragRetraceBaza` isključi stari dio iz provjere — inače bi svaki
    korak nazad opet bio "povratak". Bez toga bi "ode putem 500 m pa se vrati"
    izgubilo pola dužine traga.
  - **Auto-pauza za vrijeme povratka**: hod nazad JESTE kretanje, stajanje iza
    vrha nije. Pomak se mjeri od SIDRA koje se pomjera tek poslije 2 m — prva
    verzija je mjerila od prethodnog fiksa (1 m po fiksu) pa je spor hod nazad
    izgledao kao mirovanje i okidao auto-pauzu (uhvaćeno testom).
  - Oporavak prekinutog traga postavlja bazu na zadnju tačku prije prekida —
    povratak ne skida ništa snimljeno prije.
  - Izmjereno (stvarni `_addTragPoint`, 100 šumova ±1.2 m, povratak 5 m u
    stranu): petlja staro 100/100, novo 0/100; dužina 81–100 m → 71–82 m
    (stvarno 70). Test: `tests/js/trag-povratak.test.js` (8).
  - **Red za sync — razmak između pokušaja** (`_OL.bumpRetry` → `_retryAt`,
    30 s pa duplo, najviše 15 min): prolaz reda se okida na SVAKU GPS tačku
    doznake, a ne-mrežna greška nije imala nikakav razmak — 5 pokušaja je
    izgorjelo za 5 sekundi i vlaka je završila u "ručnom pokušaju". Stavka u
    razmaku se preskače (panel kaže "sljedeći pokušaj za …"), ručni "Sync sad"
    ide odmah i briše razmak.
  - **Prolazne greške servera ne troše pokušaje** (`_serverPrivremeno`,
    `_OL.odgodi`): PGRST000–003, 08xxx, 53xxx, 57Pxx, HTTP 5xx = pao cijeli
    server → prekini prolaz + pauza; 57014/40001/40P01/55P03 = pao samo taj
    upit → ostale stavke idu dalje. Ispravna operacija ne smije u "ručni
    pokušaj" zato što se baza restartovala.
  - **Izgubljen odgovor (upis prošao, odgovor nije stigao) — najčešći kvar
    slabe veze, provjeren za svaki upis**:
    - vlaka: provjera revizije je ponovljeni upis vidjela kao KONFLIKT (rev je
      već podignut) → "ručni pokušaj" za podatke koji su već gore. Sad se
      sadržaj sa servera poredi kanonski (`_vlakaIstiSadrzaj`/`_jsonKanon`,
      redoslijed ključeva jsonb-a nije isti kao u JS-u, `updated_at` se ne
      poredi) — isti sadržaj = uspjeh uz serversku reviziju.
    - trag (živi put): drugi INSERT vraća 23505 (jedinstven `korisnik_id +
      client_uuid`) — ranije je periodični flush svakih 60 s javljao "Trag nije
      sinkroniziran: duplicate key". Sad preuzme postojeći red.
    - trag (red): pala PROVJERA postojanja se čitala kao "nema ga" → INSERT.
    - fotografija: nema ključa idempotentnosti → svaki ponovni pokušaj je bio
      JOŠ JEDAN red od stotine KB i kolega je dobijao istu sliku dvaput.
      `_fotoNaServeru` provjeri (korisnik + `ts` snimanja) prije upisa.
    - `dnevni_log`/`text_labels`/`odjeli` (upsert), zone doznake i projekti
      (klijentski UUID), brisanja — već su bili idempotentni, nije dirano.
  - **Doznaka GPS tačke u SERIJAMA** (`_dozPosaljiKomad`, `_DOZ_KOMAD` = 100):
    ranije tačka po tačka (uz neizvršen RPC `codex_save_gps_point` čak DVA
    zahtjeva po tački), a poslije svake cijeli bafer parsiran i prepisan
    (O(n²)). Dan doznake bez signala je na slaboj vezi bio sat vremena
    zahtjeva, a sve novo u redu je čekalo iza. Sad: jedna provjera postojećih u
    vremenskom prozoru serije + jedan INSERT — idempotentno kao RPC, bez
    migracije. **PostgREST max-rows (1000)**: preširok prozor bi dao nepotpunu
    provjeru → duplikate, pa takva serija (i serija sa lošom tačkom — FK/RLS)
    ide pojedinačno kroz stari put.
  - **Realtime** (`_rtZakaziObnovu`): `removeChannel` okida `CLOSED` na
    subscribe callback (provjereno u `static/libs/supabase.min.js`), a svaki
    `CLOSED` je zakazivao `sbStartRealtime` za 8 s — koji opet zatvara kanal.
    Izmjereno simulacijom nad stvarnim kodom: mrtva veza 10 min = 74 obnove
    (444 kanala); SPORA veza (prijava > 8 s) = kanal srušen prije prijave,
    realtime se NIKAD ne uspostavi. Sad: događaji starog kanala se ignorišu
    (`_onRtStatus(st, ch)`, odveži pa zatvori u `_sbRemoveRtChannels`), jedan
    tajmer, razmak 8 s → 2 min, na izmjereno mrtvoj vezi se čeka; periodični
    otkucaj ne ruši kanal u stanju `joining`. Rezultat: 74 → 1, spora veza se
    prijavi iz drugog pokušaja.
  - **Provjereno a NIJE bug**: auth nema `SIGNED_OUT` grane koja bi izbacila
    korisnika na login kad osvježavanje tokena padne na mreži (supabase-js
    mrežni pad refresh-a ponavlja, ne odjavljuje); 5xx sa HTML tijelom
    (gateway) postgrest-js vraća bez `code` → `_isNetworkErr` ga već tretira
    kao mrežu; SW/transport/karta su pokriveni u v1.8.8.
  - Test: `tests/js/server-komunikacija.test.js` (23) — svih 23 pada na starom
    kodu. `slab-signal.test.js` i `gps-bg-buffer.test.js` sandboxi dopunjeni.

- **Povratak istom trasom tokom snimanja vlake — bez petlje/kuke (v1.9.1)**:
  terenski screenshot: okret sa kolicima, par metara nazad pa opet naprijed →
  petlja od ~5 m na vlaci. Tačke povratka padaju par metara u STRANU od puta
  naprijed, pa povratak izgleda kao novi paralelan komad, a tačka na samom
  okretu daje bočnu kuku. **Ovo je svjesno odstupanje od ranijeg "snimanje se
  ne mijenja"** (komentar u `_vlakaProcessGpsPoint`, v3.120.0) — na eksplicitan
  zahtjev "što bliže realnom kretanju". Odluka NE gleda ugao zaokreta (to je i
  dalje odbijeno — pogađa pravu vratnju), nego POLOŽAJ prema već snimljenoj
  liniji: vlaka je geometrija puta, ponovni prolaz joj ne dodaje ništa.
  - `_vlRetraceTest`: tačka ≥ 2 m IZA vrha (duž linije) i unutar koridora w od
    linije se ne upisuje; linija čeka dok se vrh ne prođe. **Histereza**: ulaz
    traži 2 m, a dok povratak traje dovoljno je 0.3 m — bez nje kratak kosi
    segment same tačke okreta prekine povratak prerano i ostavi šiljak.
  - **w = 2 × tačnost, 6–9 m** (`_vlRetraceSirina`) — koridor od 6 m je u
    simulaciji ostavljao petlju u 10 % slučajeva (tačke povratka padnu van).
    Serpentina sa krakovima 12 m razmaka ostaje cijela.
  - **Sumnjiv vrh** (`_vlVrhSumnjiv`: kratak skok ≤ w sa zaokretom > 60°) —
    GPS na okretu zna skočiti i 6 m u stranu; takav vrh svojim kosim segmentom
    "zaklanja" liniju pa povratak izgleda kao da je ispred. Povratak se zato
    provjerava prema liniji bez njega, a na ulazu se skida (`_vlRetraceObreziVrh`).
    Na izlazu NAPRIJED `_vlRetraceSkiniSiljak` skida preostali šiljak — ali SAMO
    kad se izlazi preko vrha: kad se siđe sa SREDINE linije (> 2w od vrha), vrh je
    stvaran kraj hoda (prva verzija ga je skidala i gubila metre), pa se umjesto
    toga doda tačka NA liniji gdje se sišlo (nema tetive preko šume).
  - **Nikad ispod `_vlRetraceZastita`** — tačke prije ove sesije
    (`_vlSesijaPocetak`) i `junctionOnParent` spojevi krakova se ne skidaju;
    tačka sa oznakom `gap` se ne skida.
  - Za vrijeme povratka `_lastPtAcceptedAt` se osvježava (GPS radi) — inače bi
    izlaz javio lažan "GPS prekid". Poruka "Hodaš po već snimljenom dijelu" tek
    na 3. odbijen fiks (kratak okret ne treba poruku, a jedan odskok nije povratak).
  - Prva tačka poslije `vratiSeNaRoditelja` preskače ovu provjeru (ima svoj trim).
  - **Izmjereno** (stvarni `_vlakaProcessGpsPoint`, 100 GPS šumova ±1.2 m,
    povratak 5 m u stranu, stvarna trasa 70 m): staro petlja 100/100, dužina
    79–97 m; novo 0/100, 68–79 m. Pravo hodanje 60 m: 0 lažnih poruka.
  - **Zamka iz razvoja**: prva verzija je iz provjere izuzimala zadnji segment
    (protiv bočnog odskoka na vrhu) — prošla je jedan scenario, a pala na 6/40
    šumova; tek petlja kroz mnogo nasumičnih šumova je pokazala stvarnu stopu.
    Za GPS logiku jedan "lijep" scenario nije dokaz.
  - Test: `tests/js/vlaka-povratak.test.js` (13), uklj. 40 šumova, serpentinu,
    oštar ugao 90°, silazak sa sredine i nastavak postojeće vlake.

- **Modali tokom snimanja vlake — dizajn i pregled (v1.9.0)**: na zahtjev
  "unaprijedi modale tokom snimanja vlaka". Stanje je prvo snimljeno
  Playwright-om kroz cijeli tok (izbor vlake → izbor kraka → stabilizacija GPS-a
  → snimanje → pauza → krak → Završi → lager → "Šta dalje").
  - **Drugi red trake snimanja bio je ISPOD `#action-bar`-a** (`#rec-banner`
    `bottom:8px`, a `#action-bar` je `fixed` preko dna karte, z 1600): precizna
    tačka, slobodan pogled i nastavak kraka nisu se mogli dotaći — vidjela se
    samo obojena ivica. Sad `bottom: calc(var(--ab-h) + 8px)`, a `--ab-h` i
    `body.ab-on` puni `_abVisinaSync()` (iz `_updFabVisibility`, kroz rAF jer
    se sadržaj trake mijenja niže u funkciji). Dugmad koja `#action-bar` već
    ima (pauza, L/D krak, nazad, stop) nose `.rb-dup` i skrivaju se samo dok je
    `#action-bar` vidljiv — ID-jevi i handleri ostaju (kod ih i dalje puni).
  - Traka: oznaka stanja SNIMA/PAUZA (CSS, bez JS-a), boja vlake, **vrijeme
    snimanja bez pauza** (`_recSesijaMs` se sabira na ISTA tri mjesta kao
    `_dayActiveMs`: pauza, povratak na roditelja, stop), red objašnjenja pauze.
    Sporedna dugmad imaju natpis — i u stanjima koja mijenjaju `innerHTML`
    (`_precizReset/_precizTacka/_precizFinish/_precizCollect/_setFreeView`).
  - **Zajednički donji listovi** (`.rs-sheet` + `.rs-bg`, `_rsList(id, otvori)`
    — pozadina je obavezna, inače dodir pored ide na kartu): izbor kraka
    (pokazuje ime kraka koji će nastati — `_nextKrakNm`, ranije se broj saznavao
    tek poslije starta), lager (bio okvir na vrhu preko kontrola karte, bez
    pozadine, "Preskoči" je izlazio van okvira) i "Snimanje završeno" (sažetak:
    dužina/tačke/vrijeme iz `_recZadnja` koji `stopRec` pamti PRIJE reseta;
    lista po stablu, upravo snimljena istaknuta, "Gotovo").
  - **Lista vlaka po stablu** (`_vlRedoslijed`/`_vlCmpNm`: T1, T1.1, T1.2, T2,
    T10 — brojčano) u izboru vlake i u "Šta dalje"; nosi STVARNE indekse u
    `vlake[]`. Dugme "Idi" pokazuje šta će se desiti (`_vpickGoTekst`: `▶ T14`
    postojeća / `+ T14` nova).
  - **Toast ide iznad trake snimanja i otvorenog lista** (`_toastDno`) — "T1.1
    sačuvana lokalno…" je stajao preko liste "Šta dalje" i preko statistike.
  - Test: `tests/js/vlaka-snimanje-ui.test.js` (21, pada na starom kodu).

- **Offline karta: prazan rub dok se vuče + Doznaka offline (v1.8.9)**: na
  zahtjev "provjeri doznaka sekciju offline i prikaz sqlitedb/mbtiles karte (dok
  skrolam nema tileova na perifernim mjestima)".
  - **SQLite/MBTiles rub**: izmjereno Playwright-om nad stvarnim slojem (28 MB
    SQLiteDB → OPFS čitač, 4 MB → sql.js; CPU 4–6× usporen): tokom povlačenja
    rub koji ulazi u prikaz bio je u prosjeku 14–50 % popunjen, najgore 0 %, sve
    do puštanja prsta. Uzrok: `updateWhenIdle:true` (Leaflet traži pločice tek
    na `moveend`) i nijedna pločica van prikaza. Sad `_SQL_GRID_OPC`
    (`updateWhenIdle:false`, `updateInterval:150`) + `_sqlGridObruc`
    (`_getTiledPixelBounds` proširen za `_SQL_TILE_OBRUC` = 1 pločicu) na OBA
    sloja (`_sqlmapCreateLayerW`/`_sqlmapCreateLayerMain`) → 100 % tokom
    povlačenja. Online slojevi NISU dirani (mobilni podaci).
  - **Redoslijed čitanja** (`_tileUzmiSljedeci`/`_sqlTilePrio`): stari LIFO je
    unutar jednog `_update`-a čitao NAJDALJU pločicu prvu (Leaflet pravi
    zahtjeve od centra ka rubu). Sad se bira najbliža centru TRENUTNOG prikaza;
    uklonjena/zamijenjena pločica se ne čita (`null`, obećanje se razrješava);
    pločica van tekuće mreže ide na kraj ali se NE odbacuje — ako je Leaflet
    ponovo uvrsti, a završena je praznom, ostaje prazna zauvijek.
  - **`_sqlTileGotovo`**: Leaflet `done()` traži pločicu po KLJUČU, pa bi
    zakašnjeli odgovor proglasio "učitanom" NOVU (još praznu) pločicu na istom
    mjestu i sklonio roditeljsku zamjenu ispod nje.
  - **Zamka u test-fajlu**: pravi RMaps/MOBAC `info` čuva POHRANJENI (obrnuti)
    zum (`MAX(z), MIN(z)`), ne web zum — test-fajl sa web zumom u `info` daje
    "zoom 0–3" i praznu kartu na sql.js putu (OPFS čitač `info` ne čita).
  - **Doznaka — Supabase mrežnu grešku VRAĆA (`{error}`), ne baca**:
    `dozLoadLayers` je to čitao kao prazan odjel i ODMAH prepisivao offline
    keš (`_dozCacheLayers`) praznim nizovima. Dokazano u browseru na mrtvoj
    vezi: stari kod keš 3 zone → 0, novi čuva 3. Svaki `const { data } = await
    sb...` čiji rezultat ide u keš MORA provjeriti `error`.
  - `dozLoadOdjeli` prikazuje keš ODMAH (bilo 13,6 s "Učitavam..." na mrtvoj
    vezi, sad 23 ms), bez veze ne zove mrežu, a pad upita članstva više ne
    izbacuje odjele kolega iz keša.
  - GPS tačke odjela idu stranicama (`_dozUcitajTacke`, pomak = stvarno vraćeni
    redovi) — PostgREST max-rows (1000) je odsijecao NAJNOVIJE tačke.
  - `_dozPrimijeniRed`: zona koja čeka u redu ostaje vidljiva kad server vrati
    listu bez nje (slaba veza: čitanje prođe, upis ne), a offline obrisana ne
    vaskrsava. Direktan upis zone nosi klijentski UUID (`_dozUpisiZonu`, 23505 =
    uspjeh, 22P02 = ponovi bez ID-a) — bez njega je izgubljen odgovor + upis iz
    reda davao DUPLU zonu. Offline brisanje sklanja zonu sa karte i iz keša.
  - Brisanje odjela / dodavanje člana bez veze se ni ne počinju (brisanje je 4
    koraka — pad na pola ostavlja djelimično obrisan odjel).
  - Testovi: `tests/js/sqlmap-pan.test.js` (18), `tests/js/doznaka-offline.test.js`
    (28, 27 pada na starom kodu), `doznaka-panel.test.js` sandbox dopunjen.

- **Offline i slab signal — odluke prate IZMJERENO stanje veze (v1.8.8)**: na
  zahtjev "mora raditi offline i pri slabom signalu; online stavke neka rade
  kad signal dozvoli". Mjerenje iz v1.4.6 je do sada bilo SAMO prikaz — sve
  odluke su i dalje pitale `navigator.onLine`, koji na mrtvoj vezi laže `true`.
  Provjereno u pravom Chromium-u (Playwright, `page.route` koji VISI =
  mrtva veza uz onLine=true), staro naspram novog:
  - **Oporavak prekinutog snimanja se na mrtvoj vezi NIJE POJAVLJIVAO** (ni za
    80 s): `_crashCheck`, QR pojasevi i projekti sa šifrom su bili na KRAJU
    `sbInitData`, iza svih mrežnih učitavanja, a pad ijednog ih je preskakao.
    Sad idu čim su VLASTITE vlake učitane (ne prije — `_applyVlakeRows` gradi
    `vlake[]` iznova) i u `finally`. Mrtva veza: 18 s; OS-offline: odmah.
  - **Vrata transporta** (`setNetGate` u `reliable-fetch.js` ←
    `_netDozvoliZahtjev`): na izmjereno "nema" ili OS-offline Supabase poziv pada
    ODMAH, bez mreže. **Greška nosi ime `AbortError`** (tip `TypeError`, poruka sa
    "fetch") — supabase-js (postgrest) SAM ponavlja neuspio GET 3× (1+2+4 s)
    osim za AbortError; bez toga je svaki odbijeni poziv i dalje trajao ~7 s.
    Brzi neuspjeh se NE javlja posmatraču — inače bi osvježio "zadnji uzorak" i
    proba ne bi nikad došla na red.
  - **`_mrezaProbaj(traziDobru)`** — jedna odluka za sve: 'nema' → ne (osim
    probe), 'slaba' → lagano da / teško ne, 'dobra'/'nepoznato' → da.
    **Proba**: na 'nema' jednom u `_NET_PROBA_MS` (30 s) pusti se jedan pravi
    pokušaj, a njegov tok dobija prozor `_NET_PROZOR_MS` (20 s) da završi posao.
    `_mrezaStanje()` samo ČITA stanje (za poruke) — ne troši probu; pozivalac
    koji sam zove `_mrezaProbaj` pa odmah funkciju koja ga opet pita bi
    PRVU potrošio, a drugu odbio (zato red za sync pozivaoci zovu bez provjere —
    red sam odlučuje). `_mrezaSila()` = izričita radnja korisnika (Sync sad,
    odjava, preuzimanje, test veze) prolazi bez obzira na stanje.
  - **Proba MORA napraviti pravi zahtjev**: periodični otkucaj na 'nema' zove
    `_reloadCoreData()`. Bez toga se proba trošila na token/realtime koji
    često ne idu na mrežu — izmjereno: veza vraćena, prazan red, app to NIKAD
    ne primijeti (do isteka uzoraka od 10 min). Uspjeh poslije 'nema' briše
    stare kvarove (inače bi još 10 min bilo "slaba") i okida `_netVezaVracena`
    (red, osvježavanje, prazne pločice) — i bez `online` eventa.
  - **Red za sync**: mrežna greška VRAĆENA kao `{error}` sad prekida prolaz
    (ranije je išao na sljedeću stavku — N × 15 s na mrtvoj vezi); poslije pada
    `_SYNC_PAUZA_MS` (20 s) pauza sa JEDNIM odgođenim prolazom (doznaka ga zove
    na svaku GPS tačku); `_processOfflineQueue(true)` preskače pauzu.
    Fotografije (stotine KB) idu samo na dobroj vezi, i staju na prvom padu.
  - **Rok transporta je rok BEZ NAPRETKA**: slanje dobija +1 s po KB tijela
    (najviše 120 s), čitanje tijela navija rok na svaki komad, ukupno najviše
    5 min. Ranije veći upis (vlaka ~50 KB, foto) na ~1-2 KB/s nikad nije mogao
    stati u 15 s i ponavljao se zauvijek. Kvalitet se mjeri po `ttfb`, ne po
    ukupnom trajanju (velik uredan odgovor nije slaba veza).
  - **Karta**: pločica van keša na mrtvoj vezi je čekala ~17 s prazna; sad
    'nema' → roditelj/prazno odmah, 'slaba' → roditelj odmah pa prava pločica
    kad stigne; `_retryEmpty` ne troši pokušaje na mrtvu vezu.
  - **Service worker**: stranica/statički fajlovi su bili mreža-prvo BEZ roka;
    sad `_APP_ROK_MS` (3,5 s) pa keš, a mreža u pozadini osvježi keš.
  - Novi projekat na slaboj vezi ide lokalno odmah (ne čeka server do 15 s);
    prijava pada na keširani profil i kad mreža padne USRED prijave; profil
    terena bez mreže koristi preuzeti DEM (rani izlaz ga je sakrivao);
    preuzimanje terena na slaboj vezi pita.
  - Izmjereno (mrtva veza, 60 s): Supabase zahtjeva 8 → 3; OS-offline:
    40 → 0. Slaba veza (odgovor za 3 s): svih 11 poziva prolazi, stanje
    "slaba". Debug "Terenski rad" pokazuje da su online radnje PAUZIRANE i kad
    je sljedeća proba.
  - Testovi: `tests/js/slab-signal.test.js` (26), `reliable-fetch.test.js`
    (+4), `tile-bloburl.test.js` (+3). **Provjereno na starom kodu**: red šalje
    sve 3 stavke, oporavak izostaje uz pad mreže, SW ne odgovori ni za 4 s.

- **GeoPackage granica iz KML-a + tematska karta prilagođena "pravom" fajlu
  (v1.8.7)**: na zahtjev "napravi geopackage od granica taksacije 2021, uzmi
  GJ, gazdinsku klasu, odjel, odsjek, površinu iz poligona". Fajl se pravi
  VAN repoa (firmini podaci — ne commit-ovati): Python `shapely`/`pyproj`,
  površina u EPSG:3035 (jednaka površina), tabela `odsjeci(gj, odjel, odsjek,
  gazdinska_klasa, gk_grupa, povrsina_ha, ugrozenost, svzv, minirano,
  napomena)`, `MULTIPOLYGON` u 4326. KML je spoj više izvora sa RAZLIČITIM
  nazivima polja (`Gazdinsk_1`/`Gazdinskak`/`Gaz_klasa_`/`GK`,
  `Odsjek`/`ODSJEK`/`ODSJEK_ID`, odjel kao `12.000000000000000`) — uzima se
  prvo neprazno. Duplikati (isti WKT) i točke (mjerne x,y tačke, ne oznake)
  se izbacuju. Dijelovi bez naziva GJ su imenovani tek kad ih je korisnik
  potvrdio BOJAMA na karti (tekstualni opis "prema Cazinu / lijevo od ceste"
  je prvo dao pogrešno ime — pouka: za imenovanje područja tražiti potvrdu
  na karti, ne zaključivati iz opisa pravca): sjever = Baštra Ćorkovača,
  prema Cazinu = Gomila, jugozapadni blok = Risovac Krupa (zajedno sa
  imenovanim dijelom; u izvoru ima samo površinu, bez odjela i GK), Grmeč
  Jasenica istok. **Vojskove NEMA u ovom KML-u** (neobojeno područje u
  sredini). **Svaka GJ broji odjele od 1**, pa je broj odjela jedinstven samo
  UNUTAR GJ — odjel se nikad ne prikazuje/traži bez GJ. 5 poligona bez
  ikakvih atributa leži UNUTAR Grmeč Jasenice (7,7 km zajedničke granice) i
  pripada njoj.
  Izmjene u app-u koje je taj fajl otkrio:
  - **TEXT kolona je KATEGORIJA, ne brojčana tema** — gazdinska klasa ("4211")
    izgleda kao broj, pa je bila bojena gradijentom kao da je 4211 > 3211
    "više". `_gpkgParseBuf` čita deklarisane tipove iz `CREATE TABLE`; TEXT
    ide u `catCols` (kapa `_TEM_KAT_MAX_TXT` = 80, jer GK ima ~70 vrijednosti),
    nikad u `cols`.
  - **Zastavica sa jednom vrijednošću ("Da" / prazno) JESTE tema** (minirano,
    ŠVZV) — ali samo kad nije svaki red popunjen; `_TEM_ID_RE` (odjel, odsjek,
    napomena…) nikad nije tema — to su identifikatori.
  - **`povrsina_ha` iz fajla zamjenjuje računatu `__ha`** (`_TEM_POV_RE`) —
    u tabeli, zbirnom redu (Σ) i popupu (bez "≈", jer je upisana). Dvije
    kolone površine koje se razlikuju u drugoj decimali samo bune.
  - **Tabela 1600+ redova je trajala ~1 s** — izmjereno: filter/sort ~50 ms,
    ostatak je DOM. Sad se crta u komadima (`_TEM_TBL_KORAK` = 300,
    `insertAdjacentHTML` na skrol, `_temTblDodaj`/`_temTblNaSkrol`) → ~100 ms;
    Σ se i dalje računa nad SVIM filtriranim redovima. Sortiranje ide kroz
    JEDAN `Intl.Collator('bs',{numeric:true})` (novi po poređenju je skup),
    prazno uvijek zadnje, a izjednačenje se razbija po GJ → odjel → odsjek.
  - **Pregled teme sa mnogo kategorija** prikazuje 12 najvećih po površini +
    "još N — prikaži sve" (`_TEM_PG_MAX`, `_temPgSve`); dugi nazivi se lome u
    dva reda (`.rng` `overflow-wrap:anywhere`) umjesto "Nepoznata GJ …" šest
    puta jedno ispod drugog; udio ispod 0,5 % piše "<1%", ne "0%".
  - Zaglavlja kolona imaju ljudske nazive (`_TEM_NAZIVI`), popup piše
    "81e" (odjel + odsjek).
  - Fixture `tests/fixtures/tematska-mini.gpkg` ima i `gazdinska_klasa`
    (TEXT, 25 vrijednosti) i `minirano` — zaseban `random.Random`, pa stare
    vrijednosti/testovi nisu pomjereni. Test: `tests/js/tematska.test.js` (29).

- **Tabela atributa — filteri, zbirni red, površina, CSV za Excel (v1.8.6)**:
  na zahtjev "unaprijedi tabelu atributa". `_temTblRedovi(entry)` je JEDAN
  filter+sort (pretraga, čipovi klasa aktivne teme uklj. "bez podatka",
  "U prikazu karte" preko `map.getBounds()`) koji dijele prikaz I izvoz — CSV
  sadrži tačno ono što se vidi (ranije je izvozio SVE bez obzira na pretragu).
  Indeks reda ostaje ORIGINALNI (`r.i`) za klik → zoom.
  - **Kolona "Površina (ha)"** (`_TEM_HA_COL = '__ha'`, `_temTblVal`) računa se
    iz geometrije (`_temPovrsinaHa`), odmah iza odjel/GJ; `_temColLabel` je zna.
  - **Zbirni red** (`_temTblZbir`, sticky `tfoot`): površina se SABIRA (Σ),
    ostale brojčane kolone USREDNJAVAJU (ø) — zbir visine/zalihe po ha nema
    smisla. Računa se nad FILTRIRANIM redovima; kolona bez ijedne vrijednosti
    nema prosjek (ne 0).
  - **Decimale ujednačene po koloni** (`_temTblDec`, 0–2 prema podacima) i
    decimalni zarez — prije je ista kolona pokazivala "435" i "435.20". Prazno
    je "—", ne prazna ćelija.
  - **CSV: ";" + decimalni ZAREZ + BOM** (`_temTblCsv`) — tačka uz ";" Excel na
    bs/hr postavkama čita kao tekst ili datum. Puna preciznost (ranije
    `toFixed(2)`). Izvoz nudi Podijeli (`AndroidShare.shareFile`) ili Sačuvaj;
    `ShareBridge.guessMime` je dobio `.csv` → `text/csv` (**traži pun rebuild**).
  - **Izbor kolona se pamti kao SKRIVENE** (`tvlake_tem_tbl_skrivene`, po karti) —
    kolona koja se tek pojavi u novom fajlu je vidljiva, ne tiho izostavljena.
  - **Zamka: globalno `.lbl { display:block; margin… }`** (~linija 648). Ćelija
    `<td class="stick lbl">` je time postala blok i ispala iz tabele (sticky
    zbirni red se raspao); ista klasa u v1.8.5 pregledu teme je davala visoke
    redove. Nađeno mjerenjem `getComputedStyle` (`display:"block"` na td), ne
    nagađanjem. **Nove klase ne zvati `lbl`** — test to čuva.
  - Alatna traka se na telefonu lomi (pretraga preko cijele širine, dugmad
    ispod) — ranije je placeholder bio odsječen na "Pretraži a".
  - Test: `tests/js/tematska.test.js` (23, +8).

- **Tematska karta — pregled teme, kategorije, palete (v1.8.5)**: na zahtjev
  "unaprijedi tematska karta sekciju". Uz redizajn panela (kartica po karti,
  prekidač vidljivosti, akcije 2×2), dodano:
  - **Pregled teme** (`_temPregledHtml`/`_temStatistika`): po klasi broj
    odsjeka, površina i udio u ukupnoj površini, plus prosjek i prosjek
    PONDERISAN POVRŠINOM (mali odsjek sa ekstremnom vrijednošću inače vuče
    obični prosjek koliko i velik). Površina se računa iz geometrije
    (`_temPovrsinaHa`, sferna formula kao `turf.area`, rupe se oduzimaju,
    keš `f._ha`) — radi bez mreže i biblioteke; prikazuje se i u popupu.
  - **Kategorijske teme** (`entry.catCols`): pretežno tekstualna kolona sa
    2..`_TEM_KAT_MAX` (20) različitih vrijednosti (uređajni razred, vrsta…).
    Broj odjela ima stotine vrijednosti pa NIJE tema. Ručne boje se čuvaju PO
    VRIJEDNOSTI (`styles[col].catColors`), ne po poziciji — nova vrijednost u
    fajlu ne pomjera boje ostalih.
  - **Editor**: palete (`_TEM_PALETE`), ⇄ obrni, automatske klase (kvantili /
    jednaki intervali, 3–9) — sve puni draft, trajno tek na "Zapiši".
    `_temEdPovuci` čita DOM ali zadržava vrijednost iz drafta za polje kojeg
    nema — prva verzija je bez DOM-a pisala zadanu paletu preko drafta
    (uhvaćeno testom).
  - **Legenda** se dodirom skuplja u traku boja (`tvlake_tem_leg_skupljena`),
    ima red "bez podatka" kad ga ima, i ne propušta klik do karte
    (`L.DomEvent.disableClickPropagation`).
  - **Bug: odsjek bez vrijednosti bojio se kao NAJNIŽA klasa** —
    `Number(null) === 0`, pa je prazna zaliha postajala 0, upadala u prvu
    klasu i vukla minimum/kvantile na nulu. Sad sve ide kroz `_temNum`
    (prazno → NaN) i jedan klasifikator `_temKlasaIdx`/`_temBojaZa` koji
    dijele karta, legenda, pregled, popup i tabela atributa.
    `Number(f.attrs[...])` se ne smije vraćati (test to čuva).
  - Kvantili se dedupliciraju, pa zna biti manje granica nego boja —
    `_temKlaseOpis`/`_temDraftIz` prikazuju samo dostižne klase (editor je
    ranije dobijao 5 boja i 4 granice).
  - Test: `tests/js/tematska.test.js` (15) čita fixture
    `tests/fixtures/tematska-mini.gpkg` (30 odsjeka, generisan Python
    `sqlite3` — GP zaglavlje + WKB) STVARNIM MiniSqlite-om i `_gpkgParseBuf`.

- **Debug prikaz samo za admina (v1.8.4)**: na zahtjev "obriši debug kod
  korisnika, ostavi debug samo kod admina". DEBUG tab i stavka menija su već
  bili admin-only; ono što je curilo običnom korisniku: blok "🔬 Debug
  učitavanja pri ulazu" na ekranu Učitaj kartu (`_loadmapRenderStartupDiag`),
  tehnički zapis čitača `[ps=… tr=…]` i oznaka motora `[worker]` u statusu
  offline karte, i "⏱ Zadnje učitavanje trajalo…" poslije sporog restore-a.
  Sve je sad iza `isAdmin()`. **Dijagnostika se i dalje BILJEŽI**
  (`_mapLoadDiag`, `_debugUpsert`) — mijenja se samo ko je vidi, pa admin na
  istom uređaju i dalje ima trag. `sqlmapShowDebug`/`sqlmapDebugPro`/
  `sqlmapToggleLiveHud`/`_sqlmapTestTile` nemaju nijednog pozivaoca (a
  `#sqlmap-debug-out` ne postoji u markupu) — mrtav kod, korisniku nevidljiv,
  kandidat za brisanje. Novi prikaz koji je tehnička dijagnostika ide iza
  `isAdmin()`. Test: `tests/js/debug-samo-admin.test.js`.

- **SQLiteDB preko 20 MB "učitana a ne vidi se" — regex u template stringu
  (v1.8.3)**: karte veće od `_SQL_LARGE` (20 MB) idu kroz OPFS i vlastiti
  čitač `MiniSqlite`, koji živi UNUTAR `_SQL_WORKER_SRC = \`...\`` (worker kao
  string). **U template stringu je `\s` obično slovo `s`, `\(` je `(`, `\[` je
  `[`** — backslash tiho nestane. Tako je `split(/\s+/)` u workeru postao
  `split(/s+/)` (dijeli po slovu s), a `/primary\s+key\s*\(/` nikad nije
  pogodio. Nazivi kolona `x int`/`z int` se nisu svodili na `x`/`z`, SQLiteDB
  (RMaps/Locus/OruxMaps) se nije prepoznao i padao je na zadani `mbtiles` —
  pločice su se tražile po pogrešnim kolonama (zum "554–22" = x kolona), karta
  "učitana" a prazna. Male karte idu kroz `sql.js` (pravi SQL) pa su radile, što
  je grešku sakrivalo od jula (608a601). **Svaki regex UNUTAR `_SQL_WORKER_SRC`
  mora imati udvostručen backslash (`\\s`, `\\(`)**; `\x60` (backtick) je
  namjeran i ostaje. Test `tests/js/sqlmap-worker-src.test.js` izvršava izvor
  KAO VRIJEDNOST STRINGA (ne sirov tekst iz fajla — sirov tekst je zdrav, zato
  se greška nije vidjela u Node repro-u), traži svaki izgubljeni backslash i
  čita male SQLiteDB/MBTiles fajlove iz `tests/fixtures/`. **Fixture mora imati
  STVARNE koordinate** (BiH, z12 x≈2231): heuristika zum-pomaka za RMaps
  (`_zOff`) iz najvećeg x zaključuje zum, pa x=100 daje pogrešan zum.
  **Zamka u Playwright-u**: s pogrešnim formatom `_sqlmapMetaAutoZoom` dobije
  minzoom 555 i headless Chromium se sruši ("Target page... closed") — nije
  sandbox, nego ista greška.

- **Teren — redizajn + vozilo + dnevno svjetlo (v1.8.2)**: na zahtjev
  "unaprijedi teren, dizajn, pregled, dodaj nešto dobro". Pozicija je gore
  (odjel, GK Y/X kroz `_stpBroj` — WebView bez bs lokala daje "6,354,662",
  N.V., tačnost sa trakom u boji), brze radnje u mreži 3×2, a tri liste
  (tačke/tragovi/mjerenja) su jedna kartica sa tabovima (`_trnTab`,
  `tvlake_teren_tab`). Uz to:
  - **N.V. ide iz DEM-a** (`_trnNv` → `_nvDemSync`, isti izvor kao N.V. na
    karti), GPS visina samo kao "≈ … (GPS)" rezerva — Teren je do sada pisao
    sirovu GPS visinu iznad elipsoida (~45 m previše, v1.7.8). **Ponovno
    crtanje SAMO kad je pločica stvarno stigla** (`ok`) — neuspjeh se vraća
    odmah iz negativnog keša, pa bi bezuslovno crtanje vrtilo petlju.
  - **Svježina GPS-a je vidljiva** (`_trnFixRender`): ispod krošnji fiks zna
    stati minutama, a brojevi su izgledali tačno. Otkucaj od 5 s
    (`_trnTickStart`) osvježava svježinu, vezu/sync i sunce i kad GPS ćuti;
    sam se gasi kad Teren nije otvoren.
  - **Vozilo je OBIČNA TAČKA imena "Vozilo"** (`_TRN_VOZILO_NM`) — namjerno
    ne zaseban zapis: tačka već ima marker, offline čuvanje i navigaciju
    (`vodiMeDoTacke` + strelica na kompasu). Drugo označavanje je premješta
    (uz potvrdu), ne pravi duplikat.
  - **Dnevno svjetlo** (`_sunceVrijeme`/`_sunceDan`/`_sunceStanje`): algoritam
    "Almanac for Computers", potpuno offline; provjereno na Sarajevu 23.09.
    (06:34/18:44, odstupanje < 2 min). "Mrak" = kraj građanskog sumraka (96°).
  - **Lagano crtanje na GPS fiks**: `terenRender()` (onP) crta samo ono što
    zavisi od pozicije; `terenRender(true)` (otvaranje taba) i liste i učitane
    projekte. Red za sync se čita iz localStorage samo pri otvaranju i na
    otkucaj, ne na svaki fiks.
  - Lista tačaka je sortirana najbliže-prvo, dugmad nose STVARNI indeks u
    `_tacke` (v3.102.0 pravilo). Brisanje traga/mjerenja sa Terena ide kroz
    `_dlgConfirm` — `_msrAskDelete` otvara potvrdu sa KARTE koja je na Terenu
    bila sakrivena, a lista se crtala prije odgovora. Klik na mjerenje sa
    Terena samo ga prikaže (`terenZoomMsr`); `_msrRegZoom` otvara uređivanje.
  - `_terenUpdTragUI` je godinama tražio `#trn-trag-active` itd. kojih nije
    bilo u markupu — kartica "Snimanje traga" ih sad ima, pa taj postojeći
    poziv iz `fabSnimTrag`/`togTragPause` opet radi.
  - Test: `tests/js/teren.test.js`.

- **KML izvoz sa traga, uklonjeni "KML izvoz"/"Podijeli lokaciju", Stil linija
  sa pregledom (v1.8.1)**: na zahtjev. "⬆ KML izvoz" iz Menija je izvozio SAMO
  vlake kroz tekstualni modal (`#modal`, `showExport`/`dlKML`/`cpKML` —
  uklonjeno); `mkKML`/`kmlPreuzmi`/`kmlPodijeli`/`_shareKmlOrDownload` ostaju
  jer ih koriste drugi tokovi. Trag se sad izvozi sa SAMOG traga (kartica u
  Tragovima, popup na karti, Teren) kroz `_tragKmlMeni` → Podijeli
  (`_tragRegShare`, AndroidShare/Web Share) ili Sačuvaj .kml (`_tragKmlSacuvaj`).
  Trag bez imena je ranije davao fajl ".kml" i prazan `<name>` — sad oba idu
  kroz `_tragIme` (`_tragKmlIme` čisti znakove zabranjene u imenu fajla, čuva
  dijakritiku). Brisanje iz popupa ide kroz `_dlgConfirm`, ne native
  `confirm()`. **"Podijeli lokaciju" — uklonjen SAMO meni tok**
  (`showShareLocMenu`, action sheet, `_sharePoint`); Teren "Dijeli moje
  kretanje" (`terenTogShare`/`_startShareLive`) i PRIJEM lokacija kolega
  (`_onSharePoint` — stariji APK-ovi i dalje šalju `loc-point`) ostaju.
  **Stil linija**: pregled `_stilPregledSvg(ls)` je ČISTA funkcija stila (trag,
  mjerenje, vlaka, tačka) i koristi ISTE dash nizove kao karta (`'8 4'`/
  `'2 6'`) — test to čuva. **Klizač NE smije zvati `_stilRender()`** — ponovno
  crtanje panela usred povlačenja prekida dodir prsta; `_stilSet` za range
  osvježava samo broj i pregled. Test: `tests/js/stil-kml-meni.test.js`.

- **Štampa u APK-u nije radila UOPŠTE — pregled spreman za štampu (v1.8.0)**:
  Android WebView `window.print()` tiho ignoriše, a `MainActivity` nije imao
  print most. Sad `PrintBridge` (`AndroidPrint.print(ime, format)`) zove
  `PrintManager` nad `webView.createPrintDocumentAdapter` (štampač ili
  "Sačuvaj kao PDF"); webapp i dalje ide kroz `window.print()`. Drugi kvar
  starog toka: karta se na veličinu papira razvlačila TEK u trenutku štampe,
  Leaflet za to nije znao pa su pločice bile samo za ekran, a zum se
  zaokruživao na cijeli nivo (mjerilo nije bilo tačno). Novi tok
  (`stampaOtvori`, ulaz i dalje `showPrintModal` iz Menija): `body.stampa-on`,
  `#map` dobije TAČNU veličinu lista u CSS px (96 dpi → mm u CSS-u = mm na
  papiru) i samo se `transform: scale` umanji na ekranu — WYSIWYG, a Leaflet
  1.9 sam uračunava skaliranje kontejnera za povlačenje. Mjerilo je tačno jer
  je `zoomSnap` 0 dok je pregled otvoren (pinch zum isključen, mjerilo se bira
  dugmadima; sve se vraća u `_stpZatvoriInterno`). Naslov (odjel · G.J.,
  opcion) gore u sredini, legenda (opciona, stavke po izboru, boje vlaka/
  kraka iz stvarnih postavki) dolje desno, mjerilo + traka dolje lijevo,
  sjever gore lijevo — svi su `.stp-el` UNUTAR `#map`, pa ih nosi isto
  umanjenje i ista štampa. Android "Nazad" zatvara pregled (`history.
  pushState` + `popstate`, bez Java izmjene). Brojevi/datum se formatiraju
  ručno (`_stpBroj`/`_stpDatum`) — WebView bez bs lokala daje "10,000".
  **Zamka pri izmjeni**: marker za rez markupa mora biti PRVI sljedeći
  element — `<!-- SQLITEDB OFFLINE MAP MODAL -->` je ~33 000 linija niže i
  jedan `cut()` je obrisao pola fajla (uhvaćeno `git diff --stat`, vraćeno
  iz HEAD-a). **Traži pun rebuild** (mijenjan `.java`). Test:
  `tests/js/stampa.test.js`.

- **Doznaka — tragovi projektanata i pređena površina (v1.7.5)**: sve
  računice (karta, pojasevi, dužine, statistika, popup granice) idu kroz
  `_dozTragoviPoKorisniku()` — serverske tačke + MOJE neposlane iz
  `_DOZ_TRACK_BUF_KEY` (samo otvoreni odjel), dedup po vremenu u **ms** (server
  vraća `+00:00`, telefon `Z` — tekstualni dedup ih nije spajao), sortirano po
  vremenu. **Pokrivena površina je SPOJENA geometrija (`_dozPokrivenost`,
  `turf.union`), nikad zbir pojaseva** — pojas se pravi po segmentu traga, pa
  isti dio pređen dvaput davao je duplu površinu (izmjereno: 4.35 ha umjesto
  2.18 ha). Preklop dvojice projektanata se prikazuje zasebno. Karta se
  centrira samo pri otvaranju odjela (`_dozFitId`); tačka kolege iz realtime-a
  ide direktno u `_dozTracks` (bez ponovnog preuzimanja svih tačaka). Skupa
  geometrija je memoizovana po potpisu tragova; `_dozCheckBandCross` (GPS vrući
  put) računa najviše svakih 5 s. Test: `tests/js/doznaka-tragovi.test.js`.

- **Tastatura je prekrivala donje listove — adjustResize NE radi uz edge-to-edge
  (v1.7.3)**: terenski screenshot "Snimi vlaku" — polje za broj i dugme "Idi"
  ispod tastature. `android:windowSoftInputMode="adjustResize"` jeste u
  manifestu, ali ga Android IGNORIŠE čim je `setDecorFitsSystemWindows(false)`
  (API 30+) ili immersive `SYSTEM_UI_FLAG_FULLSCREEN` (starije) — a
  `MainActivity` radi oboje. WebView zato ostaje pune visine i SVE što je
  `position:fixed; bottom:0` (donji listovi, `_dlg` dijalozi, Snimi vlaku)
  završi ispod tastature. Popravka je na jednom mjestu, ne po elementu:
  WebView je u `FrameLayout` omotaču kojem `primijeniTastaturu()` postavlja
  donji padding = `WindowInsetsCompat.Type.ime()` — CSS viewport se skupi i
  fiksni elementi sami stanu iznad tastature. Za webapp isto radi
  `interactive-widget=resizes-content` u viewport meta (Chrome 108+ inače
  smanjuje samo VIZUELNI viewport). Treći sloj je `_tastaturaDoPolja()` —
  polje pri dnu dugog skrolabilnog modala se pomjeri u vidljivo tek kad se
  viewport stvarno smanjio. Audit sa prikazom od 400 px (simulirana otvorena
  tastatura): svih 16 fiksnih kontejnera sa poljem za unos dosežno. **Traži
  pun rebuild** (mijenjan `.java`). Test: `tests/js/tastatura.test.js`.
  **Ne vraćati `setContentView(webView)` direktno** — omotač je ono što nosi
  padding.

- **Jedan nezatvoren `<div>` sakrije sve što slijedi u markupu (v1.6.7)**: u
  v3.103.1 je iz `#layer-sheet` nestalo zatvaranje `#ls-pane-inst`. Browser to
  ne prijavljuje — svi elementi iza (`#dlg-sheet`/`#dlg-overlay` = SVI `_dlg`
  dijalozi, `#oznake-panel`, `#syncq-panel`, `#share-foto-dlg`, `#imv-modal`,
  `#foto-fullscreen`) postali su djeca skrivenog `#layer-sheet`-a i nisu se
  mogli prikazati dok panel podloga nije otvoren. Na terenu: "📁 i ✏ Nacrtaj
  vlaku ručno ne reaguju" (Nacrtaj prvo traži naziv kroz `_dlgPrompt`). Uzrok
  NIJE bio ni nevidljiv overlay (v3.119.1) ni z-index — nađen tek mjerenjem
  `parentElement` u pravom browser parseru. `tests/js/dom-struktura.test.js`
  sad provjerava saldo `<div>` u cijelom `<body>`; kod brisanja dijela markupa
  (npr. uklanjanje sekcije) pokrenuti ga prije commit-a.

- **`#oznake-panel` i `#layer-sheet` se nikad nisu zatvarali jedan drugog —
  prikazani ISTOVREMENO, jedan preko drugog (v1.5.0)**: terenska prijava
  (garbled, razjašnjena kroz `AskUserQuestion` i dva screenshot-a) — "fajl
  koji treba biti vidljiv odmah se vidi tek kad otvorim 📁 panel", pa potom
  screenshot koji pokazuje `#layer-sheet` (⛰ Slojevi karte, "🗺 Karte" pod-tab
  aktivan) i `#oznake-panel` ("📁 Prikazane oznake", 0 stavki) OBA prikazana
  odjednom, jedan preko drugog, uz opis "pojavi se [Oznake panel] jedino kad
  kliknem Karte iznad".
  - **Kod pregledan liniju po liniju prije zaključka** (nema pristupa uređaju
    za live repro): `_lsTab()`, `switchTab()` i `_openLayerSheet()` NIGDJE ne
    pozivaju `openOznakePanel()`, niti obrnuto — grep za `openOznakePanel(`
    pokazuje SAMO dva poziva (📁 dugme na karti, "≡ Prikazani slojevi i
    oznake" u Terenu), nijedan iz Slojeva karte. Ova dva bottom-sheet modala
    su potpuno NEZAVISNA i nikad se nisu zatvarala međusobno — isti obrazac
    kao dokumentovani osirotjeli `#dlg-overlay` (v3.119.1) i canvas-pane
    curenje (v1.4.8/v1.4.9): stanje jednog modala preživi prelazak na drugi,
    jer NIŠTA ga ne čisti.
  - **Redoslijed koji proizvodi bug**: korisnik otvori 📁 Oznake panel (ili
    preko dugmeta u Terenu), pa se — BEZ da klikne X — prebaci i otvori ⛰
    Slojeve karte. `_openLayerSheet()` samo doda SVOJ overlay/sheet preko
    postojećeg stanja; Oznake panel ostaje prikazan ISPOD (kasnije u DOM-u =
    viši z-index), pa korisnik vidi oba odjednom. Prije toga (dok je iza
    Oznake panela bio samo providan tamni `#oznake-bg`, bez drugog sheet-a
    za kontrast) je lako moglo izgledati kao da "fajl nije vidljiv" — tamna
    poluprovidna pozadina (`rgba(0,0,0,0.45)`) prekriva CIJELU kartu ispod
    zaboravljenog panela.
  - **Popravka**: `openOznakePanel()` i `_openLayerSheet()` sad na početku
    zovu jedan drugog "close" (`closeLayerSheet()`/`closeOznakePanel()`) —
    nikad dva nezavisna full-screen/bottom-sheet modala istovremeno vidljiva,
    bez obzira kojim redoslijedom korisnik dođe do njih.
  - Test: `tests/js/oznake-layersheet-stack.test.js` (3), nad STVARNIM kodom
    izvučenim iz `index.html` — provjereno da PADA na kodu prije ove izmjene.
  - **PRAVI uzrok kako je panel uopšte ostajao otvoren, potvrđen dokazom sa
    terena (v1.5.1)**: korisnik je poslao konzolni ispis vlastitog
    dijagnostičkog alata (nije dio ovog repozitorija — provjereno grep-om,
    string "klik-dijagnoza" ne postoji nigdje u kodu; vjerovatno bookmarklet/
    ekstenzija koja hvata `elementFromPoint` na svaki klik) koji je pokazao:
    klik na `#oznake-btn` je STIGAO DO `#oznake-bg` (`z-index:4499`,
    `position:fixed`, `pointer-events:auto`, `opacity:1`) UMJESTO do samog
    dugmeta. To je NEZAVISNA potvrda da je `#oznake-panel` bio otvoren u tom
    trenutku (njegov backdrop, po dizajnu, prekriva sve ispod SEBE — otud
    "fajl nije vidljiv" iz prve prijave), a mutual-close popravka gore ne
    objašnjava KAKO je panel uopšte ostao otvoren dok korisnik ne pokušava
    otvoriti Slojeve karte. Pravi propust: `switchTab()` NIJE zatvarao
    `#oznake-panel`/`#layer-sheet` pri promjeni taba — korisnik otvori 📁
    Oznake (npr. preko dugmeta u Terenu), pređe na drugi tab BEZ X-a, overlay
    ostaje `display:block` preko cijele app-e uklj. povratak na Kartu, gdje
    njegov backdrop guta SVAKI klik na `#map-ctrl-bar` (uklj. baš dugme koje
    bi ga trebalo zatvoriti/otvoriti — tap na bg samo zove `closeOznakePanel()`,
    ispravno ponašanje modala, ali korisnik to ne vidi kao "zatvaranje" nego
    kao "dugme ne radi").
  - Popravka: `switchTab(tab)` na početku (prije bilo čega drugog) zatvara oba
    overlay-a KAD SE TAB STVARNO MIJENJA (`tab !== prev`) — modal ne smije
    preživjeti navigaciju na drugi tab, bez obzira odakle je otvoren.
    `closeOznakePanel()`/`closeLayerSheet()` su usput dobili provjeru
    postojanja elementa (`if (el) el.style.display = ...`) umjesto golog
    `document.getElementById(...).style...` — sad se pozivaju iz `switchTab()`
    na SVAKU promjenu taba, uklj. prvi poziv iz `_startupRestore()`, pa
    nedostajući element (teorijski, ako DOM još nije potpuno parsiran) ne
    smije oboriti cijelu funkciju (isti princip kao "SVI paneli sa provjerom
    postojanja", v3.102.2).
  - 2 nova testa u `tests/js/oznake-layersheet-stack.test.js` (5 ukupno) —
    izvučen STVARNI `switchTab` (samo dio prije poziva na desetine drugih
    pomoćnih funkcija koje ne postoje u sandboxu, izrezano do reda
    `_activeTab = tab;`): promjena taba zatvara oba otvorena overlay-a; poziv
    sa ISTIM tabom (npr. redovno ponovno renderovanje) ih NE dira. Provjereno
    da PADA na v1.5.0 kodu (mutual-close bez switchTab zatvaranja).
  - **Ako se problem PONOVI i poslije ove izmjene**: znači da postoji i TREĆI
    način da se `#oznake-panel` prikaže bez prolaska kroz `openOznakePanel()`
    (npr. direktno postavljanje `style.display` negdje drugo) — sljedeći
    korak bi bio grep za `oznake-panel.*display\s*=\s*.block` da se nađe to
    treće mjesto, ne dalje nagađanje o `_lsTab`/`switchTab`.

- **Osirotjeli `#dlg-overlay` — dugme "ne reaguje NIGDJE", bez ijedne JS
  greške (v3.119.1)**: terenska prijava "Nacrtaj vlaku ručno ne radi, ne
  može se kliknuti" — potvrđeno kroz `AskUserQuestion` da je problem baš
  DUGME, na APK-u, i da se pri tapu ne mijenja NI BOJA dugmeta (CSS `:active`
  ne opali) — što znači da dodir NE STIŽE do dugmeta, nije JS logika unutar
  `startManualVlakaDraw` (ta bi i dalje dala `:active` feedback prije bilo
  kakvog ranog `return`-a).
  - Uzrok pronađen statičkom analizom (nema pristupa uređaju za live repro):
    `#dlg-overlay` je providan sloj PREKO CIJELOG EKRANA (`z-index:999900`,
    veći od svih ostalih modala — namjerno, vidi komentar uz sam element) koji
    NAMJERNO hvata svaki dodir dok je bilo koji dijalog (`_dlgPrompt`/
    `_dlgConfirm`/...) otvoren — ovo je ISPRAVNO ponašanje, sprječava da klik
    "procuri" na ono ispod dijaloga. Problem je bio KAKO se sklanja:
    `_dlgClose()` je sklanjao overlay golim `setTimeout(...,270)` DOK sheet
    (donji list) klizi dole svojom CSS tranzicijom — a `display:none/block`
    NIJE animatable pa je overlay morao čekati baš taj nagađani tajmer.
  - **Ako WebView bude PAUZIRAN baš u tom prozoru** (dolazni poziv, prelazak
    na drugu app, gašenje ekrana — sve uobičajeno na terenu) — taj tajmer zna
    kasniti ili se izgubiti, a overlay ostaje TRAJNO `'show'`: hvata svaki
    dodir na CIJELOJ aplikaciji (ne samo jedno dugme), dok ispod izgleda
    naizgled normalno — `rgba(0,0,0,0.3)` zatamnjenje + blur se lako ne
    primijeti na jakom terenskom suncu. Rezultat izgleda TAČNO kao "ništa ne
    reaguje, nigdje, bez greške u konzoli", jer JS strana savršeno radi —
    klik prosto nikad ne stigne do bilo kojeg dugmeta ispod overlay-a.
  - **Dva sloja odbrane, ne jedan**:
    1. `_dlgClose()` sad sklanja overlay na STVARAN kraj tranzicije
       (`transitionend`), sa 400ms rezervnim `setTimeout`-om ako
       `transitionend` nikad ne opali (npr. `prefers-reduced-motion`
       isključuje CSS tranzicije pa event ne postoji). `done` brana štiti od
       dvostrukog poziva ako oba puta okinu.
    2. `_dlgHealOrphanedOverlay()`, pozvano iz `visibilitychange('visible')`
       (isto mjesto gdje se već nadoknađuje GPS bafer/sync poslije povratka
       iz pozadine) — SAMOISSCJELJENJE za slučaj da OBA mehanizma iz (1)
       ipak izgube poziv. Provjerava `_dlgResolve` (globalna promjenljiva,
       postavljena SAMO dok se stvarno čeka odgovor na otvoren dijalog): ako
       je `null` (dijalog je već "logički" zatvoren) a overlay je i dalje
       `'show'`, to je siguran znak osirotjelog stanja — prisilno se sklanja.
       NE dira overlay kad je `_dlgResolve` postavljen (korisnik ima
       LEGITIMNO otvoren dijalog na koji treba odgovoriti, npr. otvorio
       dijalog pa prebacio app, vraća se da odgovori) — inače bi ovo
       samoisscjeljenje zatvorilo tuđi, još aktivan dijalog ispod korisnika.
  - **Praktičan trenutan lijek dok fix ne stigne na uređaj**: potpuno
    zatvoriti app (izvući iz recent apps, ne samo minimizovati) i ponovo
    otvoriti — svježi JS kontekst nema osirotjelo stanje. Ako se problem
    PONOVI i poslije potpunog restarta, uzrok je NEGDJE DRUGDJE (ovo nije
    jedini mogući uzrok "dugme ne reaguje") i treba dalja dijagnoza.
  - 9 novih testova u `tests/js/dlg-overlay.test.js` — pokrivaju sva četiri
    ishoda `_dlgClose` (transitionend prije/umjesto rezerve, listener se ne
    curi) i `_dlgHealOrphanedOverlay` (osirotjeli slučaj se ispravlja,
    LEGITIMNO otvoren dijalog se NE dira, nedostajući element ne baca).
- **Tanka siva linija na granici pločica — WMS TILING SEAM na EFFIS sloju,
  ne baza karte** (v3.111.8): poslije v3.111.7 (koje je uklonilo DEBELE
  slomljene-slike linije) korisnik je i dalje prijavio TANJU sivu liniju.
  Umjesto da se nagađa peti put, korisnik je zamoljen da ISKLJUČI dodatne
  slojeve jedan po jedan — gašenje "Opožarene površine"/"Indeks opasnosti"
  (`_OVL.fwi`/`_OVL.opozareno`, oba idu na `maps.effis.emergency.copernicus.eu`)
  je linije ODMAH uklonilo. Ovo je DIREKTAN, empirijski dokaz izvora, ne
  Playwright pretpostavka — obje su OPCIONE, PODRAZUMIJEVANO ISKLJUČENE
  overlay kartice (`_ovlState.fwi/opozareno = false`), pa je "sve linije
  nestaju kad ih isključiš" bio i validan trenutni workaround.
  Uzrok: EFFIS/GWIS (GeoServer-baziran) renderuje SVAKU WMS GetMap pločicu
  NEZAVISNO — stilizovani (bojom klasifikovani) slojevi kao FWI ili konture
  opožarenih površina imaju anti-aliasing na ivici koji se ne poklapa sa
  susjednom, nezavisno renderovanom pločicom, čak i uz `transparent:true`.
  Pokušana popravka: dodat `tiled:true` u WMS parametre za oba sloja —
  GeoServer-ov standardni signal serveru da renderuje sa ISTIM tile-grid
  poravnanjem koje traži klijent (isti obrazac kao GeoServer WMS-C/gutter
  podešavanja). Nije bilo moguće potvrditi na stvarnom EFFIS serveru iz
  sandboxa — ako ni ovo ne pomogne, ostavljanje ova dva prekidača isključenim
  (već podrazumijevano stanje) je legitiman trajni workaround, jer izohipse/
  baza karte/ostali slojevi NISU pogođeni.
  poslije PRVOG reload-a** (v3.111.4): korisnik je tri puta zaredom prijavio
  ISTI render-bug (mreža linija na karti) poslije tri različite popravke
  (v3.111.1/v3.111.2/v3.111.3), svaki put "opet isto"/"i dalje ima" — iako je
  treća popravka (v3.111.3) provjereno bila ISPRAVNA i live na GitHub Pages
  (potvrđeno preko `actions_list`/`list_workflow_runs`: deploy je uspješno
  završen za tačan commit koji korisnik testira). Uzrok NIJE bio u popravci
  nego u SW auto-update mehanizmu: `sw-reloaded` je bio boolean koji se
  postavi na `'1'` NAKON PRVOG `controllerchange` i nikad se ne resetuje u
  toj sesiji taba — svaki SLJEDEĆI `controllerchange` (a njih ima tačno
  onoliko koliko je verzija objavljeno dok je tab otvoren) je tiho preskočen.
  Service worker ISPOD je i dalje uredno napredovao na najnoviju verziju, ali
  stranica U MEMORIJI (HTML/CSS/JS) je ostajala zaglavljena na verziji iz
  PRVOG reload-a — bez ijednog vidljivog znaka da postoji razlika, jer
  `showUpdateToast()` iskoči SAMO dok traje snimanje (GPS/trag/doznaka), ne i
  u ovom "tihom" putu. Rezultat: korisnik koji drži tab otvoren cijeli dan
  dok stižu popravke ostaje zauvijek jednu (ili više) verziju iza, i svaki
  test ispada "nije popravljeno" bez obzira koliko puta se stvarno popravi.
  Riješeno zamjenom booleana VREMENSKIM pragom (`sw-reloaded-at`, 5s) —
  sprječava pravu petlju (dva reload-a odmah jedan za drugim), ali dozvoljava
  SVAKI sljedeći reload kad su verzije razmaknute minutama/satima, što je
  stvarni obrazac rada na ovom projektu (više popravki u istoj sesiji).
  **Pouka**: kad se ista prijava ponovi i poslije popravke koja djeluje
  ispravno u kodu, PRIJE nagađanja o kodu provjeriti da li je popravka uopšte
  STIGLA do korisnika — `mcp__github__actions_list` (`list_workflow_runs` za
  `deploy.yml`) potvrđuje da li je deploy za taj tačan commit uspio, a ako
  jeste, sljedeća sumnja ide na SW/keš isporuku na klijentu, ne na sadržaj
  popravke.
- **Vidljiva mreža/šahovska tabla preko CIJELE karte, na SVAKOJ podlozi**
  (v3.111.2 → pravi uzrok nađen u v3.111.3): korisnik je prijavio linije "kao
  ispisani meridijani" — pravilna mreža vodoravnih i uspravnih linija preko
  cijelog ekrana, na SVIM podlogama UKLJUČUJUĆI offline SQLite/MBTiles karte
  (dakle nije mogao biti nijedan mrežni/WMS sloj — zajednički imenilac je bio
  LEAFLET-OV TILE RENDERING SAM PO SEBI, ne izvor pločica).
  - **v3.111.2 (NEDOVOLJNO)**: uklonjen `.leaflet-tile { image-rendering:
    pixelated }` — razumna prva pretpostavka (isključuje browser-ovo glačanje
    između pločica), ali korisnik je poslao screenshot i prijavio "opet isto"
    — mreža je i dalje bila tu.
  - **v3.111.3 (POTVRĐEN pravi uzrok)**: umjesto nagađanja treći put,
    napravljena je IZOLOVANA Playwright reprodukcija — lokalni Leaflet
    (postojeći `static/libs/leaflet.min.js`, isti fajl kao APK fallback) +
    stvarni `makeCachedTileLayer` izvučen iz `index.html` + stvarne CSS
    definicije, sa dvobojnim (crvena/plava) lažnim pločicama preko lokalnog
    HTTP servera i magenta pozadinom iza tile-pane (da se BILO KAKAV razmak
    vidi eksplicitno) — mjereno piksel-po-piksel dekodiranjem PNG-a (ne
    okom po screenshotu, koji chat-alat sam skalira i može UNIJETI lažne
    linije kompresijom/resize-om). Rezultat: 45 magenta piksela tačno na
    granici dvije pločice kad `.leaflet-tile-container` I `.leaflet-tile-pane`
    oba nose `will-change: transform` — svaka pločica se promoviše u ZASEBAN
    compositor layer, i bilinearno uzorkovanje na ivici te teksture pokupi
    providnu/pozadinsku boju umjesto susjedne pločice. Uklanjanjem
    `will-change` SA TA DVA SELEKTORA (ne i sa `.leaflet-map-pane`/
    `.leaflet-proxy`/`.leaflet-zoom-animated`, koji ostaju GPU-ubrzani za
    glatko panovanje/zumiranje) nestaje 0/9625 piksela na granici u istom
    testu, potvrđeno na DPR 1/2.75/3 i poslije simuliranog panovanja.
  - Pouka za sljedeći put: kad se render-bug ne da lako dijagnosticirati
    pogledom, a postoji LOKALNA kopija biblioteke (vidi `static/libs/`),
    napraviti izolovanu Playwright reprodukciju sa lažnim (kontrastnim)
    pločicama i PIKSELIMA, ne nagađati redom koji CSS red "izgleda sumnjivo"
    — druga pretpostavka (v3.111.2) je bila stvarna ali NEDOVOLJNA promjena,
    i bez piksel-tačne provjere bi treći pokušaj opet bio nagađanje.
  - **v3.111.4 (deploy provjeren, ali korisnik i dalje "opet isto")**: prije
    daljeg nagađanja provjereno preko `mcp__github__actions_list`
    (`list_workflow_runs` za `deploy.yml`) da je deploy za v3.111.3 stvarno
    uspio i da korisnik (potvrđeno preko broja verzije u Meniju) STVARNO
    gleda tu verziju — dakle popravka sa v3.111.3 JESTE live, a linije SU I
    DALJE tu. Ovo je važno razlikovati od ranijih "opet isto" javljanja gdje
    je uzrok bio isporuka (v. zamku "Više verzija zaredom u istoj kartici"
    gore), ne sadržaj popravke.
  - **v3.111.5 (i dalje NEPOTVRĐENO na stvarnom uređaju)**: pošto je izolovana
    Playwright reprodukcija (softverski renderovan Chromium bez pravog GPU-a)
    potvrdila da je `will-change` mehanizam uklonjen, a stvarni Android
    telefon i dalje pokazuje mrežu, zaključak je da REALAN GPU/drajver ima
    DODATNI ili DRUGAČIJI mehanizam koji sandbox ne može reprodukovati.
    Dodano: `backface-visibility:hidden` uklonjen i sa `.leaflet-tile` (i on
    je, nezavisno od will-change, poznat kao trigger za promociju u zaseban
    compositor layer na nekim GPU-ima), plus `outline:1px solid transparent`
    — poseban, dobro dokumentovan trik iz Leaflet zajednice (GitHub issue
    #3575) za hairline razmake koji dolaze od Blink layout sub-piksel
    zaokruživanja, DRUGAČIJI mehanizam od GPU compositor-slojeva riješenog u
    v3.111.3. Isključeno testom da GOOGLE MAPS na ISTOM telefonu NEMA ovaj
    problem — dakle nije hardver/ekran/OS-podešavanje, nego nešto specifično
    za Leaflet-ov raster-tile pristup (Google Maps koristi WebGL/vektorske
    pločice, ne DOM `<img>` rastere). Ako i OVO ne pomogne, sljedeći korak
    nije još jedna CSS pretpostavka nego drugačija dijagnostika (npr. screen
    recording sa terena, ili razmatranje da se ukloni blob-URL pristup u
    `createTile` u korist direktnog `img.src = url`, jer blob: URL-ovi na
    nekim Android Chrome verzijama dobijaju vlastitu compositor promociju
    NEZAVISNO od CSS-a, što bi objasnilo zašto sandbox (koji ne pravi tu
    promociju) ne vidi bug koji stvaran telefon vidi).
  - **v3.111.6 (drugačiji mehanizam, ne još jedna CSS pretpostavka)**: v3.111.5
    NIJE pomogao ("i dalje isto") — screenshot je i dalje pokazivao MALE
    "slomljene slike" ikonice (sivi kvadrat sa oblakom/planinom) u istim
    relativnim pozicijama kao u PRETHODNOM screenshotu, dosljedno kroz više
    javljanja. To je bio trag da problem NIJE kozmetički CSS razmak nego
    STVARNI gubitak sadržaja pločice. Uzrok pronađen u `createTile`: sve tri
    grane (mrežni uspjeh, keš pogodak, zamućeni roditelj-fallback) su zvale
    `URL.revokeObjectURL(u)` ODMAH na `img.onload` — razumno na prvi pogled
    ("slika je gotova"), ali Leaflet REUSE-uje `<img>` tile elemente
    (`keepBuffer`, zoom in pa out — vidi napomenu u kodu), pa prikazana
    pločica ostaje u DOM-u i van ekrana. Ako mobilni browser pod pritiskom
    memorije (uobičajeno na telefonu, rijetko na desktopu sa mnogo RAM-a)
    odluči da ODBACI dekodiranu bitmapu i kasnije je PONOVO dekodira iz
    `src`-a (npr. kad se pločica vrati u vidno polje ili promoviše u novi
    compositor layer), a blob URL je već revoke-ovan, dekodiranje TRAJNO
    puca — otud slomljena ikonica, i to specifično SPORADIČNO (zavisi koje
    su pločice trenutno van ekrana kad memorija zafali), što objašnjava zašto
    su iste ikonice viđene u istim OKVIRNIM pozicijama kroz više javljanja.
    Ovo je i objasnilo zašto NIJEDNA CSS izmjena (v3.111.2/.3/.5) nije
    pomogla — uzrok nije bio kompozitorski razmak nego stvaran gubitak
    slikovnih podataka. Riješeno: blob URL se čuva na `img._blobUrl` i
    revoke-uje se TEK na `tileunload` (kad Leaflet stvarno napusti pločicu,
    van `keepBuffer` opsega) ili kad se ISTOM img elementu dodijeli NOVI blob
    (retry), preko `setSrc()` helpera — nikad prije. Test:
    `tests/js/tile-bloburl.test.js`, izvlači stvarni `makeCachedTileLayer` i
    provjerava da revoke NIKAD ne prethodi tileunload-u/zamjeni, i da retry
    ne curi memoriju (stari blob se ipak revoke-uje, samo kasnije).
    **Zamka pri pisanju OVOG testa**: testovi mutiraju STVARNE Node globals
    (`global.URL`/`fetch`/`caches`/`document`) jer je to ono što
    `makeCachedTileLayer` referencira — obrazac "pokreni sve testove pa čekaj
    na kraju" (koji koriste drugi test fajlovi sa `new Function` sandbox-om
    za PRAVU izolaciju) bi ovdje značio da kasniji test svojim `makeEnv()`
    pozivom prepiše globals dok je raniji test još u letu — testovi ovdje
    zato idu striktno redom, svaki čeka svoj kraj prije sljedećeg.
- **Odgovor 200 OK koji NIJE slika = slomljena pločica = siva MREŽA preko
  karte** (v3.111.7 — konačan uzrok mreže linija, poslije pet promašenih
  pokušaja): ključni trag je bio POLOŽAJ malih "slomljena slika" ikonica na
  korisnikovim screenshot-ovima — one su tačno u GORNJEM LIJEVOM UGLU svake
  ćelije mreže, a razmak ćelija je (uz DPR uređaja) tačno 256 CSS px. Dakle
  linije NISU spojevi pločica podloge (kako su pretpostavljale sve CSS
  popravke v3.111.2/.3/.5), nego IVICE SLOMLJENIH SLIKA jednog sloja PREKO
  karte: browser za `<img>` čiji se sadržaj ne može dekodirati crta ikonu
  slomljene slike u gornjem lijevom uglu i vidljivu kutiju — 256px do 256px
  = mreža preko cijelog ekrana. Zato se vidjelo na SVAKOJ podlozi (uklj.
  offline MBTiles) — jer je krivac bio OVERLAY iznad njih, a ne podloga.
  - Uzrok u `createTile`: svaki `r.ok` odgovor je tretiran kao slika. WMS
    server sa POGREŠNIM imenom sloja/endpointom klasično vraća **200 OK sa
    XML ServiceException** (ne 404!) — a EFFIS (`_OVL.fwi`/`_OVL.opozareno`)
    i WorldCover su upravo takvi, NIKAD PROVJERENI endpointi (CLAUDE.md to
    izričito piše od v3.103.0). Taj XML je pretvaran u blob, upisivan u KEŠ
    i dodjeljivan `img.src` → slomljena slika po pločici, i to TRAJNO jer se
    otrovan zapis servirao iz keša i offline. `_ovlState` se čuva u
    localStorage i vraća pri svakom pokretanju → problem "uvijek tu".
  - Popravka: `jeSlika(r)` provjerava `Content-Type` prije nego odgovor
    postane slika (prazan CT se DOPUŠTA — neki tile serveri ga ne šalju, a
    pogrešan sadržaj u praksi uvijek dolazi kao text/xml ili text/html);
    ne-slika se ne kešira i ne postaje `img.src`. Keš se usput ČISTI: zapis
    koji nije slika se briše pri prvom nailasku (otrovani zapisi upisani
    starijim verzijama nestaju sami).
  - Uz to: `_wbTileLayer` (Vremenska traka) je konstruisan sa PRAZNIM URL
    predloškom dok korisnik ne izabere datum — `fetch('')` dohvata SAMU
    STRANICU (HTML, 200 OK!), što bi kroz isti put dalo istu slomljenu
    mrežu. Sad `createTile` odmah odustane ako je URL prazan.
  - **Pouka**: kad se render-bug opire CSS popravkama, pogledati DA LI ima
    ikonica slomljene slike i GDJE su — položaj (gornji lijevi ugao ćelije)
    i razmak (256 CSS px) odmah razlikuju "spoj pločica" od "pločica čiji
    sadržaj nije slika". I: nikad ne pretpostaviti da je `r.ok` ⇒ slika.
  - Test: `tests/js/tile-bloburl.test.js` (XML/HTML odgovor se odbija, prazan
    Content-Type se dopušta, otrovan keš zapis se briše, prazan URL ne dira
    mrežu).
- **"Script error." bez linije/poruke = maskirana cross-origin greška**
  (v3.111.1): korisnik je na webapp-u (browseru) prijavio crveni baner "JS
  GREŠKA: Script error. (linija 0)" odmah pri otvaranju. `window.onerror`
  prima `message='Script error.'` i `lineno=0` (bez pravog fajla/linije/poruke)
  kad greška nastane UNUTAR `<script src="...">` sa DRUGOG porijekla
  (cdnjs.cloudflare.com/cdn.jsdelivr.net za Leaflet/proj4/Turf/Supabase/
  Shapefile) BEZ `crossorigin="anonymous"` atributa — ovo je namjerno
  sigurnosno ponašanje browsera (sprječava curenje sadržaja tuđeg skripta), ne
  bug u app-u. Postojeći `_libErr`/`onerror="..."` na tim `<script>` tagovima
  hvata samo MREŽNI neuspjeh učitavanja (404, prekinuta konekcija) i tad pada
  na lokalni `appassets.androidplatform.net` fallback (radi SAMO u APK-u, ne
  na webapp-u) — ne hvata grešku KOJA SE DESI DOK se već preuzeta biblioteka
  izvršava (npr. djelimično/oštećeno preuzimanje na slaboj vezi koje browser
  ipak tretira kao "uspješno učitano"). Ta druga vrsta greške ide na
  `window.onerror`, i bez `crossorigin` atributa detalji su POTPUNO skriveni —
  ni iz konzole na terenu se ne bi vidjelo ništa korisno. Dodano: svih 5 CDN
  `<script>` tagova sada ima `crossorigin="anonymous"` (cdnjs/jsdelivr su
  standardni javni CDN-ovi dizajnirani baš za ovo, isti obrazac kao SRI —
  siguran, dobro dokumentovan zahtjev, za razliku od institucionalnih API-ja
  poput FIRMS/GFW/EFFIS koji NISU pravljeni za proizvoljno cross-origin
  učitavanje) — sljedeći put će `window.onerror` dobiti STVARNU poruku/liniju.
  `window.onerror` handler uz to sad prepoznaje baš OVAJ obrazac
  (`m==='Script error.' && !l`) i dodaje kratko objašnjenje ("vjerovatno
  prekinuto učitavanje eksterne biblioteke... Osvježi stranicu") umjesto da
  ostavi korisnika sa neupotrebljivim sirovim tekstom — isti princip kao
  `_poziGreskaTxt` za mrežne greške u Požarima. Nije bilo moguće reproducirati
  iz sandboxa (ni CDN ni `appassets.androidplatform.net` nisu dostižni odavde,
  Playwright reprodukcija je pokazala SAMO artefakte sandbox mrežnog
  ograničenja, ne stvaran uzrok) — ako se ponovi, sljedeći baner će reći
  TAČNO koja biblioteka i koja linija.
  - **v3.112.1**: korisnik je ponovo prijavio isti baner i isključio VPN da
    testira — desilo se opet, pa VPN NIJE (jedini) uzrok. Na eksplicitan
    zahtjev ("neka bude u konzoli a ne ovdje") crveni baner preko cijelog
    ekrana je uklonjen — `window.onerror` sad samo zove `console.error(...)`
    (ista poruka/objašnjenje, samo bez UI prekida). Terenski test na uređaju
    bez pristupa DevTools-u ovo neće moći vidjeti, ali korisnik je eksplicitno
    tražio da mu prestane smetati u polju; dijagnoza ostaje moguća naknadno
    preko USB debugginga ili `remote://inspect` ako se ponovi.
- **Android WebView nema `window.Notification`** (v3.107.1): korisnik je na
  STVARNOM telefonu, pri uključivanju "Javi mi kad se pojavi nov požar", dobio
  "Ovaj uređaj ne podržava obavještenja". Uzrok: `'Notification' in window`
  je `false` na mnogim OEM WebView verzijama — JS Notifications API (`new
  Notification(...)`) tu jednostavno nije implementiran, ISTA zamka koja je
  već davno riješena za GPS snimanje (`GpsService` u Javi koristi
  `NotificationManager` direktno, ne ide kroz `window.Notification`). Rasterski
  reflex "znači notifikacije ne rade u WebView-u" bio bi pogrešan — Android
  sasvim normalno prikazuje prave notifikacije, samo ne kroz TAJ JS API.
  Rješenje je isti obrazac kao `AndroidGps`/`AndroidNet`: nova native klasa
  `MainActivity.AppNotifBridge` (`webView.addJavascriptInterface(...,
  "AndroidNotif")`) sa `NotificationManagerCompat` + vlastitim kanalom
  (`IMPORTANCE_HIGH`, za razliku od GPS-ovog `IMPORTANCE_LOW` — upozorenje na
  požar MORA upasti u oči, GPS snimanje je namjerno tiho). JS strana
  (`_poziNotifNativnoDostupan`/`_poziNotifToggle`/`_poziNotifProvjeri`) prvo
  proba `AndroidNotif.show(naslov, tijelo)`, i SAMO ako mosta nema (webapp na
  GitHub Pages) pada na stari `window.Notification` put. `POST_NOTIFICATIONS`
  dozvola se već traži pri prvom pokretanju app-a (`requestPermissions()`),
  pa native put ne mora ništa dodatno pitati. **Traži pun rebuild u Android
  Studiju** (mijenjan `.java`). Test: `tests/js/pozari.test.js` (mock
  `AndroidNotif`, provjera da web `Notification`/service worker put NIJE
  dotaknut kad je native dostupan — SW poziv namjerno baca u testu ako se
  ipak pozove).


- **WebView JS dijalozi**: `MainActivity` ima override za `onJsAlert` i
  `onJsConfirm` (naslov = ime app-a). `onJsPrompt` NIJE override-ovan — za
  unos teksta koristi postojeći `_dlgPrompt`/`_dlgConfirm` (HTML dijalozi u
  index.html), ne native `prompt()`.
- **`WebView.onPause()` pauzira geolocation** — `MainActivity.onPause()` ga
  namjerno PRESKAČE dok traje snimanje (`isRecordingActive` preko GpsBridge).
  Ne "popravljati" to nazad; bez toga pozadinsko snimanje umire.
- **`LOAD_CACHE_ELSE_NETWORK` nikad ne koristiti** — servira ustajale Supabase
  odgovore i offline i online. Cache mode je `LOAD_DEFAULT` + Supabase klijent
  ima `cache:'no-store'` fetch. Ne dirati ni jedno ni drugo.
- **Pokretanje je OFFLINE-FIRST — nikad ne čekati mrežu da se odluči šta
  prikazati** (v3.100.0). Ovo je najčešće prijavljivan bug s terena, vraćao se
  u više oblika: login ekran preko uredno prijavljenog korisnika na slabom
  signalu. Uzrok je uvijek isti obrazac: `navigator.onLine` na terenu laže
  `true` na mrtvoj vezi (OS-S4), pa mrežni poziv ne padne nego **VISI** — a
  startup logika koja čeka njegov ishod stoji s njim. Pravilo: ako postoji
  keširani profil (`_OL.PROFILE`), `initAuth()` ulazi u app **odmah**
  (`showApp()`), a prava Supabase sesija se dohvaća tiho u pozadini
  (`_upgradeToOnlineSession()`). Iz toga slijedi:
  - `_appEntered` se postavlja na **jednom jedinom mjestu** — u `showApp()`,
    tek POSLIJE gate-a odobrenja. Nijedna auth putanja ne smije dizati login
    ekran ni zvati `showApp()` drugi put kad je ta zastavica `true` (drugi
    poziv = dupli restore svih slojeva karte).
  - `sbUser` iz keša nosi `_cachedStub: true` — po tome se zna da prava sesija
    još nije dobijena. Svaka provjera "imamo li sesiju" mora glasiti
    `sbUser && !sbUser._cachedStub`, ne samo `sbUser`.
  - Tajmer-sigurnosne mreže (npr. onaj koji forsira login ako se ništa ne
    prikaže) moraju biti **sporije** od najsporijeg legitimnog offline puta —
    inače baš one izazovu bug koji treba spriječiti (bio 2000ms vs legitimnih
    4500ms → v3.99.3).
  - Testovi: `tests/js/auth-offline-first.test.js` izvlači STVARNI `initAuth`
    iz `index.html` i pušta ga nad mockovima (mreža koja visi, opoziv pristupa,
    nema keša...). Pokrenuti ga pri svakoj izmjeni auth/startup toka.
- **Sigurnosna mreža više NE vodi na login (v3.117.0)** — zadnji preostali put
  kojim se login ekran mogao pojaviti bez signala. Tajmer na 6 s postoji da
  korisnik ne ostane na praznom ekranu ako `initAuth()` nikad ništa ne odluči,
  ali je bezuslovno dizao login. Podizanje praga (2000→6000 ms u v3.99.3) je
  smanjilo vjerovatnoću, **ali nije uklonilo uzrok**: dovoljno je da initAuth
  zbog sporog uređaja, hladnog starta WebView-a ili greške ne stigne do svoje
  grane u roku, i korisnik sa savršeno ispravnim keširanim profilom dobije
  login preko sebe. **Nijedan rok nije dovoljno velik da to garantovano ne
  dođe** — zato se rok više i ne pokušava "dobro podesiti".
  - Novi red prioriteta u tajmeru: već u app-u (`_appEntered`) → ne diraj
    ekran; postoji keširani profil → pusti ga UNUTRA offline; login **samo**
    ako se nemamo na šta osloniti.
  - `_ulazNaKesu()` je JEDNO mjesto za ulazak na kešu — koriste ga i sigurnosna
    mreža i `goOfflineOrLogin` u `initAuth`. Ranije je svaka putanja ponavljala
    isti niz koraka (stub korisnik, profil, `_setOfflineMode`, `showApp`) pa su
    se lako razilazile: jedna bi zaboravila `_cachedStub`, druga offline oznaku.
  - Keš se čita SVAKI put iznova, ne prima kao zapamćena vrijednost — pozivaoci
    su razmaknuti sekundama, a profil je u međuvremenu mogao biti osvježen.
  - Profil bez `id` se NE prihvata (korumpiran keš ne smije "otključati" app).
  - Tajmer je u `<script>` bloku 4, a `_appEntered`/`_ulazNaKesu` u bloku 5 —
    radi jer klasične skripte dijele isti globalni leksički opseg, ali su
    pozivi svejedno pod `typeof` provjerom i `try/catch` (blok 5 teoretski može
    ne izvršiti se).
  - `_provjeriOpozivOdobrenja` je usput dobio `_withTimeout(..., 8000)` —
    Supabase poziv bez roka na mrtvoj vezi VISI zauvijek, a kako se
    `_lastOdobrenCheck` postavlja PRIJE poziva, provjera bi prestala raditi do
    sljedećeg pokretanja.
  - Testovi: 7 novih u `tests/js/auth-offline-first.test.js` (15 ukupno),
    **provjereno da padaju na starom kodu**.
- **Sigurnosna mreža je imala JEDNU tačku otkaza — proširena na window.onerror/
  unhandledrejection (v3.128.1)**: terenska prijava "ako otvorim app na terenu,
  a nisam prije toga pristupio [bez signala], bude samo crn ekran" — kroz
  `AskUserQuestion` razjašnjeno: APK, uređaj je RANIJE bio prijavljen SA
  signalom (dakle IMA keširan profil), ovo je prvi put da se otvara BEZ
  signala, ekran je POTPUNO prazan/crn (ni logo, ni tekst, ni dugme) i ostaje
  tako TRAJNO (korisnik mora prisilno zatvoriti app).
  - **Analiza koda (bez pristupa uređaju za live repro)**: `#auth-screen` ima
    tamnu pozadinu (`#080f0a`) i JEST vidljiv po CSS-u odmah pri parsiranju —
    ali pre-check skript (~3743. linija) ga SKRIVA čim postoji keširan profil
    (`localStorage.getItem('tvlake_ol_profile')`), da ne trepne login preko
    redovnog korisnika. `#wrapper` ostaje skriven dok ga `showApp()`/
    `_revealApp()` ne otkriju — a to se dešava ISKLJUČIVO unutar `initAuth()`,
    `async` funkcije pozvane BEZ `.catch()` na kraju glavnog JS bloka
    (~29000. linija, blok od preko 34000 linija). Ako NEGDJE unutar tog bloka
    (sinhrono, prije nego `initAuth()` stigne do svoje grane) neuhvaćena
    greška ili odbijeno obećanje prekine izvršavanje, korisnik ostaje u
    procjepu: auth-screen sakriven, wrapper neotkriven — baš taj "crn ekran".
    Postojeća "sigurnosna mreža" (`_sigurnosnaMrezaPokusaj`, v3.117.0) je JEDINA
    odbrana od ovoga, a bila je JEDNA `setTimeout` linija na 6000ms — jedina
    tačka otkaza, i to je tačno oblik greške koji je već dokumentovan kao rizik
    ("blok 5 teoretski može ne izvršiti se") ali dotad nikad adresiran drugim
    slojem odbrane.
  - **Uzrok ostaje NEPOTVRĐEN** (nije bilo moguće reprodukovati u sandboxu bez
    Android uređaja) — moguće je i da korisnik nije sačekao punih 6 sekundi.
    Popravka NIJE "targeted fix" na lociran red koda, nego DEFANZIVNO
    ojačanje — isti princip kao dvoslojna odbrana za osirotjeli `#dlg-overlay`
    (v3.119.1): `window.onerror` (već postojao, samo logovao u konzolu) i NOV
    `window.addEventListener('unhandledrejection', ...)` (nije postojao uopšte
    — `doLogout()` komentar na ~6320. liniji je to već primijetio kao rizik za
    DRUGI bug) sad OBA pozivaju `_sigurnosnaMrezaPokusaj()` ODMAH čim se
    desi BILO KOJA neuhvaćena greška/odbijeno obećanje, ne tek poslije 6s.
  - **Zašto je bezopasno pozvati rano/više puta**: `_ulazNaKesu()` i `showApp()`
    su već idempotentni (`_appEntered` brana, `_startupRestore._done` brana), a
    sama `_sigurnosnaMrezaPokusaj()` prvo provjerava da auth-screen/wrapper
    NISU već u ispravnom stanju — ako `initAuth()` legitimno još radi (samo
    sporo), poziv se tiho no-opuje i ne prekida ga. Isti razlog zašto NIJE
    dodat kraći periodični tajmer umjesto event-driven okidanja: prava korist
    dolazi od REAGOVANJA na grešku, ne od nagađanja kraćeg roka (CLAUDE.md već
    dokumentuje da "nijedan rok nije dovoljno velik" — v3.117.0).
  - **`_sigurnosnaMrezaPokusaj`** je postojeći kod 6s tajmera samo izdvojen u
    imenovanu `function` deklaraciju (hoistovana, dostupna od početka izvršavanja
    tog `<script>` bloka) — logika NIJE mijenjana, samo sad ima TRI okidača
    (6s tajmer, `window.onerror`, `unhandledrejection`) umjesto jednog.
  - **Ako se problem ponovi i poslije ove izmjene**: pravi uzrok je NEGDJE
    DRUGDJE (npr. stvaran beskonačan sinhroni petlja/hang — JS je jednonitan,
    ništa, uklj. ovu odbranu, ne može reagovati dok se glavna nit ne oslobodi;
    jedini trag bi tad bio Android ANR dijalog, ne JS-level fix) — sljedeći
    korak bi bio USB debug (`chrome://inspect`) na terenu da se vidi TAČNO gdje
    se izvršavanje zaustavlja, ne dalje nagađanje iz sandboxa.
  - Testovi: `tests/js/auth-offline-first.test.js` (17 ukupno) — postojeća
    4 "Sigurnosna mreža" testa sad izvlače STVARNI `_sigurnosnaMrezaPokusaj`
    (ranije je test držao ručno prepisano "isto kao u index.html" tijelo), plus
    2 nova koja izvlače stvaran tekst `window.onerror`/`unhandledrejection`
    registracije i provjeravaju da oba stvarno zovu funkciju spašavanja.
- **Autofill na dijeljenim uređajima**: login polja imaju `autocomplete="off"`
  i PIN se NE pre-popunjava — sprječava prijavu pod tuđim nalogom.
- **Sintaks-checker** (regex nad `<script>` blokovima) se zbuni ako komentar
  sadrži doslovno `<script>` — u komentarima pisati "JS blok".
- **Canvas pane iznad drugog "pojede" sve klikove** (v3.101.0): karta je
  `preferCanvas:true`, a svaki Leaflet canvas renderer je JEDAN `<canvas>` preko
  CIJELE karte koji sam hvata DOM klik pa tek onda traži svoj sloj pod prstom.
  Uvezeni KML/SHP se crta u podrazumijevanom canvas-u (`overlayPane`, z-index
  400), vlake u svom (`_vlakeRenderer`, pane `vlakeLines`, **također 400** ali
  kasnije u DOM-u = iznad). Čim u projektu postoji makar JEDNA vlaka — bilo gdje
  na svijetu, geometrija nije bitna — gornji canvas pokupi svaki klik i
  `layer.on('click')` na KML sloju nikad ne opali: uvezeni KML izgleda "mrtav"
  (hover tooltip radi, klik ne radi). Isto važi za `tragMsrLines` (410) čim se
  nacrta trag/izmjera. Zato vlake odavno imaju proximity fallback u
  `map.on('click')`, a od v3.101.0 ga ima i KML (`_kmlHitTest` → `_kmlOpenPopup`,
  koristi Leafletov `_containsPoint` gdje postoji + piksel-tolerancije za prst).
  **Novi interaktivni canvas pane = novi sloj koji krade klikove svemu ispod** —
  ili mu daj vlastiti fallback, ili ga ne pravi. Test:
  `tests/js/kml-click.test.js` (izvlači STVARNI `_kmlHitTest` iz index.html).
- **Pokretanje dira DOM koji JOŠ NE POSTOJI** (v3.102.2) — najskuplja posljedica
  offline-first ulaza. `showApp()` se iz keširanog profila zove ODMAH, dok se
  tijelo dokumenta još parsira: skripta ide do ~33857. linije, a `#mjtrg-panel`
  je u markupu tek na ~35138. `switchTab('karta')` je taj element čitao bez
  provjere → `TypeError`, a `showApp()` nije imao `try/catch` — pa se SVE ispod
  te linije preskakalo: `sqlmapRestoreAll` (offline SQLite karte),
  `_localKmlRestore`, `_restoreTacke`, `_restoreFotos`, `_tragRegLoad`,
  `_msrRegLoad`, `_refRepoLoad`, `_temRestore`, `_kmlcInit`, `loadProj`,
  `sbInitData`, `_processOfflineQueue`. Korisnik je to prijavio kao "ponekad ne
  mogu aktivirati učitane karte" — karte su bile uredno na uređaju, samo ih
  niko nije pokupio. Izmjereno nad stvarnim pokretanjem: stari kod obnovi **0**
  sačuvanih KML slojeva, novi **1**. Pravila koja iz toga slijede:
  - Sav startup rad koji dira DOM ide kroz **`_startupRestore()`** — čeka
    `DOMContentLoaded` ako `document.readyState === 'loading'`, idempotentan je,
    i **svaki korak ima vlastiti `try/catch`** (pad jednog ne obara ostale).
  - Novi korak obnove se dodaje SAMO tamo, kroz `korak('ime', () => …)`.
  - Funkcije koje se zovu pri pokretanju ne smiju čitati `.style` elementa bez
    provjere postojanja — pola panela u `switchTab` je tu provjeru već imalo,
    pola nije.
  - Test: `tests/js/startup-restore.test.js` (7 testova; nad starim kodom pada 6).
- **Offline karta se NIKAD ne briše sama** (v3.102.2): `_sqlCrashCheck` je poslije
  3 prekinuta učitavanja TRAJNO brisao SQLite kartu (IDB + OPFS). Ali marker
  "učitavam" ostaje i kad app ubije OEM battery manager, kad korisnik zatvori
  app usred učitavanja ili kad ponestane RAM-a — ništa od toga ne znači da je
  karta neispravna, a brisao se fajl od više stotina MB koji offline nema odakle
  vratiti. Sada se karta samo isključi iz AUTOMATSKOG učitavanja
  (`tvlake_sqlmap_skip_autoload`), vidi se u listi offline karata i vraća
  dugmetom "Pokušaj ponovo" (`sqlmapRetryOne`).
- **Karta ne smije ostati bez podloge**: `_restoreLastMap` namjerno preskoči tile
  sloj kad je zadnja aktivna bila SQLite (da nema bljeska Topo-a) i računa na
  `sqlmapRestoreAll`. Ako taj restore ne uspije, bez `_sqlEnsureBaseLayer()`
  ostaje siva praznina i prazna lista karata — nema se šta ni aktivirati.
- **Praznina dok se offline SQLite karta učitava IZGLEDA kao zamrznuta app
  (v1.1.3)**: terenska prijava "kao da u pozadini provjerava vezu desetak
  sekundi... i onda nakon desetak sekundi radi bez usporavanja". Dvije runde
  `AskUserQuestion` su isključile očigledno pogrešne tragove PRIJE nego se
  ušlo u kod: nije mrežni tile-cache miss (podloga je "Preuzeta offline karta
  (SQLite/MBTiles)", ne Topo/Satelit), nije opšte zamrzavanje glavne niti
  (korisnik vidi "sve ostalo" — dugmad i paneli rade, SAMO se karta ne
  učita), i nije novo/neviđeno područje (dešava se na "istoj karti/području
  kao uvijek"). To je direktno uputilo na `_restoreLastMap` gore: kad je
  zadnja aktivna karta bila SQLite, taj IIFE NAMJERNO ostavlja kartu bez
  IJEDNOG sloja (ni tile ni SQLite) dok `sqlmapRestoreAll()` ne pročita
  lokalni fajl od stotine MB iz IndexedDB/OPFS — na terenskom uređaju to
  zna trajati oko deset sekundi. Ta praznina je do sada bila POTPUNO NIJEMA:
  ništa na ekranu nije govorilo da app RADI nešto, pa je izgledala identično
  kao pad aplikacije.
  - **Popravka NE ubrzava učitavanje** (to je inherentno veličini fajla,
    IndexedDB/OPFS čitanje ne može se preskočiti) — dodaje SAMO vidljiv
    indikator "⏳ Učitavam kartu…" (`#map-restore-indicator`, centriran preko
    karte, `pointer-events:none` da ne smeta dodiru) tačno u prozoru u kojem
    je ekran ranije bio nijemo prazan.
  - `_mapRestoreIndicatorShow()` se zove SINHRONO u `_restoreLastMap`-ovom
    `sqlite` ogranku (isti trenutak kad se tile sloj SVJESNO preskače) —
    indikator se pojavljuje TAČNO kad praznina počinje, ne sa zakašnjenjem.
  - `_mapRestoreIndicatorHide()` MORA opaliti na SVAKOM izlazu iz
    `sqlmapRestoreAll()` (uspjeh, "nema karata", pad u internom catch-u,
    rani `return` iz `_sqlCrashCheck`-a) — funkcija ima više `return`
    tačaka, pa je CIJELO njeno tijelo omotano u `try { ... } finally {
    _mapRestoreIndicatorHide(); }` umjesto da se poziv nabraja na svakom
    mjestu posebno (jedno mjesto koje se ne može zaboraviti dodati na
    SLJEDEĆEM novom izlazu koji se doda u budućnosti).
  - **Zamka pri pisanju testa**: `extractFn` koji izvlači tekst funkcije iz
    `index.html` (kopiran iz ranijih test fajlova) je za `sqlmapRestoreAll`
    (koja je `async function`, koristi `await`) TRAŽIO SAMO `'function ' +
    naziv + '('`, pa je izvučeni tekst POČINJAO tačno na "function", bez
    "async" ispred — izvučena kopija je time prestala biti async funkcija, a
    `await _sqlCrashCheck()` unutra je pucao kao `SyntaxError: Unexpected
    identifier '_sqlCrashCheck'` (parser ne prepoznaje `await` kao operator
    izvan async konteksta, pa ga čita kao obično ime promjenljive iza kojeg
    ne očekuje još jedno ime). Popravljeno traženjem `'async function ' +
    naziv + '('` PRVO, sa padom na `'function ' + naziv + '('` za sinhrone
    funkcije — isti obrazac kao već ispravan `extractFn` u
    `auth-offline-first.test.js`.
  - Testovi: `tests/js/map-restore-indicator.test.js` (7) — show/hide na
    stvarnom (i nedostajućem) DOM elementu, i da `sqlmapRestoreAll` STVARNO
    zove `_mapRestoreIndicatorHide()` na sva četiri različita izlazna puta
    (ne samo da funkcija postoji). **Provjereno da test PADA na kodu prije
    ove izmjene** (nedostaje `_mapRestoreIndicatorShow` u index.html).
- **Offline SQLite karta — deset sekundi je bilo STVARNO trošenje, ne samo
  osjećaj (v1.1.5)**: korisnik je poslije v1.1.3 (koje je samo dodalo vidljiv
  "Učitavam kartu…" indikator) prijavio da isto traje "opet desetak sekundi" —
  na pitanje da li je pauza očekivana ili treba stvarno skratiti vrijeme,
  eksplicitno je izabrao "Probaj skratiti stvarno vrijeme učitavanja". Uzrok
  NIJE bio veličina fajla koji se stvarno prikazuje, nego `list` poruka koju
  worker izvršava na SVAKOM pokretanju app-a, PRIJE nego se uopšte zna koja
  će se karta prikazati — samo da bi popunila listu sačuvanih karata (ime/
  format/veličina) za UI. `list` je iterirala IndexedDB `maps` store preko
  `openCursor()`, a IndexedDB API PRISILJAVA deserijalizaciju CIJELOG zapisa
  po kursoru da bi kod uopšte mogao pročitati ta par malih polja — a
  ne-OPFS (starije/manje) karte su svoj buffer od stotine MB do sada držale
  UNUTAR ISTOG zapisa kao ti metapodaci. Rezultat: `list` je na svakom startu
  strukturno klonirala stotine MB, bez obzira koja se karta na kraju stvarno
  prikaže — to je bio izvor desetosekundne pauze, ne samo veličina fajla koji
  se učitava.
  - **Rješenje: buffer ide u ZASEBAN IndexedDB object store** (`mapBufs`,
    `keyPath:'name'`) — `maps` od sada nosi ISKLJUČIVO metapodatke
    (`name/fmt/meta/savedAt/size/opfs/opfsName`), nikad buffer. `list` tako
    čita samo ono što joj treba i prestaje platiti cijenu bafera koje ni ne
    koristi. Baza `tvlake_sqlmaps` ide sa verzije 1 na 2 (i u worker-ovom
    `idbOpen()` i u main-thread `_sqlIdbOpen()` — postoje ODVOJENO, oba su
    morala dobiti ISTU migraciju).
  - **`onupgradeneeded` migracija je transakciono sigurna i ne briše ništa** —
    ista versionchange transakcija ima pristup i staroj i novoj strukturi;
    kod (`e.oldVersion < 2`) prođe kroz postojeće `maps` zapise kursorom, za
    svaki koji nosi `buffer` polje upiše `{name, buffer}` u novi `mapBufs`
    store i iz `maps` zapisa ukloni SAMO to polje (`cursor.update(meta)` bez
    `buffer`-a). OPFS karte (koje nikad nisu imale buffer u IDB-u, već ga
    drže kao pravi fajl) prolaze migraciju netaknute. Idempotentno — drugo
    otvaranje je već na verziji 2, migracija se ne ponavlja.
  - **Svako mjesto koje je ranije čitalo/pisalo/brisalo/preimenovalo `buffer`
    unutar `maps` zapisa moralo je dobiti companion operaciju nad `mapBufs`**
    (7 mjesta ukupno, sva u `_SQL_WORKER_SRC` osim main-thread para): `load-buf`
    (upis pri prvom uvozu — sad piše metapodatke u `maps` i `{name,buffer}` u
    `mapBufs` u JEDNOJ transakciji preko dva store-a), `load-idb` (učitavanje
    pri PRIKAZU karte — sad čita buffer iz `mapBufs`, ne iz `maps`; **ovo je
    JEDINO mjesto gdje je i dalje opravdano platiti cijenu čitanja stotina MB**,
    jer se poziva samo za kartu koju korisnik stvarno otvara, ne za sve),
    `idb-delete` (briše i `mapBufs` companion — inače bi ostao osirotjeli
    buffer bez ikad dostupnog metazapisa koji na njega pokazuje), `idb-rename`
    (preimenuje companion pod NOVIM imenom — bez ovoga bi preimenovana karta
    izgubila svoj buffer, jer bi `load-idb` tražio `mapBufs` zapis pod novim
    imenom koji ne postoji), i main-thread `_sqlIdbDeleteDirect` (isti razlog
    kao worker-ov `idb-delete`, koristi se pri overwrite-u postojećeg imena
    tokom uvoza). `idb-save-meta` (OPFS-only put) NIJE dirana — nikad nije
    imala buffer.
  - **Efekat je vidljiv TEK od SLJEDEĆEG pokretanja poslije update-a** — prvo
    pokretanje na novoj verziji i dalje mora jednom proći kroz migraciju
    (brza, samo premješta reference, ne kopira/ponovo piše same bajtove) i tek
    tada `list` prestaje nositi stari teret; sama karta koja se PRIKAZUJE
    (`load-idb`/`load-opfs`) i dalje traje onoliko koliko traje čitanje njenog
    stvarnog fajla — ovo skraćuje trošak koji se plaćao NEOVISNO o tome koja
    se karta gleda, ne fizičko čitanje same prikazane karte.
  - **Testovi**: `tests/js/sqlmap-idb-split.test.js` (16), nad RUČNO
    NAPRAVLJENOM ali API-kompatibilnom fake IndexedDB implementacijom (Node
    nema pravi IndexedDB) — namjerno asinhronom (mikrozadaci + `setTimeout(0)`
    za `tx.oncomplete`) da testira STVARAN redoslijed poziva (npr. da li se
    `onsuccess` kači PRIJE nego zahtjev stigne do rezultata), ne sinhronu
    prečicu koja bi sakrila greške redoslijeda. Pokriva: migraciju (svježa
    baza, inline-buffer zapis, OPFS zapis bez buffera, mješavinu oboje,
    idempotentnost), `_sqlIdbDeleteDirect` (briše iz oba store-a, ne baca na
    nepostojećem imenu), i sve četiri worker poruke (`idb-rename`/`idb-delete`/
    `load-buf`/`load-idb`) izvučene kao stvaran tekst iz `_SQL_WORKER_SRC` i
    izvršene u sandboxu sa stubovanim sql.js/`detectFmt`/`readMeta` (te grane
    su NEDIRANE, stub ih zaobilazi bez gubljenja pokrivenosti dijela koji
    JESTE mijenjan — IDB čitanje/pisanje).
  - **Zamka pri pisanju testa**: `extractFn` (kopiran iz ranijih test fajlova)
    je za `_sqlIdbDeleteDirect` (`async function`) tražio poziciju riječi
    "function" UNUTAR match-a regexa koji dozvoljava opcioni "async " prefiks
    — `m[0].indexOf('function')` je pronašao "function" i time ODREZAO "async "
    ispred, ISTA zamka koja je već dokumentovana gore za `sqlmapRestoreAll`
    (v1.1.3) i još jednom potvrđuje pravilo: prvo tražiti `'async function ' +
    naziv + '('` doslovno, tek onda padati na `'function ' + naziv + '('`.
  - **Stražnja provjera stražnje greške**: prvobitni pokušaj ove izmjene je u
    komentaru iznad `idbOpen()` slučajno upotrijebio markdown-stil doslovni
    navodnik `` `buffer` `` UNUTAR `_SQL_WORKER_SRC` template literala (koji
    je sam backtick-string) — taj drugi backtick je PREURANJENO zatvorio
    cijeli worker izvor usred komentara, pa je ostatak (`function idbOpen`
    naovamo) postao obična JS naredba van stringa i pukao sa `Unexpected
    identifier 'buffer'` pri sintaks-provjeri. Uhvaćeno PRIJE commit-a
    obaveznom sintaks-provjerom (korak 1 konvencije ispod) — ne na terenu.
    Pravilo: **nijedan komentar UNUTAR `_SQL_WORKER_SRC` ne smije sadržavati
    backtick** (koristiti obične navodnike `'...'` za isticanje imena polja).
- **v1.1.5 NIJE riješila problem za korisnikovu kartu — izmjerena dijagnostika
  umjesto četvrtog nagađanja (v1.1.6)**: odmah poslije v1.1.5 push-a, korisnik
  je JOŠ JEDNOM prijavio istih "desetak sekundi" za "Učitavam kartu…", uz
  poređenje sa AlpineQuest-om ("odmah se prikaže"). Kroz `AskUserQuestion`
  potvrđeno: pun APK build (`build-apk.ps1`, dakle NAJNOVIJI kod stvarno na
  uređaju, ne stara verzija zbog nerađenog `copy-assets`), i SAMO JEDNA
  sačuvana offline karta (dakle nije "više karata se redom učitava" — petlja u
  `sqlmapRestoreAll` obrađuje SVE `rows`, ne samo prikazanu, ali ovdje je
  `rows.length === 1`).
  - **Zašto v1.1.5 nije bila (jedini) uzrok**: taj fix je riješio STVARAN,
    izmjeren trošak `list()` poruke (deserijalizacija cijelog bafera iz
    `maps` IndexedDB store-a) — ali TAJ trošak postoji SAMO za karte
    spašene starim, ne-OPFS putem (`load-buf`/`load-idb`, samo za fajlove
    **< 20MB**, `_SQL_LARGE`). Karta od "stotine MB" (uobičajena veličina za
    ovaj alat) je pri uvozu skoro sigurno išla OPFS putem
    (`isLarge && _opfsAvail()` u `sqlmapLoadFile`) — a OPFS zapisi u `maps`
    store-u NIKAD nisu nosili `buffer` polje (drže ga kao pravi fajl na
    disku), pa je za NJIH `list()` bio jeftin i PRIJE v1.1.5. Analizom koda
    (bez pristupa uređaju) `load-opfs` put (`createSyncAccessHandle` +
    `MiniSqlite.init()`, samo skenira `sqlite_master` B-stablo — malo, ne
    cijelu `tiles` tabelu) i sam `sqlmapRestoreAll` (nema sekvencijalnog
    čekanja na MREŽNE `korak()` pozive iz `_startupRestore` — oni se pozivaju
    SINHRONO bez `await`, pa rade UPOREDO, ne jedan za drugim) djeluju
    lagano — nijedan OČIGLEDAN kandidat za "još jedan" 10-sekundni trošak
    nije pronađen statičkom analizom.
  - **Odluka: NE nagađati četvrti uzrok naslijepo.** Umjesto toga,
    `sqlmapRestoreAll` sad MJERI STVARNO vrijeme (`performance.now()`) oko
    svakog koraka — `list()`, `load-opfs`/`load-idb` PO KARTI (imenovano
    imenom karte, ne samo tip poziva), i vrijeme kreiranja/dodavanja Leaflet
    sloja na kartu — i kad UKUPNO pređe 1.5s, ispisuje raščlanu u
    `#sqlmap-status` (status linija u 🗄 Offline karte, ista koju `_sqlmapStatus`
    već koristi za poruke pri UVOZU karte, ovdje prvi put i za RESTORE).
    Ispod 1.5s ništa se ne piše — normalan (brz) restart ne smije ostaviti
    šum u statusnoj liniji. Isti princip kao `_poziProvjeriIzvore` (terenski
    dijagnostički alat koji SAM kaže gdje je problem, umjesto da se čeka na
    sljedeći krug nagađanja na daljinu iz sandboxa koji ne može dozvati
    ni OPFS ni IndexedDB pravog uređaja).
  - **Idući put kad se ovo javi**: korisnik treba otvoriti 🗄 Offline karte i
    pročitati/proslijediti red "⏱ Zadnje učitavanje trajalo Xs — [raščlana]"
    — tek TA brojka (npr. "load-opfs(ime_karte) 9400ms" naspram "list 50ms")
    kaže TAČNO koji korak troši vrijeme, umjesto da se peti put nagađa iz
    sandboxa koji fizički ne može dozvati OPFS/IndexedDB stvarnog telefona.
  - Testovi: `tests/js/map-restore-indicator.test.js` prošireno na 10 (3
    nova) — spor slučaj (vještački `performance.now()` koji raste +1000ms po
    pozivu, BEZ stvarnog čekanja u testu) upisuje TAČNO jedan status red sa
    imenom koraka i imenom karte; brz slučaj (uvijek `now()=>0`) ne piše
    ništa; rani izlaz (nema sačuvanih karata) uz vještački spor `perf` i dalje
    ispravno prijavi bar `list` korak, bez pucanja.
- **v1.1.6 dijagnostika NIJE progovorila — mjerila je pogrešan interval
  (v1.1.7)**: korisnik je potvrdio (AskUserQuestion): pun rebuild na v1.1.6
  URAĐEN je PRIJE testiranja, "Učitavam kartu" JE trajalo desetak sekundi opet
  — ali `#sqlmap-status` u 🗄 Offline karte NIJE pokazivao "⏱" red uopšte.
  Dodatno, korisnik je javio (bez pitanja): "ovo je do prije dva dana radilo
  kako treba, učitavalo odmah" — dakle ovo NIJE inherentna cijena OPFS
  čitanja nego REGRESIJA u nekom nedavnom periodu (mnogo commit-a u tom
  prozoru, nijedan direktno označen kao "sqlmap"/"offline karta").
  - **Zašto v1.1.6 nije vidjela ništa**: mjerila je vrijeme SAMO OD TRENUTKA
    kad je `sqlmapRestoreAll()` POZVANA do njenog završetka (`_tR0 =
    performance.now()` na PRVOJ liniji funkcije). Ali indikator "Učitavam
    kartu…" se pali MNOGO RANIJE — u `_restoreLastMap()` IIFE-u (~linija
    16587), koji se izvršava dok se skripta TEK PARSIRA, prije `initAuth()`/
    `showApp()`/`_startupRestore()`. `sqlmapRestoreAll()` se poziva TEK iz
    `_startupRestore()`, koja se pokreće TEK unutar `showApp()`, koja se
    poziva TEK POSLIJE auth/gate logike. **Ako to auth/gate kašnjenje
    potraje (spor uređaj, spora mreža za `_provjeriOpozivOdobrenja`/session
    provjeru, bilo šta između prikaza indikatora i stvarnog poziva
    `sqlmapRestoreAll()`), korisnik gleda "Učitavam kartu" cijelo to vrijeme
    — a v1.1.6-ina dijagnostika je za taj period POTPUNO SLIJEPA**, jer njen
    štopericu uopšte nije ni upalila dok se to dešavalo. Ako je
    `sqlmapRestoreAll()` sama brza (par stotina ms, npr. mali OPFS `init()`),
    njen `_tTot` nikad ne pređe 1.5s prag pa se ništa ne ispiše — TAČNO ono
    što je korisnik prijavio.
  - **Popravka: mjeri se i razmak PRIJE poziva.** `_mapRestoreIndicatorShow()`
    sad bilježi `_mapRestoreIndicatorShownAt = performance.now()` u trenutku
    kad se indikator upali. `sqlmapRestoreAll()` u `finally` bloku računa
    `_tOdPrikaza = performance.now() - _mapRestoreIndicatorShownAt` (ukupno
    vrijeme koje je indikator STVARNO bio vidljiv — ono što korisnik gleda)
    pored postojećeg `_tTot` (vrijeme SAMO unutar funkcije), i odluku "da li
    je sporo" sad pravi `Math.max(_tTot, _tOdPrikaza)`, ne samo `_tTot`. Kad
    je razlika između njih veća od 200ms, poruka to EKSPLICITNO kaže:
    `"... · PRIJE poziva Xms (auth/startup gate, ne sam SQLite)"` — razlikuje
    dva potpuno različita problema (spor SQLite čitanje vs. nešto sporo PRIJE
    nego se SQLite uopšte dotakne) umjesto da oba izgledaju identično kao
    "sporo učitavanje karte".
  - **I dalje se ne nagađa GDJE tačno u auth/startup lancu kašnjenje nastaje**
    — to bi bio peti krug nagađanja o `initAuth()` (34000+ linija JS bloka,
    dokumentovano u CLAUDE.md kao "Pokretanje je OFFLINE-FIRST" sekcija) bez
    ikakvog dokaza da je baš TU kašnjenje. Sad kad postoji broj koji
    razlikuje "unutra" od "prije poziva", sljedeći izvještaj iz `#sqlmap-status`
    će sam reći da li je problem uopšte u SQLite učitavanju ili NEGDJE PRIJE
    njega (u kom slučaju treba ista dijagnostička tehnika primijenjena na
    auth/startup lanac, ne dalje diranje `sqlmapRestoreAll`-a).
  - **Zamka pri pisanju testa**: prvi prolaz testa je (slučajno) PROŠAO bez
    ijednog eksplicitnog ožičenja `_mapRestoreIndicatorShownAt` u sandbox-u —
    `new Function(...)` sandbox dijeli JEDAN globalni objekat unutar istog
    Node procesa (nije prava izolacija), pa je RANIJI test u istom fajlu
    ("show() dodaje 'show' klasu...") pozivom `_mapRestoreIndicatorShow()`
    ostavio SLOPPY-MODE IMPLICITNI GLOBAL (`_mapRestoreIndicatorShownAt = ...`
    bez `let`/`const` u izvučenom tekstu funkcije, jer je deklaracija na
    posebnom redu ISPRED funkcije i extractFn je ne uključuje) koji je
    kasniji test tiho pokupio kroz scope chain. Test bi "prošao" i da je
    ostatak koda pogrešan, samo zbog REDOSLIJEDA testova u fajlu. Popravljeno
    eksplicitnim `_mapRestoreIndicatorShownAt` ključem u `makeRestoreEnv`
    sandbox-u (podrazumijevano `null`, postavljivo preko `opts.shownAt`).
  - 2 nova testa u `tests/js/map-restore-indicator.test.js` (12 ukupno): brza
    funkcija + davno prikazan indikator (`shownAt` daleko u prošlosti uz
    performance.now() koji raste sporo unutar funkcije) SVEJEDNO javlja, sa
    "PRIJE poziva" napomenom; kad razmaka nema (`shownAt: null`, isti slučaj
    kao postojeći "sporo učitavanje" test), poruka NE izmišlja "PRIJE poziva"
    napomenu bez osnove.
- **Dvije funkcije istog imena — zadnja tiho pobjeđuje** (v3.102.1): fajl ima
  preko 1500 `function` deklaracija u jednom `<script>` bloku; deklaracije se
  hoistuju pa kasnija bez ikakve greške zamijeni raniju. Tako je string-verzija
  `_hexToRgb` (vraća `"r,g,b"` za `rgba()`) gazila niz-verziju (`[r,g,b]`), pa
  je `const [r,g,b] = _hexToRgb(c)` destrukturirao PRVA TRI ZNAKA stringa i
  `_gradeColor` je vraćao boje tipa `#0aNaN34`. **Canvas neispravnu boju ne
  prijavi nego je tiho ignoriše i zadrži prethodnu** — segmenti "Analize
  nagiba" su dobijali boju nasumične druge vlake, bez ijedne poruke u konzoli.
  Sad su to `_hexToRgb` (niz) i `_hexToRgbCsv` (string). Test
  `tests/js/boje-nagiba.test.js` čuva i skalu boja i pravilo "nijedno ime
  funkcije se ne smije pojaviti dva puta".
- **Mrežni poziv bez roka na terenu VISI, ne pada** (v3.102.1): `navigator
  .onLine` laže `true` na mrtvoj vezi (OS-S4), pa `await fetch(...)` bez
  `signal` nikad ne završi — "Profil" se otvori i ostane prazan zauvijek
  (izmjereno: stari kod visi i poslije 20 s, novi vrati `null` za 12 s i
  pređe na DEM fallback). Za svaki poziv van uređaja koristiti `_fetchT(url,
  ms, opts)`; catch/fallback grane koje već postoje onda rade svoj posao.
  Za Supabase pozive (nisu `fetch()`, nemaju `signal`) koristiti `_withTimeout
  (promise, ms)` — isti razlog, npr. periodični sync na 60s (`sb.auth.getSession()`).
- **Tab labela mora odgovarati sadržaju, sadržaj se ne premješta radi labele**
  (v3.102.3): "Postavke" tab je nekad zvučao kao opšta prikazna podešavanja, a
  sadržavao je samo admin email obavještenja o registraciji — preimenovan u
  "Obavještenja". NIJE premješteno obratno (stil linija/boje vlaka iz Projekat
  taba tamo) jer je taj tab vidljiv **samo adminu** (`isAdm` gate) — premještanje
  bi svakodnevne alate sakrilo od svih projektanata koji nisu admin. Prije
  premještanja bilo čega u tab, provjeriti ko ga uopšte vidi.
- **Panel taba bez zadane širine se na telefonu ne raširi** (v3.102.1):
  paneli su flex-djeca `#main`-a; bez pravila šire se koliko im sadržaj traži,
  pa je ispadalo nasumično (Korisnici 305px, Tragovi 341px, a pored njih virio
  komad karte). Svaki NOVI tab-panel mora ući u `@media (max-width:580px)`
  pravilo za punu širinu. Pažnja: pravilo mora biti **iza** definicije samog
  `#id`-a u fajlu — inače ga ta kasnija definicija (iste specifičnosti)
  pregazi, što se i desilo `#doznaka-panel`-u.
- **Pozicija u DOM-u NIJE indeks u nizu** (v3.102.0): lista vlaka se crta
  sortirano i hijerarhijski (`rootVlake` sort + `renderWithChildren` gura
  krakove ispod roditelja), a `vlake[]` je redoslijed nastanka/dolaska sa
  servera — poklope se samo slučajno. `selI()` je ranije tražio red po poziciji
  (`idx === i`) pa je označavao SUSJEDNU vlaku: korisnik vidi istaknuto "T1.1",
  a `actI` (Uredi/Briši/Dodaj tačku) radi nad "T1". Sada svaki red nosi
  `data-vi` i traži se `#vl .vrow[data-vi="N"]`. **Svaka nova lista koja se
  sortira ili grupiše mora nositi indeks na elementu** — nikad ne vezivati
  podatak za redni broj u DOM-u. Test: `tests/js/vlake-list.test.js`.
- **DOM polje nije baza podataka** (v3.102.0): `_projPovrsinaHa()` je površinu
  čitao ISKLJUČIVO iz skrivenog `#p-povrsina`, koje puni samo
  `_applyProjektFields` (aktiviranje projekta). Kad se do aktivnog projekta
  dođe drugim putem (obnova iz keša pri pokretanju, realtime izmjena s drugog
  uređaja, aktivacija iz modala nadzora), polje ostane prazno pa su "Površina",
  "Gustoća mreže" i m/ha bedž pokazivali "—" iznad kartice na kojoj piše
  42.50 ha. Izvor istine je zapis u `_projekti`, DOM polje je samo prikaz.
- **UI keševi nisu izvor istine**: `_dozVlakeIdxs` i slični nizovi indeksa su
  samo za prikaz liste — svaka analiza/izračun mora raditi svjež filter nad
  `vlake[]` (bug "Osvježi analizu ne vidi nove vlake").
- **Trajne UI postavke** idu u localStorage sa `tvlake_` prefiksom (postojeći:
  `tvlake_doz_hidden_odjeli`, `tvlake_doz_boundary_style`,
  `tvlake_doz_trees_style`, `tvlake_doz_trees_data`) — isti obrazac
  get/set + restore pri otvaranju panela.
- **Splash/drawable resursi**: bitmap u density-generičkom `drawable/` folderu
  se crta u "px kao dp" veličini — fiksirati prikaznu veličinu u layer-list
  XML-u (`android:width/height`), ne oslanjati se na veličinu PNG-a.
- **Adaptivna ikonica aplikacije** (`mipmap-*/ic_launcher_foreground.png`):
  sadržaj MORA stati unutar "safe zone" kruga (dijagonala okvira crteža ≤ 61%
  platna, idealno ≤ 60% zbog margine) — inače je različiti launcheri (krug/
  skvirkl/zaobljeni kvadrat) sijeku nekonzistentno, izgleda drugačije na
  različitim telefonima. Pozadina ide isključivo kroz `ic_launcher_background`
  boju u `values/colors.xml` (trenutno bijela) — foreground PNG ne smije imati
  pozadinu popunjenu do ivice, samo providan crtež. Izvor grafike:
  `drawable/splash_logo.png` (zeleni crtež na bijeloj kartici, providna
  pozadina) — od njega se izvlači sam "ink" (linija crteža), ne od starog
  `ic_launcher_foreground.png` (imao je zelenu popunjenu do ruba, bez marže —
  otud "zelen vrh/bjelkasto dno" izgled na nekim telefonima, popravljeno u
  v3.81.0). Legacy `ic_launcher.png`/`ic_launcher_round.png` (fallback za
  starije launchere) su odvojeno generisani flattened PNG-ovi (bijela
  pozadina + centriran crtež), ne oslanjaju se na OS maskiranje.
  Od v3.91.0 se crtež izvlači SAMO iz gornjeg dijela splash_logo.png (satelit +
  krug + jelke), BEZ dvoreda teksta ispod — puni grb sa tekstom je na 48dp
  (stvarna veličina ikonice na telefonu) bio nečitljiv, čitao se kao mutna
  mrlja. Tekst ostaje na splash ekranu (drawable/splash_logo.png se ne mijenja,
  koristi se samo dio njegovog sadržaja za mipmap ikonice), gubi se samo sa
  ikonice na početnom ekranu.
- **v3.92.0 "Dendro Map" rebrend — nova ikonica i login logo**: korisnik je
  dao gotovu grafiku `docs/DENDRO_MAP_source.jpg` (2816×1536 mockup: zlatni
  grb — kompas/planine/jelka/pin/valovi — na tamnozelenoj zaobljenoj kartici,
  natpis "DENDRO MAP" + "ŠPD Unsko sanske šume d.o.o." ispod) i tražio da to
  postane i app ikonica i slika na login ekranu. Postupak (ponoviti isto ako
  se master grafika ponovo mijenja):
  - Grb (bez teksta, bez kartice/border-a) izvučen iz mockupa preko
    `scipy.ndimage.label` connected-component analize nad "gold" maskom
    (prag boje), NE prostim bounding-box crop-om — mockup ima svoj zlatni
    border oko kartice koji bi automatski pravougaoni crop pokupio zajedno s
    grbom. Border je jedna velika povezana komponenta (obuhvata skoro cijelu
    karticu) — izbaci se po labelu; sitni ostaci (< 150px, npr. antialiasing
    fragment gornjeg ruba border-a) izbace se i filterom po veličini
    komponente. Rezultat: providan PNG, samo "ink" (isti princip kao ranije
    za splash_logo.png, ovdje automatizovano jer izvor NIJE bio čist crtež na
    jednobojnoj pozadini nego prezentacijski mockup s bordurom i tekstom).
  - `ic_launcher_background` promijenjen sa bijele (`#FFFFFF`, v3.81.0) na
    `#42523C` — tamnozelena uzorkovana medijanom piksela iz praznine između
    grba i teksta na mockupu (`np.median`, ne mean — paper-texture zrnavost u
    JPEG-u vuče mean previsoko). Namjerna promjena: novi brend je DIZAJNIRAN
    kao zlatno na tamnozelenom, bijela pozadina bi to osiromašila. Safe-zone
    pravilo (≤ 60% dijagonale) i "bez teksta na ikonici" pravilo iz v3.81.0/
    v3.91.0 i dalje važe nepromijenjeno — samo se boja pozadine i sam crtež
    mijenjaju.
  - `icon-192.png`/`icon-512.png` (PWA manifest, `sw.js` notifikacije) su isto
    regenerisani iz istog grba/boje radi konzistentnosti — inače bi Android
    notifikacija (koristi `icon-192.png`) i home-screen ikonica pokazivale
    različit brend.
  - Login logo (`index.html`, `.auth-logo-box img`, inline
    `data:image/jpeg;base64,...`) zamijenjen punim lockup-om (grb + oba reda
    teksta), izrezanim direktno iz mockupa uz malu marginu oko zlatnog
    border-a kartice — na login ekranu (veći prikaz, 115px) tekst je čitljiv
    pa se ne izbacuje kao kod ikonice. Ovo je JEDINO mjesto u `index.html` s
    `src="data:image/jpeg;base64,"` — sigurno za regex/string zamjenu bez
    parsiranja HTML-a.
  - `drawable/splash_logo.png` (nativni Android splash prije nego se WebView
    učita) i `colorSplash` (`#376638`) NISU dirani — korisnik je tražio samo
    "ikonu aplikacije i početnu sliku kod logina", što je login-ekran logo,
    ne native splash. Ako se i splash treba rebrendirati, to je odvojena,
    eksplicitno tražena izmjena.
- **Neodobrena registracija ističe za 7 dana** (`20260730_isticanje_
  registracije.sql`) — automatski se briše (korisnici + auth.users) ako admin
  ne odobri na vrijeme. Kolona `prvo_odobren_at` (nikad se ne resetuje nazad na
  NULL) razlikuje "čeka PRVO odobrenje" (briše se) od "opozvan nakon što je
  ranije bio odobren" (NE briše se) — obje imaju `odobren=false`, pa **nikad
  ne filtrirati čišćenje samo po `odobren`**, uvijek i po `prvo_odobren_at IS
  NULL`. Nema pg_cron-a (projekat namjerno bez CI/scheduled infrastrukture) —
  čišćenje se okida iz `admin_get_all_users()` (svaki put kad admin otvori tab
  Korisnici) i iz `check_own_pending_expiry()` (svaki put kad korisnik na
  ekranu "Čeka se odobrenje" klikne "Provjeri ponovo").
- **Ikonice glavne trake** (`#tab-bar`, Meni + 7 tabova) su od v3.83.0 crtane
  inline SVG (`.tbi` CSS klasa), ne emoji — emoji izgleda različito na svakom
  OEM-u/verziji Androida, nekad i kao prazan kvadratić. `stroke="currentColor"`
  znači da ikonica prati boju dugmeta identično tekstu (zelena pri aktivnom
  tabu preko `.tab-btn.active`, ili trajna amber/ljubičasta/zelena za
  Korisnici/Postavke/Teren preko inline `style="color:..."`) — **ne** hardkodovati
  boju u SVG-u, pokvario bi se taj mehanizam. Veličina je `em`, ne `px` — prati
  `font-size` dugmeta pa automatski postaje manja na mobilnom breakpointu bez
  posebne media-query grane. Emoji verzija (za vraćanje ako ustreba):
  `docs/BACKUP_traka_ikonice_emoji.md`.
- **Ikonice dugmadi u panelima** (v3.84.0): isti razlog i isti mehanizam, ali
  preko **SVG sprite-a** odmah iza `<body>` (65 `<symbol id="ic-...">`), pa se
  koristi `<svg class="ic"><use href="#ic-NAZIV"/></svg>`. Zamijenjeno je 398
  mjesta unutar `<button>` elemenata; emoji u toastovima, dijalozima i
  naslovima sekcija je NAMJERNO ostao. **SVG u dugmadima ne smije imati
  jednostruke navodnike ni backtick** — dio dugmadi se gradi u JS stringovima
  (`'...'` / `` `...` ``), pa bi ih to prekinulo; sve definicije koriste samo
  dvostruke navodnike. Mapiranje emoji→ikonica i postupak vraćanja:
  `docs/BACKUP_ikonice_dugmadi.md`.
- **Ikonica koja se čita iz mape/objekta (`neka_mapa[key]`) je automatska
  provjera preskočila** — lovila je samo doslovne `'...'` stringove sa emojijem,
  ne i indirektne lookup-e. Baš zbog toga je dugme za promjenu podloge karte
  (`layer-switch-btn`, `setLayer()` u index.html) gubilo ikonicu i vraćalo se na
  emoji čim korisnik izabere Topo/Satelit/Karta/Google — popravljeno u v3.91.0
  (`iconSvg[key]` umjesto starog `icons[key]` + `textContent`). Kod dodavanja
  NOVOG tile sloja u `TL` objektu, novi ključ mora ući i u `iconSvg` (dva mjesta:
  startup restore + `setLayer()`) i u `map2id`/`map2row`/`_CMGR_ROWS`, inače mu
  aktivni highlight, MB bedž ili offline keš pregled tiho ne rade.
- **Pristup firme se provjerava NA SERVERU, ne u JS-u**: od
  `20260727_pristup_odobrenje.sql` postoji `je_odobren()` (admin je implicitno
  odobren) i **RESTRICTIVE** politika `zzz_odobren` na svim tabelama s
  podacima. Restrictive politike se I-uju s postojećim permissive politikama,
  pa se nova tabela štiti dodavanjem te politike — **ne** prepisivanjem
  postojećih. `SECURITY DEFINER` funkcije zaobilaze RLS, pa svaka nova mora
  **sama** pozvati `je_odobren()` na početku. Gate u `showApp()` je samo UX.
- **`korisnici` ima trigger `korisnici_zastita`**: RLS ne zna ograničiti
  kolonu, pa se `odobren`/`is_admin`/`je_vodeci`/`sumarija`/`login_email`/`id`
  vraćaju na staru vrijednost pri UPDATE-u i prisilno gase pri INSERT-u (osim
  za admina i service_role). Zato **nikad ne pisati u TUĐI red `korisnici`** iz
  klijenta — to je nekad radio backfill boje kolega i baš zbog njega je tabela
  morala imati široku UPDATE politiku (= svako se mogao sam promovisati u
  admina). Boja bez zapisa se računa iz `_bojaZaId(id)`.
- **Uloge se ne izvode iz imena**: "vodeći projektant" je kolona
  `korisnici.je_vodeci` (postavlja je samo admin preko `admin_set_vodeci`).
  Regex nad imenom postoji još samo kao fallback za keš od prije migracije.
- **Nove kolone u upitima na `korisnici`**: koristiti `select('*')`, ne
  nabrajanje — migracije se pokreću ručno, pa eksplicitno traženje kolone koja
  još ne postoji obori cijeli upit (PostgREST vraća grešku).
- **GPS snimanje prekinuto telefonskim pozivom (ili sličnim)**: WebView-
  preživljavanje + native GPS bafer (`GpsService`, vidi `_drainNativeGpsBuffer`
  u index.html) štite od Activity-only uništenja (swipe iz recent apps), ali
  NE od OEM "battery manager"-a (Xiaomi/Samsung/Huawei i sl.) koji ubiju
  CIJELI proces — foreground servis i sve — kad procijene da app treba stati,
  klasično baš kad stigne poziv. Jedina prenosiva odbrana je izuzeće od Doze/
  App Standby (`GpsBridge.hasBatteryOptExemption/requestBatteryOptExemption`,
  `_checkBatteryOptHint` u index.html, pita se jednom pri prvom startu bilo
  kojeg snimanja) — OEM-specifične "autostart/protected apps" postavke se ne
  mogu tražiti programski.

## Kandidati za čišćenje (nisu hitni)

- ~~`copy-assets` kopira `forwarder.png`/`FORVARDER IKONA.png`~~ — riješeno:
  sve tri copy-assets skripte (`.sh`/`.ps1`/`build-apk.ps1`) sad kopiraju samo
  `forwarder.svg`, koji je jedini stvarno referenciran u index.html.
- ~~`_escHtml` definisan dva puta~~ — riješeno: uklonjena starija (nepotpuna,
  bez quote-escaping-a) definicija na ~8696, ostala jedna kod ~14820.
- ~~Neiskorišteni fajlovi u repou~~ — riješeno: `Gemini_Generated_Image_*.png`
  i `images (4).jpeg` obrisani (nigdje referencirani).

## Konvencija za svaku izmjenu

1. Sintaks-provjera svih `<script>` blokova u `index.html` (Node `new Function()` na svaki blok).
2. `node tests/js/offline-layer.test.js` ako izmjena dotiče offline sync.
3. Podigni sve tri verzije (vidi gore). Izmjene samo dokumentacije (ovaj fajl,
   README) ne traže bump verzije.
4. Commit poruka na bosanskom, objašnjava UZROK ne samo šta je promijenjeno.
5. **Push na `claude/inline-js-split`** (od v3.2.4, 2026-10-25 — nastavak
   `claude/elegant-mayer-4lxj53`, koja više NE objavljuje; Release korak u
   `codex-webview.yml` je gejtovan na `refs/heads/claude/inline-js-split`).
   versionName se nastavlja (3.2.3 → 3.2.4 → …), a versionCode je skočio
   596 → 700+ i ide dalje +1 (ne smije nazad). Ta grana:
   - pokreće `codex-webview.yml` (push okidač I `if:` uslov joba `apk` — oba
     moraju sadržavati granu, inače je job "skipped" bez greške) i objavljuje
     GitHub Release koji koristi **Meni → Ažuriraj aplikaciju**;
   - je izvor za **GitHub Pages** (deploy.yml, `claude/**`; korisnik je
     prebacio Pages na nju).
   `CODEX-US-SUME` (Codex, do v2.8.9), `claude/branch-072026-sa9wz0` / PR #30
   i `claude/elegant-mayer-4lxj53` su ZATVORENO poglavlje — ne gurati tamo.
   - Iz Claude sesije `workflow_dispatch` i "re-run failed jobs" vraćaju 403 —
     CI se pokreće samo novim pushem (nikad prazan commit; popravka mora biti
     stvarna). Artefakt sa punim logcatom proxy ne pušta (blob.core.windows.net),
     pa `tests/android/explorer-offline.sh` na padu sam ispisuje ključne
     TestRunner/ExplorerCI/chromium/DendroRender redove u job log.
   - Verzija prati šemu gore (Z 0→9): 2.8.10 je bila greška (trebalo je 2.9.0);
     updater poredi segmente numerički pa nije štetila, ali se ne ponavlja.
6. **Terminologija je bosanska, ne srbijanska/hrvatska** ("historija" ne
   "istorija", "sistem" ne "sustav", i slično) — u NOVOM tekstu koji se piše
   (komentari, UI, commit poruke, CLAUDE.md). Ne prepravljati postojeći kod
   izvan onoga što se već mijenja iz drugog razloga — masovni prolaz kroz
   cijeli fajl je posebna, eksplicitno tražena izmjena (vidi v3.125.0 u
   Panelu Požari za obrazac: preimenovanje identifikatora + localStorage
   ključeva TRAŽI migraciju starog ključa, jer inače tiho briše korisnikove
   već sačuvane podatke).

## Važeći cilj — 2026-10-01, v1.9.9 (stanje 2026-10-13: v3.0.0, grana claude/elegant-mayer-4lxj53)

Slanje projekata/vlaka/doznake ostaje RUČNO kroz Meni → Server. Historijski
uvodni opis „sync čim se pojavi internet” nije aktuelna politika slanja.
Optimizacije moraju čuvati lokalne podatke i ručni režim. Oporavak neposlanih
vlaka preskače identičan već sačuvan red; novije lokalne izmjene i dalje ga
ažuriraju. Privremeni pad servera tokom ručnog slanja GPS serije prekida
prolaz bez pojedinačnog bombardovanja servera. Detalji: docs/CODEX_CONTEXT.md,
odjeljak 14. Novi APK zahtijeva regeneraciju assets i puni build.

### Lokalno spremanje — 2.0.0

Doznaka mora potvrditi trajni bafer prije pomjeranja lokalne geometrije i
filtera udaljenosti. `_tragRegAdd` može vratiti null pri padu trajnog upisa:
pozivalac tada ne smije potvrditi završetak niti obrisati crash snapshot.
Oporavljeni jednobojni pojas crta se jednom linijom, bez sloja po segmentu.

### Potvrda ručnog slanja — 2.0.1

Nulti broj izmijenjenih redova nije potvrda slanja statusa/zone: provjeriti
vraćeni ciljani ID. Nepoznat tip operacije ne smije biti obrisan iz queue.
Vlasnika provjeriti odmah nakon mrežnog odgovora, prije lokalne migracije
ID-jeva/keša. Jedan ručni ciklus pripada nalogu koji ga je započeo.

### Karte i build — 2.0.2

Bitmap keš SQLite karte ima tvrdu granicu 300 objekata. APK build obavezno pokreće `syncWebAssets`, provjerava verzije i required assets; CI SHA-256 poredi APK sa izvornim fajlovima. Wrapper JAR je sada vraćen i checksum-provjeren; lokalno okruženje nema DNS pristup Gradle distribuciji.

### Karta i Dodaj fajl — natpis "uživo", tab "Sa servera" (nakon v3.0.2)
- Pilula realtime sinhronizacije na karti više ne ispisuje "uživo" (CSS `::after` uklonjen); ostaje samo zelena tačka u pilulu kad je realtime aktivan.
- "Dodaj fajl na kartu" ima treći tab **KML sa servera** (`#layer-import-server`) u koji je prebačen katalog "KML iz KARTA APP" (`.kml-drive`, ID-jevi nepromijenjeni, pa `KmlDownloads` radi isto). Tab KML sada sadrži samo lokalni izbor fajla. `layerImportTab` zna tri taba; na ≤420 px tabovi su stupci bez podnatpisa da stanu u 320 px.

### Admin bez taba Korisnici na slabom signalu (v3.0.4)
- Vidljivost tabova i stavki menija po ulozi bila je SAMO u `sbLoadProfile()`. Offline-first ulaz na keširanom profilu (`_ulazNaKesu`, auto-login fallback) postavlja `sbProfile = cached` i zove `showApp()` bez `sbLoadProfile()`, a `#admin-tab-btn` je u markupu `display:none` — admin na lošem signalu nije dobijao tab Korisnici (ni Obavještenja/Teren/meni stavke). Izdvojeno u `_primijeniUlogeUI(data)` (idempotentno) i zove ga `showApp()` za SVAKI ulaz. Test: `tests/js/uloge-offline-ui.test.js`.
- v3.0.5: `_primijeniUlogeUI` usput puni i `p-ime`/`p-sumarija` i `_menuIdentityRender()` — ista klasa propusta (offline ulaz na kešu nije zvao `sbLoadProfile`). Svaki novi UI koji zavisi od profila ide u tu funkciju, ne samo u `sbLoadProfile`.

### Studio vlaka — "Nacrtaj vlake u odjelu" (v3.0.7)
- Dugme u detaljima aktivnog projekta (uz "Nacrtaj vlaku ručno") otvara `#vsd-panel` (`vlakeStudioOpen/Close/Finish`, kod `_vsd*` ispred "Uvoz vlake iz fajla"): lista vlaka/krakova odjela, ＋ Vlaka (N), ⊕ Krak L/D (L/D) od izabrane, ▶ Nastavi (C), Poništi, Zumiraj (F).
- **Namjerno NE koristi `addline` alat ni crosshair sredine karte** (to je dodirni tok za teren) — kursor miša bira tačku: klik = tačka, dvoklik/Enter = kraj, desni klik/Backspace/Ctrl+Z = poništi, Shift = bez hvatanja, Esc = olovka gore pa izlaz. Rubber-band linija sa dužinom segmenta.
- **Model "olovka"**: `_vsdPen` — nova vlaka/krak kreću sa spuštenom olovkom; postojeća se bira bez nje (klik na liniju ili u listi), da je slučajan klik ne produži. Poništavanje ne ide ispod `_vsdPenBase` (tačke postojeće vlake su zaštićene).
- Hvatanje (`_vsdSnapTo`, čista funkcija, čvor ima prednost za ≤4 px): prva tačka kraka se lijepi na roditelja do 60 px (+ `junctionOnParent`), ostale tačke na tuđe čvorove/segmente do 12 px. **Dvoklik**: drugi klik može ostaviti gotovo istu tačku (<2 m) — `_vsdDbl` je skida. Ne uvoditi "guard 300 ms" poslije dvoklika: guta prvi klik sljedeće vlake (uhvaćeno testom).
- Poslije završene glavne vlake (≥2 tačke) odmah počinje sljedeća (`tvlake_vsd_autonext`); prazna/jednotačkasta nova vlaka se odbacuje (`_dropEmptyVlaka`). Lager se u studiju NE pita (prekidao bi tok) — dodjeljuje se naknadno.
- Svi `var _vsdOn` guardi (klik karte, klik linije, `switchTab`, `_updFabVisibility` — sakriva samo `#action-bar`, gornje kontrole ostaju) moraju ostati; napuštanje Karte zatvara studio.
- Testovi: `tests/js/vlake-studio.test.js` (8), `tests/browser/vlake-studio.py` (stvaran miš nad stvarnim Leafletom i kodom). `menu-tools.py` pada i bez ovih izmjena (NaN LatLng) — nije povezano.

### Login — autofill prekidao kucanje (nakon v3.0.9)
- Na Androidu Google autofill nudi spremljene prijave ("Ćehić — appassets.androidplatform.net") preko polja PIN-a i prekida kucanje; `autocomplete="off"` ga NE zaustavlja. Sad: PIN `autocomplete="new-password"` (i oba PIN polja registracije), nekredencijalna `name="dm-*"`, `data-lpignore`/`data-1p-ignore`, i **Java** `webView.setImportantForAutofill(NO_EXCLUDE_DESCENDANTS)` (konačno rješenje — traži pun APK build, CI ga radi).
- Enter vodi ime → prezime → PIN → prijava (`_authEnter`), tastatura pokazuje "Dalje"/"Idi"; dugme PRIKAŽI/SAKRIJ PIN (`_authPinPrikazi`, 44 px meta). Test: `tests/js/login-unos.test.js`.

### Studio vlaka — uređivanje (v3.0.10)
- Izabrana vlaka s podignutom olovkom dobija **ručke** na tačkama (`_vsdHandlesBuild`, `.vsd-h`, najviše `_VSD_HANDLE_MAX`=800): povlačenje pomjera tačku (na kraju hvatanje za tuđe čvorove), desni klik briše tačku (min. 2; blokirano ako vlaka ima krakove jer bi se pomjerili `junctionOnParent` indeksi). **Leaflet Draggable ignoriše povlačenje uz Shift** — zato Shift ne vrijedi za ručke.
- **F2 / ✎ Preimenuj** (`_vsdPreimenuj`, samo glavna vlaka bez krakova, ide kroz `renameVlaka`) i **Delete / 🗑 Obriši** (`_vsdObrisi`, `_dlgConfirm`, odbija vlaku s krakovima — prvo se brišu krakovi; reindeksira `_vlakaSaveTimers` kao standardno brisanje).
- Test: `tests/browser/vlake-studio.py` (ručke, brisanje tačke, preimenovanje, brisanje).

### Studio vlaka na telefonu (v3.0.11)
- Na ≤700 px panel je `position:fixed` (z 3000), zadano SKLOPLJEN (`_vsdSkl`, `.vsd-skl` krije `.vsd-extra`: lista, opcije, pomoć) — tanka traka umjesto pola ekrana koji je prekrivao kartu. ✕ i ▾/▴ su mete 44 px; zaglavlje je sticky. Prije je panel (absolute, 48vh) mogao ostati nedostižan.

### Studio vlaka — Poništi je dodavao tačku ispod dugmeta (poslije v3.0.11)
- Reprodukovano Playwright dodirom (390 px, has_touch): tap na "Poništi" je skinuo tačku i ODMAH dodao novu na mjestu dugmeta. Panel je bio dijete `#map` (host = roditelj `#manual-draw-panel`, koji je unutar `#map`), pa je dodir stizao i do Leafleta. Sad je `#vsd-panel` u `document.body` (fixed), a `_vsdIzPanela(e)` dodatno odbacuje klik/dvoklik/desni klik karte čiji je cilj u panelu ili koji stiže < 450 ms poslije dodira panela (`_vsdPanelT`). Test u `tests/browser/vlake-studio.py` (panel u harnessu je unutar `#map` kao u produkciji).
- Panel pojednostavljen: jedna traka radnji koja se mijenja po stanju — crtanje: Poništi + Završi; inače: Nova, Nastavi, Krak L/D. Zumiraj/Ime/Obriši, lista i pomoć su "dodatno" (na telefonu iza ☰). Tekst pomoći razlikuje dodir i miš (`pointer:coarse`).

### Studio vlaka — historija izmjena i GPS tačka (v3.1.0)
- **Poništi vraća SVAKU izmjenu izabrane vlake**, ne samo nove tačke: `_vsdZapamti(v)` pamti kopiju `pts` + `junctionOnParent` PRIJE svake izmjene (nova tačka, `dragstart` ručke, brisanje tačke), najviše `_VSD_IST_MAX`=200. Historija pripada JEDNOJ vlaci (`_vsdIstV`) — prva izmjena druge vlake je briše; povratak na vlaku bez izmjena je zadržava. Čisti se pri zatvaranju studija i brisanju vlake. Dok je olovka gore, uz ime stoji ↩ (`.vsd-undo`) samo ako historija postoji. Dvoklik koji skida duplu tačku skida i njen zapis (inače bi prvi ↩ bio prazan korak). Bez historije ostaje stari pad na `pts.pop()` iznad `_vsdPenBase`.
- **📍 Ovdje / G** (`_vsdTackaGps`, samo dok je olovka spuštena i postoji `lastP`): tačka na GPS poziciji kroz isti put kao dodir (`_vsdDodajTacku` — hvatanje, spoj kraka na roditelja). Tačnost > 30 m daje upozorenje. `lastP` je `let` na ~15669, pa se čita u `try`.
- Test: `tests/browser/vlake-studio.py` (Ctrl+Z vraća pomjerenu tačku, G dodaje GPS tačku, tri dugmeta staju na 390 px).

### Studio vlaka — naziv po izboru, početak kraka, popis lagera (v3.1.1)
- **Naziv nove vlake/kraka bira korisnik**: `_vsdNova`/`_vsdKrak` su `async` i pitaju kroz `_dlgPrompt` (prijedlog = sljedeći slobodan, Enter ga prihvata). Provjera je čista funkcija `_vsdImeProvjera(unos, roditelj, pid)`: vlaka "5"/"T5", krak "3"/"T1.3"; duplikat u odjelu se odbija i dijalog se ponavlja sa razlogom. Strana kraka ide iz PARNOSTI broja (kao `noviKrakStranaPick`), ne iz pritisnutog L/D. `_vsdPitam` blokira klik karte i tipke dok je dijalog otvoren; odustajanje ne pravi ništa.
- **Početak kraka je UVIJEK na roditelju** (`_vsdKrakPocetak`, tolerancija bez granice — dodir bilo gdje bira najbližu tačku na roditelju; Shift tu ne važi). Postojećem kraku se početak pomjera zelenom ručkom (`.vsd-h-start`) — pušta se na roditelja i preračuna `junctionOnParent`; ta ručka se ne briše.
- **Izabran krak pokazuje roditelja**: žuti obrub (`_vsdRodLayer`, `interactive:false`, isti renderer kao vlake — ne pravi novi canvas), karta zumira na roditelja+krak samo kad nisu u prikazu i samo pri PROMJENI izbora (`_vsdRodZa`), a panel piše "↳ krak vlake T1" (dugme bira roditelja).
- **🏷 Lageri** (`_vsdLagerOtvori`): forma za sve glavne vlake + krakove "na putu" (`_vsdLagerKandidati`), "⚡ Popuni" (`_vsdLagerPopuni`, čista: lager ≤20 m od već upisanog dobija isti broj, inače L{br} ili prvi slobodan; zauzeti iz `_lagerZauzeti` — lokalno + šumarija na serveru, izdvojeno iz `nextLagerNum`), "✓ Sačuvaj" mijenja samo izmijenjene (`updateVlakaLabel` crta lager na karti + `sbFlushVlaka`). `_lagerRefTacka` je sad jedno mjesto za položaj lagera (koristi i `_showLagerDlg`). Kad postoje vlake bez lagera, pri dignutoj olovci stoji dugme "Popiši lagere — N bez broja", a toast pri zatvaranju studija ih broji.
- Test: `tests/browser/vlake-studio.py` (naziv iz dijaloga, provjera imena, početak kraka ostaje na roditelju, popis/čuvanje lagera, isti lager ≤20 m).

### Aktiviranje projekta ne pomjera kartu (poslije v3.1.1)
- `aktivirajProjekt` je 400 ms poslije aktivacije prebacivao na Kartu i radio `fitBounds` na granicu odjela iz KML-a — korisnik koji stoji na terenu je izgubio svoj prikaz. Uklonjeno: pogled ostaje gdje jest. Zum na odjel postoji samo kao izričita radnja ("Zoom na odjel" u detaljima projekta, "Prikaži na karti" u upravljanju projektima, otvaranje Studija vlaka). Istaknuta granica odjela (`_showProjektOdjelHighlight`) se i dalje crta.

### Studio vlaka — bafer (poslije v3.1.1)
- **Bafer oko vlaka u Studiju** (🛡 / tipka **B**, `_vsdBufToggle`): koristi POSTOJEĆE `drawBuffers` (crvene zone = preklapanje vlaka) i ZAJEDNIČKI radijus `bufRadius` — nema novog nezavisnog radijusa (pravilo iz "Doznaka — analiza stabala"). Zadano ±40 m (lijevo 40 + desno 40), brzi izbor 30/40/50/60 i ✎ za svoj broj. Promjena u Studiju mijenja i "Bafer i preklapanje" i Doznaku/analizu stabala, i obrnuto.
- **Radijus je sad slobodan 10–300 m po strani** (ukupno 20–600, `_bufSirinaOk`), ne samo 60/80/100/120: oba selecta (`buf-sel`, `doz-buf-sel`) imaju "✎ Prilagođeno…" (`_bufIzbor` → `_bufTrazi`, unos je PO STRANI jer je bafer simetričan), a nestandardna širina dobija jednu privremenu opciju (`_bufSelPostavi`). Sačuvana širina (`tvlake_buffer_style`) se vraća i za prilagođene vrijednosti. Asimetričan bafer (različito lijevo/desno) NIJE podržan — `turf.buffer` je simetričan.
- Crta se tek 200 ms poslije zadnje izmjene (debounce u `_vsdBufOsvjezi`; `turf.intersect` po parovima je skup), a uključeno stanje se pamti (`tvlake_vsd_bafer`). Pri zatvaranju Studija se uklanja SAMO ono što je Studio nacrtao (`_vsdBufNacrtan`) — bafer koji je korisnik ranije upalio u alatu Vlake ostaje.
- Test: `tests/browser/vlake-studio.py` (zadano ±40, klik preko bafera i dalje dodaje tačku, širina poligona, chip 50, ✎ 25 → zajednički radijus, nevažeći unos, čišćenje pri zatvaranju).

### KML sa 50 000 tačaka odjednom (v3.1.2)
- **Mjereno, ne nagađano** (`tests/browser/kml-50000.py`, stvarni Leaflet + stvarni `pkml`/`pkmlStyled`/`_kmlHitTest`): 50 000 tačaka je trajalo ~3,5 s (parse 0,8 + građenje 1,8 + dodavanje 0,35 + crtanje 0,6) uz ~125 MB heapa; sad ~2,3 s i ~84 MB. Na telefonu je to višestruko više, pa je svaki udio bitan.
- **Najskuplje je bilo po-tački vezivanje**: `bindTooltip` + `_bindKmlPopup` (zatvaranje + 2 listenera) po svakoj tački. Tačke sad dobijaju JEDAN listener na `featureGroup`-u (`_kmlGrpClick`/`_kmlGrpTip`) — Leaflet propagira događaj sloja grupi kao `e.layer`. Tooltip se pravi tek pri prvom prelasku preko tačke (`_kmlTipDone`). **Nova tačka u KML grupi ne smije ponovo ići kroz `bindTooltip`/`_bindKmlPopup` po sloju** — test to čuva. Linije i poligoni su nepromijenjeni (njih je malo, a trebaju hit-sloj).
- `querySelector` po Placemark-u zamijenjen `getElementsByTagName` (višestruko brži), `_parseKmlExtData` se preskače kad nema `ExtendedData`.
- Pravi hover/klik mišem na tačku iz 50 000 provjeren u browser testu (`opened`, `.leaflet-tooltip`); hover traži barem jedan ranije `mousemove` (canvas hover je throttle-an) — test zato miče miš u koracima.
- Node test `tests/js/kml-50000.test.js`: `_kmlHitTest` nad 50 000 slojeva (~40 ms) + invarijante koda; browser test je dodan u `codex-webview.yml`.
- Sadržaj lokalno uvezenog KML-a ide u IndexedDB (`_kmlcSave`), ne u localStorage, pa kvota od ~5 MB ne ograničava veliki fajl.
- Uz ovo izdanje idu i ranija dva lokalna commita: aktiviranje projekta više ne pomjera kartu, i bafer u Studiju vlaka.

### Login — "Predloži jaku lozinku" na PIN-u (poslije v3.1.2)
- `autocomplete="new-password"` (v3.0.9) je zaustavilo ponudu SPREMLJENIH prijava, ali je upravo zato Chrome/Google upravljač lozinki nudio "Predloži jaku lozinku" — svako `type="password"` polje se tretira kao lozinka. PIN nije lozinka, pa su `auth-pin`, `reg-pin` i `reg-pin2` sad `type="text"` + `inputmode="numeric"` + `autocomplete="off"`, maskirani CSS-om (`.pin-maska`, `-webkit-text-security: disc`). PRIKAŽI/SAKRIJ prebacuje klasu, ne `type`. **Ne vraćati `type="password"` na PIN polja.** Test: `tests/js/login-unos.test.js`.

### Offline prijava poslije odjave na terenu (v3.1.4)
- **Uzrok zaključavanja**: offline prijava (`prijavaIzKesa` u `doLogin`) je provjeravala ime+PIN iz `tvlake_saved_user`, a `doLogout` ga briše (`_clearSavedUser`, da se PIN ne pre-popunjava na dijeljenom telefonu). Korisnik koji se odjavi bez signala je zato ostajao izvan app-a ("ponovna prijava nakon odjave traži internet") iako mu je profil (`_profileLoad`) i sav lokalni rad ostao na telefonu.
- **Rješenje**: odvojen zapis samo za PROVJERU, `tvlake_offline_cred_v1` (`_offCredSpremi/_offCredProvjeri`): ključ je ime+prezime (mala slova, bez razmaka na krajevima), vrijednost `{uid, h}` gdje je `h` SHA-256 sa solju — PIN se NE čuva otvoreno (bez `crypto.subtle` pada na slabiji `p:` oblik, ne gori od starog `saved`). Piše se pri SVAKOJ uspješnoj prijavi (i kad "Ostani prijavljen" nije označeno), **odjava ga NE briše**, a polja za prijavu se i dalje ne pre-popunjavaju. `_offCredMigracija` pri učitavanju prepiše postojeći `saved` zapis, pa i uređaji prijavljeni prije ovog izdanja rade bez nove online prijave. Stari `saved` provjera ostaje kao rezerva.
- `prijavaIzKesa` je sad `async` (sva tri poziva u `doLogin` imaju `await`) i profil traži po `uid` iz provjere (`_profileLoad(uid)`), ne "zadnji profil na uređaju".
- **"Nema interneta / server nije dostupan" kad net STVARNO postoji**: izmjereno stanje veze ('nema'/'slaba') iz uzoraka sa terena živi do 10 min i u memoriji preživi povratak signala. Izričita prijava sa mrežom sad briše te stare uzorke (`_netUzorci=[]`) prije `_mrezaSila`, pa vrata transporta i značka ne drže stanje od prije. Poruka kad nema ni mreže ni sačuvane prijave je sad tačna ("nema sačuvane prijave za ove podatke"), umjesto "traži internet".
- Test: `tests/js/offline-prijava-poslije-odjave.test.js`; `auth-network-277.test.js` mock dopunjen. **Provjera na uređaju**: prijavi se s netom, odjavi se u avionskom modu, prijavi se ponovo istim imenom/PINom (treba "📴 Offline prijava"). Pogrešan PIN bez neta mora odbiti.

### CI pad v3.1.2–v3.1.4 — browser testovi sa ručno nabrojanim funkcijama (v3.1.5)
- Tri uzastopna CI pada (#293–#295), pa releasei v3.1.2–v3.1.4 NISU objavljeni. Uzrok nije bio app nego testovi `preferences-266.py` i `menu-tools.py`: izvlače iz `index.html` samo IMENOVANE funkcije, a `pkml`/`pkmlStyled` su dobili nove zavisnosti (`_kmlPointClick`, `_kmlGrpClick`, `_kmlGrpTip`), `_syncBufRadiusEverywhere` je dobio `_bufSirinaOk`/`_bufSelPostavi`/`_vsdOn`/`_vsdRender`. Tiha `ReferenceError` unutar try/catch → KML sloj se nije napravio → `kmlLs[0]` undefined.
- **Pravilo**: kad funkcija dobije novu zavisnost, grep `tests/browser/*.py` za njeno ime i dopuni liste `names`. Prije push-a pokrenuti SVE browser testove iz workflowa, ne samo nove.
- Lokalni Chromium: `UI_CHROMIUM=/opt/pw-browsers/chromium-1194/chrome-linux/chrome`.

### Labele vlaka/kraka i lagera — idealan položaj, rotacija, ručno uređivanje (nakon v3.1.5)
- **Labela se više NE stavlja na čvorište.** Krak je ranije imao labelu na `pts[0]` (spoj s roditeljem), pa su se kod gustih krakova labele gomilale baš na spojevima. `_lblIdealno(pts, nm, junk, n, zauzeti)` je ČISTA funkcija (bez `map`/DOM, testabilna) koja bira položaj duž linije: kažnjava krivinu u prozoru labele, blizinu čvorišta (početak/kraj kraka, mjesta odakle polaze krakovi — `_lblJunkcije`), blizinu tuđih labela (`v._lblBox`, `_lblZauzetoOd`) i drugih labela iste vlake. Krak dobije jednu labelu (dvije ako je ≥ 600 m), matična vlaka 1–3 (`_labelFracs`).
- **Paralelno s linijom**: labela je CSS-om zarotirana na ugao linije (`translate(-50%,-50%) rotate() translateY(-9px)`, iznad linije u rotiranom okviru), ugao je uvijek u (−90°, 90°] da tekst nikad nije naopako. Ugao se računa u lokalnim metrima (konformno = isti kao na Mercator ekranu), zato ne zavisi od zuma.
- **Razmjera 1:10 000 (štampa)**: dužina labele u metrima računa se za 2,65 m/px (`_LBL_REF_MPP`) — placement je zato STABILAN pri zumiranju (labele ne skaču), a pri daljem zumu višak sakriva `_declutterVlakaLabels`. Za štampu `body.stampa-on{--vl-fs:13px}`. Nova dužina/font labele mora zadržati ovu referencu.
- **Declutter rotiranih labela koristi orijentisane pravougaonike (SAT, `_lblObb`/`_lblObbPresjek`)**, ne `getBoundingClientRect`: AABB dijagonalne labele je znatno veći od teksta i sakrivao bi labele koje se ne dodiruju. Ručno postavljene (`data-pin`) labele se obrađuju prve i nikad se ne sakrivaju.
- **Roditelj se preračunava kad se promijene čvorišta**: `updateVlakaLabel` kraka poredi potpis tačaka polaska krakova (`_lblJsig`) i ako se promijenio, ponovo crta labelu roditelja (potpis se upiše prije, pa nema beskonačne rekurzije).
- **Ručno uređivanje** (`_lblEditToggle`; ulazi: dugme "Labela" u popupu vlake `vpLabele`, dugme "Pomjeri / zaokreni labele" u Studiju vlaka): u tom načinu labele i lager postaju `interactive`+`draggable`, traka `#lbl-edit-bar` ima slajder ugla (−90…90), ↺/↻ ±15° i "Auto". Dodir bira labelu, povlačenje je pomjera. Gasi se pri štampi (`stampaOtvori`) i napuštanju Karte (`switchTab`). Zabranjeno tokom snimanja vlake.
  - **Labela imena** se pamti LOKALNO (`tvlake_lbl_ovr_v1`, ključ `projektId|nm`), ne šalje se na server (nema kolone, a migracije su ručne) — kolege vide automatski položaj. Preimenovanje vlake gubi ručni položaj. "Auto" ga briše.
  - **Lager** putuje u postojeću `lager_pt` jsonb kolonu kao `{la,lo,rot,u:1}` (bez migracije) — rotacija se šalje i kolegama. `u:1` znači "postavilo ovo uređivanje": "Auto" tada vraća zadani položaj, a ručno postavljen lager ("Pomjeri lager") gubi samo rotaciju. `VlakaLager.content` rotira simbol+broj oko centra simbola (`rotOf`).
  - U načinu uređivanja su SVE primarne labele `pin` (inače bi declutter sakrio labelu koju korisnik upravo hoće uhvatiti).
- **Zamke**: `_lblEdit`/`_lblSel`/`_lblOvrMem` su `var` (ne `let`) jer se `updateVlakaLabel` zna pozvati prije nego izvršavanje stigne do deklaracije (TDZ); literal ključa localStorage u funkciji iz istog razloga. `_vsdRender` čita `_lblEdit` preko `typeof` (fixture testovi ga nemaju). Moje `@media print` pravilo NE smije stajati ispred pravog `@media print {` bloka (`stampa.test.js` traži prvi na koji naiđe) — koristi `body.stampa-on …`. `vlaka-lager.js` u fixture testu traži `#lager-position-toolbar`.
- Testovi: `tests/js/labele-vlaka.test.js` (17: ne na čvorištu, krivina, ugao, zauzeti, n=3, OBB, lager rotacija), `tests/browser/labele-vlaka.py` (stvarni miš: klik, slajder, povlačenje labele i lagera, restart, Auto, pin prednost; u `codex-webview.yml`). Vizuelno provjereno na 4 vlake × 5 krakova pri 1:10 000.

### Pregled štampe na desktopu + Studio: smjer izvoza, dvosmjer, stil linija (nakon v3.1.5)
- **Desktop pregled štampe**: `@media (min-width:900px) and (hover:hover)` pretvara `#stampa-kontrole` u zbijen flex-pojas (max 30vh, bez `.stk-hint`, dugmad 30 px). `_stpRaspored` već mjeri stvarnu visinu panela (`kon.offsetHeight`), pa karta sama poraste. Telefon (donji list) nepromijenjen. Pravila moraju imati `html body.stampa-on` prefiks jer `html #stampa-kontrole .stk-chip` (min-height 44) ima visoku specifičnost.
- **Studio vlaka — "↗ Izvoz drvne mase"** (`VlakaDirection.studioHtml/studioMode/studioPick/studioPlacement`): smjer (auto/početak/kraj/dvosmjer/bez), tačka dvosmjera (lijevo i desno strelice pokazuju prema putu — postojeći `markerPlan`) i položaj strelica **Na vlaci / Pored vlake** (`placement`, vrijedi za cijeli projekat, `prefsKey(projekat)`). Izbor tačke dvosmjera koristi POSTOJEĆI `startPick`; zato `_vsdClick`/`_vsdCtx` moraju vraćati ranije dok je `VlakaDirection.isPicking()` — inače bi isti klik dodao tačku vlake. Dugme je blokirano dok je olovka spuštena. Pick-handler poslije upisa zove `studioRefresh()` da se panel osvježi.
- **Stil linija** u Studiju: dugmad otvaraju postojeće `openStilLinija()` i `openVlakaStyle()` (nema paralelnog stanja stila).
- Testovi: `tests/js/vlaka-direction.test.js` (Studio kontrole), `tests/js/stampa.test.js` (desktop blok).

### v3.1.6 — Studio: veličina/debljina/boja strelica (`VlakaDirection.studioSetting`, po projektu), uz položaj, dvosmjer i prečice na stil linija i pomjeranje labela/lagera.

### Oznaka lagera — "L4" se čitao kao "l4" (nakon v3.1.6)
- Na 9 px bold sans-serif velikom slovu L jedva se vidi stopa, pa liči na malo l. Tekst lagera sad ide u monospace fontu (stopa na L je široka), težina 900, mali razmak slova, a zadana veličina je 11 px (bilo 9; korisnikov izbor `lagerLabel` se i dalje poštuje). Font-familije u `static/js/vlaka-lager.js` pisati BEZ navodnika (višerječna imena nenavedena) — stil je unutar JS stringa pod jednostrukim navodnicima.

### Studio vlaka — preklapanje sekcija i dvosmjer iz Studija (poslije v3.1.6)
- `#vsd-panel` je fiksne visine (`top`/`bottom`) sa `overflow:hidden`, a sa dodatkom "↗ Izvoz drvne mase" sadržaj više nije stajao: flex-djeca su se stiskala (`flex-shrink:1`) pa im je sadržaj prelazio preko susjedne sekcije — dugme "Odredi tačku dvosmjera" je moglo završiti ISPOD druge sekcije i klik ga nije dostizao ("dvosmjer ne radi u Studiju"). Sad `overflow-y:auto`, `#vsd-panel > * {flex-shrink:0}`, a `.vsd-list` je `flex:1 0 auto` sa `max-height:240px` — panel se skrola umjesto da se sekcije gnječe.
- Sama logika izbora tačke iz Studija (`studioMode/studioPick` → `VlakaDirection.startPick` → klik na vlaku) je provjerena stvarnim `vlaka-direction.js` u fixture-u `tests/browser/vlake-studio.py` i radi; fixture sad učitava taj fajl (+ pane `vlakeLabels`, `ptAtFrac`, `ptDist`). **Zamka**: bez pane-a `vlakeLabels` `L.canvas({pane})` baca PRIJE `map.on('click', handler)` — izbor tiho ne radi.
- Nepotvrđeno na uređaju: ako se dvosmjer u Studiju i dalje ne može odrediti poslije ovoga, uzrok nije raspored panela nego stanje koje fixture ne oponaša (npr. `startPick` zaštite: `activeTool`/`_msrOn`/`recOn`) — pročitati toast, on kaže koja zaštita je okinula.

### v3.1.7 — brzina declutter-a labela
- `_lblObbPresjek` prvo odbacuje parove čija su središta dalja od zbira poluDijagonala (jeftino, bez SAT osa) — u gustoj mreži labela većina parova se ne može dodirnuti, a `_declutterVlakaLabels` poredi svaku labelu sa svim zadržanim (O(n²)) na svaki zum/pomak. Ishod je identičan (samo ranije `false`); testovi labela prolaze. Mjerenje na uređaju nije rađeno — nema veće izmjene startupa (glavni inline JS blok ostaje zaseban, veliki posao).

### Studio vlaka — "Izvoz drvne mase" je sklopiv (poslije v3.1.7)
- Blok je `<details class="vsd-dir">` (zadano SKLOPLJEN, u naslovu piše trenutni smjer). Stanje se pamti u `tvlake_vsd_dir_otvoreno` (`VlakaDirection.studioToggle`) jer `_vsdRender` cijeli panel crta iznova pri svakoj izmjeni — stanje u DOM-u bi se izgubilo. Kad je sklopljen, `inner_text()` ne vidi sadržaj (u testovima `text_content()`).

### v3.1.8 — brojač stavki za slanje se lomio u dva reda
- Kad je na čekanju 10+ stavki, druga cifra je skakala u novi red: `#mdrop-server-cnt` (Meni → "Pošalji na server") je flex-dijete koje se stišće, a ni bedž ni broj nisu imali `white-space:nowrap`. Dodano `nowrap` + `flex-shrink:0` na kontejner, bedž i broj u gornjoj traci (`#sync-badge-cnt`) i na broj u redovima panela Server. Novi brojač uz tekst mora imati `nowrap`.

### Studio vlaka — lageri: veličina, pomjeranje, slovo L; "Stil vlaka" (poslije v3.1.8)
- Forma "🏷 Lageri" ima ± za veličinu (projektni `lagerScale` ±10 %, `lagerLabel` ±2 px, kroz `_bojaChange`, isti stil kao u Stil vlaka) i dugme ↗ po redu koje poziva postojeći `VlakaLager.startPlace('own:'+i)` (klik na kartu; aktivno samo za sačuvan lager).
- Slovo L na lageru se crta kao SVG oblik (`VlakaLager.labelHtml`), ne fontom: na Androidu fallback fontovi na 9–12 px daju L bez vidljive stope pa se čita kao "l". Ostatak oznake je velikim slovima.
- Studio: dugme "Stil linija" uklonjeno (ne odnosi se na vlake); jedno dugme "🎨 Stil vlaka" otvara `openVlakaStyle()` (boje, debljina, vrsta, strelice, lager). Iz Studija su uklonjene kontrole veličine/debljine/boje strelica (dupliciraju Stil vlaka); ostaju smjer izvoza, tačka dvosmjera i položaj strelica.

### Studio vlaka — sekcije "Stil vlaka" i "Oznake vlaka i lageri" (v3.1.9)
- Dugmad "Stil vlaka" i "Pomjeri / zaokreni labele" zamijenjena sa dvije sklopive sekcije (`_vsdSekStilHtml`, `_vsdSekOznakeHtml`; stanje u `tvlake_vsd_sek_<ključ>` jer se panel crta iznova). **Stil vlaka**: boja vlake/kraka, debljina, vrsta linije, obris — direktno kroz `_bojaChange` (isti projektni stil kao Meni → Stil i boja vlaka, nema drugog stanja) + "Sve postavke stila…" (`openVlakaStyle`, zajednički stil i strelice). **Oznake vlaka i lageri**: popis lagera (sa ↗ po lageru), pomjeri/zaokreni oznake i lagere (`_lblEditToggle`), veličina lagera ±. Dugme "Stil linija" ne postoji u Studiju (trag/mjerenje, ne vlake).
- Test locira blok smjera izvoza sa `.vsd-dir:has(select)` — u panelu su sada tri `.vsd-dir`.

### CI je padao od v3.1.7 pa APK nije objavljivan (v3.2.2)
- Release je stao na v3.1.6 jer je korak "Pregled Menija, projekata, Dnevnog moda i štampe" pao na `tests/browser/vlaka-style-286.py`: test je tražio zadanu veličinu oznake lagera 9 px, a od v3.1.6 zadano je 11 px (monospace, čitljivije "L"). Stranica je bila uredna (Pages deploy zeleno), samo APK/release job se preskakao. **Pravilo**: poslije svakog pusha provjeriti `actions_list` za "CODEX WebView provjera i APK" — zelen Pages deploy NE znači da je APK objavljen. Popravljen test (font 11).

### CI emulator korak pao na trci u testu (v3.2.3)
- Poslije ispravke browser testa (v3.2.2) APK je i dalje stajao: korak "Android Explorer WebView i OCR bez interneta" je pao na `MapDownloadsTest.publishedGithubMapsKeepBothPeriodsAndRecoverCachedJobsOffline` (`expected:<paused> but was:<idle>`). Test je čitao `recovered.statuses()` odmah poslije `enqueue()`, prije nego se posao upiše u prefs — trka u testu, Java aplikacije nije bila kriva. Sad ponavlja čitanje do 5 s.
- **Kako naći uzrok bez Actions artefakta**: `get_job_logs` sa `return_content:true, tail_lines:760` sprema log u fajl; grep po `TestRunner|##\[error\]|expected` daje tačan test i red (log je inače 99 % logcat šuma). Skripta `explorer-offline.sh` ključne redove ispisuje tek pri padu.
- Pad ovog koraka znači da su svi raniji koraci (JS, browser) prošli — gledati `steps[].conclusion` u `list_workflow_jobs`, ne samo ukupni ishod.

### Meni → "Preuzmi APK fajl" — samo admin (poslije v3.2.4)
- Stavka `#menu-apk-download` ispod "Ažuriraj aplikaciju", u markupu `hidden`, a `_primijeniUlogeUI` je otkriva samo adminu (radi i pri offline ulazu na kešu). `preuzmiApkAdmin()` dodatno provjerava `sbProfile.is_admin`.
- Čita `/releases?per_page=1` (kao `_checkLatestVersion` — `/releases/latest` isključuje prerelease), `_apkAssetIzReleasea` uzima `.apk` sa `state:'uploaded'` i `https` URL-om. Nudi Preuzmi / Kopiraj link; bez mreže nudi stranicu sa verzijama.
- U APK-u preuzimanje je `location.href` na vanjski URL → postojeći `shouldOverrideUrlLoading` → `ACTION_VIEW` (preglednik preuzima), bez Java izmjene; u webapp-u `<a target=_blank>`. Test: `tests/js/apk-preuzmi-admin.test.js`.

### Studio vlaka — pregled i raspored (poslije v3.2.5)
- Lista vlaka (glavni pregled odjela) je stajala na DNU panela, ispod Oznaka/Stila/Bafera, pa se bez skrolanja nije vidjela. Novi redoslijed: zaglavlje → sažetak odjela (`_vsdPregled`/`_vsdPregledHtml`: broj vlaka + krakova, dužina mreže, gustoća m/ha iz površine projekta, lageri sa brojem/ukupno — narandžasto kad fali) → izabrana vlaka sa svojim radnjama (Zumiraj/Ime/Obriši sada uz nju, `.vsd-mini`, umjesto reda tri onemogućena dugmeta) → glavne radnje → "Vlake u odjelu" (lista sa oznakom lagera po redu, `_vsdLagerZnak`) → "Alati" (bafer, izvoz, oznake, stil, auto) → sklopive prečice (`tvlake_vsd_sek_pomoc`).
- Zatvorene `<details class="vsd-dir">` imaju `gap:0` i strelicu `›` — inače je zatvorena sekcija nosila prazan pojas ispod naslova (gap prema skrivenom sadržaju).
- `.vsd-list` je `flex:none` (više ne raste u prazan prostor). Testovi i dalje traže `.vsd-main` sa tačno 3 dugmeta dok je olovka spuštena, `.vsd-baf .vsd-b`, `.vsd-dir:has(select)`.

### Izvještaj odjela — pregled (poslije v3.2.5)
- Stanje analize i izabrana granica su JEDNA kartica: `#dr-selection` je unutar `#dr-analysis-state` (bez prefiksa "Odabrana granica"), a `#dr-view` ("Na kartu") je u istoj kartici i skriven dok nema granice. `.dr-actions` se prikazuje samo kad je `#dr-calculate` vidljiv.
- Podtab Pregled: KPI pločice (površina `#dr-area`, prosječan/najveći nagib, pretežna strana), rečenica-tumačenje `#dr-terrain-summary` (`summaryText`: vrsta terena po prosjeku, udio strmiji od 30 %, strana, visinska razlika — bez ponavljanja površine; test traži `%`), nadmorska visina, i "Raspodjela terena" (`#dr-dist`, složene trake nagiba i ekspozicije — dodir otvara podtab). `#dr-slopes`/`#dr-aspects` ostaju SAMO u svojim podtabovima (test).
- "Kopiraj sažetak izvještaja" (`DepartmentReport.copySummary`/`reportText`): tekst sa svim razredima, za poruku/izvještaj; clipboard pa `execCommand` rezerva.
- Razredi sa 0 % (`.dr-stat-zero`) su zbijeni (bez trake i "0 ha"), ali red ostaje — test broji 6/4 `.dr-stat-row`.

### CI: limit joba 45 min, Pages sa ove grane (v3.2.6)
- Run 315 je prošao sve testove i APK provjere, ali `playwright install --with-deps` je 13 min čekao `azure.archive.ubuntu.com`, pa je job pogodio stari limit (25 min) usred emulator testa — "cancelled", Release nije objavljen. Limit je sad 45 min; zeleni run inače traje ~15–20 min. "cancelled" na ovom jobu prvo provjeriti trajanje koraka, ne kod.
- "Deploy GitHub Pages" sa `claude/inline-js-split` pada za ~2 s bez runnera (najvjerovatnije pravilo okruženja `github-pages` ne dozvoljava tu granu); webapp se ažurira kad korisnik spoji granu u `main`. Popravka je u postavkama repoa (Environments → github-pages → Deployment branches), ne u kodu.

### Izvještaj odjela — "Završi" i oznaka pada na kraju strelice (poslije v3.2.6)
- Dugme u traci crtanja poligona je sad **"Završi"** (zeleno, uvijek vidljivo, onemogućeno ispod 3 tačke; hint `#dr-draw-hint` kaže šta fali) — "Sačuvaj granicu" nije bilo prepoznato kao kraj crtanja. Strelica profila pada i oznaka "P1 · 12%" crtaju se na KRAJU linije (nizbrdo), ne na sredini.

### Dijeljenje kretanja — izbor primalaca, link/QR, obavijest za jednog primaoca (poslije v3.2.6)
- **Prozor `#share-sheet`** (`shareSheetOpen`; ulazi: Meni → "Dijeljenje kretanja", dugme "📍 Dijeli kretanje" u popupu "Moja lokacija", Teren kartica) zamjenjuje stari "jedan tap = svi kolege". Prikazuje SA KIM se dijeli (`_shareOpisPrimalaca`, i u crvenoj traci `#share-live-ind`) i ko je potvrdio da vidi ("✓ vidi te", `loc-ack`).
- **Kolege**: birač nudi SAMO istu šumariju (`_shareKolege` filtrira i po `kolegeMap[id].sumarija`, jer pregledni nalog učitava sve korisnike). "Svi iz šumarije" (`_shareSvi`) ili pojedinci (`_shareIds`), izbor se pamti (`tvlake_share_to_v1`). Poruka nosi `to` (lista), `all` i `sid` (sesija). **Primalac filtrira na klijentu** (`_shareJeMeni`) — broadcast kanal šumarije dobijaju svi njeni članovi, pa to NIJE tajnost prema kolegi koji hoće da prisluškuje; prazna lista bez `all` = zapis starijeg APK-a = "svima".
- **Izabrana SAMO JEDNA osoba** (`to.length===1 && !all`): ta osoba dobija baner `#share-pozivnica` (ostaje dok se ne zatvori, "Prikaži" vodi na kartu), vibraciju i, kad je aplikacija u pozadini, sistemsku obavijest. Grupa dobija samo toast kao prije. Obavijest ide JEDNOM po `sid` (`_shareNotified`) — marker nestaje poslije 30 s tišine, pa bi se bez toga "dijeli kretanje" ponavljalo na svaki prekid veze.
- **Terenski profil** (`isSpdField()`, sve je pod 'ŠPD US ŠUME') NEMA birač kolega nego samo **link / QR**: `_startShareKod` pravi šifru od 10 znakova (`_shareNoviKod`, bez I/L/O/0/1) i kanal `loc-kod-<ŠIFRA>`; link je `_LIVE_BASE + '?prati=' + šifra`, QR kodira taj link (postojeći `qrcode-gen`/`jsQR`). Primalac: skenira QR (`sharePratiSkeniraj`, koristi isti modal kamere kao QR pojasa doznake), ukuca šifru/link (`sharePratiUkucaj`) ili otvori link u webapp-u (`_followIzUrla` u `_startupRestore`). Praćenje se pamti po korisniku (`tvlake_share_follow_v1:<uid>`) i obnavlja pri pokretanju. Zaustavljanje poništava šifru. **Ko ima šifru, vidi** — nema liste dozvoljenih; zato šifra važi samo dok traje dijeljenje.
- **Nema servera ni migracije**: sve ide preko Realtime broadcasta, pa dijeljenje traje tačno dok pošiljalac drži uključeno i traži da primalac bude online. **Obavijest ne budi ugašenu aplikaciju** (za to treba push servis, FCM) — stiže dok je proces aplikacije živ.
- **Dijeljenje se više ne gasi kad se realtime kanal obnovi** (`_sbRemoveRtChannels` je ranije zvao `_stopShareLive` pa je korisnik tiho ostajao bez dijeljenja); `_sendLivePos` preskače otkucaje dok novi kanal nije spreman i traži obnovu najviše jednom u 30 s.
- **Java (traži pun build; CI je jedini kompajler)**: nova `AppNotifBridge.java` (`AndroidNotif.show(naslov, tijelo)`, kanal "Dijeljenje kretanja", `IMPORTANCE_HIGH`; Android WebView nema `window.Notification`) i `ShareBridge.shareText` (sistemski chooser za link — `navigator.share` u WebView-u ne radi). `POST_NOTIFICATIONS` se već traži pri pokretanju.
- **Link otvara webapp, ne APK**: nema App Links (traže `assetlinks.json` na domeni), pa u APK-u primalac koristi "Skeniraj QR" ili "Ukucaj šifru".
- Test: `tests/js/dijeljenje-kretanja.test.js` (22) nad STVARNIM blokom iz `glavni.js` (lažni kanali/DOM). Dva stvarna telefona nisu probana — to treba provjeriti na terenu (jedan dijeli, drugi izabran/skenira).

### Izvještaj odjela — tačnost nagiba, finiji DEM, oznake profila (poslije v3.2.6)
- **Nagib se računa Hornovim 3×3 kernelom** (`horn` u `department-report-worker.js`, standard u GIS-u), ne razlikom samo po osi. Na ravni su rezultati identični (postojeći analitički testovi prolaze), ali uz DEM šum (SRTM ±nekoliko m) je greška izmjerena ~40 % manja i nagib se manje precjenjuje na blagom terenu — test sa sjemenom (`department-report-277.test.js`) traži da Horn bude bar 20 % bolji od stare formule. Isti kernel koristi i praćenje profila (`gradient` u `profiles`). Razmak susjeda ostaje ~30 m (izvorni DEM je ~30 m; manji razmak bi samo pojačao interpolacijske stepenice). **Mapa "Nagib/Ekspozicija" (`DemQuality.gradient`) NIJE mijenjana** — tamo je razlika po osi, pa se brojke izvještaja i boje na toj karti mogu malo razići.
- **DEM zum počinje od z14** (bio z12): z12 uzorak je ~27 m, pa je odjel od 20 ha imao desetak ćelija. Kad pločice finijeg zuma nisu SVE dostupne (offline, nije preuzeto), računa se redom z13, z12… Pločice koje stvarno prekrivaju odjel moraju postojati; rubne (za susjedne ćelije) su dodatak. Veliki poligoni sami padaju na gruplji zum (limit 160 000 ćelija / 36 pločica). `MODEL` je 3 — stari sačuvani izračuni (računati drugom formulom) se ne prikazuju nego se preračunavaju kad ima DEM-a; offline bez DEM-a stari izvještaj nije dostupan do ponovnog izračuna.
- **Napomena o tačnosti** u izvještaju (`#dr-coverage`) kaže da je nagib procjena iz DEM-a (~30 m, ±nekoliko m visine), ne mjerenje na terenu; kratke strmine i mikroreljef se ne vide.
- **Strelica profila pada** ima vrh na donjem KRAJU linije, a oznaka "P3 · 12%" stoji odmah iza vrha (ne na sredini). Oznake se crtaju poslije `c.restore()`, **bez isijecanja poligonom** — profil završava na granici odjela, pa je oznaka uz vrh prva verzija bila odsječena (uhvaćeno na screenshotu).

### CI: runner pinovan na ubuntu-24.04 (v3.2.7)
- Run 317 je pao za 3 s na `playwright install --with-deps chromium`: `ubuntu-latest` je prešao na **Ubuntu 26.04**, a Playwright 1.55 ne podržava taj OS ("does not support chromium on ubuntu26.04-x64"). Nije bio kod aplikacije. `codex-webview.yml` sad koristi `ubuntu-24.04` (job `apk`); `deploy.yml`/`build.yml` ne instaliraju Playwright pa su ostali na `latest`. Kad se Playwright ažurira na verziju koja podržava 26.04, pin se može vratiti. Pad na koraku "Pregled Menija…" za 3 s znači grešku okruženja, ne testa — čitati kraj loga, ne postgres šum.

### Preglednik KML oznaka — kompaktan red (v3.6.3)
- Dugme `#oznake-btn` je ispod zvijezde (`#map-fav-btn`) i istaknuto tirkiznom bojom (`map-library.css`, kraj fajla). Zaglavlje panela više NIJE `sticky` (skrola se sa listom) i nosi samo "Preglednik KML oznaka" + broj stavki; uklonjeni natpis "SADRŽAJ KARTE", naslov "Fajlovi i oznake" i fusnota.
- Red (`row()` u `static/js/map-library.js`) je ~56 px umjesto ~170: značka vrste 32 px, naziv u jednom redu (dodir na naziv = Na karti), jedan red podataka, tri brze radnje desno — oko (`data-action=visibility`, `aria-label` Sakrij/Prikaži), meta (`zoom`), ⋯ (`edit` — otvara izvoz/brisanje + uređivač). "Dodijeli odjelu" je mala oker značka ispod podataka. Tabovi vrsta su jedan red sa horizontalnim skrolom.
- Testovi traže `data-action` na dugmadima i dostupna imena "Sakrij"/"Prikaži" — ne mijenjati u čiste ikone bez `aria-label`.
- **Zadani sort je "Najbliže sredini karte" (v3.6.4)**: sačuvani sort se poštuje samo uz `sortRucno` (korisnik ga je sam izabrao) — stari zapisi su nosili `department` samo jer je to bio zadani.

### Ažuriranje APK-a — prekidi i HTTP 5xx (v3.6.4)
- `preuzmiSaNastavkom`: prekid POSLIJE napretka (>256 KB) ne troši pokušaj (kapa 40 krugova); poruka nosi razlog (`kratkiRazlog`: "veza resetovana", "server ne odgovara", "GitHub server privremeno ne odgovara, HTTP 504"…), a 5xx čeka duže (5→30 s). Log `DendroUpdate`.
- APK se uzima samo kad je asset `state == "uploaded"`: release je vidljiv prije kraja CI uploada, pa je preuzimanje u tom prozoru davalo HTTP 504/404. Tada poruka kaže da se verzija upravo objavljuje.

### CI brži — browser testovi paralelno (v3.6.5)
- Korak "Pregled Menija…" je 53 browser testa vrtio redom (~8 od ~15 min do Release-a). Sad ih pokreće `tests/browser/run-ci.sh`: nezavisni po 3 paralelno (`xargs -P 3`), a testovi koji MJERE vrijeme ili su teški (`kml-50000`, `kml-tacke-canvas`, `field-five-hours`, `field-offline-5400`, `slow-render-289`) sami na kraju. Pad ispisuje zadnjih 40 redova tog testa (`::group::PAO …`). Lokalno: 3 min 40 s (bilo ~8 min).
- **Novi browser test se dodaje u `run-ci.sh`** (niz `PARALELNO`, ili `SAMI_LISTA` ako mjeri vrijeme), ne u workflow.
- **APK se preuzima preko API-ja (v3.6.6)**: `github.com/.../releases/download/...` je 2026-11-08 sistematski vraćao HTTP 504 poslije ~11 s (i za starije verzije, izmjereno i iz sandboxa), dok `api.github.com/repos/.../releases/assets/{id}` uz `Accept: application/octet-stream` odmah preusmjeri na isti CDN fajl (SHA-256 provjeren). `preuzmiSaNastavkom` sad prima listu izvora (API pa `browser_download_url`) i prelazi na sljedeći poslije pokušaja bez napretka. Stariji APK-ovi (≤ v3.6.5) imaju samo stari put — dok GitHub ne popravi 504, njima ažuriranje ne prolazi.
- **Provjera nove verzije pada na API limitu (v3.6.7)**: `api.github.com` bez prijave dozvoljava 60 zahtjeva/h po IP-u, a na mobilnoj mreži isti IP dijeli mnogo korisnika — API vrati 403 iako veza radi, a poruka je tvrdila "nema interneta". Sad: API se ponavlja jednom samo pri mrežnom padu, pa rezerva `releases.atom` (web feed, bez API limita, uključuje prerelease; APK se gradi kao `releases/download/<tag>/app-debug.apk`, bez veličine/sažetka). Poruka imenuje stvarni razlog (HTTP 403/429 = ograničen broj provjera). **Korisniku vidljiv tekst kaže "server", ne "GitHub"** (na zahtjev; komentari u kodu ostaju).
- **Stalni link na APK i preuzimanje za SVE korisnike (v3.6.8)**: CI objavljuje release kao `latest` (`prerelease:false`, `make_latest:"true"`), pa `https://github.com/pogonboskrupa/US-SUME/releases/latest/download/app-debug.apk` uvijek vodi na zadnji APK — radi u pregledniku bez prijave i bez API limita, i šalje se kolegama (Viber/SMS). `/releases?per_page=1` (UpdateBridge) to ne mijenja. Meni → "Preuzmi APK fajl" je sada za sve (bilo samo admin); kad API odbije, nudi stalni link; "Podijeli / kopiraj link" ide kroz `AndroidShare.shareText`. Panel ažuriranja pri grešci ima "Preuzmi u pregledniku" (`_APK_STALNI`). Stari APK-ovi (≤ v3.6.6) nemaju ni rezervu ni dugme — ažuriraju se svojim putem kad API nije pod limitom, ili preko stalnog linka.
- **"Preuzmi APK fajl" bez dijaloga (v3.6.9)**: na zahtjev — u APK-u zove `azurirajAplikaciju()` (isti native tok: preuzimanje + instalacija), bez mosta/webapp-a preglednik odmah preuzima `_APK_STALNI`. Nema više stranice sa verzijama ni GitHub API poziva iz JS-a za taj tok. `UpdateBridge` ima treću rezervu za provjeru verzije: HEAD na stalni link bez praćenja preusmjerenja, tag iz `Location` (`dohvatiIzStalnogLinka`, zajednički `objavaBezApi` sa feed rezervom). Redoslijed: API (uz veličinu/SHA-256) → `releases.atom` → stalni link.
- **Verzija aplikacije po korisniku u admin → Korisnici (v3.7.0)**: `user-activity.js` uz aktivnost šalje `APP_VER` i platformu (`apk` kad postoji native most, inače `web`) kroz `app_record_activity_ver` (migracija `20261108_verzija_aplikacije.sql`, **ručno u SQL Editoru**). Bez migracije RPC vrati PGRST202 → aktivnost ide starim `app_record_activity_for_user`, a kartica piše "podatak nije dostupan (migracija)". Verzija se prepisuje i unazad (vraćen stariji APK se vidi), server prihvata samo oblik `v?X.Y.Z`. Kartica (`_admVerzijaHtml`) poredi sa adminovom `APP_VER` numerički (`_admVerUsporedi`) i označava "starija". Verzija se javlja pri prvoj aktivnosti (dodir) poslije ažuriranja. Test: `tests/js/app-verzija.test.js`, `tests/sql/verzija-aplikacije.sql`.
- **KML tačke/poligoni, Explorer u meniju, slike u tragu, izvještaj odjela (v3.7.1)**:
  - **Tačke zadano 3 px** (bilo 5; `ptR || 3`). Spremljenih 5 px NIJE korisnikov izbor nego staro zadano pa se ignoriše — poštuje se samo uz `ptRRucno` (postavlja ga klizač "Veličina tačke").
  - **Fajl s tačkama ne prikazuje poligone** (`applyKmlStyle`: `k._imaTacke` + `poligoniVidljivi`): obrub, ispuna, naziv (`_kmlLabel` marker) i klik (`options.interactive=false` — canvas hvata klik po geometriji bez obzira na providnost; `_kmlHitTest` preskače `_kmlSakriven`). Prekidač "Prikaži poligone" u stilu sloja (`_layerPoligoniToggle`).
  - **Poligon fajl** (samo poligoni, bez tačaka) pri uvozu dobija oker `#d4a52a` i ispunu 60 % (`_localLayerKmlImpl`); fajlovi uvezeni ranije zadržavaju svoj stil. Funkcije su namjerno SAMOSTALNE (bez novih globalnih konstanti) jer testovi izvlače pojedinačne funkcije u sandbox.
  - **Meni → Explorer mod** ispod "Dijeljenje kretanja" (`TerenWorkspace.explorerMeni`): uključi preferenciju Explorera i otvori kartu; bez aktivnog navođenja traži odredište.
  - **Slika snimljena dok traje trag pripada tragu** i kad dolazi iz Menija → "Uslikaj lokaciju" (`startLocPhoto`), ne samo sa dugmeta u traci. Izvoz traga sa slikama nudi: podijeli/sačuvaj SA slikama (.kmz) ili SAMO trag (.kml) (`_tragRegShare(id, bezSlika)`, `_tragKmlSacuvaj(id, bezSlika)`).
  - **Uklonjena traka `#field-status`** ("● Trag · 1 min · 5 tač. · GPS 6 m …") ispod gornjeg bara, zajedno s CSS-om i `field-recording` odmicanjem panela. Upozorenje o grešci upisa ostaje kroz toast (`_localSetKriticno`) i DEBUG.
  - **Izvještaj odjela bojio nagib pogrešno (30–39 % umjesto ~20 %)**: DEM ~30 m mjeri vrh krošanja i ima šum od nekoliko metara po ćeliji, a Hornov kernel sa razmakom ~30 m taj šum pretvara u nagib. Izmjereno simulacijom: ravna kosina 20 % sa šumom ±5 m daje ~11 % ćelija u razredu 30 %+ (u testu s tačnim kodom iz v3.7.0: 15,3 %). Sad se visine prije nagiba izglađuju prosjekom u kutiji ~100 m (`smoother`, integralna slika; bez pune kutije na rubu ostaje sirova visina); srednji nagib ostaje isti, lažne ćelije nestaju (0 %). Isto važi za profile (P1, P2…). `MODEL` je 4 — stari sačuvani izračuni se preračunavaju. Cijena: strmina kraća od ~100 m se ublaži. Test: `tests/js/department-report-glacanje.test.js` (pada na starom radniku).
  - **Izbor odsjeka nije mijenjao boju**: izabrani stil nije imao `fill:true`, a veliki fajlovi granica imaju ispunu isključenu, pa se mijenjala samo linija u boji sličnoj boji fajla (#f59e0b amber). Sad `SELEKTOVAN` (plava ispuna 50 %, linija 4 px, `bringToFront`) u `toggle` i "označi sve vidljive".
  - Testovi: `kml-tacke-poligoni`, `trag-foto-meni-explorer`, `department-report-glacanje`. `kml-50000.py` pada u ovom sandboxu i na čistoj osnovi (okolina, ne kod).

### Izvještaj odjela — jače izglađivanje (v3.7.2)
- v3.7.1 (~100 m) nije bilo dovoljno na stvarnom terenu: korisnik je i dalje vidio crvene (40–49 %) mrlje uz profile od 10–23 %. Mjereno na stvarnom Terrarium DEM-u (z14, Krupa): `SMOOTH_M` 45→75 (kutija ~150 m) smanjuje udio razreda 20 %+ još primjetno (npr. 0 100: 5,2→0,6 % u 10–19, 0 200: 2,3→1,6 % u 30–39). Simulacija sa slučajnim šumom nije hvatala ovo — stvarni DEM ima sitnu strukturu koju samo veća kutija izravna. `MODEL`=5. Cijena: strmina kraća od ~150 m se ublaži; profili ostaju mjerodavni za kratke dionice.

### "Moja lokacija" kompaktan modal + obavijest o ažuriranju bez regexa (v4.5.1)
- **Modal** (`#ab-loc-popup`): isključena lokacija = zaglavlje + "Uključi lokaciju" + dvije pločice (Trag otvara Tragove, Mjerenja odmah nudi izbor udaljenost/nagib/površina kroz `#ab-izmjeri-menu`). Uključena = nizak red pločica Trag/Mjerenja/Slika/Tačka (`.abp-tile2`, bez reda koordinata) + donji red Šumski/Kompas/Radijus (`.abp-donji`, 53 px = 20 % viši, tri jednake kolone). Centriraj je okrugla ikona u zaglavlju (`.abp-centar`, zadržan `_pratiDown/_pratiUp` dug dodir). Pločice koje traže GPS imaju klasu `abp-samo-gps` (skrivene uz `.gps-off`). `_locTragKlik` = snimanje uz GPS, lista tragova bez njega; tekst pločice prati stanje u `_updGpsSwitch`. Ikone iz sprite-a, ne emoji.
- **"invalid repetition count(s)"**: regexi iz 20261121 su u PG16 ispravni (provjereno); uzrok je bila stara funkcija ({8,300}) u bazi. Migracija `20261122_obavijest_azuriranje_bez_regexa.sql` zamjenjuje funkciju provjerom bez ijednog regularnog izraza — **pokrenuti ručno u SQL Editoru**. Test: `tests/js/obavijest-azuriranje-bez-regexa.test.js`.
- **CI**: run #444 za v4.5.1 je otkazan na limitu od 45 min jer se emulator korak zaglavio (orphan `qemu-system-x86_64`), ne zbog testa; sve prije njega je prošlo. Re-run iz sesije nije moguć (403), pa se ponavlja novim pushem sa stvarnom izmjenom.

### "Moja lokacija" — Mjerenja ne reaguju, zaglavlje, donji red (v4.5.2)
- **Mjerenja nisu reagovala**: `_locPopupMjerenja` otvara `#ab-izmjeri-menu`, ali globalni `document` `click` osluškivač zatvara taj meni za svaki klik van `#ab-izmjeri-wrap` — isti klik koji ga je otvorio ga je odmah i zatvarao. Funkcija sad prima `event` i zove `stopPropagation()`. Test to čuva.
- Zaglavlje: `Prati me` (`#abp-prati`, `_pratiToggle`, klasa `prati` se prebacuje u `_pratiPostavi`) + `Centriraj` + prekidač. Donji red 30 % niži (37 px) sa ikonama uz natpis (stablo/kompas/buffer iz sprite-a).

### "Izmjeri" u modalu lokacije, "Ažuriraj aplikaciju" treća u Meniju (v4.5.3)
- Pločica "Mjerenja" u `#ab-loc-popup` se zove **Izmjeri** (id `ab-loc-mjerenja` isti). Na stvarnom telefonu nije reagovala iako u emulaciji (miš i dodir) radi: `_locPopupMjerenja` sad otvara `#ab-izmjeri-menu` odmah i ponovo poslije 60 ms, a globalni zatvarač menija ignoriše klikove 450 ms poslije otvaranja (`_izmjeriOtvorenT`). Uzrok na uređaju NIJE potvrđen — ako se ponovi, provjeriti da li je instalirana verzija ≥ v4.5.3.
- Meni → Server sekcija: Pošalji na server, Primljeni podaci, **Ažuriraj aplikaciju** (treća). Test: `tests/js/meni-azuriraj-treci.test.js`.

### "Izmjeri" iz modala lokacije nije radilo uz aktivan projekat (v4.5.4)
- Pravi uzrok (v4.5.1–v4.5.3 su ga promašile): `#ab-izmjeri-menu` je bio DIJETE `#ab-izmjeri-wrap`, a `_updFabVisibility` stavlja wrap na `display:none` kad postoji aktivan projekat (`!hasProj`) ili tokom snimanja. Meni je `position:fixed`, ali ga skriveni roditelj skriva i takvog — pločica je "otvarala" nevidljiv meni. U Playwright testovima nije bilo aktivnog projekta pa se nije vidjelo. Meni je sada SESTRA wrap-a (direktno dijete `#action-bar`), a zatvarač ne zatvara klik unutar menija. Test: `tests/js/izmjeri-meni-sestra.test.js`.
- **Pouka**: popup koji se otvara iz drugog mjesta ne smije živjeti unutar elementa koji ima vlastitu logiku vidljivosti.

### Način mjerenja se bira samo iz menija Izmjeri (v4.5.5)
- Panel mjerenja (`#mjtrg-panel .msr-modes`) je nudio ponovni izbor Distanca/Površina/Nagib iako je korisnik način već izabrao u meniju Izmjeri. Sad CSS sakriva neizabrane i gasi klik na izabranu (ostaje kao oznaka šta se mjeri); ID-jevi `msrm-*` i `_msrSetMode` su isti. Promjena načina = novi izbor u Izmjeri. Test: `tests/js/izmjeri-nacin-zakljucan.test.js`.

### Oznake i profil mjerenja (v4.5.6)
- **Površina** se uvijek ispisuje u **ha** u sredini poligona (`_msrHaTxt`: ≥1 ha 2 decimale, manje 3–4, nikad m²/km²); **dužina i nagib** idu PORED linije (`_msrBocniPomak`: okomito na segment, uvijek na stranu "gore", pomak = pola kapsule u tom smjeru + razmak — smjer je isti na svakom zumu, pa se računa jednom pri crtanju), u kapsuli sa obrisom (`.msr-oz`, bijeli prsten + obojen rub; za nagib boja ruba = `_gradeColor`). `_msrOznake(pts, mode, boja)` je JEDNO mjesto za živo (`_msrRedraw`) i sačuvano (`_msrDrawAllSaved`) mjerenje. Prekidač "Prikaži oznaku na karti" i polje `showLbl` su UKLONJENI — oznake su uvijek tu.
- **Profil terena** za Distancu i Nagib: u panelu (`#msr-profil`, `_msrProfilOsvjezi`, debounce 350 ms + token da stariji odgovor ne pregazi noviji) i u popupu sačuvanog mjerenja ("📈 Profil terena" → postojeći `_renderElevProfile`). Visine: `_msrDemElev` (isti keš pločica kao N.V., radi offline uz preuzet teren), tek ako DEM nema pločicu batch `_fetchProfileElev`. Segmenti su obojeni nagibom, uz Početak/Kraj/Razlika/Max i prosječan nagib.
- Panel mjerenja je viši (`min(78vh, 640px)`) da profil stane. Test: `tests/js/msr-profil-oznake.test.js`, `msr-oznaka.test.js`.

### Format mjerenja (v4.5.7)
- Hektari UVIJEK na dvije decimale (`_msrHaTxt`, i u redu "Površina" panela); dužine UVIJEK u metrima bez decimala (`_msrFmt` više ne prelazi na km); nagib samo u procentima — ugao u stepenima je uklonjen sa oznake, iz panela i popupa (umjesto njega "Visinska razlika" u m). Test: `tests/js/msr-profil-oznake.test.js`.

### Ikona aplikacije ispunjava polje (v4.5.8)
- Terenska primjedba (screenshot launchera): ikona je "umanjena i nepregledna" naspram ostalih aplikacija. Uzrok: crtež (puna Dendro map grafika) je u adaptivnom foregroundu zauzimao samo ~42 % platna na ravnoj tamnozelenoj pozadini, dok ostale aplikacije imaju crtež preko cijele ikone.
- Sad: foreground je crtež (`docs/DENDRO_MAP_ICON.png`, unutrašnji dio bez zaobljenog okvira) na **76 % platna**, pomjeren da sadržaj (D logo lijevo, "Dendro map" dolje) bude centriran u vidljivom oknu (72/108 dp); **pozadina je isti crtež zamućen preko cijelog platna** (`mipmap-*/ic_launcher_background.png`, XML-ovi u `mipmap-anydpi-v26` upućuju na `@mipmap/ic_launcher_background`), pa nema ravnog tamnog ruba. Legacy `ic_launcher.png`/`_round.png` su pun crtež (round = krug).
- Test `launcher-icon.test.js` više ne traži stari 61 % "safe zone" (to je i napravilo sitnu ikonu), nego da crtež zauzima 70–85 % platna. "D" na lijevom rubu i "Dendro" desno su na granici vidljivog okna — ne povećavati preko 80 % bez provjere. Traži pun APK build (CI); ikonu launcher osvježi tek poslije ažuriranja/ponovne instalacije.

### Offline karta na udaljenom zumu — prazna polja ostaju prazna (v4.5.9)
- Terenska prijava sa screenshotom (velika native SQLiteDB, udaljen zum): dio pločica ostaje prazan i poslije čekanja, a pri zumiranju je sve uredno. Uzrok (nađen čitanjem koda, na uređaju NEPOTVRĐEN): native put učitava pločicu kao `<img src=/offline-maps/…>`, a `<img>` ne razlikuje **404** (pločice nema) od **500** (čitanje palo — Java `handle` hvata svaki izuzetak kao 500) ni od greške dekodiranja; `onerror` je sve to upisivao u **trajan** negativni keš `_sqlTileNeg`, pa je jedan prolazan pad (stotine pločica odjednom pri udaljenom zumu) pločicu činio praznom do restarta. Isto: istek od 20 s je pločicu ostavljao praznom bez ponovnog pokušaja.
- Sad (`nPokusaj` u `_sqlmapCreateLayerW`): na grešku se šalje pravi `fetch` na isti URL — samo potvrđen **404** ide u negativni keš; 500/greška se ponavlja do 2× (300/600 ms) pa pada na roditelja BEZ trajnog "nema"; istek se ponavlja 2× prije odustajanja. Extra zahtjev se dešava samo za pločice koje ne uspiju (rijetko pokrivena karta ~23 %), jednom po pločici zbog negativnog keša.
- `_sqlGridObruc`: obruč od 1 pločice se NE dodaje kad je karta zumirana ispod nivoa pločica (`getZoomScale < 1`) — tu je već traženo ~200+ pločica odjednom.
- Ako se ponovi poslije ovoga: uzrok je negdje drugdje (npr. stvarno rijetka pokrivenost nižih nivoa u fajlu) — uzeti `_tileProf` brojke (`timeout`/`nullData`/`err`) iz admin Debug umjesto nagađanja. Test: `tests/js/sqlmap-native-greska.test.js`.

### Trokiranje na udaljenom zumu offline karte (v4.6.0)
- Poslije v4.5.9 prijavljeno "aplikacija trokira"; admin Debug: **379 pločica u DOM-u**, `_onZoomTransitionEnd` 586 ms i 308 ms (Leaflet, kreira stotine `<img>` odjednom). v4.5.9 je prestala bacati pločice u trajni negativni keš, pa se na udaljenom zumu sad stvarno učitavaju/dekodiraju sve (ranije su mnoge bile trajno prazne = jeftine).
- Ublaženo (uzrok na uređaju NEPOTVRĐEN): dok je `getZoomScale < 1`, `keepBuffer` sloja je 1 (bilo 4; `_kbPrije` pamti staro i vraća ga pri normalnom zumu), i samo JEDAN ponovni pokušaj čitanja za 500/grešku (bilo 2). Ako i dalje trokira: uzeti Debug ("Kašnjenje glavne niti", "Šta je držalo nit") i razmotriti raspoređivanje kreiranja pločica kroz više frame-ova.

### CI trka u testu hladnog restarta (v4.6.1)
- Release v4.6.0 nije nastao jer je `tests/browser/device-workflow-273.py` pao samo na CI-ju (lokalno 3/3 prolazi): obnova sačuvanog prikaza poslije hladnog restarta je asinhrona, a test je prikaz čitao jednom, odmah. Sad čeka (do 8 s) da se centar/zum poklope s očekivanim pa tek onda tvrdi. Nema izmjene app koda.

### Trokiranje riješeno; labele mjerenja paralelno s linijom (v4.6.2)
- **Trokiranje na udaljenom zumu offline karte (v4.6.0/v4.6.1) potvrđeno riješeno na telefonu** — ostaje kako jeste (keepBuffer 1 dok je `getZoomScale < 1`, jedan ponovni pokušaj čitanja).
- **Otvoreno (kasnije)**: na razmjeri ~1:500 000 offline karta nema svih pločica. Na toj razmjeri nije bitno za rad, pa nije hitno; kad se radi, krenuti od `_tileProf` brojki iz admin Debuga (`nullData` = pločice stvarno nema u fajlu, naspram `timeout`/`err`).
- **Oznake dužine i nagiba su zarotirane paralelno s linijom** (`_msrUgao` zamijenila `_msrBocniPomak`): CSS `translate(-50%,-50%) rotate(ugao) translateY(-pomak)`, pomak je mjeren u rotiranom okviru pa oznaka uvijek stoji IZNAD linije, a ugao je u (−90°, 90°] da tekst nije naopako. Ugao u Mercator pikselima ne zavisi od zuma. Oznaka površine (`ha`) ostaje uspravna u sredini poligona. Za nagib se koristi pravac prva→zadnja tačka (kao i dotad), za dužinu segment u kojem je polovina linije.
- **Pravilo skrivanja oznaka na razmjeri krupnijoj od 1:25 000 vlada** za vlake/tragove (`hideVlake`/`hideFT`, ~13096); oznake mjerenja ga nisu mijenjale.

### Veličina oznaka mjerenja prati razmjeru; klik na kamionski put zadano isključen za SVAKI fajl (v4.6.3)
- **Oznake mjerenja (dužina/nagib/ha) su na 1:25 000 bile prevelike** — imale su fiksnu veličinu u pikselima. Sad `_msrSkala()` računa faktor iz zuma (zum ≥ 17 → 1, zum 13 i manje → 0,5, linearno između) i upisuje ga kao CSS varijablu `--msr-k` na PANE `vlakeLabels`, a marker ima `scale(var(--msr-k,1))` ispred rotacije (pomak od linije se skalira zajedno). **Varijabla namjerno nije na kontejneru karte**: promjena nasljedne varijable bi preračunala stil svih pločica; na pane-u su samo oznake. Markeri se ne grade ponovo pri zumu (samo `zoom`/`zoomend` slušalac mijenja jednu vrijednost, preskače isti faktor). Test: `tests/js/kamionski-klik-skala-oznaka.test.js`.
- **Klik na kamionski put: pravilo `GithubLayers.klikOffZadano(k)`** = uloga `roads` (fajl sa servera) ILI naziv sadrži "kamionsk" — ranije je važilo samo za `github-kml-*` fajlove, pa ručno uvezen "kamionski put.kml" ostajao kliktiv. Primjenjuje se pri uvozu i pri obnovi (`!klikRucno`): korisnikov ručni izbor u Preglednik oznaka → ⋯ → Klik na karti i dalje pobjeđuje.

### Klik na kamionski put i dalje radio — isključenje važilo samo za poligone (v4.6.4)
- Terenska prijava sa screenshotom: popup "LINIJA · KAMIONSKI.PUTEVI.KML" se i dalje otvarao. `klikOff` je u `applyKmlStyle` postavljan (`interactive=false`) SAMO za poligone, a `_kmlHitTest` je preskakao samo poligone — linije su ostajale kliktive, a kamionski putevi su upravo linije. Dodatno je zadano pravilo (`klikOffZadano`) primjenjivano samo u dva puta učitavanja; sad ga `applyKmlStyle` primjenjuje za svaki sloj (osim ako `klikRucno`). Linije dobijaju `_kmlKlikOff`/`interactive=false`, a fallback hit-test ih preskače. Test: `tests/js/kamionski-klik-skala-oznaka.test.js`.

### Nagib mjerenja — izglađena DEM visina (v4.6.5)
- Terenska primjedba (screenshot): nagib -39 % na 167 m, a po izohipsama topo karte (5 × 10 m) ≈ 30 %. Formula je ispravna (`_msrNagibTxt` = razlika visina krajnjih tačaka / vodoravna dužina); problem je izvor visina: Terrarium DEM (~30 m, vrh krošanja) ne odgovara visinama sa topo karte, a šum od par metara po tački na kratkoj dionici daje velik lažan nagib. `_msrDemElev` sad uzima prosjek devet uzoraka (centar + osam na 30 m, `_MSR_DEM_R_M`), pojedinačna tačka je `_msrDemElevTacka`. Ovo smanjuje šum, ali NE uklanja sistemsku razliku DEM-a naspram topo karte — ako treba nagib po izohipsama, potrebna je ručna visina tačaka (ponuđeno, nije rađeno).

### Offline karta na 1:500 000 — pločice "nedostaju" (v4.6.6)
- Uzrok: native fajl (npr. `KARTA_APP_v8_z12-17`) nema nivoe ispod z12, a Leaflet sa `minNativeZoom:12` na z9/z10 traži pločice z12 umanjene 2^d puta — više stotina do hiljada čitanja odjednom (isti korijen kao trokiranje iz v4.6.0). Red se ne stigne ispuniti, a gdje fajl ne pokriva područje pločica stvarno nema (`nullData`), pa karta izgleda poderano. Podaci se ne mogu "popraviti" kodom: u fajlu nivoa z8–11 nema.
- Sad oba sloja (`_sqlmapCreateLayerW`/`Main`) imaju opciju `sqlMinZoom` = `minNative − 2` (`_SQL_DALEKO_NIVOA`), a `_update` (u `_sqlGridObruc`) ispod toga uklanja pločice i ne traži ništa; `_sqlDalekoProvjeri` na `zoomend` javlja toast (najviše jednom na 60 s). **Namjerno NIJE Leafletov `minZoom` sloja** — kad mapa nema vlastiti `minZoom`, Leaflet ga računa iz slojeva i zabranio bi odzumiranje.
- Pravo rješenje za pregled na 1:500 000 je fajl sa dodatnim nivoima (u MOBAC-u dodati z8–11, tek ~nekoliko desetina pločica). Test: `tests/js/kamionski-klik-skala-oznaka.test.js`.

### GRANICE.kml uklonjen iz APK-a (v4.6.7)
- Fajl od 13,2 MB (~2,9 MB komprimirano u APK-u) se pakovao u `assets/`, a **nijedan runtime kod ga nije čitao**: granice se uvoze kroz katalog "KML sa servera" (`KmlDownloads` → GitHub release, uloga `boundaries`), `autoLoadAllKmlBuckets` je prazna funkcija, a JS/sw.js/Java ne spominju `GRANICE.kml` kao asset. Provjereno grep-om prije brisanja.
- Uklonjeno: fajl iz repoa, stavka iz `android/assets-manifest.json` (`assets.py` bi inače pao na "Nedostaje obavezni fajl"), i CI provjera sadržaja APK-a (`assets/GRANICE.kml`; ostaje `assets/index.html`). Browser testovi koji mockiraju rutu `GRANICE.kml` su ostali — mock bez zahtjeva je bezopasan.
- **Posljedica**: svježe instaliran APK bez interneta nema granice dok se jednom ne preuzmu (Dodaj fajl → KML sa servera); već preuzete ostaju lokalno.

### Profil terena nije više u panelu mjerenja (v4.6.8)
- Na zahtjev: profil u panelu (`#msr-profil`) činio je modal previsokim. `_msrUpdPanel` više ne zove `_msrProfilOsvjezi` (funkcija ostaje, ali odmah sakriva element), a visina panela mjerenja je vraćena na `min(60vh, 440px)` (v4.5.6 ju je podigla na 78vh samo zbog profila). Profil se otvara iz popupa sačuvanog mjerenja (klik na mjerenje → "📈 Profil terena" → `_msrRegProfil`).

### Explorer — glatko kretanje u autu + prekidač Reljef (v4.6.9)
- Terenska prijava: u vožnji karta/"Moja lokacija" "skače". Uzrok: kamera se pomjerala `map.setView(…, {animate:false})` jednom po GPS fiksu (~1 s), pa je pri 14 m/s svaki fiks bio skok od ~14 m. Sad `view.update(pos, heading, y, glideMs)` uključuje klasu `.ex-glide` na `.ex-world` i CSS tranziciju (`transform var(--ex-dur) linear`) na omotaču I na `.leaflet-map-pane` — klizanje radi compositor, **nula JS-a po frejmu**. Trajanje = vrijeme od prethodne promjene pozicije (300–1500 ms), pa kamera stiže baš kad stigne sljedeći fiks (cijena: slika kasni najviše jedan interval). Samo okret kompasa završava zajedno sa klizanjem u toku (`lastPosEnd`), da ga ne skrati.
- **Trenutno (bez klizanja) ostaje**: prvo postavljanje kamere, pomak > 80 m, promjena zuma, resize/revizija i promjena razmaka `y` — Leaflet tada radi `_resetView` koji vraća pane na (0,0), pa bi tranzicija pokazala klizanje preko cijele karte.
- `dispAngle` je neprekinut ugao samo za tranziciju (350°→10° ide kratkim putem preko 0°, ne 340° unazad); matematika kamere i dalje koristi `norm(angle)`. Marker "TI" ima istu tranziciju na `left/top`.
- **Reljef** (`#ex-relief`, dugme ⛰ u GORNJOJ traci pored kompasa — u donjem redu radnji je širilo panel preko ruba na uskim ekranima, `overlays-237.py`; `_exReljef`): ne piše novi sloj nego uključuje POSTOJEĆI "Sjenčenje terena" (`_OVL.elev`, Esri World_Hillshade, `_instToggle`). Pane `demOverlay` je unutar nagnute kamere pa se sjenčenje naginje zajedno sa kartom (3D utisak). **Zadano ISKLJUČEN** i bez troška dok je isključen; kad je uključen to su obične keširane rasterske pločice (isti keš `tvlake-elev-v1`, bez interneta radi samo za već gledana područja). Pravi 3D teren (WebGL/mesh) NAMJERNO nije rađen — nova biblioteka i stalno GPU opterećenje na slabim telefonima.
- Nije provjereno na uređaju u vožnji — treba terenska potvrda da klizanje djeluje prirodno (ako kasni previše, skratiti gornju granicu od 1500 ms).
- Testovi: `tests/browser/explorer-glide.py` (pada na starom kodu), `tests/js/explorer-glide-reljef.test.js`.

### Meni: zaglavlje sa imenom korisnika + modal Moj nalog (v4.7.0)
- Zaglavlje Menija je jedan red: **Meni · [avatar sa inicijalima + ime i prezime ›] · ✕** (✕ skroz desno). Podnaslov "Alati, projekti i aplikacija" (`#menu-context`) je uklonjen, a `spd-profile.js` ga više ne piše. Ime je dugme `#menu-user-btn` (isključeno dok nema profila); `#menu-user-label` je sada UNUTAR njega, pa `_menuIdentityRender` i dalje puni isti id. Podnožje nosi samo ulogu (`#menu-user-role`) i brend.
- **Klik na ime otvara `#nalog-modal`** (`nalogOtvori`): ime/prezime (`urediImePrezime(i, p)`, RPC `promijeni_svoje_ime`) i promjena PIN-a (`nalogSacuvajPin`, `sb.auth.updateUser`) u dvije kartice, poruke inline (ne toast), "Prikaži PIN", traka kad nema interneta (oba traže server), Esc/dodir pozadine zatvara. `role="dialog" aria-modal` pa ga Explorer tretira kao modal. Stavka menija "Promijeni PIN" je uklonjena; `promijeniPin()` ostaje kao ulaz (ŠPD profil `kind==='pin'`) i samo otvara modal. Stari lanac `_dlgActions`/`_dlgPrompt` za nalog je obrisan.
- **Ispravljen usput propust**: promjena PIN-a nije ažurirala offline provjeru prijave (`_offCredSpremi`), pa je offline prijava starim PIN-om i dalje prolazila, a novim ne. Sad se zapis osvježava novim PIN-om. Offline prijava NOVIM IMENOM i dalje počinje tek poslije prve online prijave (hash ključa uključuje ime; PIN se ne čuva da bi se zapis ponovo izračunao) — modal to kaže.
- Testovi: `tests/browser/nalog-modal.py` (stvarni HTML/CSS: noć/dan, 360 i 768 px, ✕ desno, validacija, čuvanje, offline), `promjena-imena.test.js`, `meni-identitet.test.js`.

### Explorer glide — rotacija bez pomaka više ne klizi (v4.7.1)
- CI za v4.7.0 je pao na `explorer-glide` i `explorer-236`: poslije prvog postavljanja kamere stigla je samo promjena smjera (dm<1), a to je dobijalo glide od najmanje 250 ms — probni element je mjeren usred tranzicije. Sad rotacija klizi samo dok traje klizanje pozicije (`lastPosEnd>now`), inače je trenutna kao prije v4.6.9.

### Granice i sakriveni KML slojevi se ne parsiraju pri pokretanju; veliki MultiGeometry po komadima (v4.7.2)
- Izvještaj performansi sa telefona (Redmi, sesija 3,4 h): `pkml` 1681 poziv / 3,3 s, najduži 496 ms; 13 lokalnih slojeva (najveći 12,9 MB, granice) se pri SVAKOM pokretanju čitalo iz IDB-a i parsiralo ispočetka. **Napomena**: taj izvještaj je nosio `"ver":"v4.6.5"` i pozicije `loaf` (`@glavni.js:N`) koje odgovaraju fajlu iz v4.6.5 — polje `ver` je `APP_VER` uživo, pa izvještaj kaže koji kod je STVARNO radio na telefonu (provjeriti ga prije zaključka da je problem u najnovijoj verziji).
- **Lijeno učitavanje** (`_kmlLijenoPriStartu`): sakriven sloj (`vis:false`, bilo koje veličine) i granice po nazivu fajla/izvora (`/granic|boundary/`, `_kmlJeGranicaPoImenu`) veće od `_KML_PO_DIJELOVIMA_MIN` (ili bez zapisane veličine) pri pokretanju dobiju PRAZNU grupu i `_lijeno:true` — sadržaj se ni ne čita iz IDB-a. Na zahtjev: granice služe za izvještaj odjela/izbor poligona, a na karti se granice vide iz offline karte.
  - `_kmlLijenoUcitaj(k)` parsira i ZAMIJENI `k.grp` pravom grupom; ako je prazna bila na karti, prava ide na njeno mjesto. Okidači: `grp.once('add')` (uključivanje sloja, `GithubLayers.sync` pri izboru poligona za izvještaj/doznaku), `_ozZoomKml`, otvaranje sačuvanog sloja iz kataloga, `DoznakaProjectBoundary.startCore` (`_kmlLijenoUcitajSve`), pretraga granica (`GraniceTrazi.render`). Prikazane (ne samo za izbor) velike granice se učitaju 15 s poslije starta u pozadini (`_kmlLijenoPozadina`).
  - `GithubLayers.isBoundary` vraća `true` za neučitane granice (po nazivu) — inače bi `defaultOnlyPolygon`/`sync` mislili da sloj nije granica jer nema poligona.
  - **Novi kod koji čita geometriju iz `kmlLs[i].grp` mora prvo `await _kmlLijenoUcitaj(k)`** ako je `k._lijeno` — prazna grupa izgleda kao "nema poligona".
  - Veličina sloja se od sada pamti (`size` u `_localKmlSaveContent`); stari zapisi bez nje: granice se tretiraju kao velike.
- **Veliki MultiGeometry Placemark (> `_KML_VELIKI_PM` = 150 KB)** se u `_kmlGrupaIzSadrzaja` dijeli na komade geometrija (`_kmlRazbijPm`, ~48 KB) uz predah, svi sa ISTIM `pmOffset` — `_kmlPmIndex` ostaje indeks Placemarka u izvoru (uređivanje/brisanje). Izmjereno (CPU 4×): 400 poligona u jednom Placemarku 145 → 10 ms najduži komad. Atributi poslije geometrije (rep) idu u svaki komad.
- **`pcs`** ručno skenira koordinate (`_pcsRazmak` = isti skup razmaka kao `\s`): isti rezultat kao stari `trim/split/map/filter` (i NaN), ~1,6× brže. Najduži komad običnih odjela 20 → 5 ms.
- **Pokušano i vraćeno**: izvlačenje dugog teksta koordinata prije DOMParser-a (oznaka umjesto teksta) — izmjereno je pkml za jedan poligon od 60 000 tačaka postao SPORIJI (720–920 ms naspram 155–218). Jedan ogroman poligon (jedna geometrija) i dalje je jedan komad od ~140 ms (CPU 4×) — ne može se podijeliti bez promjene geometrije.
- Testovi: `tests/js/kml-lijeno.test.js` (9), `tests/browser/kml-lijeno.py` (stvarni Leaflet/DOMParser: razbijen MultiGeometry = isti poligoni i indeksi kao cjelovito parsiranje; lijen sloj se učita tek na dodavanje; sakriven ostaje sakriven). `preferences-266.py` sad provjerava da je sakriven sloj lijen pa ga učita. Harnessi koji izvlače `pcs`/`_localKmlRestore`/`_kmlGrupaIzSadrzaja` po imenu dobili su nove funkcije (`_pcsRazmak`, `_kmlRazbijPm`, `_kmlLijeno*`, `_kmlLayerIzStore`, `_kmlJeGranicaPoImenu`).

### Mjerenje kašnjenja niti — san tajmera nije zauzeta nit (v4.7.3)
- Izvještaj sa v4.7.2 (1,8 h snimanja traga): `pkml` je nestao iz funkcija, IDB čita samo 8 lokalnih slojeva (granice se ne čitaju) — lijeno učitavanje radi. Ali `lagMax` 14 240 ms iako je najduži zadatak 104 ms i najduži LoAF 251 ms: to nije blokirana nit nego prigušen tajmer (ekran ugašen tokom snimanja — WebView se tada namjerno NE pauzira, pa `document.hidden` ne mora biti postavljen; ili prvi otkucaj poslije povratka iz pozadine). Sad se preskače prvi otkucaj poslije skrivanja i svaki razmak > 3 s; stvarno blokiranje te dužine se ionako vidi u dugim zadacima/LoAF-u.
- Pozicije u `loaf` (`@glavni.js:N`) su UTF-16 jedinice, ne Python znakovi (fajl ima emoji van BMP-a) — preračunati preko `encode('utf-16-le')`. Na startu: `invalidateSize` iz `switchTab('karta')` 104 ms i `_ostali` restore 89 ms, jednokratno.

### Prati me / Centriraj u boji; pripadnost terenskog profila šumariji; Grupe korisnika po karticama (v4.7.4)
- **Prati me = oker, Centriraj = tirkiz** u zaglavlju "Moja lokacija" (dugmad se vide samo uz uključenu lokaciju): svijetla nijansa kao osnovno stanje, jača boja kad je uključeno. "Uključeno" za Centriraj znači da karta STOJI na mojoj poziciji: `_updCentarBtn` stavlja klasu `centrirano` (`gpsOn && lastP && !_userPannedAway`) — zove se na svaki fiks (`_updLocBtn`), povlačenje karte i Centriraj. `document.querySelector?.()` je namjerno opcionalan poziv: stari test mock (`lokacija-dugme.test.js`) nema `querySelector`. Pravila su na kraju `field-design.css` (moraju biti poslije starog zelenog `.abp-hb.prati`).
- **Pripadnost šumariji za terenski profil** (Meni → Moj nalog, kartica vidljiva samo kad je `sumarija === 'ŠPD US ŠUME'`): terenski profil OSTAJE u 'ŠPD US ŠUME' (po tome `isSpd()` zna da je terenski), pa je pripadnost ZASEBNA kolona `korisnici.pripadnost` — samo oznaka za admina, ne mijenja nijedno pravo pristupa. Migracija `20261123_pripadnost_sumarija.sql` (**ručno u SQL Editoru**): `postavi_svoju_pripadnost` (samo terenski, sebi), `admin_set_pripadnost`, `admin_pripadnost_lista`; naziv mora biti aktivna šumarija, nikad sama ŠPD. `admin_get_all_users` NAMJERNO nije mijenjan (promjena povratnog tipa traži DROP). Bez migracije: poruka "admin treba pokrenuti migraciju", kartica korisnika piše "podatak nije dostupan".
- **Admin**: pripadnost se vidi na kartici korisnika (📍) i bira u "Upravljaj" (odmah čuva), a u Grupama korisnika je kartica **Terenski** — terenski profili grupisani po pripadnosti, "⚠ Bez pripadnosti" prva, izbor po redu. Keš `tvlake_pripadnost_v1` (`_pripUcitaj`/`_pripZa`).
- **Grupe korisnika — preuređeno**: tri kartice (Grupe / Zadane / Terenski, izbor u `tvlake_grp_tab`), pretraga, članovi kao čipovi po vrsti (terenski oker sa pripadnošću, projektant tirkiz sa šumarijom; `_korOznaka`), "ter./proj." brojač, dugačka lista se skraćuje na 12 uz "+ još N". Uređivač grupe ima CSS klase (`.gu-*`) umjesto inline stilova, filter vrste (Svi/Terenski/Projektanti/Izabrani) i **šumarija filtrira i terence po pripadnosti** (Cazin = projektanti iz Cazina + terenski sa pripadnošću Cazin) — isto u uređivaču zadanih kolega. `_grupePanelRender(true)` zadržava skrol i fokus pretrage.
- Testovi: `tests/js/pripadnost-grupe.test.js` (6), `tests/sql/pripadnost-sumarija.sql` (u CI-ju), `tests/browser/nalog-modal.py` (terenski bira i čuva). Harness `nalog-modal.py` je dobio nove funkcije po imenu.

### Radno mjesto korisnika (v4.7.5)
- Nova oznaka `korisnici.radno_mjesto` (migracija `20261124_radno_mjesto.sql`, **ručno u SQL Editoru**). Samo oznaka za admina (povezivanje kolega, pregled) — ne mijenja nijedno pravo pristupa. Za razliku od pripadnosti važi za SVE korisnike.
- **Spisak je tabela `radna_mjesta`** (`kod`, `naziv`, `redoslijed`, `aktivno`): početno upravnik šumarije, pomoćnik upravnika, tehnolog, poslovođa iskorištavanja/uzgoja, primač šume na panju, otpremač, radnik u primci i **Terenski radnik** (univerzalno). Admin dodaje novo (`admin_radno_mjesto_dodaj`, isti naziv bez obzira na velika slova vraća postojeće/sklonjeno) i **sklanja** (`admin_radno_mjesto_skloni`, `aktivno=false`) — ne briše, da korisnik kojem je mjesto dodijeljeno ne izgubi naziv; takav ga vidi kao "(sklonjeno)". Korisnik čuva KOD, pa se naziv može ispraviti bez diranja korisnika.
- Klijent: `_rmSvi/_rmLista/_rmNaziv/_rmOpcije`, spisak sa servera (`_rmListaUcitaj`, SELECT uz `je_odobren()`) keširan u `tvlake_radna_mjesta_lista_v1`; dok server ne odgovori važi `_RADNA_MJESTA_ZADANA` (mora biti isti kao seed u migraciji — test to čuva). Mapa id→kod za admina `admin_radna_mjesta_lista` (keš `tvlake_radno_mjesto_v1`, `undefined` = migracija nije pokrenuta pa se red na kartici ne prikazuje).
- Moj nalog: kartica "Radno mjesto" za sve (`nalogSacuvajRadnoMjesto`). Admin → Korisnici: red 💼 na kartici, izbor u "Upravljaj" (`_admRmIzbor`), filter po radnom mjestu iznad liste (`tvlake_adm_rm`, `_admFiltriraj` `rm`, '-' = izričito bez) i dugme **⚙ Spisak** (`_rmUpravljaj`). Grupe korisnika: filter `#gr-rm` u uređivaču i naziv mjesta ispod imena.
- Testovi: `tests/js/radno-mjesto.test.js`, `tests/sql/radno-mjesto.sql` (u CI-ju), `tests/browser/nalog-modal.py`. Dnevni mod: nove boje moraju imati `html[data-field-theme=day]` pravilo (day-all-panels-275/day-layout-274 mjere kontrast).

### Trag sa slikama kolegi — čitljive slike umjesto sličica (v4.7.6)
- Prijava: kolega poslao trag sa 30 slika, a primalac vidi "malene slike, ništa se ne vidi". Uzrok: Primljeni podaci (`primljeni_podaci`, sandučić) primaju najviše ~2,8 MB po poruci. 30 punih slika (900 px, ~150–250 KB base64 svaka) to premaši, pa je `_tragKmlSaSlikama` odmah prelazio na sličice od **60 px** (`f.thumb`), a primalac ih vidi razvučene na 320 px.
- Sad se pune slike prvo ponovo sažimaju na čitljiv format (`_TRAG_SLIKE_NIVOI`: 720/600/480/380/300 px). Uzima se prvi nivo koji stane; nivoi za koje procjena (veličina ~ kvadrat stranice) kaže da ne mogu stati se preskaču, da se 30 slika ne sažima pet puta. Sličica je samo rezerva za sliku koja se ne može sažeti. Kad ni 300 px ne stane, šalje se onoliko slika koliko stane (kao i prije). Toast kaže na koliko px su slike smanjene.
- **Server i dalje drži podatak samo kratko**: sandučić iz v3.5.0. Primalac spremi poruku lokalno (IndexedDB), pa se red briše sa servera; nepreuzeto se briše poslije 7 dana. Ograničenje 3 MB NIJE podignuto: veća poruka na slaboj vezi češće pada.
- Native dijeljenje (Viber/Bluetooth, `.kmz`) nema ograničenje i šalje pune slike.
- Test: `tests/js/trag-slanje-slike.test.js` (pada na starom kodu).

### Izvoz/slanje traga — pregledan list umjesto sivih dugmadi (v4.7.7)
- `_tragKmlMeni` više ne koristi `_dlgActions` (šest istih sivih dugmadi gdje se "sa slikama" i "samo trag" nisu razlikovali na prvi pogled). Sad je to vlastiti list `#tiz-bg` (`_tizHtml`): zaglavlje (boja traga, ime, dužina, broj tačaka i slika), **izbor koji se bira jednom** "Sa slikama" (tirkiz) / "Samo trag" (oker), prikazuje se samo kad trag ima slike, i tri radnje, svaka u svojoj boji: Pošalji kolegi/korisniku (zelena), Podijeli (plava), Sačuvaj na telefon (ljubičasta). Opis radnje prati izbor (.kmz/.kml, smanjivanje slika).
- Izvršavanje je u `_tragIzvozIzvrsi(id, radnja, saSlikama)`; trag bez slika nikad ne ide putem sa slikama. Zatvara se na ✕, Odustani, dodir pozadine i Esc. CSS `.tiz-*` u `field-design.css` ima i dnevnu temu.
- Test: `tests/js/trag-izvoz-list.test.js`.

### Moja lokacija — glavne radnje dominantnije od prekidača (v4.7.8)
- Na zahtjev: Snimi trag / Izmjeri / Slika / Tačka su veće (68 px, ikona 26 px, font 13 px), a **Snimi trag** je najširi (kolona 1.6fr) sa većom ikonom i sjenom. Donji red Šumski mod / Kompas / Radijus je niži (34 px, font 12.5 px) da ne konkuriše. Samo CSS na kraju `field-design.css` (pravila pod `#ab-loc-popup`, poslije starijih iz v4.5.1/v4.5.2); ID-jevi i handleri nepromijenjeni. Provjereno snimkom na 360 px (noć/dan): nijedan natpis se ne odsijeca.

### Fotografija bez zastoja karte (v4.7.9)
- Izvještaj sa telefona (v4.7.8, 2,4 h snimanja traga): 6 od 8 najdužih zastoja (180–320 ms) bilo je `IMG[blob:…].onload` u `_resizeImg` — dekodiranje fotografije sa kamere (12+ MP) i JPEG kodiranje na glavnoj niti, dvaput po slici (sličica 60 px + 900 px paralelno). Pozicije `loaf` su UTF-16 jedinice (vidi v4.7.3).
- Sad `_resizeImgVise(file, [[px,q],…])` dekodira JEDNOM kroz `createImageBitmap` (van glavne niti), crta umanjeno i kodira kroz `toBlob` + `FileReader` (asinhrono). `_resizeImg` je omotač oko nje. Rezerva `_resizeImgStaro` (stari `<img>` put) kad nema `createImageBitmap` ili kad padne; `toDataURL` kad nema `toBlob`.
- Izmjereno (Chromium, CPU 4×, slika 4000×3000): najduži zastoj 239–430 ms → 20–26 ms. **Bez usporenja CPU-a mjerenje zavara** (prvi prolaz bez zagrijavanja je pokazao suprotno) — test zato usporava CPU i zagrije se prije mjerenja.
- Ostalo iz izvještaja: `onP` ø 0,64 ms (5266 fiksova), čitanje offline karte ø 10,7 ms bez praznih/isteklih — bez potrebe za izmjenom. DOM 11 170 elemenata je napomena alata, ne izmjereni zastoj (v2.9.0: skriveni elementi su jeftini).
- Test: `tests/browser/resize-img.py` (u `run-ci.sh`, sam na kraju jer mjeri vrijeme).

### Opis fotografije, poruke kolegama, preuređen panel Primljeni podaci (v4.8.0)
- **Opis fotografije** (`_fotoOpisPitaj`/`_fotoOpisPostavi`/`_fotoOpisUredi`, najviše 500 znakova): nudi se odmah poslije slikanja (i za sliku koja ide u trag), a mijenja se iz popupa (📝 Opis). Slika je već sačuvana prije pitanja, pa Odustani ne gubi ništa. Opis se čuva lokalno (`_saveFotos`/`_restoreFotos`), ista slika u tragu (`_tragLiveMeta.fotos`, `_tragRegistry[].fotos`) dobija isti opis po `ts`, a ide i u KML/KMZ fotografije i traga (naziv tačke + opis). Popup se gradi pri otvaranju (`bindPopup(fn)`) da izmijenjen opis odmah bude vidljiv.
- **Poruke** idu ISTIM sandučićem `primljeni_podaci`, **bez migracije**: server prima samo vrste trag/poligon/linija/kml i KML okvir, pa je poruka vrsta `kml` sa nazivom `✉ …` (`_porukaJe`), tekstom u `ExtendedData` `dendro_poruka` i opciono tačkom lokacije pošiljaoca (`_porukaKml`/`_porukaIzKml`). Tekst se izvlači pri primanju u `_primljeniSnimiLokalno` (`stavka.poruka`, `stavka.lok`). Stariji APK poruku vidi kao običan KML fajl. Ista ograničenja kao fajlovi (20 neprimljenih po primaocu, 60 slanja na sat).
- `podaciPosalji(vrsta, naziv, kml, {kome})`: sa `kome` se izbor primaoca preskače (Odgovori, ✉ uz kolegu). Funkcija sada **vraća true** kad je bar jednom primaocu poslano; prozor poruke (`porukaNova`) briše nacrt (`tvlake_poruka_nacrt_v1`) samo tada — bez signala tekst ostaje.
- **Panel**: četiri kartice Fajlovi / Poruke / Poslano / Kolege (`_primTab` 'p'/'m'/'s'/'k'), sa brojem i oznakom nepročitanog. Fajl red ima ikonu i boju po vrsti (`.prm-v-*`), Na karti / Naziv / Dalje / Obriši u jednom redu; poruka je oblačić sa pošiljaocem, tekstom, Odgovori i 📍 Lokacija. Panel se otvara na Porukama samo kad čeka isključivo nepročitana poruka; viđenim se označava samo ono što je na otvorenoj kartici. Meni stavka se zove "Primljeni podaci i poruke" (redoslijed u Server sekciji nepromijenjen — test `meni-azuriraj-treci`).
- Testovi: `tests/js/poruke-foto-opis.test.js`, `tests/browser/primljeni-poruke.py` (noć/dan, 360 px, bez horizontalnog skrola, mete ≥ 38 px). `kontakti`/`odbaci-poslani` prilagođeni novom markupu.

### Opis fotografije — brzi izbor (v4.8.1)
- `_dlgPrompt` za opis fotografije zamijenjen listom `#fop-bg` (`_fotoOpisPitaj`, vraća Promise): pet brzih izbora (`_FOTO_OPIS_BRZI`: Loš šumski red, Silazak sa vlake, Sanitar, Bezdana, Bespravna sječa) koji se uključuju/isključuju dodirom (može više odjednom) + slobodan tekst. Konačan opis je `_fotoOpisSastavi`: izabrano **po redu iz liste**, pa slobodan tekst, odvojeno zarezom; ispod polja je pregled "→ …". Opis je i dalje običan tekst (isti zapis, isti put u trag i KML) — nema novog polja ni migracije.
- Pri uređivanju (📝 Opis u popupu) `_fotoOpisRastavi` vraća postojeći opis na izbore + slobodan tekst, pa uredi→sačuvaj ne mijenja opis; Odustani ne mijenja ništa. Novi brzi izbor se dodaje samo u `_FOTO_OPIS_BRZI` — opis sačuvan sa starim izborom i dalje je samo tekst.
- Testovi: `tests/js/poruke-foto-opis.test.js` (sastavljanje/rastavljanje), `tests/browser/foto-opis.py` (noć/dan, 360 px, mete ≥ 40 px).

### Prikaz oznaka u razmjeri (v4.8.2)
- Na zahtjev: fotografije se vide samo na razmjeri 1:12 500 i krupnijoj (ranije su se krile tek iznad 1:25 000, zajedno sa tragovima), a nova stavka **Meni → Prikaz oznaka u razmjeri** (prije "Stil linija", `ozrOtvori`, list `#ozr-bg`) daje korisniku da sam bira prag za **fotografije, mjerenja i KML fajlove**: 1:5 000 … 1:100 000 ili Uvijek, uz "Vrati zadano". Zadano: fotografije 1:12 500, mjerenja 1:12 500, KML 1:50 000 (`_OZR_ZADANO`). Postavka u `tvlake_oznake_razmjera_v1` (po uređaju, ne po korisniku); `0` = uvijek.
- **Jedno pravilo za sve puteve prikaza**: `_ozrSkriveno(vrsta)` (nad `_ozrRazmjera` = "lijepa" razmjera iz `_updMapScale`) čitaju `_buildFotoMarker`, `_msrDrawAllSaved`, `map-visibility.js` (`apply` za fotografije i mjerenja), `togK` i lijeno učitavanje KML-a. `_ozrPrimijeni()` usklađuje kartu na svaki `zoomend` i poslije `_localKmlRestore`. Vidljivo = razmjera ≤ prag ("1:12 500 i krupnija"). Tragovi i vlake NISU dirani (i dalje se kriju iznad 1:25 000 preko `_prevHideFT`/pane-a).
- **Razmjera samo privremeno sklanja, nikad ne mijenja korisnikov izbor**: fotografija/mjerenje se vraćaju ako ih korisnik nije sakrio (`_tvPhotoVisible`/`_tvCategoryOn`); KML sklonjen zbog razmjere nosi `k._zoomSakriven` (a `k.vis` ostaje `true`), pa se vraća čim se zumira bliže, a isključen KML (`vis:false`) zumiranje ne vraća. `togK` pri sitnoj razmjeri samo postavi `_zoomSakriven` i kaže od koje razmjere se sloj vidi. Preglednik oznaka (`map-library.js`) zoom-sklonjen sloj računa kao vidljiv (`_zoomSakriven`), da dugme ne nudi "Prikaži" za sloj koji je uključen. Izbor poligona (izvještaj/doznaka, `GithubLayers.selecting()`) pri lijenom učitavanju dodaje sloj bez obzira na razmjeru.
- **Zamka**: `window.map` u browseru je DOM element `#map` (imenovani element), ne Leaflet mapa (`const map`, nije na `window`) — u vm testu ga nema. `_ozrPrimijeni` zato provjerava `map.hasLayer` u `try` (TDZ), ne `window.map`.
- Testovi: `tests/browser/oznake-razmjera.py` (zum z16→z11: foto/mjerenje do 1:12 500, KML do 1:50 000; isključen KML ne vaskrsava; promjena praga u listu + trajni zapis; Vrati zadano; stavka prije Stil linija), `restore-doznaka-227.test.js` prilagođen (stari test je oponašao 1:25 000 preko `_prevHideFT`).

### Karte na jednom mjestu — pregledniji izbor, bez Pokrivenosti (v4.8.3)
- Dugme **Pokrivenost** (WorldCover, `lo-eox`) je uklonjeno iz izbora podloga (nije radilo, a ne treba). `TL['🌍 Sentinel']`, `_WC_CACHE` i `sw.js` rutiranje su namjerno ostali (red u upravljanju keširanim kartama i dalje omogućava brisanje starog keša); `_restoreLastMap` ko je imao Pokrivenost kao zadnju podlogu vraća na Topo, da ne ostane nevidljiv izbor kojeg nema u listi. Lookupi po `lo-eox` su null-safe.
- Izgled (`field-design.css`, kraj fajla): podloge u dvije kolone, ikona u obojenoj pločici lijevo + naziv i izvor, mete ≥ 64 px; zadnja (Nagib) preko cijele širine (`:last-child:nth-child(odd)`); MB bedž ispod izvora umjesto u uglu. Samo CSS i uklonjen jedan red markupa — ID-jevi, `setLayer` i keš bedževi isti. Dnevna tema ima svoja pravila.

### Offline karte i Učitaj kartu — "Trenutno prikazana" (v4.8.4)
- Karta koja je trenutno na ekranu sada svuda piše **"● Trenutno prikazana"** (Slojevi → Offline i Instalirane: `map-catalog.js`; Učitaj kartu → Moje karte/Brzi pristup: `_loadmapBadges`, `lm-recent-copy`). Ranije "Aktivna karta"/"Vidljiva"; nepokazana je "Nije prikazana" (bilo "Skrivena"). Dugme na prikazanoj kartici je "✓ Prikazana", na ostalima "Prikaži kartu".
- Izgled (`field-design.css`, kraj): status kao pilula (zelena puna za prikazanu), prikazana kartica ima zeleni okvir + lijevi akcent, ostale plavo dugme; dnevna tema ima svoja pravila. ID-jevi i `data-map-action` nepromijenjeni.

### Dugmad za zatvaranje (X) — svijetlo crvena svuda (v4.8.5)
- Na zahtjev: svaki X koji zatvara prozor je svijetlo crven. SVG X (`#ic-zatvori` u sprite-u) nosi boju direktno u simbolu (`stroke:var(--x-crvena,#f87171)`, deblji potez 2.8), pa važi svugdje gdje se ikona koristi, i u JS-generisanom markupu, bez `:has()` (stariji WebView). Tekstualni X (✕ ×) bojimo selektorima na kraju `field-design.css`: `button[aria-label^="Zatvori"]` + poznate klase (`.nalog-x`, `.mdrop-x`, `.tiz-x`, `.por-x`, `.ozr-x`, `.vsd-x`, `.rs-x`…) i id-jevi (`#loadmap-close`, `#help-close`…), uz blago crvenu pozadinu i okvir (`!important` jer dio dugmadi ima inline `background:none`).
- **Dnevna tema koristi tamniju crvenu (`#b91c1c`)**: svijetla `#f87171`/`#dc2626` na svijetloj pozadini pada ispod kontrasta 4.5 (`day-all-panels-275`/`day-layout-274`/`navigation-design-278` mjere svako dugme). Dugme sa tamno crvenom pozadinom (`#7f1d1d`) dobija `--x-crvena:#fecaca`.
- Novo dugme za zatvaranje: ili `aria-label="Zatvori …"`, ili dodati klasu u taj selektor. X koji znači "Ukloni stavku" (`.opa`, `.gj-x`, `.stk-remove`) namjerno nije bojen.

### "Oznaka vlake" umjesto "Labela"; strelice izvoza zadano isključene (v4.8.6)
- Na zahtjev: korisniku vidljivi tekst "labela/labele" za natpis vlake/kraka je **"oznaka vlake"** (dugme u popupu vlake "Oznaka vlake", traka uređivanja "🏷 Oznake vlaka", slajder ugla, toastovi). Interni nazivi (`vpLabele`, `_lbl*`, `v.labelMk`, klasa `.lb-*`) NISU mijenjani — samo tekst. Novi UI tekst za to: "oznaka vlake".
- **Strelice izvoza i dvosmjer zadano NE prikazuju**: `VlakaDirection.recordFor` bez sačuvanog zapisa vraća mod `'off'` (bilo `'auto'`). Korisnik ih uključuje po vlaci (popup vlake ili Studio → Izvoz drvne mase: Automatski/Prema početku/Prema kraju/Dvosmjer). Već sačuvani izbor (uklj. izričito "auto") ostaje kakav je; mijenja se samo vlaka koja nikad nije imala izbor. Testovi `reference-vlake-224`/`project-arrows-226` sad očekuju `'off'`.

### Vlake se bolje vide (obrub) i lager 30 % manji (v4.8.7)
- Terenska primjedba (screenshot): tanke isprekidane vlake se gube na šarenoj topo karti. Obrub (`vlaka-outline.js`) je do sada bio **isprekidan istim ritmom** kao linija i samo 14 % širi — pa nije pravio omotač nego još jednu isprekidanu liniju. Sad je obrub **neprekinut** (pun, `round` kraj), širine `weight + 2` (1 px sa svake strane), boja i dalje automatski crna/bijela po svjetlini linije; isprekidan ritam nosi samo glavna linija iznad njega. Zadana debljina (2) i vrsta (isprekidano) nisu mijenjane — korisnik ih i dalje bira u Stil vlaka.
- **Lager vizuelno 30 % manji**: `VlakaLager.styleFor` množi širinu/visinu simbola i font sa `K=.7` (`width/height/fontPx`), a korisnikove brojke (`scale` %, `font` px, klizači, ±) ostaju iste — nema migracije sačuvanih stilova. Ikona i oznaka koriste `fontPx` (min 8 px); štampa/legenda (`_stpLagerSvg` iz `_lineStyle`) nisu dirani.
- Testovi: `vlaka-outline.test.js`, browser `vlaka-style-286` (širine 29/39), `project-arrows-226` (širina obruba +2).

### Tačke: vide se do 1:25 000, kartica popupa, modal nove tačke; veza — sonda i dijagnostika (v4.8.8)
- **Tačke zadano do 1:25 000** (`_OZR_ZADANO.tacke`, red "📍 Tačke" u Meni → Prikaz oznaka u razmjeri, isti obrazac kao foto/mjerenja/KML): `_ozrPrimijeni` dodaje/skida markere `_tacke`, `_createTacka`/`_restoreTacke` ih ne dodaju na kartu na sitnijoj razmjeri, a `map-visibility.js` (`apply('points')`) poštuje isto pravilo. Razmjera samo privremeno SKLANJA — `_tvCategoryOn('points')` (korisnikov Prikaži/Sakrij) ostaje. Test: `tests/browser/oznake-razmjera.py` (tačka vidljiva za r ≤ 25 000).
- **Popup tačke je kartica** (`_tackaPopupHtml`, klasa `tk-popup` u `field-design.css`, tema noć/dan): broj + naziv + vrijeme, koordinate Y/X koje se kopiraju dodirom (`_tackaKopiraj`), tri podatka (Od tebe / Smjer sa stranom svijeta `_tackaStrana` / N.V. iz DEM-a, asinhrono dopunjeno), glavna radnja "Vodi me", Preimenuj i Obriši. **Brisanje ide kroz `_tackaObrisiPitaj` (potvrda)** — ranije je jedan slučajan dodir brisao tačku. `.leaflet-popup-content` ima svoju svijetlu boju teksta iz starog CSS-a, pa `.tk-pop` MORA imati vlastiti `color` (vidjelo se na dnevnoj temi kao blijedi brojevi). `autoPanPadding*` drži popup ispod gornje trake i iznad donje.
- **Modal nove tačke** (`#tacka-modal`): zaglavlje sa rednim brojem i stanjem GPS-a (`_tackaModalOsvjezi`, "Tačka 3 · GPS ±6 m"), naziv (nije obavezan), tri jasna izbora — Moja pozicija (onemogućena bez GPS-a, umjesto tihog prelaza na dodir karte) / Centar karte / Dodirni kartu. ID-jevi `tacka-nm-input`/`tacka-btn-confirm`/`tacka-btn-cancel` isti. Stari dnevni override `#tacka-btn-confirm{background:…!important}` je uklonjen (gazio je novi stil).
- **"Nema veze" iako veza postoji** (prijava sa jednog telefona): stanje se mjeri SAMO iz poziva ka NAŠEM serveru, pa "nema" može značiti "server nedostupan sa ove mreže" (Private DNS/blokator, VPN, operater), a ne "nema interneta". Tri izmjene:
  1. **`navigator.onLine === false` više nije nepogrešiv** (`_netOsOffline`, `_netOsLazeDo`): neki OEM WebView ga javlja i kad veza postoji. Kad server odgovori uprkos tome, OS se ignoriše 5 min. Pozivi u `_netKvalitet`/`_mrezaProbaj`/`_netDozvoliZahtjev`/`_mrezaStanje` koriste INLINE izraz (ne pomoćnu funkciju) jer testovi izvlače te funkcije po imenu.
  2. **Sonda** (`_netSonda`, svakih 30 s, SAMO dok je stanje "nema" i tab vidljiv): jedan `no-cors` zahtjev na `SUPA_URL/auth/v1/health` van supabase-js (nema ponavljanja, ne zavisi od vrata transporta). Uspjeh = veza je tu → kvarovi se brišu i `_netVezaVracena` pokreće red/osvježavanje, i kad nijedan drugi poziv ne bi došao na red. Na mrtvoj vezi nema propusnosti koju bi sonda mogla oteti (zato je jedino ovdje dozvoljen "ping").
  3. **Dijagnostika za SVE korisnike** (ne samo admina): u Meni → Server, kad je stanje "nema"/"slaba", kartica "Zašto piše da nema veze?" sa razlogom (`_netRazlog`: OS offline / server odbija odmah / veza visi / sporo) i dugme **"Provjeri vezu"** (`_netProvjeriVezu`): istovremeno testira server i `gstatic.com/generate_204` (Androidov vlastiti probni URL, bez podataka o korisniku) pa razlikuje "Internet RADI, ali naš server nije dostupan sa ove mreže" od "ni internet ni server". Rezultat ostaje u kartici (`_netDijagnozaTxt`, preživi ponovno crtanje) i u admin Debugu (`net-provjera`). Uzorak u `_netUzorci` sad nosi `host` i `poruka` (reliable-fetch.js).
- Testovi: `tests/js/tacka-veza-488.test.js` (8), `oznake-razmjera.py` (4 reda, tačka), dnevni testovi `day-layout-274`/`day-all-panels-275`. Na stvarnom telefonu NIJE provjereno — treba dijagnostika sa tog jednog uređaja (kartica "Provjeri vezu").

### Popup vlake i oznake vlake — duž vlake + nova oznaka (v4.8.9)
- **Popup vlake** (`#vlaka-popup`, `showVlakaPopup`) je kartica: traka u boji vlake + naziv + "vlaka/krak · odjel · GJ" (`#vp-sw`, `#vp-nm`, `#vp-sub`), pločice Dužina / GPS tačaka / Broj (`.vp-tiles`), redovi Projektant/Ažurirano/Lager, kvačica "Završava na putu", pa Bafer + Približi, **jedno istaknuto dugme "Oznake vlake"** (oker, `.vp-lbl-btn`) i Edituj / Lager / Obriši (mete ≥ 46 px). Duplo dugme Približi je uklonjeno. Za vlaku kolege je dugme oznaka sakriveno. ID-jevi (`vp-nm`, `vp-info`, `vp-buffer`, `vlaka-popup-btns`) i `onclick` nazivi isti; CSS na kraju `field-design.css`, dnevna tema ima svoja pravila.
- **Oznake: pomjeri duž vlake i dodaj novu.** Traka `#lbl-edit-bar` ima slajder **"Duž vlake"** (`_lblPomjeriDuz`; položaj na liniji + ugao teksta paralelan liniji na tom mjestu, `_lblNaFrac`), ↺/↻/slajder za rotaciju (nepromijenjeno), **"＋ Nova oznaka"** (`_lblNova`: mjesto na vlaci najdalje od postojećih oznaka, najviše `_LBL_EXTRA_MAX`=6) i **"Ukloni oznaku"** za dodatne. Povučena oznaka se sada lijepi na vlaku (do 30 m, `_lblProjFrac`), ugao ostaje kakav je korisnik zadao.
- **Dodatne oznake** čuvaju se lokalno u `tvlake_lbl_extra_v1` (`{projektId|nm: [{la,lo,rot}]}`, `_lblExtraGet/Set/Snimi`), kao i položaj glavne; ne šalju se na server. Selekcija je `{v, kind:'ime'|'lager'|'extra', k}`; dodatne oznake su uvijek "pin" (declutter ih ne sakriva) i crtaju se u `updateVlakaLabel` u `v.extraLabels` (marker ima `_lblExtra` = indeks). Preimenovanje vlake gubi ručne položaje (ključ je naziv).
- Testovi: `tests/browser/labele-vlaka.py` (slajder duž vlake, nova oznaka, rotacija, restart, uklanjanje); harness je dobio nove funkcije po imenu.

### Oznaka lagera — L i broj iste visine (v4.9.0)
- Terenska primjedba: "L je debelo, a broj manji". Uzrok: SVG slovo L (`VlakaLager.labelHtml`) je bilo visoko `font*.62` sa debelim potezom (`font*.14` + crni obris +1.5), a brojevi su bili `fontPx = font*0.7` (8 px) — L je bio vizuelno krupniji i deblji od cifara. Sad je L visok `font*.74` (visina cifre), tanji potez (`font*.12`), obris +1; **brojevi su veći** (`fontPx = max(9, font*0.7*1.15)`). Korisnikove brojke (%, px) i sačuvani stilovi nisu mijenjani. Provjereno snimkom lagera "L4"/"L12".

### CI trka u testu hladnog restarta, drugi put (v4.9.1)
- Release v4.9.0 nije nastao jer je `device-workflow-273.py` ponovo pao samo na CI-ju: poslije hladnog restarta karta je bila na centru offline karte (meta bounds), ne na zadnjem prikazu. `_sqlMapSaveView` se u `moveend` poziva samo kad je sloj već vidljiv i na karti, a na sporom paralelnom CI-u test pomjeri prikaz prije toga — pa nema sačuvanog prikaza karte i `_sqlmapMetaAutoZoom` pada na centar. Test sad prije zatvaranja stranice izričito zove `_sqlMapSaveView(naziv)`. Nema izmjene app koda; lokalno 6/6 prolazi i prije izmjene (trka se ne reprodukuje bez opterećenja).

### Zelena tačka "uživo" nije stizala svima (v4.9.2)
- Tačka `#sync-status-dot` je zelena samo kad je realtime kanal vlaka `SUBSCRIBED` (`_onRtStatus`). `sbStartRealtime` je počinjao sa `!_mrezaProbaj(true)`, a taj poziv na izmjereno **slaboj** vezi uvijek vraća `false` — realtime se na slabom signalu nikad nije pokretao, a ni periodični otkucaj (isti poziv) ni povratak veze (`_netVezaVracena` ga nije zvao) ga nisu pokrenuli. Korisnik sa trajno "slabom" mjerenom vezom (spor odgovor servera) zato nikad nije vidio zelenu tačku, i to bez ikakvog znaka zašto.
- Sad: WebSocket se pokušava i na slabom signalu; čeka se samo kad je OS offline ili izmjereno "nema" (tačka postaje **žuta**, `sync-dot--err` sada vidljiva, i zakazuje se obnova `_rtZakaziObnovu`). `_netVezaVracena` pokreće realtime ako kanal nije `joined`. Ako i dalje nema zelene tačke uz dobru vezu, uzrok je mreža koja blokira `wss://…/realtime/v1/websocket` (VPN/Private DNS/operater) — žuta tačka to sada pokazuje; kartica "Provjeri vezu" u Meni → Server testira samo REST.

### Prisustvo korisnika se nije bilježilo na slaboj vezi (v4.9.3)
- Admin → Korisnici prikazuje `last_active_at` koji piše `UserActivity.flush` (`static/js/user-activity.js`, RPC `app_record_activity_ver`). `flush` je počinjao sa `_mrezaProbaj()`, a taj poziv na izmjereno **slaboj** vezi uvijek vraća `false` (ista klasa greške kao zelena tačka u v4.9.2) — korisnik koji radi na slabom signalu je bio u aplikaciji, a admin ga nije vidio. Sad se sitan zahtjev šalje i na slaboj vezi; čeka se samo kad je izmjereno "nema" (`_netKvalitet()==='nema'`, uključuje OS offline). Zapis čeka u `dendro_activity_pending_v1:<uid>` pa stigne čim veza proradi. Svaka nova "lagana" radnja ne smije koristiti `_mrezaProbaj()` bez `traziDobru`/`proba` razmišljanja: ono na 'slaba' uvijek odbija.

### Tematska karta i Učitaj kartu — preglednost (v4.9.4)
- **Tematska**: kartica teme ima redoslijed zaglavlje → brza tema/birač → jačina boje → radnje (Zumiraj/Tabela/Klase i boje u tri kolone, "Ukloni kartu" zasebno) → klase → legenda (pregled). Legenda je bila ispred radnji pa su kontrole ispadale iz vidokruga. Birač "Postavke fajla" se prikazuje samo uz više od jednog fajla; tabovi su kratki (Fajlovi / Tema i stil / Sadnja). `data-tem-view` i ID-jevi isti.
- **Učitaj kartu → Moje karte**: sažetak (`#loadmap-summary`: broj karata, ukupna veličina, koliko je prikazano) i sort Najnovije/Naziv/Veličina (`_loadmapSortiraj`, `tvlake_loadmap_sort`; prikazane karte su UVIJEK na vrhu). "Brzi pristup" i donje dugme "Dodaj još jednu kartu" se skrivaju dok nema karata (prazno stanje je imalo tri dugmeta za istu radnju).
- Test: `tests/js/loadmap-sort-tem-redoslijed.test.js`.

### Puna dijagnostika veze — "app je offline iako sam na netu" (v4.9.5, ispravka v4.9.6: `_isOfflineMode` čitati uz `typeof` — testovi izvlače funkcije u sandbox bez te promjenljive; v4.9.5 zato nije objavljen)
- Prijava za jednog korisnika (Ilfad Bajrić): na netu je, a aplikacija radi kao offline. Telefon korisnika se iz razvojnog okruženja ne može dosegnuti, pa je alat NA TELEFONU: Meni → Server → kartica "Zašto piše da nema veze?" (sada se prikazuje i kad je `_isOfflineMode`, ne samo uz mjereno "nema/slaba") ima **🩺 Dijagnostika** (`_netDijagnostikaPuna`) i **📤 Pošalji adminu** (`_netDijagnostikaPosalji`: `AndroidShare.shareText` → Viber/SMS, pa `navigator.share`, pa clipboard — ne treba mrežu aplikacije).
- Izvještaj razdvaja uzroke jednim pogledom i na vrhu ima ZAKLJUČAK: telefon javlja online / aplikacija u offline režimu / mjereno stanje / vrata transporta otvorena-zatvorena / sesija (prava, samo keš, ističe za N min) / sat telefona naspram servera (`Date` zaglavlje, ako ga CORS otkrije) + probe SADA: `/auth/v1/health`, `/rest/v1/`, **Realtime WebSocket** (blokada WS-a je čest uzrok), gstatic, service worker, zadnjih 8 poziva ka serveru sa razlogom. Zaključci: internet radi a server ne (Private DNS/VPN/blokator) · ni internet · WS blokiran · **server radi a aplikacija misli da nema veze (greška stanja u aplikaciji)** · veza radi a nema sesije (token/PIN) · pogrešan sat.
- Dijagnostika NE mijenja mjereno stanje (ne zove `_netZabiljezi`/`_netVezaVracena`) — za to služi postojeće "📶 Provjeri vezu". Rezultat se upisuje i u admin Debug (`net-puna`). Korisnik mora imati v4.9.5+; stariji APK ima samo "Provjeri vezu" (v4.8.8+).
- Test: `tests/js/net-dijagnostika-puna.test.js`.

### Štednja besplatnog Supabase naloga (v4.9.7)
- Periodični otkucaj od 60 s (token, realtime samoizlječenje, sandučić) se preskače dok je `document.hidden`; `_primljeniSync` rezerva (polling) ide svakih 5 otkucaja (~5 min) jer sandučić stiže realtime-om. Realtime kanal `clanovi-rt` ima server-side filter `korisnik_id=eq.<moj id>` (ranije je svaki klijent primao SVAKO dodavanje člana u cijeloj bazi — poruke se broje u kvoti). `doznaka-rt-global` (`doz_area_markings`) i dalje nema filter (lista odjela nije fiksna) — kandidat za sljedeći korak. Nije dirano: `select('*')` na `vlake` (`pts` je potreban), izbor ostalih kanala.

### Snimanje traga — izlet, mali krug, šum, kraj traga (v5.0.0)
- Detaljan nalaz i tabela mjerenja: `docs/TRAG_SNIMANJE.md`. Ukratko, u `_tragRetraceKorak`: izlazak sa snimljene linije U STRANU (`uStranu`, `izaZ ≥ 2`) zadržava vrh izleta i nastavlja od mjesta silaska. Ranije je `_vlRetraceSkiniSiljak` brisao stvarni kraj izleta (10 m → 3 m).
- Ulaz u povratak traži da se od vrha prešlo bar koliko je tačka iza vrha (+3 m). Dalje od koridora traži i kretanje > 120° suprotno od linije (`_tragIdeUnazad`). Zatvaranje kruga Ø 6–10 m i presijecanje starog traga više nisu "povratak".
- Filtar 3 fiksa odbacuje najdalji od centroida i USREDNJI preostala dva: ravnih 70 m uz ±1,5 m šuma sada izlazi ~73 m (ranije ~80 m).
- `_tragZavrsiVrh()` pri "Završi" i ručnoj pauzi dopisuje zadnju poziciju: tačku na liniji tokom povratka, inače zadnji neupisani fiks (`_tragKand`, ≥ 1,5 m, nikad speed-gate skok).
- Granica: krug < ~8 m i izlet od 10 m pod krošnjama se ne razlikuju pouzdano od okreta sa GPS pomakom u stranu. Sužavanje koridora bi vratilo petlje iz v1.9.1. Funkcije `_vlRetrace*` dijeli i vlaka, pa ponašanje vlake nije mijenjano.
- Test: `tests/js/trag-povratak.test.js` (16; 6 novih pada na starom kodu).

### Instalirane karte i Omiljene karte — preuređeno (v5.0.1)
- **Omiljene karte** (`MapCatalog.renderFavorites`, `static/js/map-catalog.js`): "Brzi izbor" uvijek ima **Google satelit** (i kad ga korisnik nema u `_mapFavs`) i **do dvije offline karte sa telefona**, zadnje skinuta/učitana prva (oznaka NAJNOVIJA). Redoslijed daje `savedAt` iz liste karata (`MapCatalog.setRecent`, `openMapFavs` čita `_sqlWCall({type:'list'})`), a dok lista ne stigne vrijedi redoslijed skidanja iz `tvlake_mapfav_srv_v1`. Nagib i ekspozicija su dugmad (`.mfav-chip`) na kartici offline karte, ne zasebne kartice. Akcije idu kroz `data-brzo` (`google`/`off` + `data-ovl`), ne kroz `data-fav-action`.
- "Moje karte" prikazuje samo ručno dodane. Automatske stavke (`auto:'srv'`, Google) i dalje postoje u `_mapFavs` (testovi i migracija ih čuvaju), samo se ne prikazuju tamo. Ručno dodana offline karta koja je već u Brzom izboru se ne ponavlja; njen naziv ide na brzu karticu.
- Pregled Google satelita je CSS ilustracija (`.mfav-sat-art`), ne pločice sa interneta. Ranije je svako otvaranje Omiljenih skidalo 4 pločice, a `offline-preview-266` provjerava da nema vanjskih zahtjeva.
- **Instalirane karte** (`#ls-pane-inst`): kartica stanja offline terena na vrhu (`#inst-teren`, `data-stanje` ok/nema, dugme Preuzmi/Dopuni teren). Slojevi su samo prekidači sa stanjem "✓ Radi offline"/"Treba internet". Brisanje po redu je uklonjeno: četiri sloja dijele ISTI DEM keš, pa je bilo četiri dugmeta za isto brisanje. Sekcija "Memorija na telefonu" ima DEM i sjenčenje sa veličinom i jednim brisanjem. `_instAktivnoSync` broji uključene slojeve.
- Testovi: `tests/js/map-catalog.test.js` (brzi izbor), `tests/browser/project-terrain-222.py` (klik na brzu offline karticu).
- **Lokalno pokretanje browser testova**: `pip install playwright==1.55.0`, pa `UI_CHROMIUM=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`. Stara putanja `chromium-1194` više ne postoji.

### Admin → Korisnici: kolege iz kartice, vodeći samo za projektante (v5.0.2)
- U "Upravljaj" kartici korisnika dugme **🤝 Kolege — s kim se može povezati** otvara postojeći `_zadaneUredi(uid)` (isti uređivač kao u Grupama → Zadane), pa se zadane kolege (uklj. dvosmjerno) mogu dodati odmah, bez odlaska u Grupe.
- Kvačica **Vodeći projektant** se prikazuje samo za projektante; terenski profil (`_jeTerenski`) je nema.

### Ažuriranje kroz PackageInstaller sesiju, bez ponovnog PIN-a gdje sistem dozvoli (v5.0.3)
- `UpdateBridge.instalirajApk` sad ide kroz `instalirajSesijom` (PackageInstaller) umjesto `ACTION_VIEW`; na API 31+ traži `USER_ACTION_NOT_REQUIRED`. Rezerva: `STATUS_PENDING_USER_ACTION` pokreće sistemski dijalog, a ako sesija ne prođe, pada se na stari `ACTION_VIEW`. Uputa i ograničenja: `docs/AZURIRANJE_APLIKACIJE.md`. Test strukture izvora: `tests/js/apk-tiha-instalacija.test.js`. **Traži pun CI build; tiho ponašanje potvrđuje samo pravi telefon.**

### Debug → Provjera migracija (v5.0.4)
- Kartica `#migr-card` (samo admin, `_migrProvjeri`/`_migrRender`, spisak `_MIGR_PROVJERE`) provjerava BEZ nuspojava koje migracije su pokrenute: tabela/kolona preko `select … limit 0` (nedostaje = 42P01/PGRST205/42703), funkcije za čitanje pravim pozivom, a ostale funkcije pozivom sa NEISPRAVNIM argumentom netekstualnog tipa (Postgres odbije tip, 22P02, prije izvršenja; PGRST202 = funkcija sa tim imenima argumenata ne postoji). Mrežna greška je "nepoznato", nikad "fali".
- **Ne može se provjeriti** migracija koja mijenja samo tijelo funkcije (isti potpis): 20261108_sifra_vise, 20261109, 20261111, 20261114, 20261122 — navedene su u kartici. Nova migracija koja dodaje tabelu/kolonu/potpis funkcije MORA dobiti red u `_MIGR_PROVJERE`; test `tests/js/migracije-provjera.test.js` čita SQL i provjerava imena argumenata i da nijedna provjera ne izvršava funkciju.
- Odmah poslije ručnog pokretanja migracije PostgREST keš može kasniti pa kartica lažno javi "fali" — `NOTIFY pgrst, 'reload schema';`.

### Realtime doznake sa filterom + oporavak kraja traga (v5.0.5)
- **`doznaka-rt-global`** (INSERT na `doz_area_markings`) je bio kanal bez filtera. RLS (`je_doz_clan`) i dalje određuje šta se isporučuje, pa dobit NIJE manje isporučenih redova nego manje provjera RLS-a po INSERT-u i bez dupliranja za otvoreni projekat (njega pokriva kanal po projektu). `_dozGlobalSub` pravi kanal sa `project_id=in.(…)` za odjele korisnika osim otvorenog (do 100 id-eva, inače bez filtera), obnavlja se (debounce 1,5 s) kad se promijeni lista odjela (`dozLoadOdjeli`, `_dozSubProject`); gasi ga `_sbRemoveRtChannels`. Test sandboxi koji izvlače `_sbRemoveRtChannels` moraju deklarisati `_dozGlobalAktivan/_dozGlobalSig/_dozGlobalTimer`.
- **Oporavak traga**: crash snimak nosi `kraj` (vidi `docs/TRAG_SNIMANJE.md`). Test: `tests/js/trag-oporavak-kraj.test.js`.
- **Mrtav kod (~60 funkcija) NIJE dirano** u ovom izdanju — uklanjanje traži praćenje lanca poziva (onclick stringovi, harness liste u tests/browser) za svaku funkciju posebno.

### Debug → Lokalna pohrana; uklonjen mrtav kod (v5.0.6)
- Kartica `#ls-card` (`_lsRaspodjela`, `_lsRender`, `_lsKopiraj`) u Debug panelu pokazuje ukupno zauzeće localStorage-a (isti obračun kao `_lsZauzetoKB`: UTF-16, ključ+vrijednost), raspodjelu po porodici ključeva (`tvlake_doz`, `tvlake_tragovi`…) i 12 najvećih ključeva; "Kopiraj" daje tekst za slanje. Prag upozorenja je 4000 KB. Uzrok je bio terenski snimak sa 8243 KB (kvota se mjeri ~5000 KB) — raspodjela kaže šta puni prostor prije nego se išta čisti. Test: `tests/js/ls-raspodjela.test.js`.
- **Mrtav kod uklonjen: 102 funkcije** (90 bez ikakvog pozivaoca + 12 koje su zvali samo oni). Spisak/metod: `docs/MRTAV_KOD_2026-11-30.md` (prvi, regex-prolaz) — konačan skup je određen AST analizom (acorn, `/opt/node-tools/node_modules/acorn`): tačni rasponi `FunctionDeclaration`, tokeni umjesto regexa (stringovi i template literali se razbijaju na identifikatore pa su `onclick="…"` i worker izvor pokriveni), pa fiksna tačka "zove ga samo mrtva funkcija".
  - **Regex skeniranje je pravilo prvo dalo 132 lažne tranzitivne** (cijele porodice Dijeljenje kretanja, Fotografija, Tačke): brojač zagrada je u `_escSvg` (regex literal sa navodnikom) promašio kraj i "pojeo" 74 KB živog koda. Pravilo: raspon funkcije mora doći iz parsera, ne iz brojanja `{}`.
  - **Ostale su namjerno** (referencira ih samo test, brisanje traži izmjenu testa): 22 direktno mrtve + `_fieldMakeBackup`, `_localLayerSnapshot`, `setKmlColor`. `makeSqlite3Exec` je lažno pozitivan (deklarisan unutar `_SQL_WORKER_SRC` string-a).
  - Ostaje otvoreno: globalne `let/const` koje su koristile samo obrisane funkcije nisu čišćene.

### Osiroćen native GPS journal i ostaci Požara u localStorage-u (v5.0.7)
- Kartica "Lokalna pohrana" (v5.0.6) na terenskom telefonu: **8243 KB u 188 ključeva, od toga `tvlake_native_journal` 6879 KB (84 %)** u aplikaciji koja ništa nije snimala. Journal je privremeni zapis (`_nativeBufUzmi` ga puni iz `AndroidGps.readNativeBuffer`, `_nativeBufPotvrdi` briše tek kad su sve tačke trajno spremljene), a **rani izlaz u `_crashCheck` kad nema snimka (`if (!snapV && !snapT && !snapD) return`) ga nikad nije dirao** — pa je journal čiji je snimak već obrisan (završeno snimanje, pao upis, odbačen oporavak koji nije stigao do potvrde) ostajao zauvijek. localStorage kvota se mjeri u znakovima (~5 M znakova ≈ 10 MB UTF-16), pa je 8,2 MB zaista blizu; sve što dijeli kvotu (crash snimci, tragovi, red za slanje) je time bilo ugroženo.
  - **Uzrok punjenja journala NIJE dokazan** (nema pristupa telefonu): dokazan je samo put kojim ostaje. Sada `_nativeJournalSiroce()` na tom putu odbacuje journal kad ništa ne snima i njegova zadnja tačka je starija od 6 h (`_NATIVE_JOURNAL_SIROCE_MS`); svježi se zadržava. Odbačeno se upisuje u admin Debug (`native-journal-siroce`: KB, paketi, tačke, raspon vremena) da se uzrok može istražiti ako se ponovi. **Bez snimka oporavak ionako nije moguć** (dijalog se pokazuje samo uz snimak), pa se odbacivanjem ne gubi ništa što se prije moglo vratiti.
  - **Ne vraćati bezuslovno brisanje** i ne skraćivati prag bez razloga: pri punoj kvoti crash snimak se možda nije upisao, pa je journal jedino što je ostalo od nedavnog prekida.
  - Kartica sad pokazuje i red "GPS journal: KB · paketa · tačaka · zadnja tačka" (`_nativeJournalStat`), žut iznad 500 KB.
- **Ostaci uklonjenih Požara** (`tvlake_pozari_*`, ~540 KB: `god_cache`, `arhiva`, `cache`…): kod ih od v1.5.7 ne čita. `_ostaciUklonjenihFunkcija()` (korak `ostaci` u `_startupRestore`) ih briše **samo u APK-u** (`AndroidGps`/`AndroidUpdate` postoje) — origin APK-a je privatan; na webapp-u (GitHub Pages) origin dijele i druge aplikacije organizacije (npr. nova Požari app), pa se tuđi zapisi ne smiju dirati. Stari precedent: `index.html` briše `tvlake_pozari_incidenti_v1`.
- Test: `tests/js/native-journal-siroce.test.js` (7). Sandbox `gps-bg-buffer.test.js` dobio stub za `_nativeJournalSiroce` (`_crashCheck` ga sad zove).
- Otvoreno: `tvlake_tragovi` (209 KB) i `tvlake_ol_vlake` (122 KB) su stvarni terenski podaci i ne diraju se; `lm_thumb_*` (~120 KB, sličice offline karata) i `tvlake_wayback_releases` (63 KB) su legitimni keševi.

### Tačka centra karte bježala 2-3 m kad je oznaka udaljenosti vidljiva (v5.0.8)
- `#mcd-dist` ("0 m") je bio flex-dijete `#map-center-dot`, a kontejner se centrira sa `translate(-50%,-50%)`. Kad se oznaka pokaže (GPS uključen, karta se samo panuje), kontejner postane viši za oznaku + razmak, pa je SAMA tačka (`#mcd-ring`) stajala ~11,5 px iznad centra karte (2-3 m na 1:2 500). Izmjereno Playwright-om: dy −11,5 px prije, 0 poslije. Sad je oznaka `position:absolute; top:100%` — kontejner je samo tačka, pa je tačno na `map.getCenter()`. Test: `tests/js/centar-tacka.test.js`.

### Explorer 3D — okret prstima, zum samo +/−, nagib kamere (v5.0.9)
- Na zahtjev: u 3D prikazu (`explorer-navigation.js`) prsti okreću kameru **lijevo/desno**, a zumiranje ostaje **samo preko +/−** (`Explorer.zoom`). Jedan prst povlači vodoravno (`TURN_PER_PX`=0,4°/px, povlačenje udesno = kamera ulijevo), dva prsta uvijaju (kut između prstiju). Pinch i dvostruki dodir NE zumiraju (`map.touchZoom`/`doubleClickZoom` su i dalje isključeni dok Explorer vodi kameru); okomito povlačenje ne radi ništa.
- Okret je **odmak (`yaw`) od smjera kretanja**, ne zamjena: kamera i dalje prati kompas/GPS smjer (`angle = baseAngle + yaw`). `baseAngle` pamti zadnji poznati smjer kad kompasa nema — bez toga bi se yaw nagomilavao na `view.angle` pri svakom crtanju. Dugme kompasa (`Explorer.compassTap`) vraća yaw na 0 (inače traži dozvolu za kompas), a dok je yaw ≠ 0 dugme je žuto (`.ex-yaw`).
- Gesta se registruje u `camera.start()` PRIJE `block()` (isti element i faza, a `block` zaustavlja propagaciju) i skida u `stop()`; `touch-action:none` na kontejneru samo dok traje Explorer. Okret ne briše `lastCamera` (kad GPS nema fix, kamera bi pala na centar karte i lagano lutala) — `angle` se mijenja pa render sam uoči promjenu.
- **Nagib kamere** (`Explorer.tilt`, dugme `#ex-tilt` u gornjoj traci): 35° / 48° (zadano) / 62°, pamti se u `tvlake_explorer_tilt_v1`. `pitchDeg` je sad promjenljiva u `camera()` (bila konstanta 48), a `setPitch` ponovo mjeri veličinu svijeta (`measure` zavisi od nagiba).
- Test: `tests/browser/explorer-okret.py` (CDP dodir: jedan prst, pinch bez zuma, uvijanje, kompas, nagib; pada na starom kodu, u `run-ci.sh`). Na stvarnom telefonu NIJE provjereno — treba terenska potvrda osjeta (brzina okreta, vođenje prsta).

### Explorer 3D — kompaktan dizajn, +/− dolje desno, nagib najviše 56° (v5.0.10)
- **Sive pločice na 62°**: svijet (`side`) se računa iz uglova ekrana kroz inverznu perspektivu, a pri većem nagibu gornji uglovi su sve bliže horizontu — izmjereno za 390×700: 48° ≈ 1470 px, 62° ≈ 2500 px, 70° ≈ 4660 px. Toliko pločica Leaflet ne stigne učitati pa ostaju sive/isprekidane. Sad je nagib najviše **56°** (`TILTS` 32/48/56; sačuvani stariji izbor 62 se prigušuje na 56), a dubina perspektive raste s nagibom (`depth = size.y·(2.5 + (pitch−48)·0,12)`) pa 56° traži ~1700 px (nešto više od zadanih 48°). Ne dizati gornju granicu bez ponovnog računa `side`.
- **Donji panel `#tacka-nav-panel` više nije vidljiv** (CSS `display:none!important`; element i ID-jevi ostaju jer ih puni `glavni.js`/render). Na zahtjev: drugi X je uklonjen (`#ex-stop-compact` obrisan) — kraj navigacije je samo × u gornjoj traci. Udaljenost do cilja i strelica su sad u gornjoj traci (`#ex-chip`: `#ex-top-air`, `#ex-top-arrow`). **Strelica u traci je relativna na kameru** (`bearing − (smjer + yaw)`), ne na smjer korisnika — kad prstima okreneš kartu, strelica i dalje pokazuje prema cilju NA EKRANU.
- Gornja traka je niža (dugmad 36 px, `ex-mode` sitan), a u "crowded" stanju (traka snimanja) se više NE skriva nego sažima (dugmad 30 px) — bez donjeg panela ona je jedini nosilac kraja navigacije.
- **`#ex-fab`** (dolje desno, iznad traka snimanja; `layout()` mu računa `bottom/right`): Pregled, 3D prekidač (`#ex-follow` je sad providan checkbox preko dugmeta "3D"), **+ i −** (stari redoslijed − + zamijenjen konvencionalnim + gore), i "Uključi GPS" kad GPS ne radi. Na niskim ekranima (≤480 px) je fab red umjesto kolone, inače se preklapa s gornjom trakom (`overlays-237`).
- Pozadine fab-a i trake su NEPROZIRNE (`var(--field-card)`): kontrast-provjera Dnevnog moda (`day-all-panels-275`) ne računa providne pozadine/`backdrop-filter`, pa je `color-mix(…, transparent)` davao lažan pad.
- **Oznaka pozicije** (`#explorer-you`): 16 px plava tačka s bijelim prstenom, blagi puls (gasi se uz `prefers-reduced-motion`) i konus smjera kad je smjer poznat; natpis "TI" je sakriven (CSS), element ostaje.
- Testovi: `explorer-236`/`explorer-239`/`overlays-237`/`day-all-panels-275` sada gledaju `#ex-fab` umjesto `#tacka-nav-panel`; `explorer-okret.py` provjerava nagib 48→56→32→48.

### Explorer 3D — lakše na slabom uređaju + vlastito sjenčenje reljefa (v5.0.11)
- **Puls oznake pozicije** više ne animira `box-shadow` (repaint svakog frejma, zauvijek) nego `::after` prsten sa `transform`/`opacity` (compositor). Gasi se na `html.render-lite` i uz `prefers-reduced-motion`.
- **Reljef (⛰)** je sada VLASTITO sjenčenje (`DemSjena`, `_hillshadeTile`) iz istog Terrarium DEM-a (`_getTerrariumTile`, isti keš kao Nagib/Konture) — radi offline čim je teren preuzet, umjesto Esri hillshade (online, ravno osvjetljenje). Svjetlo sa sjeverozapada, vertikalno pretjerivanje 2,6×, tamno/svijetlo kao providnost preko podloge (ne prekriva boje karte). Na lite profilu računa se na pola rezolucije (4× manje piksela). Sloj je dodan SAMO dok je Explorer aktivan (`explorer-chrome`; `onStop` ga skida), stanje u `tvlake_ex_reljef`. Esri `_OVL.elev` i dalje postoji u Slojevima karte, nije dirnut.
- **Izmaglica** (`body.explorer-follow #map:after`, gradijent gore 22 %): daje dubinu na horizontu bez ijedne dodatne pločice. Nagib i dalje najviše 56°.
- Test: `tests/js/explorer-reljef.test.js` (smjer svjetla, ravan teren, lite, NaN). Na stvarnom (slabom) telefonu NIJE mjereno — treba terenska potvrda da je glađe i da sjenčenje izgleda 3D.

### Karte na jednom mjestu — redizajn (v5.0.12)
- **Zaglavlje kaže šta je prikazano** (`#ls-prikazano`, `_lsPrikazanoSync(active)` iz `_openLayerSheet`): zelena tačka + "Prikazano: Topo · OpenTopoMap" ili naziv offline karte. Kad je prikazana OFFLINE karta, nijedna online kartica nije označena (i prije je bilo tako, pa korisnik nije vidio šta je uključeno) — sad se pojavi zelena kartica `#ls-aktivna-off` ("Prikazana offline karta … Offline ›") koja vodi na tab Offline.
- **Tabovi su jedna segmentirana traka** bez inline stilova (`#ls-tabs`, `role=tab`, aktivni = `aria-selected`). Ranije je `_lsTab` bojio dugmad inline (`#1e3a5f`/`#0f172a`), a "Offline" je imao drugačiji okvir od ostalih (tri su imala inline stil, jedan ne) — `_lsTab` sada samo prebacuje `aria-selected` i panel, sve ostalo je CSS (`field-design.css`, kraj fajla; dnevna tema ima svoja pravila).
- Sekcije "Podloga · online, sa kešom" i "Na uređaju" (memorija i brzina prikaza kao redovi sa ikonom i naslovom/podnaslovom, ne sirovi tekst + select). Brzina prikaza ima kratke opcije (Automatski / Lagani / Puni prikaz) — duge su se odsijecale na 360 px. Red "Topo + Granice odjela" je odmah ispod podloga, ne ispod memorije. Dugme za offline karte je običan red umjesto isprekidanog.
- **Harnessi koji izvlače `_openLayerSheet` po imenu** moraju dobiti `_lsPrikazanoSync` (stub u `project-vlake-220.py` fixture-u i `oznake-layersheet-stack.test.js`).
- Test: `tests/js/karte-pregled.test.js`. Na stvarnom telefonu nije gledano; provjereno snimkom na 360/390 px (noć/dan).
- **CI v5.0.12**: emulator korak pao samo na `MapDownloadsTest.automaticDownloadInstallOfflineReloadAndDelete` ("Nema vidljive obavijesti: Čekam internet; aktivne=…Pripremam preuzimanje…") — trka na hladnom emulatoru, ne kod aplikacije (isti Java kod je prošao na v5.0.11). `waitNotice` rok podignut 30 → 75 s. Release v5.0.12 nije ni nastao prije toga, pa verzija nije dizana.

### Moja lokacija — prvi red kompaktniji, prekidač sa tirkiznim obrisom (v5.0.13)
- Na zahtjev: lijevi blok (tačka, naslov 13 px, status 11 px) je manji i sam se skuplja (`min-width:0`), Prati me i Centriraj su 60×48 (bilo 54×44), a GPS prekidač je 54×30 sa 2 px tirkiznim obrisom (`#2dd4bf`) i u isključenom stanju (tamna ispuna) i u uključenom (ispuna `#14b8a6`, sjaj). Dnevna tema koristi tamniji tirkiz (`#0f766e`/`#0d9488`) zbog kontrasta. Samo CSS na kraju `field-design.css`; ID-jevi i handleri isti. Izmjereno na 360/390 px: nijedan element ne prelazi rub reda. Test: `tests/js/loc-prvi-red.test.js`. Na stvarnom telefonu nije gledano.

### Ažuriranje nije vidjelo novu verziju — bira se najviša, ne prva (v5.0.14)
- Prijava: telefon na v5.0.12 piše "nema nove verzije" iako je v5.0.13 objavljen (APK `uploaded`, `releases/latest` = v5.0.13). `UpdateBridge` je čitao `/releases?per_page=1` i uzimao PRVI element, a redoslijed te liste nije pouzdan: u repou postoje stari draftovi (`v4.8.5`, `v4.6.4`) koji dolaze prvi, a svježe objavljen release zna kasniti u keširanom odgovoru. Uzrok na telefonu NIJE potvrđen (ne vidi se šta je njegov odgovor vratio), ali čitanje "prvi element = najnoviji" je pogrešna pretpostavka.
- Sad: `per_page=20`, draftovi se preskaču, bira se NAJVIŠA verzija preko `jeNovija`. JS provjera u `glavni.js` (`_checkLatestVersion`) i feed/stalni link rezerve nisu mijenjani.
- **Telefon na ≤ v5.0.13 ima stari kod** i ovo ne vidi: jednom ručno preuzeti APK preko stalnog linka (`https://github.com/pogonboskrupa/US-SUME/releases/latest/download/app-debug.apk`, Meni → Preuzmi APK fajl ili pregledniku), od v5.0.14 nadalje ažuriranje radi kroz aplikaciju.
- Test: `tests/js/apk-provjera-najviša-verzija.test.js` (struktura izvora; Java se iz sandboxa ne kompajlira — CI je jedini kompajler).

### Dodaj fajl → SHP: izbornik fajlova zasivljavao .shp/.prj (v5.0.15)
- Prijava: "dodaj shapefile ne radi". Čitanje (`_layerReadShp`, shapefile 0.6.6, proj4) je provjereno u Nodeu i prolazi (`meni-kamera-shp.test.js`), pa uzrok nije u konverziji. Sumnja (NA UREĐAJU NEPOTVRĐENO): `<input accept=".shp,.dbf,.prj,…">` — Android WebView `createIntent()` pretvara ekstenzije u MIME filtere, a `.shp`/`.prj` nemaju MIME tip, pa ih sistemski izbornik prikaže zasivljene. KML radi jer ima poznat MIME.
- Sad SHP input nema `accept`; vrstu provjerava JS (traži `.shp`, poruka "Izaberi .shp zajedno s pratećim fajlovima"). Ako i dalje ne radi, tačnu poruku greške čitati iz statusa u prozoru "Dodaj fajl na kartu". Test: `tests/js/shp-bez-accept.test.js`.

### Verzije — nastavak od v5.2.0 (dogovor 2026-12-03)
- Sljedeće izdanje je **v5.2.0** (v5.0.15 je bila greška šeme: trebalo je v5.1.0). Dalje važi isto pravilo: treća cifra raste 0→9, pa se druga poveća za 1 i treća vrati na 0 (v5.2.9 → v5.3.0). `versionCode` ostaje +1 (sljedeći 889).

### Primljeni podaci — pregled, slanje slike, iskačuća poruka (v5.2.0)
- **Nova poruka se pojavljuje na ekranu** (`_porukaPopup`, `#por-pop-box`, z 999950): kartica pri vrhu sa avatarom, tekstom (do 240 znakova), "Odgovori"/"Otvori" i **crvenim X** (`.por-pop-x`, aria-label "Zatvori poruku"). Ostaje dok se ne ukloni (najviše 3). X samo skriva karticu — poruka ostaje nepročitana u panelu, pa je slučajan dodir ne gubi; "Odgovori" je označava viđenom. Ne pojavljuje se dok je panel otvoren na kartici Poruke. Fajlovi i dalje idu kroz toast. Radi dok je aplikacija živa (poruke stižu realtime/sync-om; ugašenu aplikaciju ne budi).
- **Slanje uslikane slike**: prozor opisa (`_fotoOpisPitaj`) ima veliko dugme "📤 Sačuvaj i pošalji kolegi" — prvo upiše opis pa zove `_fotoPosalji(ts)` (isti put kao "Podijeli"), pa kolega dobija sliku sa opisom. U panelu Primljeni podaci → Fajlovi je dugme "📷 Uslikaj i pošalji kolegi" (`_primUslikajPosalji`: zatvori panel i pokreni `startLocPhoto`, traži GPS kao i inače).
- **Pregled**: kartica Fajlovi ima sažetak (ukupno / novo / veličina, `_primSazetakHtml`) i grupe po danima (Danas / Jučer / Ove sedmice / Ranije, `_primDanOznaka`). `primljeniOtvori(tab)` prima 'm' da otvori odmah Poruke.
- Testovi: `tests/js/primljeni-popup-foto.test.js`, `tests/browser/primljeni-popup.py` (noć/dan, 360 px, boja X, X ne briše poruku, dugme slanja). Na telefonu nije probano.

### Snimanje vlaka i krakova — spojevi, nastavak, pojednostavljenje (v5.4.2)
- **Povratak na matičnu kad je krak sa SREDINE** (rep iza spoja > 30 m ostaje): prva tačka se ranije dodavala na kraj repa, pa je nastajala prava linija od kraja matične do spoja preko šume. Sad trim bloka ide PRIJE testa hoda po snimljenom (`_prvaNaSpoju`): samo kad je kratak rep odsječen, prva tačka se veže na spoj; inače ide kroz `_vlRetraceTest` (hod uz matičnu se ne upisuje, upis kreće iza njenog kraja).
- **Nastavak postojeće vlake dalje od 30 m od njenog kraja** (`_VL_NASTAVAK_MAX_M`, prvi fiks sesije): tačka se označi kao prekid (`gap`, isti marker kao GPS prekid, natpis "Nastavak daleko od kraja vlake") uz jednu poruku po vlaci (`_vlNastavakJavljen`). Za grananje se koristi krak.
- **Pojednostavljenje u `stopRec`** (`_vlSimplifySesija`): ide za SVE vlake dodirnute u sesiji (ključevi `_vlSesijaPocetak` + aktivna), samo nad dijelom snimljenim u sesiji, a tačke na kojima počinju krakovi su zaštićene (`_zast`) i `junctionOnParent` se preslikava na novi indeks. Ranije se pojednostavljivala cijela aktivna vlaka pa su indeksi spojeva krakova pokazivali pogrešnu tačku.
- Donja traka: "L · T4.1"/"D · T4.2" (ime kraka koji nastaje, `#ab-krak-l-nm`/`-d-nm`) i "Nazad na T4" (`#ab-nazad-nm`, bez duplog "Vrati se na"). Početak nastavka odmah pokazuje stvarnu dužinu (`_updBl2`), a "Nastavi vlaku / krak" se nudi samo za vlake aktivnog projekta.
- Test: `tests/js/vlaka-povratak.test.js` (+5; tri padaju na starom kodu).

### Donja traka po prijedlogu + snimanje pojasa doznake (v5.4.3)
- **Donja traka** (`#action-bar`): bez projekta Tragovi / Izmjeri / Lokacija, s podnaslovima (`.ab-sub`: "N sačuvano", "dužina · površina", "GPS ±6 m" / "traži signal" / "isključena"). Lokacija je kartica u boji stanja GPS-a (`gps-ok` zelena, `gps-trazi` žuta). Uz aktivan projekat klasa `proj-mode`: široko narandžasto "Snimi vlaku" s podnaslovom "sljedeća: T… · odjel" (`_abPodnaslovi`), a Izmjeri je i dalje vidljiv. `#ab-loc-acc` ostaje u DOM-u (testovi), samo je skriven. Trake modova snimanja nisu mijenjane.
- **Pojas doznake — filter skoka GPS-a** (`_dozProcessGpsPoint`): pomak brži od 5 m/s na više od 20 m se odbacuje (pješački hod). Ako sljedeći fiks potvrdi novo mjesto (do 15 m od kandidata), prihvata se kao PREKID: bez dužine i bez linije. Stanje filtra je na funkciji (`_zadnjiTs`, `_skok`, `_odbaceno`, `_prekid`), ne u globalima — testovi je izvlače u sandbox. Brzina za boju linije računa se iz pomaka kad GPS ne javlja `speed` (ranije je sve bilo plavo).
- **Poslije pauze** prva tačka ne spaja liniju ni dužinu preko neobiđenog terena (`dozPauseGPS` → `_prekid`).
- **Računanje pojasa** (`_dozBuildUserTracks`): novi segment i kad su susjedne tačke dalje od 60 m (`GAP_M`), ne samo poslije 5 min. Pauza od 2 min i skok sa servera (stare tačke) inače su pravili lažnu traku pokrivenosti. Ovo važi i za tačke kolega i stare podatke.
- Kontrole snimanja (`#doz-gps-modal`): četvrti podatak "Moj pojas" (ha iz zadnjeg izračuna `_dozPokrMemo` + širina pojasa — ne računa se svake sekunde) i napomena kad je bilo odbačenih skokova ili traje pauza.
- Test: `tests/js/doznaka-pojas-filter.test.js`; `field-upgrade.test.js` fixture skraćen sa 1 km/s na 10 m (filter ispravno odbacuje 1 km u sekundi).
- **v5.4.4, na zahtjev**: podnaslovi ispod dugmadi su sakriveni (`.ab-sub{display:none!important}`). Elementi i JS (`_abPodnaslovi`, `#ab-loc-sub`) ostaju, pa se mogu vratiti samo CSS-om. Dugmad pišu samo Tragovi / Izmjeri / Lokacija; uz projekat Lokacija više ne piše "GPS". Traka je 59 px umjesto 64 (min-height 50, kartica Lokacija 46).

### Registracija u dva koraka (v5.4.5)
- Na zahtjev ("lako da se registruju, izbor projektant/terenski vidljiviji"): `#auth-reg-form` ima korak 1 (`#reg-korak1`: uloga kao dvije kartice sa kvačicom kad su izabrane + šumarija za projektanta + "Dalje") i korak 2 (`#reg-korak2`: ime, prezime, PIN, potvrda, "Registruj se", "Promijeni ulogu"). `_regKorak(k)` validira izbor uloge/šumarije prije prelaska, `authShowReg` uvijek kreće od koraka 1. Svi ID-jevi (`reg-ime`, `reg-sumarija`, `reg-sum-izbor`, `reg-pin`, `reg-err`…) i `doRegister`/`_regUloga`/`_regProfil` su isti. Test: `tests/js/login-registracija.test.js`.

### Snimanje vlake — 3 dodira, bez prozora usred hoda (v5.4.6)
- Opis, mjesta u kodu i kako vratiti svaki korak: `docs/VLAKE_SNIMANJE_POJEDNOSTAVLJENJE.md`. Ukratko: natpis u baneru traži potvrdu (ne zaustavlja); nastavak od tačke čuva odsječeno ("↩ Vrati"); lager je čip u baneru, ne dijalog; "Snimi vlaku" uz projekat odmah počinje T{n} (izbornik = dugi dodir/"⋯"); prazna vlaka (<2 tač.) se odbacuje; "Snimanje završeno" ima glavnu radnju "Snimi T{n}"; red u izborniku nastavlja direktno, L/D su dugmad u redu.
- Test: `tests/js/vlaka-snimanje-jednostavno.test.js`.

### Explorer 3D — utisak dubine + vertikalno uvećanje 1×–4× (v5.4.7)
- `_hillshadeTile(elev, metres, lite, ex)`: višesmjerno sjenčenje (NW 60 %, W i N po 20 %) + zakrivljenost (udoline/usjeci se tamne, grebeni svijetle — jeftina ambijentalna okluzija iz susjeda na 3 ćelije) + vertikalno uvećanje `ex`. Dugme `#ex-vert` (vidljivo samo uz uključen reljef ⛰) kruži 1× (stvarno) → 1,5 → 2 (zadano) → 3 → 4×; pamti se u `tvlake_ex_vert`, sloj se iscrta ponovo (`redraw`). Uvećanje mijenja SAMO sjenčenje — karta je ravna slika nagnuta kamerom, nema pravog izdizanja terena. Pravi 3D (mesh/WebGL, npr. MapLibre terrain ili three.js sa Terrarium displacementom) nije rađen: nova biblioteka i stalno GPU opterećenje na slabim telefonima. Test: `tests/js/explorer-reljef.test.js`.

### 3D teren — pravi 3D model terena (WebGL), preuzet iz Grmeč navigatora (v5.4.8)
- **Izvor**: `static/js/teren3d.js` je kopija iz repoa `pogonboskrupa/forest-una-sana` (grana `codex-forest`, samo čitano; ono se tamo ne mijenja odavde). Vlastiti WebGL bez biblioteke: mreža trouglova iz DEM-a, boja Visina/Nagib/Karta/Realno, tekstura iz podloge (offline SQLiteDB/MBTiles, keširane podloge s karte, Esri online samo kad ima mreže), šuma/AO/magla, sjene, voda (OSM, treba mrežu), prelet, snimanje slike/videa, kontrole prstima/mišem. Ovo je ono što Explorer (nagnuta ravna slika + sjenčenje, v5.4.7) NE može: stvarno izdizanje brda, udolina i usjeka.
- **Prilagođeno za US-SUME** (u `teren3d.js`): `_sqlLayers` nema `id`/`bounds` (koristi `name` i `meta.bounds`), uklonjen izbor "Vlastiti GeoTIFF DEM" (nema GeoTIFF biblioteke), vertikalno uvećanje 1×–4× (1× = stvarno, zadano 2×), `localStorage` ključevi `tvlake_teren3d`/`tvlake_t3_voda`, bez mreže Esri se stavlja iza keširanih podloga s karte. **Identifikator `reži` preimenovan u `rezi`**: skripta bez deklarisanog charseta pročitana kao Latin-1 daje "Missing initializer" — nikad ne koristiti dijakritike u imenima.
- **Adapteri** (`static/js/teren3d-adapter.js`, učitava se iza `teren3d.js`): `USFSlika.plocica/slojeviPodloge/imeSloja` (pločica iz bilo kojeg `L.GridLayer` sloja na karti, isti put kao ekran), `USFTacke` (iz `_tacke` i `_locFotos`, fotografija iz `fotofull:` IDB-a), `_izvozFajl` (AndroidShare → Web Share → preuzimanje). Visine dolaze iz POSTOJEĆEG `_getTerrariumTile`/`_terrariumDecodeTile` (isti keš kao N.V./Nagib/Konture), pa radi offline čim je teren preuzet. Nema novih mrežnih izvora osim Esri teksture i OSM voda (oba opcija, isključiva bez mreže).
- **Ulazi**: Izvještaj odjela → "🏔 3D prikaz terena odjela" (`#dr-3d`, `Teren3D.izvjestaj`, granica iz `DepartmentReport.snapshot().state.geometry`), Studio vlaka → "🏔 3D teren s vlakama" (`Teren3D.vlake`: sve vlake odjela kao linije u boji vlake, lageri kao oznake), Meni → "3D teren — pogled karte" (`Teren3D.pogledKarte`). `Teren3D.okoMene` postoji ali nije vezan ni na jedno dugme.
- CSS: `static/css/teren3d.css` (tamna tema zaslona preko cijelog ekrana; dugme u izvještaju ima i dnevnu varijantu). Registrovano u `sw.js` APP_SHELL, `assets-manifest.json` i `index.html`.
- Test: `tests/js/teren3d.test.js` (čista matematika + integracija), `tests/browser/teren3d.py` (stvarni WebGL u headless Chromiumu uz sintetički Terrarium brdo: pogled karte, vertikalno uvećanje 4×, vlake sa lagerom, zatvaranje; **pokrenuti pod `--use-angle=swiftshader`**). Na pravom slabom telefonu NIJE mjereno — treba terensku potvrdu brzine (mreža je ograničena na ~64 000 tjemena, lite profil nije posebno prilagođen).

### 3D teren — bez donjih traka, robusnije vode (v5.4.9)
- Dok je `#t3d` otvoren, `body.t3-otvoren` (`teren3d.js` otvori/zatvori + rani izlaz) krije `#action-bar`, `#rec-bar`, popupe lokacije/izmjeri, `#nv-badge`, `#dem-legend`, `#rec-banner` i tačku centra (`teren3d.css`, `!important` jer ih `_updFabVisibility`/`_recBarSync` postavljaju inline); `zatvori()` ih vraća pozivom tih funkcija.
- Vode (Overpass): tri servera redom (overpass-api.de, kumi.systems, private.coffee), rok 20 s po serveru; poruka razlikuje "nema interneta" (`navigator.onLine===false`) od "server ne odgovara (razlog)" i dodir na poruku ponavlja. Ranije je svaka greška pisala "treba internet". Iz sandboxa se Overpass ne može dosegnuti — nije provjereno uživo.

### 3D teren — izbor područja, offline podloga, bez voda (v5.5.0)
- Meni → 3D teren sad prvo otvara izbor `#t3-izbor` (`Teren3D.izbor`): **Nacrtaj poligon** (`Teren3D.nacrtaj`: dodir na karti u hvatanju `capture` na kontejneru, traka `#t3-crtaj-bar` Poništi/Završi/✕, min. 3 tačke), **Pregled sa karte**, **Oko mene 1 km × 1 km**.
- **Vode (Overpass) su uklonjene** na zahtjev (server nije dostupan, usporavao je). `voda()`/`overpassUpit` ostaju kao mrtve pomoćne funkcije u `teren3d.js`.
- **Offline karta se nije prikazivala kao tekstura**: `USFSlika.plocica` je zvala `layer.createTile` na pločici koju sloj ne vodi u svojoj mreži, a `_sqlTilePrio` takvu odbaci (`null`) čim je red pun — slika ostane bez `src`. Sad se `_sqlLayers` pločice čitaju direktno (`plocicaOffline`: nativni `NativeOfflineMaps.tileUrl` ili `_wTileScheduleCall`). Na stvarnom telefonu nije provjereno; test `tests/browser/teren3d.py` pokriva samo put preko radnika.

### Mjerenje — "Veži" na KML (v5.5.1)
- Checkbox **Veži** (`#msr-vezi-chk`, `tvlake_msr_vezi`) ispod "Crtaj" u panelu mjerenja: `_msrAddPoint` (dodir, crosshair i režim Crtaj) lijepi tačku na najbliže TJEME KML sloja koji je na karti u krugu 22 px, a ako tjemena nema, na najbliži SEGMENT linije/ruba (`_msrVeziNadji`). Preskaču se lijeni (neučitani) slojevi i oni van karte. Prsten (`.msr-vezi-prsten`, kvadrat za liniju) 0,7 s pokazuje gdje je tačka sjela; ista tačka dvaput zaredom se ne upisuje. Test: `tests/js/msr-vezi.test.js`.

### Mjerenje — "Veži" prati liniju KML-a (v5.5.2)
- Dovoljno je jednom se vezati na liniju/rub poligona: sljedeći klik na ISTI niz tačaka ubacuje sva tjemena KML-a između (`_msrVeziPut`), pa mjerenje prati liniju umjesto prave spojnice od dvije tačke. Otvorena linija ide samo direktnim smjerom; zatvoren prsten kraćim smjerom. `_msrVeziNadji` sada vraća `niz` i `pos` (indeks tjemena, razlomljen na segmentu). Sidro (`_msrVeziSidro`) važi samo dok je zadnja tačka mjerenja baš ta tačka; klik izvan KML-a ili na drugi niz prekida praćenje. U režimu Nagib (2 tačke) se ne ubacuju međutačke. Međutačke imaju `elev:null`. Test: `tests/js/msr-vezi.test.js`.

### Mjerenje — "Veži" pokazuje pregled prije klika (v5.5.3)
- Dok je Veži uključen, ikonica (`.msr-vezi-pregled`, ružičasti puls; krug = tjeme, romb = linija) stoji na mjestu gdje će tačka sjesti, još prije klika (`_msrVeziPrevOsvjezi`, na `move` karte za nišan u centru i `mousemove` za miš; rAF-throttle). Nišan u centru (`#map-center-dot.vezi-snap`) se uveća i oboji ružičasto kad je vezivanje u dosegu. Čisti se na `msrStop` i gašenjem Veži.

### Štampa 3D pogleda — A4/A3 (v5.5.4)
- 3D zaslon (`teren3d.js`) ima dugme **🖨 Štampaj / PDF** (`#t3-stp`) pored "Sačuvaj sliku". Otvara pregled lista (`Teren3DStampa.otvori`, `#t3-stp-ov`, z 1700) sa izborom **A4 ↔ / A4 ↕ / A3 ↔ / A3 ↕** (zadano prema omjeru slike), pa Štampaj/PDF ili Sačuvaj sliku.
- List je JEDAN canvas (6 px/mm, `t3SloziList` — čista funkcija nad 2D kontekstom, testabilna): naslov i datum, raspon visina i izohipse, trenutni pogled bez izobličenja (uklopljen, ne isječen), strelica sjevera zarotirana kao kompas, legenda (Nagib razredi ili traka Visine; za Kartu/Realno je nema) i napomena **"Perspektivni prikaz — nije u razmjeri"** (+ vertikalno uvećanje). Perspektiva nema jedinstveno mjerilo, pa se razmjera NE tvrdi (za razmjeru služi 2D Štampa).
- Štampa: `body.t3-stp-on` + `@page { size …; margin:0 }`; `@media print` krije sve osim `#t3-stp-ov`, slika je tačno veličine papira (visina −0,5 mm da ne pređe na drugu stranicu). APK ide kroz postojeći `AndroidPrint.print(ime, fmt)` (A4L/A4P/A3L/A3P — isti kodovi kao 2D štampa, **bez Java izmjene**), webapp kroz `window.print()`. PDF provjeren (Chromium `page.pdf`): 1 stranica, A3 ležeće 420×297 mm.
- Test: `tests/js/teren3d-stampa.test.js`. Na stvarnom telefonu štampa/PDF nije probana.

### Nagib terena — jedan zajednički račun, Gauss po šumu (v5.5.5)
- Prijava: nagib negdje nije dobar. Prvo MJERENO na DEM-u sa poznatom istinom (`tests/perf/nagib-referenca.cjs`, nije u CI; zastavice `--sweep`, `--kratko`): stari prosjek u kutiji 150 m (karta I izvještaj, dali su identičan rezultat — sloj karte je već izglađivao, razlika kernela je zanemariva) **podcjenjuje nagib 11–14 % na valovitom terenu** (RMSE 5,1, bias −3,6); sirova razlika daje 20–31 % lažno strmih ćelija pri šumu 6–8 m.
- Sad `DemQuality.smoothAuto` = Gauss (`gaussSmooth`, σ u metrima iz `sigmaFromNoise(noiseEstimate)`, 12–32 m) + Hornov 3×3 u `gradient` (isti potpis). Koriste ga sloj Nagib, sloj Ekspozicija i izvještaj odjela (`department-report-worker.js` učitava `dem-quality.js`; `MODEL`=6 pa se stari izvještaji preračunaju). Sjenčenje reljefa (`_hillshadeTile`) i dalje koristi `smoothFor`. Mjerenje (`_msrDemElev`) i nagib vlake (`_smoothedGrades`, GPS visine) NISU mijenjani (Faza 3).
- Sintetika (šum 0/2/4 m): RMSE 5,0 → 3,7, lažno strmo 0,2 %. Stvarne Terrarium pločice (Krupa, `tests/perf/nagib-stvarni-dem.cjs <dir f32>`): procijenjen šum 0,3–0,9, σ 13–18 m; udio ≥30 % je staro 0–7 %, sirovo 1–21 %, novo 1–17 %. **Nema istine za stvarni teren** — σ-mapiranje je kalibrirano na sintetičkom šumu; treba terenska provjera na poznatim padinama.
- Poznato: σ je po pločici (256 px) pa dvije susjedne pločice sa različitim šumom mogu imati blagu razliku na šavu.

### 3D teren — zajednički nagib, moja pozicija, tragovi, pogled sa tačke (v5.5.6)
- **Nagib** u 3D-u ide iz SIROVIH visina mreže kroz `DemQuality.slopeField` (`nagibiZajednicki`, isti Gauss+Horn kao karta i izvještaj); legenda piše σ ("izglađeno ~N m"). Bez `DemQuality` (Node testovi) pada na staru `nagibi`. Mreža nema kvadratne ćelije pa se uzima srednji razmak.
- **Moja pozicija** (`.t3-ja`, `USFGps.polozaj()` čita `lastP` + `_compassHeading`, ne pokreće GPS): plava tačka + konus smjera, osvježava se 1×/s (`_otvoren.jaTimer`, gasi se u `zatvori`). Dugme 📍 (`#t3-gpsb`) centrira kameru.
- **Tragovi** (`USFTragovi.linije(bb)`): vidljivi snimljeni (`_tragRegistry`, najviše 25, ≤400 tačaka) i živi trag (crveno) kao linije po terenu, grupa "🥾 Tragovi" sa prekidačem; `opc.bezTragova` gasi.
- **Pogled sa tačke** (👁 `#t3-fpb`, `st.fp`): oko 1,7 m iznad terena (puta `max(1, z)`), blizu ravan 0,4 m (zadana `skala*0.02` bi odsjekla tlo ispred nogu). Povlačenje okreće (vertikalno obrnuto), dodir premješta tačku, W/A/S/D 15 m, Esc/⟲ izlaz. Dok je uključen GPS-ulaz, tačka prati GPS (`fp.slijedi`) dok korisnik ne dodirne teren. Početni smjer = kompas.
- **Kamera se pamti po području** (`tvlake_t3_kamere`, zaokružen obuhvat, najviše 12); ne snima se u pogledu sa tačke.
- **Usput ispravljeno**: `.t3-mjb` (top 172) je pregažen kasnijim `.t3-profb` (118) iste specifičnosti, pa je dugme profila bilo ISPOD dugmeta mjerenja i nedostupno; sad `.t3-profb.t3-mjb`.
- Testovi: `tests/js/teren3d-pozicija-tragovi.test.js`, `tests/browser/teren3d.py` (marker, grupa tragova, pogled sa tačke, kamera). Na pravom telefonu nije probano (osjet okretanja, tačnost kompasa).

### 3D teren — detalj teksture oko kamere (v5.5.7)
- Faza 3 plana (korisnik najčešće koristi 3D za planiranje u kancelariji, dakle desktop + veliko područje). Osnovna tekstura je jedna slika ≤4096 px, pa na području od više km postane gruba kad se kamera približi. Kad je osnovna tekstura rjeđa od `DET_MPP`=1,6 m/px, `detalj()` oko cilja kamere (ili tačke u pogledu sa tačke) učita finiji snimak (viši zum, isti izvor kroz `teksturaIzSloja`) u DRUGU teksturu (`tex2`, jedinica 1) i shader ga stapa preko osnovne (`uTex2/uT2/uR2`, meko na rubu prozora, 5 %). Mapiranje je linearno u svjetskim metrima (greška < 2 px na prozoru ≤ 3 km).
- Prozor: strana `clamp(dist·1,4, 400…3000 m)`, odrezan na teren, preskače se ako obuhvata ≥ 90 % područja. Provjera svakih 1,2 s (+ debounce 700 ms); ponovno učitavanje tek kad cilj ode preko pola prozora ili se zum promijeni > 2,5×/0,35× (`detProz`, token `detTok` odbacuje zastarjele). Lite profil: ≤ 2048 px i ≤ 40 pločica. Prihvata se samo ako je viši zum od osnovnog i stigne ≥ 60 % pločica. Status u `#t3-pstat`: "· detalj z16".
- **Namjerno NIJE rađeno: adaptivna mreža visina.** DEM je ~30 m (Terrarium z14), a mreža na desktopu ima ćelije od 10 m i do 400 po strani — finija mreža bi samo interpolirala isti podatak. Preciznost visina se ne može popraviti renderom.
- Test: `tests/browser/teren3d.py` (područje od ~18 500 ha: osnova z14 → detalj z16). Pikseli detalja i osnove su viđeni na snimku zaslona (isti test sa različitom bojom po zumu). Na pravom GPU-u/telefonu memorija i brzina nisu mjereni.

### 3D teren — "pola ekrana ravno, ostatak uzvišen" (v5.5.8)
- Uzrok: pločica DEM-a koja ne stigne (slaba veza) je u `terPlocica` keširana kao `null` ZAUVIJEK, a `popuniRupe` je rupe punio NAJNIŽOM visinom — dio terena je postao ravna ploča. Sad se neuspjeh ne kešira i ponavlja do 3× (400/800 ms), rupe se popunjavaju iz susjeda (`popuniRupe(h, w)`, širenje od poznatih visina), a toast javlja koliko % visina nije učitano (`brojac.rupe`). Test: `tests/js/teren3d.test.js`. Na uređaju nepotvrđeno — ako ostane ravno uz poruku, uzrok je izvor (offline teren nije preuzet za to područje).

### Primljena fotografija — sličica, opis tek pri otvaranju, kartica pri prijemu (v5.5.9)
- Na zahtjev: opis fotografije (npr. "Visok panj, Šumski red") primalac vidi **tek kad otvori sliku** — u redu liste je samo sličica 96 px (`stavka.foto.thumb`, pravi je `_primFotoThumb` pri snimanju stavke), a opis ni na kartici pri prijemu. Pri otvaranju (`_primFotoOtvori`) KML se čita iz IndexedDB-a (`_primFotoIzKml`: slika, `Opis`, `Vrijeme`, `Odjel`, položaj), pa se slika prikazuje kroz postojeći `_fotoPrikaziSrc(src, meta, obrisi, opis)`; opis je zaseban istaknut red `#foto-fullscreen-opis` iznad slike (`_fotoFullOpis`, isto i za vlastite slike u `openFotoFullscreen`). Fotografija se prepoznaje po `x.foto`, ne više samo po nazivu "Foto " (preimenovanje je ne lomi; za fotografije je dugme ✎ Naziv zamijenjeno sa 🖼 Otvori). Stare stavke bez `foto` i dalje rade preko prefiksa naziva (bez sličice).
- **Brzi izbor "Visok panj"** (`_FOTO_OPIS_BRZI`, sada 6).
- **Kartica pri prijemu** (`_fotoPopup`, isti `#por-pop-box` kao poruke): sličica, pošiljalac, "Otvori", crveni X; ne pojavljuje se dok je panel Primljeni podaci otvoren. Fotografija se više ne javlja običnim toastom.
- **Modal opisa** (`_fotoOpisPitaj`): sličica slike gore, red "Kolega će uz sliku vidjeti: …", i **nacrt** (`tvlake_foto_opis_nacrt_v1`, samo za ISTU sliku) — zatvaranje bez čuvanja ne gubi napisano; Sačuvaj/Pošalji ga briše. Redoslijed "opis → izbor primaoca → slanje" je i ranije bio takav (`_fotoPosalji` → `podaciPosalji`).
- **Popup fotografije na karti**: opis je naslov iznad slike (`.foto-opis-naslov`).
- Testovi: `tests/js/primljena-foto-opis.test.js`, `foto-opis.py` (6 izbora). Na telefonu nije probano; stariji APK fotografiju prima kao obični KML (bez sličice).

### Primljeni podaci — razgovori po kolegi (v5.6.0, faza 1 plana redizajna)
- **Kartica Poruke je lista razgovora** (`_primRazgovori(sve, poslani, kolege)`, čista funkcija): primljene poruke se grupišu po `x.od`, poslane po `ids` iz zapisa poslanog. Otvoren razgovor (`_primRazg`, `_primRazgovorOtvori/Zatvori`) prikazuje poruke od najstarije, primljene lijevo, moje desno (`.prm-por.prm-por-raz.moja`), a polje za pisanje je fiksirano dolje (`.prm-pisi`, `_primRazgPosalji` → `podaciPosalji(..., {kome, meta})`). Kolege ✉ i "Odgovori" na kartici poruke (`primljeniOtvori('m', x.od)`) otvaraju razgovor.
- **`_poslaniDodaj(vrsta, naziv, kome, meta)`** sada čuva `ids`, `imena`, pun `tekst`, `lok` i `srv` (uuid iz `posalji_podatke`, za kasniji status isporuke). Stari zapisi bez `ids` vežu se po imenu kolege; šifra i "svima" nisu razgovor. Poruka bez pošiljaoca (`ime:…`) nema polje za odgovor.
- **Nepročitano**: poruka postaje viđena tek kad se otvori njen razgovor (prije crtanja, da broj na kartici odmah bude tačan); fajlovi kad se otvori kartica Fajlovi, ali oznaka NOVO ostaje do zatvaranja panela (`_primNovoSesija`, `_primJeNovo`).
- **Nacrt po kolegi**: `tvlake_poruka_nacrt_v1:<id>` — modal `porukaNova(id)` i razgovor dijele isti nacrt; bez primaoca važi stari ključ.
- **Filteri Fajlova**: od 2 stavke, čipovi "● Nepregledano" i "📷 Foto" (`_primVrstaOk`; fotografija više NE ulazi u "KML"). Sličica fotografije je `<button aria-label="Otvori fotografiju">`. `_primPorukaHtml` je uklonjena (nema pozivaoca).
- Testovi: `tests/js/poruke-razgovori.test.js`, `tests/browser/primljeni-poruke.py` (razgovor, moja desno, nacrt po kolegi, mete ≥ 38 px, noć/dan). Sljedeće faze: odlazni red i grupne radnje (v5.6.1), status isporuke uz migraciju (v5.6.2).

### Primljeni podaci — red za slanje i grupne radnje (v5.6.1, faza 2)
- **Odlazni red** (`_odlDodaj/_odlPokusaj/_odlOtkazi`, lista `tvlake_odlazno_v1:<uid>`, sadržaj u IndexedDB `odlazno:<oid>`, najviše 20 stavki / 10 MB): slanje IZABRANIM kolegama koje ne može krenuti ostaje na telefonu umjesto da se izgubi. Šifra i "svima" ne idu u red. `podaciPosalji` odlučuje o redu PRIJE `_mrezaSila` (`_odlBezVeze`: OS offline ili izmjereno "nema").
- **Sam se ponavlja SAMO `ceka`** (`_odlKlasa` = 'nije': greška vrata transporta "nema veze — radi se lokalno" ili OS offline). Istek roka i prekid usred zahtjeva su 'nepoznato' — server je možda primio poruku, pa samo ručno "Pošalji ponovo" (inače duplikat kod kolege). Greška servera (Postgres/PostgREST kod) je 'greska' sa razlogom. Stavka zatečena u 'salje' (aplikacija stala usred slanja) čita se kao 'nepoznato'. Pokušaji: `online` događaj, otvaranje panela, kraj `_primljeniSync`.
- Prikaz: traka "Red za slanje (n)" u Poslano (bedž na kartici), a u razgovoru moja poruka iz reda ima isprekidan okvir, status i "Pošalji sada/ponovo" + "Otkaži". `_primRazgovori` prima 4. argument `odlazno`. Uspješno poslana stavka iz reda ide u Poslano sa `ids`/`srv`.
- **Grupne radnje u Fajlovima**: "☑ Odaberi više" (`_primOdabir` Set) → redovi su kvačice, traka dolje: Sve/ništa, ✓ Pregledano, 🗑 Obriši (n), crveni ✕ "Zatvori odabir". `_primObrisiVise(ids)` jedna potvrda, skida i slojeve sa karte. "Obriši starije od 30 dana" kad ih ima. Filtriranje je izdvojeno u `_primFiltrirano` (dijele ga lista i "Sve").
- **Zauzeće**: ispod sažetka veličina spiska u localStorage (`_primListaKB`, upozorenje iznad 3 MB jer kvotu dijeli sa terenskim podacima) + slobodno na telefonu (`navigator.storage.estimate`). Panel pamti skrol pri ponovnom crtanju istog prikaza.
- Testovi: `tests/js/odlazno-red.test.js` (8), `primljeni-poruke.py` (red u Poslano i razgovoru, način odabira).

### Primljeni podaci — status isporuke, brzina, pristupačnost (v5.6.2, faza 3)
- **Status isporuke — migracija `20261215_poslano_status.sql` (RUČNO u SQL Editoru)**: `poslano_status(p_ids uuid[]) returns setof uuid`, `security definer`, vraća samo MOJE (`from_id = auth.uid()`) neistekle redove koji još čekaju u sandučiću (najviše 200 ID-jeva, nikad sadržaj). Red nestaje tek kad ga primalac spremi lokalno, pa "mlađe od 7 dana i ne čeka" = primljeno. Klijent: `_poslStatusOsvjezi` (kartica Poslano ili otvoren razgovor, najviše jednom u minuti), trajno upisuje `x.prim` (srv ID-jevi koji su primljeni); `_poslStatusTxt` daje "✓✓ primljeno" / "✓✓ primljeno 1/2". Oblačić u razgovoru: "✓ poslano" / "✓✓ primljeno" po primaocu. **Bez migracije (PGRST202) tiho ostaje "poslano"**. Red u `_MIGR_PROVJERE`; SQL test `tests/sql/poslano-status.sql` (u CI-ju).
- Fajlovi crtaju najviše `_primPrikazN` (60) redova uz "Prikaži još (n)"; promjena pretrage/filtera vraća na 60.
- Pristupačnost: kartice imaju `id="prm-tab-<k>"`, `aria-controls`, `tabindex`, ←/→/Home/End; tijelo je `role="tabpanel"`; fokus se vraća na izabranu karticu i poslije ponovnog crtanja (Kolege crta dvaput); skriven `#prm-live` (`aria-live`) javlja novo primljeno; zatvaranje panela je crveni ✕ `aria-label="Zatvori primljene podatke"`.
- Testovi: `tests/js/poslano-status.test.js` (8), `primljeni-poruke.py` (status u Poslano i oblačiću, tastatura).

### Popup traga na karti — redizajn i dugme Pošalji (v5.6.3)
- `_tragPopupHtml` je kartica `.trp` (popup `className:'trp-popup'`, stil kao popup tačke): traka u boji traga, naziv, datum ručno (`_tragPopupDatum`, bez `toLocaleString`), crveni ✕; pločice Dužina / Trajanje (`_tragPopupTrajanje` iz vremena prve i zadnje tačke, "1:35 h", bez vremena "—") / Slike ili Tačke.
- **Glavna radnja "📤 Pošalji"** (zeleno; admin "Pošalji korisniku") → `_tragPopupPosalji` → `_tragIzvozIzvrsi(id,'kolegi',true)` (sa slikama kad ih ima, kao zadani izbor u listu izvoza) uz "Vodi me". Sporedne: Preimenuj, Podijeli (postojeći `_tragKmlMeni`), Sakrij/Prikaži (`#tvis-<id>`), Obriši (`_tragPopupObrisi`, potvrda).
- **Stil linije je sklopiv `<details class="trp-stil">`** (`tvlake_trp_stil_otvoren`). Dvije zamke uhvaćene browser testom:
  - `map._popup.update()` u `ontoggle` je PETLJA: update ponovo upiše sadržaj, otvoren `<details>` opet okine toggle. Zato toggle zove samo `_updateLayout/_updatePosition/_adjustPan`.
  - Zamjena sadržaja popupa (`_tragPopupRefresh`) usred klika ZATVARA popup — izbor Puna/Crtkana/Tačkasta zato samo prebacuje `aria-pressed` u mjestu (`_tragPopupSeg`).
- Autopan drži razmak od obje kolone kontrola karte (`[58,84]`/`[58,96]`), popup 244–300 px.
- Testovi: `tests/js/trag-popup.test.js` (8), `tests/browser/trag-popup.py` (360 px, noć/dan, u `run-ci.sh`), `stil-kml-meni.test.js` traži i Pošalji.

### Slike preko cijelog ekrana — album (v5.6.4)
- Pregled slike (`#foto-fullscreen`) lista susjedne slike lijevo/desno: swipe jednim prstom pri zumu 1× (≥ 50 px, vodoravno, ≤ 600 ms), strelice ‹ › (mete 48×64), tipke ← →, brojač "2 / 12". Uvećana slika (`_fz.s > 1`) se i dalje samo pomjera. Album od jedne slike nema strelica ni brojača.
- Album je `_fotoAlbum = {stavke, i}`, stavka ima samo `otvori()` (svaki izvor prikazuje susjednu svojim putem): `openFotoFullscreen(ts, isShared, zadrzi)` gradi album od svih vlastitih/dijeljenih fotografija po `ts`; `_kmlAlbumOtvori(k, l)` od slika istog KML-a (`_fotoPrikaziSrc(..., album)` peti parametar). Poziv bez albuma ga briše. Brisanje prikazuje susjednu, zatvara tek kad nema ništa (`_fotoAlbumPoslijeBrisanja`).
- Testovi: `tests/js/foto-album.test.js`, `tests/browser/foto-album.py` (CDP dodir). **Zamka u testu**: sintetička slika 1×1 px daje element od 1 px pa swipe promaši `closest('#foto-fullscreen-img')` — koristiti canvas 300×400.

### Album primljenih fotografija (v5.6.5)
- Fotografija otvorena iz panela Primljeni podaci (red liste, kartica pri prijemu) lista susjedne primljene fotografije kao album (`_primFotoAlbum`, redoslijed liste Fajlovi; fotografija = `x.foto` ili naziv "Foto …"). `_primFotoOtvori(id, album)` čita sadržaj lijeno iz IDB-a; ako sadržaja nema, javlja toast i album ostaje na prikazanoj slici (`_fotoAlbumPrikazani`). Zum je isti kao u ostalim albumima (vraća se na 1× pri listanju). Test: `tests/js/primljeni-album.test.js`, `tests/browser/primljeni-album.py`.

### Odjel i gospodarska jedinica fotografije (v5.6.6)
- Prozor opisa fotografije (`_fotoOpisPitaj`, samo za vlastite slike) ima polja **Odjel** i **Gosp. jedinica** (prijedlozi iz `_fotoOdjeliPoznati`: odjeli drugih slika + projekata); čuva ih `_fotoOdjelPostavi` u `f.odjel`/`f.gj` (do sada su dolazili samo iz aktivnog projekta pri slikanju, najčešće prazni). Odjel/GJ idu i u KML fotografije (`_fotoToKml`) i vide se u meti pregleda.
- U pregledu slike dugme `#foto-fullscreen-odjel` pokazuje koliko slika ima isti odjel i sužava album na njih (`_fotoOdjelToggle`, `_fotoGradiAlbum`); ponovni dodir vraća sve. Poređenje odjela ne razlikuje velika/mala slova. Test: `tests/browser/foto-odjel.py`.

### Pošta — tab Fotografije (v5.6.7)
- Sekcija "Primljeni podaci i poruke" (Meni, naslov panela, aria-label, pomoć, naslov u panelu Server) se zove **Pošta**; ID-jevi (`primljeni-panel`, `mdrop-primljeni`), funkcije i localStorage ključevi nisu mijenjani. Kartice: Fajlovi · **Fotografije** (`f`) · Poruke · Poslano · Kolege (5 kolona na 360 px, font 10,5 px, naziv bez odsijecanja — browser test to mjeri).
- Fotografije su i dalje i u Fajlovima (izbor korisnika). Kartica Fotografije je mreža sličica 3×N (`_primGalerijaHtml`, `.prm-gal`), redoslijed = album (`_primFotoAlbum`); dodir → `_primFotoOtvori`, što osvježava panel pa tačka "nova" nestaje. Predikat `_primJeFoto(x)` je jedino mjesto za "je li fotografija". Panel se otvara na Fotografijama kad čekaju samo nepregledane fotografije. Kartica Fajlovi (`oznaciVidjeno`) i dalje označava sve nepregledane fajlove, pa i fotografije, viđenim. Test: `tests/js/primljene-fotografije.test.js`, `tests/browser/primljene-fotografije.py`.

### Pošta — kartice staju i uz širi font (v5.6.8)
- CI za v5.6.7 pao na `primljene-fotografije.py` (naziv "Fotografije" odsječen — CI font je širi od lokalnog). Kartice sad 10 px, `letter-spacing:-.2px`; provjereno i sa DejaVu Sans. Release v5.6.7 nije nastao, sadržaj je u v5.6.8.

### Pošta — Fotografije: podtabovi Primljene / Poslane (v5.6.9)
- Kartica Fotografije ima podtabove `.prm-podtabovi` (`_primFotoPod` 'p'/'s', pamti se u `tvlake_prm_foto_pod`, `_primFotoPodPostavi`). **Primljene** = postojeća mreža; **Poslane** = `_primPoslaneFotoHtml` nad zapisima iz `_poslaniUcitaj()` koje prepoznaje `_poslanaJeFoto` (ima `thumb`/`ts` ili naziv "Foto …").
- `_fotoPosalji` sad prosljeđuje `meta {ts, thumb, opis}`; `_poslaniDodaj` ih čuva (`thumb` samo `data:image/…` ≤ 6 KB zbog localStorage kvote) i to i za slanje "svima"/šifrom. Stari zapisi bez sličice se vide kao 📷 i otvaraju se samo ako je slika još u `_locFotos` (`_poslanaFotoOtvori`). Fotografije ostaju i u Fajlovima/Poslano. Status "✓✓ primljeno" iz `_poslStatusTxt`; osvježavanje statusa i kad je otvoren podtab Poslane.
- Testovi: `primljene-fotografije.test.js`, `tests/browser/primljene-fotografije.py`.

### Poslane fotografije — otvaranje bez `ts` i sa rezervom (v5.7.0)
- Dodir na poslanu fotografiju je javljao "nije na ovom telefonu": zapisi poslani prije v5.6.9 nemaju `ts`, a odlazni red (`_odlDodaj`) je gubio `ts/thumb/opis` (nosio samo `tekst/lok`). Sad red čuva sva tri polja; `_poslanaFotoNadji(z)` za stari zapis traži sliku u `_locFotos` po vremenu iz naziva ("Foto dd.mm.gg, hh:mm", ±1 min, i odjel ako ga naziv ima) i upisuje `ts`; ako slike nema, otvara se sačuvana sličica (`z.thumb`), toast "nije na ovom telefonu" samo bez ičega. Dugme nosi `z.t` (jedinstveno vrijeme slanja), ne `ts`. Test: `primljene-fotografije.test.js`, `primljene-fotografije.py`.

### Poslane fotografije — format datuma u nazivu zavisi od WebView-a (v5.7.1)
- v5.7.0 nije pomogla na telefonu: regex za naziv "Foto dd.mm.gg, hh:mm" je tražio tačke bez razmaka, a `toLocaleString('hr')` na Androidu daje i "14. 12. 26. 10:32" (ili en-US "12/14/26, 10:32 AM" kad WebView nema hr). `_poslanaFotoNadji` sad uzima brojeve uz bilo koji separator, AM/PM, i isprobava redoslijed dan/mjesec i mjesec/dan (prihvata onaj koji pogađa sliku u `_locFotos`). Sličica starih zapisa bez `thumb` se uzima iz pronađene slike u `_locFotos` pri crtanju.

### Meni kao mreža pločica (v5.7.2, faza 1 plana redizajna)
- `#menu-dropdown` više nije lista nego mreža od 3 kolone (2 ≤ 340 px): stavka je pločica (ikona u obojenoj pločici + natpis do 2 reda, ≥ 74–82 px). Redoslijed: red Server (Pošalji / Pošta / Ažuriraj, bedževi u gornjem desnom uglu, `.mdrop-bedz`), **Rad na terenu** (široka pločica `#menu-field-work` + Uslikaj, Vodi me, Mjerenja, Dijeljenje, Explorer 3D, 3D teren), **Karte i slojevi** (6, uklj. Referentnu kartu), **Projekti i izvoz** (Izvještaj odjela, Upravljanje, Print + po ulozi), **Izgled** (Dnevni mod je PREKIDAČ `.mdrop-sw` u zaglavlju sekcije, + Prikaz oznaka, Stil linija, Stil vlaka), **Račun i pomoć** (`<details id="menu-racun">`, zadano sklopljeno, broj vidljivih stavki `_menuRacunBroj`), pa crvena traka **Odjava** (`.mdrop-odjava`, ne pločica).
- Jedna boja po sekciji (`--sek`/`--sek-i` na `.mdrop-sek-*`); red Server nosi boje stanja. Svi ID-jevi i `onclick`-ovi su isti; stil je na kraju `navigation-design.css` sa `html body #menu-dropdown` (+ `:nth-child(n)` na sekciji) jer stara pravila liste (`:first-child`/`:last-child` u @media 700 px) imaju jaču specifičnost.
- **Zamke**: stari `.mdrop-hdr` u index.html ima `pointer-events:none` — prekidač Dnevnog moda i `summary` moraju `pointer-events:auto`. JS koji pokazuje stavku po ulozi sad postavlja `style.display=''` (bilo `'block'`, gazilo bi kolonski raspored pločice). Pločica koja treba duži naziv nosi kratak natpis i puni u `title` (Explorer 3D, 3D teren, Print, Baterija).
- Nove ikone u `navigation.svg`: `dm-mail`, `dm-share`, `dm-explorer`, `dm-terrain3d`, `dm-refmap`, `dm-school`, `dm-scale`, `dm-switch`, `dm-diag`, `dm-apk` (GJ koristi `dm-tree` umjesto emojija) — nijedna stavka više ne dijeli ikonu.
- Izmjereno (390 px, obični korisnik): sadržaj Menija 1703 → 1161 px. Test: `tests/browser/meni-mreza.py` (360/390/768 × noć/dan: bez horizontalnog skrola, bez rupa u mreži, bez odsječenih natpisa, admin stavke samo adminu, bedž u uglu, prekidač). Faza 2 (pretraga + pamćenje sklopljenih sekcija) je sljedeće izdanje.

### Meni — pretraga i sklapanje sekcija (v5.7.3, faza 2)
- **v5.7.2 nije objavljen**: CI je pao na dva testa koji nemaju veze s Menijem (`explorer-glide` čekao `.ex-world` 2 s, `offline-import-240` piše 1,5 GB) — prije tog pusha su prolazili, a novi `meni-mreza.py` je pomjerio paralelno grupisanje. `offline-import-240` je sada u `SAMI_LISTA` (teški test), `explorer-glide` čeka element do 8 s (čekanje, ne mjerenje vremena). Sadržaj v5.7.2 je u v5.7.3.
- **Pretraga** `#menu-trazi` (`_menuTrazi`, `_menuNorm` bez dijakritike): traži po natpisu, `title` i `data-kw` (ključne riječi na stavkama, npr. Mjerenja "izmjeri nagib površina", Print "stampa pdf"); sakriva neodgovarajuće pločice i prazne sekcije atributom `data-nema` (NE `style.display`, jer njega koristi JS uloga), otvara sklopljene sekcije sa pogotkom, a "Nema stavke za tu riječ." kad nema ništa. `closeMenuDropdown` briše pretragu.
- **Sklapanje**: zaglavlje sekcije je `role=button` (`_menuSek`, Enter/razmak), klasa `.sklop`, stanje u `tvlake_menu_sek_<teren|karte|proj|izg|rac>` ('1' sklopljeno); zadano sklopljen samo "Račun i pomoć" (`<details>`, `_menuSekRacun` pamti samo ručno otvaranje — ne ono koje uradi pretraga). `_menuSekPrimijeni` se zove pri otvaranju Menija. Dodir na prekidač Dnevnog moda ne sklapa sekciju Izgled.
- Zamka: `.mdrop-hitno` margina je morala dobiti `:nth-child(n)` (isto pravilo specifičnosti kao sekcije) — u v5.7.2 je red Server dodirivao rubove. Harnessi koji izvlače `_menuIdentityRender`/`toggleMenuDropdown` dobijaju `_menuSek*`/`_menuTrazi`/`_menuNorm`.
- Visina sadržaja na 390 px: 1251 px (pretraga + strelice zaglavlja), stari Meni 1703 px. Test: `tests/browser/meni-mreza.py` (pretraga "mjer"/"stampa"/nepostojeće, brisanje pri zatvaranju, sklapanje se pamti, pretraga otvara sklopljenu sekciju, Enter na zaglavlju).

### Snimanje vlake — zadržavanje, pauza za izviđanje, izlet (v5.7.4, faza 1 plana)
- **Zadržavanje u malom prostoru** (`_vlDwellKorak`, `_vlDw`, uživo u `_vlakaProcessGpsPoint` poslije spike zaštite): fiksovi u krugu R = clamp(1,5·ac, 6, 12) m od težišta (1/ac²) su klaster; ZADRŽAVANJE je ≥ 20 s, ≥ 5 fiksova i težišta prve/zadnje trećine bliže od max(3, 0,25·R). Tada se tačke upisane tokom klastera skidaju (nikad ispod `_vlRetraceZastita`, nikad preko `gap`), novi se ne upisuju, a pri izlasku ide jedna tačka — težište (`_vlDwZavrsi`; zove se i pri pauzi, kraku, povratku na matičnu, `stopRec`). Ne računa se dok traje `_vlRetrace` ni na prvoj tački poslije povratka na matičnu. Prag 0,4·R je spor hod kroz šiblje (0,5 m/s) proglašavao stajanjem — izmjereno simulacijom.
- **Pri Završi** `_vlSimplifySesija` prvo zove `_zbijPetlje(dio, šumski 6 / 5 m, 3)` pa DP. `_zbijPetljeProlaz` ne sažima `_zast` tačke (spojevi krakova); trag ih nema, pa za "Ugladi" ništa nije promijenjeno.
- **Pauza za izviđanje**: u pauzi narandžasta tačka mjesta pauze + isprekidana linija do tebe (`_recPauzaCrtaj` iz `_updRecPreview`), a `#rec-pause-txt` piše udaljenost i stranu svijeta. Nastavak dalje od max(15 m, 2·ac) (`_recNastavakDaleko`, fiks mlađi od 30 s) pita (`_recNastavakPitaj`): vrati se (ostaje pauza) / nastavi odavde (prva tačka nosi `gap`, `_recNastavakGap`) / novi krak odavde (strana iz `_vlStranaOdLinije`). `toggleRecPause(true)` preskače provjeru.
- **Izlet bez pauze** (`_vlIzleti`, pri `stopRec` za sve dodirnute vlake): dionica 15–250 m koja se vraća unutar 8 m od tačke silaska, najdalja tačka ≥ max(10 m, 25 % puta), bez `gap`/spoja kraka unutra. "Snimanje završeno" (`#sdl-izleti`) ga pokazuje narandžasto i nudi Prikaži / Ukloni / ↩ Vrati — ništa se ne briše samo.
- Test: `tests/js/vlaka-preciznost.test.js` (simulacija sa korelisanim šumom pod krošnjama). Pragovi nisu potvrđeni na terenu.

### Nagib vlake iz terena (DEM) i GPS-a, kvalitet po tački (v5.7.5, faza 2 plana)
- **Uzrok**: nagib se računao iz GPS visine (EMA) na segmentima od 3–5 m; vertikalni šum od par metara davao je lažnih 30–60 % ("max nagib" precijenjen). Izmjereno testom: kosina 15 % uz GPS šum ±2 m → staro max ≥ 40 %, novo 15 ± 3 %.
- `_vlProfilZa(pts)` (keš na nizu, neenumerabilno `pts._prof`, potpis = broj tačaka + krajevi + `_vlDemVerzija`): `_vlPreuzorkuj` na 10 m → `_vlVisinskiProfil(uz, dem)`. DEM (`_msrDemElevTacka`, z14, isti keš kao mjerenje) izglađen Gaussom σ 15 m duž linije, nagib u prozoru 20 m (izvor `dem`). GPS odstupanje od DEM-a (bez medijana = pomak elipsoida) izglađeno σ 25 m dodaje se SAMO uz rasipanje ≤ 1,5 m i iznos ≤ 8 m (izvor `dem+gps`). Bez DEM-a: GPS σ 10 m, prozor 30 m (izvor `gps`). `_vlNagibiSegmenti` vraća stari oblik (nagib po segmentu, -1 ispod 1 m) pa `_smoothedGrades`, `_vlNagibStat`, boja na karti i admin analiza ostaju isti izvor.
- DEM se dohvata asinhrono (`_vlDemZatrazi`, red po zaokruženoj koordinati u `_vlDemTacke`, ≤ 60 000), pa `_vlNagibOsvjeziUskoro` osvježi listu i obojene vlake. Bez pločice ide null (ne traži se ponovo dok ne dođe `online`). Nacrtana vlaka bez GPS visine sada dobija nagib iz DEM-a. Bedž nagiba u `title` imenuje izvor.
- **Tačka vlake pamti `ac` (m) i `t` (s)** pri GPS upisu i u težištu zadržavanja; ide na server kroz `pts` jsonb (bez migracije) i u crash snimak (`[la,lo,al,ac,t]`). `_vlKvalitet(pts)`: medijan tačnosti, udio dužine sa ac > 12 m, prekidi; null kad pola tačaka nema `ac`. "Snimanje završeno" pokazuje "GPS ±N m" / "⚠ slab GPS".
- Test: `tests/js/vlaka-nagib-dem.test.js`. Na terenu nepotvrđeno — DEM (~30 m) ne vidi strminu kraću od ~30 m; prag konzistentnosti GPS-a treba provjeriti snimkom.

### Lista vlaka — filteri i bedž kvaliteta GPS-a (v5.7.6, faza 3 plana)
- Sort, pretraga, filter nagiba i zaglavlje sa sažetkom su već postojali (v1.7.x, v3.118.0) — ništa od toga nije mijenjano. Dodano: red čipova `#vl-filteri` (**Sve / ⚠ Slab GPS (n) / Bez lagera (n)**, `_vlFilter`, `tvlake_vl_filter`; čip se pokaže samo kad ima šta filtrirati, a izbor se vraća na "Sve" kad mu broj padne na 0) i bedž `.vkv` u `vcard-elev` ("✓ GPS ±N m" / "⚠ slab GPS", `_vlKvalHtml`, izvor `_vlKvalitet` iz v5.7.5).
- Filter je RAVNA lista sa STVARNIM indeksom (`vlIndex.get(v)`), kao filter nagiba — krak sa problemom se vidi i kad matična nema; poštuje izabrani sort. Slab GPS = `!_vlKvalitet(pts).dobar`; vlaka bez `ac` (stara/nacrtana) NIJE slaba (nije mjereno ≠ loše). "Bez lagera" = vlaka ili krak "na putu" sa ≥ 2 tačke i praznim `lager` (ista definicija kao Studio, `_vsdLagerKandidati`).
- `_vlKvalZa` memoizira po objektu vlake i broju tačaka u `WeakMap` (rndList ide svake 2 s tokom snimanja; ništa se ne serijalizuje). Filter nagiba (`_vlSamoStrme`, `tab-data.js`) je nepromijenjen i kombinuje se sa novim (AND).
- "⚠ izlet?" iz plana NIJE rađeno: izleti se računaju samo pri Završi i ne pamte se na vlaci.
- Testovi: `tests/js/vlake-nagib.test.js` (+5; harness rndList dobio nove funkcije), `tests/browser/vlake-lista.py` (360 noć / 390 dan, čipovi, indeksi, mete ≥ 44 px, bez horizontalnog skrola).

### Explorer 3D — kompas uz nagib i smjer hoda (v5.7.7)
- Prijava: kamera se "puno pomjera lijevo-desno", sumnja da telefon mora biti položen. Tačno: `_onDeviceOrientation` je smjer računao kao `360 − alpha`, a to važi samo kad telefon leži. `alpha` je Eulerov ugao oko Z ose UREĐAJA, pa pri nagibu (hod sa telefonom u ruci, beta 30–80°) poskakuje (gimbal). Izmjereno simulacijom drhtaja ruke (±6/10/6° oko osa uređaja): staro odstupanje do 35° (prosjek 7–13°), novo ≤ 2°.
- `_kompasSmjer(alpha, beta, gamma)`: kad je nagnut uzima horizontalnu projekciju ose −Z (smjer kamere/lica korisnika), kad leži vrh telefona kao prije; prijelaz po veličini projekcije (0,42→0,82), kružno miješanje. `_onDeviceOrientation` zaglađuje jače (0,12 umjesto 0,25) u nagibu 55–125° (`_kompasNestabilanNagib`); `getCompass` nosi `nagnut`. iOS `webkitCompassHeading` netaknut.
- Explorer `heading()`: pri hodanju vodi **smjer kretanja** (GPS kurs), ne kompas — ulaz ≥ 1,0 m/s, izlaz < 0,5 m/s ili kurs stariji od 4 s (`hoda`, `course.speed`); stajanje i sporo kretanje ostaju na kompasu, `#ex-heading` piše "Kompas · nagnut" kad je nagib nestabilan. Pod krošnjama je i GPS kurs šumovit — na terenu treba potvrditi.
- Test: `tests/js/kompas-nagib.test.js` (7).

### Upravljanje projektima — izbor šumarije i pogledi liste (v5.7.8)
- **Admin**: red čipova šumarija `#pm-sum-chips` ("Sve N" + svaka šumarija sa brojem, `_pmSum`, `tvlake_pm_sum`; nepostojeća izabrana se vraća na Sve). Vodeći i obični korisnici nemaju čipove (već vide samo svoje). `_pmMatchProject` filtrira po `sumarija`.
- **Pogledi** `#pm-view` (`_pmView`, `tvlake_pm_view`): Po GJ (zadano), Kreirano (zaglavlja po mjesecu), Rad (Danas / Ove sedmice / Ovog mjeseca / Ranije / Bez rada + red "Zadnji rad" na kartici), Projektant (ime, broj projekata, zbir km; admin bez izabrane šumarije: šumarija → projektant). Sve kroz čistu `_pmGrupisi(items, view, {now, skupSum})`, a HTML `_pmGrupeHtml`; lokalna i admin lista dijele isti put i istu `_pmCardHtml`.
- Bez migracije: RPC-ovi već vraćaju `zadnja_izmjena`, `vlasnik`. Admin RPC nema `korisnik_id`, pa se projektant grupiše po imenu. "Zadnji rad" je `MAX(vlake.updated_at)` (lokalno `updatedAt`) — promjena samo podataka projekta se ne računa.
- Testovi: `tests/js/pm-grupisanje.test.js`, `tests/browser/pm-pogledi.py`; harness `upravljanje-projektima.test.js` dobio nove funkcije po imenu.

### Podsjetnik na optimizaciju baterije pri snimanju traga i vlake (v5.7.9)
- `_checkBatteryOptHint(label)` (iz `_bgRecStart`) sad pokazuje dijalog sa uputama (opšti korak + Xiaomi autostart/štednja + Samsung "Neograničeno"/spavanje aplikacija) i radnjama: Otvori postavke baterije (`requestBatteryOptExemption`), Autostart i ostale postavke (`showDeviceSettings`), Ne podsjećaj više (`tvlake_batt_hint_ne`). Važi za **trag i vlaku**, ne za pojas doznake; samo kad izuzeće NIJE uključeno; jednom po pokretanju aplikacije (`_battHintSesija`), ne pri svakoj vlaci.
- Raniji ključ `tvlake_batt_hint_shown` ("pitaj samo jednom, ikad") se ignoriše: ko je jednom odbio ostajao je bez upozorenja a snimak se i dalje prekidao. `#dlg-msg` ima `white-space:pre-line` za višeredne poruke. Test: `tests/js/baterija-podsjetnik.test.js`.

### Upute za korištenje po profilima, sa shemama (v5.8.0)
- **`kml-50000.py` je izbačen iz `run-ci.sh` (v5.8.1, na zahtjev)**: pada i na čistoj osnovi u ovom okruženju (mjeri vrijeme, ne ispravnost). Fajl ostaje u repou i može se pokrenuti ručno, ali se NE vraća u CI i ne računa kao pad.
- Tabovi u `#help-modal`: **O aplikaciji** (svi) · **Projektant** (`data-uloge="projektant vodeci admin"`) · **Terenski profil** (`data-uloge="teren"`) · **Simboli**. Stari tabovi Prvi koraci/Vlake/Doznaka/Slanje fajlova su spojeni: Vlake i Doznaka su teme unutar Projektanta (razdvojene `.help-grp` zaglavljima), slanje fajlova je po jedna tema u svakom profilu (`data-otvori` = otvara se samo od sebe).
- `showHelp` skriva sve sa `data-uloge` koje ne važi za ulogu (`_helpUloga`); kartice profila u O aplikaciji imaju prečice `helpIdi('projektant'|'teren')`. Nova tema za profil ide u njegov pane, ne u `gen`.
- **Sheme su inline SVG** (`<figure class="help-figure">`, boje iz palete, tekst `currentColor`): tok telefon→server→kolege, trake tabova po profilu, Meni, tok projektanta, popup Moja lokacija, trag sa pauzom i slikom, slanje šifrom. SVG su sheme, ne snimci ekrana, i to piše u opisu; svaka ima `aria-label` i `figcaption`. Tvrdnje u uputama su provjerene prema kodu (npr. Šumski mod = stroži filter GPS fiksova, ne "prikaz za šumu").
- Test: `tests/js/upute-struktura.test.js`, `upute-uloge.test.js`, browser `project-vlake-220.py` (projektant i terenski kroz stvarni `showHelp`).


### Upravljanje projektima — prikaz na karti bez aktiviranja, podtab "Aktivni odjeli" (v5.8.2)
- Admin i vodeći ne moraju "Aktiviraj projekat": **Prikaži na karti** (`_pmShowOnMap`) sada povuče vlake odjela (server `vlake` po `projekt_id`, rezerva lokalno) i nacrta ih kao neinteraktivne linije u zasebnoj grupi (`_pmKartaGrp`, `_pmKartaSet`: id → {grp, pts}) — ne dira `vlake[]`, aktivni projekat ni članstvo. Svaki poziv prvo briše ranije prikazano (jedan projekat odjednom).
- Podtab **Aktivni odjeli** (`#pm-tabs`, `_pmTab`): isti filteri, šumarija-čipovi i pogledi (GJ / Kreirano / Rad / Projektant, `_pmGrupisi`) kao Projekti, ali redovi su kvačice (`_pmOdjelRed`, `_pmKartaToggle`) — čekirani odjeli su na karti (više njih može), brojač u naslovu taba. Bez povezivanja sa aktivnim projektom.
- Nepotvrđeno na telefonu; tumačenje "jedan projekat" (dugme Prikaži) naspram "čekirani odjeli" (podtab) je moje — ispraviti ako je mišljeno drugačije. Test: `tests/js/upravljanje-projektima.test.js`.

### Štekanje tokom snimanja — linije koje se mijenjaju na svaki fiks u zasebnom canvasu (v5.8.3)
- Uzrok (izmjereno, ne na telefonu): `_updRecPreview` je na SVAKI GPS fiks zvao `setLatLngs` na pregledu segmenta u `_vlakeRenderer`, istom canvasu kao sve vlake projekta; Leaflet canvas pri promjeni jedne linije ponovo crta SVE linije renderera. Headless Chromium, CPU 4×, 100×100 isprekidanih tačaka: 935 ms po fiksu u zajedničkom canvasu, 17 ms u zasebnom (pune linije 24 ms — isprekidane su ~40× skuplje, a zadani stil vlake je isprekidan).
- Sad `_zivaRenderer(pane)` daje zaseban canvas (`pointer-events:none`, da ne krade klikove — zamka v3.101.0) za pregled segmenta vlake (`vlakeLines`) i živi segment traga (`tragMsrLines`). Pane i z-order su isti. NIJE dirano: `_tragLine` (addLatLng samo na prihvaćenu tačku) i `posCr` krug lokacije (dijeli podrazumijevani canvas sa KML-om — kandidat ako i dalje štekne uz velike KML slojeve). Novi sloj koji se mijenja na svaki fiks ide kroz `_zivaRenderer`.
- Na telefonu nepotvrđeno. Test: `tests/js/ziva-linija-renderer.test.js` (struktura izvora).

### Mrtva zona praćenja pozicije — manje `moveend` pri snimanju (v5.8.4)
- `onP` je na svaki GPS fiks (~1/s) zvao `map.panTo`, a svaki `moveend` ponovo crta SVE canvas slojeve (vlake, tragovi, KML) i piše `tvlake_last_pos` u localStorage. Izmjereno (headless, CPU 4×, isprekidane linije): ~0,7 s po `moveend` za 3k tačaka, ~2,4 s za 10k.
- `_pratiPan(la, lo)` pomjera kartu samo kad tačka izađe iz središnjeg dijela (`_PRATI_MRTVA_ZONA` = 22 % kraće stranice ekrana). Ručno vraćanje poslije povlačenja (`_pratiDragEnd`) je nepromijenjeno. Na telefonu nepotvrđeno.
- Otvoreno: `addLatLng` aktivne vlake je i dalje u zajedničkom `_vlakeRenderer` (potpuni prcrtaj po tački).

### Vlaka koja se snima ide u zaseban canvas (v5.8.5)
- `addPt` je na svaku prihvaćenu tačku zvao `v.poly.addLatLng` u zajedničkom `_vlakeRenderer`-u, pa se svaki put ponovo crtale SVE vlake projekta (isprekidane linije su ~40× skuplje od punih). Sad `_polyUZivo(v)` pri prvoj tački snimanja premješta poly u `_zivaRenderer('vlakeLines')` (isti canvas kao pregled segmenta), a `_polyVratiSve()` u `stopRec` ih vraća u zajednički renderer. Klik na vlaku ide kroz proximity fallback u oba slučaja (`_zivaRenderer` ima `pointer-events:none`).
- Harnessi koji izvlače `addPt` po imenu moraju dobiti `_polyUZivo`, `_polyPremjesti`, `_polyVratiSve`. Na telefonu nepotvrđeno.

### Štekanje uz puno vlaka + Upravljanje projektima: brojevi vlaka na karti (v5.8.6)
- **Puni lokalni upis svih vlaka** (`_saveLocalVlake`: JSON + sinhroni localStorage, raste sa CIJELIM skupom, ne sa vlakom koja se snima) se u `_sbFlushVlakaImpl` tokom snimanja radi najviše na 30 s (`_sbFlushVlakaImpl._lu`), osim kad se broj vlaka promijenio (`_n`); aktivnu vlaku štiti crash snimak (30 s), a `stopRec` upisuje odmah. Izmjereno samo stringify na desktopu: 50×800 tač. = 3,3 MB / 22 ms, 100×1000 = 8,3 MB / 46 ms (plus sinhroni upis; kvota ~5 MB).
- **`_vlDuzinaBrzo(v)`**: inkrementalna dužina vlake za `updBan` (bio `calcL` dvaput po tački = O(n) po tački); pri skraćenju/zamjeni niza računa ispočetka.
- **Prikaži na karti / Aktivni odjeli** sada crtaju i brojeve vlaka/krakova (`_lblIdealno` + `_lblIcon`, klasa `.vlaka-lbl`, pa ih declutter i razmjera tretiraju kao pri snimanju). Kartice projekata imaju pločice metrika i sticky zaglavlja grupa (CSS na kraju `field-design.css`).
- Testovi: `tests/js/vlaka-stekanje-586.test.js`; harnessi koji izvlače `_sbFlushVlakaImpl` ne smiju koristiti globale koji ne postoje u sandboxu (`recOn` se čita preko `typeof`).

### Moja lokacija — stanje GPS-a se vidi odmah (v5.8.8)
- Prekidač i zaglavlje modala `#ab-loc-popup` prate stanje bojom, tekstom i položajem: isključeno = crveno polje, natpis "Lokacija ISKLJUČENA", prekidač sa ISKLJ (veliko dugme "Uključi lokaciju" NAMJERNO nije vraćeno: visina modala ne smije rasti, na zahtjev); uključeno = zeleno polje, "UKLJUČENA", prekidač sa UKLJ. Natpisi prekidača su CSS `:before` (ID-jevi i `toggleGPS` isti). Slika/Tačka su prigušene dok je isključeno. Samo CSS na kraju `field-design.css` + dva teksta u `_locStatusRender`/`stopGPS`; dnevna tema ima svoja pravila. Na telefonu nije gledano.

### Donja traka kao pilula kad je samo Lokacija; gornja traka se sakriva na Karti (v5.8.9)
- **Plan 1**: kad u `#action-bar` (bez snimanja) nije vidljivo ništa osim Lokacije (pregledni nalog — admin/terenski `isReadOnly()`), `_updFabVisibility` stavlja klasu `solo-loc`: traka je providna i `pointer-events:none`, a `#ab-loc` je plutajuća pilula dolje u sredini (52 px) sa natpisom stanja iz `#ab-loc-sub` (crveno isključena / žuto traži signal / zeleno GPS ±N m). Snimanje, trag i projekat brišu klasu (puna traka kao prije). Popup lokacije je isti.
- **Plan 2**: jezičak `#tb-tgl` (prvo dijete `#main`, samo na Karti — `body.tb-karta`) sakriva `#tab-bar` (`body.tb-skrivena`, `!important` jer drugi kod piše inline `display`). Izbor u `tvlake_tabbar_skrivena`; `_tbSync()` se zove iz `switchTab` i koraka `tabbar` u `_startupRestore`, i poslije promjene zove `map.invalidateSize()`. Ostali tabovi uvijek imaju traku. Koordinatna traka i kontrole karte se spuštaju ispod jezička (+22/+28 px). Uz sakrivenu traku ne vidi se crvena tačka offline stanja (živi u `#tab-bar`).
- Test: `tests/browser/donja-gornja-traka.py` (stvarni index, keširan admin profil; noć/dan). Na telefonu nije gledano.

### Gornja traka se sakriva dugim držanjem; pilula Lokacija nestaje uz otvoren prozor (v5.9.0)
- Jezičak `#tb-tgl` iz v5.8.9 je UKLONJEN (zauzimao je red i gurao traku koordinata dolje). Na Karti: **dugo držanje (600 ms) gornje trake** je sakriva, **dugo držanje trake koordinata** (`#nv-badge`, ostaje na `top:4px`) je vraća (`_tbDugoDrzanje`, `_tbInit`). Klik odmah poslije dugog držanja se guta (`_tbLpGutaDo`, capture listener), a Meni koji se otvorio na `touchstart` se zatvara. Prvi put toast kaže kako se traka vraća (`tvlake_tabbar_hint`). Na Karti je `#nv-badge` `pointer-events:auto` (inače je lijevi dio trake propuštao dodir na kartu).
- Uz sakrivenu traku crvena/žuta tačka stanja veze je u traci koordinata (`#nv-net`, `data-net` piše `_netBadgeSync`).
- **Greška iz v5.8.9**: korak `tabbar` u `_startupRestore` je stajao unutar uslova "ima mreže", pa se bez signala nije izvršavao. Sada je van njega.
- `body.loc-pop-otvoren` (MutationObserver nad `style` elementa `#ab-loc-popup`) krije pilulu Lokacija dok je prozor otvoren.
- Test: `tests/browser/donja-gornja-traka.py`. **Harnessi traže doslovno `<div id="nv-badge">`** — ne dodavati atribute tom tagu (title se postavlja iz JS-a).

### Prozor "Moja lokacija" se spušta na mjesto pilule (v5.9.1)
- Kad je u donjoj traci samo pilula Lokacija (`solo-loc`), pilula je skrivena dok je prozor otvoren, pa se prozor spušta (`bottom: safe-area + 12px`, pravilo uz `body.loc-pop-otvoren`) i njegova donja ivica stane tačno na mjesto pilule. Uz punu traku (projekat, snimanje) prozor je i dalje iznad trake. Test: `tests/browser/donja-gornja-traka.py`.

### Panel Tragovi — samo pregled (v5.9.2)
- Na zahtjev: skriven red projekta (`.data-context`, koji `tab-data.js` ubacuje u svaki panel) i naslov "Tragovi i mjerenja" sa sažetkom (`.tv-head`) u `#tragovi-panel` — CSS na kraju `field-design.css`. Elementi (`#tv-sum`) ostaju u DOM-u jer ih puni `_tragoviRender` (test `tragovi-panel`). Brojevi su i dalje na tabovima Tragovi/Mjerenja.

### Admin: "Pregled kao" Projektant / Terenski profil (v5.9.3)
- Meni → "Pregled kao: …" (samo pravi admin, `pregledKaoOtvori`) bira Administrator / Projektant / Terenski profil. `_pregledKao` (`tvlake_pregled_kao`) mijenja SAMO `isAdmin/isSpd/isSpdField/isReadOnly` i `_primijeniUlogeUI` (tabovi, meni, dugmad) — nalog, token i server ostaju adminski (RLS se ne mijenja), a kod koji čita `sbProfile.is_admin` direktno i dalje vidi admina. Narandžasta traka `#pregled-kao-bar` + "Vrati se" stalno kaže da je prikaz simuliran. Služi da admin vidi šta svaka uloga ima; upis u simulaciji ide kao admin. Test: `tests/js/pregled-kao.test.js`. Na telefonu nepotvrđeno.

### Server: ime projekta u historiji slanja; brisanje odjela traži migraciju (v5.9.4)
- Slanje obrisane vlake je pisalo "Projekat · <uuid>" jer projekta više nema u `_projekti`. `server-panel.js` sada pamti imena (`tvlake_server_proj_imena_v1`, popunjava ih `label()` i `sync()` do 200) i `prj()` ih zamjenjuje i u starim zapisima — samo ako je ime ikad viđeno na tom telefonu; stari zapis projekta koji nikad nije viđen ostaje sa ID-jem.
- "Brisanje odjela" u Doznaci pada sa PGRST202 dok se **ručno ne pokrene `20261009_doz_atomic_delete.sql`** u Supabase SQL Editoru (+ `NOTIFY pgrst, 'reload schema';`). Kod je ispravan; poruka sada kaže koju migraciju, a Debug → Provjera migracija ima red za nju.

### Donja traka terenskog profila (v5.9.5)
- `_updFabVisibility` za `isSpdField()`: Tragovi · Izmjeri · Lokacija (dugme Centar je skriveno — centriranje je u modalu Lokacija), klasa `teren-traka` na `#action-bar` daje tri jednake pločice sa ikonom u obojenom kvadratu i bez podnaslova (CSS na kraju `field-design.css`; Lokacija: crveno/žuto/zeleno po stanju GPS-a). U Terenu je skriven red "Bez aktivnog projekta" (`#trn-active-project`).

### Terenski profil — tokom snimanja traga nestaju Tragovi/Izmjeri/Lokacija (v5.9.6)
- U grani `inTrag` `_updFabVisibility` za `isSpdField()` krije i `#ab-loc-wrap` i skida `teren-traka` (CSS te klase je forsirao `display:flex!important` na wrap-ove pa su pločice ostajale). Ostaju Pauza/Završi/Slika/Uredi. Lokacija se ne može otvoriti dok trag snima (na zahtjev); vraća se čim snimanje stane.

### Donja traka projektanta — isti izgled pločica kao terenski profil (v5.9.7)
- Klasa `teren-traka` sada važi za SVE modove bez snimanja i bez `solo-loc` (terenski profil i projektant): flex pločice sa ikonom u obojenom kvadratu, bez podnaslova. Uz aktivan projekat su četiri pločice (Snimi vlaku `flex:1.5`, Tragovi, Izmjeri, Lokacija); `#brec-nm` je skriven, `⋯` (`#brec-izbor`) je u uglu pločice. **Pazi**: pravilo `display:flex!important` za pločice je uslovljeno `:not([style*="display: none"])`, inače bi prebrisalo inline skrivanje (`show(id,false)`). Klasa se skida u svim modovima snimanja. Test: `tests/js/pregled-kao.test.js` nije dirnut; provjereno snimkom (bez projekta / sa projektom).
- Prijedlog "staklo" za gornju i donju traku (providnost + blur, donja kao plutajuća kapsula) je samo slika, nije implementirano — čeka odobrenje.
- Isto pravilo vrijedi i za samu traku: `#action-bar.teren-traka{display:flex!important}` je uslovljeno `:not([style*="display: none"])` — bez toga traka ostaje vidljiva dok se crta poligon/izvještaj (uhvatio `department-report-277`).

### Staklena donja traka (v5.9.8)
- `#action-bar.teren-traka` (terenski i projektant, bez snimanja) je plutajuća providna kapsula (margina 8 px, radius 22, `rgba(10,18,30,.46)` + `backdrop-filter: blur(14px)`), pločice `rgba(255,255,255,.08)`, Lokacija zelena/žuta providna; dnevna tema ima svoja pravila. Gornja traka (`#tab-bar`) je samo dobila hairline: u toku je izgleda (ne preko karte), pa blura nema nad čim — prava providnost traži da traka postane overlay nad kartom (promjena rasporeda, `invalidateSize`, offseti `#nv-badge`), nije rađeno. Na telefonu nije gledano; WebView bez `backdrop-filter` gubi samo zamućenje.

### Niža staklena traka + ista podloga gore (v5.9.9)
- Donja kapsula je niža (pločice 46 px, ikona 24 px, margina 4 px, radius 18) pa strši samo malo; `#tab-bar` (svi profili) dobija istu providnu podlogu i hairline kao donja traka (visina nepromijenjena, 57,7 px na 360 px). Gornja traka je u toku rasporeda, pa blur nema nad čim — ostaje samo boja. Na telefonu nije gledano.

### Gornja traka kao staklena kapsula nad kartom (v6.0.0)
- Na Karti (`body.tb-karta:not(.tb-skrivena)`) `#tab-bar` je `position:absolute` (top 6, left/right 6, radius 20) sa providnom podlogom i blurom iz v5.9.9 — sada ima šta zamutiti, jer je preko karte. Na ostalim tabovima ostaje obična traka u rasporedu (sadržaj mora početi ispod nje). Dugo držanje i dalje sakriva traku.
- Pomaci: `--tb-off` (62 px) spušta `#nv-badge`, a `#map-ctrl-bar`/`#scale-menu` idu na `--tb-off + 46`. `_tbSync` zove `map.invalidateSize()` i pri prelasku Karta ↔ drugi tab (visina `#main` se mijenja). **Novi element zalijepljen za vrh karte mora uzeti `--tb-off`**, inače ga traka prekriva. Na telefonu nije gledano.

### Staklene trake, varijanta A (v6.0.1)
- Na zahtjev (izabrana varijanta A od tri prijedloga): noćna tema, `#tab-bar` i `#action-bar.teren-traka` imaju podlogu `rgba(10,18,30,.26)` + blur 16 i svijetao rub. Čitljivost nosi obris (višeslojni tamni `text-shadow` na slovima, `drop-shadow` na ikonama), ne neprozirna podloga. Pravila su pod `html:not([data-field-theme=day])`, pa dnevna tema (kontrast-testovi) ostaje kakva je bila. Aktivni tab Vlake zadržava svoju zelenu (`#166534`, test `menu-print-day`). Na telefonu nije gledano; WebView bez `backdrop-filter` gubi samo zamućenje.

### Kontrole nad kartom — jedno staklo, niže trake, dugme za gornje trake (v6.0.2)
- Na zahtjev (screenshot: različite podloge): noćna tema daje ISTU podlogu `rgba(10,18,30,.21)` (20 % providnija od v6.0.1) + blur i obris slova/ikona gornjoj traci, donjoj traci (i solo pilula Lokacija), traci koordinata, +/− i dugmadi desno. `html.render-lite` nema blur (ponovno računanje pri vučenju karte, razlog iz v4.3.0); dnevna tema nepromijenjena.
- Visine (360 px): gornja 59 → 50, koordinate 34 → 29, donja 60 → 51 px (`--tb-off` 55, kontrole na `tb-off + 41`). Omotači `#ab-izmjeri-wrap`/`#ab-loc-wrap` su dodavali 2 px — u `teren-traka` nemaju padding/margine.
- **Dugme `#tb-btn`** (prvo desno, strelica): sakriva i vraća gornju traku ZAJEDNO sa trakom koordinata (`_tbToggle`, isti `tvlake_tabbar_skrivena`); dugo držanje gornje trake i dalje sakriva, a vraćanje dugim držanjem koordinata je uklonjeno (traka je sakrivena). Uz sakrivene trake kontrole idu na `top:8px`, a tačka stanja veze je na dugmetu (`data-net`, puni `_netBadgeSync`). Test: `tests/browser/donja-gornja-traka.py`. Na telefonu nije gledano.

### Donja traka ostajala uz 3D teren (v6.0.3)
- Pravilo `html #action-bar.teren-traka:not([style*="display: none"]):not(...){display:flex!important}` je specifičnije od `body.t3-otvoren #action-bar`, `body.stampa-on #action-bar` i `body.doz-gps-controls-on #action-bar`, pa je donja traka (terenski i projektant) ostajala preko 3D terena, Štampe i GPS kontrola doznake. Sad jedno jače pravilo na kraju `field-design.css` sa `:not(#x):not(#y)`; 3D teren krije i `#tab-bar`, `#map-ctrl-bar`, `#scale-menu`. **Novi preko-cijelog-ekrana prikaz koji krije donju traku mora ući u taj selektor** (obično pravilo `body.stanje #action-bar` ne pobjeđuje). Test: `tests/browser/donja-gornja-traka.py`.

### Poruka "Pregled kao" samo 3 s; trake 15 % providnije (v6.0.4)
- Narandžasta traka `#pregled-kao-bar` se pokaže 3 s poslije promjene profila (`_pregledBarZa`/`_pregledBarTimer` u `_pregledMeniSync`), pa nestaje; ne vraća se pri svakom osvježavanju UI-ja. Povratak na admina je uvijek u Meniju → "Pregled kao: …". Gašenje pregleda briše traku i tajmer.
- Podloga staklenih kontrola (gornja/donja traka, koordinate, +/−, dugmad desno) u noćnoj temi je `rgba(10,18,30,.18)` (bilo .21 = 15 % providnije); dnevna tema nepromijenjena.

### Prozor "Moja lokacija" tik iznad donje trake (v6.0.5)
- `.ab-pop` je imao fiksan `bottom: 68px`, pa je uz staklenu kapsulu (`teren-traka`, 51 px + margina) ostajalo ~19 px praznine. Traka ima `backdrop-filter`, što je čini okvirom za `position:fixed` potomke — zato je `bottom: calc(100% + 5px)` (100% = visina trake) i važi za `#ab-loc-popup` i `#ab-izmjeri-menu`; izmjereno razmak 4 px. Uz `solo-loc` (samo pilula) vrijedi staro pravilo iz v5.9.1.

### Sakrivena gornja traka vrijedi na svim tabovima (v6.0.6)
- Prijava: poslije sakrivanja trake (dugme `#tb-btn`/dugo držanje) traka se vraćala čim se pređe na drugi tab (npr. Meni → Tragovi). `_tbSync` je `tb-skrivena` primjenjivao samo na Karti. Sad izbor (`tvlake_tabbar_skrivena`) važi svuda: CSS `body.tb-skrivena #tab-bar{display:none}`, a van Karte je vraća jezičak `#tb-handle` (64×22 px, gore u sredini, prvo dijete `<body>`). Na Karti ostaje `#tb-btn`. Bez sakrivene trake ponašanje je isto kao prije. Test: `tests/browser/donja-gornja-traka.py`. Na telefonu nije gledano.

### Gornja traka se sama sakrije samo pri otvaranju panela iz Menija; trake 15 % providnije (v6.0.7)
- Na zahtjev (ispravka v6.0.6): sakrivena traka NE vrijedi trajno na svim tabovima. Na Karti ostaje izbor (`tvlake_tabbar_skrivena`, dugme `#tb-btn`/dugo držanje). Van Karte `switchTab` sakrije traku (`_tbMenuSkr`, samo u memoriji) kad se panel otvara dok je Meni otvoren ili je zatvoren prije < 600 ms (`_menuZatvorenT` iz `closeMenuDropdown`); svaki drugi prelaz (tab-dugme, kod) je vraća. Jezičak `#tb-handle` je vraća (`_tbToggle` van Karte prebacuje `_tbMenuSkr`). **Testovi koji zovu `switchTab` dok je Meni ostao otvoren dobiju sakrivenu traku** — zatvoriti Meni i sačekati 700 ms (`terrain-workspace-243.py`).
- Podloga staklenih traka i dugmadi na karti `rgba(10,18,30,.18)` → `.15` (15 % providnije); dnevna tema nepromijenjena. Na telefonu nije gledano.

### Crveni X umjesto jezička; traka van Karte bez stakla (v6.0.8)
- Jezičak `#tb-handle` je zamijenjen crvenim X-om `#tb-x` (gore desno, 40 px, vidljiv samo kad je traka sakrivena van Karte): vodi na Kartu (`switchTab('karta')`). Traka se tako ne vraća van Karte nego se iz panela izlazi na kartu, gdje je dugme `#tb-btn`.
- Van Karte (`body:not(.tb-karta)`) `#tab-bar` je puna tamna (`#0f1a2b`, bez blura): providno staklo se preklapalo sa tamnom podlogom panela. Staklo ostaje samo preko karte. Uzrok preklapanja nije potvrđen screenshotom — ako je na drugom mjestu (npr. Meni, prozori), poslati snimak. Na telefonu nije gledano.

### Staklo 20 % providnije (v6.0.9)
- Podloga staklenih traka i dugmadi na karti u noćnoj temi `rgba(10,18,30,.15)` → `.12` (tri mjesta na kraju `field-design.css`); dnevna tema nepromijenjena. Na telefonu nije gledano.

### Staklo: blur 16 px → 2 px (v6.0.10)
- Providnost se nije vidjela jer je `blur(16px) saturate(1.5)` zamutio kartu ispod do neprepoznatljivosti, pa je svaka alfa izgledala isto. Sada `blur(2px)` na trakama/dugmadima (noćna tema, kraj `field-design.css`); alfa ostaje `.12`. Samo web, bez APK-a.

### Staklo: još 10 % providnije + veći kontrast dugmadi (v6.0.11)
- Alfa podloge `.12` → `.108` (browser je zaokružuje na `0.11`), obris slova/ikona jači, rub `.6`; uz to tamna podloga SAMO ispod pojedinačnih dugmadi (`#action-bar.teren-traka button`, `.tab-btn:not(.active)`) pa traka ostaje providna a dugmad se čitaju. Samo web (push samo na `claude/optimistic-archimedes-u9zsot`), bez APK-a. Na telefonu nije gledano.

### Obris umjesto tamne podloge na dugmadima traka (v6.0.12)
- Tamna podloga ispod dugmadi (v6.0.11) je uklonjena na zahtjev; dugmad (`#action-bar.teren-traka button`, `#tab-bar .tab-btn`) se razaznaju obrisom: `1.5px solid rgba(255,255,255,.55)` + tamni prsten `box-shadow 0 0 0 1px rgba(0,0,0,.45)`; podloga `transparent`, aktivni tab zelen. Redovi na kraju `field-design.css`. Samo web (push samo na `claude/optimistic-archimedes-u9zsot`). Na telefonu nije gledano.

### Staklene trake: svijetle pločice s obrisom, bez tamnih podloga pri prelazu (v6.0.13)
- Dugmad u trakama (noćna tema) nose svijetlu staklenu pločicu `rgba(255,255,255,.10)` + obris `1.5px rgba(255,255,255,.7)` + tamni prsten `0 0 0 1px rgba(0,0,0,.5)`; traka ostaje providna (`.108`, blur 2px). Lokacija zadržava zeleni/žuti rub, Snimi vlaku narandžastu, aktivni tab zelenu.
- Izmjereno po frejmu (Playwright, Karta → Vlake → Tragovi → Teren): nema međufrejmova, a tamne podloge su bile dvije stalne: donja traka u modovima snimanja (bez `teren-traka`) padala je na gradijent `#142b38→#102131` iz `navigation-design.css`, a gornja van Karte je bila puna `#0f1a2b`. Sad donja traka na Karti ima isto staklo u svakom modu, a gornja van Karte uzima `var(--field-bg)` (stapa se s panelom). `#rec-bar` van Karte (preko panela) nije diran. Dnevna tema nepromijenjena. Samo web.

### Smjer vožnje u izvještaju odjela (v6.0.15)
- **Redizajn traka/dugmadi iz v6.0.14 je VRAĆEN na zahtjev** ("neka ostane kako je bilo"): CSS i test granice su na stanju v6.0.13. Verzije v6.0.14 postoje samo na webu (nikad APK).
- Novi podtab **Smjer vožnje** (`#dr-panel-route`, četvrti tab): koliko površine odjela traktor izvlači UZ stranu (uspon, uzbrdo ka putu) a koliko NIZ stranu (pad), npr. "45% uspon · 55% pad", uz "ravno" (nagib prema putu < 3 %). Put je fajl iz učitanih KML slojeva (zadano prvi čiji naziv sadrži "kamionsk" ili uloga `roads`; izbor `state.roadSrc`) i/ili ručno nacrtana linija (`state.roads`, `drawRoad`/`finishRoad`, toolbar `#dr-road-toolbar`). Računa se nad izabranim/nacrtanim poligonom odjela.
- **Čista logika** `static/js/smjer-voznje.js` (`SmjerVoznje.izracunaj`, testabilna bez DOM-a): mreža ćelija (≥ 15 m, najviše ~20 000) unutar poligona; za svaku ćeliju najbliža tačka puta (zračno, put zguščen na ~10 m, prostorni indeks), `nagib = (h_puta − h_ćelije)/udaljenost`. Visine dolaze iz Terrarium DEM-a (`demVisine` u `department-report.js`, z14→z12, isti keš kao nagib/N.V., radi offline uz preuzet teren), izglađene kao sloj Nagib.
- **Ograničenja se ističu u UI-ju**: model je procjena — najbliži dio puta zračno (ne stvarni putevi izvlačenja), bez prepreka/potoka, nagib samog puta se ne uzima, DEM ~30 m. Ako ≥ 5 % površine nema DEM visina, piše upozorenje.
- Rezultat se crta na karti (`routeView` → `imageOverlay` u pane-u `departmentReport`, boje: uspon narandžasta, pad plava, ravno siva, put ljubičast sa bijelim obrubom) i ulazi u "Kopiraj sažetak". Legenda koristi postojeću `#dr-map-legend`.
- Testovi: `tests/js/smjer-voznje.test.js` (nagnuta ravan, greben, ravno, bez puta), `smjer-voznje-integracija.test.js`, `department-report-277.py` (stvarni izračun sa nacrtanim putom; tabovi sada 4). Na stvarnom telefonu NIJE provjereno.

### Crtanje puta, Delete u mjerenju, Veži tirkiz/ružičasto (v6.0.16)
- **Crtanje puta u Smjeru vožnje se prekidalo**: granica odjela (`boundary`, interaktivna, klik otvara izvještaj) je hvatala klikove na karti. `selecting()` sad uključuje `roadDraft`, pa `refreshSelection()` gasi `pointer-events` granice dok se crta put (`drawRoad`/`cancelRoad` ga zovu). Browser test pada na starom kodu.
- **Mjerenje (desktop)**: tipka **Delete** poništava zadnju tačku (kao Backspace/Ctrl+Z). Poništavanje tačke dobijene praćenjem KML linije uklanja CIJELU grupu (`vg`), ne jednu međutačku.
- **Veži — boje**: tirkiz (`.prati`, `vezi-prati`) = sljedeća tačka SIGURNO prati liniju (isti niz kao sidro, zadnja tačka mjerenja je sidro); ružičasto = samo se veže na tačku/liniju i spojnica će biti prava. Prikazuje se i u pregledu prije klika i u prstenu poslije klika (`_msrVeziSlijedi`).
- **Uzroci "povuče pravu liniju"**: (1) na zajedničkoj granici dva poligona hvatao se DRUGI niz — sad niz sidra ima prednost (`_msrVeziNadji(ll, prefNiz)`); (2) zatvarajuća ivica poligona (zadnja→prva tačka, Leaflet je ne ponavlja) nije bila dostupna ni za vezivanje ni za praćenje — `_msrVeziZatvori` zatvara prsten (WeakMap da identitet niza ostane isti). Prvi klik van KML-a ili na drugi sloj i dalje nema sidro (ružičasto).
- Na telefonu nije probano. Testovi: `msr-vezi.test.js`, `department-report-277.py`.

### Smjer vožnje — samo dvije boje, ravno je pad (v6.0.17)
- Na zahtjev: uspon je tek nagib prema putu **iznad 5 %** (`padDoPct`, zadano 5); sve ostalo — nizbrdo, ravno i uzbrdo do 5 % — je **pad**. Klasa "ravno" se više ne pojavljuje (`ravno` ostaje u rezultatu kao 0 radi kompatibilnosti). Karta i traka: svijetla tirkizna `#38d9a9` = uspon, svijetlo plava `#74c0fc` = pad; tekst u traci je taman zbog kontrasta. Na telefonu nije gledano.

### Izmjeri — zadana boja svijetlo tirkizna (v6.0.18)
- `_msrColor` zadano `#5eead4` (bilo `#fbbf24`), i rezerva pri učitavanju mjerenja bez boje. Već sačuvana mjerenja zadržavaju svoju boju; korisnikov izbor boje i dalje pobjeđuje. Na telefonu nije gledano.

### Obojena dugmad, UKLJ/ISKLJ prekidači, zlatna slova gornje trake (v6.0.19)
- Na zahtjev (noćna tema, kraj `field-design.css`): **Snimi trag** narandžasta (dok snima crvena), **Slika** plava, **Tačka** ljubičasta; u traci snimanja "Slikaj" i u Tragovima "Uslikaj" plavi. **Prekidači** (Šumski mod, Kompas, Radijus, Explorer, Prati me, Centriraj): uključeno = zelena ispuna + puni okvir + mali prekidač/tačka zelena, isključeno = tamna ispuna + isprekidan okvir + siva oznaka. **Slova gornje trake** (Meni, Karta…) svijetlo zlatna `#f6dc8a` (aktivni `#fff1b8`).
- **Zamka**: popup `#ab-loc-popup` je DIJETE `#action-bar.teren-traka`, pa pravila za dugmad trake (`!important`, staklo, bijela slova) gaze i njegova dugmad — boje popupa moraju imati selektor `#action-bar.teren-traka #ab-loc-popup …` sa `!important`. Boje su pune (bez gradijenta): kontrast-provjera dnevnog moda ne računa gradijent. Dnevna tema ne dobija zlatna slova (kontrast), samo prekidače.
- Test: `tests/js/boje-dugmad-619.test.js` (struktura), `day-all-panels-275`/`day-layout-274` (kontrast). Izgled popupa nije viđen na snimku (popup se u harnessu ne iscrtava) — provjereno samo izračunatim stilovima; na telefonu nije gledano.

### EDITOR izgleda — trake i dugmad po profilu (v6.1.0)
- Meni → Izgled → **EDITOR — trake i dugmad** (`#menu-editor-item`, široka pločica, vidljiva samo pravom adminu preko `_pregledMeniSync`; vidi se i dok je "Pregled kao" aktivan). Modul `static/js/ui-editor.js` (`UiEditor.otvori/primijeni/ucitaj/css/normalizuj`).
- Za profil **Administrator / Projektant / Terenski** i za **gornju / donju traku**: dizajn (Staklo / Puna traka / Samo obris / Kapsula — preset koji puni vrijednosti), oblik dugmadi (Uglasto/Zaobljeno/Jako zaobljeno/Kapsula + klizač), boje (slova i ikone, podloga trake, podloga dugmeta, obris dugmeta, aktivni tab), providnost trake i dugmeta, zamućenje, debljina obrisa, veličina slova, tamni obris slova, "Zadrži boje stanja" (Lokacija, Snimi vlaku), "Primijeni i u dnevnom modu" (zadano samo noćna tema — dnevnu čuvaju testovi kontrasta). Panel stoji IZMEĐU traka pa se izmjena vidi uživo; Kopiraj na sve profile, Vrati zadano (ukloni postavke profila), Sačuvaj (traži internet).
- **Migracija `20261216_ui_izgled.sql` — RUČNO u SQL Editoru.** Tabela `ui_izgled(profil pk, postavke jsonb)`, čitanje uz `je_odobren()`, upis samo `admin_set_ui_izgled(p_profil, p_postavke)` (NULL = ukloni). Red u `_MIGR_PROVJERE`; SQL test `tests/sql/ui-izgled.sql` (CI).
- Klijent: keš `tvlake_ui_izgled_v1` (važi offline), `korak('uiIzgled')` povlači sa servera pri pokretanju; `_primijeniUlogeUI` zove `UiEditor.primijeni()` (pa i "Pregled kao" pokazuje izgled tog profila). Profil = `isSpdField()` → teren, `isAdmin()` → admin, inače projektant. Bez postavki za profil ne ubacuje se nikakav CSS (zadani izgled).
- CSS se generiše u `<style id="ui-izgled-css">` sa tri `:not(#uieN)` da pobijedi postojeća `!important` pravila traka; popup lokacije i meni Izmjeri se NE diraju. Vrijednosti sa servera prolaze `normalizuj` (samo `#rrggbb` boje, ograničeni brojevi) prije nego uđu u CSS.
- **Zamka (nađena testom)**: offline-first ulaz zove `_primijeniUlogeUI` prije nego je markup Menija parsiran, pa su adminske stavke Menija (i "Pregled kao") ostajale skrivene dok ih nešto ne osvježi; `korak('uiIzgled')` sad ponovo zove `_pregledMeniSync()` poslije DOM-a. `.tab-btn` ima transition na boji — test čeka 600 ms prije čitanja stila.
- Testovi: `tests/js/ui-editor.test.js`, `tests/browser/ui-editor.py` (admin mijenja izgled uživo, offline čuvanje kaže zašto ne ide, zatvaranje vraća izgled; terenski korisnik dobija sačuvan izgled iz keša i ne vidi EDITOR). Na telefonu nije gledano.

### EDITOR izgleda — mirna paleta, više ciljeva, podtab Meni (v6.1.1)
- Paleta `PALETA` (oker, zlatna, siva, miš boja, antracit, antracit tamna, zelena, nebo plava, krem, bijela) + "Druga boja"; bira se polje (slova/podloga/obris…) pa boja. Zadane vrijednosti `ZADANO` su iz te palete.
- Podtab **Trake i dugmad**: checkboxovi Gornja traka / Donja traka / **Dugmad na karti** (`#map-zoom-btns`, `#map-layer-btns`); izmjena ide na sve označene, samo na polja koja cilj ima.
- Podtab **Meni**: podloge, pločice, obris, slova, naslovi sekcija, ikone, kolone, oblik, providnost; "Pogledaj Meni uživo" sakrije editor i otvori pravi Meni (`#uie-nazad` vraća).
- Dijelovi `gornja/donja/karta/meni` su NEOBAVEZNI u `ui_izgled.postavke` — CSS ide samo za podešene. Ne vraćati automatsko popunjavanje u `normalizuj`: izmjena Menija bi prefarbala trake. Bez nove migracije. APK v6.1.0 nema tu logiku (popunio bi trake zadanim vrijednostima) — korisnike ažurirati prije čuvanja samo-Meni postavki.

### Lokacija/Izmjeri iznad ekrana; EDITOR šabloni (v6.1.2)
- **Uzrok**: `bottom:calc(100% + 5px)` uz `position:fixed` (v6.0.5) računao je da traka ima `backdrop-filter`. Na `render-lite` telefonima ga nema, pa su "Moja lokacija" i Izmjeri odlazili iznad ekrana. Sad `position:absolute` — ne vraćati `fixed`.
- **Donja traka u editoru**: admin ima samo pilulu (`solo-loc`), pa editor pri uređivanju profila privremeno postavlja `_pregledKao` (ne pamti se, vraća se pri zatvaranju). Stilizuju se i kvadrati ikona (`ikonaBg`); uz "stanja" Lokacija zadržava obris i kvadrat stanja, a Snimi vlaku ostaje cijeli.
- Checkbox **Sve** (zadano), **Poništi**, tab **Šabloni** (`SABLONI`: 4 ugrađena mijenjaju sve četiri cjeline; "Moji šabloni" lokalno, `tvlake_ui_moji_sabloni_v1`, do 6), sklopive cjeline, upozorenje na slab kontrast, "Vidi kartu". CSS editora koristi `--u-*` varijable (jedna definicija po temi) — ne dodavati nova `day` pravila po elementu.

### Zašto je aplikacija kočila pri snimanju vlake (v6.1.2)
- **Glavni uzrok, izmjeren** (Chromium, CPU 4×): `_OL.enqueue` je pri svakoj zamjeni `upsert_vlaka` čuvao raniju punu verziju (`_prevPayloads`, do 5). U ručnom režimu slanja to je značilo ~6 kopija svake vlake u redu: 25 vlaka × 300 tačaka = 4,96 M znakova (kvota ~5 M). Autosnimak je čekao 2,5 s mirovanja, a tačka u hodu stiže svake ~3 s, pa se cijeli red parsirao i prepisivao poslije skoro svake tačke: ø 470 ms, max 608 ms. Puna kvota gasi i crash snimak.
- **Popravka**: kopija samo ako je verzija krenula na mrežu (`_verPoslana`) i vlaka ima ID i reviziju (procesor je inače ne čita); `_OL.sazmiRed()` jednom pri pokretanju čisti stari red; `scheduleVlakaSave` za vlaku koja se snima upisuje najviše jednom u 30 s (`v._upisDo`); GPS koordinate na 7 decimala. Rezultat: zastoji 8,3 → 1,0 s u 35 s, memorija 4,96 → 1,86 M.
- **Svaki zum** je preko `_vlakaStilApply` sastavljao skrivenu listu projekta (red i keš parsirani 3–6 puta, ~230 ms). `_projektVlakeRender` sad izlazi kad lista nije vidljiva; `server-panel.js` čita kroz `_lsJsonMemo`.
- Krug tačnosti i živa linija traga idu u `_zivaRenderer` (inače svaki fiks ponovo crta KML/tragove ispod).
- **Provjereno a nije problem**: curenje memorije (1800 fiksova, 18 MB stabilno), povratak poslije 1 h u pozadini (radi u komadima), rušenje renderera i malo memorije (Java već pokriva). Nije mjereno na telefonu.

### Sistematska provjera rušenja i štekanja (v6.1.3)
- **Native GPS upis je bio na glavnoj niti** sa `fsync` svake 2 s (`requestLocationUpdates` bez Looper-a) — zaustavljao dodir i kartu baš dok se snima, a JS mjerenja to ne vide. Sad `HandlerThread gps-journal`, `fsync` najviše svakih 15 s (upis bez njega preživi gašenje procesa). GPS se prijavljuje i kad je lokacija trenutno isključena.
- **Rušenja**: `startForeground` za location servis baca kad nema dozvole (Android 14) ili pri sistemskom obnavljanju iz pozadine (12+) → `GpsService.naprijed()` hvata, a `pokreniGpsServis` čeka dozvolu. Ne zvati `showForegroundNotification` direktno.
- **Doznaka tokom snimanja**: puni račun svakih 15 s (izmjereno 1,2 s pri 6000 tačaka, CPU 4×; 0,55 s i bez promjene). Tragovi i potpis se u jednom osvježavanju računaju jednom (`_dozCiklus`), razmak raste sa trajanjem (`_dozRacunMs`), keš se tokom snimanja ne prepisuje. Keš tačaka je sažet (`tz`, `_dozTackeSazmi/_dozTackeRazvij`) — čitati SAMO kroz `_dozLoadCachedLayers`; ukupno do ~1,2 M znakova.
- **Puna memorija** (granica 5,24 M znakova): `_lsUpisi` prvo oslobodi obnovljivo (sličice karata, Wayback spisak) i pokuša ponovo; `_memUpozori` javlja pri startu snimanja preko 85 %; `stopRec` više ne piše "sačuvana" kad upis padne. Nove kritične upise pisati kroz `_lsUpisi`/`_localSetKriticno`.
- **Provjereno bez nalaza**: 9 ekrana i 45 stavki Menija bez JS greške, trag od 2700 tačaka, puna memorija tokom snimanja (snimanje se nastavlja), curenje memorije.

### Stabilnost — nastavak (v6.1.4)
- Potpun pregled uzroka, mjerenja, ograničenja i **pravila za novi kod**: `docs/STABILNOST_2026-12-22.md`.
- `drawBuffers` je pri „Završi” uz uključen bafer blokirao 4,8 s (30 vlaka, CPU 4×). Sad: linija pojednostavljena na 0,5 m, keš po obliku (`_bufPotpis`), bbox filter, presjeci u komadima (`_bufPosao` prekida stari račun). Status i `deadLayers` su zato gotovi tek poslije nekoliko koraka.
- `_tragRegLoad` ne odbacuje oštećen original (`tvlake_tragovi_ostecen`); native `otvoriDijeljenje`/`save` ne ruše i ne lažu.

### Snimanje vlaka — ispravke i stanje upisa (v6.1.5)
- Pregled i tabela: `docs/VLAKE_SNIMANJE_POJEDNOSTAVLJENJE.md` (dopuna). Test sa GPS šumom: `tests/browser/vlaka-snimanje-615.py`.
- **`_applyVlakeRows` ne smije pisati u vlaku koja se snima ili čeka upis** (`_vlakaUToku`): red za slanje je tokom snimanja star do 30 s, pa je povratak signala brisao trasu.
- Oporavak vlake ide kroz `_vlakaProcessGpsPoint` (ne sirovi upis) i nastavlja snimanje do 2 h od zadnje tačke.
- `_vlUkloniPrazanKrak` pomjera SVE indekse snimanja (`_vlSesijaPocetak`, `_vlakaSaveTimers`, `_recParentIdx`) — novi zapis po indeksu vlake mora ući i tamo.
- Stanje „ČEKA GPS/PREBRZO” (`_recUpisJavi`) se mijenja poslije 4 odbijena fiksa; svaki novi rani `return` u `_vlakaProcessGpsPoint` mora javiti razlog ili `''`.

### Prozor "Moja lokacija" sklopljen na širinu dugmeta (v6.1.6)
- Prijava sa telefona (screenshot). `position:absolute` iz v6.1.2 mjeri se prema najbližem pozicioniranom roditelju, a `#ab-loc-popup` je dijete `#ab-loc-wrap` (inline `position:relative`), pa je prozor dobio širinu dugmeta. Omotač je sad `static` uz `teren-traka`. Test `ui-editor.py` je provjeravao samo da prozor nije van ekrana; sad traži i širinu ≥ 300 px.

### Provjera rasporeda svih prozora + zaseban desktop raspored (v6.1.7)
- Povod: sklopljena "Moja lokacija" (v6.1.6). Provjereno ~120 prozora × 3 profila × 320/360/412 px i položen ekran (skripta u scratchpadu nad podacima iz `day-all-panels-275.py`: širina, van ekrana, pokriveno, odsječen tekst). Nijedan drugi `position:fixed` nije unutar roditelja sa `transform/filter/backdrop-filter`.
- Nađeno i ispravljeno: traka Pauza/Završi pojasa doznake na Karti bila je potpuno ISPOD donje trake (kad su GPS kontrole spuštene); "Odustani" kod izbora vrste zone isto (`z-index`); legende (tematska, DEM) preko trake snimanja; polje "Gosp. jedinica" van ekrana na 360 px; "Idi" odsječeno na 320 px; crveni X (`#tb-x`) preko "Projekti"/"Izmjeri".
- **Popup na karti** je unutar `#map`, a legende i dugmad su iznad njega: `_popupPreklop()` stavlja `.pod-popupom` samo na kontrole koje ga stvarno prekrivaju (ResizeObserver + `moveend`), a `L.Popup` ima zadani autopan razmak 64/76 px zbog traka preko karte. Novi element iznad karte dodati u spisak u toj funkciji.
- **Desktop** (`static/css/desktop.css`, `media="(min-width:1000px) and (hover:hover) and (pointer:fine)"`): uspravna navigacija lijevo (`--rail` 92 px), paneli iste širine (`--pw` 430; Korisnici/Debug 560; aktivan projekat u dvije kolone), donji alati kao centriran dok, Pošta desna ladica, Izmjeri kartica, donji listovi i `#dlg-sheet` dijalozi na sredini. Pravila koja gaze trake idu kroz `html body:not(#d):not(#e)`. Samoskrivanje trake pri otvaranju iz Menija na desktopu ne važi. Telefon: APK i `manifest.json` ostaju `portrait`; obična kartica preglednika na telefonu se ne može zaključati.
- Test: `tests/browser/raspored-617.py` (stvarni tokovi, 320/360 px + desktop 1440). Novi prozor sa dugmadima dodati tamo. Na telefonu nije gledano.

### SHP/GPKG pomak istočno, izvještaj odjela u bojama, zvijezda i folder (v6.1.8)
- **Uzrok pomaka (izmjereno)**: `.prj` iz ArcGIS/QGIS (ESRI WKT) nema `TOWGS84`, pa proj4 za MGI (Bessel) preskoči prelaz datuma: sloj padne **~384 m istočno i ~83 m sjeverno**. `_wktDatumBiH` (`local-layer-import.js`) u svaki Besselov datum bez `TOWGS84` upisuje iste parametre (682,−203,480) kao Y/X traka; naziv datuma se mijenja jer proj4 za "Hermannskogel" uzima austrijske (još ~74 m). Isto koristi i `_temResolveTr` (GeoPackage). **Svaki novi uvoz koji proj4-u daje WKT mora kroz `_wktDatumBiH`.** Ranije uvezen SHP je sačuvan kao već pomjeren KML i mora se uvesti ponovo; GPKG se čita iz originala pa se popravi sam. Test: `tests/js/shp-mgi-datum.test.js`.
- **Izvještaj odjela**: podtabovi imaju svoje boje (`--dr-a/-line/-t/-i` na tabu I panelu: Pregled plava, Nagib narandžasta, Ekspozicija tirkizna, Smjer vožnje ljubičasta), sadržaj nosi istu. Naziv odjela je u zaglavlju (nije više u `#dr-selection`), `#dr-view` i `#dr-3d` su u jednom redu `.dr-brzo`. Pregled ima tri pojasa strmine (`#dr-pojasi`: do 19 / 20–29 / 30 % +) i Smjer vožnje kao treći red raspodjele; podtab Smjer vožnje sam računa kad je put poznat (`autoRoute`, jednom po ulazu). "Podijeli sažetak" ide kroz `AndroidShare.shareText(naslov, tekst)`.
- `#map-fav-btn` svijetložuta, `#oznake-btn` oker: boja je na `.ic`, ne na dugmetu, da je EDITOR/staklo ne prefarba (`map-library.css`).

### Dijagnostika brzine sa telefona — tri uzroka (v6.1.9)
- Izvještaj (v6.1.8, "Kopiraj" iz Debuga) je dao tačna mjesta; `loaf` pozicije su UTF-16 jedinice.
- **924 ms pri pokretanju** (`Response.blob.then`, tačno na `URL.createObjectURL(await m.blob())` u `makeCachedTileLayer`): `createObjectURL` je sinhroni poziv glavnom procesu WebView-a, koji tada crta prvi prozor. Dok `_startupRestore._done` nije postavljen, pločica iz keša ide kao data URL (`_blobUData`). **Zaključeno iz pozicije, nije reprodukovano u sandboxu** — potvrditi sljedećim izvještajem. Novi kod koji radi u toku pokretanja ne smije zvati `createObjectURL`.
- **Dodir karte 160–180 ms** (`_kmlHitTest`): projektovao je sve tačke svih linija. Sad se sloj/segment van okvira dodira preskače u stepenima (`_kmlOkvirDodira`, `_kmlVanOkvira`). Izmjereno CPU 4×, 1600 poligona + 80 puteva × 1500 tačaka: 124 → 6 ms, isti pogoci.
- **166 linija u `departmentReport`** = 83 puta × 2: smjer vožnje je crtao cijeli fajl puteva šumarije. `SmjerVoznje.izrezi` ostavlja dijelove do 1,5 km od odjela, crtaju se u dvije linije. Traženje najbližeg puta ide samo po rubu kvadrata (put na 1–1,5 km: 3× brže, isti rezultat).
- Broj DOM elemenata sam po sebi nije zastoj; izvještaj sad kaže koji paneli ih nose (`domPo`).

### Projekat — jedan radni ekran odjela (v6.2.0)
- Tab više nema listu + detalje: `#proj-panel` ima `data-v` (`rad` | `svi` | `novi`, `_projPrikaz`) i `data-t` (`vlake` | `tim` | `dnevnik` | `vise`, `_projTab`); šta se vidi odlučuje CSS (kraj `field-design.css`). `switchTab('projekat')` → `_projOtvori()` (aktivni odjel, inače lista). `showProjektDetalji(id)` = radni ekran, `showProjektiList(true)` = lista po izboru korisnika (bez `true` se vraća na aktivni kad podaci stignu).
- **Prikazani projekat je `_projPid()`** (`_pdProjektId` ili aktivni). `_projektVlakeRows(pid)` i lista vlaka rade i za projekat koji nije aktivan (zumiranje je tada samo pregled). Novi kod u ovom tabu ne smije čitati `_aktivniProjektId` za prikaz.
- **Skica** `_projSkicaSvg` je čista funkcija (SVG iz vlaka i granice, bez pločica). Granica (`_projGranica`): nacrtani poligon, pa `graniceOdjeli` — samo TAČAN naziv i poznata GJ (isti broj odjela postoji u svakoj GJ; `_findOdjelInList` nagađa pa se tu ne koristi).
- `#proj-fali` pokazuje samo ono što se odmah rješava: vlake bez lagera (→ popis u Studiju), površina, čeka slanje.
- **Izmjena podataka odjela** (`_projUredi`, samo vlasnik): lokalno odmah + stavka reda `update_projekt` (ručno slanje; bez potvrde sa servera ostaje u redu). Neposlan projekat mijenja sam `insert_projekt`. `_projektiVratiNeposlane` čuva neposlanu izmjenu od starije verzije sa servera. Bez migracije.
- **Ispravljeno**: `server-panel.js` `model()` nije prenosio `lager` vlastitih vlaka, pa je spisak projekta tvrdio da lagera nema.
- Test: `projekat-tab.py`, `projekat-radni-ekran.test.js`. Na telefonu nije gledano.

### Popup vlake, smjer izvlačenja, crveni X u svom redu (v6.2.1)
- **Crveni X (`#tb-x`) ima vlastiti red** (46 px, naslov taba iz `body.dataset.naslov`): `#main` dobija `margin-top`, jer su paneli `position:absolute` pa padding ne pomaže. Popravke po panelu (v6.1.7) su promašile novi Projekat tab; `raspored-617.py` nije imao aktivan projekat — sad ga ima.
- **Popup vlake**: bez broja tačaka; pločice Dužina / Nagib / Najveći (`_vpPlocice`, dopune se kad DEM stigne), na telefonu donji list iznad donje trake, karta se pomjeri da dodirnuto mjesto ostane vidljivo.
- **Nacrtana vlaka nije dobijala nagib**: `_vlNagib` je bez GPS visina prosljeđivao `null`, pa DEM (v5.7.5) nikad nije tražen. Sad prosljeđuje `v.pts`.
- **Smjer izvlačenja**: tri dugmeta (Početak zadano / Dvosmjer / Kraj) + kvačica Strelice. Bez zapisa je `modeFor` i dalje `'off'` (v4.8.6), a `shownDir` = `'start'`. `off` pamti `prev` i `split`. "Automatski" se nudi u Studiju samo vlaci koja ga već ima.
- **Mjesto promjene pravca (dvosmjer) određuje ISKLJUČIVO projektant** — računanje po nagibu je probano i izbačeno na zahtjev, ne vraćati. Označava se: tokom snimanja (postojeće dugme Dvosmjer), tokom crtanja u Studiju (`markDrawing`, "Dvosmjer ovdje", zadnja nacrtana tačka, bez prekida crtanja), ili naknadno u popupu (dodir na karti, pa klizač).
- Test: `tests/browser/vlaka-popup.py`, `vlaka-direction.test.js`. Na telefonu nije gledano.

### Učitaj kartu i Instalirane, zlatno Ažuriraj, 3D teren preko ekrana (v6.2.2)
- **Moje karte je JEDNA lista** — "Brzi pristup" (`_loadmapRenderRecent`) je ponavljao iste karte i obrisan je. Podešavanja karte su zupčanik u redu sa "Prikaži na karti" (i dalje `<details class="lm-card-details">`, negativna margina + `pointer-events`); pretraga se pokazuje od 4 karte.
- **Instalirane**: slojevi terena su pločice u dvije kolone (cijela pločica je prekidač), a red "Offline karte" vodi u tab Offline. Lista offline karata se tu namjerno NE ponavlja (test `project-terrain-222`).
- `#menu-azuriraj` je zlatan sa tamnim tekstom u obje teme (kraj `navigation-design.css`).
- **3D teren** (`teren3d.js`): (1) `jeLite()` je čitao klasu `lite`, a aplikacija postavlja `render-lite` — lagani način nikad nije radio; (2) tekstura ide kroz `slikaUTeksturu` (stranice 2^n + mipmape + anizotropno), bez toga karta ukoso zrni i treperi; (3) `udaljenostKadra` računa kameru iz uglova makete umjesto fiksnog faktora; (4) `sljedecaKvaliteta` spušta rezoluciju do pola SAMO dok se kamera pomjera na sporom uređaju, mirna slika, slika za izvoz i štampa su pune (`crtaj()` bez argumenta).
- Na telefonu je panel skupljen na red Karta / Realno / Nagib / Visina + postavke. Alati su u `.t3-alati` (flex stupac, prelama se u drugi kad nema visine) — novi alat ide tamo, bez `top`/`right`. Dodir na teren daje visinu, nagib, stranu i udaljenost (`ocitaj`), **dva prsta sada pomjeraju** (ranije se na telefonu teren uopšte nije mogao pomjeriti), "Odozgo", meki prelazi (`kamDo`).
- Testovi: `teren3d-kadar.test.js`, `teren3d-alati.py`. Brzina na slabom GPU-u nije mjerena na telefonu.
- **EDITOR → Meni: 6 šablona** (`MENI_SABLONI` u `ui-editor.js`: Ponoć, Grafit, Svijetla, Tirkizna, Krošnja, Crno zlato) mijenjaju samo Meni, ne trake. Nova polja `meni.izgled` (`plocice|krugovi|kartice|lista`) i `meni.bojeSek` (ikona u boji sekcije); stariji APK ih ignoriše i pokaže iste boje u pločicama. `#menu-azuriraj` je zlatan u svakom šablonu. Bez nove migracije. Pravila rasporeda moraju nositi `X` (tri `:not(#id)`), inače ih gazi pravilo pločice.

### Debug — provjere sa popravkom; 3D dugmad se sakrivaju (v6.2.3)
- **Debug** prvo pokazuje karticu „Provjera aplikacije" (`static/js/debug-provjere.js`, niz `P`, 19 provjera). Provjera vraća `[ishod, tekst, dugme, popravka]`, samo ČITA lokalno stanje (bez mreže i upisa); mijenja tek na dugme. Zabilježeni kvarovi (`_debugUpsert`) su opet vidljivi ispod provjera — od v3.3.9 su se upisivali, a nigdje nisu prikazivali. Zapis sa stanjem `uspjeh` se ne prikazuje.
- Uklonjeni riješeni alati: `app-lifecycle` (upis u localStorage na SVAKO pokretanje), hvatač klika (slušalac na svaki dodir), `_netDebugRender`, `_adminDebugKlikNow/MapStuckNow/Resolve/Copy/ObrisiSve`. Ne vraćati; `docs/DEBUG_PROVJERE.md` ima historiju.
- **Granica localStorage-a je ~5,24 M znakova = ~10240 KB po `_lsZauzetoKB`** (UTF-16). Kartica i preporuka su upozoravale već na 3500–4000 KB („od ~5000"), lažno; sad na 8700 KB.
- **3D teren**: prva tipka u `.t3-alati` (`#t3-skrij`) sakrije/vrati dugmad desno, `tvlake_t3_alati`. Novi alat u `.t3-alati` se sakriva sam.
- Testovi: `debug-provjere.test.js`, `tests/browser/debug-provjere.py`, `teren3d-alati.py`. Na telefonu nije gledano (baterija, WebView i GPS vrijeme se provjeravaju samo tamo).

### Snimanje pod krošnjama i povratak do vozila (v6.2.4)
Povod: snimci kolege sa terena (T4.1, T4.1.2, T5/T5.2) i zahtjev za provjeru snimanja u šumi. Sve reprodukovano u `tests/browser/suma-slab-signal.py`.
- **Ravna linija od vrha kraka**: poslije povratka istim putem, silazak sa linije je dodavao tačku skretanja na kraj vlake (tetiva od vrha) i cijeli povratak do vozila je ulazio u krak (111 m → ~285 m). Sad `_vlOdlazakKorak` (stanje na funkciji `.s`): hod po matičnoj/drugom kraku se ne upisuje, a udaljenje ≥ max(20 m, 1,5·tačnost) od SVIH linija iste vlake počinje nov krak sa mjesta silaska, sa tačkama skupljenim otad. Bliže od toga samo jedna poruka da se pritisne ⊕. **Ne vraćati `addPt(z)` na kraj vlake.**
- **Krak odvojen od matične**: spoj postaje prava tačka matične (`_vlUmetniSpoj`, pomjera `junctionOnParent` i `_vlSesijaPocetak`). Ranije je bio između dvije tačke pa ga je čišćenje/trim razdvojilo za nekoliko metara.
- **Vlaka uz tačnost > 15 m nije snimala ništa** (0 od 200 m). `_vlAccPrag`: poslije 12 s bez dobrog fiksa prima do 35 m; traka piše „SLAB GPS", tačka pamti `ac` pa je kvalitet vidljiv. Prvi dobar fiks vraća 15 m.
- **Trag**: fiksevi odbijeni u prvih 60 s se čuvaju i upišu ako dobar signal ne stigne (`_tragAccIspusti`); prag popusti poslije 15 s bez upisa; traka kaže kad se čeka GPS. Slab fiks (> 15 m) traži veći korak.
- **GPS bez visine (2D fiks)**: vrijedi zadnja poznata, nikad 0 (`_filteredAlt`, `_nativeBufUzmi`).
- **Istek roka (kod 3) više ne pokreće GPS ispočetka** — watch i dalje traži. Nadzor (`_gpsNadzor`) važi i za trag, a poslije 20 s tišine uzima tačke native servisa. `_gpsZivT` je za nadzor, `_lastGpsFixTime` samo za prikaz starosti.
- **Stara pozicija** (> 30 s): tačka i vozilo pitaju, slika upozori (`_gpsStaroTxt`); dugme Lokacija se osvježava i kad fiksevi ne stižu.
- `_drainNativeGpsBuffer`: automatski krak mijenja `actI`, pa se ključ sesije tada osvježi (inače bi dopuna stala).
- Pragovi su iz simulacije; na telefonu nije potvrđeno. Već snimljene vlake se ne mijenjaju same.

### Pošalji na server i Pošta — redizajn (v6.2.5)
- Uzrok (snimak na 360 px): bez signala su dijagnostika veze i aktivni projekat zauzimali pola ekrana, pa se nije vidjelo ŠTA čeka slanje; u Pošti je prvi fajl počinjao tek na ~535 px.
- **Server**: jedan red stanja (`.sp-hero`), "Odbijeno na serveru … Vidi zašto" vodi na odbijeni projekat (`_serverPokaziOdbijeno`), dijagnostika veze je sklopiv `<details id="net-dijagnoza">` (otvoreno stanje se čita PRIJE prvog upisa u `#syncq-sum`), stavke Poslano/Primljeno su jedan red. "Ostalo" se vidi samo u tabu Za slanje (`#syncq-panel[data-tab]`). Dugme u panelu koje u dnevnoj temi nema sivu podlogu nosi klasu `sp-ravno`.
- **Pošta**: ravni tabovi, dvije radnje u jednom redu, pretraga + "Odaberi", red fajla = dodir (na kartu / otvori) + "Na karti" + ⋯ (`_primMeni`: pošalji dalje, naziv, obriši). Zauzeće je ispod spiska.
- Test: `tests/browser/server-posta-625.py`. Na telefonu nije gledano.

### Vodi me, Mjerenja i tragovi, Uslikaj lokaciju (v6.2.6)
- **Vodi me** (`static/js/vodi-me.js`, `VodiMe`): "Vodi me do odjela" ranije nije imalo način da se odjel nađe. Jedno polje traži odjele (projekti + učitane granice preko `GraniceTrazi`), sačuvane tačke, vozilo i sačuvane rute; bez upita nudi aktivni odjel, vozilo i najbliže. Cilj odjela je tačka UNUTAR poligona (`unutra`, ne težište). "Putem" = ruta od GPS pozicije (`_guideFinish(naziv)`), bez signala zračna linija. Dodir na kartu uzima naziv odjela iz granica (`GraniceTrazi.na`).
- **Panel Tragovi** ima treći tab **Slike** (`_tvFotoRender`, `_tragoviTab` 'foto'): vlastite fotografije sa opisom, odjelom i ⋯. Kartica traga nosi obris (`_tvSkica`, memo po broju tačaka), radnje su sa natpisom, mjerenja imaju filter po vrsti sa zbirom (`_tvMsrLista`). Boje panela idu preko `--field-*` (u dnevnoj temi su kartice bile tamne).
- **Uslikaj lokaciju** bez GPS-a nudi čekanje ili sredinu karte (`_fotoBezGps`; `rucno:true`), slika pamti tačnost `ac`. Prozor opisa: Sačuvaj je uvijek vidljiv na dnu, "Još jedna slika" otvara kameru odmah.
- Testovi: `vodi-me.test.js`, `tests/browser/terenski-alati-626.py`. Na telefonu nije gledano (kamera poslije dijaloga, stvarni GPS).

### Štampa, Upravljanje projektima, učinak projektanata (v6.2.7)
- **Izvještaji se otvaraju u aplikaciji** (`static/js/izvjestaji.js`, `_openOrDownloadReport`): APK nema drugi prozor, pa su se ranije samo preuzimali kao .html bez štampe. Sad `#rep-ov` (shadow DOM) + „Štampaj / PDF" kroz `AndroidPrint`. `body.rep-on` ostaje dok je pregled otvoren — Android slaže stranice tek kad se otvori sistemski prozor. Koristi ga i analiza nagiba i panel Server.
- `_izv*` je preseljen iz `glavni.js` u isti modul: grafikon po danu (vlaka i doznaka zasebno, različite mjere), poređenje sa prethodnim periodom (drugi RPC, tiho izostane), filter po projektantu/danu/šumariji, sažetak kao tekst, CSV. Stariji odgovor ne smije pregaziti noviji (`_izvSeq`); pomak mjeseca ide od prvog u mjesecu (31.03. − 1).
- **Redoslijed vlaka u izvještajima** ide SAMO kroz `_vlakeStablo` (T1, T1.1, T2, T10). Ranije se krak prepoznavao samo po „T1 - krak 1", pa su T2.1 bili iza T8.
- **Štampa**: ± mjerilo i izbor, „Sve vlake" (zadano kad nema granice odjela), upozorenje kad odjel/vlake ne staju, i mjesto za naslov (`_stpNaslovMm`) — okvir naslova je prekrivao vrh vlake. Uokvirivanje samo kroz `_stpUkadriraj`.
- **Projekti**: kartica nosi dužinu, površinu, gustoću i zadnji rad; brojke su u jednoj kartici, da spisak počne na prvom ekranu.
- Test: `tests/browser/stampa-projekti-izvjestaji-627.py`. Štampa izvještaja na telefonu nije probana.

### Dijeljenje kretanja, Dodaj fajl, Tematska, Referentna karta, Granice (v6.2.8)
- **KMZ uvoz** (`_layerKmzKml`, `local-layer-import.js`): aplikacija je trag sa slikama slala kao `.kmz`, a nije ga mogla otvoriti. Slike se ugrađuju u opis tačke (data URI); kompresovan KMZ traži `DecompressionStream`. Svaki put uvoza ide kroz `_layerFajlKml`. Vrsta (SHP/KML) se određuje iz fajlova, ne iz taba.
- **Dijeljenje kretanja**: podtabovi Dijelim svoje / Pratim druge (`_shareTab`); „Pratim" pokazuje i kolege koje dijele sa mnom (`_sharedLocMarkers[uid].live`) sa udaljenošću. Boje SAMO preko `--field-*` — u dnevnom modu su imena bila nevidljiva.
- **Granice**: `GithubLayers.layers()` uključuje i granice/puteve iz VLASTITOG fajla (po nazivu), pa ih vode isti prekidači; `role()` ostaje samo za fajlove sa servera. U tekstu nema „GitHub"/„repozitorij".
- **Referentna karta**: koraci su kartice (`_rkKorak`, `data-rk` na dijelovima, `data-korak` na prozoru); nova slika vodi na Poravnaj. Novi dio prozora mora nositi `data-rk`.
- **Tematska**: jedan fajl otvara odmah temu; nazivi atributa u `_TEM_NAZIVI`.
- Test: `tests/browser/pet-sekcija-628.py`. Na telefonu nije gledano (izbornik fajlova za .kmz, dva telefona za dijeljenje).

### Redizajn taba Teren (v6.2.9)
- Panel je bio ~2270 px (tri ekrana), sad ~1580: pozicija i šest radnji staju na prvi ekran, a dijeljenje kretanja, projekat po šifri i 3D navođenje su po jedan red u `.trn-ostalo`. Redoslijed pozicija → radnje → sunce → kompas (134,4 px) i uklonjeno „Vozilo"/„Tvoj obilazak" su izričite odluke — ne mijenjati. CSS je samo u `terrain-workspace.css` (učitava se poslije `field-design.css`).
- **Odjel nije pisao**: Teren je gledao samo `graniceOdjeli` (stari popis, kod većine prazan), ne i KML granice. `_trnOdjelNa` pita oba, pamti rezultat do pomaka od 8 m; neučitane granice (`_lijeno`) učita dugme „Pokaži". `GraniceTrazi.na(la, lo, true)` gleda samo slojeve granica.
- `GraniceTrazi.candidates` je `isBoundary` zvao po poligonu (kvadratno) — sad jednom po sloju.
- Podijeli/Kopiraj poziciju: visina ide kroz `_trnNv` (nadmorska), ranije GPS (~45 m više); dijeljenje kroz `AndroidShare.shareText` (WebView nema `navigator.share`). Površina u spisku je u ha, ranije je pisala dužina.
- Test: `tests/browser/teren-629.py`. Na telefonu nije gledano.
- **Uvoz velike karte**: prekinut uvoz na sporom disku (ili ugašen proces) je ostavljao kopiju od ~1,5 GB zauvijek — otkrio CI pad v6.2.8 (zato v6.2.8 nema APK). `_sqlNedovrsene` pamti putanje nepotvrđenih kopija, `_sqlNedovrseneCisti` ih briše pri pokretanju i svakih 5 s dok fajl nije otpušten. Briše samo sa tog spiska i nikad fajl koji koristi sačuvana karta.

### Izmjeri — kompaktne kartice (v6.3.0)
- Odobreno po slici: karta mora ostati vidljiva. Visine (test ih čuva): izbor ~80, mjerenje ~110, tačka ~160, spremanje ~165 px. Novi podatak ne smije dodati red; rijetko korišteno ide iza `⋯` (`#mqm-izgled`).
- `_msrStat` puni dva podatka uz rezultat i traku strmine. Na dodir gumica i „Do križića" prate nišan (`_msrKrizic` na `move`); miš ima svoj tok (`_msrMis`).
- **Nagib se više ne završava sam** poslije druge tačke (kartica se nikad ne bi vidjela); treći dodir premješta drugu tačku. X (`_msrIzlaz`) pita od 3 tačke.
- Poslije Sačuvaj/Preskoči ide na Kartu. Bez aktivnog projekta GJ i odjel dolaze iz granica (`GraniceTrazi.mjesto`); `#mqm-mjesto` piše broj odjela PRVI jer se kraj odsijeca.
- `#msr-quick-meta` se otvara samo kroz `_mqmPrikazi` (`body.mqm-on` krije karticu ispod). Tačka: brzi nazivi `_TACKA_BRZI`, tastatura se na telefonu ne otvara sama.
- Test `tests/browser/izmjeri-630.py` oponaša dodir preko CDP-a — bez toga `@media (hover:hover)` krije „Dodaj" i „Crtaj". Na telefonu nije gledano.

### Tab Vlake — jedan red filtera i otvorena vlaka (v6.3.1)
- Lista je počinjala na 490 od 760 px, sad na ~207 (test: < 230). Zaglavlje pravi `tab-data.js` (`context`), filtere `_vlFilteriRender`; u jednom trenutku važi SAMO jedan filter (`_vlFilterSet`: sve/strme/lager/gps/ceka), pretraga i sort su iza ikona, granica strmine se nudi samo uz „Strme".
- **Nagib je običan broj, bez boja, traka i sličica profila** — izričit zahtjev („biće previše šareno"). Profil je iza dugmeta.
- Brojke i radnje pravi `_vlakaDetaljiHtml` samo za otvorenu vlaku, pa `selI` ponovo crta listu. „Čeka slanje" piše samo tu i kao filter, ne na svakom redu.
- **Ispravljeno**: dodir na drugu vlaku u listi usred snimanja mijenjao je `actI`, pa bi nove GPS tačke ušle u nju. Sad je samo pokazuje na karti; u pauzi i dalje bira vlaku na kojoj se nastavlja. Novi kod koji zove `selI` mora paziti na `recOn`.
- U tabu Vlake snimanje vlake nosi `#rec-status-bar` (pauza, krakovi, povratak na matičnu, završi), pa se `#rec-bar` tu ne prikazuje.
- v6.3.0 nije izgrađen (test `navigation-design-278` je mjerio boje usred prelaza teme; sad čeka da se smire) — sadržaj je u ovom izdanju. Test: `tests/browser/vlake-631.py`. Na telefonu nije gledano.

### Pregled grešaka i brzine (v6.3.2)
- Metod (skripte nisu u repou): AST analiza (acorn) nepostojećih imena, `onclick` funkcija i ID-jeva; automat koji pritisne ~1500 dugmadi u svim ekranima za tri uloge i tokom snimanja (0 grešaka); mjerenje uz CPU 4× sa 80 vlaka × 225 tačaka.
- **`calcL` je bio usko grlo svega** (ista dužina ~10× po prelasku). Pamti rezultat u `calcL.kes` (WeakMap po nizu), a provjera je zbir koordinata sa težinom mjesta, pa hvata i pomak jedne tačke. Uz jedno crtanje liste (`_projektVlakeRender.ceka` u `switchTab`): Projekat 423 → 122 ms, Server 223 → 93 ms.
- **`selI` odbija drugu vlaku dok snimanje teče** (vraća `false`; u pauzi dozvoljava). Kod koji legitimno mijenja vlaku usred snimanja postavlja `actI` PRIJE poziva.
- „Obriši vlake bez projekta" je brisalo SVE vlake, a nudilo se i kad spisak projekata samo nije učitan (bez signala). Sad broji i briše samo one bez `projektId`.
- KML izvoz vlaka: nazivi su bili u `<n>` umjesto `<name>`, boja sa `#`, a fajl je nosio i vlake drugih odjela (`_kmlVlake`).
- Pamćenje izbora pri punoj memoriji ne smije prekinuti radnju (`try` oko `setItem`); dnevnik ide kroz `_localSetKriticno`. `todayStr` je lokalni datum (bio UTC). Test: `tests/browser/pregled-632.py`.

### Desktop alati, Doznaka tab (v6.4.0)
- **Desktop** (`static/js/desktop.js` + kraj `desktop.css`): elementi se prave SAMO kad važi isti media upit kao za `desktop.css`, na telefonu ih nema. Ctrl+K (`stavke`: tabovi, projekti, vlake, granice, stavke Menija, GK/WGS koordinate), tabela vlaka (B; izvor `_projektVlakeRows`, osvježava se kroz omotan `rndList`), statusna traka (`#dsk-st`, zamjenjuje `#nv-badge`), desni klik, prevlačenje fajlova, širina panela (`--pw`, `tvlake_dsk_pw`). Prečice miruju dok je aktivan alat, modal ili polje za unos. Visina dna je `--dno`; novi element pri dnu karte na desktopu je mora uračunati.
- Tab Projekat je na desktopu bio razbijen (dvokolonski grid iz v6.2.0 uz širinu iz `desktop.css`); sad je jedna kolona širine `--pw` kao ostali.
- **Doznaka**: `#doz-panel-detail[data-t]` = `rad|zone|vlake|vise`, dijelovi nose `data-dt`; `dozGoSection(key)` bira tab. Novi dio odjela MORA nositi `data-dt`. Bio je 2689 px, sad Rad staje na jedan ekran. Pokrivenost za listu se pamti u `tvlake_doz_pct` (računa se samo pri otvaranju odjela).
- Testovi: `desktop-640.py`, `doznaka-640.py`. Na telefonu nije gledano.

### Automatsko brisanje praznih projekata uklonjeno (v6.4.1)
- Na zahtjev: projekti se više NE brišu sami poslije 14 dana (bilo samo u v6.4.0). Ne vraćati bez novog zahtjeva. Klijentski kod i migracija `20261222_prazni_projekti.sql` su obrisani.
- `20261223_ukloni_brisanje_praznih.sql` (**ručno u SQL Editoru, samo ako je 20261222 pokrenuta**; inače ne mijenja ništa) vraća arhivirane projekte pa briše funkcije, trigere, arhivu i kolonu `zadnji_rad`. `created_at` ostaje (mogla je postojati ranije). Telefoni na v6.4.0 bez tih funkcija ne brišu ništa. SQL test: `tests/sql/ukloni-brisanje-praznih.sql`.

### Snimanje vlake — boje strana i velika Pauza (v6.4.2)
- Odobreno po slici: u modovima `.rec-mode`/`.paused-mode` donja traka ima redoslijed (CSS `order`) Nazad · L · PAUZA · D · Dvosmjer · Lokacija. Lijevi krak je tirkizan (`--krak-l`), desni ljubičast (`--krak-d`), Pauza žuta i najveća (`--pauza`); u pauzi je Nastavi zelen NA MJESTU Pauze, a Završi desno od njega (dupli dodir ga ne smije pogoditi).
- Iste boje strane: red kraka u kartici (`#rec-parent-row[data-strana]`), L/D u „Snimi vlaku" (`.vpick-krak--l/--d`), dugmad u tabu Vlake. Novo dugme za krak uzima iste varijable.
- Visina ne smije rasti (izričit zahtjev): traka ≤ 63, kartica 78/97/107 px. Pravila su jača od EDITORA jer su to stanja. Trake van snimanja nisu dirane.
- `#ab-loc-wrap` je `static` i u ovim modovima — inače se prozor „Moja lokacija" sklopi na širinu dugmeta (isto kao v6.1.6).
- Test: `tests/browser/snimanje-boje-642.py` (320/360/412, noć/dan, širok font, naziv T14.12.1). Na telefonu nije gledano.

### Explorer brži i mirniji, čitka slova u "Moja lokacija" (v6.4.3)
- **Mutna slova**: prozor je dijete `#action-bar`, a pravila koja mu vraćaju boje i skidaju tamnu sjenu važila su samo uz `.teren-traka`, dakle ne tokom snimanja. Sad važe u svakom modu (`#action-bar:not(#a):not(#b) #ab-loc-popup`). Novo pravilo za dugmad tog prozora pisati tako.
- **Zašto je Explorer kočio** (izmjereno, CPU 4×, kompas 30×/s): svaki otkucaj kompasa je računao raspored cijele stranice, skrivena oznaka lokacije (`.loc-puls`) je pulsirala, a svi canvas slojevi su se brisali i crtali na svaki `moveend`. JS 125 → 35 ms/s, slaganje stranice 17 → 3×/s, dugi zastoji 4,4 → 1,5 s u 5 s.
  - `naSmjer` ne računa češće od `interval()`; `layout()` pamti rezultat (`layDirty`); upis u DOM samo kroz `ui/attr/skrij/css`. Isti upisan atribut ponovo tjera račun stila.
  - `rendPrilagodi` u 3D-u mijenja `_update` canvas renderera: crta se tek kad pomak pojede nacrtani rub (10 %), u gustoći 1,5 (lite 1) umjesto 2. `stop()` vraća original.
  - `moveend` je na 1,5 s, ranije samo poslije 90 px. Okret kompasa klizi do sljedećeg otkucaja (ranije trzaj 4×/s); okret prstima je trenutan.
- **Izgled**: u traci je naziv cilja, GPS i brzina; nagib i reljef su u `#ex-alati` desno ispod trake; cilj ima uspravnu zastavicu (`#ex-cilj`).
- Test: `tests/browser/explorer-643.py`. Na telefonu nije gledano.

### Studio vlaka i desktop — uređivanje i profil (v6.4.4)
- **Čvorište ostaje spojeno**: pomjeranje tačke matične vuče početak kraka koji u njoj počinje (`_vsdVucaTacke`); ranije je krak ostajao odvojen. Umetanje („+" između tačaka, `_vsdUmetni`) pomjera `junctionOnParent` krakova iza. Snimak za Poništi nosi i krakove (`_vsdSnimak`); **svaka nova izmjena geometrije u Studiju ide kroz `_vsdZapamti` PRIJE promjene**. Ctrl+Y / ↪ ponavlja.
- Ručke: samo u prikazu i na ≥ 15 px (`_vsdRuckeIzbor`), krajevi i čvorišta uvijek; crtaju se ponovo na `moveend`, ne dok traje vuča (`_vsdVuce`).
- Uz kursor piše dužina, nagib i ukupno; nagib tek od 20 m (DEM je ~30 m). Bez boja, na zahtjev iz v6.3.1. Pomak miša je na jedan frejm i projektuje samo vlake u blizini.
- Pitanje za sljedeću vlaku iskače samo poslije NOVE vlake, ne poslije nastavka postojeće.
- **Desktop**: uzdužni profil (V, `#dsk-prof`; `--dno` = traka + `--tab-h` + `--prof-h`), desni klik na vlaku, lager dvoklikom u tabeli, zajednički izbor tabele i Studija, prethodni/sljedeći prikaz (Alt ← →). U Studiju lista stoji ispod crtanja.
- **Zamka**: tabela se na prvi klik ponovo crta, pa `dblclick` ne stigne do reda; dvoklik se čita iz `click` (`e.detail === 2`). `ondblclick` iz v6.4.0 zato nije radio.
- Test: `tests/browser/studio-desktop-644.py`. Dodir na „+" nije proban na telefonu.

### EDITOR — više šablona; APK samo za admina (v6.4.5)
- 12 cijelih šablona (`SABLONI`, filter Svi/Tamni/Svijetli) i izbor na šta šablon ide (`DIJELOVI`, `_ed.dio`): sve, trake, gornja, donja, dugmad na karti ili Meni — ostali dijelovi ostaju. 12 šablona za trake i dugmad (`TRAKE_SABLONI`, idu na označene ciljeve; `zaCilj` dugmadima na karti daje podlogu trake) i 12 za Meni (novi rasporedi `velike`, `zbijene`).
- Otvoreni tab: `aktivniStil` ispuna/crta/obris + boja `linija`. **`aktivna` mora ostati čitka kao ispuna**: verzije do v6.4.4 ne znaju za `aktivniStil` i uvijek je koriste kao podlogu. Isto važi za svako novo polje — postavke su zajedničke za sve verzije na telefonima.
- „Popravi" uz upozorenje mijenja slova samo tamo gdje se slabo vide. Test prolazi SVAKI šablon na pravoj karti i mjeri kontrast; novi šablon se dodaje samo u listu.
- **Kanal objave** `android/objava-kanal.txt`: `svi` = redovna objava, `admin` = isti build i testovi, ali APK ide u prerelease `admin-apk` (link `…/releases/download/admin-apk/app-debug.apk`) i telefoni ga ne nude. **Oznaka ne smije imati broj** — `UpdateBridge` iz nje čita brojeve. Prije objave za sve: vratiti `svi` I podići verziju (admin već ima ovu). Web verzija nema kanal, dobijaju je svi.

### Pregled cijelog koda, izbačen višak, novi Debug (v6.4.6)
- **Mapa cjelina**: `docs/MAPA_KODA_2026-12-23.md`; trenutni spisak odjeljaka `node tests/perf/provjera-koda.cjs --mapa`. `glavni.js` namjerno nije fizički podijeljen (redoslijed izvršavanja, bez dobiti u brzini).
- **`tests/perf/provjera-koda.cjs`** (u testovima) parserom traži mrtve funkcije, nedeklarisana imena i `getElementById` bez elementa. Poslije svakog brisanja pokrenuti prvo — goli ostatak imena je `ReferenceError` tek na telefonu. Izbačeno ~115 funkcija, nedostižni prozori, ~45 KB CSS-a.
- **Debug**: `debug-zapis.js` (učitava se PRVI: greške sa mjestom i zadnjih 8 koraka, `tvlake_greske_v1`), `debug-snimak.js` („crna kutija" snimanja, IndexedDB `dendro-snimci`, zadnjih 6; bilježi na svakom telefonu, šalje se samo na dodir), kartice Provjere/Greške/Snimanje/Brzina/Baza. `docs/DEBUG_PROVJERE.md` kaže koju kad gledati.
- **Svaki novi rani izlaz u `_vlakaProcessGpsPoint` mora postaviti `_vlIshod`** — inače Debug kaže da je pozicija upisana. Poslan snimak se pušta kroz sadašnji kod: `tests/perf/ponovi-snimak.py`.
- **Ispravljeno**: upozorenje „čeka se bolji GPS" za trag nije se vidjelo (element ne postoji); sigurnosna kopija se nije mogla vratiti (`vratiKopiju`); visine za analizu nagiba prvo iz preuzetog terena; bijela slova u dnevnom modu; „Stabiliziram GPS" ostajao poslije kraja snimanja.
- Kanal je i dalje `admin`. Na telefonu nije gledano.
- **Obrisano iz repoa (na zahtjev, 2026-12-23)**: Flutter `doznaka/` + `build.yml`, Python server (`main.py`, `geo/`, `static/map.html`, `requirements.txt` i njegovi testovi `tests/test_*.py`), tri neiskorištene slike. Stariji dokumenti ih još spominju; sadržaj je u git historiji do 542b9a2.

### Objava za sve (v6.4.7)
- Kanal je na zahtjev trajno vraćen na `svi`: svako naredno izdanje ide svim telefonima. `admin` samo kad korisnik to izričito traži. v6.4.7 nosi sve iz v6.4.5 i v6.4.6 (te dvije su bile samo za admina); kod aplikacije se u odnosu na v6.4.6 nije mijenjao.

### Korisnici — projekti i vlake jednog projektanta (v6.4.8)
- Admin → Korisnici: dodir na ime ili dugme „Projekti" (`adminKorisnikProjekti`) otvara postojeći prozor Upravljanje projektima sužen na tog korisnika (`_pmKorisnik`); lista, detalj i „Prikaži na karti" su isti kod. Terenski profil i nalog na čekanju nemaju dugme.
- Njegovi projekti = oni koje je napravio + tuđi u kojima ima svoje vlake (`_pmKorisnikProjekti`; vlake se čitaju po 1000 redova). Brojke kartice su za cijeli odjel, pa tuđi/zajednički projekat piše „Od ovog projektanta: n od m". Vidi se samo ono što je poslano na server.
- Bez migracije: RLS adminu već dozvoljava čitanje `projekti` i `vlake`. Test: `tests/browser/korisnik-projekti-648.py`. Na telefonu nije gledano.

### Vlaka dok telefon miruje; nastavak dodirom na vlaku (v6.4.9)
- Teren 23.12.: tražeći signal, aplikacija je upisala vlaku od 76 m, a korisnik se nije pomjerio. Ponovljeno simulacijom (skok pozicije svakih 25 s, ±12 m): staro 57–164 m za 3 min. Skok koji potraje se po samom GPS-u ne razlikuje od hoda.
- **`_kretSudi`** (vlaka i trag) presuđuje uz senzor kretanja (`devicemotion`, `_kret`, prag `_KRET_PRAG` 0,5 m/s²): miruje 5 s = ništa se ne upisuje; dalje nego što se koracima moglo stići = ne upisuje se. Skok preko max(10 m, tačnost) traži stvaran pomak od 8 m sa novog mjesta i bez senzora. Dok korisnik stoji, početak nove vlake se pomjeri kad se signal smiri. Bez senzora, u pozadini i u dopuni iz native bafera ne blokira napamet; trag uz brzinu ≥ 2 m/s (vozilo) preskače. Traka piše „STOJIŠ". **Prag je iz literature i simulacije, na telefonu nepotvrđen** — ako neko hoda a piše „STOJIŠ", snimak iz Debuga ima razlog `miruje`.
- **Dodir na vlaku** (i dok se snima): „▶ Nastavi T1" i krak L/D (`vpNastavi` → `_vlNastaviNa` → `_vlPrebaciNa`). Dalje od vlake nego max(15 m, 2·tačnost) snimanje čeka u pauzi, da hod do nje ne uđe u trasu. Dodir nikad sam ne mijenja vlaku koja se snima. Alati su jedan red od šest dugmadi, visina prozora ista.
- Admin pregled je vlastitu vlaku crtao i kao „vlaka kolege · Projektant" (samo pregled); `_vlMoja` je prepoznaje.
- Test: `tests/browser/miruje-nastavi-649.py`.

### Snimanje od crtane vlake, rupa u površini, štampa bez boje, zaštita istog imena (v6.5.0)
- **Snimanje od crtane vlake**: vlastita je već radila dodirom; dodano je iz Studija („Snimaj na terenu", `_vsdSnimi`, samo dodir), od kolegine (`_vlOdKolege`: njena se ne mijenja, nastavak/krak je MOJA vlaka koja počinje na njoj, bez `junctionOnParent`) i iz drugog projekta (`_vlOdjelAktivan` nudi aktiviranje). Krak tražen daleko od vlake čeka u pauzi (`_vlKrakCeka`), da ne povuče pravu liniju. `_nextKrakNm` preskače i brojeve kolega.
- **Isto ime nije ista vlaka**: slanje bez ID-ja je prepisivalo vlaku istog imena na serveru, a `_applyVlakeRows` je novoj davao ID stare. Sad `_vlakaIstaTrasa` (zajedničke tačke) odlučuje; druga trasa se na serveru preimenuje u „T1 (22-12)" i ostaje. Novi put slanja ide kroz `_vlakaMjestoNaServeru`. Nađeno čitanjem koda; prijava koja je povela istragu bila je projekat kreiran dva puta.
- **Rupa u površini** (skriveno: prozor za spremanje → ⋯ → „Oduzmi rupu", u redu sa bojama): `m.rupe` = niz prstenova, `_msrNeto` oduzima samo dio koji je u poligonu. Dok traje, `_msrPts` je RUPA, a vanjski obris je u `_msrRupa.van` — kod koji piše `m.pts = _msrPts` mora paziti na `_msrRupa`. Svaki prikaz površine sačuvanog mjerenja ide kroz `_msrNeto`.
- **Štampa „Bez boje"** (`_stp.cb`): stilovi `_STP_CB` (debljina i crtice, bijeli omot `vlakaOmot`), a podloga ide kroz SVG filter po pločici (`#stp-cb-filter`; pane nema veličinu pa filter na njemu ne radi), tabela se računa iz izmjerene svjetline pločica. Filter mora biti unutar `#map` jer `@media print` krije ostalo. Datum ispod naslova je uklonjen.
- **Preglednik KML oznaka**: odjel se kuca u samom redu (`_libraryDodijeli`), bez liste; „Na karti" je dodir na tekst reda. „Radi ovdje" je „Aktiviraj projekat".
- Testovi: `izdanje-650.py`, `vlaka-isto-ime.test.js`. Na telefonu i štampaču nije provjereno.

### Nastavi ide od kraja vlake, za krak se bira mjesto (v6.5.1)
- Izričit zahtjev: **vlaka se uvijek nastavlja od KRAJA, a za krak korisnik bira gdje počinje**. „Nastavi vlaku / krak" u izborniku (tražio tačku i vlaci odsijecao ostatak) je uklonjen sa `_nastaviOdTacke`; ne vraćati. Skraćivanje vlake ide kroz Studio.
- L/D iz prozora vlake, izbornika i upisa broja (npr. 1.6) vode na `_vlKrakMjesto`: oznaka na vlaci (dodir ili povlačenje), „Kod mene", „Počni ovdje". Prijedlog: moja pozicija ako stojim na vlaci uz dodirnuto mjesto, inače dodirnuto mjesto, nikad kraj sam od sebe. Dodir se hvata u capture fazi, da vlaka ili KML ne otvore svoj prozor. **L/D u traci dok se već snima ostaje bez pitanja** — krak kreće gdje korisnik stoji.
- **Krak sa kraja vlake je nastajao i bez GPS-a**: `noviKrakStrana` bez pozicije uzima zadnju tačku. Sad `_vlKreni` čeka u pauzi (`_vlKrakCeka`: daleko od početka ili nema svježe pozicije) i bez GPS-a kreće sam kad pozicija stigne na mjestu. `_togRecBegin` briše zaostalo čekanje.
- Test: `tests/browser/krak-mjesto-651.py`. Na telefonu nije gledano.

### Odluke korisnika o vlakama: ručni krak, 50 m, spojena vlaka (v6.5.2)
Odgovori na postavljena pitanja, dakle izričite odluke — ne mijenjati bez novog zahtjeva:
- **Krak nastaje SAMO ručno.** Automatski krak poslije 20 m (v6.2.4) je uklonjen. Kad korisnik poslije povratka siđe sa snimljene vlake, ništa se ne upisuje, a traka piše „NE SNIMA" (`_recUpis` stanje `van`, uz vibraciju).
- **Izbor mjesta za krak nudi samo dio vlake do 50 m od korisnika** (`_VL_MJ_M`, žuto; `_vlMjSuzi`). Bez GPS-a ili dalje od 300 m (kancelarija) bira se po cijeloj vlaci, a kad pozicija stigne izbor se sam suzi. L/D u traci dok se snima kreće odmah gdje korisnik stoji.
- **Nazad na matičnu ostaje u pauzi** dok korisnik ne pritisne Nastavi.
- **Preuzeta tuđa vlaka** ostaje isto ime i zaseban zapis, ali se u spisku projekta, desktop tabeli i izvještajima prikazuje kao jedna (`_vlSpoji`: isto ime, drugi projektant, početak do 15 m od tuđeg kraja; oba imena, zbir dužine). „Rekap po projektantu" i dalje broji svakom njegov dio. Dvije vlake istog imena koje se ne nastavljaju ostaju dvije. Broj vlaka na karticama u Upravljanju projektima dolazi sa servera i broji zapise.
- `_recUpisJavi('')` se zove na svaki prihvaćen fiks, pa novo stanje koje nastaje kasnije u `_vlakaProcessGpsPoint` mora spriječiti to brisanje.
- Na telefonu nije gledano.

### Nema ravne linije pri nastavku i novom kraku (v6.5.3)
- Teren: T5 je dobila ~440 m prave linije. Uzrok (ponovljen na v6.5.2): „Nazad na T5" sa kraja kraka T5.4 pa „Nastavi", a da se korisnik nije vratio do T5. `vratiSeNaRoditelja` nije pamtila mjesto, pa pitanje o udaljenosti nije ni iskočilo; čuvar iz v5.4.2 je liniju samo označio kao prekid i svejedno je upisao.
- **Pravilo: spoj duži od 30 m (`_VL_NASTAVAK_MAX_M`) se ne upisuje.** Čuvar je u `_vlakaProcessGpsPoint` (2a', prva tačka poslije pauze) i vodi u `_vlOdlazakKorak` („NE SNIMA") dok korisnik ne dođe do vlake. Mora ostati PRIJE zadržavanja, jer ono upisuje svoje težište mimo filtera. Izuzetak je oporavak poslije ugašenog procesa (`_recNastavakGap`, do 150 m) i prekid GPS-a usred hoda.
- Pitanje nudi samo ono što ne pravi ravnu liniju; poslije „Nazad" nudi i „Nastavi T5.4" (`_recPauzaMjesto.krak`).
- ⊕ L/D: poslije silaska sa vlake krak nosi stvarni hod od silaska (`_vlOdlazakKorak.s.put`), uz drugu liniju iste vlake pripada njoj, a dalje od 30 m od svih se ne pravi.
- Stare vlake se ne popravljaju (izričito: „samo ubuduće"). Snimanje dok telefon miruje je riješeno u v6.4.9. Test: `tests/browser/nastavak-ravna-653.py`. Na telefonu nije gledano.

### Pregled aplikacije u dva dijela — dio 1: teren i podaci (v6.5.4)
Podjela je za PREGLED, fajlovi nisu cijepani: **1** = snimanje, GPS, spremanje, slanje, prijava, tačke, slike, doznaka, Pošta; **2** = karte, slojevi, izvještaji, štampa, 3D, admin, izgled (nije još pregledan).
- Metod: nasumičan korisnik nad stvarnim kodom. `tests/browser/nasumicno-slanje-654.py [od do koraka]` pravi, mijenja, briše i šalje vlake uz lažni server koji gubi zahtjeve i odgovore, gasi aplikaciju i poslije SVAKOG koraka poredi telefon sa onim što je korisnik uradio. Izmjenu slanja ili `_applyVlakeRows` pustiti i sa više sjemena (npr. `50 126 70`).
- **Trag**: auto-pauza (2 min stajanja) se nije sama nastavljala, pa se s telefonom u džepu gubio sav hod poslije stajanja. Sad se nastavlja sama poslije 15 m (`_tragAutoPauza`); ručna pauza ostaje ručna.
- **Slanje/spremanje**: obrisana vlaka se vraćala dok brisanje čeka slanje, ili iz keša bez ID-a; odgođeni upis je bio po rednom broju pa je poslije brisanja druge upisivao pogrešnu (`_vlakaTajmeriPomjeri` poslije SVAKOG `vlake.splice`); upis bez ID-a je ostajao u redu ispred novijeg; preimenovanje uz izgubljen odgovor je pravilo duplikat ili vječni konflikt (`_ranijeNm`, `_prevPayloads`); keš sa starim imenom je pravio drugu kopiju (traži se prvo po ID-u). Lokalni red sa `_ceka` je noviji od reda za slanje.
- **GPS**: potvrđen nemoguć skok (> 30 m) uz ugašen ekran pomjera početak vlake ili se označi kao prekid.
- **Pošta**: rok preuzimanja/slanja prati veličinu (ranije 30 s za do 3 MB, pa je velika slika na slabom signalu kretala ispočetka); spisak se čita ponovo prije upisa; `tvlake_prim_stigli_v1` sprečava da obrisano stigne opet.
- Kapacitet: vlake su na telefonu u dvije kopije (`LOCAL_VLAKE_KEY`, `_OL.VLAKE`); procjena je do ~1000 vlaka po telefonu. Na telefonu ništa od ovoga nije gledano.

### Pregled aplikacije u dva dijela — dio 2: karte, izvještaji, štampa, admin (v6.5.5)
- **Učinak projektanata nije brojao nove vlake**: server ga je računao iz `dnevni_log`, a dnevnik od v1.9.6 ostaje na telefonu; stari zapisi uz to nose UKUPNU dužinu projekta tog dana, pa je zbir istu vlaku brojao više puta. Migracija **`20261224_ucinak_iz_vlaka.sql` (RUČNO u SQL Editoru)**: `ucinak_projektanata(p_od, p_do)` računa iz `vlake.pts` po vremenu tačke (`t`), nacrtana vlaka ide u dan nastanka (nova kolona `vlake.created_at`); staro ime `izvjestaj_aktivnost` zove novu funkciju, pa i stariji APK dobija tačne brojeve. Bez migracije klijent čita staro i piše „Nove vlake ovdje nisu uračunate". SQL test `tests/sql/ucinak-iz-vlaka.sql`; izmjereno 2,5 s za 1500 vlaka.
- Odgovor servera staje na 1000 redova bez upozorenja: spiskovi vlaka idu kroz `_vlakePreuzmiStranice`, RPC kroz `.range`.
- **`_odjelGranica(naziv, gj)` je jedini put do granice odjela** (stari popis pa `GraniceTrazi.odjel`). Traženje po dijelu naziva je za odjel 10 vraćalo odjel 1, pa su zumiranje, okvir štampe i površina (m/ha) bili od tuđeg odjela. Bez GJ i sa istim brojem u više GJ rezultata NEMA.
- **Brojke odjela** (`_calcTerenStats`, izvještaj projekta) idu nad `_projSveVlake()`, ne samo mojim vlakama. `exportProjektPDF` je isti izvještaj kao u Upravljanju projektima; ranija verzija je izostavljala T1.1.1. `calcElev` čita izglađen profil — sirova GPS visina je davala višestruk uspon, a tačka bez visine se čitala kao 0. Radni dani dolaze iz vremena tačaka (`_radPoDanima`), a dnevnička dužina bez snimka piše „ukupno".
- **MBTiles čiji je `tiles` pogled** (map + images) se učitavao kao prazna karta; čitač ga sad čita (`_slike`). Provjereno poređenjem sa pravim SQLite-om: 11 vrsta karata × 5 veličina stranice.
- Uvoz: KML u windows-1250/UTF-16 (`_layerKmlTekst`) i `gx:Track` iz GPS aplikacija (`_layerGxTrack`).
- „Obriši i dodaj novu" odbija vlaku sa krakovima. Nazivi iz podataka u HTML idu kroz `_escHtml`.
- Metod: nasumični dodiri po svim ekranima (~13 000 koraka, telefon/desktop, dvije uloge) uz traženje NaN/undefined u tekstu. Test: `tests/browser/izvjestaji-odjel-655.py`. Na telefonu i štampaču nije gledano; migracija nije probana na pravoj bazi.

### Izmjeri i fotografija — kartice na karti (v6.5.6)
- Kartice samog mjerenja (v6.3.0) nisu mijenjane, visine su iste. Staro je bilo ono što se otvara dodirom na SAČUVANO: bijeli prozor sa dugmadima od 20 px. Sačuvano mjerenje (`_msrPopupHtml`, `.msrk`) i fotografija (`_fotoPopupHtml`, `.fpk`) sada imaju isti izgled kao popup traga (`.trp`): Pošalji, Vodi me, sporedne radnje. Popup mjerenja uvijek ide kroz `_popupKarta()`, inače ostaje bijel.
- Obim u popupu površine je bio kraći za zadnju stranicu (poligon nije bio zatvoren). Ispuna se mijenja u Uredi → ⋯, klizač iz popupa je uklonjen. Brisanje mjerenja pita kroz `_dlgConfirm`; `#msr-del-confirm` je obrisan.
- **Tačka gdje stojiš** (`msrAddGps`, `#btn-msr-gps`): za obilazak pješice; ne lijepi se na KML, poziciju stariju od 30 s odbija.
- Opis fotografije ostaje naslov IZNAD slike (dogovor iz v5.5.9), slika u kartici je izrezana na 136 px. Preko ekrana: podaci i radnje su u toku ispod slike, brojač gore lijevo. Navođenje do slike/mjerenja ide kroz `_vodiDo`.
- Test: `tests/browser/kartice-karta-656.py`. Na telefonu nije gledano.

### Koordinatni sistem u Meniju, kartica tačke, zlatna boja mjerenja (v6.5.7)
- v6.5.6 nema APK (CI: „+18.0 %" odsječen uz širi font); sadržaj je u ovom izdanju. Kartice na karti provjeriti i sa `SIROK=1` (DejaVu Sans) — neki telefoni imaju širi font.
- **Meni → Izgled → Koordinatni sistem** (`koordSisOtvori`, `tvlake_koord_sistem`): MGI zona 5, MGI zona 6 (zadano), WGS 84. Izričit zahtjev: izbor je SAMO tu, modali se ne opterećuju. Vrijedi za traku na karti, Teren, kartice, kopiranje i desktop. Prikaz koordinata ide kroz `_tackaKoordTxt` (kratko: `_koordKratko`), nikad direktno kroz `wgsToMGI`.
- Kartica tačke ima isti izgled kao trag, mjerenje i fotografija (`.trp`), sa Pošalji (`_tackaPosalji`, KML tačka). Modal nove tačke je bez ikone lijevo, visina ista.
- **Zadana boja mjerenja je svijetlo zlatna `#fcd34d`** (bila tirkizna). Sačuvana mjerenja zadržavaju svoju boju.
- Test: `tests/browser/tacka-657.py`. Na telefonu nije gledano.

### Studio vlaka na desktopu — pokrivenost i alati (v6.5.8)
- Sve je u `static/js/studio-desktop.js` (`StudioD`), Studio ga zove samo kad je `Desktop.aktivan()`; **telefon je nepromijenjen** (test to čuva). Novi desktop alat ide tamo.
- **Pokrivenost odjela**: granica (`_projGranica`) minus `buildBufPoly` svih vlaka, i kolega, uz zajednički `bufRadius`. Račun ide u komadima od 30 ms; stari broj ostaje dok novi ne stigne. „Pokaži" (U) crta nepokrivene dijelove u canvasu bez dodira, „Sljedeći" zumira redom po veličini.
- **Paralelna** (P): `pomakni` izbacuje tačke bliže od zadanog razmaka, pa u krivinama nema petlji; linija se skraćuje na odjel. **Okreni** (R): preslikava `junctionOnParent` i oznaku `gap`; krak se ne okreće.
- **Upis dužine**: brojevi dok se crta, Enter ili klik postavlja tačku na toj dužini u smjeru miša. Preko granice nagiba (`_vlNagibLimit`) linija i natpis uz kursor su crveni.
- Sloj terena upaljen u Studiju gasi se pri zatvaranju. `vlake-studio.py` je sada u CI-ju.
- Test: `tests/browser/studio-desktop-658.py` (pokrivenost poredi sa nezavisnim računom).

### Explorer sa pravim brdima i novi ekran prijave (v6.5.9)
- v6.5.8 nije objavljena (test je u CI-ju čekao fiksnih 100 ms); sadržaj je ovdje.
- **`static/js/explorer-teren.js` (`ExplorerTeren`)**: Explorer crta mrežu visina (Terrarium z12/z13, isti keš kao N.V.) u WebGL-u, sa kartom u tri kružne teksture (nova pločica zamijeni staru na svom mjestu). Leaflet za to vrijeme miruje. Ima isti interfejs kao `camera()`; ta nagnuta ravna karta ostaje rezerva dok se teren priprema, bez visina i bez WebGL-a. Zamjenu vodi `view` u `explorer-navigation.js`.
- Crta se **samo kad se kamera pomjera ili stigne nov podatak** (test broji pozive crtanja u mirovanju). Slab uređaj: rjeđa mreža, do 30 slika/s, niža rezolucija u pokretu. Kraj navigacije vraća memoriju (`dispose`).
- Linije se uzimaju sa karte (`skupiLinije`, svaka sekunda; promijenjena linija ide u malu živu grupu), oznake su kopije Leaflet ikona. Dionica linije se siječe po istim trouglovima kao teren (`visinaNa`), inače tone u brdo.
- ⛰ uključuje/isključuje brda (`tvlake_ex_brda`, zadano uključeno), uvećanje visina zadano 1,5×.
- **Prijava**: svijetla polja, slova ≥ 11,5 px i kontrast ≥ 4,5, ime i prezime u jednom redu; uz tastaturu dugme Prijava staje bez skrolanja. Bez animirane pozadine. Skrivanje loga tokom prijave ostaje (izričit zahtjev).
- Testovi: `explorer-brda-659.py`, `login-659.py`. **Brzina na grafičkom procesoru telefona nije mjerena**: sandbox ga nema.

### Izmjeri — manje u prozorima (v6.6.0)
- v6.5.8 i v6.5.9 nisu objavljene (testovi, ne aplikacija); sadržaj je ovdje. **CI nema Pillow**, a poslije `mouse.move` tipka može stići prije pomaka miša.
- Izričit zahtjev, ne vraćati: kartice mjerenja i tačke su **bez „Vodi me"**, a mjerenje **bez broja tačaka, obima i dugmeta „tačka gdje stojim"**. Do sačuvane tačke se i dalje vodi iz Meni → Vodi me i iz Terena.
- **GJ i odjel se kod novog mjerenja ne popunjavaju sami** (ranije iz aktivnog projekta ili granice ispod mjerenja); polje počinje kao „+ Odjel". Mjerenje i dalje pripada aktivnom projektu (`projektId`).
- **Bez dodira aplikacija radi dalje** (izričit zahtjev, najmanje 30 min): kad se NE snima, a ekran se ugasi ili se otvori druga aplikacija, `GpsService` akcija `cuvaj` drži aplikaciju sat vremena (`CUVAJ_MS`; bez GPS-a i wake lock-a, obavijest „Dendro Map je spremna"), `pusti` je pri povratku. Dijeljenje kretanja (`AndroidGps.radiUPozadini`) radi i s ugašenim ekranom dok se ne isključi. Servis bez snimanja (`!snima`) se gasi kad korisnik zatvori aplikaciju.
- Prekinuto snimanje mlađe od 30 min se bez odgovora nastavlja samo za 15 s (`_crashCheck`).
- **Ispravljeno**: `debug-snimak.js` je omotačem gubio stanje na funkciji (`_addTragPoint.kret`), pa trag nastavljen odmah po pokretanju više nije upisivao nijedan fiks. Omotač mora prenijeti svojstva funkcije.
- Testovi: `bez-dodira-660.py` (40 min, ubrzan sat), `bez-dodira-660.test.js`. Ponašanje pojedinih telefona sa ugašenim ekranom nije provjereno.
- v6.6.1: **Izmjeri → Tačka je bez „Ovdje"** (GPS), klasa `bez-gps` (`addTacka(true)`); iz Moje lokacije i Terena izbor ostaje. Ne vraćati.
- v6.6.1, Meni: prva sekcija je **Karte i slojevi**, zatim Rad na terenu; „Učitaj kartu" (`#menu-ucitaj-kartu`) je puna plava u svim temama i šablonima.
- v6.6.1, Štampa: odjel i GJ su prazni, **odjel je obavezan za naslov** (`#stk-odjel`, u redu sa papirom da prozor ne raste); granica aktivnog projekta služi samo za kadar (`_stp.okv`). Dva prsta i točkić mijenjaju mjerilo u koracima 2 500 (`_stpPinchMjerilo`); + / − i dalje imaju i krupnija mjerila.
- v6.6.2, EDITOR: 8 šablona samo za donju traku (`DONJA_SABLONI`, dodir ne dira gornju traku, kartu ni Meni) i dva nova polja `donja.raspored` / `donja.obojeno`. Raspored važi samo van snimanja (`.teren-traka`); u boji dugmeta Lokacija i dalje prati GPS (crvena/žuta/zelena). Traka ne smije rasti (51 px). Stariji APK ta polja ne zna i pokaže iste boje u starom rasporedu. Zatvoren donji list (`transform` ispod ekrana) ne smije imati sjenu — tamnila je donju traku.
- v6.6.3: v6.6.2 nije objavljena (CI: koordinate u traci na karti odsječene za 2 px uz širi font); šabloni donje trake su ovdje. Na ≤ 379 px se u `#nv-badge` skuplja razmak, ispod 340 px i slova; test mjeri najduže brojeve uz `DejaVu Sans`. Isto mjerenje je našlo da šabloni „glavno" (320 px) i „red" (360 px) prelaze rub dugmeta za 1–3 px; `ui-editor.py` sad ide i sa širokim fontom.
- v6.6.4, **Uvezi vlake** (`impVlakaOpen`) prvo pita: KML fajl ili drugi projekat (`_impKorak`, `#imv-modal[data-k]` = izbor/kml/proj/vlake). Oba puta idu kroz isti `impVlakaConfirm`. Iz projekta je KOPIJA na ime onoga ko uvozi, bez lagera i bez vremena tačaka `t` (inače bi se isti metri u učinku brojali dvaput kao snimljeni); original se ne mijenja. Kad je broj zauzet, cijela porodica dobija novi (T1, T1.2 → T2, T2.2, `_impStablo`). Označen krak označi i svoju vlaku. Nude se samo projekti sa spiska korisnika (vlastiti i gdje je član). Test: `uvoz-projekat-664.py`. Na telefonu nije gledano.
- v6.6.5, **krak vlake koje nema u projektu** (radio je neko van aplikacije): upis `3.6` pita (`_vlBezMaticne`) i snima krak bez T3; prazna T3 se više ne pravi (starija se ukloni, jer je blokirala uvoz T3). Spajanje je po broju, pri uvozu KML-a (`_impVeze`/`_impSpoj`): polje „Ko je radio" ide u `projektant_ime`, zauzet broj krak zadržava i traži ručnu izmjenu, snimljene linije se ne mijenjaju (razmak ostaje, preko 30 m upozorenje). Krak bez vlake među mojima se do sada NIJE vidio u tabu Vlake (ni krak snimljen od kolegine vlake) — `korijeni` u `rndList`. `_vlakeStablo` stavlja krak uz vlaku i kad su od različitih projektanata. „Učinak projektanata" i dalje broji po nalogu koji šalje, dakle uvezene metre onome ko ih je uvezao. Test: `krak-bez-vlake-665.py`. Na telefonu nije gledano.
- v6.6.6, **vlake u nadzoru („Prikaži na karti" / Aktivni odjeli)**: taj prikaz je imao svoju tanku svijetloplavu liniju bez obruba i gubio se na topo karti. Sad vlaka 5 px ljubičasta sa bijelim obrubom, krak 3,4 px žut sa crnim (`_pmLinStil`, tanje pri udaljavanju), broj na naljepnici u boji linije, lageri. Boje su namjerno stalne (ne iz Stila vlaka): tih boja nema na topo karti ni na satelitu. Sloj je pane `vlakePregled`, bez dodira, i ne sakriva se iza 1:25 000. Vlake kolega u aktivnom projektu su pune neprozirnosti, a admin ondje sad vidi i brojeve. Test: `pregled-vlaka-666.py`. Na telefonu nije gledano.
- v6.6.7 (nosi i v6.6.6), **Nacrtaj vlake – desktop**: Studio ima svoj obojen red u Projektu (`#pd-studio-btn`, ispod Snimi vlaku / Izvještaj; „Crtaj" je uklonjen). Prozor se vuče za zaglavlje (`_vsdVuciPanel`, mjesto po uređaju `tvlake_vsd_poz_v1_d|t`, dvoklik ga vraća), „—" ili H ga sakrije na traku sa ↩ / Završi / Prikaži (`_vsdSkr`), oboje i na telefonu. Kadriranje pored panela ide SAMO kroz `_vsdRazmak()` (panel više nije uvijek lijevo). Načini crtanja samo na desktopu (`studio-desktop.js`): **Po nagibu** (T) traži najkraću trasu do miša ispod zadanog nagiba (`trasa`, A* nad DEM-om, kazna za oštre lomove; kad trase nema, to piše), **Slobodna ruka** (S). Cijela trasa ili potez je jedan korak za Poništi. DEM je ~30 m, pa je trasa procjena. Test: `studio-desktop-667.py`.
- v6.6.8, **lageri**: jedan prozor za sve (`_lagerUredi` → `_showLagerDlg`; popup vlake, tab Vlake, Studio, desni klik). Lager kraka je na njegovom KRAJU i sam uključuje „Završava na putu"; vlaci je na početku, a „＋ Dodaj lager na drugom kraju" daje drugi na njenom kraju. Drugi se čuva u `lagerPt.l2` (jsonb `lager_pt`, bez migracije); `a:1` znači da položaj prvog NIJE ručni (`la/lo` su tu za starije verzije). Zato **`v.lagerPt` pisati samo kroz `_lagPtNovo`**, čitati kao položaj samo bez `a`, a broj prikazivati kroz `_lagTxt`. Uz lager na oba kraja krak ide bližem putu. **Paralelna vlaka je izbačena, automatski krakovi se ne rade** (izričito, ne vraćati). Test: `lager-668.py`. Na telefonu nije gledano.
- v6.6.9, **dužina kraka = krak + vlaka do mjesta gdje krak kreće** (izričito pravilo; `_vlDoLagera`, spoj se traži na LINIJI, `_duzDoSpoja`). Tako piše u tabu Vlake, prozoru vlake, Projektu, izvještajima („do lagera") i Wordu. Krak sa svojim lagerom na kraju računa se sam. Mreža (km, m/ha), učinak i zaglavlja ostaju zbir stvarnih dužina — ne sabirati `uk`.
- v6.6.9, **Projekat → Više → Dužina vlaka (Word)** (`vlake-word.js`): popunjava `static/doc/vlake-obrazac.docx` (zip BEZ kompresije, oznake `{{…}}`; pravljen od firminog fajla, bez ličnih podataka). Zona I/II/III se bira po vlaci (`tvlake_transportne_zone_v1`), krak prati svoju vlaku; svaka zona je svoja strana. Novi obrazac mora ostati nekompresovan. Logo u zaglavlju je za Bosansku Krupu. Test: `word-669.py`.
- v6.6.9, **štampa**: vlaka 1,6 px „5 2.5", krak 1,2 px „2.5 2" (mjereno za 1:10 000), tanak bijeli omot; u boji ista boja potamnjena (`_stpTamna`), da se na zelenoj podlozi vidi i da ne liči na granicu odjela.
- v6.7.0, **mjerenje snimljenih vlaka** (simulacija: poznata trasa + GPS šum koji polako pliva; `tests/browser/mjerenje-vlaka-670.py`): (1) uz ±8–14 m linija je krivudala, pa je vlaka bila 5–29 % duža. `_vlIzgladi` pri Završi pomjera tačke lošije od 6 m na prosjek susjeda (2·S − S², običan prosjek siječe okuke); početak, kraj, spojevi i prekidi ostaju. Dužina uživo je zato i dalje veća nego poslije Završi. (2) Jedan trzaj GPS-a unazad ili druga strana okuke čitali su se kao povratak, pa se ostatak vlake nije snimao (3 % ravnih vlaka uz ±14 m): „NE SNIMA" traži stvaran povratak (`iza` > max(12, 1,5·tačnost)), a hod uz raniji dio čuva se u `_vlRetrace.okuka` dok se ne vidi šta je. **Okuka uža od ~14 m uz lošiji signal i dalje zna stati.** (3) `dst` je po elipsoidu; svi računi dužine idu kroz njega. (4) `_distToMainRoad` bira vlaku na kojoj krak stvarno počinje, sabira i dio kolege i prepoznaje obrnuto snimljen krak. Dužine su vodoravne (kao na karti). Stare vlake se ne mijenjaju.
- v6.7.0, Projekat: dugme „Izvještaj" je uklonjeno (izričito; izvještaj odjela je u Meniju), a podtabovi imaju svaki svoju boju (`--pt`, `.pr-tabovi`).
- v6.7.0, **ravne linije pri snimanju vlake** (izričito traženo dvaput; dva nezavisna testa: `ravne-linije-670.py` nad kodom i `snimanje-uredjaj-670.py` kroz dugmad i lažni GPS uređaj):
  - **Vlaka se snima tek kad se signal smiri** (izričit zahtjev, samo vlake; `_vlSig`, `_vlSigMiran`: 8 fikseva ≤ 12 m bez zanošenja, poslije 30 s ≤ 20 m). „Stani, čekam dobar GPS", poslije 20 s „Počni ipak"; miran GPS kreće odmah; oporavak ugašene aplikacije NE čeka. Trag i doznaka su nepromijenjeni.
  - **Bijeg GPS-a: ostrva** (`_vlOtKorak`, `_vlOtociNiz`, `_vlOtSlozi`). Filter koji odlučuje odmah ne može znati koje je mjesto pravo (probano sa čekanjem povratka: gubio je do pola vlake). Snimak se dijeli na mirne dijelove između pomaka bržih od hoda, a u vlaci ostaje najduži niz koji se mogao prehodati; ostala ostrva se čuvaju pa se vlaka po potrebi složi ponovo. Stajanje ostrvu ne diže vrijednost. Niz počinje iznova na početku, u pauzi i na kraku (`_kfReset`, `_vlOtReset(true)` = krak, sidro); `_kfReset(true)` = samo ponovo pokrenut GPS, niz ostaje.
  - `_vlakaProcessGpsPoint` je provjera, `_vlakaUpisiFiks` je upis (njega zove i slaganje). Testovi: `_vlSig=null` poslije `togRec`, a vrijeme fikseva mora teći.
  - Kroz sučelje, prije → poslije: bijeg 23/30 → 1/30 snimaka sa krivom linijom, dužina 54 % → 100 %; loša pozicija poslije prekida 8/30 → 1/30. **Ne može se prepoznati**: bijeg brzinom hoda uz navodno dobru tačnost.
  - Treća provjera (`zivot-snimanja-670.py`: ispravan GPS, pravo gašenje aplikacije, gleda se nacrtano na karti): isprekidana crta od vlake/mjesta pauze do korisnika bila je ravna i do 450 m i izgledala kao snimljena vlaka — crta se samo do 25/30 m i nikad dok GPS luta. Snimak za oporavak se piše i pri SVAKOJ promjeni vlake koja se snima (krak, nazad); inače ugašena aplikacija nastavlja na pogrešnoj.
  - **Pravi uzrok sa terena** (nađen trećom provjerom, uz ispravan GPS): u stanju „NE SNIMA" traka savjetuje ⊕, a ⊕ dalje od 30 m se odbije („Predaleko si") i pri tom je brisao `_vlOdlazakKorak.s`, pa je sljedeći fiks upisan kao ravna linija od kraja stare vlake (251–455 m). Stanje se sada vraća, a u `_vlakaUpisiFiks` je **zadnja brana**: spoj duži od 30 m koji se od zadnje pozicije nije mogao prehodati ne upisuje se, bez obzira šta je prethodilo. Novi rani izlaz iz radnje usred snimanja ne smije za sobom ostaviti obrisano stanje.
- v6.7.1, **cijeli radni dan** (korisnik: 4–5 h dnevno, puno pauza, silaženje s vlake da se nađe rješenje, pozivi i druge aplikacije). Test `radni-dan-671.py` (5 h, ekran uglavnom ugašen): nema ravnih linija ni usporavanja, ali se poslije silaska bez pauze ulazilo u „NE SNIMA" i ostatak hoda se bacao (sačuvano 40–97 %). Sad se taj hod čuva (`_vlNeup`, sam se NIKAD ne upisuje): nastavlja se i preko pauze, preživi ugašenu aplikaciju (`neup`, `van` u snimku), preuzme ga ⊕, a na kraju ga „Snimanje završeno" nudi kao krak (krenuo dalje od 30 m = kao zasebna vlaka). Kod koji gasi `_vlOdlazakKorak.s` prvo zove `_vlNeupSpremi()`. Obavijest telefona piše „NE SNIMA". Ponuda važi do sljedećeg snimanja.
- v6.7.2, **Izvještaj snimanja vlaka** (`static/js/izvjestaj-snimanja.js`, Meni → Rad na terenu, projektant i admin; terenski profil nema): na kraju dana jedan dodir šalje cijeli dan svim adminima u Poštu. **Migracija `20261225_izvjestaj_snimanja.sql` RUČNO u SQL Editoru**; bez nje „Kao fajl" (Viber). Bez signala čeka i ode sam, bez dodira se ne šalje ništa. Dan od 5 h je oko 350 KB (KML sa crtežom + gzip zapis; pozicije se NE zaokružuju ispod 7 decimala, inače ponavljanje skrene). `debug-snimak.js` zato čuva 3 dana (ranije samo 6 snimanja) i bilježi dodire: krak, odbijen krak, nazad, prelazak na vlaku, NE SNIMA, senzor kretanja i zadnjih 8 fikseva — novo dugme koje mijenja vlaku tokom snimanja mora dobiti svoj `omot` u `zakaci()`, inače se dan ne može ponoviti. `tests/perf/ponovi-snimak.py izvjestaj.kml` pušta dan kroz sadašnji kod i pravi KML ispravljenih vlaka. Test: `izvjestaj-snimanja-672.py`. Na telefonu nije gledano.
- v6.7.4 (v6.7.3 nije objavljena: povlačenje odmah poslije drugog s istog mjesta čitalo se kao dvoklik), **3D teren, zum na izabrano mjesto**: dva prsta, točkić i dvostruki dodir prilaze tački koju korisnik pokaže i ona ostaje pod prstom (`okoTacke`, `stavi`; ranije je zum išao u sredinu područja, a najbliži pogled bio 5 % njegove veličine — sada 60 m). Prije svake geste cilj kamere klizne na teren u sredini ekrana (`ciljNaTlo`), pa i okret ide oko onoga što se gleda. **Dvostruki dodir više ne vraća na početak** (to rade ⟲ i R). Svaka nova gesta ide kroz `kamera()`/`zrak()`, ne kroz `st.m` zadnje nacrtane slike. Test: `teren3d-zum-673.py`. Na telefonu nije gledano.
- v6.7.5, **projekat nestao drugi dan na terenu**: prijava istekne preko noći, na slabom signalu se ne obnovi, pa Supabase pošalje upit kao neprijavljen i server vrati PRAZNO bez greške. Time su prepisani sačuvani projekti (i vlake, dnevnik, odjeli) i skinut aktivni odjel. Sad `_netBezPrijave` u vratima transporta takav upit obara kao mrežu, pa važi telefon; izuzeti su samo pozivi prije prijave (`get_login_email`, `ime_zauzeto`) — nov poziv bez prijave mora u taj spisak. Sačuvani projekti i vlake se prikažu prije servera (`_projektiIzKesa`, `_vlakeLokalno`). Istekla prijava se obnavlja sama (token, pa zapamćen PIN), a „Pošalji na server" inače traži PIN. Test: `projekat-drugi-dan-675.py`.
- v6.7.5, **Studio na desktopu uređuje snimljene vlake** (`studio-desktop.js`): klik na tačku, Shift+klik bira dio, Del briše, G ugladi (cijelu ili dio, pregled prije primjene), Ctrl+Z vraća. Tačka spoja kraka se ne briše i ne pomjera. Vlaka sa servera nema `junctionOnParent`; `_vsdSelect` ga izračuna. Telefon je isti. Test: `studio-uredi-675.py`.
- v6.7.6, **server**: migracija `20261226_server_zastita.sql` (**RUČNO u SQL Editoru**) oduzima ulozi `anon` sve tabele i funkcije osim `get_login_email`/`ime_zauzeto`; neprijavljen upit tako dobija grešku umjesto praznog spiska, pa i APK ≤ 6.7.4 zadrži projekte. **`REVOKE … FROM PUBLIC` na Supabase-u NIJE dovoljno**: prava se posebno daju ulogama `anon` i `authenticated`, pa ih svaka nova migracija mora oduzeti od `anon`, a pomoćnu funkciju (`_ime`) i od `authenticated`. `supabase/provjera_servera.sql` samo čita i javlja koja migracija fali ili je starija (poredi i sadržaj funkcija). `tests/sql/sve-migracije.sh` (CI) pušta sve migracije u praznu bazu; poslije nove migracije sa funkcijom pokrenuti ga sa `--upisi`. Ponovo pokrenuta stara migracija (20260611, 20260713) skida pravilo `zzz_odobren`. Repozitorij je JAVAN: PIN, ključ ni e-mail ne idu u migraciju.
- v6.7.6, **isti odjel u više projekata**: „Uvezi vlake" → drugi projekat ima **Premjesti** (isti zapis, sa krakovima, lagerom i vremenom; zadano kad je isti odjel) i Napravi kopiju. Samo svoje vlake (RLS). `renameVlaka(i, nm, pid)` mijenja i projekat; neposlana vlaka nosi `_ranijeMj` u redu. **Projekat se briše samo kroz `_projBrisanjeProvjera`**: server briše kaskadno, a premještena vlaka je tamo u starom projektu dok se ne pošalje. Test: `spajanje-projekata-676.py`.
- **Server, 2026-12-25**: korisnik je pokrenuo `supabase/pokreni_na_serveru_2026-12-25.sql` (20260911, 20261009, 20261224–20261227) i `provjera_servera.sql` javlja da je sve u redu. Za više migracija odjednom praviti takav jedan fajl. Telegram obavještenja su izbačena na zahtjev (tokeni u `app_secrets`, brišu se ručno).
- v6.7.7, **uvezene vlake se vide na karti, a ne u spisku**: karta crta moje vlake iz SVIH projekata, spiskovi samo iz aktivnog. „Premjesti" nije aktivirao ciljni projekat, a Projekat je pokazivao samo prvih 8 redova. Svaki uvoz sad ide kroz `_impAktiviraj`; prazan tab Vlake kaže u kojem su projektu vlake sa karte.
- v6.7.7, **Studio → podtab Uredi** (`static/js/studio-uredi.js`, `StudioU`; telefon i desktop, izričit zahtjev). Ulazi: Projekat → Uredi, „Uredi" u prozoru vlake (`vpEdit`), podtab. Geometrija se mijenja samo kroz `_vsdZamijeni` nad nizom iz `_vsdSpojevi` (spoj kraka ostaje na vlaci). Podijeli i Spoji mijenjaju više vlaka pa se NE vraćaju (historija se prazni) i zato pitaju. Naziv se mijenja kroz `_vlPreimenujStablo` (krakovi ga prate). Dok je nešto izabrano panel je nizak; ne vraćati „Cijela vlaka" u to stanje. Test: `uredi-vlake-677.py`. Na telefonu nije gledano.
- v6.7.8, **vlake kolega u podtabu Uredi** (`static/js/tudje-vlake.js`, `TudjeVlake`): spisak u Projektu je pokazivao i vlake kolega, a „Uredi" samo moje, bez objašnjenja. Izričita odluka: tuđu vlaku ispravlja samo **vlasnik projekta i admin**; autor (i metri u učinku) ostaje, a Obriši / Podijeli / Spoji ima samo autor. Dok je Studio otvoren vlake kolega su u `vlake[]` sa oznakom `_tudja` (`uzmi`/`vrati`); kod koji od `vlake` pravi „moje" podatke (upis, slanje, dnevnik) mora ih preskočiti. Upis ide operacijom `uredi_vlaku` → RPC `uredi_vlaku_projekta` sa verzijom od koje se krenulo; novija autorova verzija se nikad ne prepisuje. **Migracija `20261228_uredi_vlaku_projekta.sql` RUČNO u SQL Editoru**; bez nje ispravka čeka u redu. Ako autor istu vlaku mijenja bez signala, njegova izmjena poslije bude konflikt. Test: `tudje-vlake-678.py`, `tests/sql/uredi-vlaku.sql`. Na telefonu nije gledano.
- v6.8.0, **admin prikaže odjele u Korisnicima, a tab Projekat prazan** (dva projekta istog odjela 14): kvačica u „Aktivni odjeli" i „Prikaži na karti" crtaju samo pregled na karti i ne mijenjaju aktivni projekat. Sad tab Projekat otvara i aktivira zadnji prikazani (`_pmZadnji`, `_pmPreuzmi`), a kad ih je više, `#proj-na-karti` prebacuje među njima i piše vlasnika. Skidanje kvačice aktivnom ga i deaktivira; `_pmKartaUskladi` pazi da se aktivni ne crta dvaput. Projekat otvoren bez aktiviranja preuzima vlake u memoriju (`_projVlakePreuzmi`); „nema veze" i „nema vlaka" su različite poruke. Vlake snimljene na adminov nalog su bile na karti, a izostavljene iz spiska (`_projektVlakeRows`), jer admin nema vlastitih u `vlake[]`. Test: `admin-projekat-679.py`. Na telefonu nije gledano.
- v6.7.9, **PWA identitet**: `manifest.json` `id` je `/US-SUME/` i ne mijenja se. ID se računa od KORIJENA domene `pogonboskrupa.github.io`, pa su `/`, `./` i `.` isti za sve aplikacije tamo: preglednik je Dendro Map i drugu aplikaciju vidio kao jednu. Promjena ID-a = nova aplikacija (ponovna instalacija). Test `manifest-id-679.test.js`.
- v6.8.0, **Uredi vlake, jednostavnije** (izričit zahtjev: klik na tačku i pomjeranje, Delete briše). Uzrok: GPS vlaka ima stotine tačaka, a vidljiva je svaka na ~30 px, pa je povlačenje pravilo šiljak, a brisanje se nije ni vidjelo. Sad jednoj tački pripada dio do susjednih VIDLJIVIH (`_vsdRaspon`, žuto na karti): skrivene idu za njom ili se brišu s njom; zumiranjem se dio smanjuje. Povučena tačka ostaje izabrana, Delete poslije brisanja prelazi na sljedeću, a bez izabrane tačke Delete u podtabu Uredi ne briše vlaku. Na desktopu `hvataljka` hvata liniju bilo gdje. Rijetke radnje su pod „Više”. Raspored tačaka ne smije zavisiti od izbora (klik bi ih premještao). Testovi: `studio-uredi-675.py`, `uredi-vlake-677.py`. Na telefonu nije gledano.
- v6.8.1, **dugmad na karti** (odobreno po slici): strelica `#tb-btn` uz gornje trake sakriva i dugmad ispod sebe (karte, omiljene, folder, tačka statusa); `+`/`−` ostaju. Dugme za karte je sličica karte ili satelita (`::before`, klasa `.sat` prati sloj na karti — `_slojSlicica`); ikone koje `setLayer` upisuje u dugme su skrivene. Na telefonu nije gledano.
- v6.8.2, **Korisnici: „Server nije odgovorio" pri prvom ulasku**: spisak je imao vlastiti rok od 8 s bez ponavljanja, a prvi upit (veza, obnova prijave, server) zna trajati duže; sam upit je na lokalnoj bazi 1–2 ms i uz 3000 vlaka. Sad `_adminPozovi`: rok vodi transport, mrežni pad se ponovi jednom, spor ili pao upit ide u Debug (`net-korisnici`, sa trajanjem), statistika kreće tek poslije spiska. Tačan spori dio na pravom serveru nije izmjeren — ako se ponovi, pročitati taj zapis. **EDITOR → Trake i dugmad → Dugmad na karti**: šest izgleda tri dugmeta (`static/js/ui-dugmad.js`, polje `karta.stil`; zadano ostaje staro). Izgled ima svoje boje, šablon boja ga ne poništava, cijeli šablon ga vraća na zadano; dnevni mod samo uz „Primijeni i u dnevnom modu"; stariji APK polje ne zna. Testovi: `korisnici-spor-682.py`, `ui-dugmad-682.py`. Na telefonu nije gledano.
- v6.8.3, **prvi odlazak u Korisnike ujutro** (pravi uzrok; v6.8.2 je riješila samo spor odgovor): prijava istekne preko noći, a `onAuthStateChange` je čekao upite serveru dok Supabase drži bravu nad prijavom, pa su svi upiti stajali duže od 45 s. **U tom događaju se nikad ne smije čekati poziv `sb`** — posao ide kroz `setTimeout 0` (`_authDogadjaj`). PIN se traži tek kad server prijavu stvarno odbije (`_prijavaStanje`: 'ima' | 'nema' | 'mreza'), ne kad obnova traje. Poslije jednog pada biblioteka 60 s ne pokušava ponovo (`lastRefreshFailure`), pa ga `_prijavaPonovo` briše prije svakog pokušaja; važi za sve što zove `_sesijaPinom`. Test: `korisnici-prijava-683.py` (stvarna Supabase biblioteka). Na telefonu nije gledano.
- v6.8.3, **admin briše projekat**: kanta na kartici u Upravljanju projektima i dugme u detaljima (`_pmObrisi`). **Migracija `20261229_admin_brise_projekat.sql` RUČNO u SQL Editoru.** Sve vlake projekta se brišu trajno, i kolegine; pitanje navodi koliko ih je i čije su, a server odbija brisanje ako se broj u međuvremenu promijenio. Vlake koje projektant još nije poslao ostaju na njegovom telefonu, ali se u taj projekat više ne mogu poslati. Test: `admin-brise-projekat-683.py`, `tests/sql/admin-brise-projekat.sql`.
- v6.8.3, **EDITOR → Dugmad na karti**: isti šest izgleda, nacrtani ponovo; strelica i + / − sad prate izabrani izgled, a „Jedna traka" je jedan panel. „Zadano" je nepromijenjeno.
- v6.8.4, **veličina dugmadi na karti**: šest izgleda je bilo 46–54 px, sad 40–47 kao stara dugmad (`UiDugmad.MJERA`), a EDITOR → Dugmad na karti ima klizač „Veličina dugmadi" 60–120 % (`karta.velicina`, CSS `zoom` na `#map-layer-btns` i `#map-zoom-btns`, pa se smanjuju i crtež i razmaci). Promijenjena samo veličina ne mijenja izgled (`samoVelicina`) i važi u obje teme; šabloni boja je ne diraju, „Zadano" je vraća. Test: `ui-dugmad-682.py`. Na telefonu nije gledano.
- v6.8.5, **štampa odjela sa vlakama**: boja vlake se u štampi samo potamnjivala, pa je žuta postajala smeđa kao izohipse, a tanke crtice su ličile na šumske puteve. Sad `_STP_RUTA`: vlaka puna 2,6 px, krak isprekidan 1,8 px, oboje `#b3006b` sa bijelim omotom, isto za sve projektante (te boje nema na topo karti); mijenja se u Uredi → Izgled linija. Podloga je zadano svjetlija (`stampa-pod`, izbor u Uredi). Nazive, lagere i traku granice odjela crta `static/js/stampa-oznake.js` (SVG, samo u štampi; oznake sa karte se tada skrivaju): raspored je zajednički, ništa se ne preklapa, dva lagera na istom placu dijele simbol, a broj koji ne stane piše u traci umjesto da se nacrta preko drugog. Ručno pomjeren broj ostaje gdje jeste. Sačuvana legenda dobija vlaku, krak i lager kad su na karti (`legBez` = šta je korisnik isključio). U štampu ulaze i vlake prikazane iz nadzora. Na računaru su linije dvostruke gustoće (`L.Browser.retina` samo dok traje pregled).
- v6.8.5, **Uredi vlake**: svako stanje je naslov, radnje u pločicama, pa **zeleno dugme za kraj desno** (Gotovo / Primijeni / Završi uređivanje). Dok je nešto izabrano, kartice Studija se skrivaju (`vsd-rad`), pa je prozor niži nego ranije. Podtab Uredi ima svoje zaglavlje vlake, `.vsd-cur` se tu ne crta. **„Uredi" sa karte ne pomjera kartu ni zum** (`vlakeStudioOpen(true)`); zumira se samo kad se vlaka uopšte ne vidi. Testovi: `stampa-oznake.test.js`, `stampa-oznake-685.py`, `uredi-vlake-677.py`. Na telefonu i štampaču nije gledano.
- v6.8.6, **brisanje vlake u podtabu Uredi** (izričit zahtjev: kao standardno brisanje). Dugme „Obriši vlaku" je uvijek vidljivo uz „Završi uređivanje" (bilo pod „Više"), a vlaka sa krakovima se sad može obrisati i ovdje. Sva brisanja vlake idu kroz isti prozor `dlV` → `_delConfirm` (upis naziva); on navodi koji krakovi ostaju. Tuđu vlaku i dalje briše samo autor, a Delete bez izabrane tačke ne briše vlaku. Red za kraj je na telefonu zalijepljen za dno prozora. Test: `uredi-vlake-677.py`. Na telefonu nije gledano.
- v6.8.7, **snimanje traga i vlake, četvrta provjera** (simulacije: lažni GPS uređaj kroz dugmad; nije mjereno na telefonu):
  - **Trag nije imao zaštitu od bijega GPS-a** (vlaka ima ostrva od v6.7.0): svaki bijeg ili skok ostavljao je krak tamo i nazad (12 od 12 tragova, dužina do 207 %). Sad `_tragOtKorak`/`_tragOtSlozi` nad istim `_vlOtociNiz`; brzina ≥ 2 m/s koju javi GPS, ili brz pomak duži od 25 s, je vozilo i upisuje se. Novi kod koji mijenja `_tragPts` mimo upisa zove `_tragOtReset()`. Uz ±9–14 m trag se pri Završi gladi istim `_vlIzgladi` (+24 % → +4 %).
  - Trag koristi vrijeme MJERENJA fiksa, ne isporuke (grupa zakašnjelih fikseva je izgledala kao skok).
  - **Trag je znao ostati u auto-pauzi do kraja dana**: omotač za mjerenje brzine (`_perfOmotan`) nije prenosio svojstva funkcije (`_addTragPoint.auto`). Svaki omotač mora `Object.assign(w, f)`.
  - Vlaka: ravna linija do 530 m kad GPS pobjegne dok piše NE SNIMA (`_vlOtSlozi` je brisao `_vlOdlazakKorak.s`; sad ostaje ako je `S.od` prije lošeg ostrva); zaleđena pozicija dok se hoda je gasila snimanje (`_vlOtOd`); „povratak" koji je napravio bijeg se poništava (`_vlRetrace.od`).
  - Prava linija ostaje samo gdje GPS-a nije bilo, i u tragu između mjesta pauze i mjesta nastavka. Testovi: `trag-snimanje-687.py`, `snimanje-uredjaj-670.py` (način f), `radni-dan-671.py` (dan 40).
- v6.8.8, **novi projekat i Vodi me**. Novi projekat se šalje sam čim ima veze, sada i na SLABOM signalu (`_mrezaProbaj` tamo uvijek odbija, pa je čekao): najviše jednom u 30 s, samo upis projekta; vlake i dalje čekaju ručno slanje. **Površina iz poligona** (`npPovrsinaIzPoligona`, isto u „Podaci odjela"): izbor jednog ili više odsjeka preko `DoznakaProjectBoundary.startForReport` (`dugme` = natpis potvrde), upisuje se površina spojene granice; odjel i GJ se ne popunjavaju iz poligona. **Vodi me**: projekti se NE nude ni bez upita ni u pretrazi (izričito, ne vraćati); prvo dugme je dodir na kartu, pa **Koordinate** u sistemu iz Meni → Koordinatni sistem (`VodiMe.koordinate`; zalijepljen par popuni oba polja, pogrešna zona se odbije uz poruku). Broj odjela se i dalje nalazi u preuzetim granicama. Test: `projekat-vodi-688.py`. Na telefonu nije gledano.
- v6.8.9, **štampa „Bez boje"** (odobreno po slici, izričito): vlaka i krak su ISTA tanka puna crna linija (`_STP_CB`, 1,5 px; razlikuje ih veličina broja), granica odjela je deblja isprekidana i jedina takva crna linija, brojevi su bez pločice, okolina odjela izblijeđena, granice susjednih odjela i kamionski put sivi, u legendi jedan red „Vlaka i krak". Štampa u boji je ostala ista. **Granica odjela** se za štampu traži samo kroz `_stpGranica()`: polje Odjel često nosi i GJ („81 Risovac Krups"), pa se poslije tačnog naziva uzima broj, a kad je broj u više GJ odlučuje gdje leže vlake (`GraniceTrazi.odjelNa`). Velike granice se učitaju pri otvaranju štampe (`_stpGraniceUcitaj`). Odjel prikazan iz nadzora se sam uokviri. Bez preuzetih granica nema ni istaknute granice, vidi se samo ona sa karte. Test: `stampa-oznake-685.py`. Na štampaču nije gledano.
- v6.9.0, **Doznaka: „Predloži plan rada"** (tab Rad). `plan-kretanja.js` je čist račun (Worker, bez turfa): polje čiji je porast svuda ~1 m po metru i okrenut uz padinu, pa njegove linije idu kao izohipse, a razmak ostaje jednak širini pojasa (same izohipse se na blagom razmaknu); uz donju granicu se povija prema njoj. Pravila korisnika: od najniže granice, od granice do granice, pojas se rijetko prekida — razmak do 60 m se pređe, prekida samo prestrmo ili linija koju korisnik nacrta („Podijeli": put, potok, greben; prvo cijela jedna strana). `doznaka-kretanje.js`: kartica na karti (promjena se vidi odmah), napredak iz snimljenih pojaseva (≥ 65 % linije) ili ručno, čuva se po odjelu u IndexedDB, „Pošalji ekipi" kao KML. Vrijeme piše samo iz vlastitog snimljenog tempa. Visine z13/14/12, bez njih plana nema. „Projekcija trajanja" (Više) je drugo: koliko DANA. Boje tabova odjela: `--dt` (`doznaka-kretanje.css`), sadržaj nosi boju taba. Testovi: `plan-kretanja.test.js`, `doznaka-plan-rada-690.py`. Na stvarnom terenu i telefonu nije provjereno.
- v6.9.2, **plan rada: dnevni učinak po srednjem prečniku** (norme korisnika, po projektantu na dan): 20 cm 1,5 ha · 30 cm 2 · 40 cm 2,5 · 50 cm 3 · 60 cm 3,5 ha. Izbor prečnika (zadano 40) u kartici plana, čuva se po odjelu; iz njega broj dana, „Danas do pojasa N” i podjela spiska po danima. Procjena iz snimljenog tempa je uklonjena. „Projekcija trajanja” (Više) i dalje ima svoj račun (najmanje 2 ha).
- v6.9.3, **plan rada je u Doznaka → Više** (izričito, bio u Rad), a **svaki dan ima svoju boju** (`BOJE` u `doznaka-kretanje.js`): linije i brojevi na karti, spisak i poslani KML. Sivo je urađeno; dan 1 je uvijek današnji, pa se boje pomjeraju kako se radi. **Sakrij/Prikaži, Pošalji ekipi i Obriši** su vidljivi u kartici bez otvaranja spiska.
- v6.9.4, **plan rada: kretanje ekipe** (pravilo korisnika): počinje se od najniže kote; širina pojasa 10–40 m. Dvojica: viši se na povratku vraća po svom pojasu, prvi ide iznad njega. Trojica: poslije prvog prolaza prvi ide na vrh; dalje onaj koji je pratio uzima najniži novi pojas, pa svako jednako često prati (taj nastavak je tumačenje, korisnik ga nije opisao). `plan-kretanja.js` daje `tko` po pojasu i `vodilje` po prolazu; „Projekcija trajanja” (`doznaka-plan-worker.js`) koristi isti red. Na terenu nije provjereno.
- v6.9.5, **plan rada kreće od puta** (korisnik: „većinom se krene od puta, ne ide se uprazno”; izabrao „Jedan pojas niz stranu” i put „Iz KML puteva”): `DepartmentReport.putevi()` daje kamionske puteve, planer od puta niz bočnu granicu do početka donjeg pojasa pravi pojas `silaz`, a izohipsni pojasevi se za tu širinu skraćuju. Kad vas je više, silazite naporedo, jedan pojas po čovjeku (tumačenje). Put odmah uz donji kraj ili bez KML puta: nema silaska (to piše u Više). Na terenu nije provjereno.
- v6.9.6, **put uz granicu je polazna linija plana** (korisnik, uz snimak odjela: istočna granica ide putem; prvi pojas putem i nazad, „pa onda polako se prilagođavati nagibu”; svaki pojas smije do 10 % uz stranu). Kad je put unutar 40 m od ruba bar 4 širine pojasa (i teren od njega ne pada), polje nivoa je uz njega zadato kao udaljenost od puta, dalje od 3 širine pojasa smjer odstupa od izohipse najviše 10 %. Zbog jednakog razmaka okretanje je postepeno, pa pojasevi blizu puta znaju biti strmiji od 10 %. Put na gornjoj strani: kao v6.9.5 (silazak). Provjereno samo na izmišljenom terenu.
- v6.9.7, **put kroz odjel dijeli plan rada** (korisnik je ucrtao pojaseve za 81: dvije strane puta se rade posebno). Dio KML puta koji ide kroz odjel (≥ 100 m dalje od 40 m od ruba) ponaša se kao međa sam (`krozOdjel`), put uz granicu ne. Red obilaska gleda i na kojoj je strani međe pojas, pa radi i kad se put završava usred odjela. Put koji postoji samo na podlozi karte planer ne vidi — tada **Podijeli**. Provjereno na izmišljenom terenu po obliku sa snimka. Usput: granice učitane naknadno u štampi više ne iscrtavaju panel dok se kuca Odjel (gubio se fokus; to je bio i povremeni pad testa `stampa-oznake-685`).
- v6.9.8, **put iz komada**: u KML-u je put često niz segmenata od po 20–60 m, a svaki za sebe je bio prekratak da bi dijelio odjel. `spoji` ih prije računa sastavlja u cijeli put (krajevi do 15 m).
- v6.9.8, **Preglednik KML oznaka, „Najbliže sredini karte”**: sakriven sloj se pri pokretanju ne učitava pa nije imao udaljenost i ispadao je iz prvih 40 redova. `map-library.js` mu sredinu čita iz teksta fajla (bez učitavanja sloja) i pamti je kao `sr` u zapisu.
- v6.9.9, **sukob sa serverom ima izlaz**: „Vlaka je promijenjena na serveru ili nemaš pravo upisa" je stajala zauvijek. Sad poruka kaže šta je (novija verzija / obrisana / tuđi nalog), a uz stavku su **Pošalji moju** (`_mojom`: prepiše, ili upiše kao novi red) i **Zadrži serversku** (`_syncSukob`). Aplikacija sama ne bira. **Deaktiviraj projekat** stoji na istom mjestu kao Aktiviraj (radni ekran i kartica u listi), ne usred snimanja; red u „Više" je uklonjen.
- v7.0.0, **desktop: desna kolona dugmadi na karti 25 % veća** (`scale` u `desktop.css`, da se množi sa veličinom iz EDITOR-a; +/− lijevo i telefon nepromijenjeni). MBTiles se ne uređuje u aplikaciji — korisnik karte mijenja u QGIS-u.
- v7.0.0, **štampa**: Odjel i G.J. su jedno uz drugo u glavnom prozoru (GJ više nije u „Uredi"), „Opis ispod naslova" je uklonjen (izričito, ne vraćati), a bijela podloga naslova je i SVG oblik sa širim bijelim rubom, da se vidi i kad ispis preskoči CSS pozadine (uzrok na uređaju nepotvrđen).
- v7.0.0, **linije u štampi** (izričit zahtjev; `_STP_LINIJE`): traktorske vlake i krak su ista puna linija 1,5 px, granica odjela isprekidana plava, granica sa privatnim posjedom puna crvena; „Bez boje" štampa iste vrste i debljine crno, a boje projektant dodaje rukom. Legenda ima jedan red „Traktorske vlake", bez kraka i izohipsi. Štampa → Uredi → **Linije**: boja, vrsta, debljina, vlastite linije (stavke legende) i „Vrati zadane"; pamti se na telefonu. Admin zasad ne mijenja zadane za sve (to bi tražilo server).
- v7.0.1, **„dupli trag” kod admina**: izvještaj snimanja otvoren „Na karti” crtao je vlake i svaku sirovu GPS poziciju u jednom sloju, a uvezen sloj ima jednu boju. Vlake i ispravni podaci nisu dirani. Sad `_layerSnimanjeDijelovi` razdvaja: vlake su vidljive, „… – sirovi GPS” je zaseban sakriven sloj (važi i za „Dodaj fajl”). Sloj učitan starijom verzijom se na sljedeći „Na karti” sam zamijeni, poruka ostaje u Pošti. Test: `izvjestaj-snimanja-672.py`. Na telefonu nije gledano.
- v7.0.2, **Izmjeri → Uredi je pravi editor** (`static/js/msr-editor.js`; izričit zahtjev). Uzrok: „Uredi" je samo pokretao mjerenje (`msrStart`), pa je svaki dodir dodavao tačku na kraj, a ručke od 13 px se prstom nisu mogle uhvatiti. Sad se tačke vuku (meta 44 px), „sredina stranice" ubacuje novu, izabrana se briše, ↶ vraća korak, a na kraj se dodaje SAMO uz ＋. „Preskoči" je kod uređivanja **Odustani** i vraća mjerenje s ulaska; rupe se uređuju isto. Alati stoje u redu odjela (brze boje su iza ⋯), pa kartica ne raste. Kod gustih linija ručke su razmaknute, ostale se pojave zumiranjem. Test: `msr-editor-702.py`. Na telefonu nije gledano.
- v7.0.3, **učinak projektanata (sedmica/mjesec)**: gleda ga samo admin i vodeći, a **po šumariji je jedan vodeći** (izričito). Migracija `20261230_jedan_vodeci.sql` **RUČNO u SQL Editoru**: novi vodeći zamjenjuje starog, prelaskom u drugu šumariju uloga prestaje; ako ih u šumariji već ima više, migracija stane i navede imena (bira admin, ne migracija). Ista migracija daje `ucinak_trend` (grafikon zadnjih 6 perioda; bez nje grafikona nema, ostalo radi). Tabovi Pregled / Ljudi / Odjeli / Dani; period koji traje poredi se samo do istog dana ranije. „Bez poslanog rada" = nema ničeg na serveru, NE da nije radio (vlake se šalju ručno). Test: `ucinak-703.py`, `tests/sql/jedan-vodeci.sql`.
- v7.0.3, **Izvještaj odjela** (`static/js/izvjestaj-odjela.js`): „Odjel aktivnog projekta" jednim dodirom (nacrt ili granica po broju i GJ), kartica „Vlake u odjelu" (samo dio unutar granice; m/ha, pokrivenost uz `bufRadius`, strme dionice), **PDF** sa kartama nagiba, ekspozicije i smjera vožnje, bez podloge pa radi i bez interneta. Računaju se vlake učitane u aplikaciju. Naziv upisan rukom ostaje dok je granica na istom mjestu. Brojevi idu kroz `number()` (zarez), ne `toLocaleString('bs')`. Test: `izvjestaj-odjela-703.py`. Na telefonu nije gledano.
- v7.0.4, **tab Vlake** (odobreno po slici; `static/js/vlake-tab.js`, spisak i dalje crta `rndList`): km i m/ha na vrhu su brojali samo moje vlake, sad cijeli odjel. **Vlake kolega su u istom spisku** (`VlakeTab.kolege()`, red nosi `data-key`, indeks je tekst `k:…` i nikad ne pokazuje u `vlake[]`); krak ide uz vlaku istog autora ako postoji. Filteri Sve / Moje / Riješiti (bez lagera, slab GPS, čeka slanje) / Strme staju bez skrolanja; poredak je iza lupe, zadano po broju. „Nacrtana" = nijedna tačka nema vrijeme, tačnost ni visinu. „Bez vlake … ha" računa `IzvjestajOdjela.mreza` (granica odjela, `bufRadius`), poslije crtanja spiska i nikad dok se snima. „Odaberi više": slanje KML-a, premještanje i brisanje (upis broja vlaka); slanje na server šalje uvijek SVE što čeka, pa nije radnja nad izabranim nego dugme pod „Riješiti". Brisanje jedne vlake: `_vlakaObrisi`. `updProjStats` ne smije zvati `rndKolegeVlakeList` (crta spisak, a spisak zove `updProjStats`). Napomena uz vlaku nije rađena (tražila bi migraciju). Test: `vlake-tab-704.py`. Na telefonu nije gledano.
- v7.0.5, **vlake po danima** (`static/js/rad-po-danima.js`, `RadPoDanima`): Projekat → **Po danima** (bivši podtab Dnevnik; ručni dnevnik je sklopljen ispod) i detalji u Upravljanju projektima. Dan je vrijeme GPS tačke; tačka bez vremena pripada danu oko sebe; nacrtana vlaka ide u dan nastanka na serveru (`vlake.created_at`, migracija 20261224), inače „Bez datuma". Na karti je izabrani dan u boji, ostalo sivo (pane `rad-dani`, bez dodira, `skloni()` uklanja i canvas). **Upravljanje projektima**: kraći vrh, šumarije se biraju samo kad ih je više, kanta je i u podtabu Aktivni odjeli. **Admin „ne može brisati projekte"**: bez migracije 20261229 server odbije, a razlog je bio kratka poruka koja nestane; sad ostaje u prozoru dok se ne zatvori. Za server je jedan fajl `supabase/pokreni_na_serveru_2026-12-28.sql` (20261229 + 20261230; prvi dio ima svoj COMMIT, da pad drugog ne poništi brisanje). Da li je to uzrok na pravom serveru nije potvrđeno. Test: `rad-po-danima-705.py`. Na telefonu nije gledano.
- v7.0.6, **snimanje vlake kreće čim GPS javi ±5 m** (izričit zahtjev: čekanje je bilo predugo): dovoljne su dvije uzastopne pozicije do ±5 m koje se slažu (`_vlSigMiran`). Pravilo od 8 fikseva (v6.7.0) ostaje samo za slabiji signal. Jedna pozicija nije dovoljna, jer prva zna biti stara i daleko. Snimak korisnika iz grada (linija 5–9 m pored hoda): obrada na toj trasi dodaje u prosjeku ispod 1 m, najviše oko 3 m, ostalo je GPS između zgrada; manja tolerancija pojednostavljenja ne pomaže, pa nije mijenjana.
- v7.0.7, **pisalo „Snimi vlaku T1", a snimalo se T6**: natpis je računao sljedeći slobodan broj u projektu, a snimanje ga je čitalo iz skrivenog polja `#ibr`, gdje je ostajao broj iz drugog projekta (ili 1 poslije pokretanja, pa je iskakalo „T1 već postoji"). `addV` sada uvijek uzima `_nextMainBr()`; prozor „Vlaka već postoji", koji je nudio i brisanje postojeće vlake, je uklonjen jer više ne može nastati. Test: `broj-vlake-707.py`.
- v7.0.7, **telefon koji daje ~3 GPS pozicije u sekundi** (izvještaj korisnika: 372 fiksa za 2 min 12 s, 30 s čekanja uz ±5 m): `_vlSigFix` je pamtio zadnjih 8 fikseva, tj. 2,5 s, a miran signal traži 6 s, pa uz ±6–12 m snimanje samo nikad nije kretalo. Sad se pamti po vremenu (~7 s). **Pragove za GPS pisati u sekundama, ne u broju fikseva.** Test: `brzi-gps-707.test.js`.
- v7.0.8, **nastavak vlake kad korisnik nije na njenom kraju** (odobreno; teren 28.12.: kolega 20 min pokušavao nastaviti T3 stojeći 38 m od kraja): (1) dok se ne snima pamti se zadnjih 15 min hoda (`_vlHod`), a „Nastavi" **nudi** hod od kraja vlake i pusti ga kroz isti put kao žive pozicije (`_vlHodUpisi`); sam se nikad ne upisuje, jer pauza služi i za izviđanje. (2) Granica od 30 m raste uz slab GPS, najviše do 50 m (`_vlNastavakMax`), spoj je označen kao prekid. „Nastavi odavde" kreće odmah: dok je čekalo signal, spoj je rastao do 57 m, a dozvoljeno je bilo 150. (3) Uz pauzu stalno piše „NE SNIMA · do kraja T3 38 m S", a Debug razlikuje pauzu od telefona bez GPS-a. Sa dobrim GPS-om i bez zabilježenog hoda nastavka sa 38 m i dalje nema. Test: `nastavak-hod-708.py`. Na telefonu nije probano.
- v7.0.9, **obrisana vlaka nestala sa karte, a ostala u spisku projekta**: „Preuzmi podatke" je i vlastite vlake spremao u keš kolega (`_KVC_KEY`), iz kojeg se ništa ne briše; karta ih otuda ne crta, a spisak ih je čitao. `_kvcLoad` sad vlastite preskače (važe iz `vlake[]`), osim adminu i terenskom profilu, koji ih tamo nemaju. Adminu se keš usklađuje sa serverom pri svakom učitavanju (`_kvcUskladi`). Vlaka koju obriše KOLEGA je tu još ostajala vidljiva; vidi v7.1.0. Test: `obrisana-vlaka-709.py`.
- v7.1.0, **vlaka koju kolega obriše nestaje kod svih članova projekta** (izričito; ranije je namjerno ostajala dok je korisnik sam ne ukloni, ne vraćati). `_kvcUskladi` se zove poslije svakog POTPUNOG preuzimanja projekta; prekid, greška servera i rad bez signala ne skidaju ništa. Uživo: server za brisanje šalje samo ID, a filter po šumariji ga ne propušta, pa kanal vlaka ima zasebnu prijavu za `DELETE` bez filtera (na pravom serveru nije provjereno; bez nje vlaka nestane pri sljedećem osvježavanju projekta). Test: `obrisana-vlaka-709.py`.
- v7.1.1, **trčanje se upisuje u vlaku** (teren 29.12.: zadnjih 100 m kraka pretrčano uz zaključan telefon, ništa nije upisano). Zaštita od bijega GPS-a je svaki pomak brži od ~2,7 m/s smatrala bijegom, a novo ostrvo poslije trčanja nije vrijedilo dok nema 90 s hoda, pa je propadao i hod poslije njega. Sad `_vlOtKorak` dozvoljava brzinu koju javi i sam GPS (`sp`, prosjek 5 s), do 4,5 m/s (`GPS_MAX_SPEED`); brže je vozilo. Bez javljene brzine sve je kao prije. **Pretpostavka**: GPS brzinu mjeri zasebno, ne iz pozicije; na telefonu koji je računa iz pozicije bijeg bi prošao (simulacija `SW`: 9 od 16 vlaka sa krivom linijom, prije 0). Nije potvrđeno na telefonu; provjeriti u Izvještaju snimanja (polje brzina). Test: `trcanje-711.py`.
- v7.1.2, **stavka otvorena na karti (Pošalji na server, Projekat, zone doznake) se nije mogla pročitati**: globalno `.leaflet-popup-content{color:#e2e8f0}` daje svijetla slova, pa je svaki `bindPopup` bez klase tamne kartice bijel na bijelom. Novi popup ide kroz `_pregledPopupHtml` + `_pregledNaKarti` (kartica na najsjevernijem mjestu, linija ostaje vidljiva) ili bar `_popupKarta()`. Test: `server-posta-625.py`. Na telefonu nije gledano.
- v7.1.2, **3D teren, dvostruki dodir na zauzetom telefonu**: razmak dodira se mjerio vremenom obrade (`Date.now()`), pa drugi dodir nije važio kad se prvi obrađivao duže od 350 ms (pao i CI). Trajanje i razmak dodira računati iz `e.timeStamp`.
- v7.1.3, **nacrtano mjerenje se šalje kao i trag**: „Pošalji" je išlo samo kolegi preko servera. Sad otvara isti list (`_tizOtvori`): kolegi, Podijeli .kml (Viber…), Sačuvaj na telefon; dugme je i u Tragovi → Mjerenja. Test: `kartice-karta-656.py`. Na telefonu nije gledano.
- v7.1.4, **oblik snimljene vlake** (korisnik, uz crtež odjela 80: vlaka je vijugava, bez naglih skretanja; oštro skretanje je u 95 % slučajeva nov krak, koji se i dalje otvara samo ručno; dok se stoji linija ne smije ići u stranu). Uzroci: glačanje je radilo tek od ±6 m, pa je ±4–6 m imalo najviše lomova; kad se poslije stajanja krene, prve tačke padnu na mjesto gdje je GPS odlutao. Pri Završi: `_vlStajanja` (stajanje = jedno mjesto, prve tačke od polaska izostaju ako prave obilazak), `_vlIzgladi` od ±2,5 m, `_vlBezLomova` (samo lom uz kratak krak), tolerancija 1 m da krivine budu oble. Uživo se kratko još vidi pomak. Uz ugašen ekran lutanje u mjestu se čitalo kao povratak, pa je do kraja ostajalo NE SNIMA (6 od 12 vlaka uz ±13 m) — `_vlRetrace.dalje`. Ostaje kad GPS odluta preko 30 m (oko 2 od 30). Prva tačka preko 30 m od druge se odbacuje (GPS je na početku bio odlutao; ostajala je prava linija). Pragovi su iz simulacije. Test: `vijugava-vlaka-714.py`.
- v7.1.5, **„Pošalji i primi" je svaki put javljao „Preuzeto 4 vlaka"**: brojao je sve vlake iz svih projekata korisnika, i njegove, a ne nove; uz to je svaki put skidao sve trase, a vlastite vlake vodio pod „Primljeno od kolega" sa novim vremenom. Sad ide prvo kratak spisak (`rev` po vlaci), a trasa samo za vlake koje se razlikuju (`_vlakePreuzmiRazliku`; cijeli red u kešu nosi `_pun`). Novo/izmijenjeno/obrisano računa `_serverRazlika` prema onome što je ovaj telefon zadnji put primio (`revs`), pa se broji i vlaka koja je stigla uživo; na kraju je jedna poruka. „Podaci odjela" su se vraćali u red pri svakom aktiviranju projekta. Novi put koji upisuje u `_KVC_KEY` samo dio kolona ne smije staviti `_pun`. Test: `posalji-primi-715.py`. Na telefonu i pravom serveru nije gledano.
- v7.1.6, **Teren u četiri podtaba** (odobreno po slici; `static/js/teren-podtabovi.js`, `TerenP`; dio nosi `data-za`, izabrani je `#teren-panel[data-tp]`). **Ovdje**: isti redoslijed kao prije i staje na jedan ekran; GPS se pali/gasi oznakom tačnosti u zaglavlju, veliko dugme je tu samo kad GPS ne radi. Udaljenost do granice ide do obrisa CIJELOG odjela (svi odsjeci spojeni jednom po odjelu), nagib je razlika visina na ±40 m. **U blizini** (2 km): moje vlake, kolege i projekti po šifri, lageri, tačke, slike; strelice se okreću preko `--h`. **Zapisi**: jedan spisak umjesto tri, zadano samo odjel u kojem se stoji; više zapisa ide u jednom KML-u (`kmlOdabranih`). **Alati**: provjera karte, granica, visina i baterije. Novi dio Terena mora dobiti `data-za`. Testovi: `teren-podtabovi.test.js`, `teren-podtabovi-716.py`. Na telefonu nije gledano. v7.1.5 nema APK (CI: `radni-dan-671`, prava linija od 48 m); sadržaj je ovdje. Uzrok: hod ponuđen na kraju kao zasebna vlaka počinjao je jednom pozicijom dok je GPS bio odlutao (`_vlNeupPocetak`).
- v7.1.7, **stabla u dohvatu vitla** (odobreno po slici; `static/js/dohvat-vitla.js`, `Dohvat`): stvarna vodoravna udaljenost stabla do najbliže vlake, uz zajednički `bufRadius`. Računaju se SVE vlake uz stabla, i kolegine (ranije samo moje); kamionski put samo kad ga korisnik uključi. Izvor su stabla iz Doznake ili KML sa tačkama; dok traje, taj KML je skinut sa karte (`k._dohvat`), a izbor korisnika ostaje. Pojas je jedna površina na canvasu bez dodira, pa dodir stiže kroz `Dohvat.klik` u `map.on('click')`. Grupe van dohvata (veza 40 m, najmanje 5 stabala) su brojane po veličini. Ulazi: tab Vlake ispod Bafera, Doznaka → Vlake i stabla, „Nacrtaj vlake" (koliko hvata vlaka koja se crta). Osvježava se kroz `rndList` i `_vsdRender`, pa nov kod koji mijenja vlake ne mora ništa zvati. Štampa: `dv_*` u legendi, vlaka 2,4 px samo dok je dohvat uključen (inače ostaje 1,5). Usput: „Bez boje" je na papir vraćala sakriven okvir iz fajla sa tačkama, a tačke crtala kao krupne kružiće. Nagib i prepreke se ne računaju. Test: `dohvat-vitla-717.py`. Na telefonu i štampaču nije gledano.
- v7.1.8, **karta iz pregleda štampe kao slika** (`static/js/stampa-slika.js`; Štampa → „Pošalji"): kolegi kroz Poštu (isti put kao fotografija, naziv „Foto karte · …", pa je prepoznaje i stariji APK), Podijeli ili Sačuvaj. Slika se crta iz elemenata pregleda (pločice, canvasi, SVG, natpisi), jer snimka ekrana u WebView-u ne postoji; test je poredi sa stvarnom snimkom. Nov element na listu mora biti običan HTML, `img`, `canvas` ili `svg`: CSS sjena i `::before` se ne prenose. Slika sa drugog servera bez CORS-a se preskače, inače bi zaključala canvas. Zadnjih 10 poslanih ostaje na telefonu (`poslanakarta:`). Test: `stampa-slika-718.py`. Na telefonu nije gledano. Kartica fotografije na karti i pregled preko ekrana imaju **Sakrij** (`_fotoSakrij`, ista postavka `photoHidden` kao oko u Pregledniku KML oznaka i Tragovi → Slike, odakle se vraća); zamijenio je „Cijela”, jer dodir na sliku radi isto.
- v7.1.9, **„sesija istekla" kod korisnika koji dugo nisu ulazili**: ista poruka je stizala i kad je server samo spor, kad se obnova jednom prekine i kad je admin ispravio ime (prijava se tražila po starom imenu); PIN se tražio iako je zapamćen. Sad `_sesijaPinom` razlikuje razlog (`.razlog`: mreza / pin / ceka), zapamćeni PIN proba do 3 puta, prijava ide po `login_email` iz profila, a potvrđen PIN se pamti. **PIN se traži samo kad ga server stvarno odbije ili nije zapamćen**, nikad na pad mreže. Kad server usred slanja odbije prijavu koju biblioteka još drži važećom (pogrešan sat telefona): `_sesijaPinom(true, true)`. Ažuriranje ne traži prijavu, ali ko je ostao na ekranu prijave nije imao Meni; dugme je sada i tamo (`#auth-azuriraj`). Zašto im je prijava istekla na pravom serveru nije utvrđeno. Verzije do 7.1.8 ovo nemaju. **Dugme Korisnici** je oker (`--kor-bg`, `--kor-ink`), mijenja se u EDITOR → Trake i dugmad → Boje (profil Administrator); šabloni ga ne diraju. Test: `prijava-istekla-719.py`. Na telefonu nije gledano.
- v7.2.0, **EDITOR kod admina, redizajn** (`ui-editor.js`). „Trake i dugmad" je bio jedan spisak od sedam ekrana i prekrivao je kartu. Sad su dijelovi Cijeli izgled / Gornja / Donja / Karta / Meni sa podtabovima (`PODOVI`, otvoren je samo jedan), a za trake je prozor nizak (`data-nisko`), pa se karta i dugmad vide dok se mijenjaju. Izmjena ide samo na izabrani dio; „Zadano" više nije „Sve odjednom", nego se drugi dio doda uz „Zajedno sa". Dodir trake ili dugmeta na karti dok je editor otvoren bira njegove boje i ne pokreće ga (`dodirTrake`, capture na `window`). Novo: nijansa, zadnje boje, Ponovi, „Prije" (drži se), zadnjih 5 sačuvanih izgleda po profilu (na uređaju admina). **Meni → Stavke**: stavke i cijele sekcije se sklanjaju po profilu (`meni.skrij`, ključevi u `STAVKE`; nova stavka Menija mora ući i tamo), šabloni to ne diraju, a pretraga u Meniju ih i dalje nalazi (`data-trazi`). Server, Ažuriraj, Upute, nalog i odjava se ne nude. Stariji APK polje ne zna i pokazuje sve. Bez migracije. Dogovor: kad je editor dotjeran, otvara se svima unutar Postavki, kao lični izgled. Test: `ui-editor.py`. Na telefonu nije gledano.
- v7.2.1, **Meni → Postavke** (`static/js/postavke.js`, odobreno po slici; Studio prijedlog je ODBIJEN za sada). Jedan ekran sa tabovima Izgled i karta / Snimanje / Podaci; stavke Prikaz oznaka, Stil linija, Stil vlaka, Koordinatni sistem i Baterija su samo tu (pretraga u Meniju ih nalazi preko `data-kw`). Vrijednosti su lične, u `tvlake_postavke_v1`; čita ih samo `Postavke.v('kljuc')`, uz `globalThis.Postavke?.` jer testovi izvlače funkcije. Skripta stoji u zaglavlju PRIJE karte (podloga pri pokretanju). Novo: dnevni mod po suncu, veličina teksta (`zoom` na tabovima, ne na karti i trakama), rukavice (`scale`), zvuk kad ne snima, podsjetnik za slanje (zadano 15:30, samo kad nešto čeka), pitanje prije velikog preuzimanja na mobilnoj mreži, manje slike. **Ekran se u APK-u nikad nije gasio dok je aplikacija otvorena** (`FLAG_KEEP_SCREEN_ON`); sada ga gasi `AndroidDevice.ekranUpaljen`. Lični izgled (EDITOR za sve) NIJE otvoren: čeka da korisnik kaže da je EDITOR gotov. Test: `postavke-721.py`. Na telefonu nije gledano.
- v7.2.2, **Karte na jednom mjestu** (odobreno po slici; `static/js/karte-sekcija.js`, `KarteSekcija`): prozor je u donjem dijelu ekrana, karta iznad njega se pomjera, a izbor karte ga ne zatvara (`closeLayerSheet.ostani`). **Sličice su prave pločice iste karte**, na mjestu i zumu koji se gledaju (`USFSlika.plocica`); kad pločice nema piše „Ovdje nije sačuvano”, a offline karta koja ne pokriva prikaz nosi svoj isječak i „drugo mjesto”. Crtež umjesto karte ne vraćati (test poredi piksele sličice i ekrana). Tabovi Podloga / Offline / Teren / Granice, ID-jevi `karte|offline|inst|granice` su isti. Na vrhu piše šta je na karti, ✕ sklanja sloj. „Drži da vidiš” poredi sa prethodnom kartom, „Dokle karte idu” crta područja iz `meta.bounds`, jačina slojeva terena je u `tvlake_ovl_jacina_v1`. Brzina prikaza je sad u Postavkama, brisanje sačuvanih karata je tamo od v7.2.1. Granice: pronađen odjel ostaje iznad prozora i ima „Vodi me”. Test: `karte-722.py`. Na telefonu nije gledano.
- v7.2.3, **EDITOR za sve korisnike** (Meni → Izgled i Postavke → Izgled; izričit zahtjev): ko nije admin uređuje samo svoj izgled (profil `moj`). Ostaje na telefonu, vezan za nalog (`tvlake_ui_moj_v1`), i čuva samo dijelove koji se razlikuju od izgleda koji je postavio admin, pa ostali dijelovi i dalje prate admina. „Zadano" vraća adminov izgled. Tokom snimanja se ne otvara (dugmad na karti tada ne rade svoj posao). Admin uređuje profile kao i prije. **Postavke → Nalog** (ime u Meniju vodi ovdje): podaci o korisniku i **trenutni PIN** (`nalogTrenutniPin`, skriven dok se ne dodirne, sam se sakrije za 15 s). PIN je poznat samo ako je zapamćen na telefonu i pripada prijavljenom korisniku; inače to piše, ne izmišljati. `nalogOtvori('pin'|'ime'|'rm'|'prip')` pokazuje samo taj dio. Nov red u Postavkama treba crtež u `CRT`. Test: `moj-izgled-723.py`. Na telefonu nije gledano.
- **Objava bez čekanja** (izričit zahtjev, 2026-12-31): kad prođu testovi pogođenog dijela i JS testovi, odmah pushati i na `claude/inline-js-split`; cijeli niz browser testova ionako radi CI i bez njega APK ne izlazi. Izuzetak: ako tamo već radi CI, sačekati ga, jer ga nov push prekida.
- v7.2.4, **šabloni Menija u EDITOR-u** (prijava: „sve jednolično”): 12 novih, svaki sa jasnom razlikom podloga / pločica / ikona; test na pravom Meniju mjeri i tu razliku, ne samo čitkost slova. Nova polja `meni.okoSl` (naslov i pretraga), `ikonaSl` (prazno = kao slova), `bojePl` (cijela pločica u boji sekcije), `zagTraka` (naslov kao traka); `slova` zato uvijek moraju biti čitka NA PLOČICI: tako ih crtaju i stariji APK-ovi, a izgled važi za sve korisnike. **Dohvat vitla**: kamionski put se zadano računa (s njega se prisajlava); kvačica „Računaj teren” mjeri sajlu PO TLU, pravo do bilo koje tačke vlake ili puta (`poTerenu`), a dio pojasa do kojeg ne stiže je narandžast. Visine se ovdje NE izglađuju. Model od ~30 m vrtaču 40×40 m skoro ne vidi (sajla 52–62 umjesto 67–79 m), zato **„Ucrtaj vrtaču”** (dodir, širina, dubina; `tvlake_vrtace_v1`). Iza vrtače ostaje mala sjena jer sajla sa strane prođe pored nje. **Radno mjesto** je „Primač na šuma panju” (izričit naziv); stari naziv sa servera ispravlja `_rmSvi`. Test: `dohvat-vitla-717.py`, `ui-editor.py`. Na telefonu i terenu nije gledano.
- v7.2.5, **Referentna karta** (odobreno po slici; `static/js/ref-karta.js` = ekran, čuvanje i gesti, `ref-karta-racun.js` = čist račun). Uzrok: slika i poravnanje su nestajali pri zatvaranju aplikacije, a granica se uzimala iz `graniceOdjeli[0]`. Karte su sad u IndexedDB `dendro-refkarte` (po nalogu), rade bez signala, idu kolegi kroz Poštu („Karta papir · …", običan KML sa `dendro_refkarta`) i preuzimaju se sa servera. Poravnanje: ugao odjela sa papira se povuče na ugao granice (`RefKarta.granica()`), sa lupom i hvatanjem; dva prsta pomjeraju kartu. **Greška u metrima se računa samo iz prekobrojnih tačaka** (3 tačke uvijek legnu tačno, pa piše da se ne zna); perspektiva se uzima samo kad objašnjava više nego „jedna tačka je loša" (`bezJedne`), inače bi lošu tačku progutala. Uporedi = crta papir|karta, i dok se snima. Papir je sad ISPOD vlaka i granica (pane `refKarte` 380, bio 620). Vlake: `ReferenceVlake.dodajLiniju` (precrtaj prstom), dužina i nagib uz prijedlog. PDF čita `static/libs/pdf.min.js` (pdfjs 3.11, obavezno `isEvalSupported:false`), učita se tek na izbor PDF-a. Izbačeno: tačka po tačka u dva dodira, razvlačenje okvira i automatsko „Poravnaj na granicu". Dok se vuče, `#map` mora imati `touch-action:none`. Testovi: `ref-karta-racun.test.js`, `ref-karta-725.py`. Na telefonu i stvarnom papiru nije gledano.
- v7.2.6, **Referentna karta: ocrtan odjel i veličina papira** (izričit zahtjev). Učitana slika prvo otvara `static/js/ref-izrez.js` (dodir = ugao, dva prsta = zum slike): na karti ostaje samo taj dio (`k.izrez`, pikseli slike; slika se ne reže). Kad je granica odjela poznata, `RefKartaRacun.poObliku` sam izjednači veličinu, položaj i zaokret; oblik koji ne liči (`LICI`) to kaže i ne predstavlja se kao složen. Poravnaj ima tri načina: **Veličina** (prsti pomjeraju, uvećavaju i okreću PAPIR, karta stoji; `k.baza` ima zaokret `b`), **Tačke**, **Karta**. Dok tačke drže papir ručna veličina ih prvo briše uz pitanje, inače bi stara tačnost i dalje pisala. Bez tačaka tačnost se ne zna i tako piše. Na računaru točkić mijenja veličinu, Shift + točkić okreće. Test: `ref-izrez-726.py`. Na telefonu i stvarnom papiru nije gledano.
- v7.2.7, **Studio → „Precrtaj s referentne karte”** (`static/js/studio-precrtaj.js`, `StudioP`; telefon i računar, tipka P): prst ili miš po liniji na papiru crta vlaku ili krak, dva prsta (srednje dugme miša) pomjeraju kartu, uz prst je lupa. Potez je isti kao „Slobodna ruka” (`StudioD.potez`), pa ga Poništi vraća odjednom; potez nastavljen uz kraj vlake ne pravi kuku. Nudi se samo karta koja je NAMJEŠTENA na teren (`RefKarta.zaPrecrtavanje`); inače vodi na učitavanje ili Poravnaj. **Dugme „Ref.” na karti** (`#rq`): vuče se (pamti mjesto, blizu zadanog se vraća na njega), „—” ga smanji na ikonu, crveni X skine papir sa karte (ostaje u Meniju). Zadano je ispod desne kolone dugmadi. **Pitanje prije velikog preuzimanja van Wi-Fi je zadano isključeno** (Postavke → Podaci). Test: `precrtaj-727.py`. Na telefonu nije gledano. Uz to: filteri u tabu Vlake (Sve / Riješiti / Strme) su se crtali iznova na svaku promjenu broja, pa se dodir usred dopune spiska gubio; `_vlFilteriRender` sada mijenja postojeća dugmad.
- v7.2.8, **komadi ekrana nestaju, Meni prazan, tamne plohe** (snimci sa telefona, svaki put sa papirom referentne karte na karti): papir je na karti stajao kao cijela slika do 2800 px sa `matrix3d`, u gustoći ekrana oko 16 ekrana grafičke memorije (cijela aplikacija bez njega oko 8), pa telefon nije stizao nacrtati ostalo. Sad je `Sloj` u `ref-karta.js` platno koje crta procesor (`willReadFrequently`) i samo vidljivi dio sa rubom od 25 %; dok se papir vuče crta se grublje. **Velika slika ili platno na karti nikad ne ide cijelo kao DOM sloj**, crta se samo ono što se vidi. Papir uslikan ukoso ide polje po polje, jer platno nema perspektivu. Uzrok je izmjeren u Chromiumu, na telefonu nije potvrđen. Test: `ref-memorija-728.py`.
- v7.2.9, **Referentna karta: vidi se i papir van odjela** (izričit zahtjev: vlaka se povezuje na kamionski put, ne na granicu odjela). Ocrtana granica služi za veličinu, a oko nje ostaje pojas papira (`k.oko` u metrima, zadano 200, `-1` = cijeli papir; važi i za ranije ocrtane karte), koji `Sloj` crta kao debeo obris preko papira. **„Šire, do puta”** (`k.sirok`): ocrta se koje god područje, `poObliku` se tada ne koristi i veličina se namješta prstima. Promjena onoga što se vidi ne pomjera već namješten papir. „Samo unutar odjela” (`k.samo`) i dalje siječe po granici. **Prepoznavanje vlaka** je brisalo sve izvan granice, pa je vlaka gubila dio do puta (izmjereno 338 m); sad se briše samo crta granice, prekid na njoj spaja `premosti`, a vlaka cijela van odjela se ne nudi. Test: `ref-sire-729.py`. Na telefonu i stvarnom papiru nije gledano.
- v7.2.9, **Studio → „Nova” prima svaki broj** (izričit zahtjev; `_vsdImeSvako`): 6 je vlaka, 3.1 ili 3.1.2 krak, bez prethodnog biranja vlake. Krak se veže na svoju vlaku; kad nje nema među mojim vlakama, crta se slobodno (kao snimanje 3.6 bez T3, v6.6.5). Test: `nova-krak-729.py`.
- v7.3.0, **Referentna karta ↔ projekat i tab Vlake** (pregled na zahtjev; svaka greška prvo ponovljena testom `ref-projekat-730.py`, na v7.2.9 pada 19 provjera): (1) vlake s papira za odjel 81 su bez pitanja išle u aktivni odjel 14; sad `RefKarta.projekti()` poredi odjel i GJ, nudi aktiviranje pravog projekta, a potvrda ga imenuje. (2) Crtice koje nisu dodane ostajale su na karti i izgledale kao vlake; crtaju se samo dok je alat otvoren (`uAlatu`), uz poruku. (3) Precrtane linije su nestajale kad se promijeni projekat, dotjera papir, traženje brojeva ne uspije ili se aplikacija ugasi; sad su na kartici (`k.crtano`, u pikselima papira) dok se ne dodaju ili uklone. (4) Rukom se upisuje i krak (`nazivRuke`; OCR ostaje strog), a `naSpoj` ga veže na vlaku. (5) Ispravka odjela ponovo slaže papir, granica se nalazi i kad projekat nije aktivan, a karta sa servera nosi odjel. (6) Studio pita kad je papir za drugi odjel. (7) Pregledni nalog ne dodaje (vlaka bi mu nestala). (8) Dugme „Ref.” je na telefonu samo u tabu Karta. Na telefonu nije gledano.
- v7.3.1, **pregled servera, snimanja i rada bez signala** (na zahtjev). **Slanje**: kad se izgubi odgovor servera, vlaka dobije ID pri osvježavanju, a njen upis u redu ostane bez njega, pa je nastajala druga kopija, vječni sukob ili se stara verzija vraćala poslije preimenovanja i brisanja (4 od 50 nasumičnih scenarija); `_redVeziId` veže ID u red čim ga vlaka dobije. **Server**: migracija `20261231_prijava_i_opozvani.sql` **RUČNO u SQL Editoru**: prijava radi i malim slovima i bez kvačica (samo kad je osoba jedna jedina), a nalog kojem je pristup oduzet više ne vidi imenik. Prava su provjerena kao šest uloga: tuđe se ne može čitati, mijenjati ni brisati; svako odobren može UPISATI svoju vlaku u tuđi projekat ako zna njegov ID (ostavljeno, jer bi zabrana zadržala neposlan rad člana koji je uklonjen). **Snimanje**: 8 radnih dana, 12 gašenja, ~100 vlaka i 36 tragova sa novim scenarijima bez nove greške; granica ostaje trčanje kad telefon ne javlja brzinu. **Offline**: `dan-offline-731.py` (cijeli dan, bez mreže i uz mrtvu vezu, dva gašenja) je čist. Usput: poruka kad puna slika ne stane na telefon, kad uklanjanje projektanta ne uspije, i „nema veze” umjesto „nema vlaka” u nadzoru. Na telefonu i pravom serveru nije gledano.
- v7.3.2, **Stare vlake** (`static/js/stare-vlake.js`; korisnik: svaki odjel ima stari projekat, oko 95 % vlaka se koristi opet). Linije precrtane sa papira (`k.crtano`) stoje na karti kao širok providan trag „stara T3”, i bez papira i bez signala; nisu vlake projekta (ne šalju se, ne broje se, bez dodira). Dok se snima, `#stara-info` iznad karte kaže udaljenost i stranu do najbliže (do 150 m); visina trake snimanja se ne mijenja. Stara kojoj je ≥ 70 % već snimljeno (15 m) izblijedi. Kartica je u tabu Vlake i u Projektu, papir se bira sam po odjelu (`RefKarta.zaProjekat`). Stara i nova smiju imati isti broj; u projekat stara ide pod „Drugi broj”. Kolegi i na server karta ide zajedno sa precrtanim vlakama.
- v7.3.2, **dva projektanta na projektu** (`dva-telefona-732.py`: dva telefona, jedan server koji gubi odgovore; ~110 scenarija po 90 koraka): ispravka vlake koju je autor obrisao sada se odbaci uz poruku, ranije je vječno čekala sa pogrešnim razlogom. Vlake u projektu koji je obrisan ili iz kojeg je korisnik uklonjen nisu se mogle nikako prebaciti: Uvezi vlake → „Projekat kojeg više nema” (`_vlBezPristupa`; upis nosi `_mojom`, jer je stari red na serveru obrisan). Vlastite vlake se učitavaju bez obzira na šumariju. Na telefonu i pravom serveru nije gledano.
- v7.3.3, **završna provjera, dio 1: podaci na telefonu** (plan u šest dijelova: `docs/PLAN_PROVJERE_2027-01-01.md`). (1) Kad se na istom telefonu mijenja nalog, a aplikacija se ugasi usred toga, sljedeće pokretanje je ispravnu arhivu prepisivalo prazninom: trajno nestanu tragovi, mjerenja, tačke i slike prvog korisnika. Sad `tvlake_nalog_prelaz` kaže da je arhiva već potvrđena. (2) Jedan neispravan zapis je sakrivao SVE tačke, slike, vlake ili mjerenja, a prvi sljedeći upis ih je brisao. **Spisak terenskih podataka čitati samo kroz `_lsNiz(ključ, uslov)`**: vraća ispravno, a original ostaje pod `<ključ>_ostecen`. (3) Oštećen red za slanje je zaustavljao svako slanje; `_OL.popraviRed` ide prvi pri pokretanju, a neposlane vlake se same vraćaju u red. (4) Uz punu memoriju je „✓ Sačuvano” prekrivalo „NEMA MJESTA”; takvo upozorenje sad stoji crveno 6 s. Test: `podaci-733.py`. Na telefonu nije gledano.
- v7.3.4, **završna provjera, dio 2: Android (Java)**. **Java se sada kompajlira i u sandboxu** (android.jar i .aar sa `dl.google.com`, `javac --release 8`), pa se ne čeka CI za grešku u tipu. (1) Most prema telefonu (`addJavascriptInterface`) na već otvorenoj stranici ostaje vezan za stari prozor; poslije izbacivanja iz pokrenutih aplikacija i ponovnog otvaranja usred snimanja, „Završi” bi uništio prikaz. **Nova metoda za stranicu ide u `Mostovi.java`**, koji poziv šalje trenutnom prozoru. (2) Pauza/Stop iz obavijesti: receiver je bio vezan za prozor, a Android ga odjavi s njim; sad je vezan za aplikaciju. (3) Automatski tamni mod, veličina slova i jezik su ponovo pravili prozor (nesačuvano nestane): `configChanges`. Nazad šalje aplikaciju u pozadinu, ne zatvara je. (4) Poslije „Odbaci” GPS servis je ostajao upaljen satima (`_gpsServisUgasi`). (5) Native tačka nosi i `s`, vrijeme po satu telefona; početak i pauza snimanja porede se s njim, ne sa satelitskim `t`. (6) Slika uslikana dok je telefon ugasio aplikaciju vraća se po pokretanju (`_fotoZaostala`). (7) Naziv sa „/” je obarao dijeljenje i čuvanje, a slika se slala bez vrste. Testovi: `ProzorSnimanjeTest` (emulator), `android-mostovi-734.test.js`, `zaostala-slika-734.py`. Na telefonu nije gledano.
- v7.3.5, **završna provjera, dio 3: Doznaka** (i jedna greška snimanja koja važi za vlaku, trag i pojas). (1) Poslije otključavanja ekrana native tačke se dopisuju u komadima; „Završi”, ⊕ krak ili pauza usred toga prekidali su dopunu, pa je od 3,6 km snimljenih s ugašenim ekranom ostajalo 250–500 m. Sad `_drainNativeGpsBuffer.dovrsi()` prvo upiše ostatak. **Svaka radnja koja mijenja ono što se snima zove ga na početku.** (2) Obiđena površina: cijeli pojas se sužavao na pola razmaka do kolege izmjerenog u jednoj tački (0,58 ha → 0,06); širina je sad uvijek puna, a preklop rješava `_dozPokrivenost`. (3) Uz ±20–35 m pojas nije snimao ništa; poslije 15 s prima i to. (4) Skok GPS-a preko 60 m nije ulazio u pojas, ali jeste u dužinu. (5) „Nazad” usred snimanja je tiho završavao pojas; sad pita. (6) Ko više nije član odjela slao je zahtjev za svaku tačku posebno. Testovi: `doznaka-dva-telefona-735.py` (dva telefona, server gubi odgovore; `<od> <do> <koraka>`), `doznaka-pojas-735.py` (površina se poredi s brojanjem po mreži 1 m). Na telefonu nije gledano.
- v7.3.6, **završna provjera, dio 4: karte i slojevi**. (1) Offline karta se mijenjala fajlom istog imena tako što se prvo obriše stara: neispravan fajl je ostavljao korisnika bez karte. Fajl se sad provjeri prije, a stara odlazi tek kad je nova sačuvana. Baza koja nije karta se odbija (bila je prazna podloga). (2) Kad radnik za SQLite padne, karta je ostajala prazna do ponovnog pokretanja, jer se „nije otvorena” pamtilo kao „pločice nema”; `_sqlRadnikVrati`. **Greška čitanja pločice se baca, `null` znači samo da pločice nema.** (3) Preuzimanje terena bez veze čekalo je rok za svaku od stotina pločica; staje poslije 5 neuspjeha i kasnije nastavlja. (4) KML: jedna neispravna tačka, razmak iza zareza ili prefiks `kml:` su obarali cijeli fajl (`_layerKmlSredi`, `pcs`); tekst bez oznake kodiranja i SHP bez `.cpg` čitaju se kao windows-1250 (č, ć, đ); jedan loš fajl ne zaustavlja ostale. Oštećen spisak slojeva se popravi, a nestao sadržaj se javi. (5) GeoPackage: nazivi kolona sa razmakom su se spajali u jedan, a sloj tačaka prije poligona je odbijao fajl (`_temKolone`). Test: `karte-736.py` (`<od> <do>` = nasumičan rad sa slojevima i gašenjem). **APK se na zahtjev ne objavljuje dok ne prođu svi dijelovi plana** (samo radna grana). Na telefonu nije gledano.
- v7.3.7, **završna provjera, dio 5: terenski alati**. (1) **Odjava usred snimanja traga je brisala sve sačuvane tragove**: spisak u memoriji se isprazni, a „Završi” iz obavijesti upiše samo novi trag preko njih. Odjava sad prvo završi i sačuva snimanje, a upisi tragova, mjerenja, tačaka i slika su zabranjeni dok niko nije prijavljen (`_appEntered`). (2) Dijeljenje kretanja je poslije odjave nastavljalo slati poziciju sljedećeg korisnika istog telefona. Poslije gašenja aplikacije korisnik sad dobije poruku da ga kolege ne vide, a uz staru poziciju bez GPS-a piše koliko je stara (`star`). Ime stiglo preko šifre se čisti (moglo je izvršiti kod). (3) Pošta: **spisak pročitan prije `await` ne smije se poslije upisati** (`_primljeniIzmijeni`), jer je brisalo ono što je u međuvremenu stiglo, a sa servera je već obrisano. (4) Mjerenje prekinuto gašenjem se vraća kao „Nezavršeno” (`tvlake_msr_nacrt`). (5) Obrisana fotografija je puni format ostavljala na telefonu; ostaje samo dok je koristi neki trag. Test: `alati-737.py` (`<od> <do>` = nasumičan rad uz gašenje i odjavu). Na telefonu nije gledano.
- v7.3.8, **završna provjera, dio 6: svi ekrani i brzina**. Automat otvara svaki ekran i pritisne svako dugme (tri uloge, telefon i računar, dan i noć, širok font, i dok se snima), a zatim nasumično dodiruje. (1) Zapis po vlaci u petlji: premještanje 20 vlaka je na srednjem telefonu trajalo 9 s, brisanje 20 zamrzavalo ekran 4 s, a vraćanje neposlanih u red pri pokretanju ~4 s. **Više vlaka odjednom ide samo kroz `_flushVise`, `_vlPreimenujVise` i `_sbDeleteVise`** (jedan zapis, sve ili ništa; red se grupiše kroz `_OL.grupa`), a `renameVlaka` i `sbDeleteVlaka` su isti put za jednu. (2) Dodir na „Pregled puta" poslije završenog vođenja je bacao grešku. (3) Natpisi preko ruba dugmeta uz širi font. Izmjereno na CPU 4× sa 80 vlaka i 15 dugih tragova: nijedna radnja preko 0,35 s, memorija poslije 27 krugova kroz sve ekrane ne raste. Test: `ekrani-738.py`. Na telefonu nije gledano.
- v7.3.8, **Dužina vlaka (Word) bez zona ili po transportnim zonama** (izričit zahtjev): zadano je „Bez zona", jedan spisak svega; „Transportne zone" daje odvojen spisak, zbir i STDP za svaku (I/II/III jednim dodirom po vlaci i kraku, krak prati svoju vlaku). **STDP je prosjek kolone dužina** (isti broj koji obrazac zove „Prosječna dužina vlaka"); korisnik je potvrdio. Projekat kojem su zone ranije određene ostaje na zonama. Test: `word-669.py`.
- v7.3.8, **šta nijedan test ne izvršava** mjeri `tests/perf/pokrivenost.cjs`; spisak i provjere za pravi telefon su u `docs/PROVJERA_2027-01-01.md`. Tim putem nađeno: „Predaj projekat" nikad nije radio (RLS) → `predaj_projekat`, **migracija `20270101_predaj_projekat.sql` RUČNO** (zajedno sa 20261231 u `supabase/pokreni_na_serveru_2027-01-01.sql`); uvoz KML-a u Doznaci ide kroz isti `impVlakaOpen`/`impVlakaFile`; „Uredi" svuda ide kroz `_vlUredi`. **Automat koji pritišće dugmad mora provjeriti da je dugme stvarno pritisnuto** (spisak se iscrta ponovo, pa staro više ne postoji). Testovi: `pokrivenost-738.py`, `ekrani-podaci-738.py`, `teren3d-mjerenje-738.py`.
- v7.3.9, **pređen i ostatak koda** (bilo 94 %, sad 99,5 % funkcija izvršeno u testovima; ostatak u `docs/PROVJERA_2027-01-01.md`). Obrisano ~1000 redova bez ulaza: alat „addline", `#sqlmap-modal`, `#postavke-panel`, predučitavanje pločica, GeoTIFF u 3D-u. **`tests/perf/ostrva.cjs`** (u testovima) traži funkcije koje zovu samo jedna drugu. Ispravljeno: razmaknica je usred snimanja upisivala sirovu tačku; poruke o offline karti (`_sqlmapStatus`) su išle u nedostižan prozor; GeoJSON granice ne zauzimaju memoriju terenskih podataka (`_GEOJSON_MAX`) i odbijaju metre; krak nacrtan rukom se veže tačno na vlaku. Pri brisanju CSS selektora paziti na `html[data-field-theme=day] #x,html…` (dnevni mod je pao na tome). Testovi: `pokrivenost-739.py` (a–h), `teren3d-ostalo-739.py`, `ciste-funkcije-739.test.js`. Na telefonu nije gledano.
- v7.4.0, **„Prikaži vlake” i dodir samo u aktivnom projektu** (izričit zahtjev, ne vraćati ponudu aktiviranja na dodir iz v6.5.0). Kvačica je u Projektu ispod skice i na svakoj kartici u spisku projekata (`_projVlakePrikazi`, `tvlake_hidden_projekti`, samo prikaz na ovom telefonu); zamijenila je red „Sakrij vlake” u Više. Sakrivena vlaka nema ni oznake ni lagere: `updateVlakaLabel` ih ne pravi, a vraća ih `_updVlakeMapVisibility`. Snimanje i Studio vlake odjela vrate na kartu (`_projVlakeOtkrij`), a dok se snima ne mogu se sakriti. **Dodir i uređivanje: samo `_vlUAktivnom(v)`**; vlake ostalih odjela se vide, a dodir prolazi na ono ispod njih (KML, mjerenje). Novi put koji otvara ili uređuje vlaku mora pitati istu funkciju. Zadnjih 30 funkcija bez testa je zatvoreno; šta ostaje za telefon i server piše u `docs/PROVJERA_2027-01-01.md`. Test: `prikazi-vlake-740.py`. Na telefonu nije gledano.
- v7.4.1, **štampa, prozor kroz papir, dugme „Ref.“** (izričit zahtjev). Štampa: izbor u zaglavlju panela (`_stpSta`, `#stk-sta`): Sve na karti / Aktivni projekat / Prazna karta. „Aktivni“ ide kroz `_updVlakeMapVisibility` (`var _stpSamo`), „Prazna“ je CSS nad Leaflet panevima (`body.stampa-prazno`), ništa se ne skida; ne pamti se. Poravnaj → **Prozor**: zaokruženi dio papira se probuši i vidi se karta ispod; stoji na terenu, papir klizi oko njega, nestaje na Gotovo. **Dugme „Ref. · Prikaži“ ostaje dok na telefonu postoji ijedna referentna karta** (ranije je nestajalo poslije crvenog X ili sakrivanja u listi, pa se nije moglo naći); X samo skida papir. Panel štampe ne smije preći 310 px na telefonu. Test: `stampa-prozor-741.py`. Na telefonu nije gledano.
