// Preglednik oznaka: stabilni identiteti, lokalni pregled i izričite radnje.
(function(){
  'use strict';
  const labels={all:'Sve',local:'Učitani fajlovi',photos:'Fotografije',tracks:'Tragovi',server:'Server fajlovi'};
  let owner='',category='all',query='',sort='proximity',sortRucno=false,limit=40,opened='',meta={};
  const el=id=>document.getElementById(id),esc=s=>_escHtml(String(s??''));
  function sync(){const uid=sbUser?.id||'guest';if(owner===uid)return;owner=uid;category='all';query='';limit=40;opened='';try{const v=JSON.parse(localStorage.getItem('tvlake_library_meta_'+uid)||'{}');meta=v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(e){meta={};}
    sort='proximity';sortRucno=false;try{const p=JSON.parse(localStorage.getItem('tvlake_library_view_'+uid)||'{}');category=Object.hasOwn(labels,p.category)?p.category:'all';query=typeof p.query==='string'?p.query.slice(0,160):'';if(p.sortRucno&&['department','date','proximity','name'].includes(p.sort)){sort=p.sort;sortRucno=true;}}catch(e){}}
  function saveView(){try{localStorage.setItem('tvlake_library_view_'+owner,JSON.stringify({category,query,sort,sortRucno}));}catch(e){showToast('Izbor preglednika nije sačuvan — provjeri prostor.');}}
  const broj=n=>n+(n===1?' objekat':n%10>1&&n%10<5&&(n%100<12||n%100>14)?' objekta':' objekata');
  function key(type,id){return JSON.stringify([type,String(id)]);}
  function date(value){const n=typeof value==='number'?value:Date.parse(value);return Number.isFinite(n)&&n>0?n:0;}
  function department(value){const s=String(value||'').trim();return s||'Bez odjela';}
  function model(){
    sync();const rows=[];const center=map.getCenter();
    const add=r=>{const m=meta[r.key]||{};r.title=m.title||r.title;r.odjel=department(m.odjel??r.odjel);r.gj=m.gj??r.gj??'';r.note=m.note||'';r.distance=Infinity;try{if(r.position)r.distance=map.distance(center,r.position);}catch(e){}rows.push(r);};
    kmlLs.forEach((k,i)=>{let position;try{const b=k.grp?.getBounds();if(b?.isValid())position=b.getCenter();}catch(e){}
      if(!position&&k._lijeno)position=k._sredina;
      add({key:key(k._key?'server':'local',k._key||k._origName||k.name),category:k._key?'server':'local',ref:k,index:i,title:k.name||'Fajl',odjel:k.tag||'',gj:k._folder?.split('/')[0]||'',ts:date(k._loadedAt),position,visible:!!k.grp&&k.vis!==false&&(map.hasLayer(k.grp)||!!k._zoomSakriven),ready:!!k.grp,detail:k.grp?broj(_kmlFeatureCount(k.grp)):'Nije preuzeto',color:k.col});});
    for(const [list,shared]of [[_locFotos,false],[_sharedFotos,true]])for(const f of list)add({key:key('photos',_tvPhotoKey(f,shared)),category:'photos',ref:f,shared,title:'Fotografija',odjel:f.odjel||'',gj:f.gj||'',ts:date(f.ts),position:[f.la,f.lo],visible:!!f.marker&&map.hasLayer(f.marker),ready:true,detail:shared?'od kolege':'',thumb:f.thumb});
    for(const t of _tragRegistry){const pts=t.pts||[],mid=pts[Math.floor(pts.length/2)];add({key:key('tracks',t.id),category:'tracks',ref:t,title:_tragIme(t),odjel:t.odjel||'',gj:t.gj||'',ts:date(t.date)||date(pts[0]?.[3]),position:mid?[mid[0],mid[1]]:null,visible:typeof _tvTrackVisible==='function'?_tvTrackVisible(t):t.visible!==false,ready:true,detail:_tragFmtLen(_tragCalcLen(pts))+' · '+pts.length+' tačaka',color:t.color});}
    return rows;
  }
  // Sakriven sloj se pri pokretanju ne parsira, pa nema granice: bez sredine bi pao na dno sorta po blizini.
  // Sredina se izvlači iz teksta fajla (sloj se ne učitava) i pamti uz sačuvani zapis (`sr`).
  let trazim=false;
  function sredina(kml){
    let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;
    for(const m of String(kml||'').matchAll(/<(?:\w+:)?coordinates[^>]*>([^<]*)</g))for(const t of m[1].split(/\s+/)){const[x,y]=t.split(',').map(parseFloat);if(Number.isFinite(x)&&Number.isFinite(y)){a=Math.min(a,y);b=Math.max(b,y);c=Math.min(c,x);d=Math.max(d,x);}}
    return a<=b?[+((a+b)/2).toFixed(6),+((c+d)/2).toFixed(6)]:null;
  }
  async function sredine(){
    const treba=kmlLs.filter(k=>k._lijeno&&!k._sredina&&!k._bezSredine);if(trazim||!treba.length)return;
    trazim=true;await null;   // render() koji je pozvao mora prvo završiti, inače prepiše novi spisak starim
    const uid=sbUser?.id,zapisi=()=>JSON.parse(localStorage.getItem(_LOCAL_KML_KEY)||'{}');
    try{for(const k of treba){const ime=k._origName||k.name;try{
      let s=zapisi()[ime];const c=s?.sr||sredina(s?.cacheKey?await _kmlcGet(s.cacheKey):s?.content);
      if(sbUser?.id!==uid)return;if(!c){k._bezSredine=true;continue;}k._sredina=c;
      const svi=zapisi();if(svi[ime]&&!svi[ime].sr){svi[ime].sr=c;localStorage.setItem(_LOCAL_KML_KEY,JSON.stringify(svi));}
    }catch(e){k._bezSredine=!k._sredina;}}}finally{trazim=false;}
    render();
  }
  function filtered(){sync();const q=query.trim().toLocaleLowerCase('bs');const rows=model().filter(r=>(category==='all'||r.category===category)&&(!q||[r.title,r.odjel,r.gj,r.note,labels[r.category]].join(' ').toLocaleLowerCase('bs').includes(q)));
    return rows.sort((a,b)=>{let n=0;if(sort==='department')n=(a.odjel==='Bez odjela')-(b.odjel==='Bez odjela')||a.odjel.localeCompare(b.odjel,'bs',{numeric:true})||a.gj.localeCompare(b.gj,'bs');if(sort==='date')n=b.ts-a.ts;if(sort==='proximity')n=a.distance-b.distance;return (Number.isNaN(n)?0:n)||a.title.localeCompare(b.title,'bs',{numeric:true})||a.key.localeCompare(b.key);});}
  function btn(action,k,text,extra=''){return '<button type="button" data-action="'+action+'" data-key="'+esc(k)+'" onclick="_libraryAction(this.dataset.action,this.dataset.key)" '+extra+'>'+text+'</button>';}
  function editor(r){
    if(r.category==='local'||r.category==='server'){_kmlEditIdx=r.index;return _layerEditorHtml(r.index);}
    const field=(name,label,value,type='text',attrs='')=>'<label>'+label+'<input type="'+type+'" '+attrs+' maxlength="160" data-key="'+esc(r.key)+'" data-field="'+name+'" value="'+esc(value)+'" onchange="_libraryEdit(this.dataset.key,this.dataset.field,this.value)"></label>';
    return '<section class="ml-editor"><div class="ml-fields">'+field('title','Naziv',r.title)+field('odjel','Odjel',r.odjel==='Bez odjela'?'':r.odjel,'text','autocomplete="off"')+field('gj','Gospodarska jedinica',r.gj)+(r.category==='tracks'?field('color','Boja traga',/^#[a-f\d]{6}$/i.test(r.ref.color)?r.ref.color:'#f97316','color'):'')+'</div>'+field('note','Opis / napomena',r.note)+(r.category==='tracks'?'<div class="ml-actions">'+btn('track-details',r.key,'Tačke i detaljno uređivanje')+'</div>':'')+'</section>';
  }
  const DODJELA='dodjela:';   // red u kojem se odjel upravo upisuje rukom (stanje u `opened`, da ga pomak karte ne obriše)
  const ikona=(id)=>'<svg class="ic" aria-hidden="true"><use href="#ic-'+id+'"/></svg>';
  function row(r){
    const dt=r.ts?new Date(r.ts):null,when=dt?dt.getDate()+'.'+(dt.getMonth()+1)+'.'+dt.getFullYear()+'.':'';
    const dist=Number.isFinite(r.distance)?_tragFmtLen(r.distance):'';
    const image=r.thumb&&/^(data:image\/|https:\/\/)/i.test(r.thumb)?'<img loading="lazy" src="'+esc(r.thumb)+'" alt="Fotografija">':'<span class="ml-kind">'+ikona({local:'slojevi',server:'server',tracks:'trag',photos:'slika'}[r.category])+'</span>';
    const main=r.category==='photos'?btn('open',r.key,image,'class="ml-thumbnail" aria-label="Otvori fotografiju"'):image;
    const bezOdjela=r.ready&&(r.category==='photos'||r.category==='tracks')&&r.odjel==='Bez odjela';
    const otv=opened===r.key,upis=opened===DODJELA+r.key;
    // Kompaktan red: vrsta, naziv, jedan red podataka i tri brze radnje. Sve ostalo je iza "⋯".
    const meta=[r.odjel==='Bez odjela'?'':/^\d/.test(r.odjel)?'Odjel '+r.odjel:r.odjel,r.gj,r.detail,when,dist].filter(Boolean).map(esc).join(' · ');
    const quick=r.ready?btn('visibility',r.key,ikona(r.visible?'prikazi':'sakrij'),'class="ml-q ml-q-vis" aria-pressed="'+r.visible+'" aria-label="'+(r.visible?'Sakrij':'Prikaži')+'" title="'+(r.visible?'Sakrij sa karte':'Prikaži na karti')+'"')+btn('edit',r.key,otv?'×':'⋯','class="ml-q ml-q-more" aria-expanded="'+otv+'" aria-label="'+(otv?'Zatvori uređivanje':'Uredi')+'" title="Uredi i više radnji"'):btn('download',r.key,'↓ Preuzmi','class="ml-q ml-q-dl" aria-label="Preuzmi za offline"');
    const extras=btn('zoom',r.key,'Na karti')+(r.category==='photos'&&!r.shared?btn('share',r.key,'Pošalji fotografiju (KML)'):'')+(r.category==='local'?btn('export-file',r.key,'Sačuvaj KML fajl')+btn('send',r.key,'Pošalji korisniku')+btn('klik',r.key,r.ref.klikOff?'🔓 Uključi klik na karti':'🔒 Isključi klik na karti'):'')+(r.category==='tracks'?btn('send',r.key,'Pošalji korisniku'):'')+(r.category==='tracks'?btn('export',r.key,'Izvezi / podijeli KML'):'')+btn('remove',r.key,r.category==='server'?'Ukloni offline kopiju':r.shared?'Ukloni s ovog telefona':'Obriši','class="ml-danger"');
    const naslov=r.ready?'<button type="button" class="ml-title" data-action="zoom" data-key="'+esc(r.key)+'" onclick="_libraryAction(this.dataset.action,this.dataset.key)" title="Prikaži na karti">'+esc(r.title)+'</button>':'<span class="ml-title">'+esc(r.title)+'</span>';
    const own=/^#[a-f\d]{6}$/i.test(r.color||'')?r.color:'';
    return '<article class="ml-card'+(r.visible?'':' ml-hidden')+(otv?' ml-open':'')+(own?' ml-own':'')+'"'+(own?' style="--ml-own:'+own+'"':'')+' data-category="'+r.category+'" data-row-key="'+esc(r.key)+'"><div class="ml-card-head">'+main+'<div class="ml-txt"><h3>'+naslov+'</h3><small>'+[r.category==='photos'?'<b class="ml-type">Slika</b>':'',r.ready?'':'na serveru',meta].filter(Boolean).join(' · ')+'</small>'+(bezOdjela&&!upis?btn('assign',r.key,'+ Dodijeli odjelu','class="ml-assign"'):'')+'</div><div class="ml-quick">'+quick+'</div></div>'+(upis?'<form class="ml-dodjela" data-key="'+esc(r.key)+'" onsubmit="event.preventDefault();_libraryDodijeli(this.dataset.key,this.odjel.value)"><input name="odjel" type="text" autocomplete="off" maxlength="40" enterkeyhint="done" placeholder="Upiši broj odjela" aria-label="Odjel"><button type="submit">Sačuvaj</button><button type="button" aria-label="Odustani" onclick="_libraryDodijeli(\'\')">Odustani</button></form>':'')+(r.note?'<p class="ml-note">'+esc(r.note)+'</p>':'')+(otv&&r.ready?'<div class="ml-actions">'+extras+'</div>'+editor(r):'')+'</article>';
  }
  function render(){
    if(!el('library-list'))return;const rows=filtered(),all=model();if(sort==='proximity')sredine();
    const search=el('library-search');if(search&&search.value!==query)search.value=query;
    if(el('library-sort'))el('library-sort').value=sort;
    el('library-tabs').innerHTML=Object.entries(labels).map(([id,label])=>'<button type="button" role="tab" aria-selected="'+(id===category)+'" data-category="'+id+'" onclick="_libraryFilter(this.dataset.category)">'+label+' <span>'+all.filter(r=>id==='all'||r.category===id).length+'</span></button>').join('');
    el('library-summary').textContent=rows.filter(r=>r.visible).length+' od '+rows.length+' na karti';
    let group='',out='';for(const r of rows.slice(0,limit)){if(sort==='department'&&group!==JSON.stringify([r.gj,r.odjel])){group=JSON.stringify([r.gj,r.odjel]);out+='<div class="ml-group"><div class="ml-group-label"><svg class="ic" aria-hidden="true"><use href="#ic-folder"/></svg><b>'+esc(r.odjel+(r.gj?' · '+r.gj:''))+'</b></div><div><button type="button" data-group="'+esc(group)+'" onclick="_libraryGroup(true,this.dataset.group)">Prikaži</button><button type="button" data-group="'+esc(group)+'" onclick="_libraryGroup(false,this.dataset.group)">Sakrij</button></div></div>';}out+=row(r);}
    el('library-list').innerHTML=out||'<div class="ml-empty">'+(query?'Nema stavki za ovu pretragu.':'Još nema stavki. Dodaj KML ili SHP fajl, snimi trag ili uslikaj lokaciju.')+'</div>';
    el('library-more').hidden=rows.length<=limit;el('library-more').textContent='Prikaži još ('+Math.max(0,rows.length-limit)+')';
  }
  function visible(rows,on){
    const kml=rows.filter(r=>r.ready&&(r.category==='local'||r.category==='server')),before=kml.map(r=>r.ref.vis);
    for(const r of kml){r.ref.vis=on;on?r.ref.grp.addTo(map):map.removeLayer(r.ref.grp);}
    if(kml.length)try{saveKmlStyles();}catch(e){kml.forEach((r,i)=>{r.ref.vis=before[i];before[i]?r.ref.grp.addTo(map):map.removeLayer(r.ref.grp);});showToast('Prikaz fajlova nije sačuvan — provjeri memoriju.');}
    const photos=rows.filter(r=>r.category==='photos');if(photos.length)_tvPhotosSet(photos,on);
    let changed=false;for(const r of rows){if(r.category==='tracks'){if(typeof _tvTrackSet==='function')_tvTrackSet(r.ref,on);else r.ref.visible=on;_tragRegAddLayer(r.ref);changed=true;}}
    if(changed)_tragRegSave();if(!on)map.closePopup();render();if(typeof _tvVisibilityRender==='function')_tvVisibilityRender();
  }
  async function action(actionName,k){
    let r=model().find(x=>x.key===k);if(!r)return;
    if(actionName==='visibility'){visible([r],!r.visible);return;}
    if(actionName==='edit'){opened=opened===k?'':k;render();return;}
    if(actionName==='assign'){opened=DODJELA+k;render();const inp=document.querySelector('#library-list .ml-dodjela input');if(inp){inp.focus();inp.scrollIntoView?.({block:'center'});}return;}
    if(actionName==='zoom'){
      visible([r],true);closeOznakePanel();if(r.category==='local'||r.category==='server')_ozZoomKml(r.index);else if(r.category==='tracks')_tragRegZoom(r.ref.id);else if(r.position){map.setView(r.position,Math.max(map.getZoom(),17));r.ref.marker?.openPopup();}return;
    }
    if(actionName==='open'){closeOznakePanel();await openFotoFullscreen(r.ref.ts,r.shared);return;}
    if(actionName==='share'){closeOznakePanel();await _fotoPosalji(r.ref.ts);return;}
    if(actionName==='klik'){if(r.category==='local'||r.category==='server'){_kmlKlikPostavi(r.ref,r.ref.klikOff!==true);showToast(r.ref.klikOff?'🔒 Klik na fajl isključen':'🔓 Klik na fajl uključen');}return;}
    if(actionName==='send'){
      if(r.category==='local'){await _layerPosalji(r.index);return;}
      if(r.category==='tracks'){if(r.ref.fotos?.length&&typeof _tragPosaljiSaSlikama==='function')_tragPosaljiSaSlikama(r.ref);else podaciPosalji('trag',_tragIme(r.ref),_tragToKml(r.ref));return;}
      return;
    }
    if(actionName==='export'){await _tragKmlMeni(r.ref.id);return;}
    if(actionName==='export-file'){
      const uid=sbUser?.id;
      try{const data=JSON.parse(localStorage.getItem(_LOCAL_KML_KEY)||'{}')[r.ref._origName||r.ref.name];const content=data?.cacheKey?await _kmlcGet(data.cacheKey):data?.content;
        if(sbUser?.id!==uid)return;if(typeof content!=='string')throw Error('Sadržaj fajla nije dostupan');
        const a=document.createElement('a');a.download=(r.title.replace(/\.kml$/i,'').replace(/[\\/:*?"<>|]/g,'_')||'sloj')+'.kml';a.href=URL.createObjectURL(new Blob([content],{type:'application/vnd.google-earth.kml+xml'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
      }catch(e){showToast('Izvoz nije uspio: '+e.message);}return;
    }
    if(actionName==='track-details'){closeOznakePanel();switchTab('tragovi');_tvOtvoren=r.ref.id;_tragoviRender();_tragoviToggleEdit(r.ref.id);return;}
    if(actionName==='download'){await _srvDownload([r.ref._key]);render();return;}
    if(actionName==='remove'){
      const uid=sbUser?.id;const message=r.category==='server'?'Ukloniti samo offline kopiju? Fajl ostaje na serveru.':r.category==='photos'&&!r.shared&&r.ref.sbId?'Obrisati fotografiju s telefona i servera?':r.shared?'Ukloniti ovu fotografiju s ovog telefona?':'Trajno obrisati „'+r.title+'“ s telefona?';
      if(!await _dlgConfirm(message,{danger:true})||sbUser?.id!==uid)return;r=model().find(x=>x.key===k);if(!r)return;
      if(r.category==='server')await _srvDelete([r.ref._key]);else if(r.category==='local')delK(r.index);else if(r.category==='tracks')_tragRegDelete(r.ref.id);else if(r.shared){if(r.ref.sbId)_addDismissedFoto(r.ref.sbId);map.removeLayer(r.ref.marker);_sharedFotos.splice(_sharedFotos.indexOf(r.ref),1);}else deleteFoto(r.ref.ts);
      opened='';render();
    }
  }
  function edit(k,field,value){
    const r=model().find(x=>x.key===k);if(!r||!['title','odjel','gj','note','color'].includes(field))return;value=String(value).trim().slice(0,160);
    if(r.category==='tracks'&&field!=='note'){
      if(field==='color'){if(!/^#[a-f\d]{6}$/i.test(value))return;_tragoviSetColor(r.ref.id,value);}else {r.ref[field==='title'?'name':field]=value;_tragRegSave();}
    }else{const next={...meta,[k]:{...meta[k],[field]:value}};try{localStorage.setItem('tvlake_library_meta_'+owner,JSON.stringify(next));meta=next;}catch(e){showToast('Opis nije sačuvan — provjeri memoriju.');return;}}
    render();
  }
  function dodijeli(k,odjel){
    odjel=String(odjel??'').trim();opened='';
    if(k&&odjel){edit(k,'odjel',odjel);showToast('✓ Odjel '+odjel);}else render();
  }
  Object.assign(window,{_libraryDodijeli:dodijeli,_libraryRender:render,_libraryModel:model,_libraryRows:filtered,_libraryAction:action,_libraryEdit:edit,
    _libraryFilter(value){sync();category=Object.hasOwn(labels,value)?value:'all';limit=40;opened='';saveView();render();},
    _librarySearch(value){sync();query=String(value).slice(0,160);limit=40;saveView();render();},_librarySort(value){sync();sortRucno=true;sort=['department','date','proximity','name'].includes(value)?value:'department';limit=40;saveView();render();},
    _libraryGroup(on,group){visible(filtered().filter(r=>!group||JSON.stringify([r.gj,r.odjel])===group),!!on);},_libraryMore(){limit+=40;render();}});
  // Sort "najbliže sredini karte" se osvježava na pomak karte — ali NE dok je otvoreno uređivanje stavke ili
  // dok je fokus u polju preglednika: "Prati me" pomjera kartu na svaki GPS fiks, a otvaranje tastature
  // mijenja veličinu prikaza (i to je moveend), pa je ponovno crtanje brisalo polje čim se dodirne i
  // ništa se nije moglo upisati. Uz to najviše jedno crtanje u 1,5 s.
  let moveT=0;
  function moveRender(){
    if(sort!=='proximity'||el('oznake-panel')?.style.display==='none')return;
    const a=document.activeElement;
    if(opened||(a&&el('oznake-panel')?.contains?.(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return;
    const sad=Date.now();if(sad-moveT<1500)return;moveT=sad;render();
  }
  map.on('moveend',moveRender);
})();
