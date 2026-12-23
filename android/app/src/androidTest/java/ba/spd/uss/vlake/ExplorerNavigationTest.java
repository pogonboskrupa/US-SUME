package ba.spd.uss.vlake;

import android.Manifest;
import android.content.Context;
import android.view.View;
import android.webkit.WebView;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry;
import androidx.test.runner.lifecycle.ActivityLifecycleCallback;
import androidx.test.runner.lifecycle.Stage;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.lang.reflect.Field;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** Stvarni APK/MainActivity/WebView/HTML/Leaflet; kontrolisani GPS, emulator bez mreže. */
@RunWith(AndroidJUnit4.class)
public class ExplorerNavigationTest {
 private MainActivity activity;
 private String eval(WebView view,String script) throws Exception {
  AtomicReference<String> result=new AtomicReference<>();CountDownLatch latch=new CountDownLatch(1);
  new Handler(Looper.getMainLooper()).post(()->view.evaluateJavascript(script,v->{result.set(v);latch.countDown();}));
  // Cold emulator zna držati renderer >5 s dok izvršava startup JS; 15 s je isti
  // red veličine kao pageLoaded. Ako callback ipak izostane, poruka razlikuje
  // spor renderer od ZAMIJENJENOG (onRenderProcessGone napravi novi WebView,
  // pa stari nikad ne odgovori) — to drugo je stvarna greška, ne spor emulator.
  if(latch.await(15,TimeUnit.SECONDS))return result.get();
  String state=onUi(()->{Field f=MainActivity.class.getDeclaredField("webView");f.setAccessible(true);Object cur=activity==null?null:f.get(activity);
   return "zamijenjen="+(cur!=view)+" progress="+view.getProgress()+" url="+view.getUrl();});
  fail("WebView JS callback nije stigao za 15 s; "+state+"; skripta="+script.substring(0,Math.min(80,script.length())));
  return null;
 }
 private <T> T onUi(java.util.concurrent.Callable<T> c) throws Exception {
  AtomicReference<T> r=new AtomicReference<>();AtomicReference<Exception> err=new AtomicReference<>();CountDownLatch latch=new CountDownLatch(1);
  new Handler(Looper.getMainLooper()).post(()->{try{r.set(c.call());}catch(Exception e){err.set(e);}latch.countDown();});
  assertTrue("UI callback",latch.await(5,TimeUnit.SECONDS));if(err.get()!=null)throw err.get();return r.get();
 }
 private void pageLoaded(WebView view) throws Exception {
  // Cold WebView navigacija može odbaciti JS callback za prethodni about:blank.
  // Ne mijenjamo proizvodni WebViewClient/assetLoader; čitamo native progress.
  long limit=System.currentTimeMillis()+30000;Handler ui=new Handler(Looper.getMainLooper());
  String last="";
  do {
   CountDownLatch latch=new CountDownLatch(1);AtomicReference<String> state=new AtomicReference<>();
   ui.post(()->{state.set(view.getProgress()+"|"+view.getUrl());latch.countDown();});
   // Cold emulator može zadržati UI red >5 s tokom prvog parsiranja APK-a.
   // I dalje važi isti ukupni rok od 30 s, isti progress=100 i isti URL.
   assertTrue("WebView progress callback",latch.await(Math.max(1L,limit-System.currentTimeMillis()),TimeUnit.MILLISECONDS));
   String status=state.get();if(!status.equals(last)){Log.i("ExplorerCI","Učitavanje: "+status);last=status;}
   if(status.equals("100|https://appassets.androidplatform.net/assets/index.html"))return;
   Thread.sleep(100);
  }while(System.currentTimeMillis()<limit);
  fail("APK stranica nije učitana: "+last);
 }
 private void until(WebView view,String condition) throws Exception {
  Log.i("ExplorerCI","Provjera: "+condition);
  long limit=System.currentTimeMillis()+20000;String last="";
  do {last=eval(view,condition);if("true".equals(last))return;Thread.sleep(100);}while(System.currentTimeMillis()<limit);
  String info=eval(view,"JSON.stringify({ready:document.readyState,agent:navigator.userAgent,api:typeof window.Explorer})");
  fail("WebView uslov nije ispunjen: "+condition+"; rezultat="+last+"; "+info);
 }
 @Test(timeout=90000) public void explorerRendersInActualOfflineApk() throws Exception {
  Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
  assertFalse("Test mora ostati bez interneta",ReferenceOcrBridge.hasInternet(context));
  InstrumentationRegistry.getInstrumentation().getUiAutomation().grantRuntimePermission(context.getPackageName(),Manifest.permission.ACCESS_COARSE_LOCATION);
  InstrumentationRegistry.getInstrumentation().getUiAutomation().grantRuntimePermission(context.getPackageName(),Manifest.permission.ACCESS_FINE_LOCATION);
  if(Build.VERSION.SDK_INT>=33)InstrumentationRegistry.getInstrumentation().getUiAutomation().grantRuntimePermission(context.getPackageName(),Manifest.permission.POST_NOTIFICATIONS);
  AtomicReference<WebView> ref=new AtomicReference<>();AtomicReference<MainActivity> activityRef=new AtomicReference<>();CountDownLatch resumed=new CountDownLatch(1),registered=new CountDownLatch(1);
  ActivityLifecycleCallback callback=(a,stage)->{if(a instanceof MainActivity&&stage==Stage.RESUMED){try{Field f=MainActivity.class.getDeclaredField("webView");f.setAccessible(true);ref.set((WebView)f.get(a));activityRef.set((MainActivity)a);resumed.countDown();}catch(Exception e){throw new AssertionError(e);}}};
  Handler ui=new Handler(Looper.getMainLooper());
  ui.post(()->{ActivityLifecycleMonitorRegistry.getInstance().addLifecycleCallback(callback);registered.countDown();});
  assertTrue("Registracija lifecycle praćenja",registered.await(5,TimeUnit.SECONDS));
  Log.i("ExplorerCI","Pokrećem stvarnu MainActivity bez čekanja UI idleness");
  context.startActivity(new Intent(context,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
  try {
   assertTrue("MainActivity RESUMED",resumed.await(15,TimeUnit.SECONDS));
   WebView view=ref.get();assertNotNull(view);activity=activityRef.get();
   // 3D Explorer traži hardverski ubrzan prozor (manifest), ne dodatni View sloj:
   // LAYER_TYPE_HARDWARE je sav WebView slao kroz još jednu ekransku GPU teksturu
   // i na slabijim telefonima davao prazne dijelove (v2.8.10). Ostatak testa
   // (matrix3d + DOM marker <3px) dokazuje da 3D prikaz radi i bez njega.
   // Zastavica PROZORA (manifest hardwareAccelerated), ne view.isHardwareAccelerated():
   // ta je true tek kad je WebView priključen na prozor, a na RESUMED to zna
   // kasniti — CI run 38270489428 je baš tu pao iako je prozor ubrzan.
   assertTrue("Hardverski ubrzan prozor",onUi(()->(activity.getWindow().getAttributes().flags
     &android.view.WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED)!=0));
   assertEquals(View.LAYER_TYPE_NONE,(int)onUi(view::getLayerType));
   pageLoaded(view);
   until(view,"document.readyState==='complete'&&!!window.Explorer&&typeof onP==='function'");
   // Samo testni auth ulaz i GPS senzor su kontrolisani; sav proizvodni JS se izvršava.
   eval(view,"window.exSnapshot=JSON.stringify([vlake,_tacke,_tragRegistry]);window.exPreference=localStorage.getItem('tvlake_explorer_view_v1');_revealApp();switchTab('karta');gpsOn=true;lastP=null;_onPLastFixTs=0;Explorer.start({la:44.904,lo:16.001,name:'CI cilj'});Explorer.setExplorerEnabled(true)");
   until(view,"!!document.querySelector('.ex-world')");
   assertEquals("true",eval(view,"getComputedStyle(document.querySelector('.ex-world')).transform.includes('matrix3d')&&document.getElementById('dlg-sheet').getBoundingClientRect().top>=innerHeight-1"));
   assertEquals("true",eval(view,"document.getElementById('tnp-air').textContent==='—'&&document.getElementById('explorer-you').hidden&&document.getElementById('ex-mode').textContent==='CI cilj'&&document.getElementById('ex-gps').textContent.includes('GPS')"));
   // Stvarni onP i getPosition adapter moraju dostaviti poziciju Exploreru.
   eval(view,"_compassHeading=35;_compassLastUpdT=Date.now();onP({timestamp:Date.now(),coords:{latitude:44.9,longitude:16,altitude:510,accuracy:6,speed:0,heading:null}});window.exProbe=L.marker([44.9,16],{icon:L.divIcon({className:'ex-native-probe',iconSize:[2,2],iconAnchor:[1,1]}),interactive:false}).addTo(map);void 0");
   until(view,"!document.getElementById('explorer-you').hidden&&document.getElementById('tnp-air').textContent!=='—'");
   // Okret prema kompasu klizi do ~0,3 s (v6.4.3): položaj se mjeri tek kad kamera stane.
   until(view,"!document.getAnimations().some(a=>a.playState==='running'&&a.effect.target.closest&&a.effect.target.closest('.ex-world'))");
   JSONObject point=new JSONObject(eval(view,"(()=>{const p=Explorer.screenPoint([44.9,16]),r=map.getContainer().getBoundingClientRect(),b=document.querySelector('.ex-native-probe').getBoundingClientRect();return {dx:Math.abs(b.left+b.width/2-r.left-p.x),dy:Math.abs(b.top+b.height/2-r.top-p.y)}})()"));
   assertTrue(point.toString(),point.getDouble("dx")<3&&point.getDouble("dy")<3);
   eval(view,"document.getElementById('dlg-sheet').classList.add('show');document.getElementById('dlg-overlay').classList.add('show')");
   until(view,"!document.querySelector('.ex-world')");
   eval(view,"document.getElementById('dlg-sheet').classList.remove('show');document.getElementById('dlg-overlay').classList.remove('show')");
   until(view,"!!document.querySelector('.ex-world')");
   eval(view,"Explorer.setExplorerEnabled(false)");
   assertEquals("true",eval(view,"!document.querySelector('.ex-world')&&map.dragging.enabled()&&Explorer.active"));
   eval(view,"Explorer.stop();gpsOn=false;map.removeLayer(exProbe);if(exPreference===null)localStorage.removeItem('tvlake_explorer_view_v1');else localStorage.setItem('tvlake_explorer_view_v1',exPreference)");
   assertEquals("true",eval(view,"!Explorer.active&&JSON.stringify([vlake,_tacke,_tragRegistry])===exSnapshot"));
  } finally {ui.post(()->{ActivityLifecycleMonitorRegistry.getInstance().removeLifecycleCallback(callback);MainActivity a=activityRef.get();if(a!=null)a.finish();});}
 }
}
