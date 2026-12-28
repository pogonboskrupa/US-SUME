"""Učinak projektanata (v7.0.3): samo admin i vodeći, jedan vodeći po šumariji, poređenje, trend, odjeli, ko nema poslanog rada."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright

g = runpy.run_path(str(Path(__file__).parent / 'ui-editor.py'), run_name='u')
SNIMI = os.environ.get('SNIMI')
SIROK = os.environ.get('SIROK')

PODACI = r'''()=>{
_OL.save(_OL.KOLEGE,[{id:'a',ime:'Ana',prezime:'Anić',sumarija:'Bosanska Krupa',odobren:true},{id:'b',ime:'Edin',prezime:'Edić',sumarija:'Bosanska Krupa',odobren:true},
 {id:'c',ime:'Mirza',prezime:'Hodžić',sumarija:'Bosanska Krupa',odobren:true},{id:'d',ime:'Opo',prezime:'Zvan',sumarija:'Bosanska Krupa',odobren:false},
 {id:'e',ime:'Iva',prezime:'Ivić',sumarija:'Cazin',odobren:true},{id:'f',ime:'Ter',prezime:'Enac',sumarija:'ŠPD US ŠUME',odobren:true},{id:'g',ime:'Ad',prezime:'Min',sumarija:'Cazin',odobren:true,is_admin:true}]);
window._poziv=[];
const red=(x,ime,vrsta,v,odjel,s)=>({datum:_izvIso(x),ime_prezime:ime,vrsta,vrijednost:v,odjel,sumarija:s});
window._trend=true;
sb.rpc=async(n,a)=>{_poziv.push(n);if(n==='ucinak_trend'){if(!_trend)return{error:{code:'PGRST202',message:'x'}};const o=[];_izvPeriodi().forEach((p,i)=>{o.push({period:p.od,vrsta:'vlaka',ime_prezime:'Ana Anić',sumarija:'Bosanska Krupa',vrijednost:1000*(i+1)},{period:p.od,vrsta:'doznaka',ime_prezime:'Iva Ivić',sumarija:'Cazin',vrijednost:2})});return{data:o}}
 if(n!=='ucinak_projektanata')return{data:null};const d=[];
 for(let x=new Date(a.p_od+'T12:00:00');_izvIso(x)<=a.p_do;x.setDate(x.getDate()+1)){if(_izvIso(x)>_izvIso(new Date()))break;
  d.push(red(x,'Ana Anić','vlaka',900,'105','Bosanska Krupa'),red(x,'Ana Anić','doznaka',1.5,'42','Bosanska Krupa'),red(x,'Edin Edić','vlaka',400,'105','Bosanska Krupa'),red(x,'Iva Ivić','vlaka',700,'105','Cazin'));}
 return{data:d}};}'''


async def main():
    async with async_playwright() as p:
        # običan projektant i terenski profil: ni stavke u Meniju ni ekrana, ni poziva serveru
        for prof in ({'is_admin': False, 'je_vodeci': False, 'sumarija': 'Bosanska Krupa'}, {'is_admin': False, 'sumarija': 'ŠPD US ŠUME'}):
            b, page, err = await g['pokreni'](p, prof)
            await page.evaluate(PODACI)
            await page.evaluate('_primijeniUlogeUI(sbProfile);showIzvjestaji()')
            assert await page.evaluate("!document.getElementById('izv-modal').classList.contains('show')&&!_poziv.includes('ucinak_projektanata')&&document.getElementById('menu-school-report').hidden&&document.getElementById('mdrop-izvjestaji').style.display==='none'"), prof
            await b.close()

        for sirina, tema, adm in ((360, 'dark', False), (320, 'day', True)):
            b, page, err = await g['pokreni'](p, {'is_admin': adm, 'je_vodeci': not adm, 'sumarija': 'Bosanska Krupa'})
            await page.set_viewport_size({'width': sirina, 'height': 740})
            if SIROK:
                await page.add_style_tag(content='*{font-family:"DejaVu Sans"!important}')
            await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
            await page.evaluate(PODACI)

            async def provjeri(n):
                await page.wait_for_timeout(120)
                if SNIMI:
                    await page.screenshot(path=f'{SNIMI}/uc-{sirina}-{n}.png')
                m = await page.evaluate("""()=>{const e=document.getElementById('izv-body');return {sire:e.scrollWidth-e.clientWidth,traka:[...document.querySelectorAll('#izv-toolbar button')].some(x=>x.offsetParent&&x.getBoundingClientRect().right>document.getElementById('izv-box').getBoundingClientRect().right-8),sece:[...e.querySelectorAll('button,.izv-kpi')].filter(x=>x.offsetParent&&!x.classList.contains('izv-st')&&x.scrollWidth>x.clientWidth+1).map(x=>x.textContent.slice(0,30))}}""")
                assert m['sire'] <= 0 and not m['traka'] and not m['sece'], (sirina, n, m)

            await page.evaluate("_izvMode='sedmica';_izvAnchor=new Date(2026,9,14);showIzvjestaji()")
            await page.wait_for_selector('.izv-trend')
            await provjeri('pregled')
            t = await page.inner_text('#izv-body')
            assert 'Iva' not in t and ('Cazin' in t) == adm, 'vodeći vidi samo svoju šumariju'
            # 900 + 400 (+700 Cazin) m × 7 dana; ista brojka sedmicu prije pa nema postotka
            assert ('14,00 km' if adm else '9,10 km') in t and 'sedmica prije' in t and '▲' not in t, t[:400]
            await page.locator('.izv-trend.vl .izv-st').nth(4).click()
            await page.wait_for_function("_izvIso(_izvAnchor)<'2026-10-12'&&_izvTrend")
            assert await page.evaluate("_izvRangeOf(_izvMode,_izvAnchor).od") == '2026-10-05'

            await page.click('#izv-tab-ljudi'); await provjeri('ljudi')
            bez = await page.locator('.izv-bez li').all_inner_texts()
            assert any('Mirza' in x for x in bez) and not any(k in ' '.join(bez) for k in ('Opo', 'Ter', 'Ad Min', 'Ana')), bez
            await page.click('#izv-tab-odjeli'); await provjeri('odjeli')
            red = await page.locator('.izv-red').all_inner_texts()
            assert len(red) == (3 if adm else 2) and 'Odjel 105' in red[0] and 'Ana Anić, Edin Edić' in red[0] and '9,10 km' in red[0], red
            await page.click('#izv-tab-dani'); await provjeri('dani')
            assert await page.locator('.izv-dan').count() == 7

            # tekuća sedmica: poređenje samo do istog dana prošle sedmice
            r = await page.evaluate("""()=>{_izvAnchor=new Date(2026,9,14);const mk=(d,v)=>({datum:d,ime_prezime:'Ana Anić',vrsta:'vlaka',vrijednost:v,odjel:'1',sumarija:'Bosanska Krupa'});const s=_izvPrije;_izvPrije=[mk('2026-10-05',100),mk('2026-10-07',10),mk('2026-10-08',5000)];
              const o=[_izvPrijeIsto('2026-10-14'),_izvPrijeIsto('2026-11-20')].map(x=>[x.vl,x.naziv]);_izvPrije=s;return o}""")
            assert r == [[110, 'do istog dana prošle sedmice'], [5110, 'sedmica prije']], r

            # PDF: po odjelu i bez poslanog rada
            await page.evaluate('_izvExport()')
            d = await page.evaluate("document.querySelector('.rep-papir').shadowRoot.textContent")
            assert 'Po odjelu' in d and 'Bez poslanog rada' in d and ('Po šumariji' in d) == adm, d[-600:]
            await page.click('[aria-label="Zatvori izvještaj"]'); await page.wait_for_selector('#rep-ov', state='detached')
            # bez migracije: nema trenda, ostalo radi
            await page.evaluate("_trend=false;_izvTabSet('pregled');_izvIdi('2026-09-14')"); await page.wait_for_function("_izvPrije&&_poziv.at(-1)==='ucinak_trend'")
            assert await page.locator('.izv-trend').count() == 0 and await page.locator('.izv-graf').count() == 2
            await page.evaluate('closeIzvjestaji()')

            if adm:
                # jedan vodeći po šumariji: zamjena traži potvrdu, stari se skida
                r = await page.evaluate("""async()=>{const pz=[];let pit='';sb.rpc=async(n,a)=>{pz.push([n,a.p_user_id,a.p_vodeci]);return{data:[]}};adminLoadUsers=()=>{};
                  _adminUsers=[{id:'a',ime:'Ana',prezime:'Anić',sumarija:'Bosanska Krupa',je_vodeci:true,odobren:true},{id:'b',ime:'Edin',prezime:'Edić',sumarija:'Bosanska Krupa',odobren:true},{id:'e',ime:'Iva',prezime:'Ivić',sumarija:'Cazin',je_vodeci:true,odobren:true}];
                  _dlgConfirm=async t=>{pit=t;return false};await adminSetVodeci('b',true,'Edin Edić');const odb=pz.length;_dlgConfirm=async t=>{pit=t;return true};await adminSetVodeci('b',true,'Edin Edić');
                  return {pit,odb,pz,dva:_admVodeciPaznja([..._adminUsers,{id:'x',ime:'D',prezime:'V',sumarija:'Cazin',je_vodeci:true}]),nema:_admVodeciPaznja(_adminUsers)}}""")
                assert 'Ana Anić' in r['pit'] and r['odb'] == 0 and r['pz'] == [['admin_set_vodeci', 'b', True], ['admin_set_vodeci', 'a', False]], r
                assert 'Cazin' in r['dva'] and 'Krupa' not in r['dva'] and r['nema'] == '', r
            assert not err, err
            await b.close()
    print('ucinak-703: OK')


asyncio.run(main())
