"""Uz COV_DIR: poslije svakog browser testa zapisuje imena izvršenih funkcija. Vidi tests/perf/pokrivenost.cjs."""
import os, json, uuid
D=os.environ.get('COV_DIR')
if D:
    try:
        from playwright.async_api import Browser, BrowserContext, Page
        P={}
        async def start(pg):
            try:
                c=await pg.context.new_cdp_session(pg); await c.send('Profiler.enable'); await c.send('Profiler.startPreciseCoverage',{'callCount':True,'detailed':False}); P[id(pg)]=(pg,c)
            except Exception: pass
        async def dump(pg):
            x=P.get(id(pg))
            if not x: return
            try:
                r=await x[1].send('Profiler.takePreciseCoverage'); s=sorted({f['functionName'] for q in r['result'] for f in q['functions'] if f['functionName'] and f['ranges'][0]['count']>0})
                open(f'{D}/{uuid.uuid4().hex}.json','w').write(json.dumps(s))
            except Exception: pass
        for K in (Browser,BrowserContext):
            o=K.new_page
            async def np(self,*a,_o=o,**k):
                pg=await _o(self,*a,**k); await start(pg); return pg
            K.new_page=np
            oc=K.close
            async def cl(self,*a,_o=oc,_k=K,**k):
                for pg,_ in list(P.values()):
                    try:
                        if (pg.context.browser==self) if _k is Browser else pg.context==self: await dump(pg); P.pop(id(pg),None)
                    except Exception: pass
                return await _o(self,*a,**k)
            K.close=cl
        for n in ('reload','goto','close'):
            o=getattr(Page,n)
            async def w(self,*a,_o=o,**k):
                await dump(self); return await _o(self,*a,**k)
            setattr(Page,n,w)
    except Exception as e: print('cov',e)
