"""v7.2.7: Studio „Nacrtaj vlake” → Precrtaj s referentne karte (telefon prstom, računar mišem) i dugme „Ref. karta”
koje se vuče, smanjuje i zatvara, a zadano stoji ispod dugmeta Oznake."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
D = Path(__file__).parent; A = runpy.run_path(str(D / 'ref-karta-725.py'), run_name='x'); U = A['U']; RING, MJERE = A['RING'], A['MJERE']
SNIMI = os.environ.get('SNIMI'); SIROK = os.environ.get('SIROK')
SEED = """(r)=>{window.T=[];showToast=t=>T.push(t);_netKvalitet=()=>'nema';window.PIT=[];_dlgConfirm=async t=>{PIT.push(t);return window.DA!==false};window.IME=null;_dlgPrompt=async(a,z)=>window.IME||z;
 _projekti.splice(0,_projekti.length,{id:'P1',odjel:'81',gj:'Gomila',korisnik_id:sbUser.id});_aktivniProjektId='P1';_projGranica=()=>r;map.setView([44.905,16.18],15,{animate:false})}"""
# Papir uspravan, 24 svjetske jedinice po pikselu, sa vlakom u obliku slova S
KARTA = """async(o)=>{const R=RefKartaRacun,[X0,Y0]=R.uSvijet(44.915,16.165);window.LL=(x,y)=>R.izSvijeta(X0+x*o.k,Y0+y*o.k);window.VL=[];for(let i=0;i<=40;i++)VL.push([500+Math.sin(i/40*6.28)*90,420+i*12]);
 const c=document.createElement('canvas');c.width=1100;c.height=1300;const g=c.getContext('2d');g.fillStyle='#f6eed8';g.fillRect(0,0,1100,1300);g.strokeStyle='#b91c1c';g.lineWidth=5;g.beginPath();VL.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();
 const blob=await new Promise(r=>c.toBlob(r,'image/png')),k=await RefKarta.dodaj({w:1100,h:1300,odjel:'81',gj:'Gomila',naziv:'Karta 81',vis:false,rucno:o.rucno,baza:{k:o.k,b:0,X:X0,Y:Y0}},blob,c);return k.id}"""
EKR = "()=>{const r=map.getContainer().getBoundingClientRect();return VL.map(p=>{const q=map.latLngToContainerPoint(LL(p[0],p[1]));return [r.left+q.x,r.top+q.y]})}"
ODST = "()=>{const v=vlake[_vsdSel].pts,L_=VL.map(p=>LL(p[0],p[1]));const kx=111195*Math.cos(44.9*Math.PI/180),d=(p,a,b)=>{const x=(p[1]-a[1])*kx,y=(p[0]-a[0])*111195,dx=(b[1]-a[1])*kx,dy=(b[0]-a[0])*111195,t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-t*dx,y-t*dy)};return Math.max(...v.map(p=>Math.min(...L_.slice(1).map((b,i)=>d([p.la,p.lo],L_[i],b)))),...L_.map(p=>Math.min(...v.slice(1).map((b,i)=>d(p,[v[i].la,v[i].lo],[b.la,b.lo])))))}"
KUT = "(s)=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}"


async def main():
    async with async_playwright() as p:
        # ── Telefon ──
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = g.evaluate
        async def spremno():
            await g.wait_for_function("typeof StudioP!=='undefined'&&typeof RefKarta!=='undefined'&&document.readyState==='complete'"); await g.wait_for_timeout(1500); await ev(SEED, RING)
            if SIROK: await g.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
        await g.set_viewport_size({'width': 360, 'height': 760}); await g.reload(); await spremno()
        async def snimak(n):
            await g.wait_for_timeout(200)
            if SNIMI: await g.screenshot(path=f'{SNIMI}/pc-{n}.png')
        cdp = await g.context.new_cdp_session(g); await cdp.send('Emulation.setTouchEmulationEnabled', {'enabled': True, 'maxTouchPoints': 5})
        async def dodir(t, pts, cek=16): await cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]}); await g.wait_for_timeout(cek)
        async def potez(pts, slika=None):
            await dodir('touchStart', [pts[0]])
            for i, q in enumerate(pts[1:]):
                await dodir('touchMove', [q])
                if slika and i == len(pts) // 2: assert await g.locator('#rk-lupa').is_visible(); await snimak(slika)
            await dodir('touchEnd', [], 120)
        # Velika preuzimanja: pitanje je zadano isključeno
        assert await ev("Postavke.v('wifi')") is False

        # 1) Bez karte vodi na učitavanje; nenamještena karta se ne može precrtavati
        await ev('vlakeStudioOpen(true)'); await g.wait_for_timeout(300); assert await g.locator('.vsd-pre-b').is_visible(); m = await ev(MJERE, '#vsd-panel'); assert not m, m
        await g.locator('.vsd-pre-b').click(); await g.wait_for_timeout(300); assert 'učitaj sliku' in (await ev('PIT.at(-1)')) and not await ev('_vsdOn') and await g.locator('#refkarta-modal').is_visible()
        await ev('closeRefKartaPanel()'); k0 = await ev(KARTA, {'k': 24, 'rucno': False}); await ev('vlakeStudioOpen(true)'); await ev('window.DA=false'); await g.wait_for_timeout(200); await g.locator('.vsd-pre-b').click(); await g.wait_for_timeout(200)
        assert 'nije namještena' in await ev('PIT.at(-1)') and await ev('_vsdOn&&!StudioP.crta()'); await ev('window.DA=true')
        await ev("(id)=>{const k=RefKarta.karte().find(k=>k.id===id);k.rucno=true;delete k._H}", k0)

        # 2) Prst po liniji pravi vlaku; karta stoji, Poništi vraća cijeli potez
        await ev('()=>{const p=LL(500,560);map.setView(p,15,{animate:false})}'); await g.locator('.vsd-pre-b').click(); await g.wait_for_timeout(500)
        assert await ev("StudioP.crta()&&!map.dragging.enabled()&&map.hasLayer(_refOverlay)"); assert await g.locator('.vsd-pre').is_visible(); m = await ev(MJERE, '#vsd-panel'); assert not m, m
        pog = await ev('[map.getCenter().lat,map.getCenter().lng]'); e = await ev(EKR); vid = [q for q in e if 60 < q[1] < 520]; assert len(vid) > 18, len(vid)
        pola = len(vid) // 2; await potez(vid[:pola], '1-prst'); n1 = await ev('vlake[_vsdSel].pts.length'); assert n1 > 4, n1; assert pog == await ev('[map.getCenter().lat,map.getCenter().lng]')
        # nastavak par piksela od kraja: bez kuke i bez dodirne tačke viška
        z = vid[pola - 1]; await potez([[z[0] + 5, z[1] - 5]] + vid[pola:]); n2 = await ev('vlake[_vsdSel].pts.length'); assert n2 > n1, (n1, n2)
        assert not await g.locator('#rk-lupa').is_visible()
        oba = await ev("()=>{const P=vlake[_vsdSel].pts;let n=0;for(let i=1;i<P.length-1;i++){const a=Math.atan2(P[i].la-P[i-1].la,P[i].lo-P[i-1].lo),b=Math.atan2(P[i+1].la-P[i].la,P[i+1].lo-P[i].lo);let d=Math.abs(a-b);if(d>Math.PI)d=2*Math.PI-d;if(d>1.3)n++}return n}"); assert oba == 0, 'kuka na spoju poteza'
        await snimak('2-vlaka'); await g.locator('.vsd-main button', has_text='Poništi').click(); assert await ev('vlake[_vsdSel].pts.length') == n1
        # dva prsta pomjeraju kartu, ne crtaju; tapkanje dodaje tačku
        await dodir('touchStart', [[120, 200]]); await dodir('touchStart', [[120, 200], [240, 200]])
        for i in range(1, 6): await dodir('touchMove', [[120, 200 + i * 12], [240, 200 + i * 12]])
        await dodir('touchEnd', [], 400); assert await ev('vlake[_vsdSel].pts.length') == n1 and pog != await ev('[map.getCenter().lat,map.getCenter().lng]')
        await ev("(id)=>{document.querySelector('.vsd-pre input').value=30;document.querySelector('.vsd-pre input').dispatchEvent(new Event('input'))}", k0); assert await ev('+_refOverlay.getElement().style.opacity') == .3
        await g.locator('.vsd-main button', has_text='Završi').click(); await g.wait_for_timeout(300)
        await g.locator('.vsd-pre button').click(); assert await ev("map.dragging.enabled()&&!document.body.classList.contains('vsd-precrt')")
        await ev('vlakeStudioClose()'); await g.wait_for_timeout(300)

        # 3) Dugme „Ref. karta”: ispod Oznaka, uz desni rub kolone, ništa ne prekriva
        q, o = await ev(KUT, '#rq'), await ev(KUT, '#oznake-btn'); c = await ev(KUT, '#map-layer-btns'); await snimak('3-dugme')
        assert o[3] <= q[1] <= c[3] + 14 and abs(q[2] - c[2]) < 2 and q[3] - q[1] <= 40 and q[2] - q[0] <= 220, (q, o, c)
        boja = await ev("getComputedStyle(document.querySelector('#rq-x use')||document.querySelector('#rq-x')).color+getComputedStyle(document.querySelector('#rq-x')).backgroundColor"); print('X', boja)
        await g.click('#refkarta-quick'); assert await ev("map.getPane('refKarte').style.visibility") == 'hidden' and 'Prikaži' in await g.inner_text('#rq-tx'); await g.click('#refkarta-quick')
        # vuče se prstom, karta stoji, klik se ne desi, mjesto se pamti
        pog = await ev('[map.getCenter().lat,map.getCenter().lng]'); x, y = q[0] + 30, q[1] + 15; await dodir('touchStart', [[x, y]])
        for i in range(1, 9): await dodir('touchMove', [[x - i * 14, y + i * 20]])
        await dodir('touchEnd', [], 200); r = await ev(KUT, '#rq'); assert abs(r[0] - max(4, q[0] - 112)) < 4 and abs(r[1] - q[1] - 160) < 4, (q, r); assert pog == await ev('[map.getCenter().lat,map.getCenter().lng]') and 'Sakrij' in await g.inner_text('#rq-tx')
        await g.click('#rq-mala'); r = await ev(KUT, '#rq'); assert r[2] - r[0] < 72 and not await g.locator('#rq-x').is_visible(), r; await snimak('4-malo'); await g.click('#refkarta-quick'); assert await ev("map.getPane('refKarte').style.visibility") == 'hidden'; await g.click('#refkarta-quick')
        s = await ev("localStorage.getItem('tvlake_refbtn_v1')"); assert '"mala":true' in s and '"x"' in s
        await g.reload(); await spremno(); await g.wait_for_function("!document.querySelector('#rq').hidden"); await g.wait_for_timeout(300); r2 = await ev(KUT, '#rq'); assert abs(r2[0] - r[0]) < 3 and abs(r2[1] - r[1]) < 3, (r, r2)
        await g.click('#rq-mala'); r = await ev(KUT, '#rq'); assert r[0] >= 3 and r[2] <= 357
        # vraćeno blizu zadanog mjesta opet prati kolonu
        x, y = r[0] + 30, r[1] + 15; await dodir('touchStart', [[x, y]]); await dodir('touchMove', [[x + 20, y - 40]]); await dodir('touchMove', [[x + q[0] - r[0] + 5, y + q[1] - r[1] + 5]]); await dodir('touchEnd', [], 200); assert '"x"' not in await ev("localStorage.getItem('tvlake_refbtn_v1')")
        await g.click('#rq-x'); await g.wait_for_timeout(300); assert await g.locator('#rq').is_visible() and not await g.locator('#rq-x').is_visible() and 'Prikaži' in await g.inner_text('#rq-tx') and await ev("RefKarta.karte().every(k=>!k.vis)&&!document.querySelector('.rk-slika')&&RefKarta.karte().length===1")
        assert not err, err
        await b.close()

        # ── Računar: miš crta, srednje dugme pomjera ──
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = g.evaluate
        await g.set_viewport_size({'width': 1440, 'height': 860}); await g.reload(); await spremno(); assert await ev('Desktop.aktivan()')
        await ev(KARTA, {'k': 24, 'rucno': True}); await ev('()=>{map.setView(LL(300,660),16,{animate:false});vlakeStudioOpen(true)}'); await g.wait_for_timeout(400); await g.keyboard.press('p'); await g.wait_for_timeout(500); assert await ev('StudioP.crta()')
        e = await ev(EKR); n0 = 0; await g.mouse.move(*e[0]); await g.mouse.down()
        for q in e[1:]: await g.mouse.move(*q, steps=2)
        await g.mouse.up(); await g.wait_for_timeout(500); d = await ev(ODST); n = await ev('vlake[_vsdSel].pts.length'); print('miš: tačaka', n, 'najveće odstupanje', round(d, 1), 'm'); assert n > 8 and d < 8, (n, d); await snimak('5-desktop')
        pog = await ev('map.getCenter().lng'); await g.mouse.move(900, 400); await g.mouse.down(button='middle'); await g.mouse.move(800, 400, steps=4); await g.mouse.up(button='middle'); assert await ev('map.getCenter().lng') > pog and await ev('vlake[_vsdSel].pts.length') == n
        await g.keyboard.press('Control+z'); assert await ev('vlake[_vsdSel].pts.length') == 0
        assert not err, err
        await b.close()
    print('OK precrtaj')
if __name__ == '__main__': asyncio.run(main())
