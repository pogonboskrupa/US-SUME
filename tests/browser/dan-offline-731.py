"""v7.3.1: cijeli dan bez signala. Sve što projektant napravi mora biti tu i poslije gašenja aplikacije,
i kad telefon zna da nema mreže (offline) i kad misli da je ima, a server šuti (mrtvo)."""
import asyncio, base64, json, os, runpy, time
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).parent / 'ui-editor.py'), run_name='x')
RADI = """async()=>{window.T=[];const st=showToast;showToast=t=>{T.push(t);st(t)};_dlgConfirm=async()=>true;_dlgPrompt=async(q,d)=>d;_dlgActions=async()=>null;const W=ms=>new Promise(r=>setTimeout(r,ms)),M={},mjeri=async(n,f)=>{const a=performance.now();await f();M[n]=Math.round(performance.now()-a)};
 await mjeri('projekat',async()=>{switchTab('projekat');showNovProjektForm();document.getElementById('np-odjel').value='77';_npGjValue=()=>'Gomila';await saveNovProjekt()});const pid=_aktivniProjektId;
 const vl=(nm,br,kr,x,pi)=>{const i=_vsdKreiraj(nm,br,kr,kr?'L':null,'#f97316',pi);for(let j=0;j<12;j++)addPt(i,44.9+j*2e-4,16.2+x+(kr?j*2e-4:0),300+j);return i};
 await mjeri('vlake',async()=>{const a=vl('T1',1,0,0,-1);await sbFlushVlaka(a);const b=vl('T1.1',1,1,.0002,a);await sbFlushVlaka(b);const c=vl('T2',2,0,.004,-1);await sbFlushVlaka(c);const d=vl('T3',3,0,.008,-1);await sbFlushVlaka(d)});
 await mjeri('lager',async()=>{const v=vlake.find(v=>v.nm==='T1');v.lager='L7';await sbFlushVlaka(vlake.indexOf(v))});
 await mjeri('ime',async()=>{await renameVlaka(vlake.findIndex(v=>v.nm==='T2'),'T9')});
 await mjeri('brisanje',async()=>{const i=vlake.findIndex(v=>v.nm==='T3');dlV(i);document.getElementById('del-modal-input').value='T3';_delConfirm();await W(50)});
 await mjeri('tačka',async()=>_createTacka(44.901,16.201,'Izvor'));
 await mjeri('trag',async()=>{const t=Date.now();_tragRegAdd(Array.from({length:30},(_,i)=>[44.9+i*1e-4,16.21,300,t+i*1000,5]),{name:'Obilazak'})});
 await mjeri('mjerenje',async()=>{msrStart();_msrSetMode('area');[[44.9,16.2],[44.901,16.2],[44.901,16.202]].forEach(p=>_msrAddPoint(L.latLng(...p)));msrStop();document.getElementById('mqm-name').value='Sječina';_mqmSave()});
 await mjeri('fotografija',async()=>{const c=document.createElement('canvas');c.width=1200;c.height=900;const g=c.getContext('2d');g.fillStyle='#285';g.fillRect(0,0,1200,900);const b=await new Promise(r=>c.toBlob(r,'image/jpeg'));_fotoSnapPos={la:44.9,lo:16.2,ac:5,odjel:'77',gj:'Gomila'};_fotoOpisPitaj=async()=>null;await onLocPhotoSelected({files:[new File([b],'a.jpg',{type:'image/jpeg'})],value:''});_fotoOpisPostavi(_locFotos[0].ts,'Loš šumski red');await W(200)});
 await mjeri('doznaka odjel',async()=>{switchTab('doznaka');await W(100);dozShowCreateOdjel();_dozCreateBoundary={type:'Polygon',coordinates:[[[16.2,44.9],[16.21,44.9],[16.21,44.91],[16.2,44.9]]]};_dozCreateAreaHa=40;const g=document.getElementById('doz-create-gj');if(g.tagName==='SELECT'&&![...g.options].some(o=>o.value==='GOMILA'))g.add(new Option('GOMILA','GOMILA'));g.value='GOMILA';document.getElementById('doz-create-odjel').value='77';await dozSaveOdjel();M.dozErr=document.getElementById('doz-create-error').textContent});
 const did=_dozOdjeli[0]?.id;await mjeri('doznaka zona',async()=>{_dozSelId=did;_dozDrawType='zabrana';_dozPendingSavePolygon={type:'Polygon',coordinates:[[[16.2,44.9],[16.203,44.9],[16.203,44.903],[16.2,44.9]]]};document.getElementById('doz-save-label').value='Bezdana';await dozConfirmSave()});
 await mjeri('podaci odjela',async()=>{_OL.enqueue({type:'update_projekt',payload:{id:pid,povrsina:41}});_projekti.find(p=>p.id===pid).povrsina=41;_OL.save(_OL.PROJEKTI,_projekti)});
 await W(300);return {M,pid,did,loseP:T.filter(t=>/⚠|nije sačuvan|greška/i.test(t))}}"""
STANJE = """async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<60&&!(_projekti.length&&vlake.length);i++)await W(200);await W(700);const f=_locFotos[0];
 return {projekti:_projekti.map(p=>p.odjel+'/'+p.gj+'/'+p.povrsina),aktivan:_projekti.find(p=>p.id===_aktivniProjektId)?.odjel||null,vlake:vlake.map(v=>[v.nm,v.pts.length,v.lager||'',v.projektId===_aktivniProjektId]).sort(),tacke:_tacke.map(t=>t.nm),tragovi:_tragRegistry.map(t=>[t.name,t.pts.length]),mjerenja:_msrRegistry.map(m=>[m.name,m.pts.length]),foto:f&&[f.opis,!!f.full&&f.full.length>f.thumb.length],doz:(_OL.load(_OL.DOZ_ODJELI)||[]).map(d=>d.name),zone:(_dozLoadCachedLayers(window.DID)?.markings||[]).map(z=>z.label),red:_OL.loadQueue().map(o=>o.type+':'+(o.payload.nm||o.payload.odjel||o.payload.name||o.payload.label||'')).sort()}}"""


async def dan(p, mrtvo):
    pao = []; ime = 'mrtvo' if mrtvo else 'offline'
    b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'})
    if mrtvo:
        ctx = g.context; await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>true,configurable:true})")
        async def visi(r): await asyncio.sleep(600)   # server nikad ne odgovori
        await ctx.route(lambda u: 'uie.test' not in u, visi); await g.reload(wait_until='domcontentloaded'); await g.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered', timeout=60000)
    r = await g.evaluate(RADI); print(ime, r['M'], r['loseP'])
    spor = {k: v for k, v in r['M'].items() if isinstance(v, int) and v > 3000}
    if spor: pao.append(('sporo', spor))
    if r['loseP'] or r['M'].get('dozErr'): pao.append(('poruka o grešci', r['loseP'], r['M'].get('dozErr')))
    prije = None
    for n in range(3):   # 0 = odmah, 1 i 2 = poslije gašenja
        if n: await g.reload(wait_until='domcontentloaded'); await g.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered', timeout=60000)
        t = time.time(); await g.evaluate('d=>{window.DID=d}', r['did']); s = await g.evaluate(STANJE); t = time.time() - t
        ocek = {'projekti': ['77/Gomila/41'], 'aktivan': '77', 'vlake': [['T1', 12, 'L7', True], ['T1.1', 12, '', True], ['T9', 12, '', True]], 'tacke': ['Izvor'], 'tragovi': [['Obilazak', 30]], 'mjerenja': [['Sječina', 3]], 'foto': ['Loš šumski red', True], 'doz': ['GOMILA · 77'], 'zone': ['Bezdana']}
        for k, v in ocek.items():
            if json.dumps(s[k], ensure_ascii=False) != json.dumps(v, ensure_ascii=False): pao.append((f'{ime} prolaz {n}', k, s[k]))
        red = s['red']; treba = ['insert_doz_marking:Bezdana', 'insert_doz_project:GOMILA · 77', 'insert_projekt:77', 'upsert_vlaka:T1', 'upsert_vlaka:T1.1', 'upsert_vlaka:T9']
        if [x for x in treba if red.count(x) != 1] or any('T2' in x or 'T3' in x for x in red): pao.append((f'{ime} prolaz {n}', 'red za slanje', red))
        if t > 8: pao.append((ime, 'podaci se vide tek za', round(t, 1)))
    if err: pao.append((ime, 'greške', err[:3]))
    await b.close(); return pao


async def main():
    async with async_playwright() as p:
        r = sum(await asyncio.gather(dan(p, False), dan(p, True)), [])
    for x in r: print('PAO', x)
    assert not r; print('OK dan bez signala')


if __name__ == '__main__': asyncio.run(main())
