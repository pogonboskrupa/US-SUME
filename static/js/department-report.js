/* Izvještaj odjela: nezavisna granica, ručni izbor odsjeka i lokalni DEM rezultat. */
(function(root){
 'use strict';
 const node=id=>document.getElementById(id),SKEY='tvlake_department_report_v1_',MODEL=6,COLORS=['#36856b','#789a39','#c2a036','#cf7532','#b94c4f','#78456e'],ACOLORS=['#3588bd','#39926c','#d88438','#875caa'];
 let owner=null,state={},result=null,draft=null,draftLayer=null,boundary=null,boundaryHalo=null,terrain=null,edges=null,profileLayer=null,worker=null,cancelWorker=null,generation=0,busy=false,lastError='',loaded=null,legend=null,hitRenderer=null,autoTimer=null,autoOnline=null,autoAttempts=0,route=null,routeShown=false,routeLayer=null,routeBusy=false,autoRouteSig='',roadDraft=null,roadDraftLayer=null;
 const RC={1:'#38d9a9',2:'#74c0fc',3:'#868e96'};
 const uid=()=>typeof sbUser!=='undefined'?sbUser?.id:null,key=()=>SKEY+encodeURIComponent(owner||''),valid=()=>owner&&uid()===owner;
 const toast=s=>showToast(s),number=(n,d=1)=>Number.isFinite(n)?String(Math.round(n*10**d)/10**d).replace('.',','):'—';   // WebView bez bs lokala daje tačku
 function save(){if(!valid())return false;try{localStorage.setItem(key(),JSON.stringify(state));return true;}catch(e){toast('Izbor nije sačuvan — provjeri memoriju uređaja');return false;}}
 async function restore(){
  if(!uid()){toast('Prijavi se za izvještaj odjela');return;}
  if(owner!==uid()){reset();owner=uid();}
  if(loaded!==owner){const current=owner;try{state=JSON.parse(localStorage.getItem(key())||'{}');}catch(e){state={};}
   const stored=await _kmlcGet(key());if(uid()!==current||owner!==current)return false;if(stored?.model===MODEL&&state.geometry&&stored.signature===JSON.stringify(state.geometry))result=stored.result;loaded=owner;
  }
  showLayers();return true;
 }
 async function open(){
  if(!await restore())return;
  if(draft){toast('Završi crtanje granice');return;}
  closeMenuDropdown();closeLayerSheet();closeOznakePanel();map.closePopup();node('department-report').hidden=false;render();showLayers();
  if(state.geometry&&!result&&!busy)await calculate(true);
 }
 function hide(){node('department-report').hidden=true;}
 function close(){hide();cancelDraw(false);}
 function geometryBounds(g){return L.geoJSON(g).getBounds();}
 function clearLayers(){if(map.getContainer().querySelector('.dr-profile-popup'))map.closePopup();for(const l of [boundaryHalo,boundary,terrain,edges,profileLayer,routeLayer])if(l)map.removeLayer(l);boundaryHalo=boundary=terrain=edges=profileLayer=routeLayer=null;legend?.remove();legend=null;}
 const selecting=()=>!!draft||!!roadDraft||root.GithubLayers?.selecting();
 function refreshSelection(){
  const active=selecting();if(boundary?.getPane())boundary.getPane().style.pointerEvents=active?'none':'';
  if(boundary)boundary.eachLayer(l=>{if(l._path)l._path.style.pointerEvents=active?'none':'auto';});
  if(legend)legend.hidden=!!active;
 }
 function legendPosition(){
  if(!legend)return;const box=map.getContainer(),rect=box.getBoundingClientRect();let bottom=Math.min(box.clientHeight,innerHeight-rect.top);
  for(const id of ['action-bar','rec-bar']){const bar=node(id);if(bar?.getClientRects().length){const r=bar.getBoundingClientRect();if(r.top>rect.top&&r.top<rect.bottom)bottom=Math.min(bottom,r.top-rect.top);}}
  const p=state.legendPosition||{x:12,y:Math.max(60,bottom-legend.offsetHeight-12)};
  const x=Math.max(6,Math.min(Number(p.x)||0,box.clientWidth-legend.offsetWidth-6)),y=Math.max(50,Math.min(Number(p.y)||0,bottom-legend.offsetHeight-12));
  legend.style.left=x+'px';legend.style.top=y+'px';return {x,y};
 }
 function showLegend(){
  if(!result||state.legendVisible===false||(state.mode==='none'&&!(routeShown&&route)))return;
  legend=document.createElement('section');legend.id='dr-map-legend';legend.className='dr-map-legend';legend.setAttribute('aria-label','Legenda izvještaja odjela');
  const header=document.createElement('header'),title=document.createElement('button'),min=document.createElement('button'),off=document.createElement('button'),body=document.createElement('div');
  title.type=min.type=off.type='button';title.className='dr-legend-drag';title.textContent=state.name||'Izvještaj odjela';title.setAttribute('aria-label','Pomjeri legendu · strelice na tastaturi');
  min.textContent=state.legendMin?'＋':'−';min.setAttribute('aria-label',state.legendMin?'Proširi legendu':'Minimiziraj legendu');min.setAttribute('aria-expanded',String(!state.legendMin));min.onclick=()=>change('legendMin',!state.legendMin);
  off.textContent='×';off.setAttribute('aria-label','Ugasi legendu');off.onclick=()=>change('legendVisible',false);
  header.append(title,min,off);body.className='dr-legend-body';body.hidden=!!state.legendMin;
  const rr=routeShown&&route?[{color:RC[1],name:'Uspon (uz stranu)',percent:route.uspon.percent},{color:RC[2],name:'Pad (niz stranu, ravno i do 5% uspona)',percent:route.pad.percent}]:null;
  const heading=document.createElement('b');heading.textContent=rr?'Smjer vožnje · '+number(route.ukupnoHa,2)+' ha':state.mode==='aspect'?'Ekspozicija · '+number(result.stats.areaHa,2)+' ha':'Nagib terena (%) · '+number(result.stats.areaHa,2)+' ha';body.append(heading);
  const rows=rr||(state.mode==='aspect'?result.stats.aspect:result.stats.slope);
  for(const row of rows){const line=document.createElement('div'),swatch=document.createElement('i'),name=document.createElement('span'),share=document.createElement('b');swatch.style.background=row.color;name.textContent=row.name;share.textContent=number(row.percent)+'%';line.append(swatch,name,share);body.append(line);}
  const note=document.createElement('small');note.textContent=rr?'Do najbližeg dijela kamionskog puta · DEM procjena':'DEM procjena · udio površine';body.append(note);
  if(!rr&&state.mode==='slope'&&state.profiles!==false&&result.slopeProfiles?.length){const hint=document.createElement('small');hint.textContent='P1, P2…: nagib profila niz padinu · 1 na približno 3 ha';body.append(hint);}
  legend.append(header,body);map.getContainer().append(legend);
  L.DomEvent.disableClickPropagation(legend);L.DomEvent.disableScrollPropagation(legend);
  let drag=null;
  title.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();const p=legendPosition();drag={x0:e.clientX,y0:e.clientY,x:p.x,y:p.y};title.setPointerCapture(e.pointerId);};
  title.onpointermove=e=>{if(!drag)return;state.legendPosition={x:drag.x+e.clientX-drag.x0,y:drag.y+e.clientY-drag.y0};legendPosition();};
  const end=()=>{if(drag){state.legendPosition=legendPosition();save();drag=null;}};title.onpointerup=end;title.onpointercancel=end;
  title.onkeydown=e=>{const delta={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];if(!delta)return;e.preventDefault();const p=legendPosition();state.legendPosition={x:p.x+delta[0],y:p.y+delta[1]};state.legendPosition=legendPosition();save();};
  legendPosition();refreshSelection();
 }
 function showProfiles(){
  const profiles=result?.slopeProfiles;if(state.mode!=='slope'||state.profiles===false||!profiles?.length)return;
  const geometry=state.geometry,polys=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates,layouts=new Map();
  const project=(p,z)=>L.CRS.EPSG3857.latLngToPoint(L.latLng(p[0],p[1]),z);
  function layout(z){if(layouts.has(z))return layouts.get(z);const occupied=[],rows=profiles.map(p=>{const points=p.points.map(ll=>project(ll,z)),mid=points.at(-1),mpp=156543.03392*Math.cos(p.points[0][0]*Math.PI/180)/2**z;
    const label=mpp<=4&&!occupied.some(b=>Math.abs(mid.x-b.x)<72&&Math.abs(mid.y-b.y)<26);if(label)occupied.push(mid);return {p,points,mid,label,xMin:Math.min(...points.map(p=>p.x)),xMax:Math.max(...points.map(p=>p.x)),yMin:Math.min(...points.map(p=>p.y)),yMax:Math.max(...points.map(p=>p.y))};});layouts.set(z,rows);return rows;}
  const Layer=L.GridLayer.extend({createTile(coords){const canvas=document.createElement('canvas');canvas.width=canvas.height=256;canvas.className='dr-profile-tile';const c=canvas.getContext('2d'),ox=coords.x*256,oy=coords.y*256,labels=[];
   c.save();c.beginPath();for(const poly of polys)for(const ring of poly){ring.forEach((ll,i)=>{const p=project([ll[1],ll[0]],coords.z);i?c.lineTo(p.x-ox,p.y-oy):c.moveTo(p.x-ox,p.y-oy);});c.closePath();}c.clip('evenodd');
   for(const row of layout(coords.z)){const {p,points,mid,label}=row;
    if(row.xMax<ox-50||row.xMin>ox+306||row.yMax<oy-30||row.yMin>oy+286)continue;
    c.beginPath();points.forEach((q,i)=>i?c.lineTo(q.x-ox,q.y-oy):c.moveTo(q.x-ox,q.y-oy));c.lineJoin=c.lineCap='round';c.strokeStyle='#fff';c.lineWidth=4;c.stroke();c.strokeStyle='#172f3c';c.lineWidth=2;c.stroke();
    const b=points.at(-1),a=points.at(-2)||b;
    if(!p.flat&&a&&b){const angle=Math.atan2(b.y-a.y,b.x-a.x);c.save();c.translate(b.x-ox,b.y-oy);c.rotate(angle);c.beginPath();c.moveTo(-7,-4);c.lineTo(0,0);c.lineTo(-7,4);c.strokeStyle='#fff';c.lineWidth=4;c.stroke();c.strokeStyle='#172f3c';c.lineWidth=2;c.stroke();c.restore();}
    if(label){const ux0=(b.x-a.x),uy0=(b.y-a.y),len=Math.hypot(ux0,uy0)||1;labels.push({text:'P'+p.id+' · '+number(p.percent,0)+'%',x:b.x-ox,y:b.y-oy,ux:ux0/len,uy:uy0/len});}
   }
   // Oznake se crtaju poslije c.restore() (bez isijecanja poligonom): profil završava na
   // granici odjela, pa bi oznaka uz sam vrh strelice inače bila odsječena.
   c.restore();c.font='700 12px system-ui';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
   for(const l of labels){const w=c.measureText(l.text).width,back=Math.abs(l.ux)*(w/2+9)+Math.abs(l.uy)*14,x=l.x-l.ux*back,y=l.y-l.uy*back-(Math.abs(l.uy)<.7?11:0);
    c.strokeStyle='#fff';c.lineWidth=4;c.strokeText(l.text,x,y);c.fillStyle='#172f3c';c.fillText(l.text,x,y);}
   return canvas;
  }});
  profileLayer=new Layer({pane:'departmentReport',bounds:geometryBounds(geometry),maxZoom:22,keepBuffer:1,updateWhenIdle:true}).addTo(map);
 }
 function profilePopup(p){const mid=p.points[Math.floor(p.points.length/2)];L.popup({maxWidth:280,className:'dr-profile-shell'}).setLatLng(mid).setContent('<div class="dr-profile-popup"><b>Profil P'+p.id+' · '+number(p.percent)+'%</b><span>Visine: '+number(p.topElevation,1)+' → '+number(p.bottomElevation,1)+' m</span><span>Visinska razlika: '+number(p.drop,1)+' m</span><span>Vodoravna dužina: '+number(p.distance,1)+' m</span><small>Nagib = '+number(p.drop,1)+' ÷ '+number(p.distance,1)+' × 100</small><small>Prosjek duž linije · DEM procjena'+(p.distance<30?' · kratak profil':'')+'</small><button type="button" onclick="DepartmentReport.open()">Pregled odjela</button></div>').openOn(map);}
 function viewProfile(id){if(!valid()||!result)return;const p=result.slopeProfiles?.find(p=>p.id===id);if(!p)return;state.visible=true;state.mode='slope';state.profiles=true;if(!save())return;render();hide();switchTab('karta');showLayers();map.fitBounds(L.latLngBounds(p.points),{padding:[45,45],maxZoom:17});profilePopup(p);}
 function renderProfiles(){const toggle=node('dr-profile-toggle'),info=result?.profileInfo,rows=result?.slopeProfiles||[];
  toggle.checked=state.profiles!==false;toggle.disabled=busy||!rows.length;node('dr-profile-info').textContent=!info?'Za linije nagiba ponovi izračun terena.':info.reason||('Profili: '+info.available+'/'+info.target+' · približno jedan na 3 ha.'+(info.unavailable?' Za '+info.unavailable+' mjesta nema dovoljno DEM uzoraka.':'')+(info.short?' Kratki profili: '+info.short+'.':''));
  const list=node('dr-profile-list');list.hidden=!rows.length;node('dr-profile-count').textContent=rows.length;
  const body=node('dr-profile-rows');body.replaceChildren();if(!list.open)return;
  for(const p of rows){const button=document.createElement('button');button.type='button';button.onclick=()=>viewProfile(p.id);const title=document.createElement('b'),meta=document.createElement('span');title.textContent='P'+p.id+' · '+number(p.percent)+'%';meta.textContent='Vodoravno '+number(p.distance,1)+' m · Δh '+number(p.drop,1)+' m';button.append(title,meta);body.append(button);}
 }
 function showLayers(){
  clearLayers();if(!valid()||!state.geometry||state.visible===false)return;
  // Raster i linije ne presreću dodire. Sam poligon izvještaja otvara pregled.
  if(!map.getPane('departmentReport'))map.createPane('departmentReport');Object.assign(map.getPane('departmentReport').style,{zIndex:'445',pointerEvents:'none'});
  if(!map.getPane('departmentReportHit'))map.createPane('departmentReportHit');Object.assign(map.getPane('departmentReportHit').style,{zIndex:'395',pointerEvents:'none'});
  // Granica odjela je najvažnija stavka izvještaja: zasićena tirkizna linija sa bijelim oreolom se jasno
  // razlikuje od svih boja razreda nagiba (zelena, žuta, narandžasta, crvena, ljubičasta) i od podloge.
  const hitR=(hitRenderer||=L.svg({pane:'departmentReportHit'}));
  boundaryHalo=L.geoJSON(state.geometry,{pane:'departmentReportHit',renderer:hitR,interactive:false,style:{color:'#ffffff',weight:7,opacity:.9,fill:false}}).addTo(map);
  boundary=L.geoJSON(state.geometry,{pane:'departmentReportHit',renderer:hitR,style:{color:'#0fb5a6',weight:3.5,opacity:1,fill:true,fillOpacity:0}}).addTo(map);
  refreshSelection();showRoute();
  if(!result||state.mode==='none')return;
  const r=result,values=state.mode==='aspect'?r.aspects:r.classes,colors=state.mode==='aspect'?ACOLORS:COLORS;
  const image=document.createElement('canvas');image.width=r.width;image.height=r.height;const ctx=image.getContext('2d'),pixels=ctx.createImageData(r.width,r.height);
  for(let i=0;i<values.length;i++){if(values[i]<0)continue;const c=colors[values[i]];pixels.data[i*4]=parseInt(c.slice(1,3),16);pixels.data[i*4+1]=parseInt(c.slice(3,5),16);pixels.data[i*4+2]=parseInt(c.slice(5,7),16);pixels.data[i*4+3]=190;}ctx.putImageData(pixels,0,0);
  const geometry=state.geometry,polys=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
  const Layer=L.GridLayer.extend({createTile(coords){const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d');c.beginPath();
   for(const poly of polys)for(const ring of poly){ring.forEach((p,i)=>{const point=L.CRS.EPSG3857.latLngToPoint(L.latLng(p[1],p[0]),coords.z),x=point.x-coords.x*256,y=point.y-coords.y*256;i?c.lineTo(x,y):c.moveTo(x,y);});c.closePath();}
   c.clip('evenodd');c.imageSmoothingEnabled=false;const scale=2**(coords.z-r.z);c.drawImage(image,r.x0*scale-coords.x*256,r.y0*scale-coords.y*256,r.width*scale,r.height*scale);return canvas;
  }});
  terrain=new Layer({pane:'departmentReport',bounds:geometryBounds(geometry),maxNativeZoom:r.z,maxZoom:22,keepBuffer:1,updateWhenIdle:true}).addTo(map);
  if(state.lines!==false&&state.mode!=='aspect'){
   if(r.edgeBands?.some(b=>b.paths?.length)){
    edges=L.featureGroup().addTo(map);
    for(const band of r.edgeBands)if(band.paths?.length)L.polyline(band.paths,{pane:'departmentReport',color:band.color,weight:1.35,opacity:.95,lineCap:'round',lineJoin:'round',smoothFactor:.35,interactive:false}).addTo(edges);
   }else if(r.edges?.length)edges=L.polyline(r.edges,{pane:'departmentReport',color:'#243646',weight:.8,opacity:.8,interactive:false}).addTo(map);
  }
  showProfiles();
  boundary.bringToFront?.();
  showLegend();
 }
 function openAt(ll){if(!valid()||selecting()||!state.geometry||state.visible===false||activeTool!=='select'||_msrOn||_guideOn||recOn||_tragOn||_dozGpsOn||_dozDrawType!==null||_tackaPlaceMode)return false;if(!turf.booleanPointInPolygon(turf.point([ll.lng,ll.lat]),turf.feature(state.geometry)))return false;
  if(profileLayer){const at=map.latLngToLayerPoint(ll);let nearest=null,best=10;for(const p of result.slopeProfiles)for(let i=1;i<p.points.length;i++){const d=L.LineUtil.pointToSegmentDistance(at,map.latLngToLayerPoint(p.points[i-1]),map.latLngToLayerPoint(p.points[i]));if(d<best){best=d;nearest=p;}}if(nearest){profilePopup(nearest);return true;}}
  open();return true;}
 const tabs=['overview','slope','aspect','route'];
 function renderTabs(){
  const selected=tabs.includes(state.tab)?state.tab:'overview';
  for(const tab of tabs){const button=node('dr-tab-'+tab);button.setAttribute('aria-selected',String(tab===selected));button.tabIndex=tab===selected?0:-1;node('dr-panel-'+tab).hidden=tab!==selected;}
 }
 function selectTab(tab,focus=false){
  if(!valid()||!tabs.includes(tab))return;
  const old=state.tab;state.tab=tab;if(!save())state.tab=old;renderTabs();
  if(state.tab==='route')autoRoute();
  if(focus)node('dr-tab-'+(tabs.includes(state.tab)?state.tab:'overview')).focus();
 }
 function tabKey(e,tab){
  let next=tabs.indexOf(tab);if(e.key==='ArrowRight')next=(next+1)%tabs.length;else if(e.key==='ArrowLeft')next=(next+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;e.preventDefault();selectTab(tabs[next],true);
 }

 // ── Smjer vožnje: koliko površine odjela se izvlači uz stranu (uspon), a koliko niz stranu (pad) ──
 const roadKey=k=>k._key||k.name||'';
 const roadLayers=()=>(typeof kmlLs!=='undefined'?kmlLs:[]).filter(k=>k&&k.grp&&!root.GithubLayers?.isBoundary?.(k));
 function roadSrcKey(){if(state.roadSrc!==undefined)return state.roadSrc;const k=roadLayers().find(k=>/kamionsk/i.test(k.name||'')||root.GithubLayers?.role?.(k)==='roads');return k?roadKey(k):'';}
 function roadSrc(v){if(!valid())return;state.roadSrc=String(v||'');route=null;routeShown=false;save();render();showLayers();}
 // Linije (ne poligoni) iz učitanog KML sloja; lijeni sloj se prvo učita.
 async function kmlLinije(k){
  if(k._lijeno&&typeof _kmlLijenoUcitaj==='function')await _kmlLijenoUcitaj(k);
  const out=[],flat=a=>{if(!a.length)return;if(Array.isArray(a[0]))a.forEach(flat);else out.push(a.map(p=>[p.lat,p.lng]));};
  (function walk(l){if(!l||l instanceof L.Polygon)return;if(l instanceof L.Polyline)flat(l.getLatLngs());else if(l.eachLayer)l.eachLayer(walk);})(k.grp);
  return out;
 }
 // Visine iz Terrarium DEM-a (isti keš kao nagib/N.V.), izglađene kao na sloju Nagib.
 async function demVisine(bounds,margin){
  const sw=bounds.getSouthWest(),ne=bounds.getNorthEast(),c=Math.cos((sw.lat+ne.lat)/2*Math.PI/180),dLat=margin/110540,dLng=margin/(111320*c);
  let z=14,x0,x1,y0,y1;
  for(const zz of [14,13,12]){z=zz;x0=Math.floor(_termLon2x(sw.lng-dLng,z));x1=Math.floor(_termLon2x(ne.lng+dLng,z));y0=Math.floor(_termLat2y(ne.lat+dLat,z));y1=Math.floor(_termLat2y(sw.lat-dLat,z));if((x1-x0+1)*(y1-y0+1)<=36)break;}
  const jobs=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)jobs.push({x,y});
  const tiles=new Map();let cursor=0;
  await Promise.all(Array.from({length:3},async()=>{while(cursor<jobs.length){const j=jobs[cursor++];const src=await _getTerrariumTile(z,j.x,j.y);if(!src)continue;
   try{if(typeof _demPredah==='function')await _demPredah();let e=_terrariumDecodeTile(src);try{if(DemQuality.smoothAuto)e=DemQuality.smoothAuto(e,Math.cos(_tile2lat(j.y+.5,z)*Math.PI/180)*156543.03392/2**z)||e;}catch(_){}tiles.set(j.x+'/'+j.y,e);}finally{src.close?.();}}}));
  if(!tiles.size)return null;
  return (lat,lng)=>{const fx=_termLon2x(lng,z),fy=_termLat2y(lat,z),tx=Math.floor(fx),ty=Math.floor(fy),e=tiles.get(tx+'/'+ty);return e?_nvDemOcitaj(e,fx,fy,tx,ty):null;};
 }
 function routeHtml(r){
  const seg=(k,v)=>v.percent>=.5?'<i style="width:'+v.percent.toFixed(2)+'%;background:'+RC[k]+'">'+number(v.percent,0)+'%</i>':'';
  const row=(k,t,v,extra)=>'<div class="dr-route-row"><span><i style="background:'+RC[k]+'"></i>'+t+'</span><b>'+number(v.percent)+'% · '+number(v.ha,2)+' ha</b><small>'+extra+'</small></div>';
  return '<div class="dr-route-bar" aria-hidden="true">'+seg(1,r.uspon)+seg(2,r.pad)+'</div>'
   +'<p class="dr-summary"><b>'+number(r.uspon.percent,0)+'% uspon · '+number(r.pad.percent,0)+'% pad</b>'+'</p>'
   +row(1,'Uspon — uz stranu',r.uspon,'Traktor vuče uzbrdo ka putu'+(r.uspon.n?' · prosječan nagib izvlačenja '+number(r.uspon.prosjekNagib,0)+'%':''))
   +row(2,'Pad — niz stranu',r.pad,'Nizbrdo, ravno i uzbrdo do 5% se računa kao pad'+(r.pad.n?' · prosječan nagib izvlačenja '+number(r.pad.prosjekNagib,0)+'%':''))
   +'<div class="dr-metrics dr-metrics-two"><div><small>Prosječna udaljenost do puta</small><b>'+number(r.prosjekUdaljenost,0)+' m</b></div><div><small>Dalje od '+r.daleko+' m</small><b>'+number(r.dalekoPercent,0)+'%</b></div></div>'
   +(r.bezVisinePercent>=5?'<p class="dr-route-note">⚠ Za '+number(r.bezVisinePercent,0)+'% površine nema DEM visina i nije uračunato.</p>':'')
   +'<p class="dr-route-note">Procjena: svaki dio odjela se veže za najbliži dio puta (zračno, bez prepreka i bez uzimanja u obzir nagiba samog puta). Stvarni pravac izvlačenja zavisi od terena i odluke radnika.</p>';
 }
 function renderRoute(){
  const sel=node('dr-road-src');if(!sel)return;
  const cur=roadSrcKey(),layers=roadLayers(),sig=cur+'|'+layers.map(roadKey).join('|');
  if(sel.dataset.sig!==sig){sel.innerHTML='<option value="">— bez fajla (samo nacrtani put) —</option>'+layers.map(k=>'<option value="'+esc(roadKey(k))+'">'+esc(k.name||'Sloj')+'</option>').join('');sel.value=cur;sel.dataset.sig=sig;}
  const n=(state.roads||[]).length;node('dr-road-clear').hidden=!n;node('dr-road-clear').textContent='Obriši nacrtani put ('+n+')';
  node('dr-road-info').textContent=(cur?'Fajl: '+(layers.find(k=>roadKey(k)===cur)?.name||'—'):'Fajl nije izabran')+(n?' · nacrtanih linija: '+n:'');
  node('dr-route-calc').disabled=routeBusy||busy||!state.geometry;node('dr-route-calc').textContent=routeBusy?'Računam…':route?'Izračunaj ponovo':'Izračunaj smjer vožnje';
  if(!routeBusy)node('dr-route-result').innerHTML=route?routeHtml(route):'';node('dr-route-map').hidden=!route;
 }
 async function routeCalc(){
  if(!valid()||!state.geometry||busy||routeBusy)return;
  const current=owner,geometry=state.geometry;routeBusy=true;route=null;routeShown=false;showLayers();renderRoute();
  const out=node('dr-route-result');out.textContent='Računam smjer vožnje…';
  const check=()=>valid()&&owner===current&&state.geometry===geometry;
  try{
   const lines=[],key=roadSrcKey();
   if(key){const k=roadLayers().find(k=>roadKey(k)===key);if(k)lines.push(...await kmlLinije(k));}
   for(const l of state.roads||[])lines.push(l);
   if(!lines.length){out.textContent='Izaberi fajl sa kamionskim putem ili nacrtaj put.';return;}
   const elev=await demVisine(geometryBounds(geometry),1500);
   if(!check())return;
   if(!elev){out.textContent='Nema DEM podataka. Poveži internet ili preuzmi teren za offline pa pokušaj ponovo.';return;}
   await new Promise(r=>setTimeout(r,0));
   const blizu=root.SmjerVoznje.izrezi(lines,geometry),r=root.SmjerVoznje.izracunaj({geometry,roads:blizu.length?blizu:lines,elev});
   if(!check())return;
   if(r.error){out.textContent=r.error;return;}
   r.linije=blizu;route=r;
  }catch(e){if(check())out.textContent='Izračun nije uspio: '+(e?.message||e);}
  finally{routeBusy=false;if(check()){const poruka=route?'':out.textContent;renderRoute();if(poruka)out.textContent=poruka;if(result)renderDist(result.stats);}}
 }
 // Put je već poznat (fajl ili nacrtana linija): otvaranje podtaba odmah računa, bez dodatnog dodira.
 function autoRoute(){if(route||routeBusy||busy||!result)return;if(!roadSrcKey()&&!(state.roads||[]).length)return;const sig=JSON.stringify([state.geometry,roadSrcKey(),state.roads]);if(sig===autoRouteSig)return;autoRouteSig=sig;routeCalc();}
 function showRoute(){
  if(routeLayer){map.removeLayer(routeLayer);routeLayer=null;}
  if(!routeShown||!route?.grid||state.visible===false)return;
  const g=route.grid,cv=document.createElement('canvas');cv.width=g.cols;cv.height=g.rows;const ctx=cv.getContext('2d'),img=ctx.createImageData(g.cols,g.rows);
  for(let j=0;j<g.rows;j++)for(let i=0;i<g.cols;i++){const k=g.cls[j*g.cols+i];if(!k)continue;const c=RC[k],o=((g.rows-1-j)*g.cols+i)*4;img.data[o]=parseInt(c.slice(1,3),16);img.data[o+1]=parseInt(c.slice(3,5),16);img.data[o+2]=parseInt(c.slice(5,7),16);img.data[o+3]=175;}
  ctx.putImageData(img,0,0);
  routeLayer=L.featureGroup().addTo(map);
  L.imageOverlay(cv.toDataURL(),[[g.minLat,g.minLng],[g.maxLat,g.maxLng]],{pane:'departmentReport',interactive:false,className:'dr-route-img'}).addTo(routeLayer);
  // Svi putevi u dvije linije (obrub + put), ne dvije po putu: 83 puta su bila 166 zasebnih slojeva.
  if(route.linije?.length)for(const [color,weight,opacity] of [['#fff',6,.9],['#5f3dc4',3,1]])L.polyline(route.linije,{pane:'departmentReport',color,weight,opacity,interactive:false}).addTo(routeLayer);
 }
 function routeView(){
  if(!valid()||!state.geometry||!route)return;
  state.visible=true;state.mode='none';if(!save())return;routeShown=true;render();hide();switchTab('karta');map.invalidateSize();map.fitBounds(geometryBounds(state.geometry),{padding:[35,35],maxZoom:17});showLayers();
 }
 // Crtanje kamionskog puta (linija, najmanje 2 tačke); čuva se uz izvještaj.
 function roadClick(e){if(!roadDraft)return;const p=[e.latlng.lat,e.latlng.lng];if(roadDraft.points.length&&map.distance(roadDraft.points.at(-1),p)<1)return;if(roadDraft.points.length>=1000){toast('Najviše 1000 tačaka');return;}roadDraft.points.push(p);roadRender();}
 function roadRender(){if(roadDraftLayer)map.removeLayer(roadDraftLayer);roadDraftLayer=null;if(roadDraft?.points.length)roadDraftLayer=L.polyline(roadDraft.points,{color:'#5f3dc4',weight:4,dashArray:'6 5',interactive:false}).addTo(map);const n=roadDraft?.points.length||0;node('dr-road-count').textContent=n+' tačaka';node('dr-road-save').disabled=n<2;node('dr-road-hint').textContent=n<2?'Dodirni kartu uz osu puta (najmanje 2 tačke)':'Dodaj još tačaka ili pritisni Završi';}
 function drawRoad(){if(!valid()||busy||routeBusy||!state.geometry)return;if(recOn||_tragOn||_dozGpsOn||_msrOn||_guideOn||_dozKmlSelMode||_dozDrawType!==null||activeTool!=='select'){toast('Završi aktivni alat ili snimanje');return;}cancelRoad(false);cancelDraw(false);hide();map.closePopup();switchTab('karta');roadDraft={points:[],doubleZoom:map.doubleClickZoom.enabled(),actionDisplay:node('action-bar').style.display,tabDisplay:node('tab-bar').style.display};node('action-bar').style.display='none';node('tab-bar').style.display='none';map.doubleClickZoom.disable();map.on('click',roadClick);node('dr-road-toolbar').hidden=false;refreshSelection();if(map.getPane('departmentReport'))map.fitBounds(geometryBounds(state.geometry),{padding:[35,35],maxZoom:16});roadRender();}
 function cancelRoad(reopen=true){if(roadDraft){map.off('click',roadClick);if(roadDraft.doubleZoom)map.doubleClickZoom.enable();node('action-bar').style.display=roadDraft.actionDisplay;node('tab-bar').style.display=roadDraft.tabDisplay;map.invalidateSize();}roadDraft=null;refreshSelection();if(roadDraftLayer)map.removeLayer(roadDraftLayer);roadDraftLayer=null;const t=node('dr-road-toolbar');if(t)t.hidden=true;if(reopen&&valid()){open();selectTab('route');}}
 function finishRoad(){if(!roadDraft||!valid())return;if(roadDraft.points.length<2){toast('Najmanje 2 tačke');return;}const line=roadDraft.points.slice();state.roads=[...(state.roads||[]),line];route=null;routeShown=false;if(!save()){state.roads.pop();return;}cancelRoad(true);}
 function undoRoad(){roadDraft?.points.pop();roadRender();}
 function clearRoads(){if(!valid())return;state.roads=[];route=null;routeShown=false;save();render();showLayers();}
 function viewMode(mode){if(!result||busy||!['slope','aspect'].includes(mode))return;routeShown=false;change('mode',mode);view();}
 // Pregled: jedna rečenica koja tumači brojeve (strmina, udio preko 30 %, strana), bez ponavljanja površine.
 function dominantAspect(s){const d=s.aspect.reduce((a,b)=>b.percent>a.percent?b:a);return d.percent>0?d:null;}
 function steepShare(s){const rows=s.slope.slice(3);return {percent:rows.reduce((n,r)=>n+r.percent,0),ha:rows.reduce((n,r)=>n+r.ha,0)};}
 function summaryText(s){const m=s.slopeMean,kind=!Number.isFinite(m)?'Teren':m<10?'Blag teren':m<20?'Umjereno nagnut teren':m<30?'Strm teren':'Vrlo strm teren',st=steepShare(s),dom=dominantAspect(s);
  return kind+': prosječan nagib '+number(m)+'%, najveći '+number(s.slopeMax)+'%. Strmije od 30% je '+number(st.percent,0)+'% površine ('+number(st.ha,2)+' ha). '+(dom?'Pretežno okrenut prema strani '+dom.name+' ('+number(dom.percent,0)+'%).':'Bez izražene ekspozicije.')+' Visinska razlika '+number(s.max-s.min,0)+' m.';}
 function esc(t){return String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
 function distBar(title,tab,rows){const used=rows.filter(r=>r.percent>0);
  return '<button type="button" class="dr-dist-row" onclick="DepartmentReport.selectTab(\''+tab+'\')" aria-label="'+esc(title)+': otvori detalje"><span class="dr-dist-head"><b>'+esc(title)+'</b><span>Detalji ›</span></span><span class="dr-dist-bar" aria-hidden="true">'+(used.length?used.map(r=>'<i style="width:'+r.percent.toFixed(2)+'%;background:'+r.color+'"></i>').join(''):'<i class="dr-dist-empty"></i>')+'</span><span class="dr-dist-keys">'+(used.length?used.map(r=>'<span><i style="background:'+r.color+'"></i>'+esc(r.name)+' <b>'+number(r.percent,0)+'%</b></span>').join(''):'<span>Ravno / bez podatka</span>')+'</span></button>';}
 // Tri pojasa strmine: zbir razreda iz podtaba Nagib, da se odnos vidi bez čitanja šest redova.
 function pojasi(s){const z=(a,b)=>s.slope.slice(a,b).reduce((o,r)=>({percent:o.percent+r.percent,ha:o.ha+r.ha}),{percent:0,ha:0});return [['b','Blago','do 19%',z(0,2)],['s','Srednje','20–29%',z(2,3)],['v','Strmo','30% +',z(3)]];}
 function renderDist(s){
  node('dr-dist').innerHTML=distBar('Nagib','slope',s.slope)+distBar('Ekspozicija','aspect',s.aspect)+(route?distBar('Smjer vožnje','route',[{name:'Uspon',color:RC[1],percent:route.uspon.percent},{name:'Pad',color:RC[2],percent:route.pad.percent}])
   :'<button type="button" class="dr-dist-row" onclick="DepartmentReport.selectTab(\'route\')"><span class="dr-dist-head"><b>Smjer vožnje</b><span>'+(roadSrcKey()||(state.roads||[]).length?'Izračunaj ›':'Dodaj put ›')+'</span></span><span class="dr-dist-opis"><span>Koliko površine se izvlači uz, a koliko niz stranu do kamionskog puta</span></span></button>');}
 function reportText(){const s=result?.stats;if(!s)return '';const rows=arr=>arr.map(r=>'  '+r.name+': '+number(r.percent)+'% ('+number(r.ha,2)+' ha)').join('\n');
  return ['Izvještaj odjela'+(state.name?' — '+state.name:''),'Površina: '+number(s.areaHa,2)+' ha','Nadmorska visina: '+number(s.min,0)+'–'+number(s.max,0)+' m (prosjek '+number(s.mean,0)+' m)','Nagib: prosjek '+number(s.slopeMean)+'%, najveći '+number(s.slopeMax)+'%',rows(s.slope),'Ekspozicija (ravno '+number(s.flat)+'%):',rows(s.aspect),summaryText(s),...(route?['Smjer vožnje (do najbližeg dijela kamionskog puta): uspon '+number(route.uspon.percent,0)+'% ('+number(route.uspon.ha,2)+' ha), pad '+number(route.pad.percent,0)+'% ('+number(route.pad.ha,2)+' ha); prosječna udaljenost '+number(route.prosjekUdaljenost,0)+' m'] :[]),...[root.IzvjestajOdjela?.tekst(state.geometry)].filter(Boolean),'Izvor: DEM Mapzen / EU-DEM, uzorak oko '+number(s.resolution,0)+' m · '+fmtDateShort(new Date(state.calculatedAt||Date.now()).toISOString())].join('\n');}
 // PDF: smjer vožnje se uračuna i kad podtab još nije otvaran, ako se put zna.
 async function pdf(){if(!valid()||busy||routeBusy||!result)return;const g=state.geometry,dugme=node('dr-pdf');dugme.disabled=true;
  try{if(!route&&(roadSrcKey()||(state.roads||[]).length))await routeCalc();if(!valid()||state.geometry!==g||!result)return;await root.IzvjestajOdjela.otvori({state,result,route,rc:RC,summary:summaryText(result.stats)});}
  catch(e){toast('PDF nije napravljen: '+(e?.message||e));}finally{dugme.disabled=false;}}
 async function shareSummary(){const t=reportText();if(!t)return;
  if(root.AndroidShare?.shareText){root.AndroidShare.shareText('Izvještaj odjela',t);return;}
  if(navigator.share)try{await navigator.share({title:'Izvještaj odjela',text:t});return;}catch(e){if(e?.name==='AbortError')return;}
  return copySummary();}
 async function copySummary(){const t=reportText();if(!t)return;
  try{await navigator.clipboard.writeText(t);toast('Sažetak izvještaja je kopiran');return;}catch(e){}
  try{const a=document.createElement('textarea');a.value=t;a.setAttribute('readonly','');a.style.position='fixed';a.style.opacity='0';document.body.append(a);a.select();const ok=document.execCommand('copy');a.remove();toast(ok?'Sažetak izvještaja je kopiran':'Kopiranje nije uspjelo');}catch(e){toast('Kopiranje nije uspjelo');}}
 function render(){
  const s=result?.stats,area=state.geometry?turf.area(turf.feature(state.geometry))/10000:null;
  node('dr-name').value=state.name||'';node('dr-title-odjel').textContent=state.name||'';node('dr-title-odjel').hidden=!state.name;node('dr-selection').hidden=!state.geometry;node('dr-selection').textContent=state.geometry?number(area,2)+' ha · '+[state.count?state.count+' odsjeka / poligona':state.source?'':'ručno nacrtan poligon',state.source].filter(Boolean).join(' · '):'';
  node('dr-mode').value=state.mode||'slope';node('dr-lines').checked=state.lines!==false;node('dr-visible').checked=state.visible!==false;
  node('dr-legend-visible').checked=state.legendVisible!==false;node('dr-map-summary').textContent=state.geometry?(state.visible===false?'Izvještaj je sakriven s karte':'Izvještaj je prikazan na karti'):'Odaberi granicu ili nacrtaj odjel';
  for(const id of ['dr-calculate','dr-view','dr-remove'])node(id).disabled=busy||!state.geometry;node('dr-view').hidden=!state.geometry;{const t3=document.getElementById('dr-3d');if(t3)t3.hidden=!state.geometry||busy;}node('dr-pdf').hidden=!s||busy;node('dr-remove').hidden=!state.geometry;node('dr-aktivni').hidden=!aktivniOdjel();node('dr-map-settings').hidden=!state.geometry;
  node('dr-calculate').hidden=busy||!state.geometry||!!s;node('dr-calculate').textContent=lastError?'Pokušaj ponovo':'Pokreni analizu';node('dr-cancel-calc').hidden=!busy;
  node('dr-result').hidden=!s;
  const editor=node('dr-selection-editor');node('dr-editor-title').textContent=s?'Promijeni granicu ili naziv':'Odaberi granicu odjela';editor.classList.toggle('dr-gotovo',!!s);if(editor.dataset.calculated!==String(!!s)){editor.open=!s;editor.dataset.calculated=String(!!s);}
  renderTabs();node('dr-lines-option').hidden=state.mode==='aspect'||state.mode==='none';
  renderProfiles();renderRoute();
  for(const id of ['dr-slope-map','dr-aspect-map'])node(id).disabled=busy||!s;
  const analysis=node('dr-analysis-state'),icon=node('dr-analysis-icon'),title=node('dr-analysis-title');analysis.dataset.state=busy?'busy':lastError?'error':s?'done':state.geometry?'ready':'empty';
  icon.textContent=busy?'⋯':lastError?'!':s?'✓':state.geometry?'2':'1';title.textContent=busy?'Analiziram teren':lastError?'Analiza nije završena':s?'Izvještaj je spreman':state.geometry?'Granica je sačuvana':'Odaberi granicu';
  node('dr-status').textContent=busy?'Preuzimam DEM i računam nagib, ekspoziciju i visine…':lastError|| (s?'Izračunato '+_fmtDateTime(new Date(state.calculatedAt||Date.now()).toISOString()):state.geometry?'Analiza će se pokrenuti automatski.':'Nacrtaj ili izaberi poligon odjela.');
  if(!s)return;
  node('dr-elevation').innerHTML='<div><small>Najniže</small><b>'+number(s.min,0)+' m</b></div><div><small>Prosjek</small><b>'+number(s.mean,0)+' m</b></div><div><small>Najviše</small><b>'+number(s.max,0)+' m</b></div>';
  node('dr-terrain-summary').textContent=summaryText(s);node('dr-vlake').innerHTML=root.IzvjestajOdjela?.html(state.geometry)||'';{const g=state.geometry;root.IzvjestajOdjela?.dopuni(g,()=>valid()&&state.geometry===g);}
  node('dr-area').textContent=number(s.areaHa,2)+' ha';node('dr-kpi-slope').textContent=number(s.slopeMean)+'%';node('dr-kpi-max').textContent=number(s.slopeMax)+'%';
  const dom=dominantAspect(s);node('dr-kpi-aspect').innerHTML=dom?esc(dom.name)+' <small>'+number(dom.percent,0)+'%</small>':'Ravno';
  renderDist(s);
  node('dr-pojasi').innerHTML=pojasi(s).map(([k,n,o,v])=>'<button type="button" class="dr-pojas dr-pojas-'+k+'" onclick="DepartmentReport.selectTab(\'slope\')"><small>'+n+' · '+o+'</small><b>'+number(v.percent,0)+'%</b><span>'+number(v.ha,2)+' ha</span></button>').join('');
  node('dr-slope-mean').textContent=number(s.slopeMean)+'%';node('dr-slope-max').textContent=number(s.slopeMax)+'%';
  node('dr-aspect-main').textContent=dom?dom.name:'Ravno / bez ekspozicije';
  node('dr-aspect-flat').textContent=number(s.flat)+'%';
  const rows=arr=>arr.map(r=>'<div class="dr-stat-row'+(r.percent>0?'':' dr-stat-zero')+'"><span><i style="background:'+r.color+'"></i>'+r.name+'</span><div><b>'+number(r.percent)+'%</b><small>'+number(r.ha,2)+' ha</small></div><progress max="100" value="'+r.percent+'" aria-label="'+r.name+'" style="--dr-color:'+r.color+'"></progress></div>').join('');
  node('dr-slopes').innerHTML=rows(s.slope);node('dr-aspects').innerHTML=rows(s.aspect);
  node('dr-coverage').textContent='DEM Mapzen / EU-DEM · uzorak oko '+number(s.resolution,0)+' m, visine se prije nagiba izglađuju na ~150 m (šum DEM-a i krošnje lažno povećavaju nagib), zatim Hornov 3×3 kernel; izvorni DEM ima oko 30 m i ±nekoliko m visinske greške, pa je nagib procjena a ne mjerenje na terenu. Visine dostupne za '+number(s.coverage)+'% površine; nagib za '+number(s.slopeCoverage)+'%. Površine i teren su DEM procjena.';
 }
 function clearAutoRetry(){if(autoTimer){clearTimeout(autoTimer);autoTimer=null;}if(autoOnline){root.removeEventListener?.('online',autoOnline);autoOnline=null;}}
 function scheduleAutoRetry(delay=1600){
  clearAutoRetry();if(!valid()||!state.geometry||result)return;
  const geometry=state.geometry,retry=()=>{clearAutoRetry();if(!valid()||state.geometry!==geometry||result)return;if(busy){scheduleAutoRetry(500);return;}calculate(true);};
  if(navigator.onLine===false){autoOnline=retry;root.addEventListener?.('online',autoOnline,{once:true});return;}
  autoTimer=setTimeout(retry,delay);
 }
 function cancelCalculation(manual=true){++generation;cancelWorker?.();worker=null;busy=false;if(manual){clearAutoRetry();autoAttempts=0;lastError='Izračun je prekinut. Poligon je sačuvan; možeš pokušati ponovo.';}render();}
 // Naziv prati granicu: upisan rukom ostaje dok je granica na istom mjestu, inače bi izvještaj nosio ime drugog odjela.
 function nazivZa(geometry){
  if(state.name&&!state.nameAuto&&state.geometry&&geometryBounds(state.geometry).intersects(geometryBounds(geometry)))return state.name;
  try{const p=turf.pointOnFeature(turf.feature(geometry)).geometry.coordinates;return root.VodiMe?.nazivNa(p[1],p[0],true)||'';}catch(e){return '';}
 }
 async function setGeometry(geometry,count=0,source='',naziv=''){
  if(!valid())return false;cancelCalculation(false);clearAutoRetry();autoAttempts=0;lastError='';route=null;routeShown=false;
  const ime=naziv||nazivZa(geometry),current=owner,persistKey=key(),candidate={...state,name:ime,nameAuto:!!naziv||!!state.nameAuto||ime!==state.name,geometry,count,source,visible:true,mode:'slope',tab:'overview',legendVisible:true,calculatedAt:null};const old=state;state=candidate;if(!save()){state=old;return false;}result=null;cancelDraw(false);await _kmlcDelete(persistKey);if(uid()!==current||owner!==current)return false;showLayers();await open();return uid()===current&&owner===current&&!!result;
 }
 function choose(){if(!valid()||busy)return;if(recOn||_tragOn||_dozGpsOn||activeTool!=='select'){toast('Završi snimanje ili crtanje prije izbora odjela');return;}cancelDraw(false);DoznakaProjectBoundary.startForReport({hide,confirmed:async(g,count,source)=>{if(valid())await setGeometry(g,count,source);},cancel:()=>{if(valid())open();}});}
 const aktivniOdjel=()=>typeof _aktivniProjektId!=='undefined'&&_aktivniProjektId?(_projekti||[]).find(p=>p.id===_aktivniProjektId)||null:null;
 // Jedan dodir: poligon nacrtan u projektu ili granica istog odjela i G.J. iz učitanih granica.
 async function legacy(){if(!valid()||busy)return;const p=aktivniOdjel(),current=owner;if(!p){toast('Nema aktivnog projekta');return;}
  if(!ProjectTerrain.dataFor(p.id)?.ring&&typeof _kmlLijenoUcitajSve==='function')await _kmlLijenoUcitajSve();
  if(uid()!==current)return;
  const nacrt=ProjectTerrain.dataFor(p.id)?.ring,o=nacrt?{ring:nacrt}:p.gj?_odjelGranica(p.odjel,p.gj):null,dijelovi=o?.dijelovi||(o?.ring?[o.ring]:[]);
  if(!dijelovi.length){toast('Granica odjela '+(p.odjel||'')+' nije nađena. Preuzmi granice ili nacrtaj poligon.');return;}
  const pr=dijelovi.map(d=>{const r=d.map(t=>[t[1],t[0]]),a=r[0],z=r.at(-1);if(a[0]!==z[0]||a[1]!==z[1])r.push(a);return [r];});
  await setGeometry(pr.length===1?{type:'Polygon',coordinates:pr[0]}:{type:'MultiPolygon',coordinates:pr},0,nacrt?'Poligon aktivnog projekta':'Granica odjela',[/^odj/i.test(p.odjel||'')?p.odjel:'Odjel '+(p.odjel||''),p.gj].filter(Boolean).join(' · '));}
 function addPoint(ll){if(!draft||!valid())return;if(draft.points.length>=500){toast('Najviše 500 tačaka');return;}const point=[ll.lat,ll.lng];if(draft.points.length&&map.distance(draft.points.at(-1),point)<1)return;draft.points.push(point);drawRender();}
 function drawClick(e){addPoint(e.latlng);}
 function drawRender(){if(draftLayer)map.removeLayer(draftLayer);draftLayer=null;if(draft?.points.length)draftLayer=L.polyline([...draft.points,...(draft.points.length>2?[draft.points[0]]:[])],{color:'#2563eb',weight:3,dashArray:'6 5',interactive:false}).addTo(map);node('dr-draw-count').textContent=(draft?.points.length||0)+' tačaka';node('dr-draw-save').disabled=(draft?.points.length||0)<3;node('dr-draw-hint').textContent=(draft?.points.length||0)<3?'Dodirni kartu uz granicu odjela (najmanje 3 tačke)':'Dodaj još tačaka ili pritisni Završi';}
 function draw(){if(!valid()||busy)return;if(recOn||_tragOn||_dozGpsOn||_msrOn||_guideOn||_dozKmlSelMode||_dozDrawType!==null||activeTool!=='select'){toast('Završi aktivni alat ili snimanje');return;}cancelDraw(false);hide();map.closePopup();switchTab('karta');draft={points:[],doubleZoom:map.doubleClickZoom.enabled(),actionDisplay:node('action-bar').style.display,tabDisplay:node('tab-bar').style.display};node('action-bar').style.display='none';node('tab-bar').style.display='none';map.doubleClickZoom.disable();map.on('click',drawClick);node('dr-draw-toolbar').hidden=false;drawRender();root.GithubLayers?.sync();}
 function cancelDraw(reopen=true){if(draft){map.off('click',drawClick);if(draft.doubleZoom)map.doubleClickZoom.enable();node('action-bar').style.display=draft.actionDisplay;node('tab-bar').style.display=draft.tabDisplay;map.invalidateSize();}draft=null;if(draftLayer)map.removeLayer(draftLayer);draftLayer=null;node('dr-draw-toolbar').hidden=true;root.GithubLayers?.sync();if(reopen&&valid())open();}
 async function finish(){if(!draft||!valid())return;const r=ProjectTerrain.validateRing(draft.points);if(r.error){toast(r.error);return;}const ring=r.ring.map(p=>[p[1],p[0]]);ring.push(ring[0]);const geometry={type:'Polygon',coordinates:[ring]};await setGeometry(geometry);}
 function view(){if(!valid()||!state.geometry)return;state.visible=true;save();render();hide();switchTab('karta');map.invalidateSize();map.fitBounds(geometryBounds(state.geometry),{padding:[35,35],maxZoom:17});showLayers();}
 async function remove(){if(!valid()||busy||!state.geometry)return;const current=owner,persistKey=key(),g=state.geometry;if(!await _dlgConfirm('Ukloniti granicu i izvještaj? Učitani fajlovi i projekti ostaju sačuvani.',{danger:true}))return;if(uid()!==current||g!==state.geometry)return;const old=state;state={};if(!save()){state=old;return;}clearAutoRetry();autoAttempts=0;result=null;route=null;routeShown=false;clearLayers();render();await _kmlcDelete(persistKey);}
 function change(field,value){if(!valid())return;if(field==='name'){state.name=String(value).slice(0,120);state.nameAuto=!state.name;}else if(field==='mode'){if(!['slope','aspect','none'].includes(value))return;state.mode=value;routeShown=false;}else if(['lines','profiles','visible','legendVisible','legendMin'].includes(field))state[field]=!!value;else return;if(save()){render();if(field==='legendVisible'||field==='legendMin'){legend?.remove();legend=null;if(state.visible!==false)showLegend();}else showLayers();}}
 async function calculate(automatic=false){
  if(busy||!valid()||!state.geometry)return false;if(!automatic){clearAutoRetry();autoAttempts=0;}else autoAttempts++;const current=owner,persistKey=key(),token=++generation,geometry=state.geometry;busy=true;lastError='';render();
  _mrezaSila(60000);
  const check=()=>valid()&&owner===current&&token===generation&&state.geometry===geometry;
  try{
   // Najfiniji dostupan DEM: počinje od z14, a kad pločice tog zuma nisu sve
   // dostupne (bez interneta, nije preuzeto unaprijed) pada na gruplji zum.
   // z12 ima uzorak ~27 m, pa je mali odjel imao samo desetak ćelija.
   const bounds=geometryBounds(geometry);let z=null,x0,y0,width,height,tiles=[],attempted=false;
   // Dvije faze: PRVO samo sačuvane pločice (trenutno, bez mreže) od najfinijeg zuma nadolje; tek ako
   // ništa potpuno nije sačuvano ide preuzimanje. Ranije je svaki zum od 14 do 4 čekao mrežu (do 81
   // pločica × 10 s), pa je na slabom signalu izvještaj trajao minutama. Preuzimanje staje čim 3 pločice
   // zaredom ne stignu (nema signala), ima ukupni budžet vremena, a na slabom signalu traži samo
   // pločice koje pokrivaju odjel (bez rubnih) i zum sa najviše 6 takvih pločica.
   const kvalitet=typeof _netKvalitet==='function'?_netKvalitet():'nepoznato',slaba=kvalitet==='slaba';
   const NET_BUDZET=45000;let netStart=null,mrezaMrtva=false;
   for(const samoKes of [true,false]){
    if(!samoKes&&mrezaMrtva)break;
    if(z!==null)break;
    for(let zz=14;zz>=4&&z===null;zz--){
     const px0=Math.floor(_termLon2x(bounds.getWest(),zz)*256),py0=Math.floor(_termLat2y(bounds.getNorth(),zz)*256),pw=Math.ceil(_termLon2x(bounds.getEast(),zz)*256)-px0,ph=Math.ceil(_termLat2y(bounds.getSouth(),zz)*256)-py0;
     if(pw*ph>160000||Math.ceil(pw/256)*Math.ceil(ph/256)>36)continue;
     const nuzne=[],rubne=[];
     for(let y=Math.floor(py0/256)-1;y<=Math.floor((py0+ph)/256)+1;y++)for(let x=Math.floor(px0/256)-1;x<=Math.floor((px0+pw)/256)+1;x++){
      const unutra=x>=Math.floor(px0/256)&&x<=Math.floor((px0+pw-1)/256)&&y>=Math.floor(py0/256)&&y<=Math.floor((py0+ph-1)/256);
      (unutra?nuzne:rubne).push({x,y});
     }
     if(nuzne.length+rubne.length>81)continue;
     if(!samoKes&&slaba&&nuzne.length>6)continue;
     if(!samoKes&&netStart!==null&&Date.now()-netStart>NET_BUDZET)break;
     attempted=true;
     const jobs=(samoKes||!slaba)?nuzne.concat(rubne):nuzne;
     const got=[];let cursor=0,done=0,niz=0,prekid=false;
     node('dr-status').textContent=samoKes?'Tražim sačuvani DEM…':'DEM preuzimanje (zum '+zz+')…';
     await Promise.all(Array.from({length:3},async()=>{while(cursor<jobs.length&&check()&&!prekid){const job=jobs[cursor++];
      if(!samoKes&&netStart===null)netStart=Date.now();
      const src=await _getTerrariumTile(zz,job.x,job.y,samoKes?{samoKes:true}:undefined);
      if(src){niz=0;try{got.push({...job,elev:_terrariumDecodeTile(src)});}finally{src.close?.();}}
      else if(!samoKes&&++niz>=3){prekid=true;mrezaMrtva=true;}
      done++;if(check()&&!samoKes)node('dr-status').textContent='DEM '+done+'/'+jobs.length+' pločica (zum '+zz+')';}}));
     if(!check())return;
     // Pločice koje stvarno prekrivaju odjel moraju sve postojati; rubne (za susjedne ćelije) su dodatak.
     const have=new Set(got.map(t=>t.x+':'+t.y));let complete=true;
     for(let y=Math.floor(py0/256);y<=Math.floor((py0+ph-1)/256);y++)for(let x=Math.floor(px0/256);x<=Math.floor((px0+pw-1)/256);x++)if(!have.has(x+':'+y))complete=false;
     if(complete||(!samoKes&&zz<=12&&got.length)){z=zz;x0=px0;y0=py0;width=pw;height=ph;tiles=got;}
     if(!samoKes&&mrezaMrtva)break;
    }
   }
   if(z===null)throw Error(!attempted?'Izaberi manji prostor':'Nema sačuvanog DEM-a. Poveži internet pa ponovi izračun.');
   if(!check())return;if(!tiles.length)throw Error('Nema sačuvanog DEM-a. Poveži internet pa ponovi izračun.');
   const next=await new Promise((resolve,reject)=>{const w=new Worker('static/js/department-report-worker.js');worker=w;const stop=()=>{clearTimeout(timer);w.terminate();if(worker===w){worker=null;cancelWorker=null;}};const timer=setTimeout(()=>{stop();reject(Error('Obrada traje predugo. Izaberi manje područje.'));},45000);cancelWorker=()=>{stop();reject(Error('Izračun prekinut'));};w.onmessage=e=>{stop();e.data.ok?resolve(e.data.result):reject(Error(e.data.error));};w.onerror=()=>{stop();reject(Error('DEM obrada nije uspjela'));};try{w.postMessage({geometry,z,x0,y0,width,height,tiles},tiles.map(t=>t.elev.buffer));}catch(e){stop();reject(e);}});
   if(!check())return false;result=next;lastError='';clearAutoRetry();autoAttempts=0;state.calculatedAt=Date.now();save();if(!await _kmlcSave(persistKey,{model:MODEL,signature:JSON.stringify(geometry),result:next})&&check())toast('Izvještaj prikazan, ali nije sačuvan za ponovno otvaranje');
   if(check()){render();showLayers();}
   return true;
  }catch(e){if(check()){lastError=navigator.onLine===false?'Nema DEM podataka u memoriji. Kad se internet pojavi, analiza će se sama nastaviti.':e.message;let retrying=false;if(automatic&&!result&&(navigator.onLine===false||autoAttempts<3)){retrying=true;scheduleAutoRetry(1200*Math.max(1,autoAttempts));}if(!retrying)toast(lastError);}return false;}
  finally{if(check()){busy=false;render();}}
 }
 function reset(){++generation;cancelWorker?.();cancelRoad(false);route=null;routeShown=false;routeBusy=false;clearAutoRetry();autoAttempts=0;worker=null;busy=false;lastError='';cancelDraw(false);clearLayers();owner=null;loaded=null;state={};result=null;hide();}
 // Kamionski putevi iz učitanih KML fajlova, za plan rada.
async function putevi(){const out=[];for(const k of roadLayers().filter(k=>/kamionsk/i.test(k.name||'')||root.GithubLayers?.role?.(k)==='roads'))out.push(...await kmlLinije(k));return out;}
root.DepartmentReport={putevi,roadSrc,drawRoad,cancelRoad,finishRoad,undoRoad,clearRoads,routeCalc,routeView,copySummary,shareSummary,pdf,reportText,open,restore,close,hide,choose,legacy,draw,addPoint,finish,cancelDraw,calculate,cancelCalculation,view,viewMode,viewProfile,renderProfiles,selectTab,tabKey,remove,change,reset,isDrawing:()=>!!draft,undo:()=>{draft?.points.pop();drawRender();},refreshSelection,openAt,snapshot:()=>({state,result,busy})};
 map.on('resize',legendPosition);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(draft)cancelDraw();else if(!node('department-report').hidden)close();}});
})(typeof window!=='undefined'?window:globalThis);
