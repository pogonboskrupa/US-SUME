// Server: pregled projekta iz lokalnih podataka; mreža samo na izričit zahtjev.
(function () {
  'use strict';
  let scope = '', active = '', search = '', author = '', page = 0;
  const size = 60, byId = id => document.getElementById(id), esc = s => _escHtml(String(s ?? ''));
  const currentUid = () => sbUser?.id || '';
  // Na ekranu zadnjih 30 razmjena; čuva se više da broj ponavljanja ("poslano N×") ostane tačan.
  const TRANSFER_SHOW_MAX = 30, TRANSFER_STORE_MAX = 200;
  // Spisak poslanih/primljenih stavki pamti samo zadnjih 7 dana (samo SPISAK — vlake, doznaka i fajlovi
  // ostaju na uređaju; briše se samo zapis u ovoj sekciji).
  const TRANSFER_DANA_MS = 7 * 86400000;
  const svjez = r => r && Number.isFinite(r.ts) && r.ts >= Date.now() - TRANSFER_DANA_MS;
  // Sklonidba: 1 stavka, 2–4 stavke, 5+ stavki (11–14 uvijek "stavki").
  const broj = (n, jed, dva, mn) => { const d = n % 10, h = n % 100; return n + ' ' + (d === 1 && h !== 11 ? jed : d >= 2 && d <= 4 && (h < 12 || h > 14) ? dva : mn); };
  const stavke = n => broj(n, 'stavka', 'stavke', 'stavki'), tacke = n => broj(n, 'GPS tačka', 'GPS tačke', 'GPS tačaka');
  function allowed() {
    const uid = currentUid();
    if (!uid) return [];
    return (_projekti || []).filter(p => p.korisnik_id === uid || (p.clanovi || []).some(c => c.korisnik_id === uid) ||
      (typeof isAdmin === 'function' && isAdmin()) || (typeof isVodeci === 'function' && isVodeci()));
  }
  function sync() {
    const uid = currentUid(), projects = allowed();
    if (!sync._im || Date.now() - sync._im > 30000) { sync._im = Date.now(); projects.forEach(p => label(p)); }
    if (scope !== uid) { scope = uid; active = ''; search = ''; author = ''; page = 0; }
    if (active !== (_aktivniProjektId || '')) { active = _aktivniProjektId || ''; search = ''; author = ''; page = 0; }
    return projects.find(p => p.id === active) || null;
  }
  // Imena projekata se pamte: obrisan/nedostupan projekat bi se inače u historiji slanja zvao "Projekat · <uuid>".
  const IMENA_KEY = 'tvlake_server_proj_imena_v1';
  function imena() { try { return JSON.parse(localStorage.getItem(IMENA_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function zapamti(p, txt) { if (!p?.id || !txt || txt === 'Projekat') return; try { const m = imena(); if (m[p.id] === txt) return; m[p.id] = txt; const k = Object.keys(m); if (k.length > 200) delete m[k[0]]; localStorage.setItem(IMENA_KEY, JSON.stringify(m)); } catch (e) {} }
  // Tekst oblika "Projekat · <uuid>" (stariji zapisi) zamjenjuje sačuvanim imenom, ako ga ima.
  function prj(t) { return typeof t === 'string' ? t.replace(/Projekat · ([0-9a-f]{8}-[0-9a-f-]{27})/i, (m, id) => imena()[id] || m) : t; }
  function label(p) { const t = p ? [p.gj, p.odjel ? 'Odjel ' + p.odjel : '', p.datum].filter(Boolean).join(' · ') || 'Projekat' : 'Nije odabran projekat'; zapamti(p, t); return t; }
  function name(uid, row) {
    if (row?.projektant_ime) return row.projektant_ime;
    if (row?.ime) return row.ime;
    if (uid === currentUid()) return [sbProfile?.ime, sbProfile?.prezime].filter(Boolean).join(' ') || 'Ti';
    return kolegeMap?.[uid]?.ime || 'Projektant · ' + String(uid || '').slice(0, 8);
  }
  function metadata(id) {
    try { const m = JSON.parse(localStorage.getItem('tvlake_server_project_v1_' + currentUid() + '_' + id) || 'null');
      return m && Number.isFinite(m.ts) && Array.isArray(m.ids) ? m : null; }
    catch(e) { return null; }
  }
  // Šta kolege imaju novo, izmijenjeno ili obrisano od zadnjeg prijema na ovom telefonu. Moje se ne broje.
  const verzija = r => (r.rev ?? '') + '|' + (r.updated_at || '');
  function razlika(id, rows) {
    const m = metadata(id), uid = currentUid(), bilo = m?.revs || null, ids = new Set(m?.ids || []), d = {nove:[],izmj:[],obr:0};
    for (const r of rows) {
      if (r.korisnik_id === uid || !r.id) continue;
      if (bilo ? !(r.id in bilo) : !ids.has(r.id)) d.nove.push(r.id);
      else if (bilo && bilo[r.id] !== verzija(r)) d.izmj.push(r.id);
    }
    const sad = new Set(rows.map(r => r.id));
    d.obr = Object.keys(bilo || {}).filter(k => !sad.has(k)).length;
    return d;
  }
  function downloaded(id, rows, sta = razlika(id, rows)) {
    const uid = currentUid(), kolege = rows.filter(r => r.korisnik_id !== uid);
    const data = {ts:Date.now(), ids:rows.map(r => r.id).filter(Boolean), revs:Object.fromEntries(kolege.filter(r => r.id).map(r => [r.id, verzija(r)]))};
    try { localStorage.setItem('tvlake_server_project_v1_' + currentUid() + '_' + id, JSON.stringify(data));
      const p=allowed().find(p=>p.id===id);
      // Vrijeme prijema dobija samo ono što je sada stiglo; ostalo zadržava svoje.
      const novi = new Set([...sta.nove,...sta.izmj]), ima = new Set(kolege.map(r => r.id)), pk = 'project:' + id;
      const stari = transfers('received').filter(r => r.projectKey === pk && r.uid !== uid && ima.has(r.target?.id) && !novi.has(r.target.id));
      saveTransfers('received',[...stari,...kolege.filter(r => novi.has(r.id)).map(r=>({projectKey:'project:'+id,project:label(p),uid:r.korisnik_id,author:name(r.korisnik_id,r),target:{kind:'vlaka',id:r.id,nm:r.nm},item:'Vlaka · '+r.nm,detail:metres(length(r.pts)),ts:data.ts}))], pk);
      return true; }
    catch(e) { return false; }
  }
  function length(pts) {
    if (!Array.isArray(pts) || pts.length < 2 || pts.some(p => !p || !Number.isFinite(p.la) || !Number.isFinite(p.lo) || Math.abs(p.la)>90 || Math.abs(p.lo)>180)) return null;
    return calcL(pts);
  }
  function metres(n) { return n == null ? '—' : Math.round(n).toLocaleString('bs-BA') + ' m'; }
  function model(projectId) {
    const project = projectId ? allowed().find(p=>p.id===projectId) : sync(), uid = currentUid();
    if (!project) return {project:null, rows:[], authors:[], total:0, incomplete:0, downloaded:null};
    // Memo: red i keš su veliki JSON, a prikaz ih traži više puta zaredom (samo čitanje).
    const memo = typeof _lsJsonMemo === 'function' ? _lsJsonMemo : null, red = memo ? memo(_OL.QUEUE) : _OL.loadQueue();
    const q = (Array.isArray(red) ? red : []).filter(op => !op._uid || op._uid === uid), items = new Map(), ids = new Map();
    const meta = metadata(project.id), currentIds = meta ? new Set(meta.ids) : null;
    function put(row, local = false) {
      if (!row || row.projekt_id !== project.id || !row.korisnik_id) return;
      const key = row.korisnik_id + '::' + row.nm, oldKey = row.id && ids.get(row.id), old = items.get(oldKey || key);
      if (oldKey && oldKey !== key) items.delete(oldKey);
      const value = {...old, ...row, id:row.id || old?.id || null, local:local || old?.local || false};
      items.set(key, value); if (value.id) ids.set(value.id,key);
    }
    ((memo ? memo(_OL.VLAKE)?.data : _OL.load(_OL.VLAKE)) || []).forEach(r => put(r));
    _kvcLoad(project.id).forEach(r => put({...r, projekt_id:project.id}));
    q.filter(op => op.type === 'upsert_vlaka' && op.payload?.korisnik_id === uid).forEach(op => put(op.payload,true));
    (vlake || []).forEach((v,index) => {
      if(v._deleted || v.projektId!==project.id)return;
      put({id:v.sbId,korisnik_id:v._tudja?v._tudja.uid:uid,projekt_id:v.projektId,nm:v.nm,br:v.br,kr:v.kr,lager:v.lager,lager_pt:v.lagerPt||null,na_putu:!!v.naPutu,pts:v.pts,projektant_ime:v.projektantIme,
        updated_at:v.updatedAt,boja:v.color,_pendingTimer:typeof _vlakaSaveTimers!=='undefined' && !!_vlakaSaveTimers[index]},!v._tudja);
    });
    const rows = [...items.values()].map(r => {
      const pending = r.korisnik_id === uid && (!r.id || r._pendingTimer || q.some(o => o.type === 'upsert_vlaka' && o.payload?.korisnik_id === uid &&
        (o.payload.id && o.payload.id === r.id || o.payload.nm === r.nm && o.payload.projekt_id === project.id)));
      const deleting = q.some(o => o.type === 'delete_vlaka' && o.payload?.id === r.id);
      const stale = !!(currentIds && r.id && !currentIds.has(r.id));
      return {...r, ime:name(r.korisnik_id,r), metres:length(r.pts), pending, deleting, stale,
        status:deleting ? 'Brisanje čeka slanje' : pending ? 'Lokalno · za slanje' : stale ? 'Lokalna kopija · nije u zadnjem preuzimanju' : 'Preuzeto / potvrđeno'};
    }).sort((a,b) => String(a.nm).localeCompare(String(b.nm),'bs',{numeric:true}) || a.ime.localeCompare(b.ime,'bs'));
    const authors = new Map();
    for (const r of rows) { const a = authors.get(r.korisnik_id) || {id:r.korisnik_id,ime:r.ime,count:0,total:0,incomplete:0};
      a.count++; a.total += r.metres || 0; if(r.metres == null)a.incomplete++; authors.set(a.id,a); }
    return {project,rows,authors:[...authors.values()].sort((a,b)=>a.ime.localeCompare(b.ime,'bs')),total:rows.reduce((sum,r)=>sum+(r.metres || 0),0),incomplete:rows.filter(r=>r.metres == null).length,downloaded:meta};
  }
  function destination(op) {
    const payload = op.payload || {};
    let id = payload.projekt_id || payload.projektId || (['insert_projekt','update_projekt'].includes(op.type) ? payload.id || payload._tempId : null);
    if(!id && payload.id) id=(vlake || []).find(v=>v.sbId===payload.id)?.projektId || (_OL.load(_OL.VLAKE) || []).find(r=>r.id===payload.id)?.projekt_id;
    const p = (_projekti || []).find(p=>p.id===id);
    const dozId=payload.project_id || (['insert_doz_project','upsert_doz_status'].includes(op.type)?payload.id:null) ||
      (op.type==='delete_doz_marking' && typeof _dozMarkings!=='undefined' ? _dozMarkings.find(m=>m.id===payload.id)?.project_id : null);
    const doz = (_dozOdjeli || []).find(p=>p.id===dozId);
    return {key:id?'project:'+id:dozId?'doz:'+dozId:'shared',label:p?label(p):doz?'Doznaka · '+doz.name:payload.odjel?'Odjel '+payload.odjel:id?(imena()[id]||'Projekat · '+id):dozId?'Doznaka · '+dozId:'Zajednički podaci',uid:payload.korisnik_id || payload.user_id || op._uid || currentUid()};
  }
  function opContext(op) {
    const dest=destination(op);
    return '<div class="sp-op-context"><b>U projekat: '+esc(dest.label)+'</b><span>Šalje: '+esc(name(dest.uid,op.payload))+'</span></div>';
  }
  function history() {
    try {const h=JSON.parse(localStorage.getItem('tvlake_server_transfers_v1_'+currentUid())||'{}');return h&&typeof h==='object'&&!Array.isArray(h)?h:{};}catch(e){return {};}
  }
  function confirmed(op,owner) {
    if(owner!==currentUid() || (!_serverSaljem && !['insert_projekt','insert_doz_project'].includes(op.type)))return;
    try {
      const dest=destination(op),h=history();
      h[dest.key]={ts:Date.now(),uid:owner,ime:name(owner),label:dest.label};
      const entries=Object.entries(h).sort((a,b)=>(b[1]?.ts||0)-(a[1]?.ts||0)).slice(0,100);
      localStorage.setItem('tvlake_server_transfers_v1_'+owner,JSON.stringify(Object.fromEntries(entries)));
      saveTransfers('sent',[{projectKey:dest.key,project:dest.label,uid:owner,author:name(owner),target:op.type==='upsert_vlaka'?{kind:'vlaka',id:op.payload?.id,nm:op.payload?.nm}:op.type==='doz_track_points'?{kind:'doz-track'}:op.type==='insert_doz_marking'?{kind:'zone',id:op.payload?.id}:null,item:operationLabel(op),detail:op.type==='upsert_vlaka'?metres(length(op.payload?.pts)):op._count?tacke(op._count):'Potvrđeno na serveru',ts:Date.now()}]);
    }catch(e){console.warn('Vrijeme slanja nije sačuvano',e);}
  }
  function timestamp(ts) {return Number.isFinite(ts)&&ts>0?new Date(ts).toLocaleString('bs-BA',{timeZone:'Europe/Sarajevo'}):'Još nije potvrđeno';}
  // Kratko vrijeme za redove (dan. mjesec. u sat:min) — puni datum ostaje u ispisu i historiji.
  function kratko(ts) {
    const d=new Date(ts),dd=n=>String(n).padStart(2,'0');
    return (d.toDateString()===new Date().toDateString()?'danas':d.getDate()+'.'+(d.getMonth()+1)+'.')+' u '+dd(d.getHours())+':'+dd(d.getMinutes());
  }
  function operationLabel(op) {
    const labels={upsert_vlaka:'Vlaka',uredi_vlaku:'Ispravka vlake kolege',delete_vlaka:'Obrisana vlaka',insert_projekt:'Novi projekat',update_projekt:'Podaci odjela',upsert_odjel:'Podaci odjela',insert_doz_project:'Novi odjel doznake',insert_doz_marking:'Zona doznake',delete_doz_marking:'Obrisana zona doznake',upsert_doz_status:'Status doznake',doz_track_points:'Snimljeni pojas doznake'};
    const p=op.payload||{};return (labels[op.type]||'Podaci projekta')+(p.nm||p.name?' · '+(p.nm||p.name):'');
  }
  function transfers(direction) {
    try {const raw=localStorage.getItem('tvlake_transfer_items_v1_'+currentUid()+'_'+direction);
      if(raw===null&&direction==='received')return allowed().flatMap(p=>{const m=model(p.id);return m.rows.filter(r=>r.korisnik_id!==currentUid()&&!r.pending&&!r.deleting&&!r.stale).map(r=>({projectKey:'project:'+p.id,project:label(p),uid:r.korisnik_id,author:r.ime,target:{kind:'vlaka',id:r.id,nm:r.nm},item:'Vlaka · '+r.nm,detail:metres(r.metres),ts:m.downloaded?.ts||0}));}).filter(svjez);
      const rows=JSON.parse(raw||'[]');if(!Array.isArray(rows))return [];
      const ostaje=rows.filter(svjez);
      if(ostaje.length!==rows.length)try{localStorage.setItem('tvlake_transfer_items_v1_'+currentUid()+'_'+direction,JSON.stringify(ostaje));}catch(e){}
      return ostaje;}catch(e){return [];}
  }
  function saveTransfers(direction,rows,replaceProject) {
    const old=transfers(direction).filter(r=>!replaceProject||r.projectKey!==replaceProject);
    // Samo potvrde i mali opis, bez geometrije, fotografija ili GPS dnevnika.
    try {localStorage.setItem('tvlake_transfer_items_v1_'+currentUid()+'_'+direction,JSON.stringify([...rows,...old].filter(svjez).sort((a,b)=>b.ts-a.ts).slice(0,TRANSFER_STORE_MAX)));}
    catch(e){console.warn('Pregled razmjene nije sačuvan',e);}
  }
  function dozReceived(id,markings,tracks,members,owner) {
    if(owner!==currentUid())return;
    dozReceived.novo=0;
    markings=markings.filter(r=>(r.user_id||r.created_by)!==owner);tracks=tracks.filter(p=>p.user_id!==owner);   // moje nije primljeno od kolega
    const project='Doznaka · '+((_dozOdjeli||[]).find(p=>p.id===id)?.name||id),projectKey='doz:'+id,ts=Date.now();
    const who=uid=>{const k=(members||[]).find(m=>m.user_id===uid)?._korisnik;return k?[k.ime,k.prezime].filter(Boolean).join(' '):name(uid);};
    const rows=markings.map(r=>({projectKey,project,uid:r.user_id||r.created_by,author:who(r.user_id||r.created_by),target:{kind:'zone',id:r.id},item:'Zona doznake'+(r.name?' · '+r.name:''),detail:'Nacrtana zona / oznaka',ts}));
    const groups=new Map();for(const pt of tracks){const uid=pt.user_id;groups.set(uid,(groups.get(uid)||0)+1);}
    for(const [uid,count] of groups)rows.push({projectKey,project,uid,author:who(uid),target:{kind:'doz-track'},item:'Snimljeni pojas doznake',detail:tacke(count),ts});
    // Već viđeno zadržava staro vrijeme; bez toga je svako otvaranje odjela izgledalo kao nov prijem.
    const kljuc='tvlake_server_doz_vidjeno_v1_'+owner+'_'+id,oznaka=r=>r.target.kind==='zone'?'z:'+r.target.id:'t:'+r.uid,sadrzaj=r=>r.item+'|'+r.detail;
    let vidjeno={};try{vidjeno=JSON.parse(localStorage.getItem(kljuc)||'{}')||{};}catch(e){}
    const prije=new Map(transfers('received').filter(r=>r.projectKey===projectKey&&r.target).map(r=>[oznaka(r),r]));
    const spisak=rows.filter(r=>{const k=oznaka(r);if(vidjeno[k]?.[0]===sadrzaj(r)){r.ts=vidjeno[k][1];return prije.has(k);}dozReceived.novo++;return true;});
    try{localStorage.setItem(kljuc,JSON.stringify(Object.fromEntries(rows.map(r=>[oznaka(r),[sadrzaj(r),r.ts]]))));}catch(e){}
    saveTransfers('received',spisak,projectKey);
  }
  let groupMode='project',groupOwner='',previewLayer=null;
  function grouped(direction){
    const latest=new Map();
    // Ista tri projekta u oba taba, po posljednjem potvrđenom slanju/prijemu.
    for(const r of [...transfers('received'),...transfers('sent')])latest.set(r.projectKey,Math.max(latest.get(r.projectKey)||0,r.ts||0));
    const keys=new Set([...latest].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0]))).slice(0,3).map(r=>r[0]));
    const groups=new Map();
    transfers(direction).forEach((r,index)=>{if(!keys.has(r.projectKey))return;
      const day=r.ts?new Date(r.ts).toLocaleDateString('bs-BA',{timeZone:'Europe/Sarajevo'}):'Datum nije evidentiran';
      const key=groupMode==='day'?day:r.projectKey;
      if(!groups.has(key))groups.set(key,{key,title:groupMode==='day'?day:prj(r.project),ts:0,rows:[]});
      const g=groups.get(key);g.ts=Math.max(g.ts,r.ts||0);
      // Ista vlaka poslana tri puta (svaka izmjena je novo slanje) bila je tri
      // identična reda jedan ispod drugog. Ostaje najnoviji, uz broj ponavljanja.
      const same=g.rows.find(x=>sameItem(x,r));
      if(same){same.times=(same.times||1)+1;if((r.ts||0)>(same.ts||0))Object.assign(same,{...r,index,times:same.times});}
      else g.rows.push({...r,index,times:1});
    });
    // Prikazuje se samo zadnjih TRANSFER_SHOW_MAX razmjena (poslije spajanja
    // ponavljanja) — starije potvrde nikome na terenu ne trebaju, a duga lista
    // samo usporava crtanje panela i skrol.
    const keep=new Set([...groups.values()].flatMap(g=>g.rows).sort((a,b)=>(b.ts||0)-(a.ts||0)).slice(0,TRANSFER_SHOW_MAX));
    for(const g of groups.values()){g.rows=g.rows.filter(r=>keep.has(r)).sort((a,b)=>(b.ts||0)-(a.ts||0));g.ts=g.rows.reduce((m,r)=>Math.max(m,r.ts||0),0);}
    return [...groups.values()].filter(g=>g.rows.length).sort((a,b)=>b.ts-a.ts);
  }
  function sameItem(a,b){return a.projectKey===b.projectKey&&a.uid===b.uid&&a.item===b.item&&JSON.stringify(target(a)||null)===JSON.stringify(target(b)||null);}
  function identity(r){return JSON.stringify([r.projectKey,r.uid,r.ts,r.item,r.target||null]);}
  function target(r){return r.target || (r.item?.startsWith('Vlaka · ')?{kind:'vlaka',nm:r.item.slice(8)}:null);}
  function renderTransfers() {
    if(groupOwner!==currentUid()){if(previewLayer){map.removeLayer(previewLayer);previewLayer=null;}groupOwner=currentUid();groupMode='project';}
    for(const id of ['server-group-mode','server-sent-group-mode'])if(byId(id))byId(id).value=groupMode;
    for(const direction of ['received','sent']){
      const el=byId('server-'+direction+'-items');if(!el)continue;
      const opened=new Set(Array.from(el.querySelectorAll?.('details[open]')||[],d=>d.dataset.group));
      const groups=grouped(direction);
      el.innerHTML=groups.length?groups.map(g=>{
        const authors=[...new Set(g.rows.map(r=>r.author).filter(Boolean))];
        const who=(direction==='received'?'Od: ':'Poslao: ')+authors.slice(0,3).join(', ')+(authors.length>3?' · još '+(authors.length-3):'');
        return '<details class="sp-transfer-group" data-direction="'+direction+'" data-group="'+esc(g.key)+'" '+(opened.has(g.key)?'open':'')+'><summary><div class="sp-group-title"><i aria-hidden="true">'+(direction==='received'?'↓':'↑')+'</i><b>'+esc(g.title)+'</b><em>'+stavke(g.rows.length)+'</em></div><span class="sp-group-people">'+esc(who)+'</span><span>'+ (g.ts?'Zadnje: '+esc(kratko(g.ts)):'Lokalna kopija · prijem nije evidentiran')+'</span></summary>'+g.rows.map(r=>
          '<article class="sp-transfer-item" data-direction="'+direction+'"><span class="sp-direction-badge" title="'+(direction==='received'?'Primljeno':'Potvrđeno slanje')+'">'+(direction==='received'?'↓':'✓')+'</span><div class="sp-item-main">'+(target(r)?'<button class="sp-item-map sp-ravno" data-direction="'+direction+'" data-item="'+esc(identity(r))+'" onclick="_serverTransferMap(this.dataset.direction,this.dataset.item)">'+esc(r.item)+' ↗</button>':'<b>'+esc(r.item)+'</b>')+'<small class="sp-item-context">'+(groupMode==='day'?esc(prj(r.project))+' · ':'')+esc(r.author)+(r.uid===currentUid()?' (ti)':'')+' · '+(r.ts?esc(kratko(r.ts)):'vrijeme prijema nije evidentirano')+(r.times>1?' · '+(direction==='received'?'primljeno ':'poslano ')+r.times+'×':'')+'</small></div><strong>'+(r.detail==='Potvrđeno na serveru'?'':esc(r.detail))+'</strong></article>').join('')+'</details>';
      }).join('')+(groups.reduce((n,g)=>n+g.rows.length,0)>=TRANSFER_SHOW_MAX?'<p class="sp-note">Prikazano zadnjih '+TRANSFER_SHOW_MAX+' razmjena.</p>':''):'<div class="sp-empty"><i aria-hidden="true">'+(direction==='received'?'↓':'↑')+'</i><b>'+ (direction==='received'?'Od kolega nema ništa novo':'Još nema potvrđenog slanja')+'</b><span>'+(direction==='received'?'Ovdje se vide nove i izmijenjene vlake i doznaka kolega iz zadnjih 7 dana.':'Nakon uspješnog slanja ovdje će biti potvrde za posljednja tri projekta.')+'</span></div>';

    }
  }
  function transferMap(direction,itemKey){
    if(!['received','sent'].includes(direction))return;
    const r=transfers(direction).find(r=>identity(r)===itemKey),t=r&&target(r);if(!t)return;
    let red;const id=r.projectKey?.split(':').slice(1).join(':');let layer;
    try{
      if(t.kind==='vlaka'){
        const v=model(id).rows.find(v=>v.korisnik_id===r.uid&&(t.id?v.id===t.id:v.nm===t.nm));
        if(!v||!v.pts?.length)throw Error('Vlaka više nije u lokalnoj kopiji. Preuzmi podatke projekta.');
        layer=L.polyline(v.pts.map(p=>[p.la,p.lo]),{color:'#f97316',weight:9});red=[['Dužina',metres(length(v.pts))]];
      }else{
        const c=typeof _dozLoadCachedLayers==='function'?_dozLoadCachedLayers(id):(_OL.load(_OL.DOZ_MEMBERS)||{})[currentUid()+':'+id];
        if(t.kind==='zone'){
          const m=c?.markings?.find(m=>m.id===t.id);if(!m)throw Error('Zona nije sačuvana offline. Preuzmi doznaku.');
          layer=L.geoJSON(typeof m.boundary_geojson==='string'?JSON.parse(m.boundary_geojson):m.boundary_geojson);
        }else{
          const pts=(c?.tracks||[]).filter(p=>p.user_id===r.uid).sort((a,b)=>Date.parse(a.recorded_at)-Date.parse(b.recorded_at));
          if(!pts.length)throw Error('Trag nije sačuvan offline. Preuzmi doznaku.');
          const segments=[];let previous=null;
          for(const p of pts){if(!previous||Date.parse(p.recorded_at)-Date.parse(previous.recorded_at)>300000)segments.push([]);segments.at(-1).push([p.latitude,p.longitude]);previous=p;}
          layer=L.featureGroup(segments.map(p=>p.length>1?L.polyline(p,{color:'#f97316',weight:6}):L.circleMarker(p[0],{radius:6,color:'#f97316'})));
        }
      }
      showPreview(layer,r.item,[prj(r.project),r.author],red);
    }catch(e){showToast(e.message||'Stavka nije dostupna na karti.');}
  }
  function showPreview(layer,title,sub,red,color){
    const bounds=layer.getBounds();if(!bounds.isValid())throw Error('Stavka nema ispravan položaj.');
    if(previewLayer)map.removeLayer(previewLayer);previewLayer=layer.addTo(map);
    closeSyncQueuePanel();switchTab('karta');map.invalidateSize();
    _pregledNaKarti(layer,_pregledPopupHtml(title,sub,color||'#f97316','_serverPreviewClose',red));
  }
  // Vlaka koja tek čeka slanje: geometrija je lokalna (red ili vlake[]), pa se
  // vidi i bez mreže — korisnik provjeri šta šalje PRIJE nego pritisne dugme.
  function pendingMap(projectId,nm){
    try{
      const v=model(projectId).rows.find(r=>r.korisnik_id===currentUid()&&r.nm===nm&&length(r.pts)!=null);
      if(!v)throw Error('Vlaka nije pronađena u lokalnim podacima.');
      showPreview(L.polyline(v.pts.map(p=>[p.la,p.lo]),{color:'#facc15',weight:6}),'Vlaka · '+nm,'Čeka slanje',[['Dužina',metres(length(v.pts))]],'#facc15');
    }catch(e){showToast(e.message||'Vlaka nije dostupna na karti.');}
  }
  function pendingGroups() {
    const uid=currentUid(),groups=new Map(),q=_OL.loadQueue().filter(o=>(!o._uid||o._uid===uid)&&!_SERVER_SAMO_LOKALNO.has(o.type));
    const add=(op,text,nm,uRedu,m)=>{const d=destination(op);if(!groups.has(d.key))groups.set(d.key,{...d,items:[],redN:0,vlaka:0,m:0,blok:0});const g=groups.get(d.key);const sukob=op.type==='upsert_vlaka'&&op.payload?.id&&op._lastErr?.code==='LOCAL_CONFLICT'&&(!op._uid||op._uid===uid);g.items.push({text,nm:nm||null,blok:!!op._blocked,sukob:sukob?String(op._qid??op.ts):'',err:(sukob||op._blocked)&&op._lastErr?errorHint(op._lastErr):''});if(sukob)g.sukob=true;if(uRedu)g.redN++;if(op._blocked)g.blok++;if(m!=null){g.vlaka++;g.m+=m||0;}};
    const labels={upsert_vlaka:'Vlaka',uredi_vlaku:'Ispravka vlake kolege',delete_vlaka:'Brisanje vlake',insert_projekt:'Novi projekat',update_projekt:'Podaci odjela',upsert_odjel:'Podaci odjela',insert_doz_project:'Novi odjel doznake',insert_doz_marking:'Nacrtana zona / oznaka doznake',delete_doz_marking:'Brisanje zone doznake',upsert_doz_status:'Status doznake',insert_pozari_arhiva:'Arhiva požara'};
    for(const op of q){const r=op.payload||{};add(op,(labels[op.type]||op.type)+(r.nm?' · '+r.nm:'')+(op.type==='upsert_vlaka'?' · '+metres(length(r.pts)):''),op.type==='upsert_vlaka'&&length(r.pts)!=null?r.nm:null,true,op.type==='upsert_vlaka'?length(r.pts):null);}
    (vlake||[]).forEach((v,i)=>{if(v._deleted||v._tudja||!v.projektId||v.sbId&&!(typeof _vlakaSaveTimers!=='undefined'&&_vlakaSaveTimers[i]))return;
      if(!q.some(o=>o.type==='upsert_vlaka'&&o.payload?.nm===v.nm&&o.payload?.projekt_id===v.projektId))add({payload:{projekt_id:v.projektId,korisnik_id:uid}},'Vlaka · '+v.nm+' · '+metres(length(v.pts)),length(v.pts)!=null?v.nm:null,false,length(v.pts));});
    let points=[];
    try {points=typeof FieldStore!=='undefined'&&FieldStore.ready?FieldStore.view(uid):JSON.parse(localStorage.getItem(_DOZ_TRACK_BUF_KEY)||'[]').filter(p=>p.user_id===uid);}catch(e){}
    const gps=new Map();for(const p of points){const id=p.project_id;gps.set(id,(gps.get(id)||0)+1);}
    for(const [id,count] of gps)add({payload:{project_id:id,user_id:uid}},'Snimljeni pojas doznake · '+tacke(count));
    return [...groups.values()];
  }
  function renderPending() {
    const el=byId('server-send-preview');if(!el)return;
    const groups=pendingGroups();
    const loading=typeof FieldStore!=='undefined'&&!FieldStore.ready;
    const total=groups.reduce((n,g)=>n+g.items.length,0);
    const greska=s=>s.err?'<small class="sp-item-err">'+esc(s.err)+'</small>':'';
    const item=(g,s)=>'<li'+(s.blok?' class="sp-item-blok"':'')+'>'+(s.nm&&g.key.startsWith('project:')?'<button type="button" class="sp-item-map sp-ravno" data-project="'+esc(g.key.slice(8))+'" data-nm="'+esc(s.nm)+'" onclick="_serverPendingMap(this.dataset.project,this.dataset.nm)">'+esc(s.text)+' ↗</button>':esc(s.text))+greska(s)+(s.sukob?'<span class="sp-sukob">'+[['Pošalji moju',true],['Zadrži serversku',false]].map(([t,m])=>'<button type="button" class="sp-ravno" data-q="'+esc(s.sukob)+'" onclick="_syncSukob(this.dataset.q,'+m+')">'+t+'</button>').join('')+'</span>':'')+'</li>';
    const km=m=>m>=1000?(m/1000).toFixed(1).replace('.',',')+' km':Math.round(m)+' m';
    const ostalo=g=>g.items.length-g.vlaka;
    const meta=g=>'<span class="sp-group-meta">'+(g.uid&&g.uid!==currentUid()?'<span>Šalje: '+esc(name(g.uid))+'</span>':'')+(g.vlaka?'<i>'+g.vlaka+' vlak'+(g.vlaka===1?'a':g.vlaka<5?'e':'a')+' · '+km(g.m)+'</i>':'')+(ostalo(g)?'<i>'+(g.vlaka?'+ ':'')+stavke(ostalo(g))+'</i>':'')+(g.blok?'<i class="sp-chip-blok">'+g.blok+' odbijeno</i>':'')+'</span>';
    el.innerHTML='<h3 class="sp-section-heading">Šta će biti poslano'+(total?' <span class="sp-count">'+stavke(total)+'</span>':'')+'</h3>'+(loading?'<p class="sp-note">Učitavanje lokalnog GPS dnevnika…</p>':'')+(groups.length?groups.map(g=>'<details class="sp-send-group'+(g.blok?' sp-ima-blok':'')+'"'+(groups.length===1||g.blok||g.sukob?' open':'')+'><summary><b>'+esc(g.label)+'</b>'+meta(g)+'</summary><ul>'+g.items.slice(0,40).map(s=>item(g,s)).join('')+'</ul>'+(g.redN?'<button type="button" class="sp-odbaci sp-ravno" data-key="'+esc(g.key)+'" onclick="_serverOdbaci(this.dataset.key)">Odbaci ('+g.redN+')</button>':'')+(g.items.length>40?'<span>Još '+stavke(g.items.length-40)+' — pregledaj Za slanje.</span>':'')+'</details>').join(''):loading?'':'<div class="sp-empty sp-all-sent"><i aria-hidden="true">✓</i><b>Sve je poslano</b><span>Na telefonu nema izmjena koje čekaju server.</span></div>')+'<p class="sp-note">Fotografije, obični tragovi, dnevnik i tekstualne oznake ostaju na telefonu.</p>';
  }
  let exchange=null;
  function errorHint(error){
    const code=String(error?.code||''),message=String(error?.message||'');
    if(code==='42501'||/row.level security|permission denied/i.test(message))return 'Server je odbio pristup. Provjeri odobrenje naloga i članstvo u projektu.';
    if(code==='23503'||code==='TARGET_NOT_FOUND')return 'Ciljani projekat nije dostupan na serveru. Pošalji projekat i provjeri članstvo.';
    if(code==='NO_CONFIRMATION')return 'Potvrda servera nedostaje. Podaci ostaju za ponovni pokušaj.';
    if(code==='OWNER_CHANGED')return 'Nalog je promijenjen; ponovi razmjenu nakon prijave.';
    if(/fetch|network|socket|timeout/i.test(message))return 'Veza je prekinuta ili prespora. Ponovi kada signal bude bolji.';
    return message.slice(0,220);
  }
  function exchangeKey(owner){return 'tvlake_server_exchange_v1_'+owner;}
  function renderExchange(){
    const el=byId('server-exchange-status');if(!el)return;
    const owner=currentUid();let state=exchange?.owner===owner?exchange:null;
    if(!state)try{state=JSON.parse(localStorage.getItem(exchangeKey(owner))||'null');}catch(e){}
    const button=byId('syncq-posalji'),busy=!!_serverRazmjena.busy||_serverSaljem||!!serverPosalji._priprema||_serverPrimljenoBusy||!!_serverPreuzmiDoznaku.busy;
    if(button){button.disabled=busy;button.textContent=_serverRazmjena.busy?'⇅ '+(state?.phase||'Razmjena u toku…'):'⇅ Pošalji i primi';}
    if(!state||state.owner!==owner){el.innerHTML='';return;}
    const symbols={waiting:'○',working:'↻',ok:'✓',partial:'!',error:'!'};
    const steps=[['send','Slanje'],['vlake','Prijem vlaka'],['doz','Prijem doznake']];
    const problem=steps.find(([key])=>['partial','error'].includes(state[key]?.state));
    const complete=steps.every(([key])=>state[key]?.state==='ok');
    const tone=problem?'partial':busy?'working':complete?'ok':'waiting';
    const text=problem?problem[1]+': '+state[problem[0]].text:busy?(state.phase||'Razmjena u toku…'):complete?'Slanje i prijem završeni':'Razmjena nije završena';
    const expanded=el.querySelector?.('details')?.open;
    el.innerHTML='<details class="sp-exchange-details" data-state="'+tone+'" '+(expanded?'open':'')+'><summary><b>'+symbols[tone]+' '+esc(text)+'</b><span>Detalji razmjene</span></summary><div class="sp-exchange-steps">'+steps.map(([key,label])=>{const step=state[key]||{state:'waiting',text:'Čeka'};return '<div data-state="'+esc(step.state)+'"><b>'+symbols[step.state]+' '+label+'</b><span>'+esc(step.text)+'</span></div>';}).join('')+'</div><small>'+(_serverRazmjena.busy?'Razmjena traje — sačekaj završetak.':'Posljednji pokušaj: '+esc(timestamp(state.ts)))+'</small></details>';
  }
  async function exchangeData(){
    if(_serverRazmjena.busy||_serverSaljem||serverPosalji._priprema||_serverPrimljenoBusy||_serverPreuzmiDoznaku.busy)return;
    const owner=currentUid();if(!owner||!sbProfile){showToast('Prijavi se za slanje i prijem podataka.');return;}
    if(navigator.onLine===false){showToast('Bez signala — podaci ostaju na telefonu. Pritisni Pošalji i primi kada bude veze.');return;}
    const selected=typeof _dozSelId!=='undefined'?_dozSelId:null;
    _serverRazmjena.busy=true;
    exchange={owner,ts:Date.now(),phase:'Šaljem izmjene…',send:{state:'working',text:'Priprema lokalnog rada'},vlake:{state:'waiting',text:'Nakon slanja'},doz:{state:'waiting',text:'Nakon prijema vlaka'}};
    const alive=()=>currentUid()===owner;
    async function run(key,phase,action,describe){
      if(!alive())return;exchange.phase=phase;exchange[key]={state:'working',text:phase};renderExchange();
      let result;try{result=await action();}catch(e){result={ok:false,error:e};}
      if(!alive())return;exchange[key]=describe(result);
      if(!result?.ok&&result?.error){const hint=errorHint(result.error);if(hint)exchange[key].text+=' · '+hint;}
      renderExchange();
    }
    try{
      renderExchange();
      let poslano=0,prijem='';
      await run('send','Šaljem izmjene…',async()=>{const r=await serverPosalji();poslano=r?.poslano||0;return r;},r=>r?.ok?{state:'ok',text:'Sve pripremljene izmjene su potvrđene'}:{state:r?.partial?'partial':'error',text:r?.pending? stavke(r.pending)+' čeka — ponovi razmjenu':'Slanje nije završeno — rad ostaje na telefonu'});
      if(!alive())return;
      await run('vlake','Preuzimam vlake…',async()=>{const r=await serverPreuzmiDijeljeno();prijem=r?.tekst||'';return r;},r=>r?.ok?{state:'ok',text:r.tekst||'Vlake su preuzete'}:{state:'error',text:'Prijem nije završen — koristi lokalnu kopiju'});
      if(!alive())return;
      await run('doz','Preuzimam doznaku…',async()=>{const r=await _serverPreuzmiDoznaku(selected);if(exchange)exchange.dozNovo=r?.novo||0;return r;},r=>r?.ok?{state:'ok',text:r.label+(r.open?(r.novo?' · '+r.novo+' novo':' · ništa novo'):' · za pojaseve otvori odjel')}:{state:r?.selectionChanged?'partial':'error',text:r?.selectionChanged?'Promijenjen je odjel tokom razmjene. Ponovi prijem za otvoreni odjel.':'Doznaka nije preuzeta — koristi lokalnu kopiju'});
      if(!alive())return;
      exchange.ts=Date.now();exchange.phase='Završeno';
      try{localStorage.setItem(exchangeKey(owner),JSON.stringify(exchange));}catch(e){}
      const ok=['send','vlake','doz'].every(k=>exchange[k].state==='ok');
      showToast(ok?'✓ '+(poslano?'Poslano: '+stavke(poslano)+'. ':'Sve je poslano. ')+prijem+(exchange.dozNovo?' Doznaka: '+exchange.dozNovo+' novo.':''):'Razmjena nije završena u cijelosti. Pregledaj statuse i ponovi kada bude veze.');
    }finally{
      _serverRazmjena.busy=false;
      if(!alive())exchange=null;
      render();if(typeof _tabServerCounts==='function')_tabServerCounts();
    }
  }
  function render() {
    renderExchange();
    const p = sync(), context=byId('server-project-label');
    if(context)context.textContent=label(p);
    const dz=byId('server-doz-status');
    if(dz){let saved=null;try{saved=JSON.parse(localStorage.getItem('tvlake_server_doz_received_'+currentUid())||'null');}catch(e){}
      dz.textContent=saved?'Doznaka: '+saved.label+' · primljeno '+timestamp(saved.ts):'Prijem doznake: lista odjela i zone / GPS pojasevi odjela koji je otvoren u Doznaci.';}
    const who = byId('server-identity');
    if (who) who.textContent = 'Prijavljen: ' + name(currentUid()) + (p ? ' · ' + (p.korisnik_id===currentUid() ? 'Vlasnik projekta' : 'Član / pregled projekta') : '');
    const root = byId('server-project-view'); if (!root) return;
    const m = model(), query = search.trim().toLocaleLowerCase('bs');
    if(author && !m.authors.some(a=>a.id===author))author='';
    const rows = m.rows.filter(r => (!author || r.korisnik_id===author) && (r.nm+' '+r.ime).toLocaleLowerCase('bs').includes(query));
    page = Math.max(0,Math.min(page,Math.ceil(rows.length/size)-1));
    const input = byId('server-project-search'); if(input && input.value !== search) input.value=search;
    const summary=byId('server-project-summary');
    const sent=Object.values(history()).filter(x=>Number.isFinite(x?.ts)).sort((a,b)=>b.ts-a.ts)[0];
    if(summary)summary.innerHTML='<div class="sp-times"><div data-direction="sent"><span>↑ Posljednje slanje s ovog telefona</span><b>'+esc(timestamp(sent?.ts))+'</b>'+(sent?'<small>'+esc(sent.label)+'<br>Poslao: '+esc(sent.ime)+'</small>':'')+'</div><div data-direction="received"><span>↓ Posljednji prijem ovog projekta</span><b>'+esc(timestamp(m.downloaded?.ts))+'</b></div></div>';
    renderPending();
    renderTransfers();
    const authors=byId('server-project-authors');
    if(authors)authors.innerHTML=m.authors.length ? '<div class="sp-authors"><button aria-pressed="'+(!author)+'" data-author="" onclick="_serverProjektAuthor(this.dataset.author)"><b>Svi</b></button>'+m.authors.map(a=>'<button aria-pressed="'+(author===a.id)+'" data-author="'+esc(a.id)+'" onclick="_serverProjektAuthor(this.dataset.author)"><b>'+esc(a.ime)+'</b></button>').join('')+'</div>' : '';
    const list=byId('server-project-list');
    if(list) list.innerHTML=rows.length ? '<div class="sp-table-head"><span>Vlaka / projektant</span><span>Dužina</span></div>'+rows.slice(page*size,(page+1)*size).map(r=>
      '<div class="sp-vlaka"><div><b>'+esc(r.nm)+'</b><span>'+(r.pending||r.deleting?'Šalje: ':'Poslao: ')+esc(r.ime)+(r.korisnik_id===currentUid()?' · ti':'')+'</span><small class="'+(r.pending||r.deleting||r.stale?'sp-pending':'sp-confirmed')+'">'+esc(r.status)+'</small></div><strong>'+metres(r.metres)+'</strong></div>').join('') :
      '<div class="sp-empty">'+(query || author ? 'Nema vlaka za ovu pretragu.' : p ? 'Još nema vlaka na ovom telefonu. Osvježi server da preuzmeš zajednički spisak.' : 'Odaberi ili napravi projekat u sekciji Projekti.')+'</div>';
    const nav=byId('server-project-pager');
    if(nav) nav.innerHTML=rows.length>size ? '<button onclick="_serverProjektPage('+ (page-1)+')" '+(!page?'disabled':'')+'>‹ Prethodno</button><span>'+(page*size+1)+'–'+Math.min(rows.length,(page+1)*size)+' / '+rows.length+'</span><button onclick="_serverProjektPage('+(page+1)+')" '+((page+1)*size>=rows.length?'disabled':'')+'>Sljedeće ›</button>' : '';
    for(const id of ['server-project-print','server-project-map']) if(byId(id)) byId(id).disabled=!p || (id==='server-project-print' && !m.rows.length);
    const download = byId('server-project-refresh'); if(download) download.disabled=_serverPrimljenoBusy || !p;
  }
  function report() {
    const m=model();if(!m.project || !m.rows.length)return;
    const html='<!DOCTYPE html><html lang="bs"><meta charset="utf-8"><title>Vlake projekta</title><style>body{font:14px Arial;color:#172033;margin:30px}table{width:100%;border-collapse:collapse}td,th{padding:9px;border-bottom:1px solid #ccd3dc;text-align:left}td:nth-child(3){text-align:right}h1{font-size:22px}small{color:#475569}tr{break-inside:avoid}</style><h1>'+esc(label(m.project))+'</h1><p>'+m.rows.length+' vlaka · '+metres(m.total)+' ukupno</p><p>Projektanti i vlake — zadnji dostupni podaci na ovom telefonu. Neposlane stavke su označene.</p><table><thead><tr><th>Vlaka</th><th>Projektant</th><th>Dužina</th><th>Status</th></tr></thead><tbody>'+m.rows.map(r=>'<tr><td>'+esc(r.nm)+'</td><td>'+esc(r.ime)+'</td><td>'+metres(r.metres)+'</td><td>'+esc(r.status)+'</td></tr>').join('')+'</tbody></table><p><b>Ukupno: '+metres(m.total)+'</b>'+(m.incomplete?' · Nepotpuna geometrija: '+m.incomplete:'')+'</p></html>';
    const breakdown='<h2>Pregled po projektantima</h2>'+m.authors.map(a=>'<p><b>'+esc(a.ime)+'</b>: '+a.count+' vlaka · '+metres(a.total)+(a.incomplete?' · bez potpune dužine: '+a.incomplete:'')+'</p>').join('');
    _openOrDownloadReport(html.replace('</html>',breakdown+'</html>'),'Vlake_'+m.project.odjel);
  }
  // Odbaci: izbacuje iz REDA stavke jedne grupe (npr. projekat tuđeg naloga koji server trajno odbija).
  // Lokalni podaci (vlake, tragovi, GPS pojas) se NE brišu; samo se odustaje od slanja ove grupe.
  async function odbaci(key){
    const uid=currentUid();if(!uid)return;
    const mojaGrupa=op=>(!op._uid||op._uid===uid)&&!_SERVER_SAMO_LOKALNO.has(op.type)&&destination(op).key===key;
    const n=_OL.loadQueue().filter(mojaGrupa).length;if(!n)return;
    if(!await _dlgConfirm('Odbaciti '+n+' stavki iz reda za slanje? Podaci ostaju na telefonu, samo se više neće slati na server.',{title:'Odbaci',okLabel:'Odbaci',danger:true}))return;
    _redUkloni(mojaGrupa);
    try{_updSyncBadge();}catch(e){}
    renderPending();try{if(typeof _serverSazetakRender==='function')_serverSazetakRender();}catch(e){}
    showToast('Odbačeno: '+n+' stavki');
  }
  Object.assign(window,{
    _serverPokaziOdbijeno(){_tabServer('send');document.querySelector('#server-send-preview .sp-ima-blok')?.scrollIntoView({block:'start'});},
    _serverOdbaci:odbaci,_serverRazmjena:exchangeData,_serverRazmjenaStatus:renderExchange,
    _serverPanelSazetak(n,st,z){renderPending();renderExchange();
      const stanje=_serverSaljem?'Šaljem…':serverPosalji._priprema?'Pripremam…':'';
      const veza=st==='nema'?'Bez veze':st==='slaba'?'Slab signal':st==='dobra'?'Veza u redu':'Veza nije izmjerena';
      const zadnje=z&&typeof _fmtAgo==='function'?String(_fmtAgo(z)).toLowerCase():'nikad';
      const hint=byId('server-hint');
      if(hint)hint.textContent=st==='nema'?'Nema signala — rad je sačuvan na telefonu.':'Šalje izmjene iz svih projekata i prima podatke kolega.';
      const naslov=stanje||(n.stavki?broj(n.stavki,'izmjena čeka','izmjene čekaju','izmjena čeka')+' slanje':'Sve je poslano');
      return '<div class="sp-transfer sp-hero" data-stanje="'+(stanje?'radi':n.stavki?(n.blok?'blok':'ceka'):'prazno')+'"><span class="sp-hero-n" aria-hidden="true">'+(stanje?'↻':n.stavki?(n.stavki>99?'99+':n.stavki):'✓')+'</span><div class="sp-hero-meta"><b>'+esc(naslov)+'</b><small><span class="sp-veza" data-st="'+esc(st||'')+'">'+esc(veza)+'</span> · zadnje slanje: '+esc(zadnje)+'</small></div></div>'+
        (n.blok?'<button type="button" class="sp-hero-blok sp-ravno" onclick="_serverPokaziOdbijeno()">⚠ Odbijeno na serveru: '+stavke(n.blok)+'<span>Vidi zašto ›</span></button>':'');},
    _serverTransferConfirmed:confirmed,_serverPendingGroups:pendingGroups,_serverTransfers:transfers,_serverDozReceived:dozReceived,
    _serverTransferGroups:grouped,_serverTransferCount:direction=>grouped(direction).reduce((n,g)=>n+g.rows.length,0),_serverTransferMap:transferMap,_serverPendingMap:pendingMap,
    _serverTransferGroup(value){groupMode=value==='day'?'day':'project';groupOwner=currentUid();renderTransfers();},
    _serverPreviewClose(){if(previewLayer)map.removeLayer(previewLayer);previewLayer=null;},
    async _serverPreuzmiDoznaku(selectedId=typeof _dozSelId!=='undefined'?_dozSelId:null){
      if(_serverPreuzmiDoznaku.busy)return {ok:false};
      const uid=currentUid();if(!uid||navigator.onLine===false)return {ok:false};
      _serverPreuzmiDoznaku.busy=true;const btn=byId('server-doz-refresh');if(btn)btn.disabled=true;
      try{
        _mrezaSila(60000);
        if(await dozLoadOdjeli()!==true)throw Error('Odjeli nisu preuzeti');
        if(currentUid()!==uid)return {ok:false,ownerChanged:true};
        if(selectedId!==_dozSelId)return {ok:false,selectionChanged:true};
        const id=selectedId,odjel=(_dozOdjeli||[]).find(o=>o.id===id);
        let label='Lista odjela';
        if(odjel){if(await dozLoadLayers(id,{strict:true})!==true)throw Error('Slojevi nisu preuzeti');label=odjel.name+' — zone, članovi i GPS pojasevi';}
        if(currentUid()!==uid)return {ok:false,ownerChanged:true};
        if(selectedId&&!odjel)throw Error('Otvoreni odjel nije u preuzetom spisku');
        localStorage.setItem('tvlake_server_doz_received_'+uid,JSON.stringify({ts:Date.now(),label}));
        if(!_serverRazmjena.busy)showToast(odjel?'✓ Doznaka preuzeta i sačuvana offline':'✓ Odjeli doznake preuzeti. Otvori odjel za njegove zone i pojaseve.');
        return {ok:true,label,open:!!odjel,novo:odjel?dozReceived.novo||0:0};
      }catch(e){showToast('⚠ Preuzimanje doznake nije završeno — '+e.message);return {ok:false,error:e};}
      finally{_serverPreuzmiDoznaku.busy=false;if(btn)btn.disabled=false;render();}
    },
    _serverPanelRender:render,_serverProjektModel:model,_serverProjektPreuzeto:downloaded,_serverRazlika:razlika,_serverOpContext:opContext,
    _serverProjektAuthor(value){sync();author=String(value);page=0;render();},
    _serverProjektSearch(value){search=String(value);page=0;render();},
    _serverProjektPage(value){page=Math.max(0,value|0);render();byId('server-project-list')?.scrollIntoView({block:'start'});},
    _serverProjektDopuni(id,rows){const m=metadata(id);if(!m)return;let changed=false;for(const r of rows)if(r.id&&!m.ids.includes(r.id)){m.ids.push(r.id);changed=true;}if(changed)try{localStorage.setItem('tvlake_server_project_v1_'+currentUid()+'_'+id,JSON.stringify(m));}catch(e){}},
    async _serverProjektRefresh(){const p=sync();if(!p)return;const uid=currentUid();await serverPreuzmiDijeljeno(p.id);if(currentUid()===uid){render();if(typeof _tabServerCounts==='function')_tabServerCounts();}},
    _serverProjektReport:report,
    async _serverProjektMap(){const p=sync();if(!p)return;const uid=currentUid();closeSyncQueuePanel();await aktivirajProjekt(p.id);if(currentUid()===uid)switchTab('karta');}
  });
})();
