"""Vodi me, Slike sa terena, Mjerenja i Uslikaj (v6.2.6), stvarni index.html, 360 px, noć i dan.

Čuva: odjel se nalazi po broju bez interneta i navigacija ide na mjesto UNUTAR odjela; „Putem“ pravi
imenovanu rutu; bez GPS-a „Uslikaj“ nudi izbor umjesto da stane; slike imaju svoj spisak.
"""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright

g = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u')
SNIMI = os.environ.get('SNIMI')
SEED='''()=>{const u=sbUser.id,now=Date.now(),h=36e5;lastP={la:44.88,lo:16.15,al:200,ac:6};
const put=(n,la,lo,s,t0)=>Array.from({length:n},(_,i)=>[la+i*4e-5*Math.cos(s),lo+i*6e-5+Math.sin(i/(8+s*3))*5e-4,200+i,t0+i*4000,5]);
const kv=(la,lo,d)=>[[la,lo],[la+d,lo+d*.3],[la+d*.9,lo+d*1.6],[la-d*.1,lo+d*1.4]];
_projekti.push({id:'P1',gj:'GRMEČ JASENICA',odjel:'105',korisnik_id:u,clanovi:[]},{id:'P2',gj:'BAŠTRA ĆORKOVAČA',odjel:'42',korisnik_id:u,clanovi:[]});_aktivniProjektId='P1';
window._pg=_projGranica;_projGranica=p=>p.id==='P1'?kv(44.90,16.18,.006):kv(44.95,16.10,.007);
_createTacka(44.8812,16.1492,'Vozilo');_createTacka(44.885,16.16,'Izvor kod rampe');_createTacka(44.87,16.13,'');
[['Obilazak granice odjela',0,1,'#f97316',3],['Vlaka gornja strana',26,0,'#22c55e',0],['',50,2,'#38bdf8',1],['Put do lagera',300,1,'#e879f9',0]].forEach((r,i)=>{_tragRegistry.push({id:'t'+i,name:r[0],color:r[3],date:new Date(now-r[1]*h).toISOString(),pts:put(400+i*150,44.88+i*.01,16.1,r[2],now-r[1]*h-2e6),visible:true,odjel:i<2?'105':'',gj:'',fotos:Array(r[4]).fill({})});});
[['Sječina jug','area',[[44.9,16.1],[44.903,16.101],[44.9035,16.105],[44.901,16.106]]],['Do puta','dist',[[44.9,16.1],[44.902,16.103]]],['Zona B','area',[[44.9,16.1],[44.901,16.1],[44.9012,16.103]]],['Uspon kraka','nagib',[[44.9,16.1],[44.9015,16.1]]]].forEach((r,i)=>_msrRegistry.push({id:'m'+i,name:r[0],mode:r[1],date:new Date(now-i*30*h).toISOString(),color:'#5eead4',pts:r[2].map((p,k)=>({lat:p[0],lng:p[1],elev:300+k*28})),odjel:i?'':'105'}));
const c=document.createElement('canvas');c.width=c.height=60;const x=c.getContext('2d');const th=k=>{x.fillStyle=k;x.fillRect(0,0,60,60);x.fillStyle='#14532d';for(let i=0;i<8;i++)x.fillRect(i*8,20+i%3*7,4,40);return c.toDataURL('image/jpeg',.7)};
[['#7dd3fc','Visok panj, Loš šumski red',1],['#fcd34d','',4],['#d9f99d','Bespravna sječa, bukva 60 cm uz donji put prema potoku',28]].forEach((r,i)=>{const t=now-r[2]*h,b=th(r[0]);_locFotos.push({la:44.88+i*.001,lo:16.15,ts:t,thumb:b,full:b,marker:_buildFotoMarker(44.88+i*.001,16.15,b,b,i,t,true),shared:false,odjel:i?'':'105',gj:i?'':'GRMEČ JASENICA',opis:r[1],ac:6});});
localStorage.setItem(_GUIDE_ROUTES_KEY,JSON.stringify([{id:'r1',name:'Odjel 98 · GRMEČ',ts:now,pts:[{la:44.88,lo:16.15},{la:44.9,lo:16.2}],distM:12400,durS:1500,osrm:true},{id:'r2',name:'Ruta 14.12. 08:10',ts:now,pts:[{la:44.88,lo:16.15},{la:44.9,lo:16.2}],distM:3100,osrm:false}]));}'''

MJERE = """sel=>{const e=document.querySelector(sel);return {over:document.documentElement.scrollWidth-innerWidth,pan:e.scrollWidth-e.clientWidth,
 male:[...e.querySelectorAll('button,summary')].filter(x=>x.offsetParent&&x.getBoundingClientRect().height>0&&x.getBoundingClientRect().height<30).map(x=>x.textContent.trim())}}"""


async def main():
    async with async_playwright() as p:
        b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'})
        await page.set_viewport_size({'width': 360, 'height': 760})
        await page.evaluate(SEED)
        await page.evaluate("()=>{window._klik=0;document.getElementById('loc-photo-cam').click=()=>{window._klik++}}")
        for tema in ('night', 'day'):
            await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")

            async def mjeri(sel, n):
                m = await page.evaluate(MJERE, sel)
                assert m['over'] <= 0 and m['pan'] <= 1 and not m['male'], (tema, n, m)
                if SNIMI:
                    await page.screenshot(path=f'{SNIMI}/teren-{tema}-{n}.png')
            # Spisak tragova, mjerenja i slika
            await page.evaluate("()=>{switchTab('tragovi');_tragoviSetTab('trg');_tvOtvoren='t0';_tragoviRender()}")
            assert await page.locator('#tragovi-list .tv-card').count() == 4
            assert await page.locator('#tragovi-list .tv-sk path').count() == 4, 'obris traga'
            assert [x.strip() for x in await page.locator('#tragovi-list .tv-card-btns button').all_inner_texts()] == ['Karta', 'Pošalji', 'Vodi me', 'Uredi', 'Ugladi', 'Obriši']
            await mjeri('#tragovi-panel', 'tragovi')
            await page.evaluate("()=>{_tragoviSetTab('msr')}")
            assert await page.locator('#tragovi-msr-list .tv-card').count() == 4
            await page.locator('.tv-filt button', has_text='Površine').click()
            assert await page.locator('#tragovi-msr-list .tv-card').count() == 2
            await mjeri('#tragovi-panel', 'mjerenja')
            await page.locator('.tv-filt button', has_text='Sve').click()
            await page.evaluate("()=>{_tragoviSetTab('foto')}")
            assert await page.locator('#tragovi-foto-list .tv-foto').count() == 3
            assert 'Visok panj' in await page.locator('#tragovi-foto-list .tv-foto').first.inner_text()
            await mjeri('#tragovi-panel', 'slike')
            await page.locator('#tragovi-foto-list .tv-foto .tv-oko').first.click()
            await page.wait_for_function("document.getElementById('dlg-sheet').classList.contains('show')")
            await page.locator('#dlg-actions-list button', has_text='Opis i odjel').click()
            await page.wait_for_selector('#fop-bg .fop-sh')
            assert await page.locator('#fop-bg .fop-jos').count() == 0, 'uređivanje ne nudi novu sliku'
            await page.click('#fop-bg .fop-x')
            await page.locator('#tragovi-foto-list .tv-card-top').first.click()
            assert await page.locator('#foto-fullscreen').is_visible()
            await page.evaluate("()=>{closeFotoFullscreen()}")
            # Vodi me: odjel po broju
            await page.evaluate("()=>{switchTab('karta');showGuideChoice()}")
            t = await page.locator('#vm-ciljevi').inner_text()
            assert t.index('Odjel 105') < t.index('Vozilo') < t.index('Izvor kod rampe'), t
            await mjeri('.guide-sheet', 'vodi')
            await page.fill('#guide-routes-search', 'rampe')
            assert await page.locator('.vm-cilj').count() == 1
            await page.fill('#guide-routes-search', '42')
            assert await page.locator('.vm-cilj b').all_inner_texts() == ['Odjel 42']
            await page.click('.vm-idi')
            c = await page.evaluate("({d:Explorer.destination,u:turf.booleanPointInPolygon([Explorer.destination.lo,Explorer.destination.la],turf.polygon([(r=>[...r,r[0]])(_projGranica({id:'P2'}).map(p=>[p[1],p[0]]))]))})")
            assert c['u'] and 'Odjel 42' in c['d']['name'], c
            await page.evaluate("()=>{stopTackaNav();showGuideChoice()}")
            await page.fill('#guide-routes-search', '105')
            await page.click('.vm-cilj .vm-put')
            await page.wait_for_function("_guideRoutesLoad()[0].name.startsWith('Odjel 105')", timeout=30000)
            assert await page.evaluate("!_guideOn && !!_guideResultLayer")
            await page.evaluate("()=>{closeProfilModal();_guideHideResult();showGuideChoice()}")
            await page.fill('#guide-routes-search', 'Odjel 105')
            assert await page.locator('.guide-route').count() >= 1, 'ista pretraga nalazi i sačuvane rute'
            await page.evaluate("()=>{closeGuideChoice()}")
            # Uslikaj: sa GPS-om odmah kamera; bez njega izbor
            await page.evaluate("()=>{window._klik=0;startLocPhoto()}")
            assert await page.evaluate("_klik===1&&_fotoSnapPos.ac===6")
            await page.evaluate("()=>{window._lp=lastP;lastP=null;startLocPhoto()}")
            await page.wait_for_function("document.getElementById('dlg-sheet').classList.contains('show')")
            await page.locator('#dlg-actions-list button', has_text='sredina karte').click()
            await page.wait_for_function('_klik===2')
            assert await page.evaluate("_fotoSnapPos.rucno&&Math.abs(_fotoSnapPos.la-map.getCenter().lat)<1e-9")
            await page.evaluate("()=>{lastP=window._lp;_fotoOpisPitaj(_locFotos[1].ts,'')}")
            await page.wait_for_selector('#fop-bg .fop-sh')
            r = await page.evaluate("(()=>{const s=document.querySelector('#fop-bg .fop-sac').getBoundingClientRect();return s.top>0&&s.bottom<=innerHeight})()")
            assert r, 'Sačuvaj mora biti vidljiv bez skrolanja'
            await mjeri('#fop-bg .fop-sh', 'opis')
            await page.click('#fop-bg .fop-jos')
            await page.wait_for_function('_klik===3')
            assert await page.locator('#fop-bg').count() == 0
        assert not err, err
        await b.close()
    print('OK Vodi me, Slike, Mjerenja, Uslikaj (noć/dan, 360 px)')


if __name__ == '__main__':
    asyncio.run(main())
