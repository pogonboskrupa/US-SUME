# Ažuriranje aplikacije iz same aplikacije (v5.0.3)

Meni → **Ažuriraj aplikaciju** preuzme novi APK i instalira ga kroz Android
PackageInstaller sesiju, uz zahtjev sistemu da ne traži ponovnu potvrdu
(PIN/otisak).

## Šta korisnik može očekivati

- Tiho ažuriranje (bez PIN-a/otiska) je **moguće samo** na Androidu 12+ i samo
  ako je prethodnu verziju instalirala sama aplikacija.
- **Prva instalacija** (iz preglednika ili Files) i **prvo ažuriranje iz
  aplikacije** se i dalje potvrđuju ručno.
- Pri ažuriranju se aplikacija sama zatvori i ponovo otvori.
- Potpuno tiha instalacija bez ikakve potvrde nije moguća na običnom telefonu.
  Sistem ili proizvođač (npr. Xiaomi HyperOS, Samsung Auto Blocker) može i dalje
  tražiti PIN. Tada u sigurnosnim postavkama telefona treba dozvoliti
  instalaciju za ovu aplikaciju. Aplikacija u tom slučaju sama prikaže sistemski
  dijalog (rezerva `STATUS_PENDING_USER_ACTION`).

## Tehnički

- `MainActivity.UpdateBridge.instalirajSesijom`: `SessionParams` sa
  `MODE_FULL_INSTALL`, na API 31+ `setRequireUserAction(USER_ACTION_NOT_REQUIRED)`,
  upis u `session.openWrite`, `fsync`, `commit` sa eksplicitnim `PendingIntent`-om.
- Rezultat prima dinamički `BroadcastReceiver`; `STATUS_PENDING_USER_ACTION`
  pokreće `EXTRA_INTENT` sa `FLAG_ACTIVITY_NEW_TASK`. Ako sesija ne uspije,
  pada se na stari `ACTION_VIEW` tok.
- Nema root, accessibility ni device-owner zaobilaznica.
- **Java se kompajlira samo u CI-ju, a ponašanje potvrđuje samo pravi uređaj**
  (ne emulator, ne test).
