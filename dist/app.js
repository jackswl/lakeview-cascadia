'use strict';
const $ = id => document.getElementById(id);
const symbols = {
  door:'<path d="M3 21h18M5 21V4h13v17M8 20V6l7 2v13m-3-7h.4"/>',bookmark:'<path d="M6 20V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v15l-6-4z"/>',external:'<path d="M13 4h7v7m0-7-10 10m-1-9H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4"/>',pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',cube:'<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 10 9-5m-9 5L3 7m9 5v10"/>',plus:'<path d="M5 12h14m-7-7v14"/>',minus:'<path d="M5 12h14"/>',fit:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/><circle cx="12" cy="12" r="2.7"/>',expand:'<path d="M9 3H3v6m0-6 6 6m6-6h6v6m0-6-6 6M3 15v6h6m-6 0 6-6m6 6h6v-6m0 6-6-6"/>',orbit:'<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-30 12 12)"/><circle cx="12" cy="12" r="2"/>',sliders:'<path d="M3 6h8m5 0h5M3 12h2m5 0h11M3 18h10m5 0h3"/><circle cx="13.5" cy="6" r="2.5"/><circle cx="7.5" cy="12" r="2.5"/><circle cx="15.5" cy="18" r="2.5"/>',tower:'<path d="M3 21h18M5 21V7l8-4v18m0-13 6 3v10M8 10v1m0 3v1m8-2v1m0 3v1"/>',direction:'<path d="m20 4-5.5 16-3.2-7.3L4 9.5Z"/>',layout:'<path d="M3 3h18v18H3zm0 9h10m-2-9v5m0 8v5m5-12h5m-4 0v5"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.4"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',check:'<path d="m4 12 5 5L20 6"/>',trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8-9v6m4-6v6"/>',hand:'<path d="M7 13V7a2 2 0 0 1 4 0v4-7a2 2 0 0 1 4 0v7-5a2 2 0 0 1 4 0v7l2-2v4c0 4-3 7-7 7h-2c-3 0-5-2-7-5l-2-4c-1-2 2-4 4 0Z"/>'
};
function icon(key){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[key]}</svg>`;}
for(const node of document.querySelectorAll('[data-icon]'))node.innerHTML=icon(node.dataset.icon);
const types={'4-room':'4-room','flexi-1':'2-room Flexi · Type 1','flexi-2':'2-room Flexi · Type 2','rental':'2-room rental'};
const pad=n=>String(n).padStart(2,'0');
const compassNames=['North','North-east','East','South-east','South','South-west','West','North-west'];
const direction=deg=>compassNames[Math.round(deg/45)%8];
const keyOf=s=>`${s.block}/${s.stack}/${s.floor}`;
const unitNumber=s=>`#${pad(s.floor)}-${s.stack}`;
const money=n=>'S$'+n.toLocaleString('en-SG');
const fourRoomStacks=block=>Object.keys(ESTATE_UNITS[block].stacks).filter(id=>ESTATE_UNITS[block].stacks[id].some(band=>band.type==='4-room'));
const currentBand=s=>ESTATE_UNITS[s.block].stacks[s.stack].find(r=>s.floor>=r.from&&s.floor<=r.to);
function validSelection(s){return s&&Object.hasOwn(ESTATE_UNITS,s.block)&&Object.hasOwn(ESTATE_UNITS[s.block].stacks,s.stack)&&Number.isInteger(s.floor)&&currentBand(s)?.type==='4-room';}
function readData(key,otherwise){try{return JSON.parse(localStorage.getItem('lakeview.'+key))??otherwise;}catch{return otherwise;}}
function writeData(key,value){try{localStorage.setItem('lakeview.'+key,JSON.stringify(value));return true;}catch{return false;}}
const previous=readData('selection',null);
let state=validSelection(previous)?previous:{block:'325A',stack:'301',floor:12};
let saved=readData('saved',[]);saved=Array.isArray(saved)?saved.filter(validSelection):[];
let mode='estate', model=null, planPage=null, noticeTimer;
const flatView={site:{zoom:1,x:0,y:0},plan:{zoom:1,x:0,y:0}};
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('toast').classList.remove('show'),1800);}
function option(value,text){const el=document.createElement('option');el.value=value;el.textContent=text;return el;}
Object.keys(ESTATE_UNITS).forEach(b=>$('block').append(option(b,`Block ${b}`)));
const labelElements={};Object.keys(ESTATE_UNITS).forEach(b=>{const el=document.createElement('button');el.className='block-label';el.textContent=b;el.setAttribute('aria-label',`Select block ${b}`);el.title=`Select block ${b}`;el.addEventListener('click',()=>pickBlock(b));$('labels').append(el);labelElements[b]=el;});
function locateLabels(points,angle){if(mode!=='estate')return;const w=$('stage').clientWidth,h=$('stage').clientHeight;points.forEach(p=>{const el=labelElements[p.id];el.hidden=p.x<12||p.x>w-12||p.y<1||p.y>h-32;el.style.left=p.x+'px';el.style.top=Math.max(24,p.y)+'px';});$('compass').querySelector('svg').style.transform=`rotate(${angle}deg)`;}
function pickBlock(block){if(block===state.block)return;pickStack(fourRoomStacks(block)[0],state.floor);}
function pickStack(stack,requestedFloor=null){stack=String(stack);const block=ESTATE_GEOMETRY.stacks[stack].block,bands=ESTATE_UNITS[block].stacks[stack].filter(r=>r.type==='4-room');if(!bands.length)return;const levels=bands.flatMap(r=>Array.from({length:r.to-r.from+1},(_,i)=>r.from+i));const target=requestedFloor??state.floor;const floor=levels.reduce((v,n)=>Math.abs(n-target)<Math.abs(v-target)?n:v,levels[0]);setSelection({block,stack,floor});}
function setSelection(s){if(!validSelection(s))return;const changedPlan=s.block!==state.block;state={...s,stack:String(s.stack)};if(changedPlan)resetFlat('plan');writeData('selection',state);updateSelection();}
function updateSelection(){const {block,stack,floor}=state,b=ESTATE_UNITS[block],bands=b.stacks[stack];$('block').value=block;
  const stackBox=$('stacks');if(stackBox.dataset.block!==block){stackBox.replaceChildren();for(const n of fourRoomStacks(block)){const el=document.createElement('button');el.textContent=n;el.dataset.stack=n;el.setAttribute('aria-label',`Select stack ${n}`);el.addEventListener('click',()=>pickStack(n));stackBox.append(el);}stackBox.dataset.block=block;}
  for(const el of stackBox.children)el.setAttribute('aria-pressed',el.dataset.stack===stack);
  $('floor').replaceChildren();for(const band of bands)for(let f=band.from;f<=band.to;f++)$('floor').append(option(f,`Level ${pad(f)}`));$('floor').value=floor;$('lower').disabled=$('floor').selectedIndex===0;$('higher').disabled=$('floor').selectedIndex===$('floor').length-1;$('floor-range').textContent=`${pad(bands[0].from)} – ${pad(bands.at(-1).to)}`;
  $('unit-name').textContent=unitNumber(state);$('unit-type').textContent=`Block ${block} · ${types[currentBand(state).type]}`;const bearing=ESTATE_GEOMETRY.stacks[stack].bearing;$('facing').textContent=`Facing ${direction(bearing).toLowerCase()} · approx. ${bearing}°`;
  const price=getUnitPrice(block,floor,stack);
  $('unit-price').textContent=price.amount===null?'Unlisted':money(price.amount)+(price.note?'*':'');
  $('unit-price').href=price.cellUrl||UNIT_PRICE_SHEET_URL;$('unit-price').title=`Open source price · ${price.cell}`;
  $('price-note').hidden=!price.note;$('price-note').textContent=price.note||'';
  Object.entries(labelElements).forEach(([id,el])=>el.classList.toggle('chosen',id===block));
  updateSaved();if(model){model.walkthrough?.leave();model.select(stack,floor);}
  if(mode==='site')drawSite();if(mode==='plan')drawPlan();if(mode==='indoor')enterSelected();if(mode==='imagery')imagery.show(state);
}
function persistSaved(){const previous=readData('saved',[]);const others=Array.isArray(previous)?previous.filter(s=>s&&Object.hasOwn(ESTATE_UNITS,s.block)&&Object.hasOwn(ESTATE_UNITS[s.block].stacks,s.stack)&&currentBand(s)?.type!=='4-room'):[];return writeData('saved',[...others,...saved]);}
function updateSaved(){const selected=saved.some(s=>keyOf(s)===keyOf(state));$('save-unit').setAttribute('aria-pressed',String(selected));$('save-unit').setAttribute('aria-label',selected?'Remove selected unit from saved units':'Save selected unit');$('save-unit').title=$('save-unit').getAttribute('aria-label');$('save-unit').innerHTML=icon(selected?'check':'bookmark');$('saved-count').textContent=saved.length;}
function toggleSaved(){const k=keyOf(state),exists=saved.some(s=>keyOf(s)===k);saved=exists?saved.filter(s=>keyOf(s)!==k):[...saved,{...state}];const persisted=persistSaved();updateSaved();toast(exists?'Unit removed':persisted?`${unitNumber(state)} saved`:'Unit saved for this session');}
function openSaved(){const list=$('saved-list');list.replaceChildren();if(!saved.length){const p=document.createElement('p');p.className='saved-empty';p.textContent='Choose a flat and use the bookmark beside “View floor plan” to save it here.';list.append(p);}for(const s of saved){const row=document.createElement('div');row.className='saved-row';const open=document.createElement('button');const name=document.createElement('strong');name.textContent=`${unitNumber(s)} · Block ${s.block}`;const type=document.createElement('small');const price=getUnitPrice(s.block,s.floor,s.stack);type.textContent=`4-room · ${money(price.amount)}${price.note?'*':''}`;open.append(name,type);open.onclick=()=>{$('saved-dialog').close();setSelection(s);};const remove=document.createElement('button');remove.className='icon-btn';remove.innerHTML=icon('trash');remove.setAttribute('aria-label',`Remove ${unitNumber(s)}`);remove.onclick=()=>{saved=saved.filter(v=>keyOf(v)!==keyOf(s));persistSaved();updateSaved();openSaved();};row.append(open,remove);list.append(row);}if(!$('saved-dialog').open)$('saved-dialog').showModal();}
function resetFlat(view){Object.assign(flatView[view],{zoom:1,x:0,y:0});}
function siteTransform(){const box=$('stage'),v=flatView.site;const k=Math.min((box.clientWidth-40)/310,(box.clientHeight-48)/272)*v.zoom;return {k,x:box.clientWidth/2-155*k+v.x,y:box.clientHeight/2-136*k+v.y};}
function drawSite(){if(mode!=='site')return;const c=$('map'),w=c.clientWidth,h=c.clientHeight,d=Math.min(window.devicePixelRatio||1,2);if(!w||!h)return;c.width=Math.round(w*d);c.height=Math.round(h*d);const ctx=c.getContext('2d'),{k,x,y}=siteTransform();ctx.setTransform(d*k,0,0,d*k,x*d,y*d);drawGround(ctx,ESTATE_GEOMETRY);
  function polygon(p,fill,stroke,line=.48){tracePath(ctx,p,true);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
  ESTATE_GEOMETRY.trees.forEach(([x,y],i)=>{ctx.beginPath();ctx.arc(x,y,1.4+(i%3)*.24,0,2*Math.PI);ctx.fillStyle=i%2?'#a7be99':'#93af87';ctx.fill();});ESTATE_GEOMETRY.amenities.forEach(a=>polygon(a.footprint,a.kind==='carpark'?'#b9cba6':'#d7d4c2','#96a388'));
  Object.values(ESTATE_GEOMETRY.blocks).forEach(b=>b.cores.forEach(p=>polygon(p,'#e3e1d2','#a3aa9a')));
  Object.entries(ESTATE_GEOMETRY.stacks).forEach(([id,s])=>{const chosen=id===state.stack;polygon(s.footprint,chosen?'#db8759':fourRoomStacks(s.block).includes(id)?(s.block===state.block?'#c2dabb':'#f4f2e6'):'#d9ded4',chosen?'#9a4c2b':'#81917f',chosen?.8:.5);});
  ctx.fillStyle='#4a624b';ctx.font='3.5px Arial';ctx.textAlign='center';ctx.textBaseline='middle';const garage=ESTATE_GEOMETRY.amenities[0].footprint;const gx=garage.reduce((v,p)=>v+p[0],0)/garage.length,gy=garage.reduce((v,p)=>v+p[1],0)/garage.length;ctx.save();ctx.translate(gx,gy);ctx.rotate(.8);ctx.fillText('Car park · Roof garden',0,0);ctx.restore();
  // Labels use screen-space text to stay readable when zoomed out.
  ctx.setTransform(d,0,0,d,0,0);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`600 ${limit(5.5*k,8,15)}px Arial`;for(const [id,s] of Object.entries(ESTATE_GEOMETRY.stacks)){const px=s.center[0]*k+x,py=s.center[1]*k+y;if(fourRoomStacks(s.block).includes(id)&&(k>1.7||id===state.stack)){ctx.fillStyle=id===state.stack?'#482613':'#3e5244';ctx.fillText(id,px,py);}}
  for(const [id,b] of Object.entries(ESTATE_GEOMETRY.blocks)){const px=b.center[0]*k+x,py=b.center[1]*k+y+16*k;if(k<2.8){ctx.font='600 11px Arial';ctx.fillStyle='#f9fbf5ef';ctx.fillRect(px-18,py-8,36,16);ctx.fillStyle='#36513d';ctx.fillText(id,px,py);}}
}
function pageForSelection(){return ESTATE_UNITS[state.block].plans.find(p=>state.floor>=p.from&&state.floor<=p.to).page;}
function planDimensions(){const p=FLOOR_PLANS[pageForSelection()],v=flatView.plan,sw=$('stage').clientWidth,sh=$('stage').clientHeight;const fit=Math.min((sw-20)/p.width,(sh-48)/p.height);const width=p.width*fit*v.zoom,height=p.height*fit*v.zoom;return {width,height,x:(sw-width)/2+v.x,y:(sh-height)/2+v.y};}
function drawPlan(){if(mode!=='plan')return;const page=pageForSelection(),p=FLOOR_PLANS[page];if(page!==planPage){planPage=page;$('plan-image').src=p.src;$('plan-markers').replaceChildren();for(const [stack,[x,y]] of Object.entries(p.markers)){if(!fourRoomStacks(state.block).includes(stack))continue;const mark=document.createElement('button');mark.className='plan-marker';mark.dataset.stack=stack;mark.textContent=stack;mark.style.left=x*100+'%';mark.style.top=y*100+'%';mark.setAttribute('aria-label',`Select stack ${stack} on floor plan`);mark.onclick=()=>pickStack(stack);$('plan-markers').append(mark);}}
  for(const m of $('plan-markers').children)m.classList.toggle('active',m.dataset.stack===state.stack);$('plan-image').alt=`HDB storey plan for Block ${state.block}, Level ${pad(state.floor)}`;const d=planDimensions();Object.assign($('plan-paper').style,{width:d.width+'px',height:d.height+'px',left:d.x+'px',top:d.y+'px'});$('plan-caption').textContent=`Block ${state.block} · Level ${pad(state.floor)} · HDB PDF p. ${page}`;}
function focusPlan(){setMode('plan');resetFlat('plan');const p=FLOOR_PLANS[pageForSelection()],v=flatView.plan;const [left,top,right,bottom]=p.bounds[state.stack],stage=$('stage'),fit=planDimensions();v.zoom=limit(Math.min(stage.clientWidth*.65/((right-left)*fit.width),stage.clientHeight*.68/((bottom-top)*fit.height)),1,5);const scaled=planDimensions();v.x=(.5-(left+right)/2)*scaled.width;v.y=(.5-(top+bottom)/2)*scaled.height;drawPlan();}
function zoomFlat(view,ratio,anchorX=0,anchorY=0){const v=flatView[view],z=limit(v.zoom*ratio,.6,8),r=z/v.zoom;v.x=anchorX+(v.x-anchorX)*r;v.y=anchorY+(v.y-anchorY)*r;v.zoom=z;view==='site'?drawSite():drawPlan();}
function bindFlat(el,view){const pointers=new Map();let start,moved=false,lastSpan=0;const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};el.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;el.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){start=[e.clientX,e.clientY];moved=false;}else{lastSpan=distance();moved=true;}});el.addEventListener('pointermove',e=>{const prev=pointers.get(e.pointerId);if(!prev)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size>1){const d=distance();if(lastSpan>0)zoomFlat(view,d/lastSpan);lastSpan=d;return;}if(!moved&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<3)return;moved=true;flatView[view].x+=e.clientX-prev.x;flatView[view].y+=e.clientY-prev.y;view==='site'?drawSite():drawPlan();});el.addEventListener('pointerup',e=>{if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(moved||view!=='site')return;const rect=el.getBoundingClientRect(),t=siteTransform(),x=(e.clientX-rect.left-t.x)/t.k,y=(e.clientY-rect.top-t.y)/t.k;const hit=Object.entries(ESTATE_GEOMETRY.stacks).find(([,s])=>inPolygon(x,y,s.footprint));if(hit)pickStack(hit[0]);});el.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);moved=true;});el.addEventListener('wheel',e=>{e.preventDefault();const r=el.getBoundingClientRect();zoomFlat(view,Math.exp(-e.deltaY*.0016),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);},{passive:false});el.addEventListener('keydown',e=>{if(e.target!==el)return;const v=flatView[view];if(e.key==='+'||e.key==='=')zoomFlat(view,1.25);else if(e.key==='-')zoomFlat(view,.8);else if(e.key==='Home')resetFlat(view);else if(e.key==='ArrowLeft')v.x+=30;else if(e.key==='ArrowRight')v.x-=30;else if(e.key==='ArrowUp')v.y+=30;else if(e.key==='ArrowDown')v.y-=30;else return;e.preventDefault();view==='site'?drawSite():drawPlan();});}
const estateAria=$('scene').getAttribute('aria-label');
function enterSelected(){
  const walk=model.walkthrough;
  walk.enter(state,pageForSelection());
  configureIndoor(walk,state);
  $('scene').focus({preventScroll:true});
}
function setMode(value){
  let roomName;
  if(mode==='indoor'&&value==='imagery'){const w=model.walkthrough;roomName=w.places[w.placeIndex]?.label?.replace(/ window(?: \d+)?$/,'');}
  if(mode==='indoor')model?.walkthrough?.leave();
  mode=['indoor','estate'].includes(value)&&!model?'site':value;
  const indoor=mode==='indoor',estate=mode==='estate',plan=mode==='plan';
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  $('scene').hidden=!estate&&!indoor;$('scene').setAttribute('aria-label',estateAria);
  $('labels').hidden=!estate;$('map').hidden=mode!=='site';$('plan-pane').hidden=!plan;$('plan-caption').hidden=!plan;
  const real=mode==='imagery';$('imagery-panel').hidden=!real;$('viewer').classList.toggle('imaging',real);
  $('view-hint').hidden=real;$('viewer').querySelector('.scene-tools').hidden=real;
  $('compass').hidden=plan||indoor||real;$('compass').querySelector('svg').style.transform='';
  $('enter-flat').querySelector('span').textContent=indoor?'Back to estate':'Enter flat';$('inside').hidden=!indoor;$('viewer').classList.toggle('walking',indoor);
  for(const el of document.querySelectorAll('[data-act="in"],[data-act="out"]'))el.hidden=indoor;
  $('view-hint').querySelector('span').textContent=estate?'Drag to orbit · Click a four-room flat to enter':'Drag to pan · Scroll to zoom';
  $('view-hint').querySelector('i').innerHTML=icon(estate?'orbit':'hand');
  $('model-note').textContent=estate?'Approximate 3D model':mode==='site'?'North-up site plan':'Storey plan © HDB';
  $('legend').innerHTML=indoor?'<span class="map-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://www.onemap.gov.sg/" target="_blank" rel="noopener">OneMap © SLA</a></span>':plan?'<span><em class="unit-key"></em>Selected stack</span>':mode==='site'?'<span><em class="stack-key"></em>Four-room stacks in block</span><span><em class="unit-key"></em>Selected stack</span>':'<span><em class="stack-key"></em>Selected stack</span><span><em class="unit-key"></em>Selected unit</span>';
  if(real){$('legend').textContent='Neighbourhood imagery';$('model-note').textContent='Actual capture locations';imagery.show(state,roomName);}
  else if(indoor)enterSelected();else if(estate)model.draw();else if(mode==='site')drawSite();else drawPlan();
}
function changeStorey(step){const f=$('floor'),i=limit(f.selectedIndex+step,0,f.options.length-1);setSelection({...state,floor:Number(f.options[i].value)});}
function updateSun(){const input=$('sun-date');if(!input.value)return;const minutes=Number($('sun-time').value),hour=Math.floor(minutes/60);$('time-label').value=`${hour%12||12}:${pad(minutes%60)} ${hour>=12?'pm':'am'}`;const sun=solarPosition(input.value,minutes);$('sun-status').textContent=sun.up>0?`Sun ${Math.round(sun.elevation)}° above horizon · ${Math.round(sun.azimuth)%360}° from north`:'Sun below the horizon';if(model)model.setSun(sun);}
$('block').onchange=e=>pickBlock(e.target.value);$('floor').onchange=e=>setSelection({...state,floor:Number(e.target.value)});$('higher').onclick=()=>changeStorey(1);$('lower').onclick=()=>changeStorey(-1);$('show-plan').onclick=()=>{focusPlan();if(innerWidth<=760)$('viewer').scrollIntoView({block:'start',behavior:'smooth'});};$('save-unit').onclick=toggleSaved;$('saved-open').onclick=openSaved;$('model-info').onclick=()=>$('info-dialog').showModal();$('notes-source').href=$('source-link').href;
for(const d of document.querySelectorAll('dialog')){d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close();}});}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
async function expand(){const viewer=$('viewer');if(document.fullscreenElement){await document.exitFullscreen();return;}if(viewer.classList.contains('expanded')){viewer.classList.remove('expanded');return;}try{if(!viewer.requestFullscreen)throw new Error('No fullscreen');await viewer.requestFullscreen();}catch{viewer.classList.add('expanded');}}
function toolAction(action){if(action==='expand'){expand();return;}if(action==='fit'){if(mode==='indoor'){model.walkthrough.go(0);$('room-place').value='0';}else if(mode==='estate')model.reset();else{resetFlat(mode);mode==='site'?drawSite():drawPlan();}return;}const factor=action==='in'?1.23:1/1.23;if(mode==='estate')model.changeZoom(factor);else zoomFlat(mode,factor);}
document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>toolAction(b.dataset.act));document.addEventListener('keydown',e=>{if(e.key==='Escape')$('viewer').classList.remove('expanded');});['sun-time','sun-date'].forEach(id=>$(id).addEventListener('input',()=>{if(model&&mode!=='estate'&&mode!=='indoor')setMode('estate');updateSun();}));bindFlat($('map'),'site');bindFlat($('plan-pane'),'plan');
$('enter-flat').onclick=()=>{setMode(mode==='indoor'?'estate':'indoor');if(innerWidth<=760)$('viewer').scrollIntoView({block:'start',behavior:'smooth'});};
bindIndoorControls();
const sourceBox=$('map-sources');sourceBox.append(document.createTextNode(NEIGHBOURHOOD.attribution+' '));
for(const source of NEIGHBOURHOOD.sources){const a=document.createElement('a');a.href=source.url;a.textContent=source.title;a.target='_blank';a.rel='noopener';sourceBox.append(a,document.createTextNode(' '));}
try{model=new PrecinctModel($('scene'),(stack,floor)=>{
  if(!fourRoomStacks(ESTATE_GEOMETRY.stacks[stack].block).includes(String(stack))){toast('Choose a four-room stack to enter.');return;}
  pickStack(stack,floor);setMode('indoor');
},locateLabels);model.walkthrough=new FlatWalkthrough(model,updateIndoorPose,toast);}catch(error){model=null;console.warn('3D renderer unavailable',error);$('enter-flat').disabled=true;$('enter-flat').title='WebGL is required for the indoor view';document.querySelector('[data-mode="indoor"]').disabled=true;document.querySelector('[data-mode="estate"]').disabled=true;$('sun-status').setAttribute('title','3D shadows require WebGL');toast('3D unavailable in this browser. Showing the site plan.');}
const imagery=new RealImagery();
updateSelection();setMode(new URLSearchParams(location.search).get('view')==='imagery'?'imagery':model?'estate':'site');updateSun();
new ResizeObserver(()=>{if(mode==='estate'||mode==='indoor')model.draw();else if(mode==='site')drawSite();else drawPlan();}).observe($('stage'));
