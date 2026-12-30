'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=require('./_izvor').izvor();
function fn(name){const start=html.search(new RegExp('(?:async )?function '+name+'\\('));assert.ok(start>=0,name);let d=0;for(let i=html.indexOf('{',start);i<html.length;i++){if(html[i]==='{')d++;if(html[i]==='}'&&--d===0)return html.slice(start,i+1);}throw Error(name);}
const ids=['server-exchange-status','syncq-posalji','server-doz-status','server-doz-refresh','server-received-items','server-sent-items','data-server-sent','server-project-label','server-send-preview','server-identity','server-project-view','server-project-summary','server-project-authors','server-project-search','server-project-list','server-project-pager','server-project-print','server-project-map','server-project-refresh','data-server-tabs','data-server-received','syncq-list','data-server-pager','data-server-empty'];
const pts=[{la:44,lo:16},{la:44.001,lo:16}];
const row=(nm,uid='other',id=nm)=>({nm,korisnik_id:uid,projekt_id:'P',id,pts,projektant_ime:uid==='other'?'Amir Kolega':'Emina Projektant'});
function setup(){const elements=new Map(ids.map(id=>[id,{innerHTML:'',textContent:'',value:'',style:{},scrollIntoView(){}}])),store=new Map(),queue=[],cache=[],serverRows=[],reports=[],calls=[];
const e={console,sbUser:{id:'me'},sbProfile:{ime:'Emina',prezime:'Projektant'},_projekti:[{id:'P',gj:'GJ Test',odjel:'105',korisnik_id:'me',clanovi:[{korisnik_id:'other'}]},{id:'Q',gj:'Drugi GJ',odjel:'206',korisnik_id:'other',clanovi:[{korisnik_id:'me'}]},{id:'foreign',korisnik_id:'foreign',clanovi:[]}],_aktivniProjektId:'P',vlake:[],_vlakaSaveTimers:{},_dozOdjeli:[],kolegeMap:{other:{ime:'Amir Kolega'}},
 localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
 document:{getElementById:id=>elements.get(id)||null},window:null,
 _OL:{VLAKE:'cache',load:()=>serverRows,loadQueue:()=>queue},_kvcLoad:id=>cache.filter(r=>r.projekt_id===id),
 _escHtml:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'),
 _SERVER_SAMO_LOKALNO:new Set(['upsert_trag','upsert_log','upsert_labels','delete_trag']),_serverPrimljenoBusy:false,_serverSaljem:false,
 isAdmin:()=>false,isVodeci:()=>false,_openOrDownloadReport:(html,name)=>reports.push({html,name}),
 closeSyncQueuePanel(){},aktivirajProjekt:async id=>calls.push(id),switchTab(){},serverPosalji(){},_fmtAgo:()=> 'maloprije',
 _serverPrimljenoUcitaj:()=>e.received||[],_vlTrazi:'',_vlSort:'naziv',_vlSamoStrme:false,_activeTab:'karta',navigator:{onLine:true},showToast:m=>calls.push(m),_mrezaSila(){},
 _dozSelId:null,_dozLinkedProjektId:null,
 serverPreuzmiDijeljeno:async id=>calls.push(id),openSyncQueuePanel:()=>e._tabServerPrepare(queue)};
e.window=e;vm.createContext(e);vm.runInContext([fn('dst'),fn('calcL')].join('\n'),e);vm.runInContext(fs.readFileSync('static/js/tab-data.js','utf8'),e);vm.runInContext(fs.readFileSync('static/js/server-panel.js','utf8'),e);
return{e,elements,store,queue,cache,serverRows,reports,calls};}
const tests=[];const test=(n,f)=>tests.push([n,f]);
test('projekat objedinjuje vlastite i kolegine vlake, imena i dužine',()=>{const h=setup();h.cache.push(row('T1'));h.e.vlake.push({nm:'T2',sbId:'mine',projektId:'P',pts,projektantIme:'Emina Projektant'});const m=h.e._serverProjektModel();assert.equal(m.rows.length,2);assert.ok(m.total>222&&m.total<224);assert.deepEqual(Array.from(m.rows,r=>r.ime),['Amir Kolega','Emina Projektant']);});
test('iste oznake dva projektanta su dvije vlake',()=>{const h=setup();h.cache.push(row('T1','other','a'),row('T1','me','b'));assert.equal(h.e._serverProjektModel().rows.length,2);});
test('dupla serverska/lokalna kopija ima jedan red, živ snimak pobjeđuje stariji queue',()=>{const h=setup();h.cache.push(row('T1','me','a'));h.serverRows.push(row('T1','me','a'));h.queue.push({type:'upsert_vlaka',payload:row('T1','me','a')});h.e.vlake.push({nm:'T1',sbId:'a',projektId:'P',pts:[...pts,{la:44.002,lo:16}]});const m=h.e._serverProjektModel();assert.equal(m.rows.length,1);assert.equal(m.rows[0].pts.length,3);assert.equal(m.rows[0].pending,true);});
test('zbir ne spaja krajeve međusobno udaljenih vlaka',()=>{const h=setup();h.cache.push(row('T1'),{...row('T2'),pts:[{la:45,lo:17},{la:45.001,lo:17}]});assert.ok(h.e._serverProjektModel().total<225);});
test('neispravna geometrija nije lažna nulta dužina niti spoj preko greške',()=>{const h=setup();h.cache.push({...row('T1'),pts:[pts[0],{la:null,lo:16},pts[1]]});const m=h.e._serverProjektModel();assert.equal(m.rows[0].metres,null);assert.equal(m.incomplete,1);assert.equal(m.total,0);});
test('vlasnik i član vide iste zajedničke serverske podatke',()=>{const h=setup();h.cache.push(row('T1','me'),row('T2'));assert.equal(h.e._serverProjektModel().rows.length,2);h.e.sbUser={id:'other'};assert.equal(h.e._serverProjektModel().rows.length,2);});
test('tuđe neposlane operacije nisu u listi drugog naloga',()=>{const h=setup();h.queue.push({_uid:'other',type:'upsert_vlaka',payload:row('T3')});assert.equal(h.e._serverProjektModel().rows.length,0);});
test('Server prati samo aktivni dostupan projekat bez zasebnog izbora',()=>{const h=setup();h.e._serverPanelRender();assert.equal(h.e._serverProjektModel().project.id,'P');h.e._aktivniProjektId='Q';assert.equal(h.e._serverProjektModel().project.id,'Q');h.e._aktivniProjektId='foreign';assert.equal(h.e._serverProjektModel().project,null);assert.ok(!html.includes('id="server-project-select"'));});
test('promjena naloga poništava odabrani projekat i metapodatke preuzimanja',()=>{const h=setup();h.e._serverProjektPreuzeto('P',[row('T1')]);h.e.sbUser={id:'foreign'};assert.equal(h.e._serverProjektModel().project,null);assert.equal(h.e._serverProjektModel().downloaded,null);});
test('pretraga i stranice ne skraćuju zbir i puni ispis (145 vlaka)',()=>{const h=setup();for(let i=1;i<=145;i++)h.cache.push(row('T'+i));h.e._serverPanelRender();assert.equal((h.elements.get('server-project-list').innerHTML.match(/class="sp-vlaka"/g)||[]).length,60);h.e._serverProjektPage(2);assert.equal((h.elements.get('server-project-list').innerHTML.match(/class="sp-vlaka"/g)||[]).length,25);h.e._serverProjektSearch('T145');h.e._serverProjektReport();assert.equal((h.reports[0].html.match(/<tr><td>/g)||[]).length,145);assert.ok(h.reports[0].html.includes('Amir Kolega'));});
test('preimenovanje po istom ID-ju ne duplicira vlaku',()=>{const h=setup();h.serverRows.push(row('T1','other','a'));h.cache.push(row('T2','other','a'));assert.deepEqual(Array.from(h.e._serverProjektModel().rows,r=>r.nm),['T2']);});
test('lokalna vlaka u debounce-u nije označena kao već poslana',()=>{const h=setup();h.e.vlake.push({nm:'T1',sbId:'a',projektId:'P',pts});h.e._vlakaSaveTimers[0]=1;assert.equal(h.e._serverProjektModel().rows[0].pending,true);});
test('kopija koja nedostaje u zadnjem preuzimanju ostaje i ima jasno označen status',()=>{const h=setup();h.cache.push(row('T1'));h.e._serverProjektPreuzeto('P',[]);assert.equal(h.e._serverProjektModel().rows[0].stale,true);});
test('novi realtime ID dopunjava pregled bez lažne oznake zastarjele kopije',()=>{const h=setup();h.e._serverProjektPreuzeto('P',[]);h.cache.push(row('T2'));h.e._serverProjektDopuni('P',[row('T2')]);assert.equal(h.e._serverProjektModel().rows[0].stale,false);});
test('Primljeno broji i projekte vlasnika, lokalne operacije se ne broje kao slanje',()=>{const h=setup();h.e._serverProjektPreuzeto('P',[row('T1')]);h.e._serverProjektPreuzeto('Q',[{...row('T2'),projekt_id:'Q'}]);h.queue.push({type:'upsert_trag',_uid:'me'}, {type:'delete_vlaka',_uid:'me'});h.e._tabServerCounts();assert.match(h.elements.get('data-server-tabs').innerHTML,/Primljeno \(2\)/);assert.match(h.elements.get('data-server-tabs').innerHTML,/Za slanje \(1\)/);});
test('Za slanje je početni tab; Primljeno i Poslano su odvojeni',()=>{const h=setup();h.e._tabServerPrepare([]);assert.equal(h.elements.get('server-send-preview').hidden,false);assert.equal(h.elements.get('server-project-view').hidden,true);assert.equal(h.elements.get('syncq-list').hidden,false);h.e._tabServer('received');assert.equal(h.elements.get('server-project-view').hidden,false);assert.equal(h.elements.get('syncq-list').hidden,true);h.e._tabServer('sent');assert.equal(h.elements.get('server-project-view').hidden,true);assert.equal(h.elements.get('data-server-received').hidden,true);assert.equal(h.elements.get('data-server-sent').hidden,false);h.e._tabServer('send');assert.equal(h.elements.get('syncq-list').hidden,false);});
test('HTML nazivi projekta/projektanta i ispis su escapirani',()=>{const h=setup();h.e._projekti[0].gj='<img src=x onerror=alert(1)>';h.cache.push({...row('<script>'),projektant_ime:'<svg onload=x>'});h.e._serverPanelRender();h.e._serverProjektReport();assert.ok(!h.elements.get('server-project-list').innerHTML.includes('<svg'));assert.ok(!h.reports[0].html.includes('<img'));assert.ok(h.reports[0].html.includes('&lt;svg'));});
test('refresh čita aktivni projekat, bez mijenjanja karte',async()=>{const h=setup();h.e._aktivniProjektId='Q';h.e._serverPanelRender();await h.e._serverProjektRefresh();assert.deepEqual(h.calls,['Q']);assert.equal(h.e._aktivniProjektId,'Q');});
test('preuzimanje vlastitih vlaka čuva žive neposlane izmjene i snimanje',()=>{const h=setup();const applied=[];h.e._applyVlakeRows=r=>applied.push(...r);h.e.vlake.push({nm:'T1',sbId:'a',projektId:'P',pts:[...pts,{la:44.002,lo:16}]});h.e._vlakaSaveTimers[0]=1;vm.runInContext(fn('_serverPrimijeniMojeVlake'),h.e);h.e._serverPrimijeniMojeVlake([row('T1','me','a'),row('T2','me','b')],'me');assert.deepEqual(applied.map(r=>r.nm),['T2']);assert.equal(h.e.vlake[0].pts.length,3);delete h.e._vlakaSaveTimers[0];h.e.recOn=true;h.e.actI=0;h.e._serverPrimijeniMojeVlake([row('T1','me','a')],'me');assert.equal(applied.length,1);});
test('keš preimenovane vlake čuva ID, projektanta, reviziju i samo novi naziv',()=>{const h=setup();h.e._KVC_KEY='kvc';h.e._serverPrimljenoZapamti=()=>{};vm.runInContext(fn('_kvcSave'),h.e);h.e._kvcSave('P',[row('T1','other','a')]);h.e._kvcSave('P',[{...row('T2','other','a'),rev:7}]);const cached=JSON.parse(h.store.get('kvc')).P;assert.deepEqual(Object.keys(cached),['other::T2']);assert.equal(cached['other::T2'].ime,'Amir Kolega');assert.equal(cached['other::T2'].rev,7);});
test('zbir po projektantima čuva različite naloge sa istim imenom',()=>{const h=setup();h.cache.push({...row('T1','other','a'),projektant_ime:'Isto ime'},{...row('T2','me','b'),projektant_ime:'Isto ime'});const m=h.e._serverProjektModel();assert.equal(m.authors.length,2);assert.equal(m.authors.reduce((n,a)=>n+a.total,0),m.total);assert.equal(m.authors[0].count,1);});
test('filter projektanta koristi nalog, ispis i zbir ostaju cijeli projekat',()=>{const h=setup();h.cache.push(row('T1'),row('T2','me','b'));h.e._serverProjektAuthor('other');const list=h.elements.get('server-project-list').innerHTML;assert.ok(list.includes('T1'));assert.ok(!list.includes('T2'));h.e._serverProjektReport();assert.ok(h.reports[0].html.includes('T2'));assert.ok(h.reports[0].html.includes('Pregled po projektantima'));h.e._serverProjektAuthor('');assert.ok(h.elements.get('server-project-list').innerHTML.includes('T2'));});
test('oštećen ali validan JSON metapodataka ne ruši Server',()=>{const h=setup();h.cache.push(row('T1'));h.store.set('tvlake_server_project_v1_me_P',JSON.stringify({ts:10,ids:{bad:true}}));h.e._serverPanelRender();assert.equal(h.e._serverProjektModel().downloaded,null);h.e._serverProjektDopuni('P',[row('T2')]);assert.ok(h.elements.get('server-project-list').innerHTML.includes('T1'));});
test('pregled slanja grupiše sve projekte, zone i GPS bez tuđeg reda',()=>{const h=setup();h.queue.push({type:'upsert_vlaka',_uid:'me',payload:row('T1','me')},{type:'upsert_vlaka',_uid:'me',payload:{...row('T2','me'),projekt_id:'Q'}},{type:'upsert_vlaka',_uid:'other',payload:row('T3')},{type:'insert_doz_marking',_uid:'me',payload:{project_id:'D',user_id:'me'}});h.e._dozOdjeli=[{id:'D',name:'Odjel doznake 107'}];h.e.FieldStore={ready:true,view:()=>[{project_id:'D',user_id:'me'}]};h.e._serverPanelRender();const g=h.e._serverPendingGroups();assert.equal(g.length,3);const v=h.elements.get('server-send-preview').innerHTML;for(const text of ['GJ Test','Drugi GJ','Odjel doznake 107','T1','T2','Nacrtana zona','1 GPS tačka'])assert.ok(v.includes(text),text);assert.ok(!v.includes('T3'));assert.ok(!h.elements.get('server-project-summary').innerHTML.includes('sp-metrics'));});
test('vrijeme slanja zapisuje se samo za potvrdu u ručnom slanju i za isti nalog',()=>{const h=setup(),op={type:'upsert_vlaka',payload:row('T1','me')};h.e._serverTransferConfirmed(op,'me');assert.equal(h.store.size,0);h.e._serverSaljem=true;h.e._serverTransferConfirmed(op,'other');assert.equal(h.store.size,0);h.e._serverTransferConfirmed(op,'me');let d=JSON.parse(h.store.get('tvlake_server_transfers_v1_me'));assert.ok(d['project:P'].ts>0);assert.equal(d['project:P'].ime,'Emina Projektant');h.e._serverProjektPreuzeto('P',[]);h.e._serverPanelRender();const v=h.elements.get('server-project-summary').innerHTML;assert.ok(v.includes('Poslao: Emina Projektant'));assert.ok(v.includes('Posljednji prijem'));assert.ok(!v.includes('Još nije potvrđeno'));h.e.sbUser={id:'other'};h.e._serverPanelRender();assert.ok(h.elements.get('server-project-summary').innerHTML.includes('Još nije potvrđeno'));});
test('Poslano bilježi samo potvrđen upis, naziv, projekat, autora i dužinu',()=>{const h=setup(),op={type:'upsert_vlaka',payload:row('T3','me','x')};h.e._serverTransferConfirmed(op,'me');assert.equal(h.e._serverTransfers('sent').length,0);h.e._serverSaljem=true;h.e._serverTransferConfirmed(op,'other');assert.equal(h.e._serverTransfers('sent').length,0);h.e._serverTransferConfirmed(op,'me');const r=h.e._serverTransfers('sent')[0];assert.equal(r.item,'Vlaka · T3');assert.equal(r.author,'Emina Projektant');assert.match(r.project,/105/);assert.equal(r.detail,'111 m');assert.ok(r.ts>0);h.e.sbUser={id:'other'};assert.equal(h.e._serverTransfers('sent').length,0);});
test('Primljeno zamjenjuje samo potvrđeni projekat i ne čuva geometriju',()=>{const h=setup();h.e._serverProjektPreuzeto('P',[row('T1')]);h.e._serverProjektPreuzeto('Q',[{...row('T2'),projekt_id:'Q'}]);assert.equal(h.e._serverTransfers('received').length,2);h.e._serverProjektPreuzeto('P',[]);const r=h.e._serverTransfers('received');assert.equal(r.length,1);assert.equal(r[0].projectKey,'project:Q');assert.equal(r[0].pts,undefined);});
test('doznaka prikazuje autora zone i pojas grupiše po projektantu',()=>{const h=setup();h.e._dozOdjeli=[{id:'D',name:'Odjel 105'}];h.e._serverDozReceived('D',[{id:'z',user_id:'other'}],[{user_id:'other'},{user_id:'other'},{user_id:'me'}],[{user_id:'other',_korisnik:{ime:'Amir',prezime:'Kolega'}}],'me');const r=h.e._serverTransfers('received');assert.equal(r.length,2,'moj pojas nije primljen od kolega');assert.equal(r[0].author,'Amir Kolega');assert.equal(r[1].detail,'2 GPS tačke');h.e._serverDozReceived('D',[],[],[],'other');assert.equal(h.e._serverTransfers('received').length,2);});
test('prikaz potvrda escapira nazive i ograničava historiju bez diranja reda',()=>{const h=setup();h.e._serverSaljem=true;for(let i=0;i<510;i++)h.e._serverTransferConfirmed({type:'upsert_vlaka',payload:row('<img src=x>','me','v'+i)},'me');assert.equal(h.e._serverTransfers('sent').length,200);assert.equal(h.e._serverTransferCount('sent'),30);h.e._serverPanelRender();assert.ok(h.elements.get('server-sent-items').innerHTML.includes('Prikazano zadnjih 30'));h.e._serverPanelRender();assert.ok(!h.elements.get('server-sent-items').innerHTML.includes('<img'));assert.ok(h.elements.get('server-sent-items').innerHTML.includes('&lt;img'));assert.equal(h.queue.length,0);});
test('pregled ograničava oba taba na ista posljednja tri projekta, dan je sarajevski',()=>{const h=setup();
 // Jučer u 23:30 UTC = danas 00:30 ili 01:30 u Sarajevu (spisak pamti samo 7 dana, pa datum ne smije biti fiksan).
 const _j=new Date(Date.now()-86400000),_jucer2330=Date.UTC(_j.getUTCFullYear(),_j.getUTCMonth(),_j.getUTCDate(),23,30),_danSa=String(new Date(_jucer2330+3*3600000).getUTCDate());
 const rows=['P','Q','R','S'].map((id,i)=>({projectKey:'project:'+id,project:id,uid:'me',author:'Emina',item:'Vlaka · T1',ts:_jucer2330+i*1000}));
 h.store.set('tvlake_transfer_items_v1_me_received',JSON.stringify(rows));
 h.e._serverPanelRender();let g=h.e._serverTransferGroups('received');assert.deepEqual(Array.from(g,r=>r.key),['project:S','project:R','project:Q']);
 assert.equal((h.elements.get('server-received-items').innerHTML.match(/<details /g)||[]).length,3);
 assert.ok(!h.elements.get('server-received-items').innerHTML.includes(' open'));
 h.e._serverTransferGroup('day');g=h.e._serverTransferGroups('received');assert.equal(g.length,1);assert.equal(g[0].rows.length,3);assert.ok(g[0].title.includes(_danSa),g[0].title);
 h.store.set('tvlake_transfer_items_v1_me_sent',JSON.stringify([{...rows[0],ts:rows[3].ts+1000}]));
 h.e._serverTransferGroup('project');assert.deepEqual(Array.from(h.e._serverTransferGroups('received'),r=>r.key),['project:S','project:R','project:P']);
});
test('potvrde nose identitet vlake i zone za pronalazak geometrije bez kopiranja GPS podataka',()=>{const h=setup();h.e._serverProjektPreuzeto('P',[row('T1','other','x')]);assert.equal(h.e._serverTransfers('received')[0].target.id,'x');h.e._serverSaljem=true;h.e._serverTransferConfirmed({type:'upsert_vlaka',payload:row('T1','me','y')},'me');assert.equal(h.e._serverTransfers('sent')[0].target.id,'y');});
test('jedno dugme sukcesivno šalje, prima sve vlake pa otvorenu doznaku',async()=>{
 const h=setup(),steps=[];h.e._dozSelId='D';h.e._dozOdjeli=[{id:'D',name:'Odjel 105'}];
 h.e.serverPosalji=async()=>{steps.push('send');return {ok:true,pending:0};};
 h.e.serverPreuzmiDijeljeno=async id=>{assert.equal(id,undefined);steps.push('vlake');return {ok:true,count:6,projects:2,tekst:'Od kolega 6 novih vlaka.'};};
 h.e.dozLoadOdjeli=async()=>{steps.push('doz-list');return true;};h.e.dozLoadLayers=async(id,opt)=>{steps.push('doz-'+id);assert.equal(opt.strict,true);return true;};
 await h.e._serverRazmjena();assert.deepEqual(steps,['send','vlake','doz-list','doz-D']);
 const r=JSON.parse(h.store.get('tvlake_server_exchange_v1_me'));assert.deepEqual([r.send.state,r.vlake.state,r.doz.state],['ok','ok','ok']);
 assert.equal(h.e._serverSaljem,false);assert.equal(h.e._serverRazmjena.busy,false);assert.equal(h.elements.get('syncq-posalji').disabled,false);
 assert.match(h.elements.get('server-exchange-status').innerHTML,/6 novih vlaka/);
});
test('offline pritisak ne šalje, ne preuzima i ne dira lokalni red',async()=>{
 const h=setup();h.e.navigator.onLine=false;h.queue.push({type:'upsert_vlaka',payload:row('T1','me')});
 let n=0;h.e.serverPosalji=async()=>n++;h.e.serverPreuzmiDijeljeno=async()=>n++;
 await h.e._serverRazmjena();assert.equal(n,0);assert.equal(h.queue.length,1);assert.equal(h.store.size,0);
});
test('djelimično slanje nastavlja prijem ali ne prikazuje potpun uspjeh',async()=>{
 const h=setup();h.e.serverPosalji=async()=>({ok:false,pending:2,partial:true});h.e.serverPreuzmiDijeljeno=async()=>({ok:true,count:4,projects:1});
 h.e.dozLoadOdjeli=async()=>true;await h.e._serverRazmjena();
 const r=JSON.parse(h.store.get('tvlake_server_exchange_v1_me'));assert.equal(r.send.state,'partial');assert.equal(r.vlake.state,'ok');assert.match(r.send.text,/2 stavke/);
 assert.ok(h.calls.some(m=>m.includes('nije završena u cijelosti')));assert.ok(!h.calls.includes('✓ Slanje i prijem završeni.'));
});
test('mrežni ili RLS pad prijema ostavlja prethodne potvrde i prikazuje problem',async()=>{
 const h=setup();h.e._serverProjektPreuzeto('P',[row('T1')]);h.e.serverPosalji=async()=>({ok:true});h.e.serverPreuzmiDijeljeno=async()=>({ok:false});
 h.e.dozLoadOdjeli=async()=>false;await h.e._serverRazmjena();
 const r=JSON.parse(h.store.get('tvlake_server_exchange_v1_me'));assert.equal(r.send.state,'ok');assert.equal(r.vlake.state,'error');assert.equal(r.doz.state,'error');assert.equal(h.e._serverTransfers('received').length,1);
});
test('neuspjela priprema ili izuzetak slanja ne zatvara prijem drugih podataka',async()=>{
 const h=setup();h.e.serverPosalji=async()=>{throw Error('queue');};let got=0;h.e.serverPreuzmiDijeljeno=async()=>{got++;return {ok:true,count:0,projects:0};};h.e.dozLoadOdjeli=async()=>true;
 await h.e._serverRazmjena();const r=JSON.parse(h.store.get('tvlake_server_exchange_v1_me'));assert.equal(got,1);assert.equal(r.send.state,'error');assert.equal(r.vlake.state,'ok');
});
test('dvostruki pritisak ne pokreće konkurentnu razmjenu',async()=>{
 const h=setup();let release,n=0;h.e.serverPosalji=()=>{n++;return new Promise(r=>release=r);};h.e.serverPreuzmiDijeljeno=async()=>({ok:true,count:0});h.e.dozLoadOdjeli=async()=>true;
 const first=h.e._serverRazmjena();assert.equal(h.elements.get('syncq-posalji').disabled,true);await h.e._serverRazmjena();assert.equal(n,1);
 release({ok:true});await first;assert.equal(h.e._serverRazmjena.busy,false);
});
test('promjena naloga zaustavlja naredni korak i ne pamti potvrdu drugom nalogu',async()=>{
 const h=setup();h.e.serverPosalji=async()=>{h.e.sbUser={id:'other'};return {ok:true};};let n=0;h.e.serverPreuzmiDijeljeno=async()=>n++;
 await h.e._serverRazmjena();assert.equal(n,0);assert.ok(!h.store.has('tvlake_server_exchange_v1_other'));assert.ok(!h.store.has('tvlake_server_exchange_v1_me'));assert.equal(h.e._serverRazmjena.busy,false);
});
test('promjena odjela tokom razmjene zaustavlja stari prijem bez prepisivanja novog odjela',async()=>{
 const h=setup();h.e._dozSelId='D';h.e._dozOdjeli=[{id:'D',name:'105'},{id:'E',name:'206'}];h.e.serverPosalji=async()=>{h.e._dozSelId='E';return {ok:true};};h.e.serverPreuzmiDijeljeno=async()=>({ok:true,count:0});h.e.dozLoadOdjeli=async()=>true;
 const ids=[];h.e.dozLoadLayers=async id=>{ids.push(id);return true;};await h.e._serverRazmjena();assert.deepEqual(ids,[]);const saved=JSON.parse(h.store.get('tvlake_server_exchange_v1_me'));assert.equal(saved.doz.state,'partial');assert.match(saved.doz.text,/Promijenjen je odjel/);
});
test('bez otvorene doznake prijem liste odjela jasno razlikuje od prijema pojaseva',async()=>{
 const h=setup();h.e.serverPosalji=async()=>({ok:true});h.e.serverPreuzmiDijeljeno=async()=>({ok:true,count:0});h.e.dozLoadOdjeli=async()=>true;
 await h.e._serverRazmjena();const r=JSON.parse(h.store.get('tvlake_server_exchange_v1_me'));assert.match(r.doz.text,/za pojaseve otvori odjel/);
 const markup=html.slice(html.indexOf('<div id="syncq-panel"'),html.indexOf('<!-- Share foto'));
 assert.match(markup,/onclick="_serverRazmjena\(\)"/);assert.ok(!/onclick="(?:serverPosalji|serverPreuzmiDijeljeno|_serverProjektRefresh|_serverPreuzmiDoznaku)\(/.test(markup));
});
test('ista vlaka poslana više puta je jedan red sa brojem slanja (v2.9.4)',()=>{const h=setup();h.e._serverSaljem=true;
 for(let i=0;i<3;i++)h.e._serverTransferConfirmed({type:'upsert_vlaka',payload:row('T1','me','a')},'me');
 h.e._serverTransferConfirmed({type:'upsert_vlaka',payload:row('T2','me','b')},'me');
 const g=h.e._serverTransferGroups('sent');assert.equal(g.length,1);assert.equal(g[0].rows.length,2);
 assert.equal(g[0].rows.find(r=>r.item==='Vlaka · T1').times,3);h.e._serverPanelRender();
 const v=h.elements.get('server-sent-items').innerHTML;assert.match(v,/poslano 3×/);assert.match(v,/2 stavke/);});
test('sklonidba broja stavki: 1 stavka, 2 stavke, 5 stavki, 11 stavki',()=>{const h=setup();
 for(const[n,txt]of[[1,'1 stavka'],[3,'3 stavke'],[5,'5 stavki'],[11,'11 stavki'],[22,'22 stavke']]){h.queue.length=0;
  for(let i=0;i<n;i++)h.queue.push({type:'upsert_vlaka',_uid:'me',payload:row('T'+i,'me','v'+i)});
  h.e._serverPanelRender();assert.ok(h.elements.get('server-send-preview').innerHTML.includes('sp-count">'+txt+'</span>'),txt);}});
test('vlaka koja čeka slanje otvara se na karti iz lokalnih podataka, bez mreže',()=>{const h=setup();const layers=[];
 h.e.L={polyline:(ll,o)=>{const l={ll,o,getBounds:()=>({isValid:()=>true}),addTo(){layers.push(l);return l;},bindPopup(){},openPopup(){}};return l;}};
 h.e.map={removeLayer(){},invalidateSize(){},fitBounds(){}};h.queue.push({type:'upsert_vlaka',_uid:'me',payload:row('T7','me','x')});
 h.e._serverPanelRender();assert.match(h.elements.get('server-send-preview').innerHTML,/_serverPendingMap\(/);
 h.e._serverPendingMap('P','T7');assert.equal(layers.length,1);assert.equal(layers[0].ll.length,2);
 h.e._serverPendingMap('P','nema');assert.ok(h.calls.some(c=>/nije pronađena/.test(c)));});
test('prazan red kaže da je sve poslano',()=>{const h=setup();h.e.FieldStore={ready:true,view:()=>[]};h.e._serverPanelRender();assert.match(h.elements.get('server-send-preview').innerHTML,/Sve je poslano/);});
(async()=>{let failed=0;for(const[n,f]of tests){try{await f();console.log('OK '+n);}catch(e){failed++;console.error('FAIL '+n+'\n'+e.stack);}}console.log(`${tests.length-failed}/${tests.length}`);if(failed)process.exitCode=1;})();
