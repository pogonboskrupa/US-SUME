package ba.spd.uss.vlake;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.Notification;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.PowerManager;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.DownloadListener;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.IntentFilter;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {

    private WebView webView;
    // Statički — preživljava uništenje OVE Activity instance. Kad korisnik potpuno
    // zatvori app (swipe iz recent apps) dok snimanje traje, Android zove Activity
    // onDestroy() (task je uklonjen), ali PROCES ostaje živ jer GpsService (foreground
    // servis) i dalje radi u istom procesu. Ako bismo tad uništili WebView, JS/GPS
    // watch bi umro zajedno s Activity-jem — notifikacija bi i dalje pisala "snima"
    // dok se stvarno ništa ne bilježi. Umjesto toga, WebView se NAMJERNO ne uništava
    // (vidi onDestroy) dok je isRecordingActive true — nastavlja da izvršava JS u
    // pozadini, "osiroćen" bez Activity-ja. Kad korisnik ponovo otvori app, onCreate
    // ga prepozna i PONOVO ISKORISTI (ne pravi novi WebView, ne zove loadUrl) — JS
    // stanje snimanja (vlake[]/_tragPts/watchPosition) ostaje netaknuto.
    private static WebView sWebView;
    // Isti razlog kao sWebView: dok je snimanje aktivno kad se Activity uništi,
    // onDestroy() NE smije unregistrovati ovaj receiver (inače Pauza/Stop dugmad
    // na notifikaciji tiho prestanu raditi dok je app zatvoren). Statički, da
    // sljedeći onCreate() (ponovno otvaranje app-a dok se i dalje snima) prepozna
    // već-registrovani receiver i PONOVO GA ISKORISTI umjesto da registruje drugi
    // (dupli receiver = svaka notifikacijska akcija bi se izvršila dvaput).
    private static BroadcastReceiver sRecActionReceiver;
    private boolean reusedWebView = false;
    private FrameLayout webRoot;
    private final java.util.ArrayDeque<Long> rendererRestarts = new java.util.ArrayDeque<>();
    private ValueCallback<Uri[]> fileCallback;
    private WebViewAssetLoader assetLoader;
    private static OfflineMaps offlineMaps;
    private static MapDownloadCatalog mapDownloads;
    private static KmlDownloads kmlDownloads;
    // Stranica ih zove kroz Mostovi — vidi tamo zašto ne direktno.
    final DownloadBridge download = new DownloadBridge();
    final GpsBridge gps = new GpsBridge();
    final ShareBridge share = new ShareBridge();
    final UpdateBridge update = new UpdateBridge();
    final DeviceBridge device = new DeviceBridge();
    final PrintBridge print = new PrintBridge();
    private volatile boolean mapFilePicker;

    private static final int REQ_FILE = 1;
    private static final int REQ_PERMS = 2;
    private static final int REQ_BG_LOC = 3;
    private static final int REQ_CAMERA = 4;
    private static final int REQ_CAPTURE = 5;
    private static final int REQ_CAPTURE_PERM = 6;
    private android.webkit.PermissionRequest pendingCameraRequest;
    private Uri pendingCaptureUri;
    private static volatile File zaostala;
    private File pendingCaptureFile;
    // Postavlja se preko GpsBridge dok GPS snimanje (vlaka/trag/pojas) traje.
    // WebView.onPause() je dokumentovano da "best-effort pauzira geolocation" —
    // ako se pozove dok se snima, navigator.geolocation.watchPosition() prestaje
    // primati nove tačke čim korisnik izađe iz app-a (ekran ugašen ili prebačen
    // na drugu app), pa snimanje vlake/traga/pojasa izgleda "prekinuto" iako je
    // foreground servis i dalje aktivan. Zato onPause() u Activity-ju MORA
    // preskočiti webView.onPause() dok je snimanje u toku.
    // STATIC (ne instance polje) — mora preživjeti uništenje ove Activity instance
    // dok je sWebView "osiroćen" u pozadini (vidi napomenu gore); nova Activity
    // instanca poslije ponovnog otvaranja app-a čita ISTU vrijednost.
    private static volatile boolean isRecordingActive = false;
    // Stranica traži da radi i bez ekrana (dijeljenje kretanja) — vidi GpsBridge.radiUPozadini.
    private static volatile boolean radiUPozadini = false;
    private boolean cuva = false;

    // Bez snimanja: sat vremena zaštite od gašenja dok je ekran ugašen ili je otvorena druga aplikacija.
    private void cuvajAplikaciju(boolean ukljuci) {
        if (ukljuci == cuva) return;
        if (ukljuci && (isRecordingActive || isFinishing()
                || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
                        != PackageManager.PERMISSION_GRANTED)) return;
        cuva = ukljuci;
        Intent i = new Intent(this, GpsService.class);
        i.setAction(ukljuci ? "cuvaj" : "pusti");
        i.putExtra("radi", radiUPozadini);
        // startService, ne startForegroundService: ako Android odbije prvi plan, ne smije srušiti aplikaciju.
        try { startService(i); } catch (RuntimeException e) { cuva = false; }
    }
    private static final String APP_URL =
            "https://appassets.androidplatform.net/assets/index.html";

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Mostovi.prozor = this;

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
        }

        if (sWebView != null) {
            // Ponovno otvaranje app-a dok je snimanje preživjelo u pozadini (vidi
            // napomenu kod sWebView) — iskoristi ISTI WebView, ne pravi novi i ne
            // zovi loadUrl (to bi resetovalo JS stanje i prekinulo snimanje).
            webView = sWebView;
            reusedWebView = true;
            ViewGroup oldParent = (ViewGroup) webView.getParent();
            if (oldParent != null) oldParent.removeView(webView);
        } else {
            // Bez setLayerType(LAYER_TYPE_HARDWARE): WebView već crta kroz
            // hardverski ubrzan prozor; dodatni View sloj tjera cijeli sadržaj kroz
            // još jednu ekransku GPU teksturu. Na slabijem GPU-u/4 GB RAM-a to je
            // davalo prazne dijelove panela i karte kad compositor ostane bez memorije.
            webView = new WebView(this);
            sWebView = webView;
        }
        // WebView ide u omotač kojem se donji padding podešava na visinu
        // tastature (vidi primijeniTastaturu). Direktno setContentView(webView)
        // + edge-to-edge/immersive = Android IGNORIŠE adjustResize, pa WebView
        // ostaje pune visine i sve što je prikačeno za dno (donji listovi,
        // dijalozi) završi ISPOD tastature.
        FrameLayout root = new FrameLayout(this);
        webRoot = root;
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        primijeniTastaturu(root);

        if("ba.spd.uss.vlake.OPEN_MAP_DOWNLOADS".equals(getIntent().getAction()))MapDownloadService.openRequested=true;
        hideSystemUI();
        requestPermissions();
        // WebViewClient/WebChromeClient drže referencu na prozor pa se uvijek vežu na novi.
        if (savedInstanceState != null && savedInstanceState.getString("slika") != null)
            pendingCaptureFile = new File(savedInstanceState.getString("slika"));
        setupWebView();
        registerRecActionReceiver();
        ocistiPodijeljeno();

        if (!reusedWebView) {
            // Ne restoreState: aplikacija sama vraća svoje stanje, a stanje koje WebView ne prepozna
            // (npr. poslije ažuriranja WebView-a) ostavi prazan bijeli ekran.
            webView.loadUrl(APP_URL);
        }
    }

    @SuppressLint({"SetJavaScriptEnabled", "AllowAllHostsInWebView"})
    private void setupWebView() {
        // Android autofill (Google) nudi spremljene prijave preko polja PIN-a i prekida
        // kucanje; autocomplete="off" u HTML-u ga NE zaustavlja. Aplikacija ima vlastitu
        // prijavu, pa autofill nema šta da nudi.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        }
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(false);
        ws.setAllowContentAccess(true);
        ws.setAllowFileAccessFromFileURLs(false);
        ws.setAllowUniversalAccessFromFileURLs(false);
        ws.setGeolocationEnabled(true);
        // LOAD_DEFAULT (ne LOAD_CACHE_ELSE_NETWORK!): LOAD_CACHE_ELSE_NETWORK koristi
        // keširan odgovor BEZ OBZIRA na starost — ignoriše Cache-Control/no-cache
        // zaglavlja čak i dok je internet dostupan. Za CDN biblioteke (Leaflet, turf...)
        // to je bezopasno, ali za Supabase API pozive (npr. "da li me je admin odobrio?")
        // znači da WebView zauvijek servira PRVI keširani odgovor umjesto svježeg —
        // korisnik registrovan na APK-u ostaje zaglavljen na "čeka se odobrenje" i
        // nakon što ga admin odobri na webu, jer APK nikad stvarno ne pita server
        // ponovo. LOAD_DEFAULT poštuje stvarna cache zaglavlja sa servera: CDN fajlovi
        // se i dalje keširaju (imaju long max-age), a Supabase odgovori (bez cache
        // zaglavlja ili no-cache) se uvijek dohvataju svježe kad ima interneta.
        ws.setCacheMode(WebSettings.LOAD_DEFAULT);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setTextZoom(100);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            ws.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        }

        if (offlineMaps == null) offlineMaps = new OfflineMaps(this);
        if (mapDownloads == null) try { mapDownloads = MapDownloadCatalog.shared(this, offlineMaps); }
        catch (Exception e) { android.util.Log.w("MapCatalog", "Katalog karata nije dostupan"); }
        if (kmlDownloads == null) kmlDownloads = new KmlDownloads(getApplicationContext());
        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .addPathHandler("/offline-maps/", offlineMaps)
                .addPathHandler("/drive-kml/", kmlDownloads)
                .build();

        if (!reusedWebView) {
            webView.addJavascriptInterface(new Mostovi.Download(), "AndroidDownload");
            webView.addJavascriptInterface(new Mostovi.Gps(), "AndroidGps");
            webView.addJavascriptInterface(new Mostovi.Share(), "AndroidShare");
            webView.addJavascriptInterface(new AppNotifBridge(getApplicationContext()), "AndroidNotif");
            webView.addJavascriptInterface(new Mostovi.Update(), "AndroidUpdate");
            webView.addJavascriptInterface(new Mostovi.Device(), "AndroidDevice");
            webView.addJavascriptInterface(new Mostovi.Print(), "AndroidPrint");
            webView.addJavascriptInterface(new ReferenceOcrBridge(webView), "AndroidReferenceOcr");
            webView.addJavascriptInterface(offlineMaps.new Bridge(webView, () -> Mostovi.prozor.mapFilePicker = true), "AndroidOfflineMaps");
            if (mapDownloads != null) webView.addJavascriptInterface(mapDownloads.new Bridge(webView), "AndroidMapDownloads");
            webView.addJavascriptInterface(kmlDownloads.new Bridge(webView), "AndroidKmlDownloads");
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view,
                    WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("https://appassets.androidplatform.net/")) {
                    return false;
                }
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    startActivity(intent);
                } catch (Exception ignored) {}
                return true;
            }

            // Na telefonima sa malo RAM-a Android ubija WebView renderer proces
            // (OOM) — bez ovog override-a (API 26+) WebView tad ruši CIJELU
            // aplikaciju. Ovako se pravi novi WebView i stranica se učita ispočetka;
            // GpsService i NativeGpsBuffer rade dalje, a _crashCheck pri startu
            // vraća snimanje iz 30 s snapshota + native bafera.
            @android.annotation.TargetApi(Build.VERSION_CODES.O)
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                zamijeniMrtviWebView(view, detail != null && detail.didCrash());
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                // Reload/navigacija resetuje JS stanje (recOn/_tragOn/_dozGpsOn = false),
                // ali native isRecordingActive bi bez ovoga ostao zaglavljen na true —
                // onPause() bi ZAUVIJEK preskakao webView.onPause() (GPS + JS rade u
                // pozadini trajno = prazna baterija). Nova stranica = snimanje ne postoji.
                isRecordingActive = false;
                radiUPozadini = false;
                super.onPageStarted(view, url, favicon);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin,
                    GeolocationPermissions.Callback callback) {
                callback.invoke(origin, true, true);
            }

            // getUserMedia({video:true}) za QR skener (dijeljenje pojaseva) — bez ovog
            // override-a WebView tiho odbija svaki kamera zahtjev, čak i ako app ima
            // CAMERA dozvolu u manifestu. Ako runtime dozvola još nije data, zatraži je
            // pa odgovori tek u onRequestPermissionsResult.
            @Override
            public void onPermissionRequest(final android.webkit.PermissionRequest request) {
                boolean wantsCamera = false;
                for (String res : request.getResources()) {
                    if (android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) wantsCamera = true;
                }
                if (!wantsCamera) { request.deny(); return; }
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                        == PackageManager.PERMISSION_GRANTED) {
                    request.grant(request.getResources());
                } else {
                    pendingCameraRequest = request;
                    ActivityCompat.requestPermissions(MainActivity.this,
                            new String[]{Manifest.permission.CAMERA}, REQ_CAMERA);
                }
            }

            // Bez ovih override-a WebView za JS alert()/confirm() prikazuje SVOJ
            // default dijalog sa naslovom "The page at 'https://appassets...' says:"
            // (URL porijekla umjesto imena aplikacije) — zbunjujuće za korisnika jer
            // app nikad ne izgleda kao da je učitana sa "web stranice". Ovdje pravimo
            // identičan dijalog ali sa nazivom aplikacije kao naslovom.
            @Override
            public boolean onJsAlert(WebView view, String url, String message,
                    final android.webkit.JsResult result) {
                // WebView (i JS u njemu) namjerno ostaje živ dok se Activity gasi
                // (snimanje u pozadini) — alert() u tom prozoru bi bacio
                // BadTokenException pri show(). Otkaži i preskoči dijalog.
                if (isFinishing() || isDestroyed()) { result.cancel(); return true; }
                new android.app.AlertDialog.Builder(MainActivity.this)
                        .setTitle(getString(R.string.app_name))
                        .setMessage(message)
                        .setPositiveButton(android.R.string.ok,
                                (dialog, which) -> result.confirm())
                        .setOnCancelListener(dialog -> result.cancel())
                        .setCancelable(false)
                        .show();
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message,
                    final android.webkit.JsResult result) {
                if (isFinishing() || isDestroyed()) { result.cancel(); return true; }
                new android.app.AlertDialog.Builder(MainActivity.this)
                        .setTitle(getString(R.string.app_name))
                        .setMessage(message)
                        .setPositiveButton(android.R.string.ok,
                                (dialog, which) -> result.confirm())
                        .setNegativeButton(android.R.string.cancel,
                                (dialog, which) -> result.cancel())
                        .setOnCancelListener(dialog -> result.cancel())
                        .setCancelable(false)
                        .show();
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView wv,
                    ValueCallback<Uri[]> filePathCallback,
                    FileChooserParams fileChooserParams) {
                if (fileCallback != null) {
                    fileCallback.onReceiveValue(null);
                }
                fileCallback = filePathCallback;
                Intent intent = fileChooserParams.createIntent();
                if (mapFilePicker) {
                    intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("*/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                }
                // createIntent() je uvijek ACTION_GET_CONTENT (galerija/fajlovi) i
                // ignoriše <input capture> — bez ovoga "Kamera" otvara galeriju.
                if (fileChooserParams.isCaptureEnabled() && acceptsImages(fileChooserParams)) {
                    if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                            == PackageManager.PERMISSION_GRANTED) {
                        launchCameraCapture();
                    } else {
                        ActivityCompat.requestPermissions(MainActivity.this,
                                new String[]{Manifest.permission.CAMERA}, REQ_CAPTURE_PERM);
                    }
                    return true;
                }
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,
                        fileChooserParams.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                return launchFilePicker(intent);
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent,
                    String contentDisposition, String mimetype, long contentLength) {
                if (url.startsWith("blob:")) {
                    webView.evaluateJavascript(
                        "(function(){" +
                        "var x=new XMLHttpRequest();" +
                        "x.open('GET','" + url.replace("'", "\\'") + "',true);" +
                        "x.responseType='blob';" +
                        "x.onload=function(){" +
                        "  var r=new FileReader();" +
                        "  r.onload=function(){" +
                        "    var fn=document.querySelector('a[download]');" +
                        "    var name=fn?fn.download:'download';" +
                        "    AndroidDownload.save(name,r.result);" +
                        "  };" +
                        "  r.readAsDataURL(x.response);" +
                        "};" +
                        "x.send();" +
                        "})()", null);
                }
            }
        });

        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
    }

    // Naziv dolazi iz naziva traga/odjela ("Odjel 12/a"): kosa crta bi bila podfolder kojeg nema.
    static String imeFajla(String ime) {
        String n = ime == null ? "" : ime.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "-").trim();
        if (n.length() > 120) {
            int t = n.lastIndexOf('.');
            String nastavak = t > 0 && n.length() - t <= 10 ? n.substring(t) : "";
            n = n.substring(0, 120 - nastavak.length()) + nastavak;
        }
        return n.isEmpty() || n.equals(".") || n.equals("..") ? "fajl" : n;
    }

    // Bez prave vrste Viber/WhatsApp sliku pošalje kao dokument ili se uopšte ne ponude.
    static String vrstaFajla(String ime) {
        String n = ime.toLowerCase(java.util.Locale.ROOT);
        if (n.endsWith(".kml")) return "application/vnd.google-earth.kml+xml";
        if (n.endsWith(".kmz")) return "application/vnd.google-earth.kmz";
        if (n.endsWith(".gpx")) return "application/gpx+xml";
        if (n.endsWith(".geojson")) return "application/geo+json";
        if (n.endsWith(".json")) return "application/json";
        if (n.endsWith(".csv")) return "text/csv";
        if (n.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        if (n.endsWith(".txt")) return "text/plain";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".pdf")) return "application/pdf";
        if (n.endsWith(".html")) return "text/html";
        return "application/octet-stream";
    }

    class DownloadBridge {
        public void save(String naziv, String dataUrl) {
            final String filename = imeFajla(naziv);
            try {
                String base64 = dataUrl.substring(dataUrl.indexOf(",") + 1);
                byte[] data = Base64.decode(base64, Base64.DEFAULT);

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
                    values.put(MediaStore.Downloads.MIME_TYPE,
                            vrstaFajla(filename));
                    values.put(MediaStore.Downloads.RELATIVE_PATH,
                            Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContentResolver().insert(
                            MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    // Bez ovoga je pisalo "Sačuvano" i kad fajl nije nastao.
                    if (uri == null) throw new IOException("telefon ne dozvoljava upis u Downloads");
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                        if (os == null) throw new IOException("fajl se ne može otvoriti");
                        os.write(data);
                    }
                } else {
                    File dir = Environment.getExternalStoragePublicDirectory(
                            Environment.DIRECTORY_DOWNLOADS);
                    File file = new File(dir, filename);
                    if (!dir.exists()) dir.mkdirs();
                    try (FileOutputStream fos = new FileOutputStream(file)) { fos.write(data); }
                }

                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Sačuvano u Downloads: " + filename,
                        Toast.LENGTH_SHORT).show());
            } catch (Exception | OutOfMemoryError e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Greška pri čuvanju: " + (e instanceof OutOfMemoryError ? "fajl je prevelik za memoriju telefona" : e.getMessage()),
                        Toast.LENGTH_SHORT).show());
            }
        }
    }

    // ── Auto-update: preuzmi i instaliraj najnoviji APK direktno iz app-a ──
    // Zašto postoji: "Ažuriraj aplikaciju" u Meniju je ranije za APK korisnike
    // samo otvarala GitHub Actions listu radnji — korisnik je morao ručno naći
    // zadnji uspješan build, prijaviti se na GitHub, skinuti .zip artefakt
    // (Actions artefakti traže login i ističu za 90 dana), raspakovati ga i
    // instalirati. GitHub Release je JAVNO dostupan preko stabilnog URL-a bez
    // prijave (codex-webview.yml ga objavljuje/ažurira poslije svakog uspješnog
    // builda) — ovaj most ga nalazi preko API-ja i instalira jednim tapom.
    //
    // /releases/latest NIJE korišten namjerno — taj GitHub endpoint EKSPLICITNO
    // isključuje prerelease objave, a CI ovdje objavljuje baš prerelease (debug
    // build, ne zvaničan release). Zato se čita obična lista (/releases,
    // sortirana najnovije-prvo) i uzima prvi element.
    // Prekid koji je tražio KORISNIK (dugme Otkaži) — odvojen od mrežnog kvara da
    // se ne bi ponovo pokušavao i da se ne javlja kao greška veze.
    private static class OtkazanoException extends IOException {
        OtkazanoException() { super("otkazano"); }
    }

    private static final java.util.concurrent.atomic.AtomicBoolean azuriranjeRadi =
            new java.util.concurrent.atomic.AtomicBoolean(false);
    private static volatile boolean otkazano = false;

    class UpdateBridge {
        private static final String RELEASES_URL =
                "https://api.github.com/repos/pogonboskrupa/US-SUME/releases?per_page=20";
        // Rezerva kad API odbije: github.com web feed nije pod API limitom
        // (60 zahtjeva/h po IP-u bez prijave — na mobilnoj mreži IP dijeli mnogo
        // korisnika, pa API zna vratiti 403 iako veza radi). Uključuje i prerelease.
        private static final String RELEASES_ATOM =
                "https://github.com/pogonboskrupa/US-SUME/releases.atom";
        private static final String DOWNLOAD_BASE =
                "https://github.com/pogonboskrupa/US-SUME/releases/download/";
        private static final String STALNI_APK =
                "https://github.com/pogonboskrupa/US-SUME/releases/latest/download/app-debug.apk";
        private int zadnjiApiStatus = 0;
        // Terenska veza zna pući usred preuzimanja (slab signal, prelaz Wi-Fi <->
        // mobilni, promjena ćelije) — to je bio uzrok "SocketException". Svaki
        // sljedeći pokušaj NASTAVLJA od već preuzetog bajta (HTTP Range), ne od nule.
        private static final int MAX_POKUSAJA = 6;
        private static final long NAPREDAK_MS = 300;
        private final java.util.concurrent.atomic.AtomicBoolean radi = azuriranjeRadi;
        private volatile boolean preuzimanjePocelo = false;
        private long zadnjiNapredak = 0;

        public void checkAndInstall() {
            if (!radi.compareAndSet(false, true)) return;
            otkazano = false;
            preuzimanjePocelo = false;
            new Thread(() -> {
                PowerManager.WakeLock wl = null;
                try {
                    PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                    if (pm != null) {
                        wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "DendroMap:update");
                        wl.acquire(15 * 60 * 1000L);
                    }
                    tok();
                } catch (OtkazanoException e) {
                    napredak("otkazano", 0, 0, null, "Preuzimanje otkazano");
                } catch (Exception e) {
                    napredak("greska", 0, 0, null, opisGreske(e));
                } finally {
                    if (wl != null && wl.isHeld()) { try { wl.release(); } catch (Exception ignored) {} }
                    radi.set(false);
                }
            }, "DendroMap-update").start();
        }

        public void cancel() { otkazano = true; }

        private void tok() throws IOException, org.json.JSONException {
            napredak("provjera", 0, 0, null, "Provjeravam novu verziju…");
            org.json.JSONObject rel = null;
            IOException apiGreska = null;
            for (int i = 0; i < 2 && rel == null; i++) {
                try { rel = dohvatiJson(RELEASES_URL); }
                catch (IOException e) { apiGreska = e; android.util.Log.w("DendroUpdate", "API provjera pala", e); }
                if (rel == null && zadnjiApiStatus != 0) break; // server je odgovorio — ponavljanje ne pomaže
            }
            if (rel == null) {
                try { rel = dohvatiIzFeeda(); }
                catch (IOException e) { android.util.Log.w("DendroUpdate", "feed provjera pala", e); }
            }
            if (rel == null) {
                try { rel = dohvatiIzStalnogLinka(); }
                catch (IOException e) { android.util.Log.w("DendroUpdate", "stalni link provjera pala", e); }
            }
            if (rel == null) {
                String razlog;
                if (zadnjiApiStatus == 403 || zadnjiApiStatus == 429)
                    razlog = "server je privremeno ograničio broj provjera (HTTP " + zadnjiApiStatus + "). Pokušaj ponovo za 15–60 minuta ili na drugoj mreži (Wi-Fi).";
                else if (zadnjiApiStatus != 0)
                    razlog = "server je odgovorio HTTP " + zadnjiApiStatus + ". Pokušaj ponovo za par minuta.";
                else if (apiGreska != null)
                    razlog = kratkiRazlog(apiGreska) + ". Provjeri vezu pa pokušaj ponovo.";
                else
                    razlog = "server ne odgovara. Pokušaj ponovo za par minuta.";
                napredak("greska", 0, 0, null, "Ne mogu provjeriti novu verziju — " + razlog);
                return;
            }
            String tag = rel.optString("tag_name", "");
            String verNova = tag.startsWith("v") ? tag.substring(1) : tag;
            // NE BuildConfig.VERSION_NAME — od AGP 8.0 se BuildConfig ne generiše
            // podrazumijevano. PackageManager vraća verziju STVARNO instaliranog APK-a;
            // "-debug" sufiks čisti parseSegment().
            String verTrenutna = "0";
            try {
                verTrenutna = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception ignored) {}
            if (verNova.isEmpty() || !jeNovija(verNova, verTrenutna)) {
                napredak("najnovija", 0, 0, verTrenutna, "Već imaš najnoviju verziju (v" + verTrenutna + ")");
                return;
            }

            String apkUrl = null;
            String apkApiUrl = null;
            long apkVelicina = -1;
            String apkDigest = null;
            org.json.JSONArray assets = rel.optJSONArray("assets");
            if (assets != null) {
                for (int i = 0; i < assets.length(); i++) {
                    org.json.JSONObject a = assets.getJSONObject(i);
                    // Release je vidljiv PRIJE nego CI završi upload APK-a (state "starter"/"new");
                    // URL tada vraća 404/504 sa GitHub CDN-a. Uzima se samo potpuno postavljen fajl.
                    if (a.optString("name", "").endsWith(".apk")
                            && "uploaded".equals(a.optString("state", "uploaded"))) {
                        apkUrl = a.optString("browser_download_url", null);
                        apkApiUrl = a.optString("url", null);
                        apkVelicina = a.optLong("size", -1);
                        apkDigest = a.isNull("digest") ? "" : a.optString("digest", "");
                        break;
                    }
                }
            }
            if (apkUrl == null) {
                napredak("greska", 0, 0, verNova, "Nova verzija v" + verNova + " se upravo objavljuje — APK još nije postavljen. Pokušaj za 2–3 minute.");
                return;
            }

            File dir = new File(getCacheDir(), "update");
            if (!dir.exists() && !dir.mkdirs()) throw new IOException("ne mogu napraviti folder za preuzimanje");
            File apk = new File(dir, "US-SUME-v" + verNova + ".apk");
            File dio = new File(dir, apk.getName() + ".part");
            ocistiStare(dir, apk.getName(), dio.getName());

            // Već preuzet i potpun (npr. korisnik je otkazao Android instalaciju pa
            // tapnuo "Instaliraj ponovo") — ne skida se ponovo.
            boolean gotov = apk.exists() && (apkVelicina <= 0 || apk.length() == apkVelicina)
                    && UpdateFileValidation.matchesDigest(apk, apkDigest);
            if (!gotov) {
                if (apk.exists()) //noinspection ResultOfMethodCallIgnored
                    apk.delete();
                // API put prvo: github.com/.../releases/download zna dugo vraćati HTTP 504
                // (izmjereno 2026-11-08, i za starije verzije), dok api.github.com
                // assets/{id} uz Accept: application/octet-stream odmah preusmjeri na
                // isti CDN fajl. Stari URL ostaje rezerva.
                java.util.List<String> izvori = new java.util.ArrayList<>();
                if (apkApiUrl != null && apkApiUrl.startsWith("https://api.github.com/")) izvori.add(apkApiUrl);
                izvori.add(apkUrl);
                preuzmiSaNastavkom(izvori, dio, apkVelicina, verNova);
                // Veza koja se tiho zatvori prije kraja daje NEPOTPUN APK, a Android na
                // njemu javi samo "greška pri parsiranju paketa" — zato provjera veličine.
                if (apkVelicina > 0 && dio.length() != apkVelicina) {
                    throw new IOException("preuzet fajl nije potpun (" + dio.length() + " od " + apkVelicina + " B)");
                }
                if (!UpdateFileValidation.matchesDigest(dio, apkDigest)) {
                    dio.delete();
                    throw new IOException("APK nije ispravan: provjera sadržaja nije prošla. Pokušaj ponovo.");
                }
                if (!dio.renameTo(apk)) throw new IOException("ne mogu spremiti preuzeti fajl");
            }
            long v = apk.length();
            napredak("instalacija", v, v, verNova, "Otvaram Android instalaciju…");
            final String ver = verNova;
            runOnUiThread(() -> instalirajApk(apk, ver));
        }

        private void preuzmiSaNastavkom(java.util.List<String> izvori, File dio, long ukupno, String ver) throws IOException {
            int izvor = 0;
            preuzimanjePocelo = true;
            IOException zadnja = null;
            // Prekid POSLIJE stvarnog napretka (CDN zatvori dugu vezu, promjena ćelije)
            // ne troši pokušaj: nastavak ionako ide od preuzetog bajta. Troše ga samo
            // pokušaji bez ijednog novog bajta; ukupna kapa sprječava beskonačnu petlju.
            int pokusaj = 1;
            for (int krug = 1; krug <= 40; krug++) {
                if (otkazano) throw new OtkazanoException();
                long prije = dio.exists() ? dio.length() : 0;
                try {
                    preuzmiDio(izvori.get(izvor), dio, ukupno, ver, krug);
                    return;
                } catch (OtkazanoException e) {
                    throw e;
                } catch (IOException e) {
                    zadnja = e;
                    android.util.Log.w("DendroUpdate", "preuzimanje prekinuto (krug " + krug + ")", e);
                }
                long poslije = dio.exists() ? dio.length() : 0;
                boolean napredovalo = poslije > prije + 256 * 1024;
                if (!napredovalo) {
                    pokusaj++;
                    // Bez ijednog novog bajta: sljedeći pokušaj ide drugim putem do istog fajla.
                    izvor = (izvor + 1) % izvori.size();
                }
                if (pokusaj > MAX_POKUSAJA) break;
                boolean serverGreska = zadnja != null && zadnja.getMessage() != null && zadnja.getMessage().matches("HTTP 5\\d\\d");
                long cekaj = napredovalo ? 1000L : Math.min((serverGreska ? 5000L : 2000L) << (pokusaj - 2), serverGreska ? 30000L : 16000L);
                napredak("ponovo", poslije, ukupno, ver,
                        "Prekid (" + kratkiRazlog(zadnja) + ") — nastavljam za " + (cekaj / 1000) + " s"
                                + (napredovalo ? "" : " (pokušaj " + pokusaj + "/" + MAX_POKUSAJA + ")"));
                for (long t = 0; t < cekaj; t += 250) {
                    if (otkazano) throw new OtkazanoException();
                    try { Thread.sleep(250); } catch (InterruptedException ie) { throw new OtkazanoException(); }
                }
            }
            throw zadnja != null ? zadnja : new IOException("preuzimanje nije uspjelo");
        }

        private void preuzmiDio(String urlStr, File dio, long ukupno, String ver, int pokusaj) throws IOException {
            long vec = dio.exists() ? dio.length() : 0;
            if (ukupno > 0 && vec > ukupno) {
                //noinspection ResultOfMethodCallIgnored
                dio.delete();
                vec = 0;
            }
            if (ukupno > 0 && vec == ukupno) return;

            HttpURLConnection c = (HttpURLConnection) new URL(urlStr).openConnection();
            try {
                // Asset preusmjerava na CDN (objects.githubusercontent.com) — GET
                // redirect prati sam HttpURLConnection, Range zaglavlje ostaje.
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                c.setRequestProperty("User-Agent", "DendroMap-Android");
                if (urlStr.startsWith("https://api.github.com/")) c.setRequestProperty("Accept", "application/octet-stream");
                if (vec > 0) c.setRequestProperty("Range", "bytes=" + vec + "-");
                int status = c.getResponseCode();
                boolean nastavak;
                if (status == 206) {
                    if (!UpdateFileValidation.validRange(c.getHeaderField("Content-Range"), vec, ukupno)) {
                        dio.delete();
                        throw new IOException("Server nije potvrdio nastavak APK preuzimanja; pokušavam ispočetka");
                    }
                    nastavak = true;
                } else if (status == 200) {
                    // Server nije poslušao Range — kreće se ispočetka, bez miješanja
                    // starog i novog sadržaja u istom fajlu.
                    nastavak = false;
                    vec = 0;
                } else if (status == 416) {
                    //noinspection ResultOfMethodCallIgnored
                    dio.delete();
                    throw new IOException("HTTP 416");
                } else {
                    throw new IOException("HTTP " + status);
                }
                long ocekivano = ukupno > 0 ? ukupno
                        : (c.getContentLengthLong() > 0 ? vec + c.getContentLengthLong() : -1);
                long primljeno = vec;
                napredak("preuzimanje", primljeno, ocekivano, ver,
                        pokusaj > 1 ? "Nastavljam preuzimanje…" : "Preuzimam…");
                try (InputStream is = c.getInputStream();
                     FileOutputStream fos = new FileOutputStream(dio, nastavak)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = is.read(buf)) > 0) {
                        if (otkazano) throw new OtkazanoException();
                        fos.write(buf, 0, n);
                        primljeno += n;
                        long sad = System.currentTimeMillis();
                        if (sad - zadnjiNapredak >= NAPREDAK_MS) {
                            zadnjiNapredak = sad;
                            napredak("preuzimanje", primljeno, ocekivano, ver, "Preuzimam…");
                        }
                    }
                }
                if (ocekivano > 0 && primljeno < ocekivano) {
                    throw new IOException("veza zatvorena prije kraja");
                }
                napredak("preuzimanje", primljeno, ocekivano > 0 ? ocekivano : primljeno, ver, "Preuzeto");
            } finally {
                c.disconnect();
            }
        }

        private void ocistiStare(File dir, String zadrzi1, String zadrzi2) {
            File[] svi = dir.listFiles();
            if (svi == null) return;
            for (File f : svi) {
                String ime = f.getName();
                if (!ime.equals(zadrzi1) && !ime.equals(zadrzi2)) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            }
        }

        // throws org.json.JSONException: provjeren izuzetak u Androidovom org.json-u,
        // javac ga ne pušta neprijavljenog (vidi CLAUDE.md "Java strana").
        private org.json.JSONObject dohvatiJson(String urlStr) throws IOException, org.json.JSONException {
            URL u = new URL(urlStr);
            HttpURLConnection c = (HttpURLConnection) u.openConnection();
            try {
                c.setConnectTimeout(15000);
                c.setReadTimeout(15000);
                c.setRequestProperty("Accept", "application/vnd.github+json");
                c.setRequestProperty("User-Agent", "DendroMap-Android");
                int status = c.getResponseCode();
                zadnjiApiStatus = status == 200 ? 0 : status;
                if (status != 200) return null;
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                try (InputStream is = c.getInputStream()) {
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
                }
                // /releases (lista) vraća JSON NIZ. Redoslijed liste NIJE pouzdan
                // (draft i stariji release znaju doći prvi, a svježe objavljen kasniti
                // u keširanom odgovoru) pa se bira NAJVIŠA verzija, ne prvi element.
                org.json.JSONArray arr = new org.json.JSONArray(bos.toString("UTF-8"));
                org.json.JSONObject najbolji = null;
                String najboljaVer = "";
                for (int i = 0; i < arr.length(); i++) {
                    org.json.JSONObject r = arr.getJSONObject(i);
                    if (r.optBoolean("draft", false)) continue;
                    String t = r.optString("tag_name", "");
                    if (t.startsWith("v")) t = t.substring(1);
                    if (t.isEmpty()) continue;
                    if (najbolji == null || jeNovija(t, najboljaVer)) {
                        najbolji = r;
                        najboljaVer = t;
                    }
                }
                return najbolji;
            } finally {
                c.disconnect();
            }
        }

        /**
         * Najnovija objava iz web feeda (bez API limita). Vraća objekat istog oblika
         * kao API (tag_name + jedan asset), bez veličine i sažetka — provjera
         * cjelovitosti tada ide samo kroz Android instalaciju.
         */
        /**
         * Treća rezerva: stalni link .../releases/latest/download/app-debug.apk
         * preusmjerava (302) na .../releases/download/vX.Y.Z/app-debug.apk —
         * verzija se čita iz zaglavlja Location, bez API-ja i bez tijela odgovora.
         */
        private org.json.JSONObject dohvatiIzStalnogLinka() throws IOException, org.json.JSONException {
            HttpURLConnection c = (HttpURLConnection) new URL(STALNI_APK).openConnection();
            String loc;
            try {
                c.setInstanceFollowRedirects(false);
                c.setRequestMethod("HEAD");
                c.setConnectTimeout(15000);
                c.setReadTimeout(15000);
                c.setRequestProperty("User-Agent", "DendroMap-Android");
                int st = c.getResponseCode();
                if (st < 300 || st > 399) return null;
                loc = c.getHeaderField("Location");
            } finally {
                c.disconnect();
            }
            if (loc == null) return null;
            java.util.regex.Matcher m = java.util.regex.Pattern
                    .compile("/releases/download/(v\\d+(?:\\.\\d+)+)/").matcher(loc);
            if (!m.find()) return null;
            return objavaBezApi(m.group(1));
        }

        private org.json.JSONObject objavaBezApi(String tag) throws org.json.JSONException {
            org.json.JSONObject a = new org.json.JSONObject();
            a.put("name", "app-debug.apk");
            a.put("state", "uploaded");
            a.put("browser_download_url", DOWNLOAD_BASE + tag + "/app-debug.apk");
            org.json.JSONArray assets = new org.json.JSONArray();
            assets.put(a);
            org.json.JSONObject rel = new org.json.JSONObject();
            rel.put("tag_name", tag);
            rel.put("assets", assets);
            return rel;
        }

        private org.json.JSONObject dohvatiIzFeeda() throws IOException, org.json.JSONException {
            HttpURLConnection c = (HttpURLConnection) new URL(RELEASES_ATOM).openConnection();
            String xml;
            try {
                c.setConnectTimeout(15000);
                c.setReadTimeout(15000);
                c.setRequestProperty("User-Agent", "DendroMap-Android");
                if (c.getResponseCode() != 200) return null;
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                try (InputStream is = c.getInputStream()) {
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = is.read(buf)) > 0 && bos.size() < 2_000_000) bos.write(buf, 0, n);
                }
                xml = bos.toString("UTF-8");
            } finally {
                c.disconnect();
            }
            // Feed je sortiran najnovije-prvo; prvi link na /releases/tag/vX.Y.Z.
            java.util.regex.Matcher m = java.util.regex.Pattern
                    .compile("/releases/tag/(v\\d+(?:\\.\\d+)+)").matcher(xml);
            if (!m.find()) return null;
            return objavaBezApi(m.group(1));
        }

        private void instalirajApk(File apk, String ver) {
            long v = apk.length();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !getPackageManager().canRequestPackageInstalls()) {
                napredak("dozvola", v, v, ver,
                        "Dozvoli instalaciju iz ove aplikacije, vrati se i tapni Nastavi.");
                try {
                    startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getPackageName())));
                } catch (Exception ignored) {}
                return;
            }
            // Instalacija kroz PackageInstaller sesiju: na Androidu 12+ sistem smije preskočiti
            // potvrdu (USER_ACTION_NOT_REQUIRED) kad je ova aplikacija instalater prethodne verzije.
            // To je samo ZAHTJEV — sistem/proizvođač smije i dalje tražiti potvrdu (vidi primac).
            try {
                instalirajSesijom(apk, ver);
            } catch (Exception e) {
                // Rezerva: stari tok preko sistemskog instalatera paketa.
                try {
                    Uri uri = FileProvider.getUriForFile(MainActivity.this,
                            getPackageName() + ".fileprovider", apk);
                    Intent intent = new Intent(Intent.ACTION_VIEW);
                    intent.setDataAndType(uri, "application/vnd.android.package-archive");
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                    napredak("instalacija", v, v, ver,
                            "Potvrdi \"Instaliraj\" u Android prozoru. Aplikacija se zatim sama zatvori i otvori novu verziju.");
                } catch (Exception e2) {
                    napredak("greska", v, v, ver, "Ne mogu otvoriti Android instalaciju: " + e2.getClass().getSimpleName());
                }
            }
        }

        private static final String AKCIJA_INSTALACIJA = "ba.spd.uss.vlake.INSTALL_RESULT";
        private BroadcastReceiver instalacijaPrimac;

        private void instalirajSesijom(File apk, String ver) throws IOException {
            final long v = apk.length();
            PackageInstaller pi = getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams params =
                    new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(getPackageName());
            params.setSize(v);
            if (Build.VERSION.SDK_INT >= 31) {
                params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            }
            int id = pi.createSession(params);
            PackageInstaller.Session session = null;
            try {
                session = pi.openSession(id);
                try (InputStream in = new FileInputStream(apk);
                     OutputStream out = session.openWrite("app-debug.apk", 0, v)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    session.fsync(out);
                }
                registrujPrimaoca(ver, v);
                Intent i = new Intent(AKCIJA_INSTALACIJA).setPackage(getPackageName());
                // MUTABLE: instalater u intent upisuje status i EXTRA_INTENT. Intent je eksplicitan (setPackage).
                int flags = PendingIntent.FLAG_UPDATE_CURRENT
                        | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                PendingIntent pe = PendingIntent.getBroadcast(MainActivity.this, id, i, flags);
                napredak("instalacija", v, v, ver,
                        "Instalacija je u toku. Ako Android zatraži potvrdu, potvrdi je. Aplikacija se zatim sama zatvori i otvori novu verziju.");
                session.commit(pe.getIntentSender());
            } catch (IOException | RuntimeException e) {
                if (session != null) { try { session.abandon(); } catch (Exception ignored) {} }
                odjaviPrimaoca();
                throw e instanceof IOException ? (IOException) e : new IOException(e);
            } finally {
                if (session != null) session.close();
            }
        }

        private void registrujPrimaoca(final String ver, final long v) {
            odjaviPrimaoca();
            instalacijaPrimac = new BroadcastReceiver() {
                @Override public void onReceive(Context ctx, Intent in) {
                    int status = in.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                    if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                        // Sistem ili proizvođač traži potvrdu uprkos zahtjevu — pokaži njegov dijalog.
                        Intent potvrda = Build.VERSION.SDK_INT >= 33
                                ? in.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class)
                                : in.getParcelableExtra(Intent.EXTRA_INTENT);
                        if (potvrda != null) {
                            potvrda.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            try { startActivity(potvrda); } catch (Exception e) {
                                napredak("greska", v, v, ver, "Ne mogu otvoriti potvrdu instalacije: " + e.getClass().getSimpleName());
                            }
                        }
                        return;
                    }
                    odjaviPrimaoca();
                    if (status == PackageInstaller.STATUS_SUCCESS) return;
                    String msg = in.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
                    if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
                        napredak("greska", v, v, ver, "Instalacija je otkazana.");
                    } else if (status == PackageInstaller.STATUS_FAILURE_BLOCKED) {
                        napredak("greska", v, v, ver, "Android je blokirao instalaciju" + (msg != null ? ": " + msg : "")
                                + ". U postavkama telefona dozvoli instalaciju za ovu aplikaciju.");
                    } else {
                        napredak("greska", v, v, ver, "Instalacija nije uspjela" + (msg != null ? ": " + msg : "") + ".");
                    }
                }
            };
            IntentFilter f = new IntentFilter(AKCIJA_INSTALACIJA);
            if (Build.VERSION.SDK_INT >= 33) {
                registerReceiver(instalacijaPrimac, f, Context.RECEIVER_NOT_EXPORTED);
            } else {
                registerReceiver(instalacijaPrimac, f);
            }
        }

        private void odjaviPrimaoca() {
            if (instalacijaPrimac != null) {
                try { unregisterReceiver(instalacijaPrimac); } catch (Exception ignored) {}
                instalacijaPrimac = null;
            }
        }

        /** Kratak, čitljiv razlog prekida — da poruka kaže ŠTA je puklo, ne samo "veza". */
        private String kratkiRazlog(IOException e) {
            if (e == null) return "nepoznato";
            if (e instanceof java.net.SocketTimeoutException) return "server ne odgovara";
            if (e instanceof java.net.UnknownHostException) return "nema DNS-a";
            if (e instanceof javax.net.ssl.SSLException) return "sigurna veza prekinuta";
            if (e instanceof java.net.SocketException) return "veza resetovana";
            String m = e.getMessage();
            if (m != null && m.matches("HTTP 5\\d\\d")) return "server privremeno ne odgovara, " + m;
            if (m != null && m.startsWith("HTTP ")) return "server " + m;
            if (m != null && !m.isEmpty()) return m.length() > 60 ? m.substring(0, 60) : m;
            return e.getClass().getSimpleName();
        }

        private String opisGreske(Exception e) {
            String ime = e.getClass().getSimpleName();
            if (e instanceof java.net.UnknownHostException)
                return "Nema interneta — server nije dostupan. Provjeri vezu pa pokušaj ponovo.";
            if (e instanceof java.net.SocketTimeoutException)
                return "Veza je prespora — server ne odgovara na vrijeme. Pokušaj ponovo na boljem signalu.";
            if (e instanceof java.net.SocketException || e instanceof javax.net.ssl.SSLException)
                return preuzimanjePocelo
                        ? "Veza je pukla tokom preuzimanja (" + ime + "). Preuzeti dio je sačuvan — Pokušaj ponovo nastavlja odakle je stalo."
                        : "Veza je pukla (" + ime + ") — provjeri signal pa pokušaj ponovo.";
            if (e instanceof org.json.JSONException)
                return "Server je vratio neočekivan odgovor. Pokušaj ponovo za par minuta.";
            String m = e.getMessage();
            if (m != null && m.matches("HTTP 5\\d\\d"))
                return "Server trenutno ne odgovara (" + m + ") — ne do tvoje veze. "
                        + (preuzimanjePocelo ? "Preuzeti dio je sačuvan; " : "") + "pokušaj ponovo za par minuta.";
            return "Ažuriranje nije uspjelo: " + (m != null && !m.isEmpty() ? m : ime);
        }

        // Poredi "X.Y.Z" segment po segment (numerički, ne leksikografski).
        private boolean jeNovija(String a, String b) {
            String[] pa = a.split("\\.");
            String[] pb = b.split("\\.");
            for (int i = 0; i < Math.max(pa.length, pb.length); i++) {
                int va = i < pa.length ? parseSegment(pa[i]) : 0;
                int vb = i < pb.length ? parseSegment(pb[i]) : 0;
                if (va != vb) return va > vb;
            }
            return false;
        }

        private int parseSegment(String s) {
            try { return Integer.parseInt(s.replaceAll("[^0-9]", "")); }
            catch (Exception e) { return 0; }
        }

        private void napredak(String faza, long primljeno, long ukupno, String ver, String poruka) {
            String json;
            try {
                org.json.JSONObject o = new org.json.JSONObject();
                o.put("faza", faza);
                o.put("primljeno", primljeno);
                o.put("ukupno", ukupno);
                o.put("verzija", ver == null ? "" : ver);
                o.put("poruka", poruka == null ? "" : poruka);
                json = o.toString();
            } catch (org.json.JSONException e) {
                json = "{\"faza\":\"greska\",\"poruka\":\"\"}";
            }
            final String js = "if(typeof _azurirajNapredak==='function')_azurirajNapredak(" + jsStr(json)
                    + ");else if(typeof _azurirajStatus==='function')_azurirajStatus(" + jsStr(poruka) + ")";
            runOnUiThread(() -> {
                if (webView == null) return;
                webView.evaluateJavascript(js, null);
            });
        }

        // Navodnik/backslash/ne-ASCII iz poruke bi razbio ubačeni JS bez escape-ovanja.
        private String jsStr(String s) {
            if (s == null) return "null";
            StringBuilder b = new StringBuilder("\"");
            for (int i = 0; i < s.length(); i++) {
                char ch = s.charAt(i);
                if (ch == '"' || ch == '\\') b.append('\\').append(ch);
                else if (ch == '\n') b.append("\\n");
                else if (ch < 0x20 || ch > 0x7e) b.append(String.format("\\u%04x", (int) ch));
                else b.append(ch);
            }
            return b.append('"').toString();
        }
    }

    // navigator.share() u Android WebView-u (za razliku od Chrome-a) ne otvara
    // sistemski share-sheet za fajlove — canShare({files:[...]}) tiho vraća
    // false, pa JS strana bez ovog mosta nema kako da ponudi Viber/Messenger/
    // Bluetooth. Ovdje se koristi VEĆ postojeći FileProvider (isti kao za
    // kameru) da se privremeni fajl u cache-u podijeli preko pravog
    // Intent.ACTION_SEND chooser-a.
    // startActivity je na glavnoj niti van try/catch pozivaoca: predug tekst (Binder granica
    // ~1 MB) bi inače srušio aplikaciju.
    private void otvoriDijeljenje(Intent chooser) {
        runOnUiThread(() -> {
            try { startActivity(chooser); }
            catch (RuntimeException e) {
                Toast.makeText(this, "Dijeljenje nije uspjelo — sadržaj je prevelik ili nema aplikacije za slanje.",
                        Toast.LENGTH_LONG).show();
            }
        });
    }

    // Kopije podijeljenih fajlova ostaju u cache-u (primalac ih čita i poslije); starije od
    // dva dana se brišu da ne pune telefon.
    private void ocistiPodijeljeno() {
        new Thread(() -> {
            try {
                File[] stari = new File(getCacheDir(), "shared").listFiles();
                if (stari == null) return;
                long granica = System.currentTimeMillis() - 2L * 24 * 60 * 60 * 1000;
                for (File f : stari) if (f.isFile() && f.lastModified() < granica) f.delete();
            } catch (Exception ignored) {}
        }, "shared-ciscenje").start();
    }

    class ShareBridge {
        public void shareFile(String naziv, String dataUrl, String title, String text) {
            final String filename = imeFajla(naziv);
            try {
                String base64 = dataUrl.substring(dataUrl.indexOf(",") + 1);
                byte[] data = Base64.decode(base64, Base64.DEFAULT);

                File dir = new File(getCacheDir(), "shared");
                if (!dir.exists()) dir.mkdirs();
                File file = new File(dir, filename);
                try (FileOutputStream fos = new FileOutputStream(file)) { fos.write(data); }

                Uri uri = FileProvider.getUriForFile(MainActivity.this,
                        getPackageName() + ".fileprovider", file);
                String mime = vrstaFajla(filename);

                Intent sendIntent = new Intent(Intent.ACTION_SEND);
                sendIntent.setType(mime);
                sendIntent.putExtra(Intent.EXTRA_STREAM, uri);
                if (text != null) sendIntent.putExtra(Intent.EXTRA_TEXT, text);
                if (title != null) sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
                sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                Intent chooser = Intent.createChooser(sendIntent,
                        title != null ? title : "Pošalji");
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                otvoriDijeljenje(chooser);
            } catch (Exception | OutOfMemoryError e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Greška pri dijeljenju: " + e.getMessage(),
                        Toast.LENGTH_SHORT).show());
            }
        }

        // Običan tekst (link, šifra) kroz sistemski chooser — navigator.share()
        // u WebView-u ne radi, pa bi korisnik ostao samo sa kopiranjem.
        public void shareText(String title, String text) {
            try {
                Intent sendIntent = new Intent(Intent.ACTION_SEND);
                sendIntent.setType("text/plain");
                sendIntent.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
                Intent chooser = Intent.createChooser(sendIntent, title != null ? title : "Pošalji");
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                otvoriDijeljenje(chooser);
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Greška pri dijeljenju: " + e.getMessage(),
                        Toast.LENGTH_SHORT).show());
            }
        }
    }

    // Android WebView NE implementira window.print() — poziv je tiha no-op
    // operacija, pa "Print / štampanje" u APK-u nije radilo baš ništa. Štampa
    // ide kroz sistemski PrintManager nad samim WebView sadržajem (poštuje
    // @media print CSS), a korisnik u dijalogu bira štampač ili "Sačuvaj kao
    // PDF". Format i orijentacija se predlažu iz JS-a; dijalog ih i dalje
    // dozvoljava promijeniti.
    class PrintBridge {
        public void print(String jobName, String format) {
            runOnUiThread(() -> {
                try {
                    String ime = (jobName == null || jobName.trim().isEmpty()) ? "Dendro Map" : jobName.trim();
                    String f = format == null ? "A4L" : format;
                    PrintAttributes.MediaSize ms = f.startsWith("A3")
                            ? PrintAttributes.MediaSize.ISO_A3 : PrintAttributes.MediaSize.ISO_A4;
                    ms = f.endsWith("P") ? ms.asPortrait() : ms.asLandscape();
                    PrintAttributes attrs = new PrintAttributes.Builder()
                            .setMediaSize(ms)
                            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                            .build();
                    PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(ime);
                    pm.print(ime, adapter, attrs);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this,
                            "Štampanje nije uspjelo: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);setIntent(intent);
        if("ba.spd.uss.vlake.OPEN_MAP_DOWNLOADS".equals(intent.getAction()))MapDownloadService.openRequested=true;
        if("ba.spd.uss.vlake.OPEN_MAP_DOWNLOADS".equals(intent.getAction())&&webView!=null)
            webView.evaluateJavascript("window.MapDownloads&&MapDownloads.openFromNotification()",null);
    }

    class DeviceBridge {
        public String status() {
            try {
                PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                ActivityManager am = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
                ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
                if (am != null) am.getMemoryInfo(memory);
                double gib = 1024d * 1024d * 1024d;
                return new org.json.JSONObject().put("manufacturer", Build.MANUFACTURER)
                        .put("batteryExempt", pm != null && pm.isIgnoringBatteryOptimizations(getPackageName()))
                        .put("memoryGb", memory.totalMem > 0 ? Math.round(memory.totalMem / gib * 10d) / 10d : 0)
                        .put("availableMemoryGb", memory.availMem > 0 ? Math.round(memory.availMem / gib * 10d) / 10d : 0)
                        .put("lowRam", am != null && am.isLowRamDevice())
                        .put("mreza", vrstaMreze())
                        .toString();
            } catch (Exception ignored) { return "{}"; }
        }
        // "wifi" / "mobilna" / "" (ne zna se) - Postavke, pitanje prije velikog preuzimanja.
        private String vrstaMreze() {
            try {
                android.net.ConnectivityManager cm = (android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
                android.net.NetworkCapabilities c = cm == null ? null : cm.getNetworkCapabilities(cm.getActiveNetwork());
                if (c == null) return "";
                if (c.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI) || c.hasTransport(android.net.NetworkCapabilities.TRANSPORT_ETHERNET)) return "wifi";
                return c.hasTransport(android.net.NetworkCapabilities.TRANSPORT_CELLULAR) ? "mobilna" : "";
            } catch (RuntimeException e) { return ""; }
        }
        public String zaostalaSlika() {
            File f = zaostala;
            zaostala = null;
            if (f == null || !f.isFile() || f.length() > 30L * 1024 * 1024) return "";
            try (InputStream in = new FileInputStream(f)) {
                ByteArrayOutputStream out = new ByteArrayOutputStream((int) f.length());
                byte[] b = new byte[65536];
                int n;
                while ((n = in.read(b)) > 0) out.write(b, 0, n);
                return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
            } catch (Exception | OutOfMemoryError e) { return ""; }
        }
        public void ekranUpaljen(boolean da) {
            runOnUiThread(() -> {
                if (da) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
        public void openBattery() {
            runOnUiThread(() -> open(DeviceSettings.batteryIntents(MainActivity.this)));
        }
        public void openAutostart() {
            runOnUiThread(() -> open(DeviceSettings.autostartIntents(MainActivity.this, Build.MANUFACTURER)));
        }
        public void openAppSettings() {
            runOnUiThread(() -> open(java.util.Collections.singletonList(DeviceSettings.appDetails(MainActivity.this))));
        }
        private void open(java.util.List<Intent> intents) {
            if (!DeviceSettings.openFirst(MainActivity.this, intents))
                Toast.makeText(MainActivity.this, "Otvori postavke telefona → Aplikacije → Dendro Map", Toast.LENGTH_LONG).show();
        }
    }

    // Bez dozvole za lokaciju Android 14 ruši aplikaciju čim location servis pokuša u prvi
    // plan. Servis se tada pokreće tek kad korisnik odobri (onRequestPermissionsResult).
    private volatile String cekaDozvoluGps = null;

    private void pokreniGpsServis(String title) {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
                != PackageManager.PERMISSION_GRANTED) {
            cekaDozvoluGps = title;
            return;
        }
        cekaDozvoluGps = null;
        Intent intent = new Intent(this, GpsService.class);
        intent.putExtra("title", title);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(intent);
            else startService(intent);
        } catch (RuntimeException e) {
            android.util.Log.e("US-SUME", "GPS servis nije pokrenut: " + e);
        }
    }

    class GpsBridge {
        public void startRecording(String title) {
            isRecordingActive = true;
            requestBackgroundLocationIfNeeded();
            pokreniGpsServis(title != null ? title : "GPS Snimanje");
        }

        public void stopRecording() {
            isRecordingActive = false;
            cekaDozvoluGps = null;
            Intent intent = new Intent(MainActivity.this, GpsService.class);
            intent.setAction("stop");
            // Snimanje je već završeno u aplikaciji. Javljanje nazad stigne sa zakašnjenjem i
            // zaustavilo bi snimanje koje je korisnik u međuvremenu započeo.
            intent.putExtra("bezJavljanja", true);
            try { startService(intent); } catch (RuntimeException e) { stopService(intent); }
            // Ako je OVA Activity već uništena (korisnik je zatvorio/swipe-ovao app
            // dok je snimanje trajalo — WebView je bio namjerno pošteđen u onDestroy,
            // vidi napomenu kod sWebView), niko drugi neće pozvati webView.destroy()
            // jer je taj poziv baš tad bio preskočen. Sad kad je snimanje stvarno
            // gotovo, oslobodi ga — inače ostaje "osiroćen" u memoriji zauvijek.
            if (isFinishing() || isDestroyed()) {
                runOnUiThread(() -> {
                    if (webView != null) { webView.destroy(); }
                    if (sWebView == webView) sWebView = null;
                    odjaviRecReceiver();
                });
            }
        }

        public void updateNotification(String title, String body) {
            Intent intent = new Intent(MainActivity.this, GpsService.class);
            intent.setAction("update");
            intent.putExtra("title", title);
            intent.putExtra("body", body);
            try { startService(intent); } catch (RuntimeException ignored) {}
        }

        public void radiUPozadini(boolean da) { radiUPozadini = da; }

        public boolean hasBackgroundLocation() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return true;
            return ContextCompat.checkSelfPermission(MainActivity.this,
                    Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                    == PackageManager.PERMISSION_GRANTED;
        }

        // Doze/App Standby (stock Android) i OEM "battery manager"-i (Xiaomi/Samsung/
        // Huawei i sl.) znaju ubiti CIJELI proces — foreground servis i sve — kad
        // procijene da je app "u pozadini", npr. baš kad stigne telefonski poziv i
        // sistemu zatreba RAM/prioritet za njega. WebView-preživljavanje i native GPS
        // bafer (GpsService) štite od Activity-only uništenja, ali ne od ovoga — ako
        // proces umre, umre i native bafer. Izuzeće od Doze/App Standby (stock Android
        // API) je jedina prenosiva odbrana; OEM-specifične "autostart/protected apps"
        // postavke se ne mogu tražiti programski, samo standardnim Android putem.
        public boolean hasBatteryOptExemption() {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm == null) return true;
            return pm.isIgnoringBatteryOptimizations(getPackageName());
        }

        public void requestBatteryOptExemption() {
            try {
                Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                intent.setData(Uri.parse("package:" + getPackageName()));
                startActivity(intent);
            } catch (Exception e) {
                // Neki OEM-i blokiraju direktni zahtjev — otvori opću listu izuzeća
                // umjesto da korisnik ostane bez ijedne opcije.
                try {
                    startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                } catch (Exception ignored) {}
            }
        }

        // Poziva se sinhrono iz JS-a (visibilitychange, app opet vidljiv) — vraća
        // sve tačke koje je GpsService prikupio preko native LocationManager-a dok
        // je WebView bio "osiroćen"/bez prozora (vidi napomenu kod sWebView i kod
        // GpsService.BUFFER_LOCK). Čitanje rotira fajl u pending; briše ga tek
        // zaseban ack nakon trajnog JS journala. Metoda ima povratnu vrijednost
        // pa je WebView poziva sinhrono i odmah dobija JSON paket.
        public String readNativeBuffer() {
            try {
                String[] batch = new NativeGpsBuffer(getFilesDir()).read();
                return new org.json.JSONObject().put("token", batch[0]).put("raw", batch[1]).toString();
            } catch (Exception e) { return ""; } // no ack, file remains intact
        }

        public boolean ackNativeBuffer(String token) {
            try { return new NativeGpsBuffer(getFilesDir()).ack(token); }
            catch (IOException e) { return false; }
        }

    }

    // Registruje se na APLIKACIJU, ne na prozor: Android sve što je prozor registrovao odjavi kad se
    // prozor uništi, pa Pauza/Stop iz obavijesti ne bi radili poslije izbacivanja iz pokrenutih aplikacija.
    @SuppressLint("UnspecifiedRegisterReceiverFlag")
    private void registerRecActionReceiver() {
        if (sRecActionReceiver != null) return;
        sRecActionReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String action = intent.getStringExtra("action");
                WebView w = sWebView;   // onReceive je na glavnoj niti
                if (action != null && w != null) w.evaluateJavascript(
                        "if(typeof _nativeRecAction==='function')_nativeRecAction('" + action + "')", null);
            }
        };
        IntentFilter filter = new IntentFilter("ba.spd.uss.vlake.REC_ACTION");
        Context app = getApplicationContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            app.registerReceiver(sRecActionReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            app.registerReceiver(sRecActionReceiver, filter);
        }
    }

    private void odjaviRecReceiver() {
        if (sRecActionReceiver == null) return;
        try { getApplicationContext().unregisterReceiver(sRecActionReceiver); } catch (Exception ignored) {}
        sRecActionReceiver = null;
    }

    private void requestBackgroundLocationIfNeeded() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return;
        if (ContextCompat.checkSelfPermission(this,
                Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                == PackageManager.PERMISSION_GRANTED) return;
        if (ContextCompat.checkSelfPermission(this,
                Manifest.permission.ACCESS_FINE_LOCATION)
                != PackageManager.PERMISSION_GRANTED) return;
        runOnUiThread(() -> ActivityCompat.requestPermissions(this,
                new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION},
                REQ_BG_LOC));
    }

    private void requestPermissions() {
        String[] perms;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            perms = new String[]{
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.POST_NOTIFICATIONS
            };
        } else if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            // Android 7–9: bez ove dozvole čuvanje KML/slike u Downloads uvijek padne.
            perms = new String[]{
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.WRITE_EXTERNAL_STORAGE
            };
        } else {
            perms = new String[]{
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            };
        }

        boolean needRequest = false;
        for (String p : perms) {
            if (ContextCompat.checkSelfPermission(this, p)
                    != PackageManager.PERMISSION_GRANTED) {
                needRequest = true;
                break;
            }
        }
        if (needRequest) {
            ActivityCompat.requestPermissions(this, perms, REQ_PERMS);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode,
            @NonNull String[] permissions, @NonNull int[] grantResults) {
        if (cekaDozvoluGps != null && isRecordingActive) pokreniGpsServis(cekaDozvoluGps);
        if (requestCode == REQ_PERMS) {
            for (int i = 0; i < permissions.length; i++) {
                if (permissions[i].equals(Manifest.permission.ACCESS_FINE_LOCATION)
                        && grantResults[i] != PackageManager.PERMISSION_GRANTED) {
                    Toast.makeText(this,
                            "GPS dozvola je potrebna za snimanje vlaka",
                            Toast.LENGTH_LONG).show();
                }
            }
        } else if (requestCode == REQ_CAMERA) {
            if (pendingCameraRequest != null) {
                boolean granted = grantResults.length > 0
                        && grantResults[0] == PackageManager.PERMISSION_GRANTED;
                if (granted) {
                    pendingCameraRequest.grant(pendingCameraRequest.getResources());
                } else {
                    pendingCameraRequest.deny();
                    Toast.makeText(this,
                            "Dozvola za kameru je potrebna za skeniranje QR koda",
                            Toast.LENGTH_LONG).show();
                }
                pendingCameraRequest = null;
            }
        } else if (requestCode == REQ_CAPTURE_PERM) {
            boolean granted = grantResults.length > 0
                    && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted) {
                launchCameraCapture();
            } else {
                Toast.makeText(this,
                        "Dozvoli pristup kameri pa ponovo izaberi Uslikaj lokaciju",
                        Toast.LENGTH_LONG).show();
                deliverFileResult(null);
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_CAPTURE) {
            Uri uri = pendingCaptureUri;
            File file = pendingCaptureFile;
            pendingCaptureUri = null;
            pendingCaptureFile = null;
            boolean ok = resultCode == RESULT_OK && file != null && file.length() > 0;
            // Telefon je ugasio aplikaciju dok je kamera bila otvorena: stranica koja je tražila sliku
            // više ne postoji. Slika čeka da je nova stranica preuzme (DeviceBridge.zaostalaSlika).
            if (ok && fileCallback == null) { zaostala = file; return; }
            ok = ok && uri != null;
            deliverFileResult(ok ? new Uri[]{uri} : null);
            return;
        }
        if (requestCode == REQ_FILE && fileCallback != null) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    results = new Uri[n];
                    for (int i = 0; i < n; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getDataString() != null) {
                    results = new Uri[]{Uri.parse(data.getDataString())};
                }
            }
            boolean mapPick = mapFilePicker;
            mapFilePicker = false;
            if (mapPick && results != null) {
                // Send small SAF descriptors, not a gigabyte File/Blob through Chromium.
                org.json.JSONArray maps = new org.json.JSONArray();
                boolean sqliteOnly = true;
                for (Uri uri : results) {
                    String name = "";
                    try (android.database.Cursor c = getContentResolver().query(uri,
                            new String[]{android.provider.OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                            if (c != null && c.moveToFirst() && !c.isNull(0)) name = c.getString(0);
                    } catch (Exception ignored) {}
                    if (!name.toLowerCase(java.util.Locale.ROOT).matches(".*\\.(sqlitedb|mbtiles|sqlite|db|gpkg)$")) sqliteOnly = false;
                }
                if (sqliteOnly) {
                    try {
                        for (Uri uri : results) {
                            boolean persistent = false;
                            try { getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION); persistent = true; }
                            catch (Exception ignored) {}
                            maps.put(offlineMaps.select(uri, persistent));
                        }
                        fileCallback.onReceiveValue(null); fileCallback = null;
                        webView.evaluateJavascript("loadmapHandleFiles(" + maps.toString() + ")", null);
                        return;
                    } catch (Exception e) {
                        Toast.makeText(this, "Ne mogu povezati kartu: " + e.getMessage(), Toast.LENGTH_LONG).show();
                    }
                }
            }
            deliverFileResult(results);
        }
    }

    private static boolean acceptsImages(WebChromeClient.FileChooserParams params) {
        String[] types = params.getAcceptTypes();
        if (types == null || types.length == 0) return true;
        for (String t : types) {
            if (t == null || t.isEmpty() || t.startsWith("image/") || t.equals("*/*")) return true;
        }
        return false;
    }

    private boolean launchFilePicker(Intent intent) {
        try {
            startActivityForResult(intent, REQ_FILE);
            return true;
        } catch (Exception e) {
            deliverFileResult(null);
            Toast.makeText(this, "Ne mogu otvoriti birač fajlova", Toast.LENGTH_SHORT).show();
            return false;
        }
    }

    // Puna rezolucija ide u fajl preko FileProvider-a (EXTRA_OUTPUT); bez toga
    // kamera vraća samo thumbnail u data extra, a WebView-u treba content:// URI.
    private void launchCameraCapture() {
        try {
            File dir = new File(getCacheDir(), "captures");
            if (!dir.exists() && !dir.mkdirs()) throw new java.io.IOException("mkdirs");
            File[] old = dir.listFiles();
            if (old != null) {
                for (File f : old) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            }
            pendingCaptureFile = new File(dir, "foto_" + System.currentTimeMillis() + ".jpg");
            pendingCaptureUri = FileProvider.getUriForFile(
                    this, getPackageName() + ".fileprovider", pendingCaptureFile);
            Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            cam.putExtra(MediaStore.EXTRA_OUTPUT, pendingCaptureUri);
            cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(cam, REQ_CAPTURE);
        } catch (Exception e) {
            pendingCaptureUri = null;
            pendingCaptureFile = null;
            Toast.makeText(this, "Kamera nije dostupna", Toast.LENGTH_SHORT).show();
            deliverFileResult(null);
        }
    }

    private void deliverFileResult(Uri[] results) {
        if (fileCallback != null) {
            fileCallback.onReceiveValue(results);
            fileCallback = null;
        }
    }

    /**
     * adjustResize u manifestu NE radi uz setDecorFitsSystemWindows(false)
     * (API 30+) ni uz immersive SYSTEM_UI_FLAG_FULLSCREEN (starije verzije) —
     * prozor se tada ne smanjuje kad se pojavi tastatura. Umjesto toga se čita
     * IME inset i za njegovu visinu podigne dno omotača: WebView postane niži,
     * CSS viewport se skupi i position:fixed/bottom:0 elementi prirodno stanu
     * IZNAD tastature — bez ijedne izmjene u web kodu po elementu.
     */
    private void primijeniTastaturu(View root) {
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            int dno = Math.max(0, ime.bottom);
            if (v.getPaddingBottom() != dno) v.setPadding(0, 0, 0, dno);
            return insets;
        });
        ViewCompat.requestApplyInsets(root);
    }

    private void hideSystemUI() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUI();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            // Ne zatvaraj prozor (Android do 11): nacrtano a nesačuvano bi nestalo.
            moveTaskToBack(true);
        }
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        if (pendingCaptureFile != null) outState.putString("slika", pendingCaptureFile.getPath());
    }

    private void zamijeniMrtviWebView(WebView mrtav, boolean pad) {
        android.util.Log.w("DendroRender", "WebView renderer " + (pad ? "pao" : "ugašen zbog memorije")
                + " — pravim novi WebView");
        ViewGroup parent = (ViewGroup) mrtav.getParent();
        if (parent != null) parent.removeView(mrtav);
        try { mrtav.destroy(); } catch (Exception ignored) {}
        if (sWebView == mrtav) sWebView = null;
        if (webView == mrtav) webView = null;
        // Nova stranica nema aktivno JS snimanje (isto kao onPageStarted) dok ga
        // _crashCheck ne vrati i ponovo ne javi preko GpsBridge-a.
        isRecordingActive = false;
        if (isFinishing() || isDestroyed() || webRoot == null) return;

        // Renderer koji pada odmah pri učitavanju ne smije vrtiti beskonačnu petlju.
        long sad = System.currentTimeMillis();
        while (!rendererRestarts.isEmpty() && sad - rendererRestarts.peekFirst() > 120_000L) {
            rendererRestarts.pollFirst();
        }
        if (rendererRestarts.size() >= 3) {
            Toast.makeText(this, "Prikaz se ne može obnoviti — ponovo otvori aplikaciju.", Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        rendererRestarts.addLast(sad);

        webView = new WebView(this);
        sWebView = webView;
        reusedWebView = false;
        webRoot.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setupWebView();
        webView.loadUrl(APP_URL);
        Toast.makeText(this, pad
                ? "Prikaz je pao i ponovo je pokrenut. Podaci su sačuvani."
                : "Telefon je oslobodio memoriju — prikaz je ponovo učitan. Podaci su sačuvani.",
                Toast.LENGTH_LONG).show();
    }

    private void notifyWebViewMemoryPressure(int level) {
        final WebView current = webView;
        if (current == null) return;
        current.post(() -> {
            try {
                current.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('dendro-memory-pressure',{detail:{level:"
                                + level + "}}))", null);
            } catch (Exception ignored) {}
        });
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        // UI_HIDDEN znači samo da je korisnik otišao u drugu aplikaciju; tada ne
        // prekidamo tile red jer GPS snimanje može biti aktivno. RUNNING_LOW/
        // CRITICAL i pozadinski nivoi stvarnog pritiska oslobađaju izvedene tileove.
        if (level != android.content.ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN
                && level >= android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW) {
            notifyWebViewMemoryPressure(level);
        }
    }

    @Override
    public void onLowMemory() {
        super.onLowMemory();
        notifyWebViewMemoryPressure(100);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
        cuvajAplikaciju(false);
        hideSystemUI();
    }

    @Override
    protected void onPause() {
        // Dok traje GPS snimanje NE smijemo pauzirati WebView — Android
        // dokumentacija za WebView.onPause() eksplicitno navodi da pauzira i
        // geolocation, što bi prekinulo watchPosition() čim korisnik izađe iz
        // app-a. Foreground servis (GpsService) + partial wake lock drže CPU
        // budnim, a nepauzirani WebView drži JS/GPS watch živim u pozadini.
        if (!isRecordingActive && !radiUPozadini && webView != null) {
            webView.onPause();
        }
        cuvajAplikaciju(true);
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        // Isto kao WebView ispod — dok snimanje traje, receiver MORA ostati
        // registrovan da Pauza/Stop dugmad na notifikaciji i dalje rade dok je
        // app zatvoren (vidi napomenu kod sRecActionReceiver).
        // Novi prozor je već otvoren i preuzeo je prikaz (brzo zatvaranje pa otvaranje): stari ga ne smije uništiti.
        if (Mostovi.prozor != this) { super.onDestroy(); return; }
        if (!isRecordingActive) odjaviRecReceiver();
        // Dok snimanje traje NAMJERNO ne uništavamo WebView (vidi napomenu kod
        // sWebView) — Activity se gasi (npr. swipe iz recent apps), ali proces
        // ostaje živ zbog GpsService foreground servisa, i JS/GPS watch treba
        // nastaviti raditi u pozadini dok korisnik ne zaustavi snimanje ili
        // ponovo otvori app. webView.destroy() se tad odgađa do stvarnog kraja
        // snimanja (vidi GpsBridge.stopRecording) ili do sljedećeg onCreate-a
        // koji ponovo iskoristi isti WebView.
        if (webView != null && !isRecordingActive) {
            if (offlineMaps != null) offlineMaps.closeAll();
            if (kmlDownloads != null) { kmlDownloads.close(); kmlDownloads = null; }
            webView.destroy();
            sWebView = null;
        }
        super.onDestroy();
    }
}
