"""Referentna karta (v7.2.6): odjel ocrtan na slici, samo taj dio na karti, veličina se sama izjednači sa granicom,
a papir se prstima i mišem pomjera, uvećava i okreće. Papir je uspravan, pomaknut i zaokrenut 9°, u sitnijoj razmjeri."""
import asyncio, base64, math, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
D = Path(__file__).parent; A = runpy.run_path(str(D / 'ref-karta-725.py'), run_name='x'); U = A['U']; RING, MJERE, PROMASAJ = A['RING'], A['MJERE'], A['PROMASAJ']
SNIMI = os.environ.get('SNIMI'); SIROK = os.environ.get('SIROK')
PAPIR = """(ring)=>{const R=RefKartaRacun,[X0,Y0]=R.uSvijet(44.898,16.206),r=9*Math.PI/180;window.P=(la,lo)=>{const [X,Y]=R.uSvijet(la,lo),x=(X-X0)/24,y=(Y-Y0)/24;return [900+x*Math.cos(r)+y*Math.sin(r),760-x*Math.sin(r)+y*Math.cos(r)]};
 const c=document.createElement('canvas');c.width=1500;c.height=1300;const g=c.getContext('2d');g.fillStyle='#f6eed8';g.fillRect(0,0,1500,1300);g.strokeStyle='#d6a56a';g.lineWidth=2;for(let i=0;i<40;i++){g.beginPath();g.moveTo(0,i*34);g.bezierCurveTo(500,i*34+60,900,i*34-60,1500,i*34);g.stroke()}
 g.strokeStyle='#111';g.lineWidth=5;g.beginPath();ring.forEach((p,i)=>{const q=P(p[0],p[1]);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});g.closePath();g.stroke();return c.toDataURL('image/png')}"""
VEL = "()=>{const k=RefKarta.aktivna(),a=RefKarta.izPiksela(700,700),b=RefKarta.izPiksela(800,700);return dst(a[0],a[1],b[0],b[1])/100}"


async def main():
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = g.evaluate
        SEED = """(r)=>{window.T=[];showToast=t=>T.push(t);_netKvalitet=()=>'nema';window.PIT=0;_dlgConfirm=async()=>{PIT++;return true};_projekti.splice(0,_projekti.length,{id:'P1',odjel:'81',gj:'Gomila',korisnik_id:sbUser.id});_aktivniProjektId='P1';window.RING=r;_projGranica=()=>window.RING;map.setView([44.91,16.18],13,{animate:false})}"""
        async def spremno():
            await g.wait_for_function("typeof RefKarta!=='undefined'&&document.readyState==='complete'"); await g.wait_for_timeout(1500); await ev(SEED, RING)
            if SIROK: await g.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
        await g.set_viewport_size({'width': 360, 'height': 760}); await g.reload(); await spremno()
        async def snimak(n):
            await g.wait_for_timeout(200)
            if SNIMI: await g.screenshot(path=f'{SNIMI}/ri-{n}.png')
        async def mjere(s): m = await ev(MJERE, s); assert not m, (s, m)
        cdp = await g.context.new_cdp_session(g); await cdp.send('Emulation.setTouchEmulationEnabled', {'enabled': True, 'maxTouchPoints': 5})
        async def dodir(t, pts, cek=25): await cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]}); await g.wait_for_timeout(cek)
        async def stisni(od, kraj, n=6):
            await dodir('touchStart', [od[0]]); await dodir('touchStart', od)
            for i in range(1, n + 1): await dodir('touchMove', [[a[0] + (c[0] - a[0]) * i / n, a[1] + (c[1] - a[1]) * i / n] for a, c in zip(od, kraj)])
            await dodir('touchEnd', [], 150)
        NA = "(q)=>{const i=document.querySelector('.rki-p img').getBoundingClientRect(),k=i.width/1500;return [i.left+q[0]*k,i.top+q[1]*k]}"

        # 1) Slika otvara ocrtavanje: šest uglova, jedan promašen pa povučen, jedan viška pa vraćen
        await ev('openRefKartaPanel()'); png = base64.b64decode((await ev(PAPIR, RING)).split(',')[1])
        await g.set_input_files('#refkarta-file', {'name': 'papir.png', 'mimeType': 'image/png', 'buffer': png}); await g.wait_for_selector('#rk-izrez'); await g.wait_for_timeout(250); await mjere('#rk-izrez'); await snimak('1-slika')
        s0 = await ev("document.querySelector('.rki-p img').getBoundingClientRect().width"); await stisni([[150, 350], [210, 420]], [[90, 280], [270, 490]]); assert await ev("document.querySelector('.rki-p img').getBoundingClientRect().width") > s0 * 1.8 and await g.locator('#rk-izrez circle').count() == 0, 'dva prsta uvećavaju, ne crtaju'
        await stisni([[90, 280], [270, 490]], [[150, 350], [210, 420]])
        px = [await ev("(p)=>P(p[0],p[1])", q) for q in RING]
        async def ugao(q, dx=0, dy=0, slikaj=None):
            a = await ev(NA, q); await dodir('touchStart', [[a[0] + dx, a[1] + dy]])
            if slikaj: assert await g.locator('#rk-izrez canvas').is_visible(); await snimak(slikaj)
            await dodir('touchEnd', [])
        assert await g.locator('#rk-izrez .g').is_disabled()
        for i, q in enumerate(px):
            if i != 4: await ugao(q, 12 if i == 2 else 0, 9 if i == 2 else 0, '2-lupa' if i == 1 else None)
        a = await ev(NA, px[2]); await dodir('touchStart', [[a[0] + 12, a[1] + 9]]); await dodir('touchMove', [[a[0] + 5, a[1] + 4]]); await dodir('touchMove', [a]); await dodir('touchEnd', [])
        sr = [(px[3][0] + px[5][0]) / 2, (px[3][1] + px[5][1]) / 2]; a = await ev(NA, sr); c = await ev(NA, px[4]); await dodir('touchStart', [a]); await dodir('touchMove', [c]); await dodir('touchEnd', [])   # dodir na liniju dodaje ugao između
        n = await ev("[...document.querySelectorAll('#rk-izrez circle')].map(c=>[+c.getAttribute('cx'),+c.getAttribute('cy')])"); assert len(n) == 6, n; await ugao([80, 80]); assert await g.locator('#rk-izrez circle').count() == 7; await g.get_by_role('button', name='↶ Vrati').click(); assert await g.locator('#rk-izrez circle').count() == 6
        await mjere('#rk-izrez'); await snimak('3-ocrtano'); await g.locator('#rk-izrez .g').click()

        # 2) Na karti je samo odjel, već u veličini i položaju granice
        await g.wait_for_function("RefKarta.mod()==='por'"); await g.wait_for_timeout(300)
        k = await ev("(()=>{const k=RefKarta.aktivna();return {n:k.izrez.length,o:k.oblik,t:k.tacke.length}})()"); m = await ev(PROMASAJ, RING); print('po obliku:', k, 'najveći promašaj', round(m, 1), 'm'); assert k['n'] == 6 and k['t'] == 0 and k['o'] < .03 and m < 22, (k, m)
        assert await ev("_refOverlay.getElement().style.clipPath.split(',').length") == 6; assert 'po obliku' in await g.inner_text('#rk-hint') and await g.get_attribute('[data-al=papir]', 'aria-pressed') == 'true'
        await mjere('#rk-traka'); await snimak('4-slozeno')
        # 3) Prsti: jedan pomjera, dva uvećavaju; karta stoji, a Vrati vraća korak
        pog = await ev('[map.getCenter().lat,map.getZoom()]'); v0 = await ev(VEL); M = "RefKarta.izPiksela(900,760)"; EKR = "()=>{const p=map.latLngToContainerPoint(RefKarta.izPiksela(900,760));return [p.x,p.y]}"
        c0 = await ev(EKR); await dodir('touchStart', [[120, 300]])
        for d in (20, 40, 60): await dodir('touchMove', [[120 + d, 300 - d / 2]])
        await dodir('touchEnd', [], 150); c1 = await ev(EKR); assert abs(c1[0] - c0[0] - 60) < 2 and abs(c1[1] - c0[1] + 30) < 2, (c0, c1)
        await stisni([[130, 300], [230, 300]], [[80, 300], [280, 300]]); v1 = await ev(VEL); assert abs(v1 / v0 - 2) < .06, v1 / v0; assert await ev('[map.getCenter().lat,map.getZoom()]') == pog, 'karta se ne smije pomjeriti ni zumirati'
        ug = "()=>{const k=RefKarta.aktivna().baza;return Math.atan2(k.b||0,k.k)*180/Math.PI}"; u0 = await ev(ug); await stisni([[100, 300], [260, 300]], [[100, 300], [100 + 160 * math.cos(.5), 300 + 160 * math.sin(.5)]], 10); assert 20 < await ev(ug) - u0 < 27, (u0, await ev(ug))
        await snimak('5-rukom'); assert await ev('RefKarta.aktivna().rucno') is True
        for _ in range(3): await g.click('#rk-vrati'); await g.wait_for_timeout(60)
        assert abs(await ev(VEL) / v0 - 1) < 1e-6 and await ev(PROMASAJ, RING) < 22 and await g.locator('#rk-vrati').is_disabled()
        # 4) Tačke pa opet Veličina: pita, briše tačke, položaj ostaje; Vrati ih vraća
        await g.click('#rk-tacka')
        for i in (0, 2, 4):
            a = await ev("(p)=>{const q=P(p[0],p[1]),e=map.latLngToContainerPoint(RefKarta.izPiksela(q[0],q[1])),r=map.getContainer().getBoundingClientRect();return [e.x+r.left,e.y+r.top]}", RING[i]); c = await ev("(p)=>{const e=map.latLngToContainerPoint(p),r=map.getContainer().getBoundingClientRect();return [e.x+r.left,e.y+r.top]}", RING[i])
            await dodir('touchStart', [a]); await dodir('touchMove', [[c[0] + 7, c[1]]]); await dodir('touchMove', [c]); await dodir('touchEnd', [], 120)
        assert await ev('RefKarta.aktivna().tacke.length') == 3 and await ev(PROMASAJ, RING) < 5, await ev(PROMASAJ, RING)
        await g.click('[data-al=papir]'); await g.wait_for_timeout(150); assert await ev("PIT===1&&RefKarta.aktivna().tacke.length===0") and await ev(PROMASAJ, RING) < 12
        await g.click('#rk-vrati'); assert await ev('RefKarta.aktivna().tacke.length') == 3 and await g.get_attribute('#rk-tacka', 'aria-pressed') == 'true'
        await g.click('[data-al=papir]'); await g.wait_for_timeout(100); await stisni([[130, 300], [230, 300]], [[110, 300], [250, 300]]); v2 = await ev(VEL); await g.click('#rk-gotovo'); await g.wait_for_timeout(250)
        assert 'namještena · tačnost se ne zna' in await g.inner_text('.rk-k em') and await ev("map.touchZoom.enabled()&&map.dragging.enabled()"); await mjere('#refkarta-modal'); await snimak('6-lista')
        # 5) Ručna veličina i ocrtan odjel ostaju poslije ponovnog pokretanja i kad se Poravnaj opet otvori; idu i kolegi
        await g.wait_for_timeout(300); await g.reload(); await spremno(); await g.wait_for_function("document.querySelector('.rk-slika')"); await ev("RefKarta.poravnaj(RefKarta.karte()[0].id)"); await g.wait_for_timeout(400)
        assert abs(await ev(VEL) / v2 - 1) < 1e-6 and await ev("RefKarta.aktivna().izrez.length===6&&_refOverlay.getElement().style.clipPath!==''")
        await ev("RefKarta.kraj(true);podaciPosalji=async(...a)=>{window.PAK=a;return true};_dlgActions=async()=>2;RefKarta.vise(RefKarta.karte()[0].id)"); await g.wait_for_function('window.PAK')
        assert await ev("RefKarta.izKml(PAK[2],'Edin')") and await ev("RefKarta.karte().length===2&&RefKarta.aktivna().izrez.length===6"); assert abs(await ev(VEL) / v2 - 1) < 1e-3
        # drugi izbor: cijela slika vraća cijeli papir; X ne mijenja ništa
        await ev("RefKarta.poravnaj(RefKarta.aktivna().id)"); await g.wait_for_timeout(300); await g.get_by_role('button', name='✂ Odjel').click(); await g.wait_for_selector('#rk-izrez'); assert await g.locator('#rk-izrez circle').count() == 6
        await g.keyboard.press('Escape'); assert await ev("!document.getElementById('rk-izrez')&&RefKarta.mod()==='por'&&RefKarta.aktivna().izrez.length===6")
        await g.get_by_role('button', name='✂ Odjel').click(); await g.get_by_role('button', name='Cijela slika').click(); await g.wait_for_timeout(200); assert await ev("RefKarta.aktivna().izrez===null&&_refOverlay.getElement().style.clipPath===''")
        # 6) Tuđi oblik: kaže da ne liči, ne laže da je složen
        await g.get_by_role('button', name='✂ Odjel').click(); await g.wait_for_selector('#rk-izrez')
        for q in ([100, 100], [1400, 100], [1400, 400], [100, 400]): await ugao(q)
        await g.locator('#rk-izrez .g').click(); await g.wait_for_timeout(250); assert await ev("T.some(t=>/ne liči/.test(t))") and 'po obliku' not in await g.inner_text('#rk-hint')
        await ev('RefKarta.kraj(true)')
        # 7) Dnevni mod 320 px i računar: točkić uvećava papir oko miša, Shift okreće, karta stoji
        K = """(s)=>{const L=c=>{const a=c.match(/[\\d.]+/g).slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]};return [...document.querySelectorAll(s)].filter(e=>e.offsetHeight&&e.textContent.trim()&&!e.disabled).map(e=>{let b=e,c;do{c=getComputedStyle(b).backgroundColor;b=b.parentElement}while(b&&/, 0\\)|transparent/.test(c));const x=L(getComputedStyle(e).color),y=L(c);return [e.textContent.slice(0,20),(Math.max(x,y)+.05)/(Math.min(x,y)+.05)]}).filter(v=>v[1]<4.5)}"""
        await g.set_viewport_size({'width': 320, 'height': 600}); await ev("document.documentElement.dataset.fieldTheme='day';map.invalidateSize();RefKarta.poravnaj(RefKarta.aktivna().id)"); await g.wait_for_timeout(300); await mjere('#rk-traka'); assert await ev(K, '#rk-traka :is(button,b,p)') == []; await snimak('7-320')
        await g.get_by_role('button', name='✂ Odjel').click(); await g.wait_for_timeout(200); await mjere('#rk-izrez'); assert await ev(K, '#rk-izrez :is(button,b,p,span)') == []; await snimak('8-320'); await g.keyboard.press('Escape')
        await cdp.send('Emulation.setTouchEmulationEnabled', {'enabled': False}); await g.set_viewport_size({'width': 1300, 'height': 800}); await ev('()=>{map.invalidateSize()}'); await g.wait_for_timeout(300)
        z = await ev('map.getZoom()'); v0 = await ev(VEL); u0 = await ev(ug); await g.mouse.move(700, 350)
        await g.mouse.wheel(0, -480)   # uz SNIMI probni preglednik javi upola manji pomak
        await g.wait_for_timeout(500); m = [await ev(VEL) / v0, z, await ev('map.getZoom()'), await ev('document.elementFromPoint(700,350).id+"|"+document.elementFromPoint(700,350).className'), await ev('[...document.querySelectorAll("#rk-traka [data-al]")].map(b=>b.ariaPressed).join()')]; assert m[0] > 1.2 and m[1] == m[2], m
        await g.keyboard.down('Shift'); await g.mouse.wheel(0, 120); await g.keyboard.up('Shift'); await g.wait_for_timeout(500); assert .5 < abs(await ev(ug) - u0) < 3
        c0 = await ev(EKR); await g.mouse.down(); await g.mouse.move(760, 390, steps=4); await g.mouse.up(); await g.wait_for_timeout(150); c1 = await ev(EKR); assert abs(c1[0] - c0[0] - 60) < 2 and abs(c1[1] - c0[1] - 40) < 2
        await snimak('9-racunar'); await ev("switchTab('vlake')"); assert await ev("RefKarta.mod()===null&&map.scrollWheelZoom.enabled()")
        assert not err, err; await b.close()
    print('OK ocrtan odjel i veličina papira')


if __name__ == '__main__': asyncio.run(main())
