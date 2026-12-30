"""Pošalji na server i Pošta (v6.2.5), stvarni index.html, 360 px, noć i dan.

Čuva razlog redizajna: bez signala i sa odbijenom stavkom prvi projekat za slanje mora biti
vidljiv bez skrolanja, a u Pošti prvi fajl odmah ispod pretrage. Uz to: dijagnostika veze je
sklopljena, "Vidi zašto" vodi na odbijeni projekat, rjeđe radnje fajla su u ⋯.
"""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright

g = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u')
SNIMI = os.environ.get('SNIMI')
SEED='''()=>{const u=sbUser.id,now=Date.now(),h=36e5;
const L=(n,a)=>Array.from({length:n},(_,i)=>({la:44.88+a+i*2e-4,lo:16.15+a+Math.sin(i/6)*4e-4}));
_projekti.push({id:'P1',gj:'GRMEČ JASENICA',odjel:'105',datum:'2026-12-10',korisnik_id:u,clanovi:[{korisnik_id:'k1'}]},{id:'P2',gj:'BAŠTRA ĆORKOVAČA',odjel:'42',datum:'2026-12-01',korisnik_id:'k1',clanovi:[{korisnik_id:u}]});
kolegeMap['k1']={ime:'Ana Anić'};kolegeMap['k2']={ime:'Edin Edić'};
_aktivniProjektId='P1';
['T1','T1.1','T1.2','T2','T3'].forEach((n,i)=>_OL.enqueue({type:'upsert_vlaka',payload:{id:'v'+i,korisnik_id:u,projekt_id:'P1',nm:n,pts:L(12+i*6,i*.001)}}));
_OL.enqueue({type:'update_projekt',payload:{id:'P1',odjel:'105',korisnik_id:u}});
_OL.enqueue({type:'upsert_vlaka',payload:{id:'v9',korisnik_id:u,projekt_id:'P2',nm:'T14',pts:L(30,.02)}});
{const q=_OL.loadQueue();const z=q[q.length-1];z._blocked=true;z._retries=5;z._lastErr={code:'42501',message:'new row violates row-level security'};localStorage.setItem(_OL.QUEUE,JSON.stringify(q));}
localStorage.setItem(_SERVER_ZADNJE_KEY,String(now-26*h));
_serverProjektPreuzeto('P2',[{id:'a1',nm:'T4',pts:L(40,.01),korisnik_id:'k1',projektant_ime:'Ana Anić'},{id:'a2',nm:'T4.1',pts:L(20,.012),korisnik_id:'k1',projektant_ime:'Ana Anić'}]);
_serverSaljem=true;_serverTransferConfirmed({type:'upsert_vlaka',payload:{id:'s1',korisnik_id:u,projekt_id:'P1',nm:'T7',pts:L(20,.01)}},u);_serverTransferConfirmed({type:'upsert_vlaka',payload:{id:'s2',korisnik_id:u,projekt_id:'P1',nm:'T8',pts:L(26,.01)}},u);_serverSaljem=false;
const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d');const th=k=>{x.fillStyle=k;x.fillRect(0,0,96,96);x.fillStyle='#14532d';for(let i=0;i<9;i++)x.fillRect(i*11,30+i%3*9,6,66);return c.toDataURL('image/jpeg',.6)};
localStorage.setItem('tvlake_primljeni_v1:'+u,JSON.stringify([
{id:'f1',vrsta:'trag',naziv:'Trag 21.12.2026 odjel 105',od:'k1',odIme:'Ana Anić',t:now-2*h,kb:84,vidjeno:false},
{id:'g1',vrsta:'kml',naziv:'Foto 21.12.26, 10:32',od:'k2',odIme:'Edin Edić',t:now-3*h,kb:212,vidjeno:false,foto:{thumb:th('#7dd3fc')}},
{id:'m1',vrsta:'kml',naziv:'✉ Sutra u 7',poruka:'Sutra u 7 kod rampe, ponesi doznačni čekić.',od:'k1',odIme:'Ana Anić',t:now-1*h,kb:1,vidjeno:false,lok:[44.9,16.1]},
{id:'m2',vrsta:'kml',naziv:'✉ ok',poruka:'Može, vidimo se.',od:'k2',odIme:'Edin Edić',t:now-30*h,kb:1,vidjeno:true},
{id:'f2',vrsta:'poligon',naziv:'Granica zone B',od:'k2',odIme:'Edin Edić',t:now-28*h,kb:12,vidjeno:true},
{id:'g2',vrsta:'kml',naziv:'Foto 20.12.26, 09:02',od:'k1',odIme:'Ana Anić',t:now-29*h,kb:180,vidjeno:true,foto:{thumb:th('#fcd34d')}},
{id:'f3',vrsta:'kml',naziv:'Kamionski putevi dopuna',od:'k1',odIme:'Ana Anić',t:now-90*h,kb:640,vidjeno:true}]));
localStorage.setItem('tvlake_kontakti_v1:'+u,JSON.stringify([{id:'k1',ime:'Ana Anić',sumarija:'Bosanska Krupa'},{id:'k2',ime:'Edin Edić',sumarija:'Cazin'}]));
localStorage.setItem('tvlake_odlazno_v1:'+u,JSON.stringify([{oid:'o1',vrsta:'kml',naziv:'✉ Stižem',kome:{id:'k1',ime:'Ana Anić'},meta:{tekst:'Stižem za pola sata'},t:now-6e5,status:'ceka'},{oid:'o2',vrsta:'trag',naziv:'Trag 105',kome:{id:'k2',ime:'Edin Edić'},t:now-9e6,status:'nepoznato'}]));
localStorage.setItem('tvlake_poslani_v1:'+u,JSON.stringify([{vrsta:'trag',naziv:'Trag 20.12.2026',kome:'Ana Anić',ids:['k1'],imena:['Ana Anić'],srv:['s1'],prim:['s1'],t:now-27*h},{vrsta:'kml',naziv:'✉ Evo lokacije',tekst:'Evo lokacije lagera.',kome:'Ana Anić',ids:['k1'],imena:['Ana Anić'],srv:['s2'],t:now-26*h}]));
}'''

MJERE = """sel=>{const e=document.querySelector(sel);return {over:document.documentElement.scrollWidth-innerWidth,pan:e.scrollWidth-e.clientWidth,
 male:[...e.querySelectorAll('button,summary')].filter(x=>x.offsetParent&&x.getBoundingClientRect().height>0&&x.getBoundingClientRect().height<38).map(x=>x.textContent.trim())}}"""


CITKO = """e=>{const L=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const pod=L(getComputedStyle(e.closest('.leaflet-popup-content-wrapper')).backgroundColor);const r=e.getBoundingClientRect();
 const t=[...e.querySelectorAll('b,small,span,button')].filter(x=>x.textContent.trim());
 return {min:Math.min(...t.map(x=>{const a=L(getComputedStyle(x).color);return (Math.max(a,pod)+.05)/(Math.min(a,pod)+.05)})),tekst:e.innerText,van:Math.max(-r.left,r.right-innerWidth),
 odsjeceno:t.filter(x=>x.scrollWidth>x.clientWidth+1&&x.clientWidth).map(x=>x.textContent)}}"""


async def main():
    async with async_playwright() as p:
        b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'})
        await page.set_viewport_size({'width': 360, 'height': 760})
        await page.evaluate(SEED)
        for tema in ('night', 'day'):
            await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")

            async def snimi(n):
                if SNIMI:
                    await page.screenshot(path=f'{SNIMI}/posta-{tema}-{n}.png')
            # ── Pošalji na server ──
            await page.evaluate("_tabServer('send')")
            r = await page.evaluate("""()=>{const r=s=>document.querySelector(s).getBoundingClientRect();
              return {grupa:r('#server-send-preview .sp-send-group').bottom,dno:r('.sp-bottom').top,sum:document.querySelector('#syncq-sum').innerText,hint:document.querySelector('#server-hint').innerText,dij:document.querySelector('#net-dijagnoza').open}}""")
            assert r['grupa'] <= r['dno'], ('projekat za slanje nije vidljiv bez skrolanja', r)
            assert '7 izmjena čeka slanje' in r['sum'] and 'Bez veze' in r['sum'] and 'Odbijeno na serveru: 1 stavka' in r['sum'], r
            assert 'sačuvan na telefonu' in r['hint'] and not r['dij'], r
            t = await page.locator('#server-send-preview').inner_text()
            assert '5 vlaka' in t and '1 odbijeno' in t and 'Server je odbio pristup' in t, t
            await page.click('.sp-hero-blok')
            y = await page.evaluate("document.querySelector('.sp-ima-blok').getBoundingClientRect().top-document.getElementById('server-scroll').getBoundingClientRect().top")
            assert -2 <= y <= 260, ('Vidi zašto ne vodi na odbijeni projekat', y)
            await page.click('#net-dijagnoza > summary')
            await page.evaluate('_serverSazetakRender()')
            assert await page.evaluate("document.querySelector('#net-dijagnoza').open"), 'osvježavanje ne smije sklopiti otvorenu dijagnostiku'
            assert await page.locator('#btn-net-provjeri').is_visible()
            await page.click('#net-dijagnoza > summary')
            for tab in ('sent', 'received', 'send'):
                await page.evaluate(f"_tabServer('{tab}')")
                await page.evaluate("document.querySelectorAll('#syncq-panel details').forEach(d=>d.open=true)")
                m = await page.evaluate(MJERE, '#syncq-panel')
                assert m['over'] <= 0 and m['pan'] <= 1 and not m['male'], (tema, tab, m)
                assert await page.locator('#syncq-panel .sp-ostalo').is_visible() == (tab == 'send'), tab
                await snimi('server-' + tab)
                await page.evaluate("document.querySelectorAll('#syncq-panel details').forEach(d=>d.open=false)")
            assert await page.locator('#syncq-list .sp-op').count() == 7
            await page.evaluate('closeSyncQueuePanel()')
            # ── stavka na karti: kartica se mora moći pročitati i ne smije prekriti vlaku ──
            await page.evaluate("_kvcSave('P2',[['a1','T4',40],['a2','T4.1',20]].map(([id,nm,n])=>({id,nm,korisnik_id:'k1',projektant_ime:'Ana Anić',pts:Array.from({length:n},(_,i)=>({la:44.89+i*2e-4,lo:16.16+Math.sin(i/6)*4e-4}))})))")
            for smjer in ('received', 'sent') if tema == 'night' else ('received',):
                await page.evaluate(f"()=>{{_tabServer('{smjer}');document.querySelectorAll('#syncq-panel details').forEach(d=>d.open=true)}}")
                if smjer == 'sent':
                    await page.evaluate("()=>{const u=sbUser.id;if(!vlake.some(v=>v.nm==='T8'))_applyVlakeRows([{id:'s2',korisnik_id:u,projekt_id:'P1',nm:'T8',br:8,kr:0,pts:Array.from({length:26},(_,i)=>({la:44.89+i*2e-4,lo:16.16})),updated_at:'2026-12-20',rev:1}])}")
                await page.locator(f'#server-{smjer}-items .sp-item-map').first.click()
                kar = page.locator('.trp-pregled')
                await kar.wait_for(state='visible', timeout=9000)
                await page.wait_for_timeout(300)
                o = await kar.evaluate(CITKO)
                assert o['min'] >= 4.5, ('kartica nije čitka', tema, smjer, o)
                assert o['van'] <= 0 and o['odsjeceno'] == [], (tema, smjer, o)
                assert 'Vlaka · ' in o['tekst'] and ' m' in o['tekst'] and '2026-12' not in o['tekst'], o
                await snimi('na-karti-' + smjer)
                vidi = await page.evaluate("()=>{const l=map._popup._source,k=document.querySelector('.trp-pregled').getBoundingClientRect(),m=map.getContainer().getBoundingClientRect();const t=l.getLatLngs().map(x=>map.latLngToContainerPoint(x));return t.filter(p=>p.y+m.top>k.bottom&&p.y<m.height&&p.x>0&&p.x<m.width).length/t.length}")
                assert vidi >= .9, ('kartica prekriva vlaku', vidi)
                await kar.get_by_text('Skloni sa karte').click()
                assert await page.locator('.trp-pregled').count() == 0 or not await kar.is_visible()
                await page.wait_for_timeout(300)
            await page.evaluate("document.querySelectorAll('#syncq-panel details').forEach(d=>d.open=false)")
            # ── sukob sa serverom (v6.9.9): razlog i dva izlaza uz stavku ──
            if tema == 'day':   # zadnji prolaz: ovo mijenja red za slanje
                await page.evaluate("""()=>{const q=_OL.loadQueue(true),o=q.find(o=>o.payload?.nm==='T1');o._lastErr={code:'LOCAL_CONFLICT',message:'T1: na serveru je novija verzija (2026-12-27, 400 m; na telefonu 390 m). Izaberi šta vrijedi.'};delete o._mojom;localStorage.setItem(_OL.QUEUE,JSON.stringify(q));
              vlake.length=0;_applyVlakeRows([{id:'v0',korisnik_id:sbUser.id,projekt_id:'P1',nm:'T1',br:1,kr:0,pts:o.payload.pts,updated_at:'2026-12-20',rev:1}]);
              window._pravo=[window.serverPosalji,sb.from];window._poslano=0;serverPosalji=async()=>{window._poslano++};_tabServer('send');openSyncQueuePanel()}""")
                suk = page.locator('#server-send-preview .sp-sukob')
                assert await suk.locator('button').all_inner_texts() == ['Pošalji moju', 'Zadrži serversku']
                assert 'na serveru je novija verzija' in await page.locator('#server-send-preview').inner_text()
                m = await page.evaluate(MJERE, '#syncq-panel'); assert m['over'] <= 0 and m['pan'] <= 1 and not m['male'], (tema, 'sukob', m)
                await snimi('server-sukob')
                await suk.get_by_text('Pošalji moju').click(); await page.locator('#dlg-sheet button:has-text("Pošalji moju")').click()
                await page.wait_for_function("window._poslano===1&&_OL.loadQueue().find(o=>o.payload?.nm==='T1')._mojom===true")
                await page.evaluate("""()=>{const q=_OL.loadQueue(true),o=q.find(o=>o.payload?.nm==='T1');o._lastErr={code:'LOCAL_CONFLICT',message:'x'};localStorage.setItem(_OL.QUEUE,JSON.stringify(q));
              const row={id:'v0',korisnik_id:sbUser.id,projekt_id:'P1',nm:'T1',br:1,kr:0,pts:[{la:44.9,lo:16},{la:44.91,lo:16}],updated_at:'2026-12-27',rev:9,lager:'L7'};
              sb.from=()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:row,error:null})});openSyncQueuePanel()}""")
                await suk.get_by_text('Zadrži serversku').click(); await page.locator('#dlg-sheet button:has-text("Potvrdi")').click()
                await page.wait_for_function("!_OL.loadQueue().some(o=>o.payload?.nm==='T1')")
                assert await page.evaluate("(()=>{const v=vlake.find(v=>v.sbId==='v0');return [v.pts.length,v.rev,v.lager]})()") == [2, 9, 'L7']
                await page.evaluate("[serverPosalji,sb.from]=window._pravo;closeSyncQueuePanel()")
            # ── Pošta ──
            await page.evaluate("primljeniOtvori('p')")
            await page.evaluate("_primTabPostavi('p')")
            red = page.locator('#primljeni-panel .prm-red').first
            box = await red.bounding_box()
            assert box['y'] < 340 and box['height'] < 110, ('spisak fajlova prenisko ili red previsok', box)
            m = await page.evaluate(MJERE, '#primljeni-panel')
            assert m['over'] <= 0 and m['pan'] <= 1 and not m['male'], (tema, 'posta', m)
            await snimi('fajlovi')
            await red.locator('.prm-jos-m').click()
            await page.wait_for_function("document.getElementById('dlg-sheet').classList.contains('show')")
            meni = await page.locator('#dlg-actions-list').inner_text()
            assert all(x in meni for x in ('Prikaži na karti', 'Pošalji dalje', 'Promijeni naziv', 'Obriši')), meni
            await page.wait_for_timeout(350)
            await snimi('meni')
            await page.locator('#dlg-actions-list button', has_text='Promijeni naziv').click()
            await page.wait_for_function("getComputedStyle(document.getElementById('dlg-input-wrap')||document.getElementById('dlg-input')).display!=='none'")
            await page.fill('#dlg-input', 'Trag novi ' + tema)
            await page.click('#dlg-ok')
            await page.wait_for_function(f"document.querySelector('#primljeni-panel .prm-red b').textContent==='Trag novi {tema}'")
            await page.wait_for_function("!document.getElementById('dlg-overlay').classList.contains('show')")
            await page.evaluate('_primljeniZatvori()')
        assert not err, err
        await b.close()
    print('OK Pošalji na server + Pošta (raspored, odbijeno, dijagnostika, ⋯)')


if __name__ == '__main__':
    asyncio.run(main())
