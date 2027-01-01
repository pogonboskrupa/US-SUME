/* Explorer: lokalni prikaz navigacije, bez promjene GPS snimanja i podataka. */
(function(root){
'use strict';
const finite=v=>typeof v==='number'&&Number.isFinite(v),norm=a=>(a%360+360)%360;
function rotate(p,a){const c=Math.cos(a),s=Math.sin(a);return {x:p.x*c-p.y*s,y:p.x*s+p.y*c};}
function distance(a,b){const r=Math.PI/180,lat=(b.la-a.la)*r,lon=(b.lo-a.lo)*r,x=Math.sin(lat/2)**2+Math.cos(a.la*r)*Math.cos(b.la*r)*Math.sin(lon/2)**2;return 6371000*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));}
function bearing(a,b){const r=Math.PI/180,d=(b.lo-a.lo)*r;return norm(Math.atan2(Math.sin(d)*Math.cos(b.la*r),Math.cos(a.la*r)*Math.sin(b.la*r)-Math.sin(a.la*r)*Math.cos(b.la*r)*Math.cos(d))*180/Math.PI);}
/* Leaflet ostaje u svom koordinatnom prostoru. Samo tokom praćenja koristi
 * veći kvadratni viewport u zasebnom rotiranom omotaču; kontrole ostaju ravne.
 * Interakcije se vraćaju prije Pregleda karte. Ne mijenjamo Leaflet prototipe. */
function perspective(p,pitch,depth){const c=Math.cos(pitch),s=Math.sin(pitch),k=1-p.y*s/depth;return {x:p.x/k,y:p.y*c/k};}
function unperspective(p,pitch,depth){const c=Math.cos(pitch),s=Math.sin(pitch),y=p.y/(c+p.y*s/depth);return {x:p.x*(1-y*s/depth),y};}
function camera(map,hooks){
 const container=map.getContainer(),originalSize=map.getSize,originalMouse=map.mouseEventToContainerPoint;
 let world=null,anchor=null,side=0,size=null,angle=0,dispAngle=0,handlers=[],changing=false,pitchDeg=48,pitch=48*Math.PI/180,depth=900,revision=0,gest=null,gestHandlers=[];
 function transform(){if(world)world.style.transform='perspective('+depth+'px) rotateX('+pitchDeg+'deg) rotate('+(-dispAngle)+'deg)';}
 function lite(){try{return !!hooks?.lite?.();}catch(e){return false;}}
 function measure(){size=originalSize.call(map);
  // Lagani profil: blaža perspektiva (veća dubina) = manji 'svijet' = manje pločica i manja tekstura (slabiji uređaji).
  depth=Math.max(900,size.y*((lite()?3.5:2.8)+Math.max(0,pitchDeg-48)*.12));
  const corners=[[-size.x/2,-size.y/2],[size.x/2,-size.y/2],[-size.x/2,size.y/2],[size.x/2,size.y/2]];
  side=Math.ceil(2*Math.max(...corners.map(([x,y])=>{const p=unperspective({x,y},pitch,depth);return Math.hypot(p.x,p.y);}))+32);revision++;if(world){world.style.width=world.style.height=side+'px';world.style.left=(size.x-side)/2+'px';world.style.top=(size.y-side)/2+'px';transform();}}
 let endT=null,endLast=0,endPx=0,bufs=[],rends=[];
 function moveEndOdmah(){if(endT){root.clearTimeout(endT.id);endT=null;}endLast=Date.now();endPx=0;changing=true;try{map.fire('moveend');}finally{changing=false;}}
 // 'moveend' (pločice online slojeva, oznake, spremanje prikaza) ide na 1,5 s, a ranije samo kad se karta stvarno pomjerila > 90 px.
 function moveEndZakazi(px){endPx+=px||0;const brzo=endPx>90;if(endT){if(!brzo||endT.brzo)return;root.clearTimeout(endT.id);}const wait=brzo?150:Math.max(150,1500-(Date.now()-endLast));endT={brzo,id:root.setTimeout(()=>{endT=null;if(world)moveEndOdmah();},wait)};}
 /* Canvas slojevi (vlake, tragovi, granice) su u 3D-u veliki kao cijeli 'svijet' (~1500 px, na telefonu ×2 = ~35 MB po
  * sloju), a Leaflet ih na SVAKI moveend briše i crta ispočetka. Ovdje se crtaju tek kad pomak pojede rub koji
  * je već nacrtan (10 % sa svake strane), i u manjoj gustoći jer ih nagib ionako smanjuje. */
 function rendRub(r){const c=r._center&&map._getCenterOffset(r._center);return !!c&&Math.max(Math.abs(c.x),Math.abs(c.y))<=side*(r.options.padding||0)*.85;}
 function rendPrilagodi(r){
  if(!world||!root.L.Canvas||!(r instanceof root.L.Canvas)||!r._ctx||rends.some(x=>x.r===r))return;
  const staro=r._update,omjer=lite()||!root.L.Browser.retina?1:1.5;let zum=null,sir=0,org=null;
  const nova=function(){
   const m=this._map;if(!m||!this._container||(m._animatingZoom&&this._bounds))return;
   if(this._bounds&&zum===m.getZoom()&&sir===side&&org===m._pixelOrigin&&rendRub(this))return;
   zum=m.getZoom();sir=side;org=m._pixelOrigin;
   root.L.Renderer.prototype._update.call(this);
   const b=this._bounds,s=b.getSize(),k=this._container;root.L.DomUtil.setPosition(k,b.min);
   k.width=Math.round(omjer*s.x);k.height=Math.round(omjer*s.y);k.style.width=s.x+'px';k.style.height=s.y+'px';
   this._ctx.scale(omjer,omjer);this._ctx.translate(-b.min.x,-b.min.y);this.fire('update');
  };
  map.off('moveend',staro,r);r._update=nova;map.on('moveend',nova,r);rends.push({r,staro,nova});
 }
 function rendVrati(){rends.forEach(({r,staro,nova})=>{map.off('moveend',nova,r);delete r._update;if(r._map)map.on('moveend',staro,r);});rends=[];}
 function rendNov(e){const l=e.layer;if(root.L.Canvas&&l instanceof root.L.Canvas){rendPrilagodi(l);if(l._update&&l._map)l._update();}}
 function block(e){if(e.target!==container&&!world?.contains(e.target))return;e.stopImmediatePropagation();if(e.cancelable)e.preventDefault();}
 // Okret prstima (samo lijevo/desno): jedan prst povlači vodoravno, ili dva prsta uvijaju.
 // Pinch/dvostruki dodir NE zumiraju — zum je samo preko +/− (map.touchZoom je isključen).
 const TURN_PER_PX=.4,toDeg=180/Math.PI;
 const touchOk=e=>e.target===container||!!world?.contains(e.target);
 function gestInit(t){gest=t.length>=2?{mode:2,a:Math.atan2(t[1].clientY-t[0].clientY,t[1].clientX-t[0].clientX)*toDeg}:t.length===1?{mode:1,x:t[0].clientX}:null;}
 function gestStart(e){if(!touchOk(e))return;gestInit(e.touches);}
 function gestMove(e){
  if(!gest||!world)return;const t=e.touches;if((t.length>=2?2:1)!==gest.mode){gestInit(t);return;}
  let d=0;
  if(gest.mode===1){d=-(t[0].clientX-gest.x)*TURN_PER_PX;gest.x=t[0].clientX;}
  else{const a=Math.atan2(t[1].clientY-t[0].clientY,t[1].clientX-t[0].clientX)*toDeg;d=-(((a-gest.a+540)%360)-180);gest.a=a;}
  if(e.cancelable)e.preventDefault();if(d&&hooks?.turn)hooks.turn(d);
 }
 function gestEnd(e){if(e.touches&&e.touches.length)gestInit(e.touches);else gest=null;}
 const events=['click','dblclick','contextmenu','mousedown','touchstart','wheel'];
 return {
  get active(){return !!world;},get pitchDeg(){return pitchDeg;},
  setPitch(d){d=Math.max(20,Math.min(lite()?42:56,+d||(lite()?36:48)));if(d===pitchDeg)return;pitchDeg=d;pitch=d*Math.PI/180;if(world)this.resize();},
get changing(){return changing;},get angle(){return angle;},get revision(){return revision;},get size(){return size||originalSize.call(map);},
  start(){
   if(world)return;
   const center=map.getCenter();map.stop();anchor=document.createComment('Explorer viewport');
   map._mapPane.parentNode.insertBefore(anchor,map._mapPane);
   world=document.createElement('div');world.className='ex-world';container.appendChild(world);world.appendChild(map._mapPane);
   measure();
   // Lagani profil: pločice samo za vidljivi 'svijet' (keepBuffer 1) dok traje 3D, vraća se pri izlazu.
   bufs=[];if(lite()){try{map.eachLayer(l=>{if(l._tiles&&l.options&&Number.isFinite(+l.options.keepBuffer)&&l.options.keepBuffer>1){bufs.push([l,l.options.keepBuffer]);l.options.keepBuffer=1;}});}catch(e){}}
   map.getSize=function(){return root.L.point(side,side);};
   map.mouseEventToContainerPoint=function(e){const p=originalMouse.call(map,e),v=rotate(unperspective({x:p.x-size.x/2,y:p.y-size.y/2},pitch,depth),angle*Math.PI/180);return root.L.point(v.x+side/2,v.y+side/2);};
   handlers=['dragging','touchZoom','doubleClickZoom','scrollWheelZoom','boxZoom','keyboard'].map(k=>({h:map[k],enabled:!!map[k]?.enabled()}));
   handlers.forEach(x=>x.h?.disable());
   // Prije block(): isti element i faza, pa se registrovani redoslijed poštuje (block zaustavlja propagaciju).
   container.style.touchAction='none';
   gestHandlers=[['touchstart',gestStart],['touchmove',gestMove],['touchend',gestEnd],['touchcancel',gestEnd]];
   gestHandlers.forEach(([n,f])=>container.addEventListener(n,f,{capture:true,passive:false}));
   events.forEach(e=>container.addEventListener(e,block,{capture:true,passive:false}));
   map.eachLayer(rendPrilagodi);map.on('layeradd',rendNov);
   changing=true;try{map.setView(center,map.getZoom(),{animate:false,reset:true});}finally{changing=false;}
  },
  update(pos,heading,y,glideMs){
   if(!world)return;
   // Glatko klizanje: CSS tranzicija (compositor) umjesto setView po frejmu — nula JS-a između GPS fiksova.
   // dispAngle je neprekinut ugao (bez skoka 359°→1°) samo za tranziciju; matematika ostaje na norm(angle).
   const prevAngle=angle;angle=norm(heading||0);dispAngle+=((angle-prevAngle+540)%360)-180;
   world.style.setProperty('--ex-dur',(glideMs>0?Math.round(glideMs):0)+'ms');world.classList.toggle('ex-glide',glideMs>0);transform();
   const v=rotate(unperspective({x:0,y:y-size.y/2},pitch,depth),angle*Math.PI/180),p=map.project([pos.la,pos.lo],map.getZoom());
   const to=map.unproject(root.L.point(p.x-v.x,p.y-v.y),map.getZoom());
   changing=true;
   try{
    // Lagano pomjeranje: samo 'move' (pločice se učitavaju kroz Leaflet), a težak 'moveend' (spremanje prikaza, oznake,
    // visina, sqlite…) ide najviše jednom u ~700 ms. Svaki setView je ranije okidao sve to 4+ puta u sekundi.
    const off=map._getCenterOffset(to)._trunc();
    if(map.getSize().contains(off)){if(off.x||off.y){map._rawPanBy(off);map.fire('move');rends.forEach(({r,nova})=>{if(r._map&&!rendRub(r))nova.call(r);});moveEndZakazi(Math.hypot(off.x,off.y));}}
    else map.setView(to,map.getZoom(),{animate:false});
   }finally{changing=false;}
  },
  resize(){if(!world)return;world.classList.remove('ex-glide');const center=map.getCenter();map._sizeChanged=true;measure();changing=true;try{map.setView(center,map.getZoom(),{animate:false,reset:true});}finally{changing=false;}},
  screenPoint(ll){const p=map.latLngToContainerPoint(ll);if(!world)return p;const v=perspective(rotate({x:p.x-side/2,y:p.y-side/2},-angle*Math.PI/180),pitch,depth);return root.L.point(v.x+size.x/2,v.y+size.y/2);},
  stop(){
   if(!world)return;
   if(endT){root.clearTimeout(endT.id);endT=null;}map.off('layeradd',rendNov);rendVrati();
   bufs.forEach(([l,k])=>{try{l.options.keepBuffer=k;}catch(e){}});bufs=[];
   const center=map.getCenter();map.stop();map.getSize=originalSize;map.mouseEventToContainerPoint=originalMouse;
   anchor.parentNode.insertBefore(map._mapPane,anchor);anchor.remove();world.remove();world=null;angle=0;dispAngle=0;
   gestHandlers.forEach(([n,f])=>container.removeEventListener(n,f,true));gestHandlers=[];gest=null;container.style.touchAction='';
   events.forEach(e=>container.removeEventListener(e,block,true));handlers.forEach(x=>{if(x.enabled)x.h?.enable();});handlers=[];
   map.invalidateSize({animate:false,pan:false});map.setView(center,map.getZoom(),{animate:false,reset:true});
  }
 };
}
function create(options){
 const map=options.map,g=id=>document.getElementById(id);
 let yaw=0,baseAngle=0,baseInit=false;
 let okret=false,lastRender=0,layDirty=true,layT=0,layY=0,mapRect=null;
 const okreni=d=>{yaw=norm(yaw+d);okret=true;lastView=0;schedule();};
 /* Dva prikaza istog interfejsa: pravi teren (explorer-teren.js) i, dok se on ne pripremi ili kad nema visina, nagnuta ravna karta. */
 const ravna=camera(map,{turn:okreni,lite:()=>isLite()});
 const brda=root.ExplorerTeren?.create(map,{turn:okreni,lite:()=>isLite(),vert:()=>options.vert?.(),preskoci:l=>!!options.isGpsMarker?.(l),
  frame:()=>zastava('none'),pao:()=>{lastCamera=null;lastView=0;schedule();}})||null;
 let sad=ravna,brdaOd=0,brdaNe=0;const BRDA_KEY='tvlake_ex_brda_ok';
 const zeliBrda=()=>!!brda&&options.brda?.()!==false;
 const view={
  get active(){return sad.active;},get changing(){return sad.changing;},get angle(){return sad.angle;},get revision(){return sad.revision;},get size(){return sad.size;},get pitchDeg(){return sad.pitchDeg;},get brda(){return sad===brda&&!!brda;},
  setPitch(d){ravna.setPitch(d);brda?.setPitch(Math.max(20,Math.min(56,+d||48)));},
  // Vraća false dok se teren priprema na uređaju na kojem je već radio: bolje kratko mirna karta nego skok iz jednog prikaza u drugi.
  start(pos){
   if(zeliBrda()&&!brda.ready&&Date.now()>brdaNe){
    if(!brda.busy){brdaOd=Date.now();const t=session;brda.prepare(pos).then(ok=>{if(t!==session){if(!target)brda.dispose();return;}try{ok?root.localStorage.setItem(BRDA_KEY,'1'):root.localStorage.removeItem(BRDA_KEY);}catch(e){}if(!ok){brdaNe=Date.now()+60000;options.bezBrda?.();}else if(sad.active)sad.stop();lastCamera=null;lastView=0;schedule();});}
    let znan=false;try{znan=root.localStorage.getItem(BRDA_KEY)==='1';}catch(e){}
    if(znan&&Date.now()-brdaOd<4000){root.setTimeout(()=>{lastView=0;schedule();},4100);return false;}
   }
   sad=zeliBrda()&&brda.ready?brda:ravna;view.setPitch(savedTilt());sad.start();return true;
  },
  update(...a){sad.update(...a);},resize(){sad.resize();},screenPoint(l){return sad.screenPoint(l);},stop(){sad.stop();},
  zamijeni(){const bio=sad.active;sad.stop();brdaNe=0;if(!zeliBrda())brda?.dispose();return bio;}
 };
 let target=null,follow=true,visible=true,timer=null,goal=null,course=null,previous=null,lastView=0,lastCamera=null,lastPosT=0,lastPosEnd=0,lastGlide=0,pending=null,deferred=null,session=0,blocked=false,chrome=null,fieldRoom=0,overlays=[];
 const preferenceKey='tvlake_explorer_view_v1',tiltKey='tvlake_explorer_tilt_v1',TILTS_FULL=[32,48,56],TILTS_LITE=[28,36,42];
 // Automatski laki profil (v5.3.8): Explorer sam mjeri trajanje frameova dok prati; ako je prikaz trajno sporiji
 // od ~33 fps (dva uzastopna prozora od 4 s), prelazi na laki profil i to pamti 7 dana. Uređaj koji je
 // jednom bio spor ne mora ponovo "patiti" da bi saznao.
 const autoKey='tvlake_explorer_lite_auto_v1';
 let autoLite=(()=>{try{const t=+root.localStorage.getItem(autoKey);return t>0&&Date.now()-t<7*864e5;}catch(e){return false;}})();
 function isLite(){let o=false;try{o=!!options.isLite?.();}catch(e){}return autoLite||o;}
 let fm=null;
 function frameStop(){if(fm){if(fm.raf)root.cancelAnimationFrame(fm.raf);if(fm.pauza)root.clearTimeout(fm.pauza);fm=null;}}
 function frameStart(){
  if(fm||isLite()||typeof root.requestAnimationFrame!=='function')return;
  fm={raf:0,last:0,t0:0,n:0,sum:0,strikes:0};
  const tick=t=>{
   if(!fm)return;fm.raf=root.requestAnimationFrame(tick);
   if(document.hidden){fm.last=0;return;}
   if(fm.last){const dt=t-fm.last;if(dt<250){fm.n++;fm.sum+=dt;}}
   fm.last=t;if(!fm.t0)fm.t0=t;
   if(t-fm.t0>=4000){
    const avg=fm.n>20?fm.sum/fm.n:0;fm.strikes=avg>30?fm.strikes+1:0;fm.t0=t;fm.n=0;fm.sum=0;
    if(fm.strikes>=2){engageLite(avg);return;}
    // Prozor je bio gladak: mjerenje se odmara (stalni rAF drži glavnu nit budnom i troši bateriju).
    if(!fm.strikes){root.cancelAnimationFrame(fm.raf);fm.raf=0;fm.last=0;fm.t0=0;fm.pauza=root.setTimeout(()=>{if(fm){fm.pauza=0;fm.raf=root.requestAnimationFrame(tick);}},45000);}
   }
  };
  fm.raf=root.requestAnimationFrame(tick);
 }
 function engageLite(avg){
  frameStop();if(autoLite)return;autoLite=true;
  try{root.localStorage.setItem(autoKey,String(Date.now()));}catch(e){}
  document.body.classList.add('explorer-lite');
  if(target){view.stop();lastCamera=null;view.setPitch(savedTilt());lastView=0;schedule();}
  try{options.toast?.('Explorer: uključen laki prikaz (spor uređaj, ~'+Math.round(1000/Math.max(1,avg))+' fps)');}catch(e){}
 }
 const slabo=()=>isLite()&&!view.brda;   // pravi teren ne traži više pločica pri jačem nagibu
 function tilts(){return slabo()?TILTS_LITE:TILTS_FULL;}
 function savedTilt(){const max=slabo()?42:56,def=view.brda?56:slabo()?36:48;try{const v=+root.localStorage.getItem(tiltKey);return v>=20?Math.min(max,v):def;}catch(e){return def;}}
 function interval(){return isLite()?450:250;}
 function preference(){try{return root.localStorage.getItem(preferenceKey)!=='false';}catch(e){return true;}}
 // Upis samo kad se vrijednost promijeni: i isti atribut ponovo upisan tjera novi račun stila cijele stranice.
 const attr=(id,k,v)=>{const el=g(id);if(el&&el.getAttribute(k)!==v)el.setAttribute(k,v);},skrij=(id,h)=>{const el=g(id);if(el&&el.hidden!==h)el.hidden=h;};
 const css=(el,k,v)=>{if(el&&el.__ex?.[k]!==v){(el.__ex=el.__ex||{})[k]=v;el.style[k]=v;}};
 const ui=(id,text)=>{const el=g(id);if(el&&el.textContent!==String(text))el.textContent=text;};
 let hoda=false;
 // Pri hodanju vodi smjer kretanja (telefon u ruci se stalno okreće, smjer hoda je stabilan); kompas je za stajanje i sporo kretanje. Histereza: ulaz ≥1,0 m/s, izlaz <0,5 m/s ili kurs stariji od 4 s.
 function heading(now){
  const svjez=course&&now-course.ts<4000,br=svjez&&finite(course.speed)?course.speed:0;
  if(!hoda&&svjez&&br>=1)hoda=true;else if(hoda&&(!svjez||br<.5))hoda=false;
  if(hoda)return {value:course.value,source:'Smjer kretanja'};
  const c=options.getCompass();if(c&&finite(c.value)&&now-c.ts<5000)return {value:norm(c.value),source:c.nagnut?'Kompas · nagnut':'Kompas'};if(course&&now-course.ts<12000)return {value:course.value,source:'Smjer kretanja'};return null;}
 const overlaySelector='[aria-modal="true"],[role="dialog"],.rs-sheet,.ab-pop,#menu-dropdown,#layer-sheet,#tacka-modal,#profil-modal,#dlg-overlay,#mapfav-modal,#sqlmap-modal,#tem-modal,#stil-modal,#upd-bg,#trag-quick-meta,#guide-draw-banner,#draw-banner,#doz-draw-banner,#project-draw-toolbar,#msr-draw-banner';
 const reserveIds=['action-bar','rec-banner','rec-bar'];
 function shown(el){
  if(!el||el.hidden||!el.getClientRects().length||root.getComputedStyle(el).visibility==='hidden')return false;
  // Npr. zatvoren #dlg-sheet ostaje display:block, ali translateY(100%)
  // ga drži potpuno ispod ekrana. Postojanje DOM pravougaonika nije otvoren modal.
  const r=el.getBoundingClientRect();
  return r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<root.innerHeight&&r.left<root.innerWidth;
 }
 function paint(){
  const show=!!target&&visible&&!blocked,key=show+'|'+follow;
  if(chrome===key)return;chrome=key;
  document.body.classList.toggle('explorer-follow',show&&follow);document.body.classList.toggle('explorer-chrome',show);
  if(!show)view.stop();
  if(g('explorer-top'))g('explorer-top').hidden=!show;
  if(!show){skrij('explorer-you',true);skrij('ex-cilj',true);}
 }
 function syncOverlays(){
  const was=blocked;blocked=overlays.some(shown)||!!map._popup?.isOpen();
  paint();layDirty=true;if(was!==blocked){lastView=0;lastCamera=null;}schedule();
 }
 function watchChrome(){
  const reserve=reserveIds.map(g).filter(Boolean),watched=new Set();
  const observer=root.MutationObserver?new root.MutationObserver(syncOverlays):null;
  function discover(){
   overlays=Array.from(document.querySelectorAll(overlaySelector));
   // Pratimo i roditelje: dialog može biti otvoren, a njegova pozadina sakrivena.
   for(const el of [...overlays,...reserve])for(let node=el;node;node=node.parentElement){
    if(watched.has(node))break;watched.add(node);observer?.observe(node,{attributes:true,attributeFilter:['style','class','hidden','open']});
   }
   syncOverlays();
  }
  discover();
  // Novi dijalozi ažuriranja se dodaju direktno u body. Bez subtree praćenja karte/GPS-a.
  if(root.MutationObserver)new root.MutationObserver(discover).observe(document.body,{childList:true});
  // Zatvaranje transform animacijom ne mijenja atribute kad konačno izađe iz ekrana.
  for(const event of ['transitionend','transitioncancel'])document.addEventListener(event,e=>{if(watched.has(e.target))syncOverlays();});
  if(root.ResizeObserver){const observer=new root.ResizeObserver(()=>{layDirty=true;if(target)schedule();});reserve.forEach(el=>observer.observe(el));}
 }
 // Mjerenje rasporeda tjera preglednik da odmah složi cijelu stranicu — samo kad se nešto promijenilo, inače 1×/s.
 function layout(){const t=Date.now();if(!layDirty&&mapRect&&t-layT<950)return layY;layDirty=false;layT=t;return layY=layoutMjeri();}
 function layoutMjeri(){
  const r=mapRect=map.getContainer().getBoundingClientRect(),top=g('explorer-top'),fab=g('ex-fab'),alati=g('ex-alati');
  let edge=Math.min(r.bottom,root.innerHeight);
  for(const id of reserveIds){const el=g(id);if(!shown(el))continue;const b=el.getBoundingClientRect();if(b.bottom>r.top&&b.top<edge&&b.right>r.left&&b.left<r.right)edge=Math.max(r.top,b.top);}
  const crowded=edge-r.top<(root.innerHeight<=480?200:300);if(document.body.classList.contains('explorer-crowded')!==crowded)document.body.classList.toggle('explorer-crowded',crowded);
  if(top){top.style.top=(r.top+(crowded?4:8))+'px';top.style.left=(r.left+8)+'px';top.style.width=Math.max(0,r.width-16)+'px';top.hidden=false;}
  if(alati){alati.style.top=(r.top+(crowded?4:8)+(top?.offsetHeight||44)+8)+'px';alati.style.right=Math.max(8,root.innerWidth-r.right+10)+'px';}
  // Upravljanje (pregled, 3D, +/−) je u donjem desnom uglu karte, iznad traka snimanja.
  if(fab){fab.style.bottom=Math.max(8,root.innerHeight-edge+10)+'px';fab.style.right=Math.max(8,root.innerWidth-r.right+10)+'px';}
  const min=(top?.offsetHeight||44)+20,max=edge-r.top-24;
  fieldRoom=max-min;
  return Math.max(20,Math.min(r.height-20,min+Math.max(0,max-min)*.78));
 }
 // Oznaka preko karte se pomjera transformom (radi ga grafički procesor), ne left/top koji traže novi raspored stranice.
 function stavi(el,vidi,gdje,prelaz,pomak){
  if(!el)return;const p=vidi?gdje():null,h=!p||!mapRect;
  if(el.hidden!==h)el.hidden=h;if(h){el.__exNov=true;return;}
  css(el,'transition',el.__exNov===false?prelaz:'none');el.__exNov=false;
  css(el,'transform','translate3d('+(mapRect.left+p.x).toFixed(1)+'px,'+(mapRect.top+p.y).toFixed(1)+'px,0) '+pomak);
 }
 function render(){
  pending=null;if(!target)return;
  const now=lastRender=Date.now(),pos=options.getPosition(),gps=options.isGpsOn(),fresh=pos&&finite(pos.ts)&&now-pos.ts>=0&&now-pos.ts<20000;
  const ac=pos&&finite(pos.ac)&&pos.ac>=0?pos.ac:null,valid=pos&&finite(pos.la)&&finite(pos.lo);
  const free=!!target.free,h=heading(now),dist=valid&&!free?distance(pos,target):null,arrived=!free&&gps&&fresh&&now-pos.ts<5000&&ac!=null&&ac<=15&&dist<=15;
  const status=!gps?'GPS isključen':!valid?'Tražim GPS signal':!fresh?'GPS pozicija zastarjela':ac==null?'GPS preciznost nepoznata':ac>35?'Slab GPS · ±'+Math.round(ac)+' m':'GPS ±'+Math.round(ac)+' m';
  const br=course&&now-course.ts<4000&&finite(course.speed)?course.speed*3.6:0;
  ui('ex-gps',status+(gps&&fresh&&now-pos.ts>=5000?' · prije '+Math.floor((now-pos.ts)/1000)+' s':gps&&fresh&&br>=1?' · '+Math.round(br)+' km/h':''));attr('ex-gps','data-state',gps&&fresh&&ac!=null&&ac<=35?'ok':'warn');
  ui('tnp-name',target.name||'Odabrana lokacija');
  const airTxt=arrived?'Stigao si':gps&&fresh&&dist!=null?(dist>=1000?(dist/1000).toFixed(2)+' km':Math.round(dist)+' m'):'—';
  ui('tnp-air',airTxt);ui('ex-top-air',free?'':airTxt);
  skrij('ex-chip',free);
  ui('ex-distance-label',arrived?'U krugu od 15 m · provjeri cilj':'Do cilja · zračna udaljenost');
  ui('ex-heading',h?h.source+' · '+Math.round(h.value)+'°':'Smjer nije dostupan');
  const arrow=g('ex-direction-arrow'),arrowTop=g('ex-top-arrow');
  if(free){if(arrow)css(arrow,'opacity','0');if(arrowTop)css(arrowTop,'opacity','0');ui('ex-instruction',!gps?'Uključi GPS za praćenje':!fresh?'Čekam novu GPS poziciju':h?'3D prikaz · karta prati tvoj smjer':'Okreni telefon ili kreni za smjer');}
  else if(valid&&h&&gps&&fresh){
   const b=bearing(pos,target),rel=(b-h.value+540)%360-180;
   if(arrow){css(arrow,'transform','rotate('+Math.round(rel)+'deg)');css(arrow,'opacity','1');}
   // Na ekranu je gore smjer kamere (kretanje + okret prstima), pa strelica u traci ide prema njemu.
   if(arrowTop){css(arrowTop,'transform','rotate('+Math.round(((b-norm(h.value+yaw)+540)%360-180)/3)*3+'deg)');css(arrowTop,'opacity','1');}
   ui('ex-instruction',arrived?'Odredište je blizu':Math.abs(rel)<20?'Cilj je ispred tebe':Math.abs(rel)>150?'Cilj je iza tebe':rel<0?'Cilj je lijevo od tebe':'Cilj je desno od tebe');
   options.onBearing?.(b);
  }else{if(arrow)css(arrow,'opacity','.25');if(arrowTop)css(arrowTop,'opacity','.3');ui('ex-instruction',!gps?'Uključi GPS za praćenje':!fresh?'Čekam novu GPS poziciju':'Okreni telefon ili kreni za smjer');}
  {const f=g('ex-follow');if(f&&f.checked!==follow)f.checked=follow;}
  {let on=false;try{on=!!options.isRelief?.();}catch(e){}attr('ex-relief','aria-pressed',on?'true':'false');}
  ui('ex-mode',free?(follow?'3D prikaz':'Pregled karte'):target.name||'Odabrana lokacija');skrij('ex-gps-start',!!gps);
  const usable=visible&&!blocked,y=usable?layout():0;
  // Checkbox uključuje perspektivu odmah, i dok se čeka prvi GPS fix.
  // Tada je kamera na trenutnoj karti; nema lažnog markera/udaljenosti/dolaska.
  const center=map.getCenter(),cameraPos=gps&&fresh&&valid?pos:lastCamera||{la:center.lat,lo:center.lng};
  if(usable&&follow&&now-lastView>=interval()){
   lastView=now;
   // Kompas šumi ±3–5°: bez filtera svaki otkucaj pomjera kameru (zastoji). sitan šum (<8°) se uglađuje EMA 0,3, a stvaran okret prati odmah.
   if(h){const d=((h.value-baseAngle+540)%360)-180;baseAngle=(!baseInit||Math.abs(d)>=8)?h.value:norm(baseAngle+d*.3);baseInit=true;}
   const angle=norm(baseAngle+yaw);
   const changed=!view.active||!lastCamera||lastCamera.revision!==view.revision||distance(cameraPos,lastCamera)>=1||Math.abs((angle-lastCamera.angle+540)%360-180)>=2.5||lastCamera.zoom!==map.getZoom()||Math.abs(lastCamera.y-y)>1;
   if(changed){
    const dm=lastCamera?distance(cameraPos,lastCamera):0,sameView=view.active&&lastCamera&&lastCamera.revision===view.revision&&lastCamera.zoom===map.getZoom()&&Math.abs(lastCamera.y-y)<=1;
    // Pomak pozicije: klizi onoliko koliko je trajao interval između fiksova (kamera stiže baš kad stigne sljedeći fiks).
    // Samo okret (kompas): klizi do sljedećeg otkucaja, inače se karta trza 4× u sekundi. Okret prstima prati prst odmah.
    // Veliki skokovi (>80 m), zum i resize ostaju trenutni.
    let glide=0;
    // Velik okret (>25°) je trenutan: pomak i okret klize pravolinijski, pa bi oznaka pozicije usput bježala od svog mjesta na karti.
    // Uz pomak pozicije ostaje klizanje.
    const velik=lastCamera&&Math.abs((angle-lastCamera.angle+540)%360-180)>25;
    if(sameView&&dm<80)glide=okret||(velik&&dm<1)?0:dm>=1?Math.max(300,Math.min(1500,now-lastPosT)):Math.max(interval()+40,lastPosEnd-now);
    if(dm>=1||!lastCamera){lastPosT=now;lastPosEnd=now+glide;}
    if(!view.active&&!view.start(cameraPos))okret=false;
    else{view.update(cameraPos,angle,y,glide);okret=false;lastGlide=glide;lastCamera={la:cameraPos.la,lo:cameraPos.lo,angle,y,zoom:map.getZoom(),revision:view.revision};}}
  }else if(usable&&follow&&deferred==null){
   deferred=root.setTimeout(()=>{deferred=null;render();},Math.max(1,interval()-(now-lastView)));
  }
  const vidi=usable&&fieldRoom>=20&&follow&&view.active,prelaz=lastGlide>0?'transform '+Math.round(lastGlide)+'ms linear':'none';
  stavi(g('explorer-you'),vidi&&fresh&&valid&&gps,()=>view.brda?{x:view.size.x/2,y}:view.screenPoint([pos.la,pos.lo]),view.brda?'none':prelaz,'translate(-50%,-50%)');
  attr('explorer-you','data-heading',h?'known':'none');
  // Cilj je uspravna zastavica iznad karte (kružić na nagnutoj karti se u daljini ne vidi). Van ekrana: strelica u traci.
  if(!free)ui('ex-cilj-nm',target.name||'Cilj');
  zastava(view.brda?'none':prelaz,vidi);
  const sj=g('ex-north');if(sj){css(sj,'transform','rotate('+Math.round(-view.angle)+'deg)');const p=sj.parentElement;if(p&&p.classList.contains('ex-yaw')!==(yaw!==0))p.classList.toggle('ex-yaw',yaw!==0);}
  ui('ex-tilt-val',view.pitchDeg+'°');
 }
 // Na pravom terenu se zastavica pomjera sa svakom slikom, zajedno sa brdima.
 function zastava(prelaz,vidi=!!target&&visible&&!blocked&&follow&&view.active){
  if(!target)return;stavi(g('ex-cilj'),vidi&&!target.free,()=>{const p=view.screenPoint([target.la,target.lo]),r=mapRect;return r&&p&&p.x>24&&p.x<r.width-24&&p.y>r.height*.12&&p.y<r.height-10?p:null;},prelaz,'translate(-50%,-100%)');
 }
 function schedule(){if(target&&pending==null)pending=root.requestAnimationFrame(render);}
 // Kompas javlja 30–60× u sekundi; kamera se ionako pomjera najviše 4×, pa se češće i ne računa.
 function naSmjer(){
  if(!target||pending!=null||deferred!=null)return;const w=interval()-(Date.now()-lastRender);
  if(w<=0)schedule();else deferred=root.setTimeout(()=>{deferred=null;render();},w);
 }
 function stop(){
  session++;okret=false;layDirty=true;mapRect=null;frameStop();document.body.classList.remove('explorer-lite');if(timer)root.clearInterval(timer);timer=null;if(pending!=null)root.cancelAnimationFrame(pending);pending=null;if(deferred!=null)root.clearTimeout(deferred);deferred=null;
  view.stop();brda?.dispose();lastCamera=null;yaw=0;baseAngle=0;baseInit=false;if(goal){map.removeLayer(goal);goal=null;}target=null;course=null;hoda=false;previous=null;
  document.body.classList.remove('explorer-follow','explorer-chrome','explorer-nav','explorer-crowded','explorer-free');chrome=null;
  if(g('explorer-top'))g('explorer-top').hidden=true;
  skrij('explorer-you',true);skrij('ex-cilj',true);
  try{options.onStop?.();}catch(e){}
 }
 function inspect(){if(!target)return;follow=false;view.stop();paint();render();}
 const api={
  get enabledPreference(){return preference();},
  setPreference(on){try{root.localStorage.setItem(preferenceKey,String(!!on));}catch(e){}if(target)api.setExplorerEnabled(on);},
  get active(){return !!target;},get following(){return !!target&&follow&&visible&&!blocked;},get angle(){return view.angle;},get destination(){return target;},get free(){return !!target?.free;},get session(){return session;},screenPoint:ll=>view.screenPoint(ll),
  start(t){
   if(!t||!finite(t.la)||!finite(t.lo)||Math.abs(t.la)>90||Math.abs(t.lo)>180)return false;
   stop();view.setPitch(savedTilt());document.body.classList.toggle('explorer-free',!!t.free);if(g('tnp-elev')){g('tnp-elev').style.display='none';g('tnp-elev').textContent='';}map.invalidateSize({animate:false,pan:false});target={...t};follow=preference();visible=true;lastView=0;session++;
   if(!t.free)goal=root.L.circleMarker([t.la,t.lo],{radius:9,color:'#fff',weight:3,fillColor:'#16a34a',fillOpacity:1,interactive:false}).addTo(map);
   document.body.classList.add('explorer-nav');syncOverlays();
   if(map.getZoom()<16||map.getZoom()>19)map.setZoom(17,{animate:false});
   document.body.classList.toggle('explorer-lite',isLite());frameStart();
   render();timer=root.setInterval(render,1000);return true;
  },
  stop,inspect,
  rename(name){if(target){target.name=String(name||'Odabrana lokacija');schedule();}},
  setExplorerEnabled(on){
   if(!target)return false;on=!!on;try{root.localStorage.setItem(preferenceKey,String(on));}catch(e){}
   if(!target)return;if(!on){inspect();return;}follow=true;lastCamera=null;lastView=0;paint();render();
  },
  toggleFollow(){api.setExplorerEnabled(!follow);},
  onHeading:naSmjer,
  onFix(p){
   if(!target)return;
   const now=Date.now(),ts=finite(p.ts)?p.ts:now;
   if(finite(p.heading)&&finite(p.speed)&&p.speed>=.6&&finite(p.ac)&&p.ac<=35)course={value:norm(p.heading),ts,speed:p.speed};
   else if(previous&&ts-previous.ts>0&&ts-previous.ts<12000&&finite(p.ac)&&p.ac<=20&&previous.ac<=20&&distance(previous,p)>Math.max(5,p.ac))course={value:bearing(previous,p),ts,speed:distance(previous,p)/((ts-previous.ts)/1000)};
   previous={...p,ts};schedule();
  },
  setVisible(on){visible=!!on;paint();if(target&&visible&&!blocked){lastView=0;render();}},
  requestCompass:async function(){
   const token=session;
   try{if(root.DeviceOrientationEvent?.requestPermission){const result=await root.DeviceOrientationEvent.requestPermission();if(result!=='granted'&&token===session)options.toast?.('Dozvola za kompas nije odobrena; smjer kretanja se koristi kada je dostupan.');}}
   catch(e){if(token===session)options.toast?.('Kompas nije dostupan; kreni da GPS odredi smjer.');}
   schedule();
  },
  compassTap(){if(yaw!==0){yaw=0;lastView=0;schedule();options.toast?.('Smjer karte vraćen na smjer kretanja.');return;}api.requestCompass();},
  tilt(){const T=tilts(),i=T.findIndex(v=>v>=view.pitchDeg-.5),n=T[(i+1)%T.length];view.setPitch(n);try{root.localStorage.setItem(tiltKey,String(n));}catch(e){}lastView=0;lastCamera=null;schedule();},
  get yaw(){return yaw;},get tiltDeg(){return view.pitchDeg;},
  zoom(d){map.setZoom(Math.max(14,Math.min(20,map.getZoom()+d)),{animate:false});lastView=0;render();},
  overview(){if(!target)return;if(target.free){inspect();return;}inspect();const p=options.getPosition();if(p&&finite(p.la)&&finite(p.lo))map.fitBounds(root.L.latLngBounds([[p.la,p.lo],[target.la,target.lo]]),{padding:[40,80],maxZoom:17});else map.setView([target.la,target.lo],17);},
  // Brda uključena/isključena ili drugo uvećanje
  promijeni(){if(!target)return;view.zamijeni();lastCamera=null;lastView=0;schedule();},
  uvecanje(){brda?.refresh();},
  get teren(){return view.brda?brda.stanje:null;},
  refresh:render
 };
 root.addEventListener('resize',()=>{layDirty=true;if(target){view.resize();lastView=0;schedule();}});
 map.on('moveend',()=>{if(target&&follow&&visible&&!blocked&&view.active&&!view.changing){lastCamera=null;schedule();}});
 if(root.ResizeObserver){const observer=new root.ResizeObserver(()=>{layDirty=true;if(target&&visible){view.resize();lastView=0;schedule();}});observer.observe(map.getContainer());}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&target){lastView=0;schedule();}});
 map.on('popupopen popupclose',syncOverlays);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watchChrome,{once:true});else watchChrome();
 return api;
}
root.ExplorerNavigation={create,distance,bearing,rotate,perspective,unperspective};
})(window);
