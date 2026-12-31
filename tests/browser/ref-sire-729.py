"""Referentna karta (v7.2.9): vlake izlaze iz odjela do kamionskog puta, pa se vidi i papir oko ocrtanog odjela,
može se ocrtati i šire područje, a prepoznavanje vlaka ne siječe vlaku na granici odjela."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
D = Path(__file__).parent; A = runpy.run_path(str(D / 'ref-karta-725.py'), run_name='x'); U = A['U']; RING, MJERE = A['RING'], A['MJERE']
SNIMI = os.environ.get('SNIMI'); SIROK = os.environ.get('SIROK')
# Vlaka T7 kreće u odjelu i izlazi preko istočne granice do puta, oko 330 m van odjela; T9 je cijela u susjednom odjelu
T7 = [[44.8975, 16.2050], [44.8985, 16.2090], [44.8982, 16.2125], [44.8990, 16.2165]]; T9 = [[44.9050, 16.2100], [44.9052, 16.2160]]
KARTA = """async([ring,t7,t9])=>{const R=RefKartaRacun,[X0,Y0]=R.uSvijet(44.908,16.192),K=16;window.PX=(la,lo)=>{const [X,Y]=R.uSvijet(la,lo);return [(X-X0)/K,(Y-Y0)/K]};
 const c=document.createElement('canvas');c.width=1500;c.height=1400;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1500,1400);const l=(t,z,d)=>{g.lineWidth=d;g.beginPath();t.forEach((p,i)=>{const q=PX(...p);i?g.lineTo(...q):g.moveTo(...q)});if(z)g.closePath();g.stroke()};
 g.strokeStyle='#111';g.setLineDash([26,12]);l(ring,1,6);g.setLineDash([]);l(t7,0,5);l(t9,0,5);const blob=await new Promise(r=>c.toBlob(r,'image/png'));
 const k=await RefKarta.dodaj({w:1500,h:1400,odjel:'81',gj:'Gomila',naziv:'Odjel 81',vis:false,izrez:ring.map(p=>PX(...p).map(v=>Math.round(v*10)/10))},blob,c);await RefKarta.izaberi(k.id);await RefKarta.spremi(k.id);
 window.VIDI=(la,lo)=>{const e=document.querySelector('.rk-slika'),r=e.getBoundingClientRect(),m=map.getContainer().getBoundingClientRect(),z=map.latLngToContainerPoint([la,lo]),x=(m.left+z.x-r.left)*e.width/r.width|0,y=(m.top+z.y-r.top)*e.height/r.height|0;return x>=0&&y>=0&&x<e.width&&y<e.height&&e.getContext('2d').getImageData(x,y,1,1).data[3]>200};
 const h=(t,x)=>{const q=PX(...t);return {text:x,confidence:95,x0:q[0]-18,x1:q[0]+18,y0:q[1]-30,y1:q[1]-8}};window.OCR=[h(t7[1],'T7'),h(t9[1],'T9')];return k.oblik}"""


async def main():
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = g.evaluate
        SEED = """(r)=>{window.T=[];showToast=t=>T.push(t);_netKvalitet=()=>'nema';_dlgConfirm=async()=>true;_projekti.splice(0,_projekti.length,{id:'P1',odjel:'81',gj:'Gomila',korisnik_id:sbUser.id});_aktivniProjektId='P1';_projGranica=()=>r;map.setView([44.898,16.208],15,{animate:false})}"""
        async def spremno():
            await g.wait_for_function("typeof RefKarta!=='undefined'&&document.readyState==='complete'&&_startupRestore._done"); await g.wait_for_timeout(700); await ev(SEED, RING)
            if SIROK: await g.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
        await g.set_viewport_size({'width': 360, 'height': 760}); await g.reload(); await spremno()
        async def snimak(n):
            await g.wait_for_timeout(200)
            if SNIMI: await g.screenshot(path=f'{SNIMI}/rs-{n}.png')
        o = await ev(KARTA, [RING, T7, T9]); assert o is not None and o < .02, o; await g.wait_for_timeout(300)
        # 1) Zadano se vidi 200 m oko odjela, ne više; papir je sam u veličini granice
        BLIZU, DALEKO = [44.8975, 16.2142], [44.8990, 16.2172]
        assert await ev('p=>VIDI(...p)', BLIZU) and not await ev('p=>VIDI(...p)', DALEKO); await snimak('1-200m')
        # 2) Izbor: 500 m pokazuje kraj vlake, položaj papira se ne mijenja ni za metar
        MJ = "JSON.stringify([RefKarta.izPiksela(100,100),RefKarta.izPiksela(1400,1300)])"; m0 = await ev(MJ)
        await ev('RefKarta.poravnaj(RefKarta.aktivna().id)'); await g.wait_for_timeout(300)
        async def izrez(): await g.get_by_role('button', name='✂ Izrez').click(); await g.wait_for_selector('#rk-izrez'); await g.wait_for_timeout(120)
        await izrez(); m = await ev(MJERE, '#rk-izrez'); assert not m, m; assert await g.locator('#rk-izrez select').input_value() == '200'; await snimak('2-prozor')
        await g.locator('#rk-izrez select').select_option('500'); await g.locator('#rk-izrez .g').click(); await g.wait_for_timeout(300)
        r = [await ev('p=>VIDI(...p)', DALEKO), await ev(MJ), m0, await ev('p=>{const q=map.latLngToContainerPoint(p);return [q.x,q.y,RefKarta.aktivna().oko]}', DALEKO)]; await snimak('3-500m'); assert r[0] and r[1] == r[2], r
        # 3) Šire područje po volji: papir ostaje namješten, vidi se tačno ocrtano
        await izrez(); await g.get_by_role('button', name='Šire, do puta').click(); assert not await g.locator('#rk-izrez select').is_visible(); m = await ev(MJERE, '#rk-izrez'); assert not m, m
        await g.keyboard.press('Escape'); await ev("""()=>{const o=RefIzrez.otvori;RefIzrez.otvori=async a=>{RefIzrez.otvori=o;const q=[[44.9035,16.198],[44.9035,16.2175],[44.892,16.2175],[44.892,16.198]].map(p=>PX(...p));return {t:q,sirok:true,oko:200}}}""")
        await g.get_by_role('button', name='✂ Izrez').click(); await g.wait_for_timeout(300); assert await ev(MJ) == m0 and await ev('p=>VIDI(...p)', DALEKO) and not await ev('VIDI(44.9045,16.206)') and await ev('RefKarta.aktivna().sirok'); await snimak('4-sire')
        # 4) Nov papir ocrtan odmah šire: ne tvrdi da je složen, veličinu namješta korisnik
        assert await ev("""async()=>{const k=RefKarta.aktivna();k.oblik=null;k.rucno=false;const o=RefIzrez.otvori;RefIzrez.otvori=async()=>{RefIzrez.otvori=o;return {t:k.izrez.map(p=>[p[0]+1,p[1]]),sirok:true,oko:200}};await RefKarta.ocrtaj();return k.oblik===null&&!k.rucno}""")
        assert 'po obliku' not in await g.inner_text('#rk-hint') and 'Izjednači papir' in await g.inner_text('#rk-hint')
        # 5) Prepoznavanje: T7 ide preko granice do kraja, T9 iz susjednog odjela se ne nudi
        await ev("""async(r)=>{RefKarta.kraj(true);const k=RefKarta.aktivna(),o=RefIzrez.otvori;RefIzrez.otvori=async()=>{RefIzrez.otvori=o;return {t:r.map(p=>PX(...p)),sirok:false,oko:500}};await RefKarta.ocrtaj();openRefKartaPanel();
          Object.defineProperty(navigator,'onLine',{get:()=>true,configurable:true});window.AndroidReferenceOcr={recognize:id=>setTimeout(()=>ReferenceVlake.ocrReply({id,words:OCR}),5)}}""", RING)
        await ev("ReferenceVlake.detect({mode:'dark',threshold:128,color:[0,0,0],tolerance:80,join:14,minLength:40,bold:0})"); r = await ev("_refDetectedLines.map(r=>({nm:r.nm,ll:r.latlngs}))"); print([x['nm'] for x in r], await ev("T.slice(-3).join('|')+' '+(document.getElementById('refkarta-detect-status')||{}).textContent"))
        assert [x['nm'] for x in r] == ['T7'], r
        d = await ev("([l,a,b])=>[a,b].map(p=>Math.min(...l.map(q=>dst(q[0],q[1],p[0],p[1]))))", [r[0]['ll'], T7[0], T7[-1]]); assert max(d) < 15, ('kraj vlake do puta', d)
        # 6) Čuva se i ide kolegi
        await ev("podaciPosalji=async(...a)=>{window.PAK=a;return true};_dlgActions=async()=>2;RefKarta.vise(RefKarta.aktivna().id)"); await g.wait_for_function('window.PAK'); await ev("RefKarta.izKml(PAK[2],'Edin')"); assert await ev("RefKarta.karte().length===2&&RefKarta.aktivna().oko===500")
        await g.set_viewport_size({'width': 320, 'height': 600}); await ev("document.documentElement.dataset.fieldTheme='day';map.invalidateSize();RefKarta.poravnaj(RefKarta.aktivna().id)"); await g.wait_for_timeout(300); await izrez(); m = await ev(MJERE, '#rk-izrez'); assert not m, m; assert await ev("document.querySelector('.rki-p').clientHeight") > 260; await snimak('5-320')
        assert not err, err; await b.close()
    print('OK papir oko odjela')


if __name__ == '__main__': asyncio.run(main())
