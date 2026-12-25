"""Snimanje vlake kroz život aplikacije (v6.7.0): GPS je ispravan, a aplikacija se gasi (nova stranica, bez beforeunload), osvježava
i ide u pozadinu dok native servis dalje piše dnevnik. Gleda se i ono što je STVARNO nacrtano na karti, i poslije pokretanja.
Nađeno: crta do korisnika u pauzi (do 450 m ravno), i ugašena aplikacija u 30 s poslije ⊕ nastavlja na matičnoj vlaci.
Više snimaka: python3 zivot-snimanja-670.py <od> <do> [radnje]"""
import asyncio,sys,json,random,math
from pathlib import Path
from playwright.async_api import async_playwright
A,B=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (0,0);OP=sys.argv[3] if len(sys.argv)>3 else ''
g={'__file__':str(Path(__file__).with_name('vlaka-snimanje-615.py')),'__name__':'x'}
exec(Path(g['__file__']).read_text(encoding='utf8').split('async def main')[0],g);U=g['U']
INIT=r"""(()=>{const DN=Date.now.bind(Date);let pom=+(localStorage.getItem('__pom')||0);const D=Date;Date.now=()=>DN()+pom;
 window.__sat=ms=>{pom+=ms;localStorage.setItem('__pom',pom)};let cb=null;const G=navigator.geolocation;G.watchPosition=f=>{cb=f;return 7};G.clearWatch=()=>{cb=null};G.getCurrentPosition=()=>{};
 const J=()=>JSON.parse(localStorage.getItem('__J')||'[]');window.__J=(x)=>{const j=J();j.push(...x);localStorage.setItem('__J',JSON.stringify(j))};
 window.AndroidGps={startRecording(){localStorage.setItem('__J','[]')},stopRecording(){},updateNotification(){},setRecordingActive(){},radiUPozadini(){},hasBatteryOptExemption(){return true},readNativeBuffer(){const j=J();return JSON.stringify({token:'t'+j.length+'_'+(j[0]?.t||0),raw:j.map(x=>JSON.stringify(x)).join('\n')})},ackNativeBuffer(){localStorage.setItem('__J','[]');return true}};
 window.__fiks=(f,ekran)=>{__sat(1000);const t=Date.now();__J([{...f,al:300,sp:null,t}]);if(ekran&&cb){_kret.dobar=t;_kret.zadAkt=t;_kret.akt++;cb({timestamp:t,coords:{latitude:f.la,longitude:f.lo,accuracy:f.ac,altitude:300,speed:null,heading:null}})}};
 window.__crtano=()=>{const o=[];map.eachLayer(l=>{if(l instanceof L.Polyline&&!(l instanceof L.Polygon)&&['vlakeLines','vlakePregled'].includes(l.options.pane)&&l.options.opacity>.05){const p=l.getLatLngs().map(q=>[q.lat,q.lng]);if(p.length>1&&!Array.isArray(p[0][0]))o.push(p)}});return o}})()"""
MY,MX=111139,79080
def dl(P,q,od=0):
    b=1e9
    for i in range(1,len(P)):
        ax,ay=P[i-1];dx,dy=P[i][0]-ax,P[i][1]-ay;l=dx*dx+dy*dy
        f=max(0,min(1,((q[0]-ax)*dx+(q[1]-ay)*dy)/l)) if l else 0
        b=min(b,math.hypot(ax+f*dx-q[0],ay+f*dy-q[1]))
    return b
def lose(linije,put,sta):
    o=[];P=put[::4]+put[-1:]
    for k,l in enumerate(linije):
        l=[((b-16.13)*MX,(a-44.9)*MY) for a,b in l]
        for i in range(1,len(l)):
            d=math.dist(l[i-1],l[i])
            if d<18:continue
            m=max(dl(P,(l[i-1][0]+f/6*(l[i][0]-l[i-1][0]),l[i-1][1]+f/6*(l[i][1]-l[i-1][1]))) for f in range(1,6))
            if m>16:o.append((sta,k,i,round(d),round(m)))
    return o
async def otvori(ctx,err):
    page=await ctx.new_page();page.on('pageerror',lambda e:err.append(str(e)[:200]))
    await page.goto('http://uie.test/',wait_until='commit');await page.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered',timeout=60000);return page
async def snimak(b0,seed,OP=OP):
    r=random.Random(seed);b,page,err=await U.pokreni(b0,{'is_admin':False,'sumarija':'Krupa'},g['LS']);ctx=page.context
    await ctx.add_init_script(INIT);await page.close();page=await otvori(ctx,err);ev=lambda js:page.evaluate(js)
    x=y=0.;a=r.random()*6.28;ex=ey=0.;put=[(0.,0.)];L=[];log=[];snima=False
    async def hod(n,ekran=True,mrtav=False):
        nonlocal x,y,a,ex,ey
        F=[]
        for _ in range(n):
            a+=r.gauss(0,.14);x+=.9*math.cos(a);y+=.9*math.sin(a);put.append((x,y));ex=ex*.97+r.gauss(0,.35);ey=ey*.97+r.gauss(0,.35)
            F.append({'la':44.9+(y+ey)/MY,'lo':16.13+(x+ex)/MX,'ac':4+r.random()*2})
        if mrtav:return F
        await page.evaluate("async([F,e])=>{for(const f of F){__fiks(f,e);await 0}}",[F,ekran])
    async def gledaj(sta):
        for q in lose(await ev('__crtano()'),put,sta):L.append(q)
    await ev("switchTab('karta')");await page.click('#brec');await page.wait_for_timeout(120)
    await hod(20)
    for k in range(9):
        op=r.choice(OP.split(',')) if OP else r.choice(['ubij','ubij','osvjezi','ekran','ekran','krak','nazad','pauza','tab','hod'])
        log.append(op)
        await hod(r.randint(15,60))
        if op=='ubij':
            await page.close(run_before_unload=False);F=await hod(r.choice([8,30,90,240]),mrtav=True)
            page=await ctx.new_page();page.on('pageerror',lambda e:err.append(str(e)[:200]))
            await page.add_init_script("if(!window.__dod){window.__dod=1;const F="+json.dumps(F)+";if(!sessionStorage.getItem('__d')){sessionStorage.setItem('__d','1');F.forEach(f=>{__sat(1000);__J([{...f,al:300,sp:null,t:Date.now()}])})}}")
            await page.goto('http://uie.test/',wait_until='commit');await page.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered',timeout=60000)
            try:
                await page.wait_for_selector('#dlg-ok',state='visible',timeout=6000);await page.click('#dlg-ok');await page.wait_for_function('recOn&&!_crashCheck._busy',timeout=8000)
            except Exception:log.append('NIJE-NASTAVLJENO');break
            await page.wait_for_timeout(100);await ev("switchTab('karta')")
        elif op=='osvjezi':
            await page.reload();await page.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered',timeout=60000)
            try:
                await page.wait_for_selector('#dlg-ok',state='visible',timeout=6000);await page.click('#dlg-ok');await page.wait_for_function('recOn&&!_crashCheck._busy',timeout=8000)
            except Exception:log.append('NIJE-NASTAVLJENO');break
            await page.wait_for_timeout(100);await ev("switchTab('karta')")
        elif op=='ekran':
            await ev("Object.defineProperty(document,'hidden',{value:true,configurable:true})");await hod(r.randint(20,300),False)
            await ev("(async()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'));await _drainNativeGpsBuffer();while(_drainNativeGpsBuffer._busy)await new Promise(r=>setTimeout(r,20))})()")
        elif op in('krak','nazad'):
            await ev("(i=>{const e=document.getElementById(i);if(e&&e.offsetParent)e.click()})('%s')"%('ab-nazad' if op=='nazad' else r.choice(['ab-krak-l','ab-krak-d'])))
            if op=='nazad' and r.random()<.7:await ev("recPaused&&toggleRecPause(true)")
        elif op=='pauza':
            await ev("document.getElementById('ab-pauza')?.click()");await hod(8);await ev("recPaused&&toggleRecPause(true)")
        elif op=='tab':await ev("switchTab('vlake')");await hod(20);await ev("switchTab('karta')")
        await hod(6);await gledaj('uživo-'+op)
    st=await ev("(()=>{if(recOn)stopRec();_stodaljIzletiRender();while(_vlNeup.length)_vlNeupKrak(0);return vlake.map(v=>[v.nm,v.pts.map(p=>[p.la,p.lo])])})()")
    await page.wait_for_timeout(300);await gledaj('završeno')
    await page.close();page=await otvori(ctx,err);await page.wait_for_timeout(700)
    st2=await page.evaluate("vlake.map(v=>[v.nm,v.pts.map(p=>[p.la,p.lo])])")
    for q in lose([v[1] for v in st2],put,'poslije pokretanja'):L.append(q)
    for q in lose(await page.evaluate('__crtano()'),put,'nacrtano poslije'):L.append(q)
    duz=sum(math.dist((p[0]*MY,p[1]*MX),(q[0]*MY,q[1]*MX)) for v in st2 for p,q in zip(v[1],v[1][1:]));uk=.9*(len(put)-1)
    ist=[(n,len(p)) for n,p in st]==[(n,len(p)) for n,p in st2]
    await b.close();return seed,L,log,round(100*duz/uk),ist,err
async def main():
    async with async_playwright() as p:
        # 33: „NE SNIMA" pa odbijen ⊕ (prije 251 m ravno; hod dok piše NE SNIMA se od v6.7.1 čuva i ponudi na kraju); 13: aplikacija ugašena odmah poslije prelaska na krak — nastavlja se na kraku
        posao=[(s,OP) for s in range(A,B)] if B else [(2,''),(33,''),(13,'ubij,ubij,ekran,krak,nazad'),(10,'ubij,ubij,ekran,krak,nazad')]
        pad=[]
        for i in range(0,len(posao),2):
            for s,L,log,d,ist,err in await asyncio.gather(*[snimak(p,*q) for q in posao[i:i+2]]):
                print(s,'LOSE' if L else 'ok',str(d)+'%','isto' if ist else 'RAZLIKA',' '.join(log),L[:5],err[:2])
                if L or not ist or err or (not B and not 88<=d<=112):pad.append((s,d,ist,L[:3],err[:2],log))
        assert not pad,pad
        print('zivot-snimanja-670 OK')
asyncio.run(main())
