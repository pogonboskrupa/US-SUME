/* Referentna karta: obavezna oznaka T + broj, pregled prije uvoza, OCR uz internet bez modela u APK-u. */
(function(root){
'use strict';
let generation=0,request=0,pending=null,rows=[],snapshot='',manual=[],marking=null,quickHidden=false,importing=false;
const $=id=>document.getElementById(id),say=s=>showToast(s),pause=()=>new Promise(r=>setTimeout(r,20));
function nameOf(text){const m=String(text||'').trim().match(/^T\s*[-–]?\s*([1-9]\d{0,3})$/i);return m?'T'+Number(m[1]):null;}
// Broj koji upisuje korisnik: i bez slova T, i krak (5.1, 5.1.2). OCR ostaje strog, jer „12.1” sa papira često nije oznaka vlake.
function nazivRuke(text){const s=String(text||'').trim().replace(/^T\s*[-–]?\s*/i,'').replace(/,/g,'.');return /^[1-9]\d{0,3}(\.[1-9]\d{0,2})*$/.test(s)?'T'+s:null;}
function validBox(w){return w&&[w.x0,w.y0,w.x1,w.y1].every(Number.isFinite)&&w.x1>w.x0&&w.y1>w.y0;}
function labelsFromWords(words){
 const all=words.filter(validBox),found=[];
 const add=(w,nm)=>{if(!nm)return;const cx=(w.x0+w.x1)/2,cy=(w.y0+w.y1)/2;if(found.some(f=>f.nm===nm&&Math.hypot((f.x0+f.x1)/2-cx,(f.y0+f.y1)/2-cy)<Math.max(12,w.y1-w.y0)))return;found.push({...w,nm});};
 for(const w of all){add(w,nameOf(w.text));if(!/^T$/i.test(w.text?.trim()))continue;
  const candidates=all.filter(n=>n!==w&&n.line===w.line&&/^\d{1,4}$/.test(n.text?.trim())).map(n=>({n,d:Math.hypot(Math.max(0,w.x0-n.x1,n.x0-w.x1),Math.max(0,w.y0-n.y1,n.y0-w.y1))})).sort((a,b)=>a.d-b.d);
  if(candidates.length){const {n,d}=candidates[0],height=Math.min(Math.max(w.x1-w.x0,w.y1-w.y0),Math.max(n.x1-n.x0,n.y1-n.y0));if(d<=height*.9&&(!candidates[1]||candidates[1].d>d+height*.3))add({x0:Math.min(w.x0,n.x0),x1:Math.max(w.x1,n.x1),y0:Math.min(w.y0,n.y0),y1:Math.max(w.y1,n.y1),line:w.line},nameOf('T'+n.text));}
 }
 return found;
}
function distanceToPath(point,path){let best=Infinity;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy||1)));best=Math.min(best,Math.hypot(point[0]-a[0]-t*dx,point[1]-a[1]-t*dy));}return best;}
function pathLength(p){let len=0;for(let i=1;i<p.length;i++)len+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return len;}
function linkPaths(paths,labels,width,height){
 const choices=[];for(const label of labels){const center=[(label.x0+label.x1)/2,(label.y0+label.y1)/2],h=Math.min(45,Math.max(label.y1-label.y0,label.x1-label.x0)/2),radius=Math.max(20,Math.min(width,height)*.035,h*2.5);
  const near=paths.map((path,index)=>({path,index,d:distanceToPath(center,path)})).filter(p=>p.path.length>=2&&pathLength(p.path)>=Math.max(20,h*2)&&p.d<=radius&&!(Math.hypot(p.path[0][0]-p.path.at(-1)[0],p.path[0][1]-p.path.at(-1)[1])<4)).sort((a,b)=>a.d-b.d);
  if(!near.length)continue;const ambiguous=near.length>1&&near[1].d<near[0].d+Math.max(6,h*.6);
  for(const p of near.slice(0,ambiguous?2:1))choices.push({...p,nm:label.nm,ambiguous,manual:!!label.manual,selected:!ambiguous});
 }
 // Jedna linija sa različitim brojevima je nejasna; nijedan broj se ne bira automatski.
 for(const r of choices)if(choices.some(s=>s.index===r.index&&s.nm!==r.nm)){r.ambiguous=true;r.selected=false;}
 return choices.filter((r,i)=>choices.findIndex(s=>s.nm===r.nm&&s.index===r.index)===i).sort((a,b)=>a.nm.localeCompare(b.nm,'bs',{numeric:true})||a.d-b.d);
}
function unutar(p,t){let u=false;for(let i=0,j=t.length-1;i<t.length;j=i++){const a=t[i],b=t[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])u=!u;}return u;}
// Brisanje crte granice presiječe vlaku koja je prelazi; dijelovi sa obje strane se spoje ako idu u istom smjeru.
function premosti(paths,gr,sir){
 const krug=[...gr,gr[0]],smjer=(p,kraj)=>{const a=kraj?p.at(-1):p[0];let k=0,b=a;while(++k<p.length&&Math.hypot(b[0]-a[0],b[1]-a[1])<sir*1.5)b=kraj?p[p.length-1-k]:p[k];const l=Math.hypot(a[0]-b[0],a[1]-b[1])||1;return[(a[0]-b[0])/l,(a[1]-b[1])/l];};
 let P=paths.map(p=>p.slice());
 for(;;){const E=[];P.forEach((p,i)=>{for(const kraj of[0,1]){const t=kraj?p.at(-1):p[0];if(distanceToPath(t,krug)<=sir*1.6)E.push({i,kraj,t,s:smjer(p,kraj),u:unutar(t,gr)});}});
  let naj=null;for(let a=0;a<E.length;a++)for(let b=a+1;b<E.length;b++){const A=E[a],B=E[b];if(A.i===B.i||A.u===B.u)continue;const dx=B.t[0]-A.t[0],dy=B.t[1]-A.t[1],d=Math.hypot(dx,dy);if(d>sir*3||naj&&d>=naj.d)continue;if(A.s[0]*B.s[0]+A.s[1]*B.s[1]>-.7||(d>2&&(A.s[0]*dx+A.s[1]*dy)/d<.7))continue;naj={A,B,d};}
  if(!naj)return P;const a=P[naj.A.i],b=P[naj.B.i],spoj=(naj.A.kraj?a:a.reverse()).concat(naj.B.kraj?b.reverse():b);P=P.filter((_,i)=>i!==naj.A.i&&i!==naj.B.i);P.push(spoj);}
}
function stampKarte(){return JSON.stringify([typeof sbUser!=='undefined'?sbUser?.id:null,_refImg?.src,_refBounds,_refCPs]);}
function currentStamp(){return _aktivniProjektId+stampKarte();}
/* Precrtane linije pripadaju karti, u pikselima papira: ostaju kad se promijeni projekat ili karta, idu za papirom kad se
   dotjera i prežive gašenje aplikacije. Nestaju tek kad se dodaju u projekat ili uklone. */
const crtano=()=>{const k=RefKarta.aktivna();return k?(k.crtano||=[]):[];};
const zapisi=()=>{const k=RefKarta.aktivna();if(k)RefKarta.zapisi(k);};
function prstRedovi(){return crtano().map(c=>({nm:c.nm,c,latlngs:c.px.map(p=>pixelToLL(p[0],p[1])),prst:true,index:'p'+c.nm,selected:!c.ne,ambiguous:false}));}
const uAlatu=()=>['vlake','prst'].includes(RefKarta.mod());
// Van alata se linije ne crtaju: na karti bi izgledale kao vlake koje u projektu ne postoje.
function sakrij(javi){clearTimeout(dopuna);if(_refImpGroup){map.removeLayer(_refImpGroup);_refImpGroup=null;}
 const n=rows.filter(r=>r.prst||r.selected).map(r=>r.nm);if(javi&&n.length)say((n.length===1?n[0]+' nije dodana':n.length+' vlaka s papira nisu dodane')+' u projekat. '+(rows.some(r=>r.prst)?'Na karti '+(n.length===1?'ostaje kao stara vlaka.':'ostaju kao stare vlake.'):'Čekaju u Referentna karta → Vlake.'));}
function pixelToLL(x,y){return RefKarta.izPiksela(x,y);}
function existingNames(){if(typeof _projektVlakeRows==='function')return new Set(_projektVlakeRows().map(r=>r.nm));return new Set(vlake.filter(v=>v.projektId===_aktivniProjektId).map(v=>v.nm));}
function stopMark(){if(marking){map.off('click',marking);marking=null;map.getContainer().style.cursor='';}map.getContainer().classList.remove('reference-marking');if($('refkarta-label-cancel'))$('refkarta-label-cancel').hidden=true;}
function invalidate(newImage=false){generation++;stopMark();if(pending){clearTimeout(pending.timer);pending.reject(Error('Prepoznavanje je otkazano.'));pending=null;}rows=prstRedovi();snapshot='';_refDetectedLines=[];if(newImage)manual=[];if(_refImpGroup){map.removeLayer(_refImpGroup);_refImpGroup=null;}if($('refkarta-results'))$('refkarta-results').replaceChildren();if($('rk-n'))$('rk-n').textContent='';if($('refkarta-import-btn'))$('refkarta-import-btn').disabled=true;if(rows.length&&uAlatu())render();}
let quickScope=null;
function quickLoad(){const uid=typeof sbUser!=='undefined'?sbUser?.id||'guest':'guest';if(quickScope===uid)return;quickScope=uid;try{quickHidden=localStorage.getItem('tvlake_reference_hidden_'+uid)==='1';}catch(e){quickHidden=false;}}
function quickSave(){try{localStorage.setItem('tvlake_reference_hidden_'+quickScope,quickHidden?'1':'0');}catch(e){say('Prikaz je promijenjen; izbor nije sačuvan.');}}
function refreshQuick(){
 quickLoad();
 const button=$('refkarta-quick');if(!button)return;const all=[_refOverlay,...Object.values(_refRepoOverlays)].filter(Boolean),naKarti=all.some(l=>map.hasLayer(l)),visible=naKarti&&!quickHidden,ima=naKarti||!!globalThis.RefKarta?.ima?.();button.hidden=!ima;
 $('rq').hidden=!ima;$('rq-x').hidden=!naKarti;$('rq-tx').textContent=visible?'Ref. · Sakrij':'Ref. · Prikaži';button.setAttribute('aria-label',visible?'Sakrij referentnu kartu':'Prikaži referentnu kartu');button.setAttribute('aria-pressed',String(visible));button.title=visible?'Sakrij referentne slike':'Prikaži referentne slike';
 if(map.getPane('refKarte'))map.getPane('refKarte').style.visibility=quickHidden?'hidden':'';
 quickPokreni();quickMjesto();
}
// Dugme se vuče, smanjuje i zatvara. Bez izabranog mjesta stoji ispod desne kolone dugmadi (ispod Oznaka).
const QP='tvlake_refbtn_v1';let qs=null;
function quickStanje(){if(!qs){try{qs=JSON.parse(localStorage.getItem(QP)||'{}')||{};}catch(e){qs={};}}return qs;}
function quickStanjeSpremi(){try{localStorage.setItem(QP,JSON.stringify(qs));}catch(e){}}
function quickZadano(){const c=$('map-layer-btns'),m=map.getContainer().getBoundingClientRect(),r=c?.getBoundingClientRect();return r&&r.height?{d:m.right-r.right,y:r.bottom-m.top+8}:{d:10,y:116};}
function quickMjesto(){const e=$('reference-quick-controls');if(!e)return;const s=quickStanje(),m=map.getContainer().getBoundingClientRect(),w=e.offsetWidth,h=e.offsetHeight;$('rq').classList.toggle('mala',!!s.mala);const z=quickZadano();if(!m.width)return;
 const wd=e.offsetWidth||w,x=Number.isFinite(s.x)?s.x:m.width-z.d-wd,y=Number.isFinite(s.y)?s.y:z.y;e.style.left=Math.max(4,Math.min(x,m.width-wd-4))+'px';e.style.top=Math.max(4,Math.min(y,m.height-h-4))+'px';e.style.right='auto';}
function quickMala(){const s=quickStanje(),e=$('reference-quick-controls'),w=e.offsetWidth;s.mala=!s.mala;$('rq').classList.toggle('mala',s.mala);if(Number.isFinite(s.x))s.x=Math.max(4,s.x+w-e.offsetWidth);quickStanjeSpremi();const b=$('rq-mala');b.setAttribute('aria-label',s.mala?'Raširi dugme':'Smanji dugme');b.setAttribute('aria-expanded',String(!s.mala));quickMjesto();}
function quickPokreni(){const e=$('reference-quick-controls');if(!e||typeof map==='undefined'||e._v)return;e._v=1;L.DomEvent.disableClickPropagation(e);let d=null,vukao=0;
 e.addEventListener('pointerdown',x=>{if(x.button>0)return;vukao=0;const r=e.getBoundingClientRect();d={id:x.pointerId,x:x.clientX,y:x.clientY,dx:x.clientX-r.left,dy:x.clientY-r.top};});
 addEventListener('pointermove',x=>{if(!d||x.pointerId!==d.id||!d.on&&Math.hypot(x.clientX-d.x,x.clientY-d.y)<7)return;d.on=true;x.preventDefault();e.classList.add('vuce');const m=map.getContainer().getBoundingClientRect(),s=quickStanje();s.x=Math.max(4,Math.min(x.clientX-d.dx-m.left,m.width-e.offsetWidth-4));s.y=Math.max(4,Math.min(x.clientY-d.dy-m.top,m.height-e.offsetHeight-4));quickMjesto();},{passive:false});
 const kraj=x=>{if(!d||x.pointerId!==d.id)return;if(d.on){vukao=Date.now();const s=quickStanje(),z=quickZadano(),m=map.getContainer().getBoundingClientRect();if(Math.hypot(s.x-(m.width-z.d-e.offsetWidth),s.y-z.y)<22){delete s.x;delete s.y;quickMjesto();}quickStanjeSpremi();}d=null;e.classList.remove('vuce');};
 addEventListener('pointerup',kraj);addEventListener('pointercancel',kraj);e.addEventListener('click',x=>{if(Date.now()-vukao<350){x.stopImmediatePropagation();x.preventDefault();}},true);
 addEventListener('resize',quickMjesto);if(typeof ResizeObserver==='function'){const o=new ResizeObserver(quickMjesto),c=$('map-layer-btns');o.observe(map.getContainer());if(c)o.observe(c);}
 const b=$('rq-mala'),mala=!!quickStanje().mala;b.setAttribute('aria-label',mala?'Raširi dugme':'Smanji dugme');b.setAttribute('aria-expanded',String(!mala));quickMjesto();}
async function closeQuick(){stopMark();await RefKarta.skloni();refreshQuick();say('Referentna karta je sklonjena. Vraćaš je dugmetom „Ref. · Prikaži“.');}
function toggleQuick(){quickLoad();const naKarti=[_refOverlay,...Object.values(_refRepoOverlays)].filter(Boolean).some(l=>map.hasLayer(l));if(!naKarti)return RefKarta.prikazi();const visible=!quickHidden;quickHidden=visible;quickSave();if(quickHidden)stopMark();refreshQuick();}
function showQuick(){quickLoad();quickHidden=false;quickSave();refreshQuick();}
function selectRow(id,on){const row=rows[Number(id)];if(!row||row.conflict)return;if(on){for(const r of rows)if(r!==row&&(r.nm===row.nm||r.index===row.index))r.selected=false;}row.selected=!!on;for(const r of rows)if(r.c)r.c.ne=!r.selected;if(row.c)zapisi();render();}
// Dužina i nagib iz istog računa kao tab Vlake; visine stižu naknadno, pa se prikaz dopuni.
function mjere(r){const pts=r.pts||=r.latlngs.map(([la,lo])=>({la,lo,al:0}));let t='',n=null;if(typeof calcL==='function')t=Math.round(calcL(pts))+' m';try{n=typeof _vlNagibStat==='function'?_vlNagibStat(pts):null;}catch(e){}return {t,n};}
let dopuna=0;
function render(){
 const box=$('refkarta-results');if(!box)return;const names=existingNames();for(const r of rows){r.conflict=names.has(r.nm);if(r.conflict)r.selected=false;}
 let ceka=false;
 box.innerHTML=rows.map((r,i)=>{const m=mjere(r);if(!m.n)ceka=true;
  const opis=r.conflict?(r.prst?'Taj broj je već u projektu. Ostaje kao stara vlaka.':'Već postoji u projektu, neće biti prepisana'):r.ambiguous?'nejasno: broj je uz više linija ili je linija uz više brojeva':m.n?'nagib '+Math.round(m.n.avg)+' %, najveći '+m.n.max+' %':r.prst?'precrtana prstom':r.manual?'ručno označen broj':'';
  return '<div class="ref-result'+(r.selected?' on':'')+'"><label><input type="checkbox" data-ref-row="'+i+'" '+(r.selected?'checked ':'')+(r.conflict?'disabled':'')+'><span><b>'+r.nm+(m.t?' · '+m.t:'')+'</b><small'+(r.ambiguous&&!r.conflict?' class="z"':'')+'>'+opis+'</small></span></label>'+(r.conflict&&r.prst?'<button type="button" data-ref-broj="'+i+'">Drugi broj</button>':'<button type="button" data-ref-view="'+i+'">Na karti</button>')+'</div>';}).join('');
 _refDetectedLines=rows.filter(r=>r.selected&&!r.conflict);if($('rk-n'))$('rk-n').textContent=rows.length?rows.length+(rows.length===1?' nađena':rows.length%10>1&&rows.length%10<5&&(rows.length%100<11||rows.length%100>19)?' nađene':' nađenih'):'';
 const b=$('refkarta-import-btn');b.disabled=!_refDetectedLines.length||importing;b.textContent=_refDetectedLines.length===1?'Dodaj '+_refDetectedLines[0].nm+' u projekat':_refDetectedLines.length?'Dodaj '+_refDetectedLines.length+' u projekat':'Dodaj u projekat';
 if(_refImpGroup)map.removeLayer(_refImpGroup);_refImpGroup=null;if(!uAlatu())return;_refImpGroup=L.layerGroup();detPane();
 for(const r of rows){L.polyline(r.latlngs,{pane:'refDetected',color:'#fff',weight:7,opacity:.9,interactive:false}).addTo(_refImpGroup);L.polyline(r.latlngs,{pane:'refDetected',color:r.selected?'#b3006b':'#ea580c',weight:4,dashArray:r.selected?null:'9 6',interactive:false}).bindTooltip(r.nm,{permanent:true,direction:'center',className:'ref-name-label'}).addTo(_refImpGroup);}
 _refImpGroup.addTo(map);clearTimeout(dopuna);if(ceka&&(render.p=(render.p||0)+1)<6)dopuna=setTimeout(()=>{if(rows.length)render();},900);else if(!ceka)render.p=0;
}
function detPane(){if(!map.getPane('refDetected'))map.createPane('refDetected');Object.assign(map.getPane('refDetected').style,{zIndex:'625',pointerEvents:'none'});}
function slobodanBroj(){const n=new Set([...existingNames(),...rows.map(r=>r.nm)]);let i=1;while([...n].some(x=>x==='T'+i||String(x).startsWith('T'+i+'.')))i++;return i;}
// Broj sa papira smije biti isti kao kod nove vlake u projektu: stara je podloga, a u projekat ide pod drugim brojem.
function dodajLiniju(nm,latlngs){if(rows.some(r=>r.nm===nm))return false;const px=latlngs.map(p=>{const q=_refLatLngToImgPx(L.latLng(p));return [Math.round(q.imgX*10)/10,Math.round(q.imgY*10)/10];});crtano().push({nm,px});zapisi();rows.push(prstRedovi().at(-1));render.p=0;render();return true;}
function ukloniZadnju(){const i=rows.findLastIndex?rows.findLastIndex(r=>r.prst):rows.map(r=>!!r.prst).lastIndexOf(true);if(i<0)return;say(rows[i].nm+' uklonjena');const c=crtano(),j=c.indexOf(rows[i].c);if(j>=0){c.splice(j,1);zapisi();}rows.splice(i,1);render();}
// Stara vlaka u projekat pod slobodnim brojem
async function drugiBroj(id){
 const r=rows[Number(id)];if(!r?.c)return;const nm=await _dlgPrompt('Pod kojim brojem ide '+r.nm+' u projekat?','T'+slobodanBroj(),{title:'Drugi broj',vlakaKeyboard:true});if(nm===null)return;
 const n=nazivRuke(nm);if(!n){say('Upiši broj, npr. 5 ili 5.1 za krak');return;}if(existingNames().has(n)||rows.some(x=>x!==r&&x.nm===n)){say(n+' već postoji');return;}
 r.c.nm=n;delete r.c.ne;zapisi();invalidate();osvjezi();
}
function osvjezi(){if(!rows.length)invalidate();if(rows.length){render.p=0;render();}}
async function addLabel(){
 if(!_refImg||!_refBounds){say('Prvo učitaj i poravnaj referentnu kartu.');return;}
 const text=await _dlgPrompt('Upiši oznaku koju vidiš na papiru, npr. T12 ili T12.1:', '',{title:'Oznaka vlake na papiru'});if(text===null)return;const nm=nazivRuke(text);if(!nm){say('Upiši broj vlake, npr. T12 ili T12.1.');return;}
 const stamp=currentStamp();stopMark();showQuick();if(typeof switchTab==='function')switchTab('karta');say('Dodirni sredinu cijelog natpisa '+nm+' na referentnoj karti.');map.getContainer().style.cursor='crosshair';map.getContainer().classList.add('reference-marking');$('refkarta-label-cancel').hidden=false;
 marking=e=>{if(currentStamp()!==stamp){stopMark();return;}const p=_refLatLngToImgPx(e.latlng);if(!p||!Number.isFinite(p.imgX)||!Number.isFinite(p.imgY)||p.imgX<0||p.imgY<0||p.imgX>_refImg.width||p.imgY>_refImg.height){say('Dodirni oznaku unutar slike.');return;}
  const h=Math.max(8,Math.min(30,_refImg.height*.025)),w=Math.max(10,nm.length*h*.65);manual.push({text:nm,nm,x0:p.imgX-w,y0:p.imgY-h,x1:p.imgX+w,y1:p.imgY+h,manual:true});stopMark();say(nm+' označena. Pokreni detekciju linija.');$('refkarta-detect-status').textContent=manual.length+' ručno označenih natpisa T + broj.';};map.on('click',marking);
}
function ocr(canvas){if(!root.AndroidReferenceOcr?.recognize)return Promise.resolve([]);const id='ref_'+(++request);return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{if(pending?.id===id)pending=null;reject(Error('Prepoznavanje nije završeno. Pokušaj manji izrez slike ili označi natpise ručno.'));},90000);pending={id,resolve,reject,timer};try{AndroidReferenceOcr.recognize(id,canvas.toDataURL('image/png'));}catch(e){clearTimeout(timer);pending=null;reject(e);}});}
async function readWords(canvas){if((typeof navigator!=='undefined'&&navigator.onLine===false)||(root.AndroidReferenceOcr?.isOnline&&!root.AndroidReferenceOcr.isOnline()))throw Error('Prepoznavanje traži internet.');if(pending)throw Error('Drugo prepoznavanje još traje. Sačekaj završetak.');return ocr(canvas);}
function ocrReply(result){if(!pending||pending.id!==result?.id)return;const p=pending;pending=null;clearTimeout(p.timer);result.error?p.reject(Error(result.error)):p.resolve(Array.isArray(result.words)?result.words:[]);}
async function detect(options){
 if((typeof navigator!=='undefined'&&navigator.onLine===false)||(root.AndroidReferenceOcr?.isOnline&&!root.AndroidReferenceOcr.isOnline())){const message='Prepoznavanje traži internet. Poveži se i pokušaj ponovo.';if($('refkarta-detect-status'))$('refkarta-detect-status').textContent=message;say(message);return;}
 invalidate();const ticket=generation,stamp=currentStamp(),source=_refImg,status=$('refkarta-detect-status'),alive=()=>ticket===generation&&stamp===currentStamp()&&source===_refImg;
 const scale=Math.min(1,2400/Math.max(source.width,source.height),Math.sqrt(3600000/(source.width*source.height))),W=Math.round(source.width*scale),H=Math.round(source.height*scale),canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;canvas.getContext('2d').drawImage(source,0,0,W,H);
 status.textContent='Čitam oznake T + broj · potreban internet…';const words=await ocr(canvas);if(!alive())return;
 const labels=labelsFromWords(words).concat(manual.map(w=>({...w,x0:w.x0*scale,x1:w.x1*scale,y0:w.y0*scale,y1:w.y1*scale})));if(!labels.length){status.textContent='Nijedna čitljiva oznaka T + broj. Dodaj oznake ručno; granice i ostale linije neće biti uvezene.';say(root.AndroidReferenceOcr?'Oznake nisu pročitane. Ručno označi T + broj.':'Automatsko čitanje oznaka dostupno je u novom APK-u. Ovdje označi T + broj ručno.');return;}
 status.textContent='Pronađeno '+labels.length+' oznaka. Povezujem ih s linijama…';await pause();if(!alive())return;
 const small=Math.min(1,1400/Math.max(W,H)),w=Math.round(W*small),h=Math.round(H*small),lineCanvas=document.createElement('canvas');lineCanvas.width=w;lineCanvas.height=h;const ctx=lineCanvas.getContext('2d');ctx.drawImage(canvas,0,0,w,h);const data=ctx.getImageData(0,0,w,h).data,bin=new Uint8Array(w*h);
 for(let i=0;i<bin.length;i++){const r=data[i*4],g=data[i*4+1],b=data[i*4+2];bin[i]=data[i*4+3]>100&&(options.mode==='color'?Math.hypot(r-options.color[0],g-options.color[1],b-options.color[2])<options.tolerance:.299*r+.587*g+.114*b<options.threshold)?1:0;}
 // Tekst prvo čitamo, zatim uklanjamo iz maske linija. Ručna oznaka je samo tačka.
 for(const word of words.filter(validBox).concat(labels.filter(l=>l.manual))){const x0=Math.max(0,Math.floor(word.x0*small)-2),x1=Math.max(0,Math.min(w,Math.ceil(word.x1*small)+2)),y0=Math.max(0,Math.floor(word.y0*small)-2),y1=Math.max(0,Math.min(h,Math.ceil(word.y1*small)+2));for(let y=y0;y<y1;y++)bin.fill(0,y*w+x0,y*w+x1);}
 const boundary=RefKarta.granica();
 const gr=[];
 if(boundary){const mask=document.createElement('canvas');mask.width=w;mask.height=h;const mx=mask.getContext('2d');
  // Briše se samo crta granice, ne i ono izvan nje: vlaka izlazi iz odjela do kamionskog puta (v7.2.9)
  RefKarta.maska(mx,scale*small);mx.beginPath();boundary.forEach((p,i)=>{const q=_refLatLngToImgPx(L.latLng(p)),x=q.imgX*scale*small,y=q.imgY*scale*small;gr.push([x,y]);i?mx.lineTo(x,y):mx.moveTo(x,y);});mx.closePath();mx.globalCompositeOperation='destination-out';mx.lineWidth=Math.max(5,w*.009);mx.stroke();const md=mx.getImageData(0,0,w,h).data;for(let i=0;i<bin.length;i++)if(!md[i*4+3])bin[i]=0;}
 _refRemoveSmallComponents(bin,w,h,Math.max(12,w*.012));if(options.bold)_refBoldFilter(bin,w,h,options.bold);await pause();if(!alive())return;
 _zhangSuenThin(bin,w,h);let paths=_traceSkeleton(bin,w,h,Math.max(8,Math.round(options.minLength*scale*small)));if(options.join)paths=_refJoinPaths(paths,Math.max(2,options.join*scale*small));if(gr.length)paths=premosti(paths,gr,Math.max(5,w*.009));
 const scaledLabels=labels.map(l=>({...l,x0:l.x0*small,x1:l.x1*small,y0:l.y0*small,y1:l.y1*small}));const linked=linkPaths(paths,scaledLabels,w,h).filter(r=>r.manual||!gr.length||r.path.some(p=>unutar(p,gr)));   // vlaka cijela izvan odjela je tuđaif(!alive())return;
 rows=linked.map(r=>({...r,latlngs:r.path.map(p=>pixelToLL(p[0]/(scale*small),p[1]/(scale*small)))}));snapshot=stampKarte();
 const prst=prstRedovi();rows=rows.filter(r=>!prst.some(p=>p.nm===r.nm)).concat(prst);render();status.textContent=labels.length+' oznaka · '+rows.length+' prijedloga uz oznake · ostale linije odbačene. Provjeri izbor na karti.';if(!rows.length)say('Oznake su pročitane, ali linije nisu povezane. Probaj crne/plave linije, manju debljinu ili jasniju sliku.');
}
// Krak počinje na svojoj vlaci: linija povučena od kraja se okrene, a početak do 30 m dalje legne na vlaku.
function naSpoj(nm,pts){
 if(!nm.includes('.')||pts.length<2)return pts;const rod=nm.slice(0,nm.lastIndexOf('.')),m=(vlake.find(v=>v.nm===rod&&v.projektId===_aktivniProjektId)||Object.values(typeof kolegeVlakeMap!=='undefined'&&kolegeVlakeMap||{}).find(v=>v?.nm===rod&&v.projektId===_aktivniProjektId))?.pts;if(!(m?.length>1))return pts;
 const na=p=>{const kx=Math.cos(p.la*Math.PI/180);let b=null;for(let i=1;i<m.length;i++){const a=m[i-1],c=m[i],dx=(c.lo-a.lo)*kx,dy=c.la-a.la,t=Math.max(0,Math.min(1,((p.lo-a.lo)*kx*dx+(p.la-a.la)*dy)/(dx*dx+dy*dy||1))),q={la:a.la+t*dy,lo:a.lo+t*(c.lo-a.lo),al:0},d=dst(p.la,p.lo,q.la,q.lo);if(!b||d<b.d)b={q,d};}return b;};
 let a=na(pts[0]);const z=na(pts.at(-1));if(z.d<a.d){pts=pts.slice().reverse();a=z;}
 return a.d<=30?[a.q,...pts.slice(1)]:pts;
}
async function importSelected(){
 if(importing)return;
 if(typeof isReadOnly==='function'&&isReadOnly()){say('Pregledni nalog — samo čitanje');return;}
 if(typeof _serverSaljem!=='undefined'&&_serverSaljem){say('Sačekaj da se završi slanje na server.');return;}
 if(rows.some(r=>!r.prst)&&stampKarte()!==snapshot){invalidate();if(rows.length)render();say('Papir je u međuvremenu pomjeren. Ponovi traženje vlaka.');return;}
 render();const v=RefKarta.projekti(),odjel=RefKarta.aktivna()?.odjel;let cilj=v.akt;
 if(!v.akt&&!v.drugi){say('Prvo aktiviraj projekat'+(odjel?' odjela '+odjel:'')+'. Precrtane vlake ostaju sačuvane uz kartu.');return;}
 let chosen=rows.filter(r=>r.selected&&!r.conflict&&nazivRuke(r.nm));if(!chosen.length)return;
 const imena=()=>chosen.map(r=>r.nm).join(', ');importing=true;
 try{
 const stamp=currentStamp();
 if(v.drugi){const i=await _dlgActions('Papir je za odjel '+odjel+(v.akt?', a aktivan je '+RefKarta.nazivProj(v.akt):'')+'. Gdje dodati '+imena()+'?',[{label:'Aktiviraj '+RefKarta.nazivProj(v.drugi)+' i dodaj',glavno:true},...(v.akt?[{label:'Dodaj u '+RefKarta.nazivProj(v.akt)}]:[])]);if(i!==0&&i!==1)return;if(i===0)cilj=v.drugi;}
 else if(!await _dlgConfirm((v.dobar?'':'Papir je za odjel '+odjel+', a aktivan je drugi projekat. ')+'Dodati '+imena()+' u projekat '+RefKarta.nazivProj(cilj)+'?',{title:v.dobar?'Vlake s papira':'Drugi odjel',okLabel:'Dodaj'}))return;
 if(currentStamp()!==stamp){say('Projekat ili papir se promijenio. Pregledaj izbor ponovo.');render();return;}
 // Vlake kolega se učitaju prije provjere brojeva, da se ne doda broj koji već postoji.
 if(cilj.id!==_aktivniProjektId){await aktivirajProjekt(cilj.id);if(_aktivniProjektId!==cilj.id)return;}
 const existing=existingNames(),zauzete=chosen.filter(r=>existing.has(r.nm));if(zauzete.length){render();say(zauzete.map(r=>r.nm).join(', ')+' već postoji u projektu. Pregledaj izbor ponovo.');return;}
 chosen.sort((a,b)=>a.nm.split('.').length-b.nm.split('.').length);   // prvo vlaka, pa njen krak
 if(typeof _vlFilter!=='undefined')_vlFilter='sve';
 const created=[];try{for(const r of chosen){const krak=r.nm.includes('.'),pts=naSpoj(r.nm,r.latlngs.map(([la,lo])=>({la,lo,al:0}))),broj=Number(r.nm.split('.').at(-1)),color=krak?getBojaKraka():getBojaVlake(),poly=L.polyline(pts.map(p=>[p.la,p.lo]),{color,weight:getVlakaWeight(),dashArray:getVlakaDashArray(),lineCap:getVlakaLineCap(),vlakaOutline:typeof getVlakaOutline==='function'?getVlakaOutline():false,opacity:.9,pane:'vlakeLines',renderer:_vlakeRenderer}).addTo(map);poly.bindTooltip(r.nm,{sticky:true});attachPolyClick(poly);const v={nm:r.nm,br:parseInt(r.nm.slice(1),10),kr:krak?broj:0,strana:krak?(broj%2?'L':'D'):null,color,lager:'',pts,poly,wpts:[],sbId:null,projektId:_aktivniProjektId,projektantIme:getIme(),labelMk:null,lagerMk:null,extraLabels:[],updatedAt:new Date().toISOString()};vlake.push(v);created.push(v);if(krak){const m=_parentOf(v);if(m>=0)v.junctionOnParent=_findJunctionIdx(vlake[m].pts,pts[0]);}}
 if(!_saveLocalVlake())throw Error('Lokalni upis nije uspio. Rezultati ostaju za ponovni pokušaj.');
 }catch(e){for(const v of created){map.removeLayer(v.poly);const i=vlake.indexOf(v);if(i>=0)vlake.splice(i,1);}say(e.message);return;}
 for(const v of created)updateVlakaLabel(vlake.indexOf(v));_flushVise(created.map(v=>vlake.indexOf(v)));const k=RefKarta.aktivna();if(k?.crtano){k.crtano=k.crtano.filter(c=>!chosen.some(r=>r.c===c));RefKarta.zapisi(k);}
 const ostalo=rows.filter(r=>!r.prst&&!chosen.includes(r)&&!chosen.some(c=>c.nm===r.nm||c.index===r.index)),snap=snapshot;invalidate();rows=ostalo.concat(rows);snapshot=snap;if(rows.length)render();rndList();updBan();updProjStats();_updVlakeMapVisibility();say('✓ '+created.map(v=>v.nm).join(', ')+' u projektu '+RefKarta.nazivProj(cilj)+(created.length===1?'. Vidi se':'. Vide se')+' u tabu Vlake.');
 }finally{importing=false;if(rows.length)render();}
}
function view(id){const r=rows[Number(id)];if(!r)return;if(typeof switchTab==='function')switchTab('karta');map.fitBounds(L.latLngBounds(r.latlngs),{padding:[30,40],maxZoom:19});}
root.ReferenceVlake={nameOf,nazivRuke,sakrij,premosti,labelsFromWords,distanceToPath,linkPaths,pixelToLL,detect,readWords,ocrReply,addLabel,stopMark,isMarking:()=>!!marking,invalidate,refreshQuick,toggleQuick,showQuick,quickMala,closeQuick,importSelected,selectRow,view,osvjezi,slobodanBroj,dodajLiniju,ukloniZadnju};
if(typeof module!=='undefined'&&module.exports)module.exports=root.ReferenceVlake;
if(typeof document!=='undefined'){document.addEventListener('change',e=>{if(e.target.dataset?.refRow!==undefined)selectRow(e.target.dataset.refRow,e.target.checked);});document.addEventListener('click',e=>{const b=e.target.closest('[data-ref-view]');if(b)view(b.dataset.refView);const d=e.target.closest('[data-ref-broj]');if(d)drugiBroj(d.dataset.refBroj);});document.addEventListener('keydown',e=>{if(e.key==='Escape')stopMark();});}
})(typeof window!=='undefined'?window:globalThis);
