package ba.spd.uss.vlake;

import android.webkit.JavascriptInterface;

/**
 * Ono što stranica vidi kao AndroidGps, AndroidShare… Android ubačeni objekat zamijeni tek pri
 * sljedećem učitavanju stranice, a stranica koja snima preživi zatvaranje prozora. Objekat vezan za
 * prozor bi zato i poslije ponovnog otvaranja radio nad starim, ugašenim prozorom: „Završi” bi
 * uništio prikaz, a dijalozi i dijeljenje ne bi imali gdje da se otvore. Ovi objekti nemaju svoj
 * prozor, nego svaki poziv proslijede onom koji je trenutno otvoren.
 */
final class Mostovi {
    static volatile MainActivity prozor;
    private Mostovi() {}

    static final class Download {
        @JavascriptInterface public void save(String ime, String dataUrl) { prozor.download.save(ime, dataUrl); }
    }
    static final class Gps {
        @JavascriptInterface public void startRecording(String naslov) { prozor.gps.startRecording(naslov); }
        @JavascriptInterface public void stopRecording() { prozor.gps.stopRecording(); }
        @JavascriptInterface public void updateNotification(String naslov, String tekst) { prozor.gps.updateNotification(naslov, tekst); }
        @JavascriptInterface public void radiUPozadini(boolean da) { prozor.gps.radiUPozadini(da); }
        @JavascriptInterface public boolean hasBackgroundLocation() { return prozor.gps.hasBackgroundLocation(); }
        @JavascriptInterface public boolean hasBatteryOptExemption() { return prozor.gps.hasBatteryOptExemption(); }
        @JavascriptInterface public void requestBatteryOptExemption() { prozor.gps.requestBatteryOptExemption(); }
        @JavascriptInterface public String readNativeBuffer() { return prozor.gps.readNativeBuffer(); }
        @JavascriptInterface public boolean ackNativeBuffer(String token) { return prozor.gps.ackNativeBuffer(token); }
    }
    static final class Share {
        @JavascriptInterface public void shareFile(String ime, String dataUrl, String naslov, String tekst) { prozor.share.shareFile(ime, dataUrl, naslov, tekst); }
        @JavascriptInterface public void shareText(String naslov, String tekst) { prozor.share.shareText(naslov, tekst); }
    }
    static final class Update {
        @JavascriptInterface public void checkAndInstall() { prozor.update.checkAndInstall(); }
        @JavascriptInterface public void cancel() { prozor.update.cancel(); }
    }
    static final class Device {
        @JavascriptInterface public String status() { return prozor.device.status(); }
        @JavascriptInterface public void ekranUpaljen(boolean da) { prozor.device.ekranUpaljen(da); }
        @JavascriptInterface public void openBattery() { prozor.device.openBattery(); }
        @JavascriptInterface public void openAutostart() { prozor.device.openAutostart(); }
        @JavascriptInterface public void openAppSettings() { prozor.device.openAppSettings(); }
        @JavascriptInterface public String zaostalaSlika() { return prozor.device.zaostalaSlika(); }
    }
    static final class Print {
        @JavascriptInterface public void print(String ime, String format) { prozor.print.print(ime, format); }
    }
}
