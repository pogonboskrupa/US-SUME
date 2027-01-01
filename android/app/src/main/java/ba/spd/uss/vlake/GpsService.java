package ba.spd.uss.vlake;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import java.io.File;
import java.io.FileWriter;
import java.io.IOException;
import java.util.Locale;

public class GpsService extends Service {

    private static final String CHANNEL_ID = "gps_recording";
    private static final int NOTIF_ID = 1001;
    // CPU se ne smije uspavati dok se snima (ekran ugašen / app u pozadini) —
    // bez ovoga Doze nakon nekog vremena zaustavi obradu GPS lokacija čak i
    // dok foreground service formalno radi. Safety timeout 12h štiti od
    // "zaboravljenog" lock-a ako servis ikad ne dobije "stop" akciju.
    private PowerManager.WakeLock wakeLock;
    // Upis GPS tačaka ide van glavne niti: na njoj je svake 2 s zaustavljao dodir i kartu.
    private HandlerThread gpsNit;

    // ── Native GPS bafer (nezavisan od WebView-a) ────────────────────────────
    // isRecordingActive (MainActivity) drži WebView živ dok se snima, ali to NE
    // garantuje da navigator.geolocation.watchPosition() nastavlja da dostavlja
    // fiksove dok WebView nema nijedan prozor (Activity uništena, "osiroćen" u
    // pozadini) — Chromium interno može ograničiti geolokaciju za stranicu bez
    // prikaza, nezavisno od toga da li je JS kontekst živ. Zato GpsService ovdje
    // SAM prikuplja pozicije preko LocationManager-a (potpuno nezavisno od
    // WebView-a) dok snimanje traje, i piše ih u fajl. Kad se app ponovo otvori
    // (WebView dobije prozor), JS strana (_drainNativeGpsBuffer, na
    // visibilitychange) povuče sve što je native sloj prikupio u međuvremenu i
    // popuni prazninu u tragu/vlaci — umjesto prave linije preko cijelog perioda.
    public static final Object BUFFER_LOCK = NativeGpsBuffer.LOCK;
    private static final String BUFFER_FILENAME = "gps_native_buffer.jsonl";
    private LocationManager locationManager;
    private LocationListener locationListener;

    // ── Čuvanje aplikacije kad se NE snima ───────────────────────────────────
    // Ugašen ekran ili druga aplikacija (kamera, poziv) = proces bez zaštite, koji telefon smije ugasiti
    // za par minuta. Servis u prvom planu ga čuva sat vremena, bez GPS-a i bez wake lock-a (osim kad
    // stranica traži da radi: dijeljenje kretanja).
    static final long CUVAJ_MS = 60 * 60 * 1000L;
    private boolean snima = false, uPrvomPlanu = false;
    private final android.os.Handler tajmer = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable krajCuvanja = () -> { if (!snima) zavrsi(); };

    private void zavrsi() {
        tajmer.removeCallbacks(krajCuvanja);
        releaseWakeLock();
        uPrvomPlanu = false;
        stopForeground(true);
        stopSelf();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            // START_STICKY restart od sistema (proces ubijen pa vraćen) — intent
            // je null. Bez ponovnog startForeground() + wake lock-a servis bi se
            // vratio "gol" (na O+ i rizik 'did not call startForeground' kill-a),
            // a snimanje u WebView-u bi tiho umrlo. Podigni oboje odmah.
            // Android 12+/14 zna odbiti podizanje iz pozadine (nema dozvole "uvijek") —
            // neuhvaćen izuzetak bi rušio aplikaciju pri svakom ponovnom pokušaju sistema.
            if (!naprijed("GPS Snimanje", "Traktorske vlake — GPS snimanje aktivno")) {
                stopSelf();
                return START_NOT_STICKY;
            }
            snima = true;
            acquireWakeLock();
            startNativeLocationUpdates();
            return START_STICKY;
        }

        String action = intent.getAction();
        if ("cuvaj".equals(action)) {
            if (snima) return START_STICKY;   // snimanje već drži servis
            if (!naprijed("Dendro Map je spremna", "Čeka u pozadini — dodirni za povratak")) {
                stopSelf();
                return START_NOT_STICKY;
            }
            tajmer.removeCallbacks(krajCuvanja);
            // Dijeljenje kretanja traje dok ga korisnik ne ugasi; samo čekanje ističe poslije sat vremena.
            if (intent.getBooleanExtra("radi", false)) acquireWakeLock();
            else tajmer.postDelayed(krajCuvanja, CUVAJ_MS);
            return START_NOT_STICKY;
        }
        if ("pusti".equals(action)) {
            if (snima) return START_STICKY;
            zavrsi();
            return START_NOT_STICKY;
        }

        if ("stop".equals(action)) {
            snima = false;
            if (!intent.getBooleanExtra("bezJavljanja", false)) sendBroadcastToWeb("stop");
            releaseWakeLock();
            stopNativeLocationUpdates();
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        // Zakašnjela izmjena obavijesti poslije kraja snimanja napravila bi prazan servis koji sistem
        // kasnije sam ponovo pokrene kao snimanje (START_STICKY, intent == null).
        if (!snima && ("pause".equals(action) || "update".equals(action))) {
            if (!uPrvomPlanu) stopSelf();
            return START_NOT_STICKY;
        }

        if ("pause".equals(action)) {
            sendBroadcastToWeb("pause");
            return START_STICKY;
        }

        if ("update".equals(action)) {
            String title = intent.getStringExtra("title");
            String body = intent.getStringExtra("body");
            updateNotification(
                title != null ? title : "GPS Snimanje",
                body != null ? body : "Traktorske vlake — GPS snimanje aktivno"
            );
            return START_STICKY;
        }

        String title = intent.getStringExtra("title");
        if (title == null) title = "GPS Snimanje";

        snima = true;
        tajmer.removeCallbacks(krajCuvanja);
        acquireWakeLock();
        if (!naprijed(title, "Traktorske vlake — GPS snimanje aktivno")) {
            snima = false;
            releaseWakeLock();
            stopSelf();
            return START_NOT_STICKY;
        }
        // Ovo je stvarni početak NOVE sesije snimanja (poziv iz MainActivity) —
        // obriši ostatke starog, nepovučenog bafera da se stari fiksovi ne uvuku
        // u novi trag. Za razliku od intent==null grane iznad (restart servisa
        // nakon što je sistem ubio proces USRED snimanja) — tu se ništa ne briše,
        // jer bi to obrisalo baš one fiksove koje native bafer treba da sačuva.
        // Retain unacknowledged fixes across start/restart. JS filters session time.
        startNativeLocationUpdates();
        return START_STICKY;
    }

    private void startNativeLocationUpdates() {
        if (locationManager != null) return;
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
                != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        locationManager = (LocationManager) getSystemService(LOCATION_SERVICE);
        if (locationManager == null) return;
        locationListener = new LocationListener() {
            @Override
            public void onLocationChanged(Location location) {
                appendToBuffer(location);
            }
            @Override
            public void onStatusChanged(String provider, int status, Bundle extras) {}
            @Override
            public void onProviderEnabled(String provider) {}
            @Override
            public void onProviderDisabled(String provider) {}
        };
        try {
            // SAMO GPS provider, namjerno bez NETWORK_PROVIDER-a: mrežni fiksovi
            // (bazne stanice/wifi) znaju biti pomjereni desetine metara uz
            // prijavljeno "dobro" accuracy — naizmjenično isprepleteni sa pravim
            // GPS fiksovima u baferu prave cik-cak liniju koju JS filteri po
            // tačnosti ne mogu pouzdano uhvatiti. Na terenu (šuma) network
            // provider ionako nema šta ponuditi.
            // I kad je lokacija trenutno isključena: javljanja počnu čim je korisnik uključi.
            gpsNit = new HandlerThread("gps-journal");
            gpsNit.start();
            locationManager.requestLocationUpdates(
                    LocationManager.GPS_PROVIDER, 2000L, 0f, locationListener, gpsNit.getLooper());
        } catch (SecurityException | IllegalArgumentException ignored) {
            // dozvola oduzeta između provjere i poziva — nema šta, pobjegli fiksovi
            // se ionako ne mogu ni dobiti preko WebView-a u istoj situaciji
        }
    }

    private void stopNativeLocationUpdates() {
        if (locationManager != null && locationListener != null) {
            try { locationManager.removeUpdates(locationListener); } catch (SecurityException ignored) {}
        }
        locationManager = null;
        locationListener = null;
        if (gpsNit != null) { gpsNit.quitSafely(); gpsNit = null; }
    }

    private void appendToBuffer(Location location) {
        // t = vrijeme sa satelita, s = isti trenutak po satu telefona. Sat namješten rukom zna
        // kasniti minutama, a početak i pauza snimanja se mjere satom telefona.
        long starost = (android.os.SystemClock.elapsedRealtimeNanos() - location.getElapsedRealtimeNanos()) / 1_000_000L;
        long s = System.currentTimeMillis() - (starost >= 0 && starost < 600_000L ? starost : 0L);
        String line = String.format(Locale.US,
            "{\"la\":%.7f,\"lo\":%.7f,\"ac\":%.2f,\"al\":%.2f,\"sp\":%.2f,\"t\":%d,\"s\":%d}",
            location.getLatitude(), location.getLongitude(),
            location.hasAccuracy() ? location.getAccuracy() : 999.0,
            location.hasAltitude() ? location.getAltitude() : 0.0,
            location.hasSpeed() ? location.getSpeed() : 0.0, location.getTime(), s);
        try { new NativeGpsBuffer(getFilesDir()).append(line); }
        catch (IOException e) { android.util.Log.e("US-SUME", "GPS storage write failed"); }
    }

    private void acquireWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) return;
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (pm == null) return;
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ussume:gps_recording");
        wakeLock.setReferenceCounted(false);
        wakeLock.acquire(12 * 60 * 60 * 1000L);
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        wakeLock = null;
    }

    private boolean naprijed(String title, String body) {
        try { showForegroundNotification(title, body); uPrvomPlanu = true; return true; }
        catch (RuntimeException e) {
            android.util.Log.e("US-SUME", "Foreground GPS servis odbijen: " + e);
            return false;
        }
    }

    private void showForegroundNotification(String title, String body) {
        Notification notification = buildNotification(title, body);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, notification,
                android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        } else {
            startForeground(NOTIF_ID, notification);
        }
    }

    private void updateNotification(String title, String body) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) {
            nm.notify(NOTIF_ID, buildNotification(title, body));
        }
    }

    private Notification buildNotification(String title, String body) {
        Intent openApp = new Intent(this, MainActivity.class);
        openApp.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingOpen = PendingIntent.getActivity(this, 0, openApp,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent pauseIntent = new Intent(this, GpsService.class);
        pauseIntent.setAction("pause");
        PendingIntent pendingPause = PendingIntent.getService(this, 2, pauseIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent stopIntent = new Intent(this, GpsService.class);
        stopIntent.setAction("stop");
        PendingIntent pendingStop = PendingIntent.getService(this, 1, stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle(title)
                .setContentText(body)
                .setSmallIcon(android.R.drawable.ic_menu_mylocation)
                .setOngoing(true)
                .setContentIntent(pendingOpen)
                .setPriority(NotificationCompat.PRIORITY_LOW);
        if (snima) {
            b.addAction(android.R.drawable.ic_media_pause, "Pauza", pendingPause)
                    .addAction(android.R.drawable.ic_delete, "Stop", pendingStop);
        } else {
            Intent pusti = new Intent(this, GpsService.class);
            pusti.setAction("pusti");
            b.addAction(android.R.drawable.ic_delete, "Ugasi", PendingIntent.getService(this, 3, pusti,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        return b.build();
    }

    private void sendBroadcastToWeb(String action) {
        Intent i = new Intent("ba.spd.uss.vlake.REC_ACTION");
        i.putExtra("action", action);
        i.setPackage(getPackageName());
        sendBroadcast(i);
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "GPS Snimanje",
                    NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Obavještenje tokom GPS snimanja vlaka");
            channel.setShowBadge(false);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
    }

    // Korisnik je izbacio app iz "recent apps" (swipe) usred snimanja. Activity
    // se uništava, ali snimanje MORA teći dalje — zato se ovdje NE zove
    // stopSelf(). Uz android:stopWithTask="false" u manifestu ovo je drugi,
    // nezavisan sloj iste namjere: dio OEM ROM-ova ignoriše manifest atribut,
    // a neki sistemi ovdje očekuju izričito ponašanje. Foreground notifikacija i
    // wake lock se preventivno obnavljaju jer je poslije uklanjanja taska
    // zabilježeno da servis ostane bez vidljive notifikacije (a bez nje ga
    // Android smije ugasiti kao "obični" pozadinski servis).
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        if (!snima) { zavrsi(); return; }   // korisnik je zatvorio aplikaciju, a ne snima se
        acquireWakeLock();
        naprijed("GPS Snimanje", "Snimanje se nastavlja — app je zatvorena");
        startNativeLocationUpdates();
        // super se NAMJERNO ne zove: podrazumijevana implementacija u nekim
        // slučajevima zaustavi servis zajedno sa taskom.
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        tajmer.removeCallbacks(krajCuvanja);
        releaseWakeLock();
        stopNativeLocationUpdates();
        super.onDestroy();
    }
}
