"""Explorer v6.4.3: kompas i sitan pomak ne tjeraju stalno crtanje, canvas slojevi se ne crtaju na svaki pomak, zastavica cilja;
prozor "Moja lokacija" ima čitka slova u svakom modu donje trake."""
import asyncio,importlib.util
from pathlib import Path
from playwright.async_api import async_playwright
spec=importlib.util.spec_from_file_location('t',Path(__file__).with_name('vlaka-snimanje-615.py'));T=importlib.util.module_from_spec(spec);spec.loader.exec_module(T)
FIX="onP({timestamp:Date.now(),coords:{latitude:LA,longitude:16.13,altitude:510,accuracy:6,speed:1.4,heading:0}})"
async def main():
 async with async_playwright() as p:
  b,pg,err=await T.U.pokreni(p,{'is_admin':False,'sumarija':'Krupa'},T.LS)
  await pg.set_viewport_size({'width':360,'height':760});await pg.evaluate(T.PRIPREMA)
  # 1) Moja lokacija: bez sjene na slovima u svakom modu trake
  await pg.evaluate("()=>{switchTab('karta');gpsOn=true;_toggleLocPopup()}")
  for m in ['teren-traka','proj-mode rec-mode','proj-mode paused-mode','trag-mode','solo-loc','']:
   r=await pg.evaluate("m=>{document.getElementById('action-bar').className=m;return [...document.querySelectorAll('#ab-loc-popup button')].filter(e=>getComputedStyle(e).textShadow!=='none'||[...e.children].some(c=>getComputedStyle(c).textShadow!=='none')).map(e=>e.id||e.className)}",m)
   assert not r,(m,r)
   c=await pg.evaluate("()=>{const e=document.getElementById('abp-prati')||document.querySelector('.abp-prati');e.classList.remove('prati');const s=getComputedStyle(e);return [s.color,s.backgroundColor]}")
   assert c[0]=='rgb(241, 245, 249)' and c[1].startswith('rgba(15, 23, 42'),(m,c)
  await pg.evaluate("()=>{_toggleLocPopup();_updFabVisibility()}")
  # 2) Explorer
  await pg.evaluate("""()=>{map.setView([44.9,16.13],17,{animate:false});const q=[];for(let i=0;i<60;i++)q.push([44.898+i*.0001,16.1302]);window.__l=L.polyline(q,{renderer:_vlakeRenderer,color:'#f00',weight:6}).addTo(map);
   window.__cr=0;_vlakeRenderer.on('update',()=>__cr++);window.__mj=0;const k=map.getContainer(),o=k.getBoundingClientRect.bind(k);k.getBoundingClientRect=()=>{__mj++;return o()};
   _compassHeading=5;_compassLastUpdT=Date.now()+1e6;Explorer.start({la:44.9015,lo:16.1303,name:'Lager L4'});Explorer.setExplorerEnabled(true)}""")
  await pg.evaluate('()=>{'+FIX.replace('LA','44.9')+'}');await pg.wait_for_timeout(2200)
  assert await pg.evaluate("()=>document.getElementById('ex-mode').textContent")=='Lager L4'
  cilj=await pg.evaluate("()=>{const e=document.getElementById('ex-cilj'),r=e.getBoundingClientRect(),p=Explorer.screenPoint([44.9015,16.1303]),k=map.getContainer().getBoundingClientRect();return {h:e.hidden,t:e.textContent,dx:r.left+r.width/2-k.left-p.x,dy:r.bottom-k.top-p.y}}")
  assert not cilj['h'] and cilj['t']=='Lager L4' and abs(cilj['dx'])<3 and abs(cilj['dy'])<3,cilj
  # kompas 40×/s, 2 s: mjerenje rasporeda najviše par puta (ranije pri svakom otkucaju)
  n=await pg.evaluate("()=>new Promise(ok=>{__mj=0;const t=setInterval(()=>{_compassHeading=5+Math.random()*3;_updCompassOnMarker(_compassHeading)},25);setTimeout(()=>{clearInterval(t);ok(__mj)},2000)})")
  assert n<=6,n
  # hod 8 m u 4 fiksa: canvas vlaka se ne crta ispočetka na svaki pomak
  await pg.evaluate('()=>{__cr=0}')
  for i in range(4):
   await pg.evaluate('()=>{'+FIX.replace('LA',str(44.9+.000018*(i+1)))+'}');await pg.wait_for_timeout(700)
  n=await pg.evaluate('()=>__cr');assert n<=1,n
  # vožnja ~200 m: linija ispred mora ostati nacrtana na tačnom mjestu
  for i in range(12):
   await pg.evaluate('()=>{'+FIX.replace('LA',str(44.9001+.00015*(i+1)))+'}');await pg.wait_for_timeout(330)
  await pg.wait_for_timeout(500)
  PIX="""la=>{const r=_vlakeRenderer,c=r._container,b=r._bounds,p=map.latLngToLayerPoint([la,16.1302]).subtract(b.min),k=c.width/b.getSize().x;return {a:c.getContext('2d').getImageData(Math.round(p.x*k),Math.round(p.y*k),1,1).data[3],k}}"""
  for la in (44.9014,44.9022,44.9032):
   x=await pg.evaluate(PIX,la);assert x['a']>150,(la,x)
  # raspored dugmadi
  for w,h in ((360,760),(320,568),(412,915)):
   await pg.set_viewport_size({'width':w,'height':h});await pg.wait_for_timeout(700)
   r=await pg.evaluate("""()=>{const R=i=>{const e=document.getElementById(i),r=e.getBoundingClientRect();return r.width&&r.height?[r.left,r.top,r.right,r.bottom]:null};const a=['explorer-top','ex-alati','ex-fab','action-bar'].map(R),lose=[];
    a.forEach((x,i)=>{if(x&&(x[0]<0||x[2]>innerWidth+.5))lose.push('van '+i);a.forEach((y,j)=>{if(j>i&&x&&y&&x[0]<y[2]-1&&y[0]<x[2]-1&&x[1]<y[3]-1&&y[1]<x[3]-1)lose.push(i+'×'+j)})});return lose}""")
   assert not r,(w,h,r)
  # 3) izlaz vraća običnu kartu
  z=await pg.evaluate("""()=>{Explorer.stop();const r=_vlakeRenderer,n=L.Browser.retina?2:1;const ok=r._container.width===n*r._bounds.getSize().x&&!Object.prototype.hasOwnProperty.call(r,'_update');__cr=0;map.panBy([40,0],{animate:false});return [ok,__cr,document.getElementById('ex-cilj').hidden,getComputedStyle(document.getElementById('ex-alati')).display]}""")
  assert z==[True,1,True,'none'],z
  assert not err,err
  await b.close();print('Explorer 6.4.3: rijetko mjerenje i crtanje, linije na mjestu, zastavica cilja, čitka slova lokacije — OK')
if __name__=='__main__':asyncio.run(main())
