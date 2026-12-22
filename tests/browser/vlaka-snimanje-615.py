"""Snimanje vlake (v6.1.5) nad stvarnim index.html: hod sa GPS šumom, osvježavanje usred snimanja,
oporavak, prazan krak, rez preko krakova, stanje ČEKA GPS / PREBRZO, izbor vlake bez brojčanika."""
import asyncio, importlib.util, json
from pathlib import Path
from playwright.async_api import async_playwright
spec=importlib.util.spec_from_file_location('u',Path(__file__).with_name('ui-editor.py'));U=importlib.util.module_from_spec(spec);spec.loader.exec_module(U)
LS={'tvlake_ol_projekti':json.dumps({'ts':0,'data':[{'id':'p1','korisnik_id':U.UID,'odjel':'105','gj':'G','sumarija':'Krupa','naziv':'105'}]}),'tvlake_akt_proj':'p1','tvlake_batt_hint_ne':'1'}
PRIPREMA=r"""()=>{window.__T=[];const st=showToast;showToast=m=>{__T.push(m);return st(m)};window.__D=[];window.__odg=true;_dlgConfirm=async m=>{__D.push(m);return __odg};
 window.__vib=0;try{Object.defineProperty(navigator,'vibrate',{value:()=>{__vib++;return true},configurable:true})}catch(e){}
 const kx=78850;window.__walk=(put,o={})=>{let r=o.seed||1;const rn=()=>{r=(r*16807)%2147483647;return r/2147483647-.5};let ex=0,ey=0;const w=window.__w=window.__w||{x:0,y:0,t:Date.now()-1200e3};if(o.sad)w.t=Date.now()-3000;
  for(const [X,Y] of put){const d=Math.hypot(X-w.x,Y-w.y),n=Math.max(1,Math.round(d/(o.v||.9))),x0=w.x,y0=w.y;for(let k=1;k<=n;k++){w.x=x0+(X-x0)*k/n;w.y=y0+(Y-y0)*k/n;if(!o.sad)w.t+=1000;ex=ex*.9+rn();ey=ey*.9+rn();const la=44.9+(w.y+ey)/111320,lo=16.13+(w.x+ex)/kx;lastP={la,lo,ac:o.ac||6};_lastGpsFixTime=Date.now();_vlakaProcessGpsPoint(la,lo,o.ac||6,400,o.v||.9,w.t)}}};
 let br=100;window.__nova=()=>{if(recOn)stopRec();const b=++br,v={nm:'T'+b,br:b,kr:0,color:'#f97316',pts:[],projektId:'p1',sbId:null,wpts:[],extraLabels:[]};v.poly=L.polyline([],{color:'#f97316',pane:'vlakeLines',renderer:_vlakeRenderer}).addTo(map);vlake.push(v);actI=vlake.length-1;window.__w=undefined;__T.length=0;__D.length=0;togRec();_gpsStabPending=false;return vlake[vlake.length-1]}}"""
async def main():
    async with async_playwright() as p:
        b,page,err=await U.pokreni(p,{'is_admin':False,'sumarija':'Krupa'},LS)
        await page.evaluate(PRIPREMA)
        ev=lambda js:page.evaluate("async()=>{"+js+"}")
        r=await ev("__nova();stopRec();const a=recOn;const v=__nova();const o=[a,recOn,_gpsStabActive];stopRec();return o")
        assert r[:2]==[False,True],r   # Završi pa odmah Snimi mora početi
        # 1: server i red za slanje ne smiju vratiti stariju verziju vlake koja se snima
        r=await ev("""const v=__nova(),i=vlake.indexOf(v);v.sbId='srv1';v.rev=1;__walk([[0,0],[0,40]]);await sbFlushVlaka(i);__walk([[0,90]]);const a=v.pts.length;
          _applyVlakeRows([{id:'srv1',nm:v.nm,projekt_id:'p1',pts:v.pts.slice(0,3),br:v.br,kr:0,boja:'#f97316',updated_at:'2999',rev:2}]);const b=v.pts.length;stopRec();await new Promise(r=>setTimeout(r,50));
          _applyVlakeRows([{id:'srvX',nm:'T900',projekt_id:'p1',pts:[{la:44.9,lo:16.1},{la:44.91,lo:16.1}],br:900,kr:0,boja:'#fff',updated_at:'2026',rev:1}]);
          _applyVlakeRows([{id:'srvX',nm:'T900',projekt_id:'p1',pts:[{la:44.9,lo:16.1},{la:44.91,lo:16.1},{la:44.92,lo:16.1}],br:900,kr:0,boja:'#fff',updated_at:'2027',rev:2}]);
          return [a,b,vlake.find(x=>x.nm==='T900').pts.length]""")
        assert r[0]==r[1] and r[0]>20 and r[2]==3,r
        # 2+3: oporavak filtrira i nastavlja; star prekid se samo vrati na spisak
        OPO="""const v=__nova();__walk([[0,0],[0,30]]);_crashSaveVlaka(true);const s=JSON.parse(localStorage.getItem(_CRASH_VLAKA_KEY));stopRec();s.ts=Date.now()-STAROST;localStorage.setItem(_CRASH_VLAKA_KEY,JSON.stringify(s));
          let r=1,ex=0,ey=0;const rn=()=>{r=(r*16807)%2147483647;return r/2147483647-.5},raw=[];for(let k=1;k<=300;k++){ex=ex*.8+rn()*4;ey=ey*.8+rn()*4;raw.push(JSON.stringify({t:s.ts+k*1000,la:44.9+(30+k*.5+ey)/111320,lo:16.13+ex/78850,ac:12,al:400,sp:.5}))}
          let dano=false;window.AndroidGps={startRecording(){},stopRecording(){},updateNotification(){},readNativeBuffer(){const o=dano?'':JSON.stringify({token:'t'+STAROST,raw:raw.join('\\n')});dano=true;return o},ackNativeBuffer(){return true}};
          __T.length=0;await _crashCheck();const o={duz:calcL(v.pts),recOn,ista:vlake[actI]===v,ime:vlake.filter(x=>x.nm.startsWith(v.nm)).length,por:__T.join('|'),snimak:!!localStorage.getItem(_CRASH_VLAKA_KEY)};if(recOn){lastP=null}delete window.AndroidGps;return o"""
        r=await ev(OPO.replace('STAROST','400000'))
        assert 165<=r['duz']<=205 and r['recOn'] and r['ista'] and r['ime']==1 and 'nastavljeno' in r['por'] and r['snimak'],r
        await ev("stopRec()")
        r=await ev(OPO.replace('STAROST','20000000'))
        assert 165<=r['duz']<=205 and not r['recOn'] and 'nastavljeno' not in r['por'] and not r['snimak'],r
        # 4: slučajan krak — Nazad ga poništi bez pauze i bez trošenja broja; isto i pri Završi
        r=await ev("""const v=__nova();__walk([[0,0],[0,60]]);noviKrakStrana('L');const nm=vlake[actI].nm,n=vlake.length;vratiSeNaRoditelja();const o={nm,sljed:_nextKrakNm(v.nm,'L'),akt:vlake[actI]===v,pauza:recPaused,n:n-vlake.length};
          __walk([[0,90]]);o.d=Math.round(calcL(v.pts));noviKrakStrana('D');stopRec();o.ostalo=vlake.filter(x=>x.nm.startsWith(v.nm+'.')).length;o.saz=_recZadnja&&vlake[_recZadnja.idx]===v;return o""")
        assert r['sljed']==r['nm'] and r['akt'] and not r['pauza'] and r['n']==1 and 85<=r['d']<=97 and r['ostalo']==0 and r['saz'],r
        # krak sa snimljenim tačkama ostaje, i pauza pri povratku kao i do sada
        r=await ev("const v=__nova();__walk([[0,0],[0,60]]);noviKrakStrana('D');const k=vlake[actI];__walk([[40,70]]);vratiSeNaRoditelja();const p=recPaused;__walk([[0,60]]);toggleRecPause(true);__walk([[0,120]]);stopRec();return [vlake.includes(k),p,Math.round(calcL(v.pts))]")
        assert r[0] and r[1] and 112<=r[2]<=128,r
        # 5: rez preko kraka pita; Odustani ne mijenja ništa; Vrati vraća i spoj kraka
        r=await ev("""const v=__nova();__walk([[0,0],[30,40],[0,80],[30,120]]);noviKrakStrana('L');const k=vlake[actI];__walk([[0,140]]);stopRec();const i=vlake.indexOf(v),n=v.pts.length,j=k.junctionOnParent;__D.length=0;
          __odg=false;await _nastaviOdTacke(i,1);const o={pit:__D[0]||'',nm:k.nm,isto:v.pts.length===n&&!recOn};__odg=true;await _nastaviOdTacke(i,1);o.skr=v.pts.length;o.rec=recOn;_nastaviVrati();o.vr=v.pts.length===n&&k.junctionOnParent===j;stopRec();return o""")
        assert r['nm'] in r['pit'] and r['isto'] and r['skr']==2 and r['rec'] and r['vr'],r
        # 6: traka kaže istinu
        ST="const s=()=>[...document.querySelectorAll('#rec-banner .rec-stanje span:not(.rdot)')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.textContent).join();"
        r=await ev(ST+"""const v=__nova();__walk([[0,0],[0,40]],{sad:1});const o=[s()];__vib=0;__walk([[0,43]],{sad:1,ac:20});__walk([[0,60]],{sad:1,ac:20});o.push(s(),__vib);__walk([[0,64]],{sad:1});o.push(s());
          __walk([[0,90]],{sad:1,v:3});o.push(s());toggleRecPause();o.push(s());toggleRecPause(true);__walk([[0,96]],{sad:1});o.push(s(),document.getElementById('rec-stats').textContent);
          await new Promise(r=>setTimeout(r,400));const m=document.querySelector('.leaflet-control-scale')?.getBoundingClientRect(),b=document.getElementById('rec-banner').getBoundingClientRect();o.push(!m||m.bottom<=b.top+1);__T.length=0;stopRec();await new Promise(r=>setTimeout(r,60));o.push(__T.join('|'));return o""")
        assert r[:2]==['SNIMA','ČEKA GPS'] and r[2]==1 and r[3:7]==['SNIMA','PREBRZO','PAUZA','SNIMA'],r
        assert r[7].endswith('m') and 'tač' not in r[7] and r[8] and 'sačuvana · ' in r[9] and 'Server' not in r[9],r
        # izbor vlake: brojčanik tek na dodir polja
        await ev("_openVlakaPicker()");await page.wait_for_timeout(500)
        assert not await page.locator('#vpick-keyboard').is_visible() and await page.locator('.vpick-action--new').is_visible()
        await page.locator('#vpick-input').click();assert await page.locator('#vpick-keyboard').is_visible()
        assert not err,err
        await b.close();print('vlaka-snimanje-615 OK')
if __name__=='__main__':asyncio.run(main())
