"""v6.2.7: štampa, Upravljanje projektima i učinak projektanata — pregled, filteri, izvoz, štampa izvještaja."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
g = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u')
SNIMI = os.environ.get('SNIMI')
SEED = '''()=>{const u=sbUser.id,dan=864e5,now=Date.now();window._mrezaProbaj=()=>false;window.isVodeci=()=>true;
const L_=(n,a)=>Array.from({length:n},(_,i)=>({la:44.88+a+i*2e-4,lo:16.15+a+Math.sin(i/6)*4e-4,al:300+i*2}));
kolegeMap['k1']={ime:'Ana Anić'};
const P=(id,gj,odj,ha,o)=>({id,gj,odjel:odj,datum:'2026-12-10',povrsina:ha,korisnik_id:o||u,sumarija:'Bosanska Krupa',clanovi:[]});
_projekti.push(P('P1','GRMEČ JASENICA','105',42.5),P('P2','GRMEČ JASENICA','98',31.2,'k1'),P('P3','BAŠTRA ĆORKOVAČA','42',57.8));_aktivniProjektId='P1';
const nm=['T10','T2','T2.1','T1','T1.2','T1.1','T3'];
const rows=nm.map((n,i)=>({id:'v'+i,projekt_id:'P1',korisnik_id:u,projektant_ime:'Test Editor',nm:n,br:parseInt(n.slice(1)),kr:n.includes('.')?1:0,lager:i%2?'L'+(12-i):'',pts:L_(20+i*7,i*.001),updated_at:new Date(now-i*dan).toISOString()}));
window._pmProjectRows=p=>rows.filter(r=>r.projekt_id===p.id);
rows.forEach(r=>vlake.push({nm:r.nm,br:r.br,kr:r.kr,projektId:'P1',sbId:r.id,pts:r.pts,lager:r.lager,color:'#f97316',poly:L.polyline(r.pts.map(q=>[q.la,q.lo]),{color:'#f97316'}).addTo(map)}));
dnevniLog=[0,1,2,3,4,5,6].map(d=>({date:_izvIso(new Date(now-d*dan)),entries:[{projektant:'Ana Anić',meters:900,activeMin:200,odjel:'105',gj:'GRMEČ JASENICA',projekt_id:'P1',sumarija:'Bosanska Krupa'}]}));
window._rpc=[];sb.rpc=async(n,a)=>{if(n!=='izvjestaj_aktivnost')return{error:{code:'PGRST202',message:'x'}};_rpc.push(a);const d=[];
 for(let x=new Date(a.p_od+'T12:00:00');_izvIso(x)<=a.p_do;x.setDate(x.getDate()+1)){if(x.getDay()%6===0)continue;['Ana Anić','Edin Edić','Mirza Hodžić'].forEach((ime,i)=>{d.push({datum:_izvIso(x),ime_prezime:ime,vrsta:'vlaka',vrijednost:900-i*200,odjel:'105',sumarija:'Bosanska Krupa'});if(i<2)d.push({datum:_izvIso(x),ime_prezime:ime,vrsta:'doznaka',vrijednost:1.5+i,odjel:'42',sumarija:'Bosanska Krupa'});});}
 return{data:d};};
map.setView([44.9,16.2],15);}'''
MJERE = '''(k)=>{const e=document.querySelector(k),r=e.getBoundingClientRect(),lose=[];
 e.querySelectorAll('button,select,summary').forEach(b=>{const q=b.getBoundingClientRect();if(!q.width||b.classList.contains('izv-st'))return;if(q.left<r.left-1||q.right>r.right+1)lose.push('van: '+b.textContent.trim().slice(0,30));if(q.height<(innerWidth<900?35.5:29))lose.push('nisko '+q.height+': '+b.textContent.trim().slice(0,30))});
 return {sw:e.scrollWidth,cw:e.clientWidth,lose}}'''

async def main():
    async with async_playwright() as p:
        for w, h, tema in ((360, 760, 'dark'), (390, 800, 'day'), (320, 600, 'dark'), (1366, 820, 'day')):
            b, page, err = await g['pokreni'](p, {'is_admin': False, 'je_vodeci': True, 'sumarija': 'Bosanska Krupa'})
            await page.set_viewport_size({'width': w, 'height': h})
            await page.evaluate(SEED)
            await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
            async def slika(n):
                await page.wait_for_timeout(250)
                if SNIMI: await page.screenshot(path=f'{SNIMI}/v627-{n}-{tema}-{w}.png')
            async def raspored(k):
                m = await page.evaluate(MJERE, k)
                assert m['sw'] <= m['cw'] + 1 and not m['lose'], (w, tema, k, m)

            # Upravljanje projektima
            await page.evaluate('showProjectManagement()')
            await page.wait_for_selector('.pm-card'); await slika('pm'); await raspored('#pm-box')
            if h >= 740:
                y = await page.locator('.pm-card').first.bounding_box()
                assert y['y'] < 520, ('prvi projekat mora biti na prvom ekranu', y)
            await page.evaluate("_pmOpenDetail('P1')"); await page.wait_for_selector('.pm-detail-hero')
            red = await page.evaluate("[...document.querySelectorAll('.pm-tbl')][0].innerText.match(/T[\\d.]+/g)")
            assert red == ['T1', 'T1.1', 'T1.2', 'T2', 'T2.1', 'T3', 'T10'], red
            await raspored('#pm-box'); await slika('pmd')
            assert await page.evaluate("[...document.querySelectorAll('.pm-table-scroll')].every(e=>e.scrollWidth<=e.clientWidth+1)"), 'tabela odsječena'
            assert await page.locator('.pm-stariji .pm-day').count() == 7   # svi zapisi iz dnevnika, sklopljeni

            # Izvještaj se otvara u aplikaciji i štampa bez ostatka ekrana
            await page.evaluate("window._pr=[];window.AndroidPrint={print:(i,f)=>_pr.push([i,f])};_pmExportReport()")
            await page.wait_for_selector('#rep-ov'); await slika('rep')
            t = await page.evaluate("document.querySelector('.rep-papir').shadowRoot.querySelector('.rep-tijelo').innerText")
            assert t.index('T1.1') < t.index('T1.2') < t.index('T2') < t.index('T10') and '└' in t, t[:600]
            await page.click('#rep-ov .g')
            assert await page.evaluate("_pr.length===1&&_pr[0][1]==='A4P'")
            await page.emulate_media(media='print')
            assert await page.evaluate("[...document.body.children].filter(e=>e.offsetHeight&&e.id!=='rep-ov').map(e=>e.id||e.className||e.tagName).join()") == '', await page.evaluate("[...document.body.children].filter(e=>e.offsetHeight).map(e=>e.id||e.className||e.tagName).join()")
            pdf = await page.pdf(prefer_css_page_size=True)
            assert pdf.count(b'/Type /Page\n') + pdf.count(b'/Type /Page ') in (1, 2, 3), 'broj stranica'
            await page.emulate_media(media='screen')
            await page.click('[aria-label="Zatvori izvještaj"]'); await page.wait_for_selector('#rep-ov', state='detached')
            assert await page.evaluate("document.getElementById('pm-modal').classList.contains('show')&&!document.body.classList.contains('rep-on')")
            await page.evaluate('closeProjectManagement()')

            # Učinak projektanata
            await page.evaluate("_izvMode='mjesec';_izvAnchor=new Date(2026,2,31);showIzvjestaji()")
            await page.wait_for_function("document.querySelector('#izv-body').innerText.includes('mjesec prije')")
            await slika('izv'); await raspored('#izv-box')
            assert await page.evaluate("_rpc.map(a=>a.p_od).join()") == '2026-03-01,2026-02-01', '31.03. − 1 mjesec mora biti februar'
            assert await page.locator('.izv-graf').count() == 2 and await page.locator('.izv-graf.vl .izv-st').count() == 31
            await page.click('#izv-tab-ljudi')
            assert await page.locator('.izv-osoba').count() == 3
            await page.locator('.izv-osoba').nth(1).click()
            assert await page.evaluate("_izvFiltrirano().every(r=>r.ime_prezime==='Edin Edić')")
            assert await page.locator('.izv-osoba').count() == 3 and 'Edin' in await page.locator('.izv-filter').inner_text()
            await page.click('#izv-tab-pregled'); await page.locator('.izv-graf.vl .izv-st:not([disabled])').first.click()
            assert await page.locator('.izv-dan').count() == 1
            await page.locator('.izv-filter').click()
            x = await page.evaluate("[_izvTekst(),_izvCsvTekst(_izvFiltrirano())]")
            assert '1. Ana Anić' in x[0] and x[1].startswith('\ufeffDatum;') and ';1,5' in x[1], x[1][:200]
            # stariji odgovor ne smije pregaziti noviji
            await page.evaluate("""async()=>{const o=sb.rpc;let n=0;sb.rpc=async(a,b)=>{const k=n++;await new Promise(r=>setTimeout(r,k===0?250:10));return o(a,b)};_izvNav(-1);_izvNav(-1);await new Promise(r=>setTimeout(r,500));sb.rpc=o;}""")
            assert await page.evaluate("_izvRows[0].datum.slice(0,7)") == '2026-01'
            await page.evaluate("sb.rpc=async()=>({error:{message:'TypeError: Failed to fetch'}});_izvDanas()")
            await page.wait_for_function("document.querySelector('#izv-body').innerText.includes('Pokušaj ponovo')")
            await page.evaluate('closeIzvjestaji()')

            # Štampa
            await page.evaluate("switchTab('karta');showPrintModal()"); await slika('st')
            await raspored('#stampa-kontrole')
            assert await page.evaluate("_stp.okvirVlake&&map.getBounds().contains(_stpVlakeBounds())"), 'bez granice odjela list se uokviri na vlake'
            assert await page.evaluate("[_stpMjeriloKorak(10000,-1),_stpMjeriloKorak(10000,1),_stpMjeriloKorak(500,-1),_stpMjeriloKorak(11000,1)].join()") == '7500,12500,500,12500'
            assert await page.evaluate("(()=>{const n=document.getElementById('print-naslov').getBoundingClientRect(),m=document.getElementById('map').getBoundingClientRect(),k=m.height/map.getSize().y;return m.top+map.latLngToContainerPoint(_stpVlakeBounds().getNorthWest()).y*k>=n.bottom-1})()"), 'naslov prekriva vlake'
            assert await page.evaluate("(()=>{const s=document.querySelector('.stk-korak select');return s.clientWidth})()") >= 58
            if w < 900:
                assert await page.evaluate("document.getElementById('stampa-kontrole').offsetHeight") < 310
            # v6.6.1: odjel se upisuje rukom i obavezan je za naslov; dva prsta mijenjaju mjerilo u koracima 2 500
            assert await page.evaluate("[_stp.odjel,_stp.gj].join('')") == '' and await page.input_value('#stk-odjel') == ''
            await page.evaluate("()=>{window.__pr=0;AndroidPrint.print=()=>__pr++}"); await page.locator('.stk-stampaj').click()
            assert await page.evaluate("__pr===0&&document.activeElement.id==='stk-odjel'&&document.activeElement.classList.contains('fali')")
            await page.fill('#stk-odjel', '14a'); assert 'Odjel 14a' in await page.locator('#print-naslov').inner_text()
            cdp = await page.context.new_cdp_session(page); await page.evaluate("_stpMjerilo(10000)"); mj = []
            k = await page.evaluate("(()=>{const r=document.getElementById('map').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
            for d0, d1 in ((30, 60), (60, 30)):
                T = lambda d: [{'x': k[0] - d, 'y': k[1], 'id': 1}, {'x': k[0] + d, 'y': k[1], 'id': 2}]
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': T(d0)})
                for q in range(1, 9):
                    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': T(d0 + (d1 - d0) * q / 8)}); mj.append(await page.evaluate('_stp.mjerilo'))
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); mj.append(await page.evaluate('_stp.mjerilo'))
            assert mj[8] == 5000 and mj[-1] == 10000 and all(m % 2500 == 0 for m in mj), mj
            assert await page.evaluate("Math.abs(_stpMjeriloZaZoom(map.getZoom(),map.getCenter().lat)-_stp.mjerilo)<5"), 'karta prati mjerilo'
            await page.locator('.stk-stampaj').click(); await page.wait_for_function('__pr===1', timeout=15000)
            for _ in range(5): await page.click('[aria-label="Krupnije mjerilo"]')
            assert 'van lista' in await page.locator('#stk-stanje').inner_text()
            await page.locator('#stampa-kontrole button', has_text='Uspravno').click()
            assert await page.evaluate("_stp.fmt") == 'A4P'
            await page.locator('#stampa-kontrole button', has_text='Sve vlake').click()
            assert 'pokriva' in await page.locator('#stk-stanje').inner_text()
            await page.locator('#stampa-kontrole button', has_text='Uredi').click(); await slika('st2'); await raspored('#stampa-kontrole')
            await page.evaluate('stampaZatvori()'); await page.wait_for_timeout(200)
            assert await page.evaluate('_stp===null')
            assert not err, err
            await b.close()
    print('OK štampa, upravljanje projektima i učinak projektanata')
if __name__ == '__main__': asyncio.run(main())
