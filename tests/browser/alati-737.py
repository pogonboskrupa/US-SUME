"""v7.3.7: terenski alati — odjava usred snimanja, dijeljenje poslije odjave, Pošta dok nešto stiže, nezavršeno mjerenje,
i nasumičan rad sa tačkama, mjerenjima, tragovima i slikama uz gašenje i odjavu."""
import asyncio, json, random, runpy, sys
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).parent / 'ui-editor.py'), run_name='x'); PROF = {'is_admin': False, 'sumarija': 'Bosanska Krupa'}
POM = """()=>{window.W=ms=>new Promise(r=>setTimeout(r,ms));window.LS=k=>JSON.parse(localStorage.getItem(k)||'[]');
 window.TR=(n,ime)=>_tragRegAdd(Array.from({length:n},(_,i)=>[44.9+i*1e-4,16.21,300,Date.now()-1e6+i*1000,5]),{name:ime});
 window.KM=n=>`<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>${n}</name><LineString><coordinates>16.1,44.9 16.2,44.9</coordinates></LineString></Placemark></Document></kml>`;
 window.STIGNE=(id,n)=>_primljeniSnimiLokalno(_primljeniUcitaj(),id,'kml',n,'k1','Kolega Mujo',Date.now(),KM(n));
 window.SLIKA=async()=>{const c=document.createElement('canvas');c.width=c.height=200;c.getContext('2d').fillRect(0,0,9,9);const b=await new Promise(r=>c.toBlob(r,'image/jpeg'));_fotoSnapPos={la:44.9,lo:16.2,ac:5};await onLocPhotoSelected({files:[new File([b],'a.jpg',{type:'image/jpeg'})],value:''},true);return _locFotos.at(-1).ts};
 window.MJERI=async(mode,n)=>{msrStart();_msrSetMode(mode);for(let i=0;i<n;i++)await _msrAddPoint(L.latLng(44.9+i*1e-3,16.2+(i%3)*1e-3),true)};
 window.STANJE=()=>({tacke:_tacke.map(t=>t.nm),mj:_msrRegistry.map(m=>[m.name,m.pts.length]),trag:_tragRegistry.map(t=>[t.name,t.pts.length]),foto:_locFotos.map(f=>[f.ts,f.opis||''])});
 _msrFetchElev=async()=>300;_dlgConfirm=async()=>true;_dlgActions=async()=>1}"""


async def osvjezi(g):
    await g.reload(wait_until='domcontentloaded'); await g.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered', timeout=60000); await g.wait_for_timeout(1300); await g.evaluate(POM)


async def slucajevi(p):
    b, g, err = await U['pokreni'](p, PROF); await g.evaluate(POM); e = g.evaluate
    r = await e("async()=>{await STIGNE('a1','Prvi');const D=_dlgPrompt;_dlgPrompt=async()=>{await STIGNE('a2','Drugi');return 'Novo'};await _primljeniPreimenuj('a1');_dlgPrompt=D;const L0=_localLayerKml;_localLayerKml=async(...a)=>{const r=await L0(...a);await STIGNE('a3','Treći');return r};await _primljeniNaKarti('a1');_localLayerKml=L0;return _primljeniUcitaj().map(x=>x.naziv+(x.lokalno?'*':'')).sort()}"); assert r == ['Drugi', 'Novo*', 'Treći'], ('pošta izgubila ono što je stiglo', r)
    r = await e("async()=>{const k=_primKljuc(),s=localStorage.getItem(k);localStorage.setItem(k,s.slice(0,-5));await STIGNE('a4','Četvrti');return [_primljeniUcitaj().length,!!localStorage.getItem(k+'_ostecen')]}"); assert r[0] >= 3 and r[1], ('oštećena pošta', r)
    r = await e("async()=>{const a=await SLIKA();await W(5);const b=await SLIKA();await W(200);const t=TR(5,'sa slikom');t.fotos=[{ts:b,la:44.9,lo:16.2}];deleteFoto(a);deleteFoto(b);await W(200);const r=[!!await _kmlcGet('fotofull:'+a),!!await _kmlcGet('fotofull:'+b)];_tragRegDelete(t.id);await W(200);return [...r,!!await _kmlcGet('fotofull:'+b)]}"); assert r == [False, True, False], ('puna slika', r)
    r = await e("async()=>{window.XX=0;_follow.K={ch:null};_followPrimi('K',{uid:'u9',la:44.9,lo:16.2,ime:'<img src=x onerror=XX=1>',boja:'\"/><b>',sid:'s',star:600});const m=_sharedLocMarkers.u9;m.mk.openPopup();await W(300);return [XX,m.mk.getPopup().getContent()]}"); assert r[0] == 0 and '<img' not in r[1] and 'stara 10 min' in r[1], r
    assert await e("async()=>{await MJERI('area',8);return _msrPts.length}") == 8
    await osvjezi(g); assert await e("()=>_msrRegistry.map(m=>m.pts.length)") == [8], 'nezavršeno mjerenje nestalo'; await osvjezi(g); assert await e("()=>_msrRegistry.length") == 1
    r = await e("""async()=>{const P=[];lastP={la:44.9,lo:16.2,ac:5};_shareNoviSid();_shareKodOn=_shareKodReady=true;_shareKod='ABCDEFGHJK';_shareKodChannel={send:m=>{P.push(m.event+':'+m.payload.uid);return Promise.resolve()}};_shareSync();TR(30,'Ponedjeljak');TR(40,'Utorak');
      _tragOn=true;_tragPts=Array.from({length:20},(_,i)=>[44.9+i*1e-4,16.3,300,Date.now()-1e5+i*1000,5]);const A=sbUser.id;await doLogout();const posl=P.length;sbUser={id:'B'};sbProfile={id:'B',ime:'B'};_sendLivePos();await _nativeRecAction('stop');_saveTacke();sbUser=null;return {t:LS(_TRAG_REG_KEY).map(x=>x.name),novo:P.length-posl,stop:P.at(-1)===('loc-stop:'+A),on:[_tragOn,_shareKodOn,_shareLiveOn]}}""")
    assert {'Ponedjeljak', 'Utorak'} <= set(r['t']) and len(r['t']) == 3, ('odjava je obrisala tragove', r); assert r['novo'] == 0 and r['stop'] and not any(r['on']), ('dijeljenje se nastavlja za drugog korisnika', r)
    assert not err, err; await b.close()


async def nasumicno(p, sjeme, koraka):
    g_ = random.Random(sjeme); b, g, err = await U['pokreni'](p, PROF); await g.evaluate(POM); trag = []
    await g.evaluate("localStorage.setItem('proba_profil',localStorage.getItem('tvlake_ol_profile'))")
    for k in range(koraka):
        o = g_.choice(['tacka', 'tacka', 'time', 'tbrisi', 'mj', 'mj', 'mbrisi', 'trag', 'trbrisi', 'foto', 'fopis', 'fbrisi', 'gasi', 'gasi', 'odjava']); n = g_.randrange(1000); trag.append(o)
        if o in ('gasi', 'odjava'):
            prije = await g.evaluate('STANJE()')
            if o == 'odjava': await g.evaluate("async()=>{await doLogout();localStorage.setItem('tvlake_ol_profile',localStorage.getItem('proba_profil'))}")
            await osvjezi(g); posl = await g.evaluate('STANJE()'); assert posl == prije, (sjeme, k, trag[-8:], prije, posl)
        else: await g.evaluate("""async([o,n])=>{const B=a=>a.length?n%a.length:-1,i={time:B(_tacke),tbrisi:B(_tacke),mbrisi:B(_msrRegistry),trbrisi:B(_tragRegistry),fopis:B(_locFotos),fbrisi:B(_locFotos)}[o];if(i===-1)return;
          if(o==='tacka')_createTacka(44.9+n*1e-5,16.2,'T'+n);else if(o==='time'){_dlgPrompt=async()=>'P'+n;await _renameTacka(i)}else if(o==='tbrisi')deleteTacka(i);
          else if(o==='mj'){await MJERI(['area','dist'][n%2],3+n%5);msrStop();document.getElementById('mqm-name').value='M'+n;_mqmSave()}else if(o==='mbrisi')_msrRegDelete(_msrRegistry[i].id);
          else if(o==='trag'){await W(2);TR(3+n%20,'R'+n)}else if(o==='trbrisi')_tragRegDelete(_tragRegistry[i].id);else if(o==='foto')await SLIKA();else if(o==='fopis')_fotoOpisPostavi(_locFotos[i].ts,'o'+n);else deleteFoto(_locFotos[i].ts)}""", [o, n])
    assert not err, err; await b.close()


async def main():
    async with async_playwright() as p:
        if len(sys.argv) > 2:
            for s in range(int(sys.argv[1]), int(sys.argv[2])): await nasumicno(p, s, 30)
            print('OK alati', sys.argv[1:]); return
        await asyncio.gather(slucajevi(p), nasumicno(p, 1, 24), nasumicno(p, 2, 24)); print('OK terenski alati')
asyncio.run(main())
