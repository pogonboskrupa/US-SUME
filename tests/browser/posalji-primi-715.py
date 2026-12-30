"""v7.1.5: „Pošalji i primi" javlja samo ono što je stvarno novo i ne preuzima ponovo iste vlake.
Lažni server je iz nasumicno-slanje-654; ovdje se bilježi šta aplikacija traži i šta piše korisniku."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
P=Path(__file__).with_name('nasumicno-slanje-654.py');g={'__file__':str(P),'__name__':'x'}
exec(P.read_text(encoding='utf8').split('\nasync def main')[0],g)
SETUP=r"""()=>{
 const DB=__DB,ja=sbUser.id;Object.keys(DB).forEach(k=>DB[k]=[]);
 vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;actI=null;recOn=false;
 [_OL.QUEUE,_OL.VLAKE,LOCAL_VLAKE_KEY,_KVC_KEY].forEach(k=>localStorage.removeItem(k));
 Object.keys(localStorage).filter(k=>/^tvlake_(server_|transfer_)/.test(k)).forEach(k=>localStorage.removeItem(k));
 DB.projekti.push({id:'p1',korisnik_id:ja,gj:'G',odjel:'105'},{id:'p2',korisnik_id:ja,gj:'G',odjel:'106'});
 _projekti=DB.projekti.map(p=>({...p,clanovi:[]}));_aktivniProjektId='p1';_dozSelId=null;
 kolegeMap.k1={ime:'Ana Anić',color:'#94a3b8',sumarija:'Krupa'};
 const T=(n,x)=>Array.from({length:n},(_,i)=>({la:44.9+i*1e-4,lo:x,al:300}));
 window.red=(nm,kid,x,pid='p1')=>({id:_genUUID(),rev:1,updated_at:new Date().toISOString(),projekt_id:pid,korisnik_id:kid,sumarija:'Krupa',nm,br:+nm.slice(1),kr:0,boja:'#f97316',lager:null,lager_pt:null,na_putu:false,strana:null,projektant_ime:null,pts:T(8,x)});
 window.__zah=[];const od=sb.from.bind(sb);
 sb.from=t=>{const q=od(t),z={t,op:'select',kol:'*',redova:0};__zah.push(z);const s=q.select.bind(q),run=q.run.bind(q);
  q.select=c=>{if(q.op==='select')z.kol=c||'*';return s(c)};q.run=async()=>{const r=await run();z.op=q.op;const d=r.data;z.redova=Array.isArray(d)?d.length:d?1:0;return r};return q};
 window.__por=[];const st=showToast;showToast=(...a)=>{__por.push(String(a[0]));return st(...a)};
 window.pritisni=async()=>{__zah.length=0;__por.length=0;await _serverRazmjena();
  const st=JSON.parse(localStorage.getItem('tvlake_server_exchange_v1_'+ja));
  const v=__zah.filter(z=>z.t==='vlake');
  return {poruke:[...__por],prijem:st.vlake.text,geometrija:v.filter(z=>z.op==='select'&&(z.kol==='*'||/\bpts\b/.test(z.kol))).reduce((n,z)=>n+z.redova,0),
   upisa:v.filter(z=>z.op!=='select').length,primljeno:_serverTransferGroups('received').flatMap(x=>x.rows.map(r=>[r.item,r.author,r.ts])),n:_serverTransferCount('received')}};
}"""
async def main():
    async with async_playwright() as p:
        b,page,err=await g['U'].pokreni(p,{'is_admin':False,'sumarija':'Krupa'},g['g']['LS'])
        await page.evaluate(g['g']['PRIPREMA']);await page.evaluate("()=>{_dlgConfirm=async()=>true}")
        await page.evaluate(g['JS']);await page.evaluate(SETUP)
        P=lambda: page.evaluate("()=>pritisni()")
        # Moje četiri vlake, snimljene i poslane s ovog telefona.
        await page.evaluate("""async()=>{for(const[n,pid]of[[1,'p1'],[2,'p1'],[3,'p1'],[1,'p2']]){_aktivniProjektId=pid;const i=_vsdKreiraj('T'+n,n,0,null,'#f97316',-1);
          for(let j=0;j<8;j++)addPt(i,44.9+j*1e-4,16+n*.001+(pid==='p2'?.1:0),300);await sbFlushVlaka(i)}_aktivniProjektId='p1'}""")
        r=[await P() for _ in range(3)]
        for x in r: print('moje   ',x)
        assert r[0]['upisa']==4,r[0]
        for x in r:
            assert not any('Preuzeto 4' in m or '4 vlak' in m for m in x['poruke']),x['poruke']
            assert x['n']==0,('moje vlake nisu primljene od kolega',x['primljeno'])
            assert 'ništa novo' in x['poruke'][-1].lower(),x['poruke']
        assert r[1]['upisa']==0 and r[2]['upisa']==0,r
        assert r[2]['geometrija']==0,('iste vlake se preuzimaju svaki put',r[2])
        # Odjel se šalje jednom, ne pri svakom aktiviranju projekta; vlaka nosi odjel svog projekta.
        o=await page.evaluate("async()=>{const r=[];for(const id of['p2','p1','p2','p1']){await aktivirajProjekt(id);r.push(_OL.loadQueue().length);await pritisni()}return [r,__DB.vlake.map(v=>v.projekt_id+v.odjel).sort().join()]}")
        assert o[0][2:]==[0,0],('odjel se vraća u red',o)
        assert o[1]=='p1105,p1105,p1105,p2106',o
        # Kolega pošalje dvije: javi se jednom, i to samo dvije.
        await page.evaluate("()=>{__DB.vlake.push(red('T8','k1',16.2),red('T9','k1',16.21))}")
        k=await P();k2=await P();print('kolega ',k);print('ponovo ',k2)
        assert '2 nove vlake' in k['poruke'][-1] and k['n']==2 and k['geometrija']==2,k
        assert 'ništa novo' in k2['poruke'][-1].lower() and k2['geometrija']==0,k2
        assert k2['primljeno']==k['primljeno'],('vrijeme prijema se ne smije pomjerati',k2)
        assert await page.evaluate("()=>_kvcLoad('p1').map(v=>v.nm+':'+v.pts.length).sort().join()")=='T8:8,T9:8'
        assert await page.evaluate("()=>Object.keys(kolegeVlakeMap).length")==2
        # Kolega jednu produži, drugu obriše.
        await page.evaluate("async()=>{const v=__DB.vlake.find(v=>v.nm==='T8');await sb.from('vlake').update({pts:[...v.pts,{la:44.95,lo:16.2,al:300}]}).eq('id',v.id);__DB.vlake.splice(__DB.vlake.findIndex(v=>v.nm==='T9'),1)}")
        m=await P();print('izmjena',m)
        assert '1 izmijenjena' in m['poruke'][-1] and '1 obrisana' in m['poruke'][-1] and m['geometrija']==1,m
        assert await page.evaluate("()=>_kvcLoad('p1').map(v=>v.nm+':'+v.pts.length).join()")=='T8:9'
        assert [x[0] for x in m['primljeno']]==['Vlaka · T8'],m
        # Stigla je već uživo (realtime): i dalje je nova od zadnjeg prijema, ali se ne preuzima ponovo.
        await page.evaluate("async()=>{const v=red('T7','k1',16.22);__DB.vlake.push(v);_serverPrimljenoRealtime(JSON.parse(JSON.stringify(v)));await new Promise(r=>setTimeout(r,1300))}")
        u=await P();print('uživo  ',u)
        assert '1 nova vlaka' in u['poruke'][-1] and u['geometrija']==0,u
        # Moja vlaka sa drugog telefona se preuzme i navede zasebno; prekid veze ne javlja uspjeh.
        await page.evaluate("()=>{__DB.vlake.push(red('T5',sbUser.id,16.23))}")
        d=await P();print('drugi  ',d)
        assert 'tvoj' in d['poruke'][-1].lower() and await page.evaluate("()=>vlake.some(v=>v.nm==='T5'&&v.pts.length===8)"),d
        await page.evaluate("()=>{__DB.vlake.push(red('T6','k1',16.24));__F.pad=1}")
        f=await P();print('pad    ',f['poruke'])
        assert not any('ništa novo' in x.lower() for x in f['poruke']),f
        await page.evaluate("()=>{__F.pad=0}")
        assert '1 nova vlaka' in (await P())['poruke'][-1]
        # Zone doznake: isto pravilo, moje se ne vode kao primljene od kolega.
        z=await page.evaluate("""()=>{const m=[{id:'z1',user_id:'k1',name:'A'},{id:'z2',user_id:sbUser.id}],t=[{user_id:'k1'},{user_id:'k1'},{user_id:sbUser.id}];_dozOdjeli=[{id:'D',name:'81'}];
          const s=()=>_serverTransfers('received').filter(r=>r.projectKey==='doz:D').map(r=>[r.item,r.detail,r.uid,r.ts]);
          _serverDozReceived('D',m,t,[],sbUser.id);const a=s();return new Promise(r=>setTimeout(()=>{_serverDozReceived('D',m,t,[],sbUser.id);const b=s();_serverDozReceived('D',m,[...t,{user_id:'k1'}],[],sbUser.id);r([a,b,s()])},20))}""")
        assert len(z[0])==2 and z[0]==z[1] and all(x[2]=='k1' for x in z[0]),z
        assert any('3 GPS' in x[1] for x in z[2]),z
        assert not err,err
        await b.close();print('posalji-primi OK')
asyncio.run(main())
