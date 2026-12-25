"""Debug (v6.4.6): snimak vlake kaže zašto dio nije upisan, prikaz na karti, prekinuto snimanje, proba snimanja,
greška se pamti i poslije ponovnog otvaranja — stvarni index, stvarni put GPS fiksa."""
import asyncio,importlib.util,json,os
from pathlib import Path
from playwright.async_api import async_playwright
def mod(n):
 s=importlib.util.spec_from_file_location(n.replace('-','_'),Path(__file__).with_name(n));m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
V=mod('vlaka-snimanje-615.py');U=V.U;OUT=os.environ.get('SNIMI')
async def main():
 async with async_playwright() as p:
  b,page,err=await U.pokreni(p,{'is_admin':True,'sumarija':'Krupa'},V.LS);await page.evaluate(V.PRIPREMA)
  ev=lambda js:page.evaluate("async()=>{"+js+"}")
  # 1: hod sa 60 m slabog signala i pauzom; geometrija vlake ostaje kakva bi bila i bez bilježenja
  r=await ev("""const hod=()=>{const v=__nova();__walk([[0,0],[0,80]]);__walk([[0,140]],{ac:45});__walk([[0,220]]);toggleRecPause(true);toggleRecPause(true);__walk([[0,260]]);const j=JSON.stringify(v.pts.map(p=>[p.la,p.lo]));return [v,j]};
   __w={x:0,y:0,t:Date.now()-1200e3};const a=hod();stopRec();DebugSnimak.ukljuci(false);__w={x:0,y:0,t:Date.now()-1200e3};const b=hod();stopRec();DebugSnimak.ukljuci(true);
   const T=DebugSnimak._t;await T.spreman();const S=await T.sesije(),F=await T.fiksovi(S[0].id),po={};F.forEach(f=>po[f[6]]=(po[f[6]]||0)+1);
   return {isto:a[1]===b[1],n:S.length,nm:S[0].nm===a[0].nm,kraj:!!S[0].kraj,vl:S[0].vlake,po,dog:S[0].dog.map(x=>x[1]),tek:!!T.tek.vlaka}""")
  assert r['isto'] and r['n']==1 and r['nm'] and r['kraj'] and not r['tek'],r
  assert r['po']['ok']>40 and r['po'].get('gps',0)>5 and r['dog'][:2]==['pauza','nastavak'] and r['vl'][0]['m']>150,r
  # 2: prikaz — nalaz, na kartu, zatvaranje
  await ev("switchTab('debug');DebugProvjere.tab('snimanje')");await page.wait_for_selector('#snimanje-card .dsn')
  t=await page.locator('#snimanje-card').inner_text();assert 'Hod bez upisa' in t and 'slaba tačnost' in t and 'Proba snimanja' in t,t
  # kartice staju i uz širi font telefona
  await page.add_style_tag(content=".dbt button{font-family:'DejaVu Sans',Verdana,sans-serif!important}")
  for tema in ('night','day'):
   for w in (360,390):
    await page.set_viewport_size({'width':w,'height':780});await page.evaluate("t=>{document.documentElement.dataset.fieldTheme=t}",tema);await page.wait_for_timeout(150)
    m=await page.evaluate("()=>{const c=document.getElementById('debug-panel');return [c.scrollWidth-c.clientWidth,Math.min(...[...c.querySelectorAll('.dbt button,.dbt-r,#snimanje-card button,#snimanje-card summary')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect().height)),[...c.querySelectorAll('.dbt button')].filter(e=>e.scrollWidth>e.clientWidth).map(e=>e.textContent)]}")
    assert m[0]<=0 and m[1]>=43.5 and not m[2],(tema,w,m)
    if OUT:await page.screenshot(path=f'{OUT}/dsn-{tema}-{w}.png')
  await page.locator('#snimanje-card .dsn button').first.click();await page.wait_for_selector('#dsn-bar');await page.wait_for_timeout(300)
  if OUT:await page.screenshot(path=f'{OUT}/dsn-karta.png')
  n=await page.evaluate("[_activeTab,document.querySelectorAll('.leaflet-dsn-pane canvas').length]");assert n[0]=='karta',n
  await page.click('#dsn-bar button');k=await page.evaluate("[!!document.getElementById('dsn-bar'),document.querySelectorAll('.leaflet-dsn-pane canvas').length]");assert not k[0] and k[1]==n[1]-1,(n,k)
  # 3: greška tokom snimanja ima mjesto u kodu i ono što se dešavalo prije nje
  await ev("const v=__nova();__walk([[0,0],[0,30]]);showToast('proba poruke');const o=_updBl2;setTimeout(()=>{(function pukla(){null.x})()},0);await new Promise(r=>setTimeout(r,50));")
  g=(await page.evaluate("DebugZapis.ucitaj()"))[0];assert "reading 'x'" in g['m'] and g['snima'] and any('proba poruke' in k[1] for k in g['prije']),g
  # 4: aplikacija ugašena usred snimanja → poslije otvaranja to piše; greška je i dalje tu
  await ev("DebugSnimak._t.tek.vlaka.t=0;__walk([[0,60]]);await DebugSnimak._t.spreman();localStorage.removeItem(_CRASH_VLAKA_KEY)")
  await page.reload();await page.wait_for_function("typeof DebugSnimak!=='undefined'&&typeof _appEntered!=='undefined'&&_appEntered");await page.wait_for_timeout(500)
  z=await ev("const z=await DebugSnimak.zadnje();return [z.o.nalazi[0],DebugZapis.ucitaj().length]");assert z[0][0]=='kvar' and 'ugašena usred snimanja' in z[0][1] and z[1]==1,z
  # 5: proba snimanja sa lažnim servisom koji stane; ništa ne ostaje iza nje
  r=await ev("""const n=vlake.length;let st=0;const raw=[];window.AndroidGps={startRecording(){st++},stopRecording(){st--},updateNotification(){},readNativeBuffer:()=>JSON.stringify({token:'p',raw:raw.join('\\n')}),ackNativeBuffer:()=>true,hasBatteryOptExemption:()=>true};
   DebugSnimak.probaPocni();const t=Date.now();for(let i=0;i<30;i++)raw.push(JSON.stringify({t:t+i*1000,la:44.9,lo:16,ac:5}));const u=st;const D=Date.now;Date.now=()=>D()+90e3;DebugSnimak.probaKraj();Date.now=D;
   switchTab('debug');DebugProvjere.tab('snimanje');await new Promise(r=>setTimeout(r,300));return {u,st,n:vlake.length===n,j:localStorage.getItem('tvlake_native_journal'),p:localStorage.getItem('tvlake_dsn_proba'),t:document.getElementById('dsn-proba').innerText}""")
  assert r['u']==1 and r['st']==0 and r['n'] and r['j'] is None and r['p'] is None and 'Pozadinski servis je stao na' in r['t'],r
  # 6: jedan izvještaj sadrži sve
  t=await page.evaluate("DebugProvjere.tekst()")
  for x in ('══ GREŠKE',"reading 'x'",'prije toga:','══ SNIMANJE','ugašena usred snimanja','══ BRZINA'):assert x in t,(x,t[:800])
  # 7: trag se bilježi isto; dan sa više od 6 snimanja ostaje cijeli, starija od 3 dana idu
  await page.evaluate(V.PRIPREMA)
  r=await ev("""window.AndroidGps=undefined;for(let i=0;i<7;i++){__nova();__w={x:0,y:0,t:Date.now()-60e3};__walk([[0,0],[0,10]]);stopRec();await new Promise(r=>setTimeout(r,5))}
   _fabSnimTragBegin();for(let i=0;i<20;i++)_addTragPoint(44.9+i*2e-5,16,5,200,1,Date.now()+i*2000);fabSnimTrag();await DebugSnimak._t.spreman();const S=await DebugSnimak._t.sesije(),z=await DebugSnimak.zadnje();return [S.length-6>=2,DebugSnimak.visak([...Array(8)].map((_,i)=>({id:8-i,poc:i>=6?0:9e8})),9e8).map(x=>x.id).reverse(),S[0].tip,z.o.tac>5,(await DebugSnimak._t.fiksovi(S[5].id)).length>0]""")
  assert r==[True,[1,2],'trag',True,True],r
  assert [e for e in err if "reading 'x'" not in str(e)]==[],err
  await b.close();print('debug-snimak OK')
asyncio.run(main())
