"""3D teren (v6.7.3): zum sa dva prsta, točkićem i dvostrukim dodirom ide na mjesto koje korisnik pokaže i ono ostaje pod prstom;
pomjeranje nosi teren, okret ide oko sredine ekrana, kamera ne uđe u brdo."""
import asyncio,mimetypes,os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2]
g={'__file__':str(ROOT/'tests/browser/teren3d.py')};exec((ROOT/'tests/browser/teren3d.py').read_text(encoding='utf8').split('async def main()')[0],g)
OUT=os.environ.get('SNIMI')
JS_KAM='''()=>{const k=JSON.parse(localStorage.getItem('tvlake_t3_kamere')||'{}');return Object.values(k).pop()||null}'''
RASP='''()=>{const s=document.querySelector('#t3d .t3-scena').getBoundingClientRect(),b=[...document.querySelectorAll('#t3d .t3-alati>button')].map(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {id:e.id,x:r.x,y:r.y,r:r.right,b:r.bottom,w:r.width,h:r.height,ok:e.contains(t)}});
return {s:{x:s.x,y:s.y,r:s.right,b:s.bottom,h:s.height},b,nac:[...document.querySelectorAll('#t3d .t3-nacin button')].map(e=>[e.scrollWidth-e.clientWidth,e.getBoundingClientRect().height])}}'''
async def main():
 async with async_playwright() as p:
  br=await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  async def otvori(w,h,dodir=True):
   ctx=await br.new_context(viewport={'width':w,'height':h},has_touch=dodir,is_mobile=dodir);page=await ctx.new_page();err=[];page.on('pageerror',lambda e:err.append(str(e)))
   async def route(r):
    u=r.request.url
    if u=='http://fixture.test/':await r.fulfill(status=200,content_type='text/html',body=g['html'])
    elif 'elevation-tiles-prod/terrarium' in u:
     z,x,y=[int(v) for v in u.split('terrarium/')[1].replace('.png','').split('/')];await r.fulfill(status=200,content_type='image/png',body=teren(z,x,y),headers={'access-control-allow-origin':'*'})
    elif '/tile/' in u:await r.fulfill(status=200,content_type='image/svg+xml',body=g['ex'].tile)
    elif u.startswith('http://fixture.test/static/') and (f:=ROOT/u.split('fixture.test/',1)[1].split('?',1)[0]).is_file():await r.fulfill(status=200,content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream',body=f.read_bytes())
    else:await r.abort()
   await page.route('**/*',route);await page.goto('http://fixture.test/');await page.wait_for_function('!!window.Teren3D')
   await page.evaluate("()=>{lastP={la:44.9,lo:16.0,ac:5};map.setView([44.9,16.0],15,{animate:false});Teren3D.pogledKarte()}")
   await page.wait_for_function("!document.querySelector('#t3d .t3-ctl')?.hidden&&/z\\d/.test(document.getElementById('t3-pstat').textContent)",timeout=25000);await page.wait_for_timeout(500)
   return ctx,page,err
  kes={}
  def teren(z,x,y):
   k=(z,x,y)
   if k not in kes:kes[k]=g['terrarium'](z,x,y)
   return kes[k]
  def provjeri(o,ime,w):
   for b in o['b']:
    assert b['ok'] and b['w']>=44 and b['h']>=44 and b['x']>=0 and b['r']<=w and b['y']>=o['s']['y'] and b['b']<=o['s']['b']+1,(ime,b,o['s'])
   assert all(n[0]<=0 and n[1]>=44 for n in o['nac']),(ime,o['nac'])

  # P = tačka terena pod (x, y) u prozoru; gdje je sada na ekranu
  POM="""()=>{const pr=()=>USFTeren3D._prikaz(),cv=document.querySelector('#t3d canvas');window.__pod=(x,y)=>{const r=cv.getBoundingClientRect();return pr().naTeren(x-r.left,y-r.top)};
   window.__gdje=q=>{const p=pr(),s=p.st,r=cv.getBoundingClientRect(),Y=p.visY(q[0],q[1]);p.crtaj();const m=s.m,v=[q[0],Y,q[1],1],o=[0,0,0,0];for(let i=0;i<4;i++)for(let k=0;k<4;k++)o[i]+=m[k*4+i]*v[k];return [r.left+(o[0]/o[3]+1)/2*r.width,r.top+(1-o[1]/o[3])/2*r.height,s.dist,o[3]]};
   window.__oko=()=>{const p=pr(),s=p.st,b=p.tgt(),c=Math.cos(s.pitch),X=b[0]+s.px+s.dist*c*Math.sin(s.yaw),Z=b[2]+s.pz+s.dist*c*Math.cos(s.yaw);return b[1]+(s.py||0)+s.dist*Math.sin(s.pitch)-p.visY(X,Z)}}"""
  # Prelaz kamere na opterećenoj mašini traje duže: čeka se njegov stvarni kraj, ne vrijeme.
  smiri=lambda page:page.wait_for_function("USFTeren3D._prikaz().mirno()",timeout=20000)
  blizu=lambda g,x,y,t:abs(g[0]-x)<=t and abs(g[1]-y)<=t
  # ── telefon ──
  ctx,page,err=await otvori(390,800);await page.evaluate(POM)
  cdp=await ctx.new_cdp_session(page);tt=lambda ty,pts:cdp.send('Input.dispatchTouchEvent',{'type':ty,'touchPoints':[{'x':a,'y':b,'id':i} for i,(a,b) in enumerate(pts)]})
  mj=await page.evaluate("()=>{const r=document.querySelector('#t3d canvas').getBoundingClientRect();return [r.left,r.top,r.width,r.height]}")
  tac=await page.evaluate("([l,t,w,h])=>{const o=[];for(const [a,b] of [[.25,.42],[.6,.4],[.3,.62],[.58,.6]]){const x=Math.round(l+w*a),y=Math.round(t+h*b),q=__pod(x,y);if(q)o.push([x,y,q])}return o}",mj);assert len(tac)>=3,tac
  async def pinch(x,y,r0,r1,dx=0,dy=0):
   await tt('touchStart',[(x-r0,y),(x+r0,y)])
   for i in range(1,11):
    r=r0+(r1-r0)*i/10;await tt('touchMove',[(x-r+dx*i/10,y+dy*i/10),(x+r+dx*i/10,y+dy*i/10)])
   await tt('touchEnd',[])
  for x,y,q in tac:
   await page.click('#t3-reset');await smiri(page);q=await page.evaluate("([x,y])=>__pod(x,y)",[x,y]);d0=(await page.evaluate("q=>__gdje(q)",q))[2]
   # tri uzastopna širenja prstiju na istom mjestu: mjesto ostaje pod prstima, pogled je mnogo bliži
   for _ in range(3):
    await pinch(x,y,25,75);g1=await page.evaluate("q=>__gdje(q)",q);assert blizu(g1,x,y,14),('mjesto bježi pod prstima',x,y,g1)
   assert g1[2]<d0/8 and await page.evaluate("__oko()")>0,(d0,g1)
   if OUT and (x,y)==tuple(tac[0][:2]):await page.screenshot(path=OUT+'/t3-zum.png')
   # skupljanje vraća; pomjeranje sa dva prsta nosi teren sa sobom
   await pinch(x,y,75,25);await pinch(x,y,50,50,50,40);g2=await page.evaluate("q=>__gdje(q)",q);assert blizu(g2,x+50,y+40,16),('pomjeranje',g2,x,y)
  # dvostruki dodir prilazi mjestu, ne vraća na početak
  await page.click('#t3-reset');await smiri(page);x,y=tac[1][:2];q=await page.evaluate("([x,y])=>__pod(x,y)",[x,y]);d0=(await page.evaluate("q=>__gdje(q)",q))[2]
  # Zauzet telefon: prvi dodir se obrađuje 600 ms, prst je drugi put dodirnuo poslije 100 ms. Vrijedi vrijeme prsta, ne obrade.
  await page.evaluate("()=>addEventListener('pointerup',()=>{const t=performance.now();while(performance.now()-t<600);},{once:true})")
  t0=await page.evaluate('Date.now()/1000')
  for i,(ty,pts) in enumerate((('touchStart',1),('touchEnd',0),('touchStart',1),('touchEnd',0))):
   await cdp.send('Input.dispatchTouchEvent',{'type':ty,'touchPoints':[{'x':x,'y':y,'id':0}] if pts else [],'timestamp':t0+i*.05})
  await smiri(page);g3=await page.evaluate("q=>__gdje(q)",q)
  assert g3[2]<d0/1.8 and blizu(g3,x,y,10) and not await page.locator('#t3-tacka').is_visible(),(d0,g3)
  # „Cijelo područje" i dalje vraća sve
  await page.click('#t3-reset');await smiri(page);k=await page.evaluate("()=>{const s=USFTeren3D._prikaz().st;return [s.px,s.py,s.pz]}");assert max(map(abs,k))<1,k
  assert not err,err;await ctx.close()
  # ── računar: točkić, desni klik, okret ──
  ctx,page,err=await otvori(1366,768,False);await page.evaluate(POM);await page.mouse.move(400,330)
  for x,y in ((380,330),(640,470),(520,300)):
   await page.keyboard.press('r');await smiri(page);q=await page.evaluate("([x,y])=>__pod(x,y)",[x,y]);assert q,(x,y);d0=(await page.evaluate("q=>__gdje(q)",q))[2]
   await page.mouse.move(x,y)
   for _ in range(12):await page.mouse.wheel(0,-120)
   g1=await page.evaluate("q=>__gdje(q)",q);assert g1[2]<d0/5 and blizu(g1,x,y,12) and await page.evaluate("__oko()")>0,(x,y,d0,g1)
   await page.mouse.down(button='right');await page.mouse.move(x+60,y+35,steps=6);await page.mouse.move(x+120,y+70,steps=6);await page.mouse.up(button='right')
   g2=await page.evaluate("q=>__gdje(q)",q);assert blizu(g2,x+120,y+70,14),('desni klik nosi teren',g2)
   # okret ide oko onoga što je u sredini, ne oko sredine područja
   m=await page.evaluate("()=>{const r=document.querySelector('#t3d canvas').getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return [x,y,__pod(x,y)]}")
   if m[2]:
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+90,y,steps=6);await page.mouse.up();g4=await page.evaluate("q=>__gdje(q)",m[2]);assert blizu(g4,m[0],m[1],25),('okret',m,g4)
  # dva brza povlačenja s istog mjesta nisu dvoklik; dvoklik prilazi
  await page.keyboard.press('r');await smiri(page);D="USFTeren3D._prikaz().st.dist";d0=await page.evaluate(D)
  await page.evaluate('''()=>{const cv=document.querySelector('#t3d canvas'),f=(t,x,b)=>cv['on'+t]({type:t,pointerId:1,pointerType:'mouse',button:b,clientX:x,clientY:400,preventDefault(){}});
   for(const b of [2,0]){f('pointerdown',500,b);f('pointermove',515,b);f('pointermove',530,b);f('pointerup',530,b)}}''')
  await smiri(page);d1=await page.evaluate(D);assert abs(d1-d0)<d0*.25,('povlačenje je zumiralo',d0,d1)
  await page.wait_for_timeout(400);await page.mouse.dblclick(500,350);await smiri(page);d2=await page.evaluate(D);assert d2<d1/1.8,('dvoklik',d1,d2)
  if OUT:await page.screenshot(path=OUT+'/t3-zum-racunar.png')
  assert not err,err;await ctx.close()
  await br.close();print('teren3d-zum-673 OK')
asyncio.run(main())
