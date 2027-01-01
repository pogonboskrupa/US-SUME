"""Funkcije koje do v7.3.8 nijedan test nije izvršavao, sa provjerom ishoda (a ne samo da ne pucaju)."""
import asyncio, json, runpy
from pathlib import Path
from playwright.async_api import async_playwright
E = runpy.run_path(str(Path(__file__).with_name('ekrani-738.py')), run_name='e')
SERVER = """()=>{window.__rpc=[];window.__odg={};sb={rpc:async(f,a)=>{__rpc.push([f,a]);return __odg[f]||{data:true,error:null}},from:()=>{const p=new Proxy(function(){},{get(_,k){if(k==='then')return (a,b)=>Promise.resolve({data:[],error:null}).then(a,b);return ()=>p}});return p},
 auth:{getSession:async()=>({data:{session:{user:sbUser,access_token:'x',expires_at:Date.now()/1000+3600}},error:null}),signUp:async a=>{__rpc.push(['signUp',a]);return {data:{user:{id:'99999999-1111-4111-8111-111111111111'}},error:null}}},channel:()=>({on(){return this},subscribe(){return this}}),removeChannel:async()=>{}};
 Object.defineProperty(navigator,'onLine',{get:()=>true,configurable:true});window.__t=[];const st=showToast;showToast=m=>{__t.push(String(m));return st(m)};_dlgConfirm=async m=>{__t.push('? '+m);return true}}"""

async def main():
    async with async_playwright() as p:
        b, pg, err = await E['U']['pokreni'](p, E['PROF']['admin']); ev = pg.evaluate
        await ev(E['SEED']); await ev(E['DOPUNA']); await ev(SERVER); await pg.wait_for_timeout(300)

        # ── Admin: tačna funkcija i tačan korisnik ──
        r = await ev("""async()=>{adminLoadUsers=async()=>{};_adminUsers=[{id:'k1',ime:"O'Brien",prezime:'Ćić',sumarija:'Cazin',je_vodeci:true,odobren:true},{id:'k2',ime:'B',prezime:'C',sumarija:'Cazin',odobren:false}];_adminRenderUsers&&switchTab('admin');_adminRenderUsers();
          const s=document.getElementById('admin-sum-sel-k1');if(s){s.value=[...s.options].map(o=>o.value).find(x=>x&&x!=='Cazin')}__rpc.length=0;
          await adminSetApproved('k2',true,'B');await adminSetApproved('k2',false,'B');await adminTransferUser('k1','O');_dlgPrompt=async()=>'1234';await adminResetPin('k1','O');const im=['Novo','Prezime'];_dlgPrompt=async()=>im.shift();await adminUrediIme('k1');await adminDeleteUser('k2','B');return [__rpc.filter(x=>/^admin/.test(x[0])),s&&s.value]}""")
        rpc, sum2 = r; assert [x[0] for x in rpc] == ['admin_set_approved', 'admin_set_approved', 'admin_set_vodeci', 'admin_set_sumarija', 'admin_reset_pin', 'admin_promijeni_ime', 'admin_delete_user'], rpc
        assert rpc[0][1] == {'p_user_id': 'k2', 'p_odobren': True} and rpc[1][1]['p_odobren'] is False and rpc[3][1] == {'p_user_id': 'k1', 'p_sumarija': sum2} and rpc[4][1] == {'p_user_id': 'k1', 'p_pin': '1234'} and rpc[5][1] == {'p_user': 'k1', 'p_ime': 'Novo', 'p_prezime': 'Prezime'} and rpc[6][1] == {'target_id': 'k2'}, rpc

        # ── Predaja projekta ide jednom serverskom funkcijom; greška se kaže ──
        r = await ev("""async()=>{__rpc.length=0;sbLoadProjekti=async()=>{};kolegeMap.k9={ime:'Kolega'};await _doTransferProjekt('P','k9');const a=__rpc.slice();__odg.predaj_projekat={data:null,error:{code:'PGRST202',message:'x'}};__t.length=0;await _doTransferProjekt('P','k9');return [a,__t.join('|')]}""")
        assert r[0] == [['predaj_projekat', {'p_projekat': 'P', 'p_novi': 'k9'}]] and '20270101' in r[1] and '✅' not in r[1], r

        # Dalje kao projektant (administrator je pregledni nalog)
        await ev("()=>{sbProfile={...sbProfile,is_admin:false};_primijeniUlogeUI(sbProfile)}")

        # ── „Uredi" u tabu Vlake: isti podtab kao iz prozora vlake ──
        r = await ev("()=>{switchTab('vlake');const i=vlake.findIndex(v=>v.projektId===_aktivniProjektId&&!v.kr&&v.pts.length>3);_vlUredi(i);const o=[_vsdOn,document.getElementById('edit-panel').style.display,_vsdSel===i];vlakeStudioClose();return o}"); assert r == [True, 'none', True], r
        # ── Stari panel uređivanja: brisanje tačke i uglačavanje ne otkače krak, Vrati vraća sve ──
        r = await ev("""async()=>{const pts=Array.from({length:40},(_,i)=>({la:44.95+i*2e-5,lo:16.05+(i%2)*3e-6,al:400,ac:5,t:1000+i}));_applyVlakeRows([...vlake.map(v=>({id:v.sbId,nm:v.nm,br:v.br,kr:v.kr,projekt_id:v.projektId,pts:v.pts,strana:v.strana})),{nm:'T90',br:90,kr:0,projekt_id:'X',pts},{nm:'T90.1',br:90,kr:1,strana:'L',projekt_id:'X',pts:[{la:pts[20].la,lo:pts[20].lo,al:0},{la:44.9504,lo:16.052,al:0}]}]);
          const v=vlake.find(x=>x.nm==='T90'),k=vlake.find(x=>x.nm==='T90.1'),i=vlake.indexOf(v),kod=()=>{const q=v.pts[k.junctionOnParent];return q?Math.round(dst(q.la,q.lo,k.pts[0].la,k.pts[0].lo)):-1};k.junctionOnParent=20;const ap=_aktivniProjektId;_aktivniProjektId='X';selI(i);togEdit();const ruc=editOn;
          for(let n=0;n<5;n++)deleteNode(i,2);stopActiveTool();const posle=[v.pts.length,k.junctionOnParent,kod()];selI(i);togEdit();const prije=v.pts.length;_smoothVlakaStart();_smoothVlakaApply();const ugl=[v.pts.length<prije,kod()<=6];_uglVrati();const vr=[v.pts.length===prije,kod()];stopActiveTool();_aktivniProjektId=ap;return {ruc,posle,ugl,vr,vrijeme:v.pts.every(p=>p.t)}}""")
        assert r['ruc'] and r['posle'] == [35, 15, 0] and r['ugl'][0] and r['ugl'][1] and r['vr'] == [True, 0] and r['vrijeme'], r

        # ── Trag: naziv, boja, debljina, brisanje tačke, uglačavanje i povratak; sve i poslije ponovnog čitanja ──
        r = await ev("""()=>{const t=_tragRegistry[0],id=t.id,n=t.pts.length;_tragoviSetName(id,' Put <b> ');_tragoviSetColor(id,'#123456');_tragoviSetWeight(id,7);_tragoviDelPt(id,3);const d=t.pts.length;_uglTragPrimijeni(id);const u=t.pts.length;_uglVrati();const s=JSON.parse(localStorage.getItem(_TRAG_REG_KEY)).find(x=>x.id===id);return [n-d,u<d,t.pts.length===d,s.name,s.color,s.weight,s.pts.length===d,t.pts.every(p=>p.length>=4&&p[3])]}""")
        assert r == [1, True, True, 'Put <b>', '#123456', 7, True, True], r

        # ── Trag sa slikom → KMZ koji aplikacija može i pročitati ──
        r = await ev("""async()=>{const c=document.createElement('canvas');c.width=c.height=20;const png=c.toDataURL('image/jpeg'),t=_tragRegistry[0];t.fotos=[{ts:5,la:44.9,lo:16,thumb:png,opis:'Visok panj & <x>'}];const b=await _tragKmzBajti(t),u=new Uint8Array(b.buffer||b),kml=await _layerKmzKml(u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength));t.fotos=[];const d=new DOMParser().parseFromString(kml,'text/xml');return [!d.querySelector('parsererror'),d.querySelectorAll('LineString').length,kml.includes('data:image/jpeg;base64,')]}""")
        assert r == [True, 1, True], r

        # ── QR pojas: poslano = primljeno kod kolege; loš QR ne ostavlja ništa ──
        r = await ev("""async()=>{_dozSelId=null;_dozExportPoints=()=>Array.from({length:600},(_,i)=>({lat:44.9+i*1e-5,lon:16+Math.sin(i/40)*2e-4}));let js='';const m=_dozShowQrModal;_dozShowQrModal=(j,pl,n)=>{js=j;return m(j,pl,n)};await dozShareQR();const svg=!!document.querySelector('#doz-qr-show-canvas svg');closeDozQrShow();const n=_dozQrLoad().length;_dozQrHandleScanned('{"t":"pojas","pts":[[1,"a"],[2,3]]}');_dozQrHandleScanned('nije json');const los=_dozQrLoad().length-n;_dozQrHandleScanned(js);const e=_dozQrLoad()[0],o=JSON.parse(js);_dozQrRemove(e.id);return [js.length<=2400,svg,los,e.pts.length===o.pts.length,_dozQrLoad().length===n]}""")
        assert r == [True, True, 0, True, True], r

        # ── Doznaka → uvoz vlaka iz KML-a: krak je krak, broj je iz naziva ──
        kml = '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>' + ''.join(f'<Placemark><name>{n}</name><LineString><coordinates>{c}</coordinates></LineString></Placemark>' for n, c in (('T77', '16.1,44.9,0 16.101,44.9,0 16.102,44.9,0'), ('T77.2', '16.101,44.9,0 16.101,44.901,0'))) + '</Document></kml>'
        r = await ev("""async k=>{_dozLinkedProjektId=_aktivniProjektId;const f=new File([k],'v.kml');await dozVlakeLoadKml({target:{files:[f],value:''}});const red=document.querySelectorAll('#imv-tracks input[type=checkbox]').length;await impVlakaConfirm();const a=vlake.find(v=>v.nm==='T77'),b=vlake.find(v=>v.nm==='T77.2');return [red,a?.br,a?.kr,b?.br,b?.kr,b?.strana,_dozVlakeIdxs.includes(vlake.indexOf(b)),_OL.loadQueue().filter(o=>/^T77/.test(o.payload?.nm)).length]}""", kml)
        assert r == [2, 77, 0, 77, 2, 'D', True, 2], r
        # Bafer vlaka u doznaci
        r = await ev("()=>{dozDrawBuf();const n=_dozBufLayers.length;dozClearBuf();return [n>1,_dozBufLayers.length]}"); assert r == [True, 0], r

        # ── Pošta: brisanje odabranog ostavlja ostalo, pregledano i staro ──
        r = await ev("""async()=>{const n=Date.now(),x=(id,t,o)=>({id,naziv:'f'+id,vrsta:'kml',od:'k1',odIme:'K',t,...o});_primljeniSpremi([x('1',n),x('2',n-40*864e5),x('3',n),x('4',n,{naziv:'✉ a',poruka:'a'})]);primljeniOtvori('p');_primOdabir=new Set(['1']);_primOznaciPregledano();const v=_primljeniUcitaj().map(a=>!!a.vidjeno);await _primObrisiStarije();const a=_primljeniUcitaj().map(q=>q.id);await _primljeniObrisi('3');const b=_primljeniUcitaj().map(q=>q.id);await _porukeObrisiSve();return [v,a,b,_primljeniUcitaj().map(q=>q.id)]}""")
        assert r[0][0] and r[1] == ['1', '3', '4'] and r[2] == ['1', '4'] and r[3] == ['1'], r

        # ── Registracija: profil se upiše, kratak i nejednak PIN se odbiju prije servera ──
        r = await ev("""async()=>{__rpc.length=0;__odg.ime_zauzeto={data:false,error:null};sbLoadProfile=async()=>{sbProfile={id:sbUser.id,odobren:false}};const U=sbUser,P=sbProfile,z=(i,v)=>{document.getElementById(i).value=v};const ups=[];const f=sb.from;sb.from=t=>({insert:async o=>{ups.push([t,o]);return {error:null}},select(){return this},eq(){return this},maybeSingle:async()=>({data:null})});
          _regUloga('teren');z('reg-ime','Šaban');z('reg-prezime','Đž');z('reg-pin','1234');z('reg-pin2','1234');await doRegister();const k=__rpc.length;z('reg-pin','123456');z('reg-pin2','123457');await doRegister();const k2=__rpc.length;z('reg-pin2','123456');await doRegister();sb.from=f;sbUser=U;sbProfile=P;document.getElementById('auth-screen').style.display='none';const e=__rpc.find(x=>x[0]==='signUp')?.[1]?.email;return [k,k2,ups.map(x=>[x[0],x[1].ime,x[1].sumarija]),/^[a-z0-9][a-z0-9.]*[a-z0-9]@/.test(e)&&!/\\.\\./.test(e),e]}""")
        assert r[0] == 0 and r[1] == 0 and r[2] == [['korisnici', 'Šaban', 'ŠPD US ŠUME']] and r[3], r
        err = [x for x in err if x]; assert not err, err
        assert not await ev("()=>__e.filter(x=>!/Failed to fetch/.test(x))"), await ev("()=>__e")
        await b.close()
    print('OK nepokrivene funkcije')
if __name__ == '__main__': asyncio.run(main())
