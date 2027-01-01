"""Referentna karta (v7.2.5): karta ostaje na telefonu, poravnanje povlačenjem (prst i miš), greška u metrima,
poređenje crtom, precrtavanje prstom, PDF, slanje kolegi. Papir je nacrtan poznatom perspektivom, pa se poravnanje mjeri."""
import asyncio, base64, json, os, runpy, sys
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).parent / 'ui-editor.py'), run_name='x')
SNIMI = os.environ.get('SNIMI'); SIROK = os.environ.get('SIROK')
RING = [[44.900, 16.200], [44.9030, 16.2060], [44.9010, 16.2130], [44.8950, 16.2120], [44.8930, 16.2050], [44.8960, 16.1995]]
VLAKA = [[44.8945, 16.2040], [44.8965, 16.2060], [44.8980, 16.2085], [44.9005, 16.2100]]
# Papir: odjel slikan ukoso (P: karta → piksel slike), crna granica i plava vlaka T4
PAPIR = """([ring,vl])=>{const R=RefKartaRacun,[X0,Y0]=R.uSvijet(44.904,16.198);window.P=(la,lo)=>{const [X,Y]=R.uSvijet(la,lo),x=(X-X0)/9.5,y=(Y-Y0)/9.5,w=1+x*5e-5+y*9e-5;return [(x+.09*y+130)/w,(y-.07*x+190)/w]};
 const c=document.createElement('canvas');c.width=1500;c.height=1300;const g=c.getContext('2d');g.fillStyle='#f6eed8';g.fillRect(0,0,1500,1300);g.strokeStyle='#d6a56a';g.lineWidth=2;for(let i=0;i<30;i++){g.beginPath();g.moveTo(0,i*46);g.bezierCurveTo(500,i*46+60,900,i*46-60,1500,i*46);g.stroke()}
 const l=(t,z)=>{g.beginPath();t.forEach((p,i)=>{const q=P(p[0],p[1]);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});if(z)g.closePath();g.stroke()};g.strokeStyle='#111';g.lineWidth=7;g.setLineDash([26,12]);l(ring,1);g.setLineDash([]);g.strokeStyle='#1e40af';l(vl);
 g.font='bold 54px Arial';g.fillStyle='#1e40af';const q=P(...vl[1]);g.fillText('T4',q[0]+20,q[1]-20);return c.toDataURL('image/png')}"""
# Koliko metara papir promašuje: svaka tačka granice i vlake sa papira, pa nazad na kartu
PROMASAJ = "(t)=>Math.max(...t.map(p=>{const q=P(p[0],p[1]),b=RefKarta.izPiksela(q[0]*RefKarta.aktivna().w/1500,q[1]*RefKarta.aktivna().h/1300);return dst(p[0],p[1],b[0],b[1])}))"
MJERE = """(s)=>{const e=document.querySelector(s),B=e.getBoundingClientRect(),o=[];if(B.left<-1||B.right>innerWidth+1||B.bottom>innerHeight+1||B.top<0)o.push(['okvir',B.top,B.bottom]);
 e.querySelectorAll('button,summary,select,label,em,small,p,b,span').forEach(b=>{if(!b.offsetParent)return;const r=b.getBoundingClientRect();if(!r.width)return;if(r.left<B.left-1||r.right>B.right+1)o.push(['van',b.textContent.slice(0,25)]);if(b.matches('button,summary')&&(r.height<39.5||b.scrollWidth>b.clientWidth+1))o.push(['dugme',b.textContent.slice(0,25),r.height,b.scrollWidth,b.clientWidth])});return o}"""


async def main():
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = g.evaluate
        SEED = """(r)=>{window.T=[];showToast=t=>T.push(t);_netKvalitet=()=>'nema';window.PIT=[];_dlgPrompt=async(q,d)=>{PIT.push([q,d]);return window.ODG??d};_dlgConfirm=async()=>true;
          _projekti.splice(0,_projekti.length,{id:'P1',odjel:'81',gj:'Gomila',korisnik_id:sbUser.id});_aktivniProjektId='P1';window.RING=r;_projGranica=()=>window.RING;map.setView([44.898,16.206],15,{animate:false})}"""
        async def spremno():
            await g.wait_for_function("typeof RefKarta!=='undefined'&&document.readyState==='complete'"); await g.wait_for_timeout(1500); await g.wait_for_function("typeof RefKarta!=='undefined'&&document.readyState==='complete'"); await ev(SEED, RING)
            if SIROK: await g.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
        await g.set_viewport_size({'width': 360, 'height': 760}); await g.reload(); await spremno()
        async def snimak(n):
            await g.wait_for_timeout(250)
            if SNIMI: await g.screenshot(path=f'{SNIMI}/rk-{n}.png')
        async def mjere(s): m = await ev(MJERE, s); assert not m, (s, m)

        # 1) Prazno, pa slika iz galerije vodi pravo na poravnanje, sa nazivom iz projekta
        await ev('switchTab("karta");openRefKartaPanel()'); await g.wait_for_timeout(300); await mjere('#refkarta-modal'); await snimak('1-prazno')
        assert await g.get_attribute('#refkarta-cam', 'capture') == 'environment'
        png = base64.b64decode((await ev(PAPIR, [RING, VLAKA])).split(',')[1])
        await g.set_input_files('#refkarta-file', {'name': 'papir.png', 'mimeType': 'image/png', 'buffer': png})
        await g.wait_for_selector('#rk-izrez'); await g.get_by_role('button', name='Cijela slika').click()
        await g.wait_for_function("RefKarta.mod()==='por'"); await g.wait_for_timeout(400); await g.click('#rk-tacka')
        assert await ev("RefKarta.aktivna().naziv==='Odjel 81 · Gomila'&&!document.getElementById('refkarta-modal').classList.contains('show')")
        assert await ev("getComputedStyle(document.getElementById('action-bar')).display") == 'none'
        await mjere('#rk-traka'); await snimak('2-pocetak')
        assert await ev(PROMASAJ, RING) > 60, 'papir na početku mora biti pomaknut, inače test ne dokazuje ništa'

        # 2) Povlačenje PRSTOM ugao po ugao; karta miruje, papir ide za prstom, lupa je pored prsta
        cdp = await g.context.new_cdp_session(g); await cdp.send('Emulation.setTouchEmulationEnabled', {'enabled': True, 'maxTouchPoints': 5})
        dodir = lambda t, pts: cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
        EKR = "(p)=>{const r=map.getContainer().getBoundingClientRect(),q=map.latLngToContainerPoint(p);return [r.left+q.x,r.top+q.y]}"
        NAPAPIRU = "(p)=>{const q=P(p[0],p[1]),k=RefKarta.aktivna();return RefKarta.izPiksela(q[0]*k.w/1500,q[1]*k.h/1300)}"
        pogled = await ev('[map.getCenter().lat,map.getCenter().lng,map.getZoom()]')
        async def povuci(i, dx=0, dy=0, slikaj=None):
            a = await ev(EKR, await ev(NAPAPIRU, RING[i])); c = await ev(EKR, RING[i]); c = [c[0] + dx, c[1] + dy]
            await dodir('touchStart', [a])
            for f in (.3, .7, 1, 1): await dodir('touchMove', [[a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f]]); await g.wait_for_timeout(30)
            if slikaj:
                assert await ev("(()=>{const e=document.getElementById('rk-lupa');return !e.hidden&&e.dataset.uhv==='true'})()"), 'lupa i hvatanje ugla'
                await snimak(slikaj)
            await dodir('touchEnd', []); await g.wait_for_timeout(120)
        await povuci(0, 4, -3)          # 5 px pored ugla: mora se uhvatiti za ugao granice
        assert await ev("(r)=>{const t=RefKarta.aktivna().tacke;return t.length===1&&dst(t[0].lat,t[0].lng,r[0],r[1])<.5}", RING[0])
        assert await ev('[map.getCenter().lat,map.getCenter().lng,map.getZoom()]') == pogled, 'karta se ne smije pomjeriti'
        await povuci(3); await povuci(1); r3 = await ev('RefKarta.racun()'); assert r3['greska'] is None and '±' not in await g.inner_text('#rk-gr')
        assert 'Još jedna tačka' in await g.inner_text('#rk-hint')
        await povuci(4, slikaj='3-lupa'); await povuci(2); await povuci(5)
        r = await ev('RefKarta.racun()'); m = await ev(PROMASAJ, RING + VLAKA)
        assert r['tip'] == 'persp' and m < 4 and r['greska'] < 5, (r, m)
        await mjere('#rk-traka'); await snimak('4-gotovo')
        # izabrana tačka se briše, Vrati je vraća
        await dodir('touchStart', [await ev(EKR, RING[2])]); await dodir('touchEnd', []); await g.wait_for_timeout(100)
        await g.click('#rk-tac-obr'); assert await ev('RefKarta.aktivna().tacke.length') == 5
        await g.click('#rk-vrati'); assert await ev('RefKarta.aktivna().tacke.length') == 6
        # loše odvučena tačka se imenuje
        q = await ev(EKR, RING[1]); await dodir('touchStart', [q]); await dodir('touchMove', [[q[0] + 30, q[1] - 34]]); await g.wait_for_timeout(40); await dodir('touchMove', [[q[0] + 30, q[1] - 34]]); await g.wait_for_timeout(40); await dodir('touchEnd', []); await g.wait_for_timeout(150)
        i = await ev('RefKarta.aktivna().tacke.findIndex(t=>t.lat>44.903)'); assert f'tačka {i + 1} ' in await g.inner_text('#rk-hint'), await g.inner_text('#rk-hint')
        await mjere('#rk-traka'); await snimak('5-losa'); await g.click('#rk-vrati')
        # dva prsta pomjeraju i zumiraju kartu, tačka se ne upiše
        n = await ev('RefKarta.aktivna().tacke.length'); z = await ev('map.getZoom()')
        await dodir('touchStart', [[150, 300]]); await dodir('touchStart', [[150, 300], [210, 300]])
        for d in (20, 50, 80, 110): await dodir('touchMove', [[150 - d / 2, 300], [210 + d / 2, 300]]); await g.wait_for_timeout(40)
        await dodir('touchEnd', []); await g.wait_for_timeout(500)
        assert await ev('RefKarta.aktivna().tacke.length') == n and await ev('map.getZoom()') > z, 'dva prsta zumiraju'
        # isključeno dugme Tačka: jedan prst pomjera kartu
        await g.click('[data-al=karta]'); c0 = await ev('map.getCenter().lng'); await dodir('touchStart', [[60, 200]])
        for d in (20, 50, 80): await dodir('touchMove', [[60 + d, 200]]); await g.wait_for_timeout(30)
        await dodir('touchEnd', []); await g.wait_for_timeout(400)
        assert await ev('map.getCenter().lng') < c0 and await ev('RefKarta.aktivna().tacke.length') == n
        await g.click('#rk-gotovo'); await g.wait_for_timeout(250)
        assert '± ' in await g.inner_text('.rk-k em.d') and '6 tačaka' in await g.inner_text('.rk-k em'); await mjere('#refkarta-modal'); await snimak('6-lista')
        assert await ev("getComputedStyle(document.getElementById('action-bar')).display") != 'none' and await ev('map.dragging.enabled()')

        # 3) Poslije ponovnog pokretanja karta je tu, poravnata i prikazana, bez mreže
        await ev('new Promise(r=>setTimeout(r,300))'); await g.reload(); await spremno(); await g.wait_for_function("document.querySelector('.rk-slika')"); await ev(PAPIR, [RING, VLAKA])
        await ev('openRefKartaPanel()'); await g.wait_for_timeout(300); await ev('RefKarta.izaberi(RefKarta.karte()[0].id)')
        assert await ev(PROMASAJ, RING + VLAKA) < 4 and await ev('!!_refOverlay&&map.hasLayer(_refOverlay)')

        # 4) Poređenje: lijevo od crte papir, desno karta (pikseli), crta se vuče, drži da vidiš
        await g.get_by_role('button', name='Uporedi').click(); await g.wait_for_function("RefKarta.mod()==='pored'"); await ev('()=>{map.setView([44.898,16.206],16,{animate:false})}'); await g.wait_for_timeout(300); await mjere('#rk-traka'); await snimak('7-crta')
        PIX = """async([s,x,y])=>{const i=new Image();i.src='data:image/png;base64,'+s;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);let n=0;for(let a=-14;a<15;a++)for(let b=-14;b<15;b++){const d=g.getImageData(x+a,y+b,1,1).data;if(Math.abs(d[0]-246)<14&&Math.abs(d[1]-238)<14&&Math.abs(d[2]-216)<16)n++}return n/841}"""
        async def papir(x, y=330): return await ev(PIX, [base64.b64encode(await g.screenshot(scale='css')).decode(), x, y])
        assert await papir(110) > .5 and await papir(260) < .1, (await papir(110), await papir(260))
        k = await g.locator('#rk-crta').bounding_box(); await dodir('touchStart', [[k['x'] + 24, 380]])
        for x in (220, 280, 330): await dodir('touchMove', [[x, 380]]); await g.wait_for_timeout(20)
        await dodir('touchEnd', []); await g.wait_for_timeout(150); assert await papir(260) > .5, 'papir prati crtu'
        await ev("()=>{map.panBy([-70,0],{animate:false})}"); await g.wait_for_timeout(120); assert await papir(250) > .4 and await ev("Math.abs(document.getElementById('rk-crta').getBoundingClientRect().left+24-330)<3"), 'crta stoji i kad se karta pomjeri'
        await ev("()=>{map.panBy([70,0],{animate:false})}")
        h = await g.locator('#rk-drzi').bounding_box(); await dodir('touchStart', [[h['x'] + 30, h['y'] + 20]]); await g.wait_for_timeout(120); assert await papir(110) < .1; await dodir('touchEnd', []); await g.wait_for_timeout(120); assert await papir(110) > .5
        await g.locator('[data-pn=prov]').click(); await g.wait_for_timeout(150); await mjere('#rk-traka'); assert await ev("map.getPane('refKarte').style.clipPath===''&&+_refOverlay.getElement().style.opacity<1"); await snimak('8-providno')
        await g.locator('label:has(#rk-samo)').click(); await g.wait_for_timeout(200); assert await ev("_refOverlay._obris().length===6")
        await snimak('9-samo'); await g.locator('label:has(#rk-samo)').click(); await g.get_by_role('button', name='Zatvori rad na karti').click()
        # dok se snima: samo crta, traka snimanja ostaje
        await ev('recOn=true'); await ev("RefKarta.pored(RefKarta.karte()[0].id)"); await g.wait_for_timeout(200)
        assert await ev("document.getElementById('rk-traka').hidden&&!document.getElementById('rk-crta').hidden&&!document.body.classList.contains('rk-rad')")
        await ev('RefKarta.kraj(true);recOn=false')

        # 5) Precrtaj prstom → vlaka u projektu, na pravom mjestu; postojeći broj se odbija
        await ev("RefKarta.vlake(RefKarta.karte()[0].id)"); await g.wait_for_function("RefKarta.mod()==='vlake'"); await ev('()=>{map.setView([44.8965,16.2065],15,{animate:false})}'); await g.wait_for_timeout(250); await mjere('#rk-traka'); await snimak('10-vlake')
        await g.get_by_role('button', name='Precrtaj prstom').click(); await mjere('#rk-traka'); await ev("window.ODG='4'")
        t = [await ev(EKR, q) for q in VLAKA]; await dodir('touchStart', [t[0]])
        for a, c in zip(t, t[1:]):
            for f in (.25, .5, .75, 1): await dodir('touchMove', [[a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f]]); await g.wait_for_timeout(18)
        await snimak('11-prst'); await dodir('touchEnd', []); await g.wait_for_timeout(300)
        assert await ev("PIT.at(-1)[1]==='T1'&&_refDetectedLines.length===1&&_refDetectedLines[0].nm==='T4'")
        d = await ev("(v)=>{const L=v.map(([la,lo])=>({la,lo})),r=_refDetectedLines[0],a=calcL(L),b=calcL(r.latlngs.map(([la,lo])=>({la,lo})));return [a,b]}", VLAKA)
        assert abs(d[0] - d[1]) < d[0] * .04, d
        await g.locator('#rk-traka>[data-m=prst] .g').click(); await g.wait_for_timeout(200); assert 'T4 · ' in await g.inner_text('#refkarta-results') and '1 nađena' in await g.inner_text('#rk-n'); await mjere('#rk-traka'); await snimak('12-nadjena')
        await g.locator('#rk-nadji>summary').click(); await g.locator('.rk-napredno>summary').click(); await mjere('#rk-traka'); await snimak('13-nadji')
        await g.click('#refkarta-import-btn'); await g.wait_for_timeout(300)
        assert await ev("(()=>{const v=vlake.find(v=>v.nm==='T4');return v&&v.projektId==='P1'&&v.pts.every(p=>!p.t&&!p.ac&&!p.al)})()"), await ev('T.slice(-3)')
        # Stara vlaka smije imati broj koji je u projektu zauzet; dvije iste na papiru ne smiju.
        assert await ev("(()=>{const d=()=>ReferenceVlake.dodajLiniju('T4',[[44.9,16.2],[44.901,16.201]]);const r=[d(),d()];ReferenceVlake.ukloniZadnju();return r})()") == [True, False]
        await g.keyboard.press('Escape'); assert await ev("RefKarta.mod()===null&&document.getElementById('refkarta-modal').classList.contains('show')")

        # 6) Kolegi: paket stane u Poštu, a kod njega je ista karta, jednom
        await ev("podaciPosalji=async(...a)=>{window.PAK=a;return true};_dlgActions=async()=>2;RefKarta.vise(RefKarta.karte()[0].id)"); await g.wait_for_function('window.PAK')
        assert await ev("PAK[0]==='kml'&&RefKarta.je({naziv:PAK[1]})&&PAK[2].length<2.8e6&&new DOMParser().parseFromString(PAK[2],'text/xml').querySelector('parsererror')===null")
        prije = await ev('RefKarta.racun().H.map(Number)')
        assert await ev("(async()=>{const a=await RefKarta.izKml(PAK[2],'Edin <b>'),b=await RefKarta.izKml(PAK[2],'Edin <b>');return a&&b&&RefKarta.karte().length===2})()"), 'ista poruka se ne uveze dvaput'
        assert await ev("RefKarta.aktivna().od==='Edin <b>'") and await ev(PROMASAJ, RING + VLAKA) < 4
        assert await ev("RefKarta.izKml('<Data name=\"dendro_refkarta\"><value>{&quot;w&quot;:&quot;x&quot;}</value></Data><img src=\"data:image/jpeg;base64,AAAA\"','x')") is False
        await ev('openRefKartaPanel()'); await g.wait_for_timeout(250); assert await g.locator('.rk-k').count() == 2 and await g.locator('.rk-k b b').count() == 0; await mjere('#refkarta-modal'); await snimak('14-dvije')
        # prekidač sklanja kartu, brisanje je trajno
        await g.locator('.rk-k .rk-pr').first.click(); await g.wait_for_timeout(200); assert await g.locator('.rk-slika').count() == 1
        await ev("_dlgActions=async()=>4;RefKarta.vise(RefKarta.karte()[0].id)"); await g.wait_for_timeout(300); assert await ev('RefKarta.karte().length') == 1

        # 7) PDF

        await g.set_input_files('#refkarta-pdf', {'name': 'sken.pdf', 'mimeType': 'application/pdf', 'buffer': PDF}); await g.wait_for_selector('#rk-izrez', timeout=15000); await g.get_by_role('button', name='Cijela slika').click(); await g.wait_for_function("RefKarta.karte().length===2&&RefKarta.mod()==='por'", timeout=15000)
        assert await ev("(()=>{const k=RefKarta.aktivna();return Math.max(k.w,k.h)===2800&&Math.abs(k.w/k.h-1.5)<.01})()"); await ev('RefKarta.kraj(true)')

        # 8) Dnevni mod, 320 px i računar (miš)
        for w, h, tema in ((320, 600, 'day'), (360, 760, 'day')):
            await g.set_viewport_size({'width': w, 'height': h}); await ev(f"document.documentElement.dataset.fieldTheme='{tema}';map.invalidateSize();openRefKartaPanel()"); await g.wait_for_timeout(250); await mjere('#refkarta-modal'); await snimak(f'15-{w}')
            K = """(s)=>{const L=c=>{const a=c.match(/[\\d.]+/g).slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]};return [...document.querySelectorAll(s)].filter(e=>e.offsetHeight&&e.textContent.trim()).map(e=>{let b=e,c;do{c=getComputedStyle(b).backgroundColor;b=b.parentElement}while(b&&/, 0\\)|transparent/.test(c));const x=L(getComputedStyle(e).color),y=L(c);return [e.textContent.slice(0,20),(Math.max(x,y)+.05)/(Math.min(x,y)+.05)]}).filter(v=>v[1]<4.5)}"""
            assert await ev(K, '#refkarta-modal :is(button,b,small,em,p,h4)') == []
            for m in ('poravnaj', 'pored', 'vlake'): await ev(f"RefKarta.{m}(RefKarta.karte().at(-1).id)"); await g.wait_for_timeout(250); await mjere('#rk-traka'); assert await ev(K, '#rk-traka :is(button,b,span,p)') == [], m; await snimak(f'16-{m}-{w}'); await ev('RefKarta.kraj(true)')
        await g.set_viewport_size({'width': 1300, 'height': 800}); await ev("map.invalidateSize();RefKarta.poravnaj(RefKarta.karte().at(-1).id)"); await g.wait_for_timeout(300); await g.click('#rk-tacka')
        n = await ev('RefKarta.aktivna().tacke.length'); q = await ev(EKR, [44.898, 16.206]); await g.mouse.move(*q); await g.mouse.down(); await g.mouse.move(q[0] + 3, q[1] + 2, steps=3); await g.mouse.up(); await g.wait_for_timeout(150)
        assert await ev('RefKarta.aktivna().tacke.length') == n + 1; await snimak('17-racunar'); await g.mouse.move(400, 300); z = await ev('map.getZoom()'); await g.mouse.wheel(0, -300); await g.wait_for_timeout(500); assert await ev('map.getZoom()') > z
        await ev("switchTab('vlake')"); assert await ev("RefKarta.mod()===null&&map.dragging.enabled()"), 'odlazak sa karte završava rad'
        assert not err, err; await b.close()
    print('OK referentna karta')


def _pdf():
    o = [b'<</Type/Catalog/Pages 2 0 R>>', b'<</Type/Pages/Kids[3 0 R]/Count 1>>', b'<</Type/Page/Parent 2 0 R/MediaBox[0 0 600 400]/Contents 4 0 R>>', b'<</Length 34>>stream\n0 0 1 RG 5 w 50 50 m 500 300 l S  \nendstream']
    s, p = b'%PDF-1.4\n', []
    for i, x in enumerate(o): p.append(len(s)); s += b'%d 0 obj' % (i + 1) + x + b'endobj\n'
    x = len(s); s += b'xref\n0 5\n0000000000 65535 f \n' + b''.join(b'%010d 00000 n \n' % v for v in p) + b'trailer<</Size 5/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF' % x
    return s


PDF = _pdf()
if __name__ == '__main__': asyncio.run(main())
