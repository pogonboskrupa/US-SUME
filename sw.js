// =====================================================================
// Service Worker — ŠPD Unsko-sanske šume
// Promijeni APP_VERSION pri svakom deploymentu → okida update
// =====================================================================
const APP_VERSION = '7.3.5';
const APP_CACHE   = 'tvlake-app-v' + APP_VERSION;
const TILE_CACHE  = 'tvlake-tiles-v1';
const LIB_CACHE   = 'tvlake-lib-v1';
const ELEV_CACHE  = 'tvlake-elev-v1';
const SLOPE_CACHE = 'tvlake-slope-v1';
const TERR_CACHE  = 'tvlake-terr-v1';
const NV_CACHE    = 'tvlake-nv-v1';     // Open-Meteo elevation (statički, može se keširati)
const WC_CACHE    = 'tvlake-wcover-v1'; // ESA WorldCover pokrivenost zemljišta (v3.103.0)

// App shell koji se uvijek precachira
const APP_SHELL = [
  './',
  './index.html',
  './static/js/offline-layer.js',
  './static/js/app/glavni.js',
  './static/js/app/tematska-karta.js',
  './static/js/offline-import.js',
  './static/js/native-offline-maps.js',
  './static/js/map-downloads.js',
  './static/js/sql-document.js',
  './static/js/field-store.js',
  './static/js/field-tools.js',
  './static/js/terrain-workspace.js', './static/js/teren-podtabovi.js',
  './static/css/terrain-workspace.css',
  './static/js/spd-profile.js',
  './static/css/spd-profile.css',
  './static/js/explorer-teren.js',
  './static/js/explorer-navigation.js',
  './static/js/access-policy.js',
  './static/js/tab-data.js',
  './static/js/server-panel.js',
  './static/js/ui-dugmad.js',
  './static/js/msr-editor.js',
  './static/js/ui-editor.js',
  './static/js/local-layer-import.js',
  './static/js/doznaka-project-boundary.js',
  './static/js/layer-editor.js',
  './static/js/granice-trazi.js',
  './static/js/map-visibility.js',
  './static/js/map-library.js',
  './static/js/map-catalog.js',
  './static/js/reference-vlake.js',
  './static/js/ref-karta-racun.js',
  './static/js/ref-izrez.js',
  './static/js/ref-karta.js',
  './static/css/ref-karta.css',
  './static/libs/pdf.min.js',
  './static/libs/pdf.worker.min.js',
  './static/js/doznaka-boundary.js',
  './static/js/vlaka-keyboard.js',
  './static/js/print-slope.js',
  './static/js/print-slope-worker.js',
  './static/js/user-activity.js',
  './static/js/vlaka-direction.js',
  './static/js/vlaka-lager.js',
  './static/js/vlake-word.js',
  './static/doc/vlake-obrazac.docx',
  './static/js/vlaka-outline.js',
  './static/js/project-terrain.js',
  './static/js/smjer-voznje.js',
  './static/js/department-report.js',
  './static/js/izvjestaj-odjela.js',
  './static/js/vlake-tab.js',
  './static/js/rad-po-danima.js',
  './static/js/teren3d.js',
  './static/js/debug-provjere.js',
  './static/js/debug-zapis.js',
  './static/js/debug-snimak.js',
  './static/js/izvjestaj-snimanja.js',
  './static/js/teren3d-adapter.js',
  './static/js/vodi-me.js',
  './static/js/desktop.js',
  './static/js/tudje-vlake.js',
  './static/js/studio-uredi.js',
  './static/js/stampa-oznake.js',
  './static/js/studio-desktop.js',
  './static/js/studio-precrtaj.js',
  './static/js/izvjestaji.js',
  './static/css/teren3d.css',
  './static/js/department-report-worker.js',
  './static/js/dem-quality.js',
  './static/js/doznaka-bands.js',
  './static/js/doznaka-plan.js',
  './static/js/doznaka-plan-worker.js',
  './static/js/plan-kretanja.js',
  './static/js/doznaka-kretanje.js',
  './static/js/dohvat-vitla.js',
  './static/js/stare-vlake.js',
  './static/js/stampa-slika.js',
  './static/css/dohvat-vitla.css',
  './static/css/stare-vlake.css',
  './static/css/doznaka-kretanje.css',
  './static/js/render-health.js',
  './static/css/doznaka-plan.css',
  './static/data/usk-boundary.geojson',
  './static/css/map-library.css',
  './static/css/server-panel.css',
  './static/js/field-design.js',
  './static/js/postavke.js',
  './static/css/postavke.css',
  './static/js/karte-sekcija.js',
  './static/css/karte-sekcija.css',
  './static/css/field-design.css',
  './static/css/desktop.css',
  './static/css/navigation-design.css',
  './static/icons/navigation.svg',
  './static/js/reliable-fetch.js',
  './static/libs/leaflet.min.js',
  './static/libs/leaflet.min.css',
  './static/libs/proj4.js',
  './static/libs/turf.min.js',
  './static/libs/supabase.min.js',
  './static/libs/shapefile.min.js',
  './static/libs/qrcode-gen.js',
  './static/libs/jsQR.js',
  './static/libs/sql-wasm.js',
  './static/libs/sql-wasm.wasm',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable.png',
  './static/img/map-previews/slope.svg',
  './static/img/map-previews/ekspo.svg',
  './static/img/map-previews/elev.svg',
  './static/img/map-previews/nv.svg',
  './static/img/map-previews/kont.svg',
  './static/img/map-previews/local.svg',
  './apple-touch-icon.png',
  './forwarder.svg',
  './PUTEVI/putevi.geojson',
  './.well-known/assetlinks.json'
];

// ─── INSTALL ─────────────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(APP_CACHE).then(cache =>
      // Otporno precachiranje — jedan nedostajući fajl (npr. u APK assets-u)
      // ne smije srušiti instalaciju cijelog service workera.
      Promise.allSettled(
        APP_SHELL.map(u =>
          fetch(u, { cache: 'reload' })
            .then(r => { if (r.ok) return cache.put(u, r); })
            .catch(() => {})
        )
      )
    )
  );
});

// ─── ACTIVATE ────────────────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k.startsWith('tvlake-app-') && k !== APP_CACHE)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ─── FETCH ───────────────────────────────────────────────────────────

// Helper — cache-then-fetch pattern for tile caches
// Pregledane pločice se čuvaju TRAJNO (bez FIFO trima) — korisnik ih briše sam
// kroz "Offline podaci po karti". Protiv browser evikcije pri punom disku se
// štitimo sa navigator.storage.persist() (traži se iz aplikacije pri startu);
// na stvarno punom disku cache.put baci QuotaExceededError i tiho se preskoči.
// Rok za mrežu prije nego se stranica/statički fajl posluže iz keša (v1.8.8).
const _APP_ROK_MS = 3500;

function _tileRespond(event, cacheName) {
  event.respondWith(
    caches.open(cacheName).then(async cache => {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      try {
        const resp = await fetch(event.request);
        if (resp.ok) {
          try { cache.put(event.request, resp.clone()); } catch(e) {}
        }
        return resp;
      } catch {
        return cached || new Response('', { status: 503 });
      }
    })
  );
}

self.addEventListener('fetch', event => {
  const url = event.request.url;
  if(new URL(url).pathname.startsWith('/offline-maps/'))return;

  // Terrarium DEM tiles (elevation-tiles-prod S3 bucket)
  if (url.includes('elevation-tiles-prod')) {
    _tileRespond(event, TERR_CACHE);
    return;
  }

  // Specific ArcGIS elevation caches — must come BEFORE the generic arcgisonline.com handler
  if (url.includes('arcgisonline.com') && url.includes('/World_Hillshade/')) {
    _tileRespond(event, ELEV_CACHE);
    return;
  }
  if (url.includes('arcgisonline.com') && url.includes('/World_Shaded_Relief/')) {
    _tileRespond(event, SLOPE_CACHE);
    return;
  }
  // ESA WorldCover (pokrivenost zemljišta) — isti "specific BEFORE generic"
  // princip, svoj keš bucket. Zamijenio je EOX Sentinel-2 cloudless na istom
  // mjestu u layer-sheetu, pa je 'tiles.maps.eox.at' ovdje uklonjen.
  if (url.includes('services.terrascope.be')) {
    _tileRespond(event, WC_CACHE);
    return;
  }
  if (
    url.includes('tile.opentopomap.org') ||
    url.includes('tile.openstreetmap.org') ||
    url.includes('arcgisonline.com') ||
    url.includes('.google.com/vt/')
  ) {
    _tileRespond(event, TILE_CACHE);
    return;
  }

  // Elevation API — statički podaci terena, keširamo za offline
  if (url.includes('api.open-meteo.com') && url.includes('/v1/elevation')) {
    _tileRespond(event, NV_CACHE);
    return;
  }
  // Ostali API pozivi — nikad ne keširati
  if (url.includes('supabase.co') || url.includes('api.open-meteo.com') ||
      url.includes('identity.dataspace.copernicus.eu')) {
    return;
  }

  // CDN biblioteke (Leaflet, proj4, Turf, sql-wasm...) — keš pri prvom učitavanju
  if (
    url.includes('cdnjs.cloudflare.com') ||
    url.includes('cdn.jsdelivr.net') ||
    url.includes('unpkg.com')
  ) {
    event.respondWith(
      caches.open(LIB_CACHE).then(async cache => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const resp = await fetch(event.request);
          if (resp.ok) try { cache.put(event.request, resp.clone()); } catch(e) {}
          return resp;
        } catch {
          return cached || new Response('', { status: 503 });
        }
      })
    );
    return;
  }

  if (
    url.startsWith(self.location.origin) ||
    event.request.mode === 'navigate'
  ) {
    // Navigacije (index.html) dohvati BEZ HTTP keša — inače browser/CDN servira staru
    // verziju do isteka max-age (~10 min) pa update kasni. Ostalo: normalan network-first.
    const isNav = event.request.mode === 'navigate';
    const req = isNav ? new Request(event.request, { cache: 'no-store' }) : event.request;
    // v1.8.8: mreža prva, ali NE bez roka. Ranije je fetch bez roka na mrtvoj
    // vezi (navigator.onLine laže 'true') držao pokretanje app-a dok browser sam
    // ne odustane — desetine sekundi praznog ekrana, a ispravna kopija je
    // sve vrijeme bila u kešu. Sad: ako mreža ne odgovori za _APP_ROK_MS i keš
    // ima kopiju, služi se keš; mreža se pusti da završi u pozadini i osvježi
    // keš za sljedeće pokretanje (nova verzija i dalje stiže, samo kasnije).
    const mreza = fetch(req).then(resp => {
      if (resp.ok) {
        const rc = resp.clone();
        return caches.open(APP_CACHE).then(c => c.put(event.request, rc)).catch(() => {}).then(() => resp);
      }
      return resp;
    });
    mreza.catch(() => {});
    event.waitUntil(mreza.catch(() => {}));
    event.respondWith((async () => {
      const kes = await caches.match(event.request);
      if (!kes) return mreza.catch(() => caches.match(event.request));
      return Promise.race([
        mreza.then(r => r.ok ? r : kes).catch(() => kes),
        new Promise(r => setTimeout(() => r(kes), _APP_ROK_MS))
      ]);
    })());
  }
});

// ─── BACKGROUND RECORDING STATE ──────────────────────────────────────
// Web Lock drži SW živ dok traje snimanje; SW periodično pinga stranicu
let _recLockRelease = null;  // otpušta Web Lock kad snimanje stane
let _swPingTimer    = null;  // interval koji šalje 'sw-ping' stranici

function _startRecLock() {
  if (_recLockRelease || !('locks' in self.navigator || 'locks' in navigator)) return;
  const locks = (self.navigator || navigator).locks;
  if (!locks) return;
  locks.request('gps-rec-bg', { mode: 'shared' }, () =>
    new Promise(resolve => { _recLockRelease = resolve; })
  ).catch(() => {});
  // Periodično pinkaj stranicu — ona restartuje GPS ako se ugasio
  _swPingTimer = setInterval(() => {
    self.clients.matchAll({ type: 'window', includeUncontrolled: false })
      .then(clients => clients.forEach(c => c.postMessage({ type: 'sw-ping' })));
  }, 20000);
}

function _stopRecLock() {
  if (_recLockRelease) { _recLockRelease(); _recLockRelease = null; }
  if (_swPingTimer)    { clearInterval(_swPingTimer); _swPingTimer = null; }
}

// ─── MESSAGE ─────────────────────────────────────────────────────────
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
    return;
  }
  // Heartbeat od stranice tokom GPS snimanja — drži SW budan
  if (event.data?.type === 'gps-heartbeat') {
    event.source?.postMessage({ type: 'heartbeat-ack' });
    return;
  }
  // Pokaži notifikaciju snimanja + uzmi Web Lock (Foreground Service ekvivalent)
  if (event.data?.type === 'show-rec-notification') {
    const { nm, dist } = event.data;
    self.registration.showNotification('🔴 GPS Snimanje — ' + (nm || 'vlaka'), {
      body: dist ? `Snimljeno: ${dist}` : 'Traktorske vlake aktivno snima GPS trag...',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: 'gps-recording',
      requireInteraction: true,
      silent: true,
      actions: [
        { action: 'pause',  title: '⏸ Pauza' },
        { action: 'stop',   title: '⏹ Stop'  }
      ]
    });
    _startRecLock();
    return;
  }
  // Zatvori notifikaciju i otpusti Web Lock
  if (event.data?.type === 'hide-rec-notification') {
    self.registration.getNotifications({ tag: 'gps-recording' })
      .then(ns => ns.forEach(n => n.close()));
    _stopRecLock();
    return;
  }
  // Upozorenje na nov požar u blizini (v3.107.0). requireInteraction: korisnik
  // je na terenu i telefon mu je u džepu — obavještenje o požaru ne smije samo
  // proći i nestati kao obična poruka.
  if (event.data?.type === 'show-pozar-notification') {
    const { naslov, tijelo, la, lo } = event.data;
    self.registration.showNotification(naslov || '🔥 Nov požar u blizini', {
      body: tijelo,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: 'pozar-blizu',
      data: { la, lo },
      requireInteraction: true,
      vibrate: [300, 120, 300]
    });
    return;
  }
  // Notifikacija dijeljene lokacije
  if (event.data?.type === 'show-share-notification') {
    const { name, body, la, lo } = event.data;
    self.registration.showNotification('📍 ' + name, {
      body: body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: 'share-loc-' + name,
      data: { la, lo },
      silent: false,
      vibrate: [200, 100, 200]
    });
    return;
  }
});

// ─── NOTIFICATION CLICK ───────────────────────────────────────────────
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const data = event.notification.data;
  if (event.action === 'stop' || event.action === 'pause') {
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(clients => {
        clients.forEach(c => c.postMessage({ type: 'rec-action', action: event.action }));
        if (clients.length === 0) self.clients.openWindow('./');
      });
  } else if (data?.la && data?.lo) {
    // Klik na share-loc notifikaciju — fokusiraj app i centriraj na lokaciju
    self.clients.matchAll({ type: 'window' }).then(clients => {
      if (clients.length > 0) {
        clients[0].focus();
        clients[0].postMessage({ type: 'pan-to', la: data.la, lo: data.lo });
      } else {
        self.clients.openWindow('./');
      }
    });
  } else {
    self.clients.matchAll({ type: 'window' }).then(clients => {
      if (clients.length > 0) clients[0].focus();
      else self.clients.openWindow('./');
    });
  }
});
