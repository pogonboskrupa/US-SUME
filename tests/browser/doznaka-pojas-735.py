"""v7.3.5: dopuna poslije ugašenog ekrana i dodir usred nje (vlaka, trag, pojas); pojas pod krošnjama, skok GPS-a,
„Nazad" usred snimanja i obiđena površina poređena sa nezavisnim brojanjem po mreži 1 m."""
import asyncio, runpy
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).parent / 'ui-editor.py'), run_name='x')
DOPUNA = r"""async([vrsta,kad,radnja])=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),N=1800,t0=Date.now()-N*2000;let raw='';
 for(let i=0;i<N;i++)raw+='\n'+JSON.stringify({la:44.9+i*1.8e-5+Math.sin(i/40)*2e-5,lo:16.2,ac:5,al:300,sp:1,t:t0+i*2000,s:t0+i*2000});
 window.AndroidGps={readNativeBuffer(){const r=raw;raw='';return r?JSON.stringify({token:'a',raw:r}):JSON.stringify({token:'',raw:''})},ackNativeBuffer:()=>true,startRecording(){},stopRecording(){},updateNotification(){},hasBatteryOptExemption:()=>true};
 _dlgConfirm=async()=>true;_dlgActions=async()=>null;_kretSudi=()=>null;
 if(vrsta==='vlaka'){const i=_vsdKreiraj('T1',1,0,null,'#f97316',-1);addPt(i,44.9,16.2,300);actI=i;recOn=true;_vlSig=null;_kfReset();_vlSesijaPocetak={[i]:0};_nativeSessionSince.vlaka=t0-1000;}
 if(vrsta==='trag'){_tragPts=[];_tragOn=true;_tragPaused=false;_tragLastT=0;_tragLiveMeta={};_tragLine=null;_nativeSessionSince.trag=t0-1000;try{_tragRetraceReset(0);_tragOtReset()}catch(e){}}
 if(vrsta==='doznaka'){await FieldStore.init();_dozOdjeli=[{id:'d1',name:'G · 1',created_by:sbUser.id}];_dozSelId='d1';_dozGpsOn=true;_dozGpsPts=[];_dozGpsFullPts=[];_dozGpsProjId='d1';_dozGpsUserId=sbUser.id;_dozGpsSessionId=_genUUID();_dozGpsStopping=false;_dozGpsLen=0;await FieldStore.seedSession({id:_dozGpsSessionId,uid:sbUser.id,projId:'d1',len:0,ts:t0-1000},[]);_nativeSessionSince.doznaka=t0-1000;}
 const a=performance.now();let gotovo=0;const p=_drainNativeGpsBuffer().then(()=>{gotovo=Math.round(performance.now()-a)});
 if(kad>=0){await W(kad);if(radnja==='krak')noviKrakStrana('L');else if(vrsta==='vlaka')stopRec();else if(vrsta==='trag')fabSnimTrag();else await dozStopGPS();}
 await p;await W(600);
 const m=vrsta==='vlaka'?_ukupnoVlakeM(vlake):vrsta==='trag'?(_tragRegistry[0]?calcL(_tragRegistry[0].pts.map(q=>({la:q[0],lo:q[1]}))):calcL(_tragPts.map(q=>({la:q[0],lo:q[1]})))):(()=>{const b=FieldStore.view(sbUser.id).sort((x,y)=>x.recorded_at<y.recorded_at?-1:1);return calcL(b.map(q=>({la:q.latitude,lo:q.longitude})))})();
 return {vrsta,kad,radnja,m:Math.round(m),ms:gotovo,snima:[recOn,_tragOn,_dozGpsOn]}}"""
POJAS = r"""async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),M=1/111320,L=M/Math.cos(44.9*Math.PI/180),o={};navigator.geolocation.watchPosition=()=>1;window.T=[];
 await FieldStore.init();const kv=[[0,0],[200,0],[200,120],[120,120],[120,60],[80,60],[80,120],[0,120],[0,0]].map(([x,y])=>[16.2+x*L,44.9+y*M]);   // oblik U: pojas izlazi iz granice i ulazi u nju
 _dozOdjeli=[{id:'d1',name:'G · 1',created_by:sbUser.id,status:'active',known_area_ha:2.16,boundary_geojson:{type:'Polygon',coordinates:[kv]}}];await dozSelectOdjel('d1');
 await _dozStartGPSBegin();let t=Date.now()-7200000;const ide=(x,y,ac)=>_dozProcessGpsPoint(44.9+y*M,16.2+x*L,300,ac||6,1,t+=5000);
 for(let x=-10;x<=210;x+=5)await ide(x,30);o.dobar=_dozGpsPts.length;
 for(let y=31,i=0;y<=90;y+=5)await ide(160,y,28);o.krosnje=_dozGpsPts.length-o.dobar;const l0=_dozGpsLen;
 for(let i=0;i<4;i++)await ide(20+i*4,100);o.skok=Math.round(_dozGpsLen-l0);
 let pita=0;_dlgConfirm=async()=>{pita++;return false};const nz=await dozBackToList();o.nazad=[nz,pita,_dozGpsOn];await dozStopGPS();
 // kolega prolazi isti dio donjeg pojasa i još jedan gore
 const kol=[];let tk=t;for(let x=100;x<=210;x+=5)kol.push([x,36]);_dozTracks.push(...kol.map(([x,y])=>({user_id:'k2',project_id:'d1',latitude:44.9+y*M,longitude:16.2+x*L,recorded_at:new Date(tk+=5000).toISOString()})));
 const P=_dozPokrivenost(_dozOdjeli[0]),pol=_dozPojasPolovina();
 // nezavisno: svaka tačka mreže 1 m, unutar granice i na ≤ pola pojasa od neke dionice
 const ja=_dozTragoviPoKorisniku(),xy=p=>[(p.longitude-16.2)/L,(p.latitude-44.9)/M],dion=a=>{const r=[];for(let i=1;i<a.length;i++){const p=xy(a[i-1]),q=xy(a[i]);if(Math.hypot(p[0]-q[0],p[1]-q[1])<=60)r.push([p,q])}return r},D=Object.fromEntries(Object.entries(ja).map(([u,a])=>[u,dion(a)]));
 const un=(x,y)=>x>0&&x<200&&y>0&&y<120&&!(x>80&&x<120&&y>60),bl=(x,y,d)=>d.some(([p,q])=>{const dx=q[0]-p[0],dy=q[1]-p[1],k=Math.max(0,Math.min(1,((x-p[0])*dx+(y-p[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-p[0]-k*dx,y-p[1]-k*dy)<=pol});
 const br={};let sve=0;for(let x=.5;x<200;x++)for(let y=.5;y<120;y++)if(un(x,y)){let j=0;for(const u in D)if(bl(x,y,D[u])){br[u]=(br[u]||0)+1;j=1}sve+=j}
 o.ha=[P.ukupnoHa,sve/1e4];o.po=Object.keys(D).map(u=>[P.poKorisniku[u],br[u]/1e4]);o.preklop=P.preklopHa;
 const len=_dozTrackLenByUser()[sbUser.id];o.duzina=[Math.round(len),Math.round(D[sbUser.id].reduce((s,[p,q])=>s+Math.hypot(p[0]-q[0],p[1]-q[1]),0))];return o}"""


async def jedan(p, v, k, r=''):
    b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'K'}); x = await g.evaluate(DOPUNA, [v, k, r]); await b.close()
    assert not err, err[:2]; assert x['m'] > 3560, ('dio snimljen s ugašenim ekranom je izgubljen', x); return x


async def pojas(p):
    b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'K'}); o = await g.evaluate(POJAS); await b.close(); assert not err, err[:2]
    assert o['dobar'] == 45 and o['krosnje'] >= 8, ('pod krošnjama se ne snima', o)
    assert o['skok'] <= 13, ('skok GPS-a je ušao u dužinu', o); assert o['nazad'] == [False, 1, True], ('Nazad je prekinuo snimanje', o)
    assert abs(o['duzina'][0] - o['duzina'][1]) <= 3, o
    for a, c in [o['ha'], *o['po']]: assert abs(a - c) <= .03 * c, ('površina', a, c, o)
    assert o['preklop'] > .05, o


async def main():
    async with async_playwright() as p:
        await asyncio.gather(pojas(p), *[jedan(p, *x) for x in [('doznaka', -1), ('vlaka', 60), ('trag', 60), ('doznaka', 200), ('vlaka', 60, 'krak')]])
    print('OK dopuna i pojas')


if __name__ == '__main__': asyncio.run(main())
