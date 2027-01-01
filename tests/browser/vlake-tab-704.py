"""Tab Vlake (v7.0.4): cijeli odjel u jednom spisku, stanje odjela, Riješiti, otvorena vlaka, više vlaka odjednom, izvoz."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
UIE = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='uie')
SNIMI = os.environ.get('SNIMI')
# T1 (danas snimljena), T1.1 krak, T2 bez lagera i slab GPS, T3 nacrtana; Emir: T4 sa lagerom i krak T1.2 na mojoj T1
SEED = """()=>{const me=sbUser.id,sad=Math.floor(Math.max(Date.now(),new Date().setHours(2,0,0,0))/1000);/* iza ponoći je „prije 10 minuta” jučer */_projekti=[{id:'P',odjel:'105',gj:'Risovac Krupa',povrsina:40,datum:'2026-10-02',korisnik_id:me,sumarija:'Krupa',clanovi:[{korisnik_id:me}]},{id:'Q',odjel:'98',gj:'Risovac Krupa',datum:'2026-10-02',korisnik_id:me,sumarija:'Krupa',clanovi:[]}];_aktivniProjektId='P';_OL.save(_OL.PROJEKTI,_projekti);
const mk=(nm,br,kr,n,x,y,g,ac,lager,strana,t)=>({id:'id-'+nm,nm,br,kr,lager,strana,projekt_id:'P',korisnik_id:me,rev:1,pts:Array.from({length:n},(_,i)=>({la:44.9+y+i*.00008,lo:16+x,al:ac?420+i*9*g/100:0,...(ac?{ac}:{}),...(t?{t:t+i}:{})}))});
_applyVlakeRows([mk('T1',1,0,62,0,0,8,5,'L1','',sad-600),mk('T1.1',1,1,24,.002,.0016,34,6,'','L',sad-90*3600),mk('T2',2,0,48,.005,0,9,17,'','',sad-90*3600),mk('T3',3,0,71,.008,.001,31,0,'L3')]);
const P=(n,x,y,g)=>Array.from({length:n},(_,i)=>({la:44.9+y+i*.00008,lo:16+x,al:420+i*9*g/100,ac:5,t:sad-90*3600+i}));
kolegeVlakeMap={'k::T4':{nm:'T4',pts:P(50,.011,0,11),ime:'Emir Kolega',projektId:'P',color:'#38bdf8',kr:0,korisnikId:'k',sbId:'k4',lager:'L2'},'k::T1.2':{nm:'T1.2',pts:P(20,-.002,.002,6),ime:'Emir Kolega',projektId:'P',color:'#38bdf8',kr:2,strana:'D',korisnikId:'k',sbId:'k12'},'k::T9':{nm:'T9',pts:P(20,.02,0,6),ime:'Emir Kolega',projektId:'Q',color:'#38bdf8',kr:0,korisnikId:'k'}};
ProjectTerrain.dataFor=id=>id==='P'?{ring:[[44.900,15.996],[44.900,16.020],[44.906,16.020],[44.906,15.996]]}:null;
switchTab('vlake');rndList()}"""


async def main():
    async with async_playwright() as p:
        for w, tema in ((360, 'dark'), (320, 'day')):
            b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'})
            ev, loc = page.evaluate, page.locator; page.set_default_timeout(4000)
            await page.set_viewport_size({'width': w, 'height': 760})
            await ev("t=>{document.documentElement.dataset.fieldTheme=t}", tema)
            if os.environ.get('SIROK', '1') != '0':
                await page.add_style_tag(content='#panel *{font-family:"DejaVu Sans",Verdana,sans-serif!important}')
            await ev(SEED); await page.wait_for_timeout(4200 if SNIMI else 600)

            async def slika(n):
                if SNIMI:
                    await page.screenshot(path=f'{SNIMI}/vt-{w}-{n}.png')
            nazivi = lambda: ev("[...document.querySelectorAll('#vl .vcard-name')].map(e=>e.textContent)")
            red = lambda nm: loc(f'#vl .vrow[data-nm="{nm}"]')

            async def stane(n):
                m = await ev("""()=>{const p=document.getElementById('panel');return {s:p.scrollWidth-p.clientWidth,lose:[...p.querySelectorAll('button,.vl-baf-sw')].filter(e=>e.offsetParent&&(e.offsetHeight<43.5||e.scrollWidth>e.clientWidth+1)).map(e=>e.className+' '+e.textContent.trim().slice(0,24))}}""")
                assert m['s'] <= 0 and not m['lose'], (w, n, m)

            # 1–5: jedan spisak cijelog odjela, kolegin krak uz moju vlaku, odjel Q ne ulazi
            assert await nazivi() == ['T1', 'T1.1', 'T1.2', 'T2', 'T3', 'T4'], await nazivi()
            assert await loc('#kolege-vl').count() == 0
            h = await loc('#vlake-proj-hdr').inner_text()
            uk = await ev("[...vlake.filter(v=>v.projektId==='P'),kolegeVlakeMap['k::T4'],kolegeVlakeMap['k::T1.2']].reduce((s,v)=>s+calcL(v.pts),0)")
            assert str(round(uk / 40)) + ' m/ha' in h and '4 vlake' in h and '2 kraka' in h and 'Danas' in h, (h, uk)
            t1 = await ev("calcL(vlake.find(v=>v.nm==='T1').pts)")
            assert abs(await ev("VlakeTab.danasM(vlake.find(v=>v.nm==='T1'))") - t1) < 1 and await ev("VlakeTab.danasM(vlake.find(v=>v.nm==='T2'))") == 0
            assert 'danas' in await red('T1').inner_text() and 'Emir' in await red('T4').inner_text() and 'lager L2' in await red('T4').inner_text()
            assert 'nacrtana' in await red('T3').inner_text() and await red('T3').locator('.vcard-stripe.nac').count() == 1 and await red('T2').locator('.nac').count() == 0
            assert (await loc('#vl .vrow').first.evaluate('e=>e.getBoundingClientRect().top')) < 262
            await page.wait_for_function("document.querySelector('#vlake-proj-hdr').textContent.includes('bez vlake')", timeout=8000)
            bez = await ev("VlakeTab.pokrivenost().bezHa")
            assert 20 < bez < 110 and await ev("[...document.querySelectorAll('#vl .vcard-nag')].every(e=>!e.hasAttribute('style'))")
            await slika('spisak'); await stane('spisak')
            # nepokriveno na karti: sloj se vidi, ne hvata dodire, gasi se dugmetom na karti
            await loc('#vlt-bez').click()
            assert await ev("_activeTab==='karta'&&!!document.querySelector('.vlt-sloj')&&getComputedStyle(document.querySelector('.vlt-sloj')).pointerEvents==='none'")
            await slika('karta'); await loc('#vlt-na-karti button').click(); assert await ev("!document.querySelector('.vlt-sloj')&&!document.getElementById('vlt-na-karti')")
            await ev("switchTab('vlake')")

            # 2: filteri staju u red bez skrolanja
            f = lambda t: loc('#vl-filteri .vlf', has_text=t)
            assert await ev("(()=>{const e=document.getElementById('vl-filteri');return e.scrollWidth<=e.clientWidth+1&&[...e.children].every(b=>b.getBoundingClientRect().right<=innerWidth)})()"), 'filteri ne staju'
            await f('Moje').click(); assert await nazivi() == ['T1', 'T1.1', 'T2', 'T3']
            await f('Riješiti').click(); assert await nazivi() == ['T2'], await nazivi()
            await f('Strme').click(); assert await nazivi() == ['T1.1'], await nazivi()   # nacrtana T3 bez preuzetih visina nema nagib
            await f('Sve').click()
            await page.get_by_role('button', name='Traži i poredaj').click(); await loc('#vl-trazi').fill('Emir'); assert set(await nazivi()) == {'T4', 'T1.2'}
            await page.get_by_role('button', name='Očisti filtere').click(); assert len(await nazivi()) == 6

            # 7–10: otvorena vlaka
            await red('T1.1').click()
            d = await loc('#vl .vrow.act').inner_text()
            assert 'Do lagera' in d and '= krak' in d and '+ T1 ' in d and 'Tačaka' not in d, d
            assert await loc('#vl .vact').all_inner_texts() == ['Nastavi', '+ Krak', 'Karta', 'Uredi', 'Lager', 'Više'], await loc('#vl .vact').all_inner_texts()
            await slika('otvorena'); await stane('otvorena')
            await loc('#vl .vact', has_text='Više').click()
            m = await loc('#dlg-actions-list').inner_text()
            for x in ('Profil terena', 'Smjer izvlačenja', 'Preimenuj', 'Premjesti', 'Pošalji kolegi', 'Obriši'):
                assert x in m, (x, m)
            await loc('#dlg-actions-list button', has_text='Obriši').click(); assert await loc('#del-modal-bg.open').count() == 1; await ev('_delCancel()')
            await red('T2').locator('.vcard-top').click()
            assert await loc('.vfali-red', has_text='Bez lagera').locator('button').inner_text() == 'Dodaj'
            # neposlana izmjena: „Čeka slanje“ sa dugmetom, i pod Riješiti
            await ev("()=>{vlake.find(v=>v.nm==='T3').sbId=null;rndList()}")
            await f('Riješiti').click(); assert await nazivi() == ['T2', 'T3']
            await ev("()=>{window._poslano=0;serverPosalji=async()=>{_poslano++;return{ok:true}}}"); await loc('#vlt-posalji').click(); assert await ev('_poslano') == 1
            await f('Sve').click()
            # kolegina vlaka: pregled i karta, bez brisanja; ne mijenja izabranu moju vlaku
            a = await ev('actI'); await red('T4').click(); assert await ev('actI') == a
            assert await loc('#vl .vrow.act').count() == 1 and 'Obriši' not in await loc('#vl .vrow.act').inner_text() and 'Karta' in await loc('#vl .vrow.act').inner_text()
            await red('T4').locator('.vcard-top').click(); assert await ev("_activeTab==='karta'") and 'Emir' in await loc('#vp-info').inner_text()
            await ev("closeVlakaPopup();switchTab('vlake')")

            # 11: više odjednom; vlaka uzima i moje krakove
            await loc('#vlt-odaberi').click(); await red('T1').click()
            assert 'Odabrane 2' in await loc('#vlt-odabir').inner_text() and await loc('#vl .vlt-ch.y').count() == 2
            await slika('odabir'); await stane('odabir')
            await red('T4').click(); assert await loc('#vlt-radnje button', has_text='Obriši').is_disabled(), 'kolegina se ne može obrisati'
            await ev("()=>{window._kml=null;podaciPosalji=async(v,n,k)=>{_kml=k;return true}}"); await loc('#vlt-radnje button', has_text='KML kolegi').click()
            k = await ev('_kml'); assert all(f'<name>{n}</name>' in k for n in ('T1', 'T1.1', 'T4')) and '<name>T2</name>' not in k
            await red('T4').click()
            # premještanje sa krakom u drugi projekat, uz slobodan broj
            await loc('#vlt-radnje button', has_text='Premjesti').click(); await loc('#dlg-actions-list button', has_text='98').click()
            await page.wait_for_function("vlake.filter(v=>v.projektId==='Q').length===2")
            assert await ev("vlake.filter(v=>v.projektId==='Q').map(v=>v.nm).sort().join()") in ('T1,T1.1',)
            await ev("()=>{aktivirajProjekt('P');switchTab('vlake');VlakeTab.odaberi(false);rndList()}"); await page.wait_for_timeout(200)
            assert await ev("vlake.filter(v=>v.projektId==='P').length") == 2
            # brisanje više vlaka traži upis broja; pogrešan broj ne briše
            await loc('#vlt-odaberi').click(); await red('T2').click(); await red('T3').click()
            await ev("()=>{window._ob=[];_sbDeleteVise=l=>l.forEach(v=>_ob.push(v.nm));_dlgPrompt=async()=>'5'}"); await loc('#vlt-radnje button', has_text='Obriši').click(); await page.wait_for_timeout(100)
            assert await ev('_ob.length') == 0
            await ev("()=>{_dlgPrompt=async()=>'2'}"); await loc('#vlt-radnje button', has_text='Obriši').click(); await page.wait_for_function('_ob.length===2')
            assert await ev("vlake.filter(v=>v.projektId==='P').length") == 0 and await ev("vlake.length") == 2

            # 12: izvoz i uvoz na jednom mjestu
            await ev(SEED); await page.wait_for_timeout(200); await loc('#vlt-izvoz').click()
            m = await loc('#dlg-actions-list').inner_text()
            for x in ('Word', 'PDF', 'Excel', 'KML', 'Štampa', 'Uvezi'):
                assert x in m, (x, m)
            await slika('izvoz')
            await ev("()=>{window._csv='';_izvFajl=(i,t,s)=>{_csv=s}}"); await loc('#dlg-actions-list button', has_text='Excel').click(); await page.wait_for_function('_csv')   # T1 i T1.1 su premještene pa ostaju u Q
            c = await ev('_csv'); assert c.startswith('\ufeffVlaka;') and c.count('\r\n') == 4 and 'Emir Kolega' in c and 'nacrtana' in c, c

            # snimanje: spisak miruje za kolege i odabir
            await ev("()=>{actI=0;recOn=true;recPaused=false;rndList()}"); assert not await loc('#vlt-odaberi').is_visible(); await ev("()=>{recOn=false;rndList()}")
            assert not err, err
            await b.close()
    print('vlake-tab-704: OK')


asyncio.run(main())
