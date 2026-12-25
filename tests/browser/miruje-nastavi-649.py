"""Teren 23.12.: telefon miruje, a GPS je „snimio” vlaku od 76 m; nastavak vlake/kraka dodirom (v6.4.9)."""
import asyncio, os
from pathlib import Path
from playwright.async_api import async_playwright
g={'__file__':str(Path(__file__).with_name('vlaka-snimanje-615.py')),'__name__':'x'}
exec(Path(g['__file__']).read_text(encoding='utf8').split('async def main')[0],g);U=g['U']
SNIMI=os.environ.get('SNIMI')
JS=r"""()=>{const kx=78850;
 // senzor: 0 = miruje u ruci, 1 = hod; null = uređaj ga nema
 window.__senzor=hod=>{const z=Date.now();if(hod===null){_kret.dobar=0;return}_kret.dobar=z;_kret.zadAkt=hod?z:z-9000;if(hod)_kret.akt++};
 window.__stoji=(seed,hod,o={})=>{let r=seed*777,cx=0,cy=0,t=Date.now()-3600e3;const rn=()=>{r=(r*16807)%2147483647;return r/2147483647-.5};
  for(let k=0;k<180;k++){t+=1000;if(k&&k%25===0){cx=rn()*60;cy=rn()*60}__senzor(hod);const la=44.9+(cy+rn()*2)/111320,lo=16.13+(cx+rn()*2)/kx;o.trag?_addTragPoint(la,lo,12,200,0,t):_vlakaProcessGpsPoint(la,lo,12,200,0,t)}
  return {t,x:cx,y:cy}};
 window.__hodaj=(o,m)=>{for(let k=1;k<=m;k++){o.t+=1000;o.y+=1;__senzor(true);_vlakaProcessGpsPoint(44.9+o.y/111320,16.13+o.x/kx,8,200,1,o.t)}}}"""
async def main():
    async with async_playwright() as p:
        b,page,err=await U.pokreni(p,{'is_admin':False,'sumarija':'Krupa'},g['LS'])
        await page.evaluate(g['PRIPREMA']);await page.evaluate(JS)
        ev=lambda js:page.evaluate("async()=>{"+js+"}")
        # 1: miruje 3 min uz skokove GPS-a — ništa se ne upisuje (prije 57–164 m), sa senzorom i bez njega
        for hod in ('false','null'):
            r=await ev(f"const o=[];for(let s=1;s<=20;s++){{const v=__nova();_gpsStabPending=false;__stoji(s,{hod});stopRec();o.push(Math.round(calcL(v.pts)))}}return o")
            assert max(r)<=(15 if hod=='false' else 70) and sum(r)/len(r)<=25,(hod,r)   # bez senzora se mali skok i hod razlikuju samo dijelom
        # stanje se vidi na traci, a trag se ponaša isto
        r=await ev("__nova();_gpsStabPending=false;__stoji(3,false);_recUpis.br=9;_recUpisPostavi('miruje');const a=getComputedStyle(document.querySelector('.st-miruje')).display;stopRec();return a")
        assert r!='none',r
        r=await ev("const o=[];for(let s=1;s<=20;s++){_tragOn=true;_tragPaused=false;_tragPts=[];_tragLastT=0;_tragLastMoveT=0;_tragBuf=[];_tragRetrace=null;_tragRetraceBaza=0;_tragAccReset();_gpsStabPending=false;_tragLine=L.polyline([]).addTo(map);__stoji(s,false,{trag:1});o.push(_tragPts.length);_tragOn=false}return o")
        assert max(r)==1,r
        # 2: poslije mirovanja kreneš: početak je gdje si stajao, a hod se snimi cijeli
        r=await ev("const o=[];for(let s=1;s<=10;s++){const v=__nova();_gpsStabPending=false;const q=__stoji(s,false);__hodaj(q,60);stopRec();o.push(Math.round(calcL(v.pts)))}return o")
        assert min(r)>=48 and max(r)<=72,r
        # 3: pravi senzor: mirno 7 s = miruje, korak = kretanje
        r=await ev("""recOn=true;_kret.on=false;_kretPokreni();const D=Date.now;let sad=D();Date.now=()=>sad;_kret.zadAkt=sad;_kret.akt=0;const ev=a=>{const e=new Event('devicemotion');e.accelerationIncludingGravity={x:0,y:0,z:9.8+a};window.dispatchEvent(e)};
          for(let i=0;i<400;i++){sad+=20;ev(.2*Math.sin(i))}const a=[_kret.akt,sad-_kret.zadAkt>5000];for(let i=0;i<400;i++){sad+=20;ev(3*Math.sin(i/6))}a.push(_kret.akt,sad-_kret.zadAkt<1500);recOn=false;ev(0);a.push(_kret.on);Date.now=D;return a""")
        assert r[0]==0 and r[1] and r[2]>5 and r[3] and r[4] is False,r
        # 4: dodir na vlaku -> Nastavi / krak; daleko od nje pauza sa uputom
        SEED="""vlake.length=0;recOn=false;actI=null;const st=1/111320;_applyVlakeRows([['T1',1,0,0],['T2',2,0,40]].map(([nm,br,kr,x])=>({nm,br,kr,projekt_id:'p1',korisnik_id:sbUser.id,pts:Array.from({length:11},(_,i)=>({la:44.9+i*10*st,lo:16.13+x/78850}))})));
          switchTab('karta');map.setView([44.9005,16.1303],18,{animate:false});window.__gps=(x,y)=>{lastP={la:44.9+y*st,lo:16.13+x/78850,ac:5};_lastGpsFixTime=Date.now()};window.__tap=(x,y)=>{_lastVlakaClickTs=0;_vpJustOpened=false;map.fire('click',{latlng:L.latLng(44.9+y*st,16.13+x/78850)})};"""
        r=await ev(SEED+"__gps(1,99);__tap(0,50);const t=document.getElementById('vp-nast').innerText;document.querySelector('.vp-n-go').click();await new Promise(r=>setTimeout(r,500));return [t,recOn,recPaused,vlake[actI].nm]")
        assert 'Nastavi T1' in r[0] and 'T1.1' in r[0] and 'T1.2' in r[0] and r[1:]==[True,False,'T1'],r
        # usred snimanja: dodir na T2 ne mijenja vlaku dok ne pritisne; daleko -> pauza
        r=await ev("await new Promise(r=>setTimeout(r,200));__tap(40,50);const a=[vlake[actI].nm,document.getElementById('vlaka-popup').className,getComputedStyle(document.querySelector('.vp-alat')).display];vpNastavi();await new Promise(r=>setTimeout(r,300));return a.concat([vlake[actI].nm,recPaused,_recPauzaMjesto&&_recPauzaMjesto.idx===actI,__T.at(-1),vlake.length])")
        assert r[0]=='T1' and 'snima' in r[1] and r[2]=='none' and r[3]=='T2' and r[4] and r[5] and 'Do T2 je' in r[6] and r[7]==2,r
        # iz pauze nazad na T1 kao krak: snima dalje, T1/T2 netaknute
        r=await ev("__gps(2,60);showVlakaPopup(0,L.latLng(44.9005,16.13));vpNastavi('D');await new Promise(r=>setTimeout(r,60));_vlMjPocni();await new Promise(r=>setTimeout(r,300));const k=vlake[actI],a=[k.nm,recPaused,vlake[_recParentIdx].nm,Math.round(calcL(vlake[0].pts)),Math.round(calcL(vlake[1].pts))];vpNastavi();showVlakaPopup(1,L.latLng(44.9005,16.1305));__gps(41,99);vpNastavi();await new Promise(r=>setTimeout(r,300));a.push(vlake[actI].nm,vlake.some(v=>v.nm==='T1.2'),recPaused);stopRec();return a")
        assert r[:3]==['T1.2',False,'T1'] and abs(r[3]-100)<2 and abs(r[4]-100)<2 and r[5:]==['T2',False,False],r
        # 5: vlastita vlaka se u admin pregledu ne vodi kao vlaka kolege
        r=await ev(SEED+"vlake[0].sbId='a';kolegeVlakeMap={k:{nm:'T1',korisnikId:sbUser.id,sbId:'a',pts:vlake[0].pts,poly:vlake[0].poly,projektId:'p1'},z:{nm:'T9',korisnikId:'drugi',pts:vlake[1].pts,poly:vlake[1].poly,projektId:'p1',ime:'Dino'}};_vlDodir(_vlMoja(kolegeVlakeMap.k),'k',L.latLng(44.9005,16.13));const s=()=>document.getElementById('vp-sub').textContent+'|'+document.getElementById('vp-nast').hidden;const a=s();_vlDodir(_vlMoja(kolegeVlakeMap.z),'z',L.latLng(44.9005,16.13));const c=s();closeVlakaPopup();kolegeVlakeMap={};return [a,c]")
        assert 'kolege' not in r[0] and r[0].endswith('false') and 'kolege' in r[1] and r[1].endswith('false'),r
        # izgled
        for w,tema in ((320,'day'),(360,'night'),(412,'day')):
            await page.set_viewport_size({'width':w,'height':760});await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
            for snima in (0,1):
                r=await ev(SEED+f"__gps(1,87);recOn={'true' if snima else 'false'};if(recOn)actI=1;showVlakaPopup(0,L.latLng(44.9005,16.13));recOn=false;await new Promise(r=>setTimeout(r,400));const e=document.getElementById('vlaka-popup'),q=e.getBoundingClientRect();return [q.height,q.right<=innerWidth&&e.scrollWidth<=e.clientWidth+1,[...e.querySelectorAll('button,b,small')].filter(x=>x.offsetWidth&&x.scrollWidth>x.clientWidth+1&&x.clientWidth).map(x=>x.innerText)]")
                assert r[1] and not r[2] and r[0]<=(200 if snima else 360),(w,snima,r)
                if SNIMI: await page.screenshot(path=f'{SNIMI}-{w}-{snima}.png')
        assert not err,err
        await b.close();print('miruje-nastavi OK')
asyncio.run(main())
