"""v7.1.8: list iz pregleda štampe kao slika — isti kao pregled, stiže kolegi kao fotografija, dijeli se i čuva."""
import asyncio, base64, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
Q = runpy.run_path(str(Path(__file__).with_name('stampa-oznake-685.py')), run_name='x'); g, SEED, SNIMI = Q['g'], Q['SEED'], os.environ.get('SNIMI')
# Podloga nalik topo karti (izohipse, zeleno, natpis) + stabla u dohvatu
POD = """async()=>{const T=L.GridLayer.extend({createTile(c){const e=document.createElement('canvas');e.width=e.height=256;const x=e.getContext('2d');x.fillStyle=(c.x+c.y)%2?'#cfe3b4':'#f4efdc';x.fillRect(0,0,256,256);x.strokeStyle='#a5713c';for(let i=0;i<256;i+=22){x.beginPath();x.moveTo(0,i);x.bezierCurveTo(80,i+30,170,i-30,256,i);x.stroke()}x.fillStyle='#223';x.font='22px Arial';x.fillText(c.x%100+'/'+c.y%100,60,120);const im=document.createElement('img');im.className='leaflet-tile';im.src=e.toDataURL();return im}});new T({maxZoom:22}).addTo(map);
const st=[];for(let i=0;i<60;i++)st.push(`<Placemark><Point><coordinates>${16.0002+(i%12)*.0008},${44.8995+Math.floor(i/12)*.0011},0</coordinates></Point></Placemark>`);const gr=await _kmlGrupaIzSadrzaja('<kml><Document>'+st.join('')+'</Document></kml>','#ef4444');kmlLs.push({name:'stabla.kml',_key:'st',vis:true,col:'#ef4444',grp:gr.addTo(map)});await Dohvat.prekidac(true)}"""
RAZLIKA = """async([a,b])=>{const u=async s=>{const i=new Image();i.src=s;await i.decode();return i},A=await u(a),B=await u(b),w=600,h=Math.round(600*A.naturalHeight/A.naturalWidth),d=[A,B].map(i=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,w,h);return x.getImageData(0,0,w,h).data});
let s=0,n=0,velika=0;for(let i=0;i<d[0].length;i+=4){const q=(Math.abs(d[0][i]-d[1][i])+Math.abs(d[0][i+1]-d[1][i+1])+Math.abs(d[0][i+2]-d[1][i+2]))/3;s+=q;n++;if(q>70)velika++}return [s/n,velika/n*100,B.naturalWidth,B.naturalHeight]}"""

async def main():
    async with async_playwright() as p:
        b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = page.evaluate
        await page.set_viewport_size({'width': 390, 'height': 800}); await ev(SEED); await ev(POD)
        await ev("showPrintModal()"); await page.wait_for_timeout(300); await ev("_stpMjerilo(7500)")
        d = await ev("()=>{const e=[...document.querySelectorAll('.stk-akcije button')];return e.map(x=>[x.innerText.trim(),x.scrollWidth-x.clientWidth,x.offsetHeight])}"); assert [x[0] for x in d] == ['Zatvori', 'Pošalji', 'Štampaj / PDF'] and all(x[1] <= 0 and x[2] >= 44 for x in d), d
        # Bez odjela nema naslova: ista poruka kao za štampu
        await page.locator('.stk-posalji').click(); await page.wait_for_function("document.getElementById('stk-odjel').classList.contains('fali')")
        await page.fill('#stk-odjel', '81'); await page.fill('#stk-gj', 'GOMILA')
        # Slika mora biti isto što i pregled (snimka ekrana), u boji i bez boje; veliki prozor da pregled bude 1:1
        await page.set_viewport_size({'width': 1500, 'height': 1700}); await page.wait_for_timeout(500)
        for cb in ('false', 'true'):
            await ev(f"_stpCb({cb})"); await page.wait_for_timeout(700)
            sn = 'data:image/png;base64,' + base64.b64encode(await page.locator('#map').screenshot(animations='disabled')).decode()
            sl = await ev("async()=>{const r=await StampaSlika.napravi(2246);if(r.bez)throw Error('bez '+r.bez);return r.c.toDataURL('image/png')}")
            r = await ev(RAZLIKA, [sn, sl])
            if SNIMI:
                for n, x in (('ekran', sn), ('slika', sl)): Path(f'{SNIMI}/ss-{cb}-{n}.png').write_bytes(base64.b64decode(x.split(',')[1]))
            print(cb, [round(x, 2) for x in r]); assert r[0] < 6 and r[1] < 1.5, (cb, r)
        await page.set_viewport_size({'width': 390, 'height': 800}); await ev("_stpCb(false)"); await page.wait_for_timeout(300)
        # Kolegi: jedna KML poruka koju primalac prepoznaje kao fotografiju, unutar ograničenja
        await ev("()=>{window._PS=[];window.podaciPosalji=async(...a)=>{_PS.push(a)}}")
        await page.locator('.stk-posalji').click(); await page.wait_for_selector('.dlg-action-btn'); t = await page.locator('#dlg-sheet').inner_text(); assert 'Kolegi u aplikaciji' in t and 'Viber' in t and 'Sačuvaj sliku' in t, t
        if SNIMI: await page.wait_for_timeout(350); await page.screenshot(path=f'{SNIMI}/ss-izbor.png')
        await page.locator('.dlg-action-btn',has_text='Kolegi').click(); await page.wait_for_function("_PS.length===1", timeout=20000)
        x = await ev("async()=>{const [v,n,k,o]=_PS[0],f=_primFotoIzKml(k),i=new Image();i.src=f.slika;await i.decode();return {v,n,ok:_primJeFoto({naziv:n}),vel:new Blob([k]).size<=_PRIM_MAX_BAJTA,op:f.opis,od:f.odjel,w:Math.max(i.naturalWidth,i.naturalHeight),t:o.meta.thumb.length,p:(await StampaSlika.poslana(o.meta.ts)||'').slice(0,15),la:f.la}}")
        assert x['v'] == 'kml' and x['n'] == 'Foto karte · Odjel 81  ·  G.J. GOMILA' and x['ok'] and x['vel'] and ' '.join(x['op'].split()) == 'Karta A4, mjerilo 1:7 500' and x['od'] == '81' and x['w'] >= 2000 and x['t'] <= 6144 and x['p'] == 'data:image/jpeg' and 44 < x['la'] < 45, x
        # Poslana karta se otvara iz Poslano u punoj veličini
        await ev("()=>{const m=_PS[0][3].meta;_poslaniSnimi([]);_poslaniDodaj('kml',_PS[0][1],'Ana',m);_poslanaFotoOtvori(_poslaniUcitaj()[0].t)}"); await page.wait_for_function("document.getElementById('foto-fullscreen').style.display==='flex'&&document.getElementById('foto-fullscreen-img').naturalWidth>1000")
        assert 'Karta · Odjel 81' in await page.locator('#foto-fullscreen-meta').inner_text(); await ev("closeFotoFullscreen()")
        # Podijeli i Sačuvaj
        await ev("()=>{window._IZ=[];window._izvozFajl=async(...a)=>{_IZ.push([a[0],a[1].size,a[1].type])}}")
        await page.locator('.stk-posalji').click(); await page.locator('.dlg-action-btn',has_text='Viber').click(); await page.wait_for_function("_IZ.length===1", timeout=20000); i = await ev("_IZ[0]"); assert i[0] == 'Odjel_81_G_J_GOMILA_karta.jpg' and i[1] > 50000 and i[2] == 'image/jpeg', i
        async with page.expect_download() as dl:
            await page.locator('.stk-posalji').click(); await page.locator('.dlg-action-btn',has_text='Sačuvaj sliku').click()
        assert (await dl.value).suggested_filename == i[0]
        await ev("stampaZatvori()"); await page.wait_for_function("!_stp"); assert not err, err; await b.close()
    print('stampa-slika-718 OK')
asyncio.run(main())
