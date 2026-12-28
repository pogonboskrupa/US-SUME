"""v6.8.5: na listu su vlake, krakovi, lageri i granica odjela vidljivi i oznake se ne preklapaju; zatvaranje vraća kartu."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
g = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u')
SEED = """()=>{const u=sbUser.id;window._mrezaProbaj=()=>false;_projekti.push({id:'P',gj:'GOMILA',odjel:'81',datum:'2026-12-10',povrsina:40,korisnik_id:u,sumarija:'Bosanska Krupa',clanovi:[]});_aktivniProjektId='P';
localStorage.setItem('tvlake_stampa_v1',JSON.stringify({fmt:'A4P',leg:['kamput']}));
const d=(nm,kr,p,lager)=>vlake.push({nm,br:parseInt(nm.slice(1)),kr,projektId:'P',sbId:nm,korisnikId:u,lager,pts:p.map(q=>({la:q[0],lo:q[1],al:0})),color:'#eab308',poly:L.polyline(p,{color:'#eab308',weight:4,dashArray:'8 4',pane:'vlakeLines'}).addTo(map)});
for(let i=0;i<12;i++){const a=44.900+Math.floor(i/4)*.0022,o=16.000+(i%4)*.0026;d('T'+(i+1),0,[[a,o],[a+.0006,o+.001],[a+.0005,o+.002]],'L'+(i+1));d('T'+(i+1)+'.1',1,[[a+.0006,o+.001],[a+.0014,o+.0012]],'');}
d('T13',0,[[44.90001,16.00001],[44.8988,16.0012]],'L13');
vlake.forEach((v,i)=>updateVlakaLabel(i));
const gr=L.polygon([[44.8982,15.9985],[44.9068,15.9985],[44.9068,16.0112],[44.8982,16.0112]],{color:'#8b5cf6',weight:2,fill:false});gr._kmlIsPolygon=true;gr._kmlName='81';gr._kmlExtData={Odjel:'81',GJ:'GOMILA'};
kmlLs.push({name:'granice odjela.kml',_key:'g',vis:true,grp:L.featureGroup([gr]).addTo(map)});map.fitBounds(gr.getBounds())}"""
PREKLOP = """()=>{const svg=[...document.querySelectorAll('.so-svg')].pop(),t=[...svg.querySelectorAll('text')].map(e=>{const b=e.getBBox(),m=e.getCTM(),P=[[b.x+1,b.y+b.height*.2],[b.x+b.width-1,b.y+b.height*.2],[b.x+b.width-1,b.y+b.height*.8],[b.x+1,b.y+b.height*.8]].map(([x,y])=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f]);return {n:e.textContent,P}});
const sij=(A,B)=>{for(const Q of [A,B])for(let i=0;i<4;i++){const p=Q[i],q=Q[(i+1)%4],n=[p[1]-q[1],q[0]-p[0]],f=K=>K.map(k=>k[0]*n[0]+k[1]*n[1]),u=f(A),v=f(B);if(Math.max(...u)<=Math.min(...v)||Math.max(...v)<=Math.min(...u))return false}return true};
const l=[];t.forEach((a,i)=>t.slice(0,i).forEach(b=>{if(sij(a.P,b.P))l.push(a.n+'/'+b.n)}));return {l,n:t.map(x=>x.n)}}"""

async def main():
    async with async_playwright() as p:
        b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = page.evaluate
        await page.set_viewport_size({'width': 390, 'height': 800})
        if os.environ.get('SIROK'): await page.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
        await ev(SEED); await page.wait_for_timeout(300); stil = await ev("[vlake[0].poly.options.dashArray,vlake[0].poly.options.color,L.Browser.retina]"); await ev("showPrintModal()"); await page.fill('#stk-odjel', '81'); await page.wait_for_timeout(300)
        for cb in (False, True):
            await ev('x=>_stpCb(x)', cb)
            await ev('_stpMjerilo(7500)'); await page.wait_for_timeout(300)
            r = await ev(PREKLOP); s = await ev('StampaOznake.stanje()')
            assert not r['l'] and not s['bezMjesta'], (cb, r, s)
            assert s['krak'] == 12 and s['lager'] == 12 and s['granica'] and 'L13' in ' '.join(r['n']), s   # L1 i L13 su na istom placu
            o = await ev("[0,1].map(i=>[vlake[i].poly.options.weight,vlake[i].poly.options.dashArray,vlake[i].poly.options.color])")
            if cb:   # v6.8.9: vlaka i krak ista tanka puna linija, granica odjela deblja i jedina crna isprekidana, brojevi bez pločice
                assert o[0] == o[1] and o[0][0] < 2 and not o[0][1] and o[0][2] == '#000000', o
                q = await ev("(()=>{const g=document.querySelector('.so-granica'),k=kmlLs.find(x=>x.name==='granice odjela.kml').grp.getLayers()[0].options,pl=map.getPane('stampaGranicaCb');return [+g.getAttribute('stroke-width'),!!g.getAttribute('stroke-dasharray'),document.querySelectorAll('.so-svg g[transform*=rotate] rect').length,k.color,!!(pl.compareDocumentPosition(map.getPane('vlakeLines'))&4),document.getElementById('print-legend').innerText]})()")
                assert q[0] >= 2 * o[0][0] and q[1] and q[2] == 0 and q[3] == '#9a9a9a' and q[4] and 'Traktorske vlake' in q[5] and '\nKrak' not in q[5] and 'Granica odjela' in q[5], q
            else: assert o[0] == o[1] and o[0][0] == 1.5 and not o[0][1] and o[0][2] == '#b3006b', o
            gr = await ev("(g=>[g.getAttribute('stroke'),g.getAttribute('stroke-dasharray')])(document.querySelector('.so-granica'))"); assert gr == ['#000000' if cb else '#1d4ed8', '13 6'], gr
            if os.environ.get('SNIMI'): await page.wait_for_timeout(300); await page.screenshot(path=os.environ['SNIMI'] + f"/s{int(cb)}.png")
            assert await ev("getComputedStyle(document.querySelector('.vlaka-lbl')).visibility") == 'hidden'
        leg = await page.locator('#print-legend').inner_text(); assert all(x in leg for x in ('Traktorske vlake', 'Lager', 'Kamionski put')), leg
        await ev('_stpMjerilo(50000)'); await page.wait_for_timeout(300)
        assert not (await ev(PREKLOP))['l'] and 'nije stao' in await page.locator('#stk-stanje').inner_text()
        await ev("_stpCb(false);_stpUredi()"); await page.select_option('[aria-label="Podloga karte"]', 'puna'); assert not await ev("document.body.classList.contains('stampa-pod')")
        # Isključena stavka legende ostaje isključena
        await ev("_stpLegStavka('lager',false);stampaZatvori()")
        await page.wait_for_function("getComputedStyle(document.querySelector('.vlaka-lbl')).visibility==='visible'", timeout=5000)   # proređivanje brojeva kreće 120 ms poslije pomaka
        k = await ev("[document.querySelectorAll('.so-svg').length,document.body.classList.contains('stampa-ozn'),vlake[0].poly.options.dashArray,vlake[0].poly.options.color,L.Browser.retina,getComputedStyle(document.querySelector('.vlaka-lbl')).visibility]")
        assert k == [0, False, stil[0], stil[1], stil[2], 'visible'], (k, stil)
        await ev('showPrintModal()'); assert await ev("_stp.leg.has('vlaka')&&!_stp.leg.has('lager')&&_stp.pod==='puna'")
        await ev('stampaZatvori()'); await page.wait_for_timeout(200)
        # v6.8.9: isti broj u dvije GJ, „81 Gomilla“ u polju Odjel i granice koje se još nisu učitale: granica se ipak nađe, i to prava
        await ev("""()=>{const d=L.polygon([[44.8,15.8],[44.81,15.8],[44.81,15.82],[44.8,15.82]]);d._kmlIsPolygon=true;d._kmlName='81';d._kmlExtData={Odjel:'81',GJ:'VOJSKOVA'};const k=kmlLs.find(x=>x.name==='granice odjela.kml');k.grp.addLayer(d);
          const pravi=k.grp;k.grp=L.featureGroup();k._lijeno=true;window._kmlLijenoUcitajSve=async f=>{let n=0;for(const x of kmlLs)if(x._lijeno&&f(x)){await new Promise(r=>setTimeout(r,150));x.grp=pravi;x._lijeno=false;n++}return n};
          _projekti.length=0;_aktivniProjektId=null}""")
        # Granice stižu dok korisnik kuca odjel: polje ne smije izgubiti fokus ni otkucano.
        await ev('showPrintModal()'); await page.focus('#stk-odjel'); await page.wait_for_timeout(400); await page.keyboard.type('81 Gomilla')
        assert await page.input_value('#stk-odjel') == '81 Gomilla', 'polje Odjel se ponovo iscrtalo usred kucanja'
        await ev('_stpCb(true)')
        # Granice se učitavaju naknadno; na sporom runneru 500 ms nije bilo dovoljno, zato se čeka stanje.
        await page.wait_for_function("StampaOznake.stanje().granica&&!!document.querySelector('.so-okolina')", timeout=15000)
        o = await ev("[StampaOznake.stanje().granica,_stpGranica()?.bounds.getSouth(),!!document.querySelector('.so-okolina'),(_stpNaOdjel(),_stp.okvirOdjel),_stp.mjerilo]")
        assert o[0] and abs(o[1] - 44.8982) < 1e-6 and o[2] and o[3] and o[4] <= 7500, o
        await ev('stampaZatvori()'); assert not err, err; await b.close()
    print('OK štampa: oznake se ne preklapaju, vlake i granica vidljive, karta vraćena')
if __name__ == '__main__': asyncio.run(main())
