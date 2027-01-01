package ba.spd.uss.vlake;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.lang.reflect.Field;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** Prozor uništen usred snimanja pa ponovo otvoren: ista stranica, a mostovi rade nad novim prozorom. */
@RunWith(AndroidJUnit4.class)
public class ProzorSnimanjeTest {
 private final Handler ui=new Handler(Looper.getMainLooper());
 private WebView prikaz() throws Exception {Field f=MainActivity.class.getDeclaredField("sWebView");f.setAccessible(true);return (WebView)f.get(null);}
 private String js(WebView w,String kod) throws Exception {
  AtomicReference<String> r=new AtomicReference<>();CountDownLatch l=new CountDownLatch(1);
  ui.post(()->w.evaluateJavascript(kod,v->{r.set(v);l.countDown();}));
  assertTrue("JS bez odgovora: "+kod,l.await(20,TimeUnit.SECONDS));return r.get();
 }
 private void cekaj(WebView w,String uslov) throws Exception {
  long kraj=System.currentTimeMillis()+40000;String r="";
  while(System.currentTimeMillis()<kraj){r=js(w,uslov);if("true".equals(r))return;Thread.sleep(200);}
  fail("Nije ispunjeno: "+uslov+" ("+r+")");
 }
 @Test(timeout=150000) public void snimanjePrezivljavaNoviProzor() throws Exception {
  Context c=InstrumentationRegistry.getInstrumentation().getTargetContext();String paket=c.getPackageName();
  android.app.UiAutomation a=InstrumentationRegistry.getInstrumentation().getUiAutomation();
  a.grantRuntimePermission(paket,Manifest.permission.ACCESS_COARSE_LOCATION);a.grantRuntimePermission(paket,Manifest.permission.ACCESS_FINE_LOCATION);
  if(Build.VERSION.SDK_INT>=29)a.grantRuntimePermission(paket,Manifest.permission.ACCESS_BACKGROUND_LOCATION);
  if(Build.VERSION.SDK_INT>=33)a.grantRuntimePermission(paket,Manifest.permission.POST_NOTIFICATIONS);
  c.startActivity(new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK));
  long kraj=System.currentTimeMillis()+20000;while(prikaz()==null&&System.currentTimeMillis()<kraj)Thread.sleep(100);
  WebView w=prikaz();assertNotNull(w);
  cekaj(w,"document.readyState==='complete'&&typeof _nativeRecAction==='function'&&typeof AndroidGps==='object'");
  final MainActivity stari=Mostovi.prozor;
  js(w,"window.trag_ci=7;window.akcije_ci=[];window._nativeRecAction=a=>akcije_ci.push(a);AndroidGps.startRecording('CI')");
  ui.post(stari::recreate);
  kraj=System.currentTimeMillis()+20000;while(Mostovi.prozor==stari&&System.currentTimeMillis()<kraj)Thread.sleep(100);
  assertNotSame("Novi prozor nije otvoren",stari,Mostovi.prozor);Thread.sleep(1500);
  assertSame("Stranica koja snima je zamijenjena",w,prikaz());
  assertEquals("7",js(w,"window.trag_ci"));
  // Pauza i Stop iz obavijesti stižu i poslije uništenog prozora.
  c.startService(new Intent(c,GpsService.class).setAction("pause"));
  cekaj(w,"akcije_ci.join()==='pause'");
  assertEquals("true",js(w,"AndroidGps.hasBackgroundLocation()===true&&JSON.parse(AndroidDevice.status()).manufacturer!==undefined"));
  // Kraj snimanja u aplikaciji: prikaz ostaje živ, a servis ne javlja nazad "stop".
  js(w,"AndroidGps.stopRecording()");Thread.sleep(2500);
  assertSame("Kraj snimanja je uništio prikaz",w,prikaz());
  assertEquals("\"pause\"",js(w,"akcije_ci.join()"));
  ui.post(()->Mostovi.prozor.finish());Thread.sleep(1500);
 }
 @Test public void nazivIVrstaFajla() {
  assertEquals("Odjel 12-a.kml",MainActivity.imeFajla("Odjel 12/a.kml"));
  assertEquals("fajl",MainActivity.imeFajla(".."));assertEquals("fajl",MainActivity.imeFajla(null));
  String dug=new String(new char[300]).replace('\0','a')+".kmz";assertEquals(120,MainActivity.imeFajla(dug).length());assertTrue(MainActivity.imeFajla(dug).endsWith(".kmz"));
  assertEquals("image/jpeg",MainActivity.vrstaFajla("Karta.JPG"));assertEquals("application/pdf",MainActivity.vrstaFajla("a.pdf"));
 }
}
