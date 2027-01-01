"""Isto što i ekrani-738, ali nad ekranima punim podataka (korisnici, tematska karta, doznaka sa zonama, Pošta, slike…).
Priprema i spisak ekrana su iz day-all-panels-275. Server jednom potvrđuje sve, a jednom vraća grešku."""
import asyncio, os, re, runpy, sys
from pathlib import Path
E = runpy.run_path(str(Path(__file__).with_name('ekrani-738.py')), run_name='e')
T = Path(__file__).with_name('day-all-panels-275.py')
LAZNI = """(mod)=>{Object.defineProperty(navigator,'onLine',{get:()=>mod!=='bez',configurable:true});const red={id:'11111111-1111-4111-8111-111111111111',odobren:true,is_admin:true,sumarija:'TEST',ime:'A',prezime:'B',nm:'T1',pts:[]};
 const odg=(k,t)=>mod==='greska'?{data:null,error:{code:'42501',message:'odbijeno'}}:{data:t==='rpc'?(window.__rpc?.[k]??[]):k==='single'?red:[],error:null,count:0};
 const q=()=>{let s='';const p=new Proxy(function(){},{get(_,k){if(k==='then')return (a,b)=>Promise.resolve(odg(s)).then(a,b);return ()=>{if(k==='single'||k==='maybeSingle')s='single';return p}}});return p};
 const kan=()=>{const c={on:()=>c,subscribe:f=>{setTimeout(()=>f?.('SUBSCRIBED'),0);return c},send:async()=>'ok',unsubscribe(){},track(){},state:'joined',topic:'x'};return c};
 sb={from:()=>q(),rpc:(k)=>{const r=Promise.resolve(odg(k,'rpc'));r.single=async()=>odg('single');r.range=()=>r;r.limit=()=>r;r.maybeSingle=r.single;return r},channel:kan,removeChannel:async()=>{},getChannels:()=>[],
  auth:{getSession:async()=>({data:{session:{user:sbUser,access_token:'x',expires_at:Date.now()/1000+3600}},error:null}),getUser:async()=>({data:{user:sbUser}}),refreshSession:async()=>({data:{session:{user:sbUser}},error:null}),updateUser:async()=>odg('single'),signOut:async()=>({error:null}),signInWithPassword:async()=>({data:{session:{user:sbUser},user:sbUser},error:null}),signUp:async()=>({data:{user:sbUser},error:null})},
  storage:{from:()=>({list:async()=>odg(''),getPublicUrl:()=>({data:{publicUrl:'x'}}),createSignedUrl:async()=>odg('single'),upload:async()=>odg('single'),download:async()=>odg('single'),remove:async()=>odg('')})}};
 _dlgConfirm=async()=>true;_dlgPrompt=async(m,d)=>d||'7';if(!window.__e){window.__e=[];addEventListener('unhandledrejection',e=>__e.push('ODBIJENO '+(e.reason?.stack||e.reason)));addEventListener('error',e=>__e.push('GREŠKA '+(e.error?.stack||e.message)));}
 window.open=()=>null;window.print=()=>{};HTMLInputElement.prototype.click=function(){if(this.type!=='file')HTMLElement.prototype.click.call(this)};doLogout=()=>{};const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';_locFotos.forEach((f,i)=>{f.marker=_locFotoMarkers[i];f.thumb=f.full=png});lastP={la:44.9,lo:16,ac:6,al:400};_lastGpsFixTime=Date.now();}"""
NAL, VID, PRESKOCENO = {}, set(), []

async def pritisni(page, name, action, selector, close):
    nema = set()
    for _ in range(4):
        prije = len(VID); nema.clear()
        # Dugme za brisanje je moglo ukloniti podatke na kojima ekran stoji: taj ekran se tada preskače.
        try: await page.evaluate("()=>{" + action + ";}")
        except Exception: await page.evaluate("()=>window.__e&&__e.splice(0)"); PRESKOCENO.append(name); break
        await page.wait_for_timeout(60)
        for _ in range(8):
            novi = [x for x in await page.evaluate(E['DUGMAD']) if x[1] not in VID and x[1] not in nema]
            if not novi: break
            for k, op in novi:
                if not await page.evaluate(E['KLIK'], [k, op]): nema.add(op); continue
                VID.add(op); await page.wait_for_timeout(8)
                for x in await page.evaluate("()=>__e.splice(0)") + await page.evaluate(E['TEKST']): NAL.setdefault(x[:420].replace('\n', ' | '), name + ' → ' + op)
        try: await page.evaluate("()=>{" + close + ";}")
        except Exception: pass
        await page.evaluate(E['ZATVORI'])
        if len(VID) == prije: break

src = T.read_text()
a = src.index("    await page.evaluate(\"()=>{\"+action+\";}\");await page.wait_for_timeout(500"); b = src.index("   states=[", a)
src = src[:a] + "    await PRITISNI(page,name,action,selector,close)\n" + src[b:]
src = src.replace("   for role in ['projektant','admin']:", f"   await page.evaluate({LAZNI!r},MOD)\n   for role in ULOGE:")
src = src[:src.index("   await check('auth-registration'")] + "   await browser.close()\n"
src = src.replace("try:await check(role+'-'+name,action,selector,close)\n     except Exception as e:raise RuntimeError(name) from e", "await check(role+'-'+name,action,selector,close)")

async def main():
    for mod in (sys.argv[1:] or ['ok', 'greska']):
        NAL.clear(); VID.clear()
        g = {'__name__': 'x', '__file__': str(T), 'PRITISNI': pritisni, 'MOD': mod, 'ULOGE': ['projektant', 'admin'] if mod == 'ok' else ['admin']}
        exec(compile(src, str(T), 'exec'), g); await g['main']()
        print('server', mod, '· pritisnuto', len(VID), '· preskočeno', len(set(PRESKOCENO)), '· nalaza', len(NAL))
        assert not NAL, '\n' + '\n'.join(k + '  [' + v + ']' for k, v in NAL.items())
    print('OK ekrani sa podacima')
asyncio.run(main())
