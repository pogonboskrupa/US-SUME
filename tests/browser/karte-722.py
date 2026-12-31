"""Karte na jednom mjestu (v7.2.2): sličica mora biti ISTA slika kao karta, prozor ostavlja kartu vidljivom,
izbor ga ne zatvara, čipovi, poređenje, područja, teren, granice. Pločice su lažne, različite po izvoru i mjestu."""
import asyncio, io, os, re, runpy, struct, zlib
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).parent / 'ui-editor.py'), run_name='x')
SNIMI = os.environ.get('SNIMI')


def png(f, n=256):
    d = b''.join(b'\0' + b''.join(bytes(f(x, y)) for x in range(n)) for y in range(n))
    k = lambda t, b: struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b))
    return b'\x89PNG\r\n\x1a\n' + k(b'IHDR', struct.pack('>2I5B', n, n, 8, 2, 0, 0, 0)) + k(b'IDAT', zlib.compress(d, 1)) + k(b'IEND', b'')


KES = {}
def slika(izvor, z, x, y):
    k = (izvor, x % 4, y % 4)
    if k not in KES:
        b = {'topo': (190, 210, 160), 'sat': (50, 75, 45), 'goog': (170, 70, 60), 'osm': (235, 230, 220)}[izvor]
        KES[k] = png(lambda i, j: tuple(max(0, min(255, c + (x % 4) * 14 - (y % 4) * 9 + (28 if (i // 32 + j // 32) % 2 else 0) - (60 if i < 3 or j < 3 else 0))) for c in b))
    return KES[k]


def teren(z, x, y):
    k = ('dem', x % 2, y % 2)
    if k not in KES:
        def h(i, j):
            v = 32768 + 400 + abs((i % 128) - 64) * 4 + j; return (int(v) >> 8, int(v) & 255, int(v * 256) & 255)
        KES[k] = png(h)
    return KES[k]


async def ruta(r):
    u = r.request.url
    for izvor, uz in (('topo', r'opentopomap\.org/(\d+)/(\d+)/(\d+)'), ('osm', r'openstreetmap\.org/(\d+)/(\d+)/(\d+)'), ('goog', r'google\.com/vt.*x=(\d+)&y=(\d+)&z=(\d+)'), ('sat', r'World_Imagery/MapServer/tile/(\d+)/(\d+)/(\d+)'), ('dem', r'terrarium/(\d+)/(\d+)/(\d+)'), ('sat', r'World_Hillshade/MapServer/tile/(\d+)/(\d+)/(\d+)')):
        m = re.search(uz, u)
        if m:
            a, b, c = map(int, m.groups()); z, x, y = (c, a, b) if izvor == 'goog' else (a, c, b) if izvor == 'sat' else (a, b, c)
            await r.fulfill(content_type='image/png', headers={'Access-Control-Allow-Origin': '*'}, body=teren(z, x, y) if izvor == 'dem' else slika(izvor, z, x, y)); return
    await r.fallback()

# Isti isječak sa ekrana (oko sredine vidljivog dijela karte) i sa sličice, u istoj rezoluciji
UPOREDI = """async([b64,id])=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const cv=document.querySelector(id+' canvas');
 const a=document.createElement('canvas');a.width=208;a.height=148;const x=a.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const p=x.getImageData(0,0,208,148).data,q=cv.getContext('2d').getImageData(0,0,208,148).data;
 let s=0,n=0;for(let i=0;i<p.length;i+=16){s+=Math.abs(p[i]-q[i])+Math.abs(p[i+1]-q[i+1])+Math.abs(p[i+2]-q[i+2]);n+=3}return s/n}"""
CEKAJ = "()=>{const s=[...document.querySelectorAll('#layer-sheet [data-slicica]')].filter(e=>e.offsetParent);return s.length&&s.every(e=>e.dataset.slicica!=='ceka')}"
MJERE = """()=>{const S=document.getElementById('layer-sheet'),B=S.getBoundingClientRect(),o=[];if(S.scrollWidth>S.clientWidth+1)o.push('hskrol');
 S.querySelectorAll('button,summary,.gp-row,.inst-layer-row>label').forEach(b=>{if(!b.offsetParent||b.closest('#ls-prikazano'))return;const r=b.getBoundingClientRect();if(r.height<39.5||r.left<B.left-1||r.right>B.right+1||b.scrollWidth>b.clientWidth+1)o.push([b.id||b.textContent.trim().slice(0,30),Math.round(r.height),b.scrollWidth-b.clientWidth])});return o}"""


async def main():
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = g.evaluate
        await g.context.route('**/*', ruta)
        await g.context.add_init_script("Object.defineProperty(window,'navigator',{value:new Proxy(navigator,{get:(t,k)=>k==='onLine'?!window.__off:typeof t[k]==='function'?t[k].bind(t):t[k]}),configurable:true})")
        await g.reload(); await g.wait_for_function("typeof KarteSekcija!=='undefined'&&document.readyState==='complete'"); await g.wait_for_timeout(700)
        await ev("()=>{window.T=[];showToast=t=>T.push(t);map.setView([44.9,16.2],15,{animate:false});_netKvalitet=()=>'dobra'}")
        await ev("""()=>{const mk=(n,b,sl)=>({name:n,fmt:'mbtiles',layer:new (TL['⛰ Topo'].constructor)('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxNativeZoom:17,maxZoom:22}),visible:false,meta:{bounds:b,minzoom:12,maxzoom:17},saved:true});
          _sqlLayers.push(mk('Krupa v8','16.1,44.8,16.3,45'),mk('Granice 2021 <b>','16.5,44.8,16.7,45'));const s=_sqlWCall;_sqlWCall=async(m,...a)=>m.type==='list'?{ok:true,rows:[{name:'Krupa v8',size:1.1e9},{name:'Granice 2021 <b>',size:9e7}]}:s(m,...a);USFSlika.plocica=(o=>(l,x,y,z)=>{const r=_sqlLayers.find(q=>q.layer===l);if(!r)return o(l,x,y,z);const i=new Image();i.crossOrigin='anonymous';return new Promise(k=>{i.onload=()=>k(i);i.onerror=()=>k(null);i.src=`https://tile.openstreetmap.org/${z}/${x}/${y}.png`})})(USFSlika.plocica)}""")
        await g.click('#layer-switch-btn'); await ev("_lsTab('karte')"); await g.wait_for_function(CEKAJ, timeout=15000); await g.wait_for_timeout(300)
        s = await ev("(()=>{const r=document.getElementById('layer-sheet').getBoundingClientRect();return [r.top/innerHeight,innerHeight-r.bottom]})()")
        assert s[0] >= .38 and s[1] <= 1, ('karta mora ostati vidljiva', s)
        # sličica = karta, za svaku podlogu
        for i, k in (('#lo-topo', 'Topo'), ('#lo-sat', 'Satelit'), ('#lo-google', 'Google'), ('#lo-osm', 'Karta')):
            await g.click(i); await g.wait_for_timeout(700); await g.wait_for_function(CEKAJ, timeout=15000)
            assert await ev("document.getElementById('layer-sheet').style.display") == 'block', 'izbor ne zatvara prozor'
            assert await g.locator('#ls-prikazano .ks-osn').inner_text() == k and await g.locator('.layer-opt.active').get_attribute('id') == i[1:]
            c = await ev("(()=>{const m=map.getContainer().getBoundingClientRect(),d=Math.min(map.getSize().y,document.getElementById('layer-sheet').getBoundingClientRect().top-m.top);return [m.left+map.getSize().x/2,m.top+d/2]})()")
            await ev("document.querySelectorAll('.leaflet-marker-pane,.leaflet-overlay-pane,#map-center-dot,.leaflet-tooltip-pane,#toast-msg,.leaflet-grid-pane').forEach(e=>e.style.visibility='hidden')")
            import base64
            sn = base64.b64encode(await g.screenshot(clip={'x': c[0] - 104, 'y': c[1] - 74, 'width': 208, 'height': 148}, scale='css')).decode()
            raz = await ev(UPOREDI, [sn, i]); assert raz < 9, (k, 'sličica se ne poklapa sa kartom', raz)
            drugi = '#lo-sat' if i != '#lo-sat' else '#lo-topo'; r2 = await ev(UPOREDI, [sn, drugi]); assert r2 > 25, ('provjera mora razlikovati karte', r2)
        if SNIMI: await g.screenshot(path=f'{SNIMI}/k-podloga.png')
        # pomjerena karta → nova sličica
        H = "(()=>{const c=document.querySelector('#lo-topo canvas');return c.toDataURL().length+c.toDataURL().slice(-200)})()"
        prije = await ev(H); await ev("()=>{map.setView([44.905,16.209],15,{animate:false})}"); await g.wait_for_timeout(500); await g.wait_for_function(CEKAJ, timeout=15000); await g.wait_for_timeout(400)
        assert await ev(H) != prije
        # offline karta iz istog reda; karta koja ne pokriva prikaz to kaže
        assert await ev("[...document.querySelectorAll('#ls-off-traka .ks-sl[data-slicica]')].map(e=>e.dataset.slicica).join()") == 'van,ima', await ev("[...document.querySelectorAll('#ls-off-traka .ks-sl[data-slicica]')].map(e=>e.dataset.slicica).join()")
        await g.click('#ls-off-traka [data-map-name="Krupa v8"]'); await g.wait_for_timeout(300)
        assert await ev("_sqlLayers[0].visible&&document.getElementById('layer-sheet').style.display==='block'") and await g.locator('#ls-prikazano .ks-osn').inner_text() == 'Krupa v8'
        # drži: prethodna karta, pusti: nazad
        assert 'Karta' in await g.locator('#ls-drzi').inner_text()
        await g.locator('#ls-drzi').scroll_into_view_if_needed(); q = await g.locator('#ls-drzi').bounding_box(); await g.mouse.move(q['x'] + 30, q['y'] + 15); await g.mouse.down()
        assert await ev("map.hasLayer(TL['🗺 Karta'])"); await g.mouse.up()
        assert await ev("!map.hasLayer(TL['🗺 Karta'])&&map.hasLayer(_sqlLayers[0].layer)&&_sqlLayers[0].layer.getContainer().style.visibility===''")
        # offline: pokrivenost, veličina, područja
        await ev("_lsTab('offline')"); await g.wait_for_timeout(500)
        t = await g.locator('.offline-map-card').all_inner_texts(); assert 'Pokriva ovo mjesto' in t[0] and 'GB' in t[0] and 'odavde, I' in t[1], t
        await g.click('#ls-podrucja'); assert await g.locator('.ks-pod').count() == 2
        if SNIMI: await g.wait_for_timeout(400); await g.screenshot(path=f'{SNIMI}/k-offline.png')
        await g.locator('.ks-vise').nth(1).click(); await g.wait_for_timeout(400); await g.locator('#dlg-actions-list button').first.click(); await g.wait_for_timeout(700)
        assert await ev("(()=>{const p=map.latLngToContainerPoint([44.8,16.5]),m=map.getContainer().getBoundingClientRect();return p.y+m.top<=document.getElementById('layer-sheet').getBoundingClientRect().top&&p.x>=0})()"), 'područje mora stati iznad prozora'
        await ev("()=>{map.setView([44.9,16.2],14,{animate:false})}")
        # teren
        await ev("_lsTab('inst')"); assert await g.locator('.ks-pod').count() == 0
        await g.wait_for_timeout(500); await g.wait_for_function(CEKAJ, timeout=20000)
        assert await ev("[...document.querySelectorAll('#ls-pane-inst .ks-sl')].map(e=>e.dataset.slicica).join()") == 'ima,ima,ima,ima,ima'
        await g.click('#inst-slope-row .ks-sw'); assert await ev("map.hasLayer(_OVL.slope)")
        await g.wait_for_timeout(150)
        assert [x.strip('✕\n ') for x in await g.locator('#ls-prikazano button').all_inner_texts()] == ['Nagib']
        assert await g.locator('#ks-kl-slope button').count() == 6 and await g.locator('#ks-kl-slope').is_visible()
        await g.locator('#ks-kl-slope button').first.click(); assert await ev("_demFilter.slope[0]") == 1
        await ev("(()=>{const i=document.querySelector('[data-jacina=slope]');i.value=40;i.dispatchEvent(new Event('input',{bubbles:true}))})()")
        assert await ev("_OVL.slope.options.opacity") == .4
        if SNIMI: await g.wait_for_timeout(700); await g.screenshot(path=f'{SNIMI}/k-teren.png')
        await g.click('#ls-prikazano [data-skloni="t:slope"]'); assert await ev("!map.hasLayer(_OVL.slope)&&!document.getElementById('inst-slope-cb').checked&&!_ovlState.slope")
        # granice: pretraga, odjel iznad prozora, čip
        KML = '<kml><Document><Placemark><name>14</name><ExtendedData><Data name="GJ"><value>Risovac Krupa</value></Data><Data name="odjel"><value>14</value></Data></ExtendedData><Polygon><outerBoundaryIs><LinearRing><coordinates>16.2,44.9 16.21,44.9 16.21,44.908 16.2,44.908 16.2,44.9</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>'
        await ev("async k=>{await _localLayerKml('Granice odjela.kml',k);closeLayerImport?.();map.setView([44.7,16],12,{animate:false});_openLayerSheet();_lsTab('granice')}", KML); await g.wait_for_timeout(400)
        assert await ev("document.querySelector('#ls-prikazano [data-skloni=boundaries]')!==null")
        await g.fill('#granice-trazi', '14'); await g.wait_for_timeout(300); await g.click('.gt-row'); await g.wait_for_timeout(400)
        assert await ev("(()=>{const m=map.getContainer().getBoundingClientRect(),v=document.getElementById('layer-sheet').getBoundingClientRect().top;return [[44.9,16.2],[44.908,16.21]].every(p=>{const q=map.latLngToContainerPoint(p);return q.x>0&&q.x<map.getSize().x&&q.y>0&&q.y+m.top<v})})()"), 'odjel mora biti iznad prozora'
        assert await ev("document.getElementById('layer-sheet').style.display") == 'block' and await g.locator('.gt-red.izabran .gt-vodi').count() == 1
        if SNIMI: await g.wait_for_timeout(500); await g.screenshot(path=f'{SNIMI}/k-granice.png')
        await ev("()=>{window.V=[];_vodiDo=(a,b,n)=>V.push([a,b,n])}"); await g.click('.gt-vodi')
        v = await ev("V[0]"); assert 44.9 < v[0] < 44.908 and 16.2 < v[1] < 16.21 and 'odjel 14' in v[2], v
        assert await ev("document.getElementById('layer-sheet').style.display") == 'none' and not await ev("document.body.classList.contains('ks-on')")
        # raspored: telefon i desktop, noć i dan
        await ev("()=>{KarteSekcija.prebaci()}")
        for w, h in ((320, 568), (360, 740), (412, 860)):
            await g.set_viewport_size({'width': w, 'height': h})
            for tema in ('dark', 'day'):
                await ev("t=>document.documentElement.dataset.fieldTheme=t", tema)
                for t in ('karte', 'offline', 'inst', 'granice'):
                    await g.click('#ls-tab-' + t); await g.wait_for_timeout(200); x = await ev(MJERE); assert not x, (w, tema, t, x)
                    if SNIMI and w == 360 and tema == 'day': await g.wait_for_timeout(500); await g.screenshot(path=f'{SNIMI}/k-dan-{t}.png')
        await ev("document.documentElement.dataset.fieldTheme='dark'")
        # desktop: prozor desno, dugmad karte i donja traka slobodni
        await ev("KarteSekcija.prebaci()"); await g.set_viewport_size({'width': 1440, 'height': 860}); await g.wait_for_timeout(500); await ev("KarteSekcija.prebaci()"); await ev("_lsTab('karte')"); await g.wait_for_timeout(700)
        if SNIMI: await g.screenshot(path=f'{SNIMI}/k-desktop.png')
        x = await ev(MJERE); assert not x, x
        await g.set_viewport_size({'width': 390, 'height': 800}); await g.wait_for_timeout(300)
        # bez interneta i bez pločica: piše se, ne crta se izmišljena karta
        await ev("async()=>{window.__off=true;_netKvalitet=()=>'nema';_lsTab('karte');map.setView([44.3,17.1],15,{animate:false})}")
        await g.wait_for_timeout(700); await g.wait_for_function(CEKAJ, timeout=20000)
        assert await ev("document.querySelector('#lo-sat .ks-sl').dataset.slicica") == 'nema'
        await g.click('#tab-bar .tab-btn >> nth=2'); assert await ev("document.getElementById('layer-sheet').style.display") == 'none'
        assert not err, err
        await b.close()
    print('karte OK')

asyncio.run(main())
