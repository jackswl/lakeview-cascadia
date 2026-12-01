/* Screen-space position and controls for the selected flat. */
const indoorPoseKey = {value:''};
function configureIndoor(walk,selection) {
  const places=$('room-place');places.replaceChildren();
  const rooms=document.createElement('optgroup');rooms.label='Rooms';
  const windows=document.createElement('optgroup');windows.label='Window viewpoints';
  walk.places.forEach((p,i)=>(p.window?windows:rooms).append(option(i,p.label)));
  if(rooms.children.length)places.append(rooms);if(windows.children.length)places.append(windows);
  places.value='0';
  $('window-jump').hidden=!walk.places.some(p=>p.window);
  $('indoor-unit').textContent=`Block ${selection.block} · ${unitNumber(selection)}`;
  const price=getUnitPrice(selection.block,selection.floor,selection.stack);
  $('indoor-price').textContent=price.amount?`${money(price.amount)}${price.note?'*':''}`:'Price unlisted';
  $('indoor-price').title=price.note||'Price in the supplied sheet';
  $('indoor-price').href=price.cellUrl||UNIT_PRICE_SHEET_URL;
  $('view-hint').querySelector('span').textContent='Drag to look · WASD to walk · Tap scenery to identify';
  $('scene').setAttribute('aria-label',`Inside ${unitNumber(selection)}. Drag to look. Use W, A, S and D to move, or choose a room or window.`);
  $('model-note').textContent='Modelled window outlook';
  indoorPoseKey.value='';updateIndoorPose(walk);
}
function updateIndoorPose(walk) {
  const p=walk.pose;const bearing=((p.yaw*180/Math.PI)%360+360)%360;
  const dir=['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing/45)%8];
  const status=`${dir} ${Math.round(bearing)%360}° · ${Math.round(walk.base+WALK_EYE_HEIGHT)} m above model ground`;
  if(indoorPoseKey.value!==status){indoorPoseKey.value=status;$('look-heading').textContent=status;}
  if(!walk.layout.available)return;
  const map=$('mini-plan'),c=map.getContext('2d'),s=window.devicePixelRatio||1,w=map.clientWidth,h=map.clientHeight;
  if(!w||!h)return;if(map.width!==Math.round(w*s)||map.height!==Math.round(h*s)){map.width=Math.round(w*s);map.height=Math.round(h*s);}
  c.setTransform(s,0,0,s,0,0);c.clearRect(0,0,w,h);
  const f=walk.layout.floor,xs=f.map(a=>a[0]),zs=f.map(a=>a[1]);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  const scale=Math.min((w-18)/(maxX-minX),(h-15)/(maxZ-minZ));
  c.translate((w-(maxX-minX)*scale)/2-minX*scale,(h-(maxZ-minZ)*scale)/2-minZ*scale);c.scale(scale,scale);
  tracePath(c,f,true);c.fillStyle='#f3f1e7';c.fill();
  c.strokeStyle='#586b59';c.lineCap='round';c.lineWidth=1.4/scale;c.beginPath();
  for(const [ax,az,bx,bz] of walk.layout.walls){c.moveTo(ax,az);c.lineTo(bx,bz);}c.stroke();
  c.strokeStyle='#659ca8';c.lineWidth=2/scale;c.beginPath();for(const a of walk.layout.windows){c.moveTo(...a.a);c.lineTo(...a.b);}c.stroke();
  c.save();c.translate(p.x,p.z);c.rotate(p.yaw);c.beginPath();c.moveTo(0,0);c.arc(0,0,14/scale,-Math.PI*.7,-Math.PI*.3);c.closePath();c.fillStyle='#bb68365c';c.fill();c.beginPath();c.arc(0,0,3.1/scale,0,Math.PI*2);c.fillStyle='#ac502a';c.fill();c.strokeStyle='#fff';c.lineWidth=1/scale;c.stroke();c.restore();
}
function bindIndoorControls() {
  $('room-place').onchange=()=>{const w=model.walkthrough;w.go(Number($('room-place').value));$('scene').focus({preventScroll:true});};
  $('window-jump').onclick=()=>{const walk=model.walkthrough,choice=Number($('room-place').value),place=walk.places[choice];const match=walk.places.findIndex(p=>p.window&&p.label.startsWith(place.label+' window'));const index=match>=0?match:walk.places.findIndex(p=>p.window&&/living/i.test(p.label));const n=index>=0?index:walk.places.findIndex(p=>p.window);if(n>=0){walk.go(n);$('room-place').value=n;}$('scene').focus({preventScroll:true});};
  const pad=$('walk-pad');for(const button of pad.querySelectorAll('button')){
    const key=button.dataset.walk;button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);model.walkthrough.press(key);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>model?.walkthrough?.keys.delete(key));
    button.addEventListener('click',e=>{if(e.detail===0){const walk=model.walkthrough;const f=key==='w'?1:key==='s'?-1:0;const stride=key==='a'?-1:key==='d'?1:0;for(let i=0;i<4;i++)walk.move(f,stride,.04);model.draw();}});
  }
}
