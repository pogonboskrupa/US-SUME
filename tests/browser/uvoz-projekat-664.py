"""v6.6.4: „Uvezi vlake" prvo pita KML ili drugi projekat; iz projekta se označavaju vlake za uvoz."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
g = runpy.run_path(str(Path(__file__).parent / 'ui-editor.py'), run_name='u')
SNIMI = os.environ.get('SNIMI')
PRIPREMA = """()=>{const u=sbUser.id,tr=(y,n=4)=>Array.from({length:n},(_,i)=>({la:44.88+y*.001,lo:16.15+i*.001,al:200+i,ac:5,t:1700000000+i}));
  _projekti=[{id:'a',odjel:'100',gj:'Risovac',korisnik_id:u},{id:'b',odjel:'200',gj:'Risovac',korisnik_id:u},{id:'c',odjel:'300',gj:'Gomila',korisnik_id:u}];_aktivniProjektId='a';
  const v=(nm,kr,pid,y,x={})=>({nm,br:+nm.match(/\\d+/)[0],kr,strana:kr?'D':null,color:'#f97316',lager:'L4',pts:tr(y),poly:null,wpts:[],sbId:null,projektId:pid,projektantIme:'Test',extraLabels:[],...x});
  vlake.length=0;vlake.push(v('T1',0,'a',0),v('T1',0,'b',1),v('T1.2',1,'b',2,{naPutu:true}),v('T3',0,'b',3));
  _kvcSave('b',[{id:'k1',korisnik_id:'kolega',nm:'T4',kr:0,pts:tr(5),projektant_ime:'Haris H.'},{id:'k2',korisnik_id:'kolega',nm:'T4.1',kr:1,pts:tr(6),projektant_ime:'Haris H.'}]);}"""

async def main():
    async with async_playwright() as p:
        for w, tema in ((320, 'night'), (360, 'day'), (1366, 'night')):
            b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'})
            await page.set_viewport_size({'width': w, 'height': 740})
            await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
            await page.evaluate(PRIPREMA)
            await page.evaluate("()=>{_netKvalitet=()=>'nema'}")

            async def slika(n):
                await page.wait_for_timeout(250)
                m = await page.evaluate("""()=>{const M=document.getElementById('imv-modal'),R=M.getBoundingClientRect(),los=[];for(const e of M.querySelectorAll('button,label,input:not([type=checkbox]):not([type=hidden]):not([type=file])')){const r=e.getBoundingClientRect();if(!r.width)continue;if(r.left<R.left||r.right>R.right+.5||r.height<(e.className==='imv-x'?28:38))los.push([e.id||e.className,r.width,r.height])}return {los,skrol:M.querySelector('.imv-body').scrollWidth-M.querySelector('.imv-body').clientWidth}}""")
                if SNIMI: await page.screenshot(path=f'{SNIMI}/uvoz-{w}-{n}.png')
                assert not m['los'] and m['skrol'] <= 0, (w, n, m)
            await page.evaluate('impVlakaOpen()'); await slika('izbor')
            assert await page.locator('#imv-ok').is_hidden() and await page.locator('.imv-izb:visible').count() == 2
            await page.click('#imv-iz-kml'); await slika('kml')
            assert await page.locator('.imv-file-btn').is_visible()
            await page.click('#imv-nazad'); await page.click('#imv-iz-proj'); await slika('projekti')
            t = await page.locator('#imv-projekti').inner_text()
            assert 'Odjel 200' in t and 'vlaka i krakova: 5' in t and 'Odjel 100' not in t and t.index('200') < t.index('300'), t
            await page.click('[data-project=b]'); await page.wait_for_selector('.imv-red'); await slika('vlake')
            red = await page.evaluate("[..._impTracks.keys()].map(i=>[_impTracks[i].name,document.getElementById('imv-nm-'+i).value,document.getElementById('imv-chk-'+i).checked])")
            # T1 je u cilju zauzet: cijela porodica dobija prvi slobodan broj, ostali zadržavaju svoj
            assert red == [['T1', 'T2', False], ['T1.2', 'T2.2', False], ['T3', 'T3', False], ['T4', 'T4', False], ['T4.1', 'T4.1', False]], red
            assert await page.locator('#imv-ok').is_disabled() and 'Nema veze' in await page.locator('#imv-stanje').inner_text()
            ozn = "[..._impTracks.keys()].filter(i=>document.getElementById('imv-chk-'+i).checked)"
            await page.click('.imv-red:nth-child(2) label'); assert await page.evaluate(ozn) == [0, 1]      # krak povlači svoju vlaku
            await page.click('.imv-red:nth-child(1) label'); assert await page.evaluate(ozn) == []          # vlaka skida krak
            await page.click('#imv-sve'); assert len(await page.evaluate(ozn)) == 5
            await page.click('#imv-sve'); assert await page.evaluate(ozn) == []
            await page.click('.imv-red:nth-child(2) label'); await page.click('.imv-red:nth-child(5) label')
            await page.fill('#imv-nm-0', '9'); await page.locator('#imv-nm-0').press('Tab')
            assert await page.input_value('#imv-nm-1') == 'T9.2'
            assert (await page.locator('#imv-ok').inner_text()).strip() == 'Uvezi (4)'; await slika('oznaceno')
            prije = await page.evaluate("JSON.stringify(vlake.filter(v=>v.projektId==='b').map(v=>[v.nm,v.pts,v.lager]))")
            await page.click('#imv-ok'); await page.wait_for_function("vlake.length===8")
            r = await page.evaluate("vlake.slice(4).map(v=>[v.nm,v.projektId,v.br,v.kr,v.strana,!!v.naPutu,v.lager,v.pts.length,v.pts[0].al,v.pts[0].ac,v.pts[0].t??null,typeof v.junctionOnParent,!!v.poly])")
            assert r == [['T9', 'a', 9, 0, None, False, '', 4, 200, 5, None, 'undefined', True], ['T9.2', 'a', 9, 2, 'D', True, '', 4, 200, 5, None, 'number', True],
                         ['T4', 'a', 4, 0, None, False, '', 4, 200, 5, None, 'undefined', True], ['T4.1', 'a', 4, 1, 'L', False, '', 4, 200, 5, None, 'number', True]], r
            assert prije == await page.evaluate("JSON.stringify(vlake.filter(v=>v.projektId==='b').map(v=>[v.nm,v.pts,v.lager]))"), 'izvor promijenjen'
            assert await page.evaluate("_OL.loadQueue().filter(o=>o.type==='upsert_vlaka'&&o.payload.projekt_id==='a').length") == 4
            assert await page.locator('#imv-modal').is_hidden()
            # sa vezom: kolegine vlake idu sa servera, a odgovor za napušten projekat se odbacuje
            x = await page.evaluate("""async()=>{_netKvalitet=()=>'dobra';let pusti;
              const redovi=[{id:'n1',korisnik_id:'kolega',nm:'T7',kr:0,pts:[{la:44.8,lo:16.1},{la:44.81,lo:16.1}],projektant_ime:'Haris H.'}];
              _vlakePreuzmiStranice=()=>new Promise(r=>{pusti=()=>r(redovi)});
              impVlakaOpen();_impProjekti();const a=_impIzProjekta('b');_impNazad();pusti();await a;const odbacen=_impTracks.length;
              const c=_impIzProjekta('b');pusti();await c;const im=_impTracks.map(t=>t.name).join();
              const d=_impIzProjekta('c');_vlakePreuzmiStranice=0;pusti();await d;impVlakaClose();return [odbacen,im]}""")
            assert x == [0, 'T1,T1.2,T3,T7'], x
            assert not err, err
            await b.close()
    print('OK uvoz vlaka iz drugog projekta')
if __name__ == '__main__':
    asyncio.run(main())
