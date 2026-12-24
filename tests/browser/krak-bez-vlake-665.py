"""v6.6.5: krak vlake koju je radio neko van aplikacije (3.6 bez T3) i spajanje kad stigne njegov KML."""
import asyncio, os
from pathlib import Path
from playwright.async_api import async_playwright
g = {'__file__': str(Path(__file__).with_name('miruje-nastavi-649.py')), '__name__': 'x'}
exec(Path(g['__file__']).read_text(encoding='utf8').split('\nasync def main')[0], g)
U = g['U']; SNIMI = os.environ.get('SNIMI')
def lin(nm, la, lo, n, dla, dlo):
    return f"<Placemark><name>{nm}</name><LineString><coordinates>{' '.join(f'{lo + dlo * i:.6f},{la + dla * i:.6f},0' for i in range(n))}</coordinates></LineString></Placemark>"
# T3 ide na jug kroz 16.20005 (≈ 4 m istočno od početka 3.6)
T3 = lin('3', 44.952, 16.20005, 5, -.001, 0) + lin('3.1', 44.951, 16.20005, 3, 0, .0005)
KML = lambda x: {'name': 'vlaka3.kml', 'mimeType': 'text/xml', 'buffer': f'<kml>{x}</kml>'.encode()}
UPISI = "async n=>{_openVlakaPicker('rec');document.getElementById('vpick-input').value=n;_vpickFilter();_vpickGo();await new Promise(r=>setTimeout(r,700))}"
SNIMAJ = """async()=>{await new Promise(r=>setTimeout(r,700));_gpsStabPending=false;let t=Date.now()-600e3;for(let k=0;k<80;k++){t+=1000;__senzor(true);
 lastP={la:44.95-k*.3/111320,lo:16.2-k*.95/78850,ac:6};_lastGpsFixTime=Date.now();_vlakaProcessGpsPoint(lastP.la,lastP.lo,6,200,1,t)}
 const r=[recOn,vlake[actI]?.nm];stopRec();await new Promise(x=>setTimeout(x,300));if(typeof _stodaljClose==='function')_stodaljClose();return r}"""

async def main():
    async with async_playwright() as p:
        for w, tema in ((320, 'night'), (360, 'day')):
            b, page, err = await U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, g['g']['LS'])
            await page.set_viewport_size({'width': w, 'height': 740})
            await page.evaluate(g['g']['PRIPREMA']); await page.evaluate(g['JS'])
            await page.evaluate(f"()=>{{document.documentElement.dataset.fieldTheme='{tema}';__nova();if(recOn)stopRec();vlake.length=0;actI=null;kolegeVlakeMap={{}};const q=_projekti.find(x=>x.id===_aktivniProjektId);q.korisnik_id=sbUser.id;_dlgPrompt=async()=>null;}}")
            slika = lambda n: page.screenshot(path=f'{SNIMI}/bez-{w}-{n}.png') if SNIMI else asyncio.sleep(0)
            nm = lambda: page.evaluate("vlake.map(v=>v.nm)")
            # kucanje: „3." nije greška, 3.6.2 nije 3.6
            assert await page.evaluate("['3.','3.6.2','14.0'].map(x=>_parseVNum(x).nm)") == ['T3', 'T3.6.2', 'T14']
            # zatvaranje ne pravi ništa
            await page.evaluate(UPISI, '3.6'); await slika('pitanje')
            t = await page.locator('#dlg-sheet').inner_text()
            assert 'Vlaka T3 nije u projektu' in t and 'Snimi krak T3.6' in t and 'uvezi T3' in t, t
            m = await page.evaluate("()=>{const r=e=>e.getBoundingClientRect(),x=r(document.querySelector('.dlg-x')),b=[...document.querySelectorAll('.dlg-action-btn')].map(r);return [x.width,x.right<=innerWidth,b.every(q=>q.height>=44&&q.right<=innerWidth)]}")
            assert m == [40, True, True], m
            await page.click('.dlg-x'); await page.wait_for_timeout(450); assert await nm() == [] and not await page.evaluate('recOn')
            # prazna T3 iz starije verzije nestaje, krak se snima i vidi se u tabu Vlake
            await page.evaluate("_doCreateVlaka(3,0)"); await page.evaluate(UPISI, '3.6'); await page.click('.dlg-action-btn.glavno')
            assert await page.evaluate(SNIMAJ) == [True, 'T3.6'] and await nm() == ['T3.6']
            k = await page.evaluate("[vlake[0].strana,vlake[0].br,vlake[0].kr,Math.round(calcL(vlake[0].pts)),vlake[0].junctionOnParent??null]")
            assert k[:3] == ['D', 3, 6] and 65 < k[3] < 90 and k[4] is None, k
            prije = await page.evaluate("JSON.stringify(vlake[0].pts)")
            await page.evaluate("switchTab('vlake')"); await page.wait_for_timeout(300); await slika('lista')
            assert 'T3.6' in await page.locator('#vl').inner_text() and await page.locator('#nv').is_hidden()
            # uvoz fajla: ko je radio, šta se spaja, zauzet broj
            await page.evaluate("()=>{impVlakaOpen();_impKorak('kml')}"); assert await page.locator('#imv-ko-red').is_hidden()
            await page.set_input_files('#imv-file', KML(T3 + lin('3.6', 44.949, 16.20005, 3, 0, .0005))); await page.wait_for_selector('.imv-zauz')
            assert 'T3.6 već postoji (ti)' in await page.locator('.imv-zauz').inner_text() and await page.input_value('#imv-nm-2') == 'T3.6'
            await page.evaluate('impVlakaConfirm()'); assert await nm() == ['T3.6']
            await page.fill('#imv-nm-2', '3.8'); assert await page.locator('.imv-zauz').count() == 0
            v = await page.locator('.imv-veze').inner_text(); assert 'T3.6 · ti · počinje 4 m od T3' in v, v
            assert 'Uvezi i spoji' in await page.locator('#imv-ok').inner_text()
            await page.fill('#imv-ko', 'Marko <M>'); await slika('uvoz')
            m = await page.evaluate("()=>{const M=document.getElementById('imv-modal'),B=M.querySelector('.imv-body');return [M.getBoundingClientRect().right<=innerWidth,B.scrollWidth<=B.clientWidth]}")
            assert m == [True, True], m
            await page.click('#imv-ok'); await page.wait_for_function('vlake.length===4')
            r = await page.evaluate("vlake.map(v=>[v.nm,v.projektantIme])")
            assert r[0][1] != 'Marko <M>' and r[1:] == [[x, 'Marko <M>'] for x in ('T3', 'T3.1', 'T3.8')], r
            assert prije == await page.evaluate("JSON.stringify(vlake[0].pts)"), 'snimljeni krak promijenjen'
            assert isinstance(await page.evaluate("vlake[0].junctionOnParent"), int)
            assert await page.evaluate("_OL.loadQueue().filter(o=>o.payload?.nm==='T3').map(o=>o.payload.projektant_ime)") == ['Marko <M>']
            assert await page.evaluate("_vlakeStablo(_projektVlakeRows()).map(o=>o.r.nm)") == ['T3', 'T3.1', 'T3.6', 'T3.8']
            await slika('karta')
            # moj telefon: 3.6 je od kolegice, fajl uvozim ja; njen broj se ne može uzeti
            await page.evaluate("()=>{const x=vlake[0];kolegeVlakeMap={'aa::T3.6':{nm:'T3.6',pts:x.pts,ime:'Sebiha',projektId:_aktivniProjektId,korisnikId:'aa',sbId:'s1',kr:6,color:'#0f766e'}};vlake.length=0;actI=null;_OL.save(_OL.VLAKE,[]);localStorage.removeItem(_OL.QUEUE);_saveLocalVlake();impVlakaOpen();_impKorak('kml')}")
            await page.set_input_files('#imv-file', KML(T3 + lin('3.6', 44.949, 16.20005, 3, 0, .0005))); await page.wait_for_selector('.imv-veze')
            assert 'T3.6 · Sebiha · počinje 4 m od T3' in await page.locator('.imv-veze').inner_text() and 'Sebiha' in await page.locator('.imv-zauz').inner_text()
            await page.evaluate('impVlakaConfirm()'); assert await nm() == []
            await page.uncheck('#imv-chk-2'); await page.click('#imv-ok'); await page.wait_for_function('vlake.length===2')
            x = await page.evaluate("_vlakeStablo(_projektVlakeRows()).map(o=>o.r.nm+':'+o.r.ime)")
            assert [q.split(':')[0] for q in x] == ['T3', 'T3.1', 'T3.6'] and x[2] == 'T3.6:Sebiha', x
            # broj koji ima kolegica se ne pravi dvaput; 3.7 ide na uvezenu T3
            await page.evaluate(UPISI, '3.6'); assert await nm() == ['T3', 'T3.1']; await page.evaluate("_closeVlakaPicker()")
            await page.evaluate(UPISI, '3.7'); assert 'T3.7' in await page.locator('#vl-mj').inner_text()
            # daleko od vlake: upozorenje, bez spoja
            d = await page.evaluate("_impVeze([{nm:'3',pts:vlake[0].pts}],[{k:'t3.9',nm:'T3.9',ime:'ti',pts:[{la:44.95,lo:16.21}]}]).spoj[0].m"); assert d > 700, d
            assert not err, err
            await b.close()
    print('OK krak bez vlake')
asyncio.run(main())
