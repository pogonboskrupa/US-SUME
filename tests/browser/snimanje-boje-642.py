"""v6.4.2: boje i raspored trake snimanja vlake — L/D/Pauza različiti, natpisi staju, visina ne raste, prozor lokacije širok."""
import asyncio, importlib.util, os
from pathlib import Path
from playwright.async_api import async_playwright
spec=importlib.util.spec_from_file_location('t',Path(__file__).with_name('vlaka-snimanje-615.py'));T=importlib.util.module_from_spec(spec);spec.loader.exec_module(T)
SNIMI=os.environ.get('SNIMI')
MJERI="""()=>{const o={};for(const e of document.querySelectorAll('#action-bar>button,#ab-loc')){const r=e.getBoundingClientRect();if(!r.width)continue;const s=[...e.children].filter(x=>!x.classList.contains('ab-ico')&&x.getBoundingClientRect().width).at(-1);o[e.id]={x:r.x,r:r.right,w:r.width,h:r.height,bg:getComputedStyle(e).backgroundColor,t:s.textContent.trim(),vis:s.scrollWidth-s.clientWidth}}
 o.traka=document.getElementById('action-bar').offsetHeight;o.kart=document.getElementById('rec-banner').offsetHeight;return o}"""
G=0
async def main():
  async with async_playwright() as p:
    b,pg,err=await T.U.pokreni(p,{'is_admin':False,'sumarija':'Krupa'},T.LS)
    await pg.evaluate(T.PRIPREMA);await pg.add_style_tag(content='*{font-family:"DejaVu Sans",Verdana,sans-serif!important}')
    # EDITOR ne smije prefarbati stanja snimanja
    await pg.evaluate("()=>{const s=document.createElement('style');s.textContent=UiEditor.css({donja:{}});document.head.append(s)}")
    ev=lambda j:pg.evaluate("async()=>{"+j+"}")
    async def provjeri(ime,maxkart):
      await pg.wait_for_timeout(350);m=await pg.evaluate(MJERI)
      if SNIMI: await pg.screenshot(path=f'{SNIMI}/{ime}.png')
      W=pg.viewport_size['width'];d=[(k,v) for k,v in m.items() if isinstance(v,dict)]
      assert m['traka']<=63 and m['kart']<=maxkart,(ime,m['traka'],m['kart'])
      los=[(k,v['t'],v['w'],v['vis']) for k,v in d if v['vis']>0]
      if los: print(ime,los)
      global G;G+=len(los)
      for k,v in d: assert v['h']>=44 and v['w']>=41 and v['x']>=0 and v['r']<=W,(ime,k,v)
      z=sorted(d,key=lambda q:q[1]['x']);assert all(a[1]['r']<=c[1]['x']+.5 for a,c in zip(z,z[1:])),(ime,z)
      return m,[k for k,_ in z]
    for tema in ('night','day'):
      await pg.evaluate("t=>{document.documentElement.dataset.fieldTheme=t}",tema)
      for w in (320,360,412):
        n=f'{tema}{w}';await pg.set_viewport_size({'width':w,'height':760})
        await ev("const v=__nova();v.nm='T14';v.br=914;__walk([[0,0],[0,60]]);_updBanner()")
        m,r=await provjeri(n+'-vlaka',84)
        assert r==['ab-krak-l','ab-pauza','ab-krak-d','rec-direction-split','ab-loc'],r
        assert len({m[k]['bg'] for k in r[:4]})==4 and m['ab-krak-l']['bg']=='rgb(45, 212, 191)' and m['ab-krak-d']['bg']=='rgb(109, 40, 217)' and m['ab-pauza']['bg']=='rgb(250, 204, 21)',m
        assert m['ab-pauza']['w']>1.3*m['ab-krak-l']['w'],m
        # prozor lokacije se otvara u punoj širini i tokom snimanja
        await ev("_toggleLocPopup()");await pg.wait_for_timeout(250)
        l=await pg.locator('#ab-loc-popup').bounding_box();assert l['width']>=300 and l['y']>0 and l['x']>=0,l
        await ev("_toggleLocPopup()")
        pz=m['ab-pauza'];await pg.locator('#ab-pauza').click()
        m,r=await provjeri(n+'-pauza',112);k=m['ab-kraj'];assert k['x']>=(pz['x']+pz['r'])/2 and m['ab-pauza']['bg']=='rgb(21, 128, 61)',(pz,k)
        el=await pg.evaluate("([x,y])=>document.elementFromPoint(x,y).closest('button').id",[(pz['x']+pz['r'])/2,735]);assert el=='ab-pauza',el
        await ev("toggleRecPause(true);noviKrakStrana('D');vlake[actI].nm='T14.12';__walk([[40,90]]);_updBanner()")
        m,r=await provjeri(n+'-krak',104);assert r[0]=='ab-nazad' and m['ab-nazad']['t']=='na T14',m
        s=await pg.evaluate("()=>{const r=document.getElementById('rec-parent-row');return [r.dataset.strana,getComputedStyle(r).backgroundColor]}");assert s==['D','rgb(109, 40, 217)'],s
        await ev("stopRec()");await ev("document.querySelectorAll('.rs-sheet,.rs-bg').forEach(e=>e.style.display='none')")
    c=await ev("_openVlakaPicker();await new Promise(r=>setTimeout(r,300));return ['l','d'].map(x=>getComputedStyle(document.querySelector('.vpick-krak--'+x)).backgroundColor)");assert c==['rgb(45, 212, 191)','rgb(109, 40, 217)'],c
    assert not err and not G,(err,'odsječeni natpisi',G)
    await b.close();print('snimanje-boje-642 OK')
asyncio.run(main())
