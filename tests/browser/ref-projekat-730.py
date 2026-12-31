"""Referentna karta ↔ projekat i tab Vlake (v7.3.0): u koji projekat vlake idu, šta ostaje kad se nešto usput promijeni,
i da se na karti ne vidi kao vlaka nešto što u projektu ne postoji. Svaka provjera se izvodi, pa se na kraju javi šta je palo."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
D = Path(__file__).parent; A = runpy.run_path(str(D / 'ref-karta-725.py'), run_name='x'); U = A['U']; RING, MJERE = A['RING'], A['MJERE']
SNIMI = os.environ.get('SNIMI'); SIROK = os.environ.get('SIROK')
SEED = """(r)=>{window.T=[];showToast=t=>T.push(t);_netKvalitet=()=>'nema';window.PIT=[];window.DA=true;_dlgConfirm=async t=>{PIT.push(t);return DA};window.AK=0;_dlgActions=async(t,a)=>{PIT.push(t+'|'+a.map(x=>x.label).join('|'));return AK};window.IME=null;_dlgPrompt=async(q,d)=>{PIT.push(q);return IME??d};
 const u=sbUser.id;_projekti.splice(0,_projekti.length,{id:'P81',odjel:'81',gj:'Gomila',korisnik_id:u,clanovi:[]},{id:'P14',odjel:'14',gj:'Gomila',korisnik_id:u,clanovi:[]});_aktivniProjektId='P81';_applyProjektFields(_projekti[0]);
 _projGranica=p=>p.id==='P81'?r:p.id==='P14'?r.map(q=>[q[0]-.03,q[1]+.02]):null;map.setView([44.898,16.206],15,{animate:false})}"""
KARTA = """async()=>{const R=RefKartaRacun,[X0,Y0]=R.uSvijet(44.908,16.192),c=document.createElement('canvas');c.width=1500;c.height=1400;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1500,1400);const blob=await new Promise(r=>c.toBlob(r,'image/png'));
 const k=await RefKarta.dodaj({w:1500,h:1400,odjel:'81',gj:'Gomila',naziv:'Odjel 81 · Gomila',vis:false,rucno:true,baza:{k:16,b:0,X:X0,Y:Y0}},blob,c);return k.id}"""
NM = "(p)=>vlake.filter(v=>v.projektId===p).map(v=>v.nm).sort()"
RED = "()=>[...document.querySelectorAll('#refkarta-results b')].map(b=>b.textContent.split(' ')[0])"


async def main():
    pao = []
    def ok(t, x, *d):
        if not x: pao.append((t, *d)); print('PAO', t, *d)
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = g.evaluate
        async def spremno():
            await g.wait_for_function("typeof RefKarta!=='undefined'&&document.readyState==='complete'&&_startupRestore._done"); await g.wait_for_timeout(700); await ev(SEED, RING)
            if SIROK: await g.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
        await g.set_viewport_size({'width': 360, 'height': 760}); await g.reload(); await spremno()
        async def snimak(n):
            if SNIMI: await g.wait_for_timeout(200); await g.screenshot(path=f'{SNIMI}/rp-{n}.png')
        kid = await ev(KARTA)
        async def crtaj(ime, tacke):
            """Precrta liniju mišem kroz stvarni alat."""
            await ev("async id=>{if(RefKarta.mod()!=='prst'){if(RefKarta.mod()!=='vlake')await RefKarta.vlake(id);RefKarta.prstom(true)}}", kid); await g.wait_for_timeout(120); await ev("i=>{window.IME=i}", ime)
            q = await ev("t=>t.map(p=>{const r=map.getContainer().getBoundingClientRect(),q=map.latLngToContainerPoint(p);return [r.left+q.x,r.top+q.y]})", tacke)
            await g.mouse.move(*q[0]); await g.mouse.down()
            for z in q[1:]: await g.mouse.move(*z, steps=6); await g.wait_for_timeout(30)
            await g.mouse.up(); await g.wait_for_timeout(250); await ev("()=>{RefKarta.prstom(false);window.IME=null}"); await g.wait_for_timeout(80)
        T4 = [[44.8995, 16.2035], [44.8985, 16.2060], [44.8980, 16.2085]]
        # 1) Linija koja nije dodana: ostaje sačuvana uz kartu, ali se van alata ne crta kao da je vlaka
        await crtaj('T4', T4); ok('linija je u spisku', await ev(RED) == ['T4'], await ev(RED)); m = await ev(MJERE, '#rk-traka'); ok('raspored', not m, m); await snimak('1')
        await ev("RefKarta.kraj(true)"); ok('nedodana linija ne ostaje na karti', await ev("!_refImpGroup||!map.hasLayer(_refImpGroup)")); ok('kaže da nije dodana', await ev("T.some(t=>/nij/.test(t)&&/T4|1 /.test(t))"), await ev('T.slice(-3)'))
        await ev("openRefKartaPanel()"); await g.wait_for_timeout(200); ok('kartica kaže da čeka', '1' in await g.locator('.rk-ra button', has_text='Vlake').inner_text(), await g.locator('.rk-ra').inner_text()); await snimak('2')
        # 2) Preživi ponovno pokretanje
        await g.wait_for_timeout(200); await g.reload(); await spremno(); await ev("async id=>{await RefKarta.otvori();await RefKarta.vlake(id)}", kid); await g.wait_for_timeout(200); ok('preživi pokretanje', await ev(RED) == ['T4'], await ev(RED))
        if await ev(RED) != ['T4']: await crtaj('T4', T4)
        # 3) Dotjerivanje papira: linija ostaje i ide za papirom
        L0 = "()=>{const r=_refDetectedLines[0];return r&&r.latlngs[0]}"; a = await ev(L0)
        await ev("async id=>{await RefKarta.poravnaj(id);const k=RefKarta.aktivna()}", kid); await g.wait_for_timeout(250); await g.mouse.move(180, 330); await g.mouse.down(); await g.mouse.move(220, 330, steps=5); await g.mouse.up(); await g.wait_for_timeout(250)
        await ev("id=>RefKarta.vlake(id)", kid); await g.wait_for_timeout(200); c = await ev(L0); d = c and await ev("([a,b])=>dst(a[0],a[1],b[0],b[1])", [a, c]); px = await ev("dst(...(p=>[p.lat,p.lng])(map.containerPointToLatLng([0,0])),...(p=>[p.lat,p.lng])(map.containerPointToLatLng([40,0])))")
        ok('linija ide za papirom', c and abs(d - px) < px * .15 + 2, d, px)
        if not c: await crtaj('T4', T4)
        # 4) Aktivan drugi odjel: ne smije tiho završiti u njemu
        await ev("()=>{_aktivniProjektId='P14';_applyProjektFields(_projekti[1]);PIT.length=0;T.length=0;AK=null;DA=false}"); await ev("ReferenceVlake.importSelected()"); await g.wait_for_timeout(200)
        t = ' '.join(await ev('PIT')); ok('pita za odjel', '81' in t and '14' in t, t, await ev('T')); ok('odustajanje ne dodaje', await ev(NM, 'P14') == [] and await ev(NM, 'P81') == []); ok('linija ostaje', await ev(RED) == ['T4'], await ev(RED))
        if await ev(RED) != ['T4']: await crtaj('T4', T4)
        await ev("()=>{AK=0;DA=true}"); await ev("ReferenceVlake.importSelected()"); await g.wait_for_timeout(500)
        ok('ide u odjel sa papira', await ev(NM, 'P81') == ['T4'] and await ev(NM, 'P14') == [] and await ev('_aktivniProjektId') == 'P81', await ev(NM, 'P81'), await ev(NM, 'P14'))
        await ev("()=>{_aktivniProjektId='P81'}")
        if not await ev(NM, 'P81'): await crtaj('T4', T4); await ev("ReferenceVlake.importSelected()"); await g.wait_for_timeout(300)
        # 5) Obična potvrda imenuje projekat; krak sa papira se veže na svoju vlaku, i kad je nacrtan od kraja
        await ev('()=>{PIT.length=0}'); u = await ev("()=>{const m=vlake.find(v=>v.nm==='T4').pts,p=m[Math.floor(m.length/2)];return [p.la,p.lo]}"); await crtaj('4.1', [[u[0] + .0025, u[1] + .0014], [u[0] + .0013, u[1] + .0004], [u[0] + .00012, u[1]]]); await crtaj('5', [[44.8960, 16.2040], [44.8955, 16.2080]]); ok('krak je u spisku', 'T4.1' in await ev(RED), await ev(RED), await ev('T.slice(-2)'))
        # T5 se ne bira: ostaje i poslije dodavanja kraka
        await ev("()=>{const r=[...document.querySelectorAll('#refkarta-results .ref-result')].find(e=>/^T5/.test(e.querySelector('b').textContent));r?.querySelector('input').click()}"); await ev('()=>{PIT.length=0}'); await ev("ReferenceVlake.importSelected()"); await g.wait_for_timeout(400)
        ok('potvrda imenuje projekat', 'Odjel 81' in ' '.join(await ev('PIT')), await ev('PIT')); k = await ev("()=>{const v=vlake.find(v=>v.nm==='T4.1'),m=vlake.find(v=>v.nm==='T4');return v&&{br:v.br,kr:v.kr,s:v.strana,j:v.junctionOnParent,r:_duzDoSpoja(m.pts,v.pts[0]).r,boja:v.color===getBojaKraka()}}")
        ok('krak vezan', k and k['br'] == 4 and k['kr'] == 1 and k['s'] == 'L' and k['j'] >= 0 and k['r'] < 1 and k['boja'], k); ok('neizabrana ostaje', await ev(RED) == ['T5'], await ev(RED)); ok('T5 nije dodana', 'T5' not in await ev(NM, 'P81'))
        # 6) Tab Vlake i Projekat vide isto, i poslije ponovnog pokretanja; red za slanje nosi projekat
        q = await ev("_OL.loadQueue().filter(o=>o.type==='upsert_vlaka').map(o=>[o.payload.nm,o.payload.projekt_id]).sort()"); ok('red za slanje', ['T4', 'P81'] in q and all(x[1] == 'P81' for x in q), q)
        await ev("()=>{switchTab('vlake')}"); await g.wait_for_timeout(400); t = await g.locator('#vl').inner_text(); ok('dugme Ref. ne prekriva tab', not await g.locator('#rq').is_visible()); ok('tab Vlake', 'T4' in t and 'T5' not in t, t[:200]); await snimak('3'); ok('odlazak sa karte sklanja nedodano', await ev("!_refImpGroup||!map.hasLayer(_refImpGroup)"))
        await ev("()=>{switchTab('projekat')}"); await g.wait_for_timeout(500); t = await g.locator('#proj-panel').inner_text(); ok('tab Projekat', 'T4.1' in t, t[:300]); await snimak('4')
        await ev("()=>{switchTab('karta')}"); await g.wait_for_timeout(250); ok('dugme Ref. je na karti', await g.locator('#rq').is_visible())
        await g.reload(); await spremno(); await ev("()=>{const r=_OL.load(LOCAL_VLAKE_KEY)||JSON.parse(localStorage.getItem(LOCAL_VLAKE_KEY)||'[]');window.LV=r.map(x=>x.nm).sort()}"); ok('sačuvano na telefonu', await ev('LV') == ['T4', 'T4.1'], await ev('LV'))
        # 7) Pogrešan odjel na kartici: ispravka vraća papir na pravu granicu
        await ev("()=>{switchTab('karta')}"); k2 = await ev("""async(r)=>{const R=RefKartaRacun,[X0,Y0]=R.uSvijet(44.92,16.19);const px=r.map(p=>{const q=R.uSvijet(p[0],p[1]);return [(q[0]-X0)/20,(q[1]-Y0)/20]});const c=document.createElement('canvas');c.width=c.height=1400;c.getContext('2d').fillRect(0,0,9,9);const b=await new Promise(r=>c.toBlob(r));
          const k=await RefKarta.dodaj({w:1400,h:1400,odjel:'14',gj:'Gomila',naziv:'Odjel 14 · Gomila',vis:true,izrez:px},b,c);return k.id}""", RING)
        UD = "([id,r])=>{const k=RefKarta.karte().find(k=>k.id===id);const a=RefKartaRacun.uSvijet(r[0][0],r[0][1]),q=k.izrez[0],h=k.baza;return Math.hypot(h.k*q[0]-(h.b||0)*q[1]+h.X-a[0],(h.b||0)*q[0]+h.k*q[1]+h.Y-a[1])*RefKartaRacun.mPoPx(44.9)}"
        ok('priprema: papir je na odjelu 14', await ev(UD, [k2, RING]) > 1500); await ev("""async id=>{const od=['81','Gomila','Odjel 81 · Gomila'];_dlgPrompt=async()=>od.shift();AK=1;await RefKarta.vise(id)}""", k2); ok('poslije ispravke na odjelu 81', await ev(UD, [k2, RING]) < 30, await ev(UD, [k2, RING]))
        # 8) Karta poslana na server nosi odjel; preuzeta ga ima
        r = await ev("""async id=>{let red=null;const st={upload:async()=>({}),remove:async()=>({})};sb={storage:{from:()=>st},from:()=>({insert:x=>{red=x;return {select:()=>({single:async()=>({data:{id:'S1'}})})}},select(){return this},order(){return this},limit:async()=>({data:[]}),eq(){return this},then(f){f({data:[]})}})};AK=3;await RefKarta.vise(id);return red&&red.control_points[0]}""", k2); ok('server nosi odjel', r and r.get('odjel') == '81' and r.get('gj') == 'Gomila', r)
        # 9) Studio: karta drugog odjela se ne uzima bez pitanja
        await ev("()=>{_aktivniProjektId='P14';_applyProjektFields(_projekti[1]);PIT.length=0;DA=false;_dlgPrompt=async()=>null;vlakeStudioOpen(true)}"); await g.wait_for_timeout(300); await ev("StudioP.pali()"); await g.wait_for_timeout(250); t = ' '.join(await ev('PIT')); ok('Studio pita za odjel', '81' in t and '14' in t and not await ev('StudioP.crta()'), t); await ev("()=>{vlakeStudioClose();DA=true}")
        # 10) Pregledni nalog: vlaka bi mu nestala pri sljedećem pokretanju, pa se ne dodaje
        await ev("()=>{_aktivniProjektId='P81';isReadOnly=()=>true;T.length=0}"); n = await ev('vlake.length'); await ev("async id=>{await RefKarta.vlake(id)}", kid); await ev("ReferenceVlake.importSelected()"); await g.wait_for_timeout(200); ok('pregledni nalog', await ev('vlake.length') == n and await ev("T.some(t=>/Pregledni/.test(t))"), await ev('T'))
        ok('greške u konzoli', not err, err); await b.close()
    assert not pao, f'{len(pao)} palo: ' + ', '.join(x[0] for x in pao)
    print('OK referentna karta i projekat')


if __name__ == '__main__': asyncio.run(main())
