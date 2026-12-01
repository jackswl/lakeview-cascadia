/* First-person navigation uses the same north-up site grid and storey heights as the estate. */
const WALK_EYE_HEIGHT = 1.60;
const WALK_RADIUS = .16;
function pointSegmentDistance(x,z,ax,az,bx,bz) {
  const dx=bx-ax, dz=bz-az, length2=dx*dx+dz*dz;
  const t=length2 ? limit(((x-ax)*dx+(z-az)*dz)/length2,0,1) : 0;
  return Math.hypot(x-ax-t*dx,z-az-t*dz);
}
function isWalkable(layout,x,z,radius=WALK_RADIUS) {
  if (!layout.available || !inPolygon(x,z,layout.floor)) return false;
  for (let i=0;i<layout.floor.length;i++) {
    const a=layout.floor[i], b=layout.floor[(i+1)%layout.floor.length];
    if (pointSegmentDistance(x,z,...a,...b)<radius) return false;
  }
  return layout.walls.every(w=>pointSegmentDistance(x,z,...w)>=radius+.045)
    && layout.windows.every(w=>pointSegmentDistance(x,z,...w.a,...w.b)>=radius+.045);
}
function safePlace(layout,point) {
  if (isWalkable(layout,...point)) return point.slice();
  for (let r=.10;r<=2.5;r+=.10) for (let i=0;i<24;i++) {
    const x=point[0]+r*Math.cos(i*Math.PI/12), z=point[1]+r*Math.sin(i*Math.PI/12);
    if (isWalkable(layout,x,z)) return [x,z];
  }
  return null;
}
function windowPlace(layout,w) {
  const dx=w.b[0]-w.a[0], dz=w.b[1]-w.a[1], length=Math.hypot(dx,dz);
  if (!length) return null;
  const mid=[(w.a[0]+w.b[0])/2,(w.a[1]+w.b[1])/2];
  for (const side of [1,-1]) {
    const nx=-dz/length*side, nz=dx/length*side;
    const point=[mid[0]+nx*.7,mid[1]+nz*.7];
    if (isWalkable(layout,...point)) return {point,yaw:Math.atan2(-nx,nz)};
  }
  const point=safePlace(layout,mid);
  return point?{point,yaw:Math.atan2(mid[0]-point[0],point[1]-mid[1])}:null;
}
function interiorMaterial(colour) {
  return new THREE.MeshLambertMaterial({color:colour,side:THREE.DoubleSide});
}
function makeFloorTexture() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');c.fillStyle='#e2ddd0';c.fillRect(0,0,128,128);
  c.fillStyle='#bfbcb1';c.fillRect(0,0,1.35,128);c.fillRect(0,0,128,1.35);
  let seed=17;for(let i=0;i<1200;i++){seed=seed*16807%2147483647;const x=seed%128;seed=seed*16807%2147483647;c.fillStyle=i%2?'#ffffff12':'#927e6d0c';c.fillRect(x,seed%128,1,1);}
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
  return texture;
}
class FlatWalkthrough {
  constructor(estate,onPose,onIdentify) {
    this.estate=estate;this.canvas=estate.canvas;this.onPose=onPose;this.onIdentify=onIdentify;
    this.camera=new THREE.PerspectiveCamera(69,1,.035,5500);
    this.camera.rotation.order='YXZ';
    this.active=false;this.keys=new Set();this.frame=null;this.pose={x:0,z:0,yaw:0,pitch:0};
    this.cube=new THREE.BoxGeometry(1,1,1);
    this.materials={wall:interiorMaterial('#f1eee6'),base:interiorMaterial('#cdc8b9'),ceiling:interiorMaterial('#f0f0e9'),metal:interiorMaterial('#53605c'),trim:interiorMaterial('#b6aa95'),sill:interiorMaterial('#dedcd1'),glass:new THREE.MeshBasicMaterial({color:'#cbe5e9',transparent:true,opacity:.045,depthWrite:false,side:THREE.DoubleSide}),floor:new THREE.MeshStandardMaterial({map:makeFloorTexture(),side:THREE.DoubleSide,roughness:.88})};
    this.bind();
  }

  enter(selected,page) {
    this.leave();
    if (!this.outlook) this.outlook=new WindowOutlook(this.estate,NEIGHBOURHOOD);
    this.selection={...selected};this.layout=getFlatInterior(page,selected.stack);
    if(!this.layout.available)throw new Error('Four-room layout unavailable');
    this.base=(selected.floor-1)*STOREY_HEIGHT;
    this.stack=ESTATE_GEOMETRY.stacks[selected.stack];
    this.active=true;this.roomGroup=new THREE.Group();this.roomGroup.position.y=this.base;
    this.estate.scene.add(this.roomGroup);
    this.estate.meshes[selected.stack].visible=false;
    if(this.estate.highlight)this.estate.highlight.visible=false;
    this.estate.ground.visible=false;this.outlook.group.visible=true;
    this.outlook.sunlight(this.estate.sunPosition);
    this.estate.scene.fog=new THREE.FogExp2('#cbdacf',.00039);
    this.estate.renderer.shadowMap.autoUpdate=false;this.estate.renderer.shadowMap.needsUpdate=true;
    const ranges=ESTATE_UNITS[selected.block].stacks[selected.stack],highest=ranges.at(-1).to;
    this.shaftParts=[];
    if(this.base>0)this.addShaft(0,this.base);
    if(selected.floor<highest)this.addShaft(this.base+STOREY_HEIGHT,(highest-selected.floor)*STOREY_HEIGHT);
    this.places=[];this.buildInterior();this.makePlaces();
    this.go(0);
    return this.places;
  }

  addShaft(y,height) {
    const e=this.estate;
    const mesh=e.addPrism(this.stack.footprint,height,e.mat.ivory,e.mat.roof,y);
    this.shaftParts.push(mesh);
  }

  leave() {
    if(!this.active)return;
    this.active=false;this.stop();this.drag=null;
    const e=this.estate;
    e.meshes[this.selection.stack].visible=true;
    if(e.highlight)e.highlight.visible=true;
    e.ground.visible=true;this.outlook.group.visible=false;e.scene.fog=null;
    e.scene.remove(this.roomGroup);
    for(const child of this.roomGroup.children)if(child.geometry!==this.cube)child.geometry.dispose();
    for(const mesh of this.shaftParts){e.scene.remove(mesh);mesh.geometry.dispose();}
    e.renderer.shadowMap.autoUpdate=true;e.renderer.shadowMap.needsUpdate=true;
  }

  beam(a,b,bottom,top,width,material) {
    const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
    if(length<.005||top<=bottom)return;
    const mesh=new THREE.Mesh(this.cube,this.materials[material]);
    mesh.position.set((a[0]+b[0])/2,(bottom+top)/2,(a[1]+b[1])/2);
    mesh.scale.set(length,top-bottom,width);mesh.rotation.y=-Math.atan2(dz,dx);
    mesh.castShadow=material!=='glass';mesh.receiveShadow=true;
    this.roomGroup.add(mesh);
  }

  buildInterior() {
    const f=this.layout.floor,xy=f.map(([x,z])=>new THREE.Vector2(x,z));
    const triangles=THREE.ShapeUtils.triangulateShape(xy,[]),pos=[],uv=[];
    for(const [a,b,c] of triangles)for(const i of [c,b,a]){const [x,z]=f[i];pos.push(x,.018,z);uv.push(x/.6,z/.6);}
    const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geom.computeVertexNormals();
    const floor=new THREE.Mesh(geom,this.materials.floor);floor.receiveShadow=true;this.roomGroup.add(floor);
    const ceiling=new THREE.Mesh(geom.clone(),this.materials.ceiling);ceiling.position.y=2.60;ceiling.castShadow=true;this.roomGroup.add(ceiling);
    for(const [ax,az,bx,bz] of this.layout.walls){const a=[ax,az],b=[bx,bz];this.beam(a,b,0,2.65,.105,'wall');this.beam(a,b,.018,.10,.115,'base');}
    for(const w of this.layout.windows){
      const {a,b}=w,sill=w.sill??.75,head=2.32;
      this.beam(a,b,0,sill,.13,'wall');this.beam(a,b,head,2.65,.13,'wall');this.beam(a,b,sill-.018,sill+.028,.21,'sill');
      this.beam(a,b,sill,head,.012,'glass');this.beam(a,b,sill,sill+.045,.066,'metal');this.beam(a,b,head-.045,head,.066,'metal');
      const dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz);const panes=Math.max(1,Math.round(len/.85));
      for(let j=0;j<=panes;j++){const t=j/panes,x=a[0]+dx*t,z=a[1]+dz*t;this.beam([x-dx/len*.018,z-dz/len*.018],[x+dx/len*.018,z+dz/len*.018],sill,head,.056,'metal');}
    }
    for(const d of this.layout.doors){const {a,b}=d;this.beam(a,b,2.1,2.65,.11,'wall');this.beam(a,b,2.06,2.11,.14,'trim');
      const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.02)continue;
      this.beam(a,[a[0]+dx*.035/l,a[1]+dz*.035/l],0,2.1,.14,'trim');this.beam([b[0]-dx*.035/l,b[1]-dz*.035/l],b,0,2.1,.14,'trim');
    }
  }

  makePlaces() {
    const rooms=this.layout.rooms, windows=this.layout.windows;
    const roomName=s=>String(s||'').trim().toLowerCase();
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const mid=w=>[(w.a[0]+w.b[0])/2,(w.a[1]+w.b[1])/2];
    const ordered=[...rooms].sort((a,b)=>Number(/living/i.test(b.name))-Number(/living/i.test(a.name)));
    for(const room of ordered){
      const point=safePlace(this.layout,room.point);if(!point)continue;
      const same=windows.filter(w=>roomName(w.room)===roomName(room.name));
      const candidates=same.length?same:windows;
      const w=[...candidates].sort((a,b)=>distance(point,mid(a))-distance(point,mid(b)))[0];
      const towards=w?mid(w):this.stack.center;
      this.places.push({label:room.name,point,yaw:Math.atan2(towards[0]-point[0],point[1]-towards[1]),pitch:-.035});
    }
    const labelled=new Map();
    for(const w of windows){const place=windowPlace(this.layout,w);if(!place)continue;const room=w.room||'Room';const count=(labelled.get(room)||0)+1;labelled.set(room,count);
      this.places.push({...place,label:`${room} window${count>1?' '+count:''}`,pitch:-.14,window:true});}
  }

  go(index) {
    const place=this.places[index];if(!place)return;
    this.stop();this.pose={x:place.point[0],z:place.point[1],yaw:place.yaw,pitch:place.pitch};
    this.placeIndex=index;this.estate.draw();
  }

  move(forward,side,dt) {
    const p=this.pose, speed=1.65;
    const dx=(Math.sin(p.yaw)*forward+Math.cos(p.yaw)*side)*speed*dt;
    const dz=(-Math.cos(p.yaw)*forward+Math.sin(p.yaw)*side)*speed*dt;
    if(isWalkable(this.layout,p.x+dx,p.z+dz)){p.x+=dx;p.z+=dz;}
    else {if(isWalkable(this.layout,p.x+dx,p.z))p.x+=dx;if(isWalkable(this.layout,p.x,p.z+dz))p.z+=dz;}
  }

  render(w,h) {
    const p=this.pose,c=this.camera;c.aspect=w/h;c.updateProjectionMatrix();c.position.set(p.x,this.base+WALK_EYE_HEIGHT,p.z);
    c.rotation.set(p.pitch,-p.yaw,0,'YXZ');c.updateMatrixWorld();
    this.outlook.sky.position.copy(c.position);
    this.estate.renderer.render(this.estate.scene,c);this.onPose(this);
  }

  animate(now) {
    this.frame=null;if(!this.active||!this.keys.size)return;
    const dt=limit((now-this.lastTime)/1000,0,.04);this.lastTime=now;
    const has=(...keys)=>Number(keys.some(k=>this.keys.has(k)));
    const forward=has('w','arrowup')-has('s','arrowdown'),side=has('d')-has('a');
    this.pose.yaw+=(has('arrowright')-has('arrowleft'))*dt*1.5;
    const length=Math.max(1,Math.hypot(forward,side));this.move(forward/length,side/length,dt);
    this.estate.draw();this.frame=requestAnimationFrame(t=>this.animate(t));
  }

  identify(clientX,clientY) {
    const r=this.canvas.getBoundingClientRect(), ray=this.estate.ray;
    ray.setFromCamera({x:2*(clientX-r.left)/r.width-1,y:1-2*(clientY-r.top)/r.height},this.camera);
    const interiors=this.roomGroup.children.filter(m=>m.material!==this.materials.glass);
    const local=this.estate.scene.children.filter(obj=>obj.isMesh&&obj.visible&&obj!==this.estate.ground&&obj.material?.type!=='ShadowMaterial');
    const hit=ray.intersectObjects([...interiors,...local,...this.outlook.pickable],false)[0];
    if(!hit){this.onIdentify('Distant horizon');return;}
    if(hit.object.parent===this.roomGroup){this.onIdentify('Tap the scenery through a window to identify it.');return;}
    const info=hit.object.userData;
    let label=info.label;
    if(info.stack)label=`Block ${ESTATE_GEOMETRY.stacks[info.stack].block} · Stack ${info.stack}`;
    if(info.buildingRanges){const record=info.buildingRanges.find(item=>hit.faceIndex<item.end);label=record?.name||'Neighbouring building';}
    if(info.ground){
      const {x,z}=hit.point;
      const area=[...NEIGHBOURHOOD.land].reverse().find(a=>inPolygon(x,z,a.footprint)&&!a.holes.some(h=>inPolygon(x,z,h)));
      label=inPolygon(x,z,ESTATE_GEOMETRY.perimeter)?'Lakeview Cascadia grounds':area?.name||({wood:'Woodland',water:'Water',park:'Park'}[area?.kind]||'Neighbourhood ground');
    }
    this.onIdentify(`${label||'Precinct structure'} · about ${Math.round(hit.distance)} m away`);
  }

  press(key) {
    if(!this.active)return;this.keys.add(key);
    if(this.frame===null){this.lastTime=performance.now();this.frame=requestAnimationFrame(t=>this.animate(t));}
  }
  stop() {this.keys.clear();if(this.frame!==null)cancelAnimationFrame(this.frame);this.frame=null;}
  bind() {
    const el=this.canvas;
    el.addEventListener('pointerdown',e=>{if(!this.active||this.drag)return;el.focus({preventScroll:true});el.setPointerCapture(e.pointerId);this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0};});
    el.addEventListener('pointermove',e=>{if(!this.active||e.pointerId!==this.drag?.id)return;
      this.drag.travel+=Math.hypot(e.clientX-this.drag.x,e.clientY-this.drag.y);
      this.pose.yaw-=(e.clientX-this.drag.x)*.0045;this.pose.pitch=limit(this.pose.pitch+(e.clientY-this.drag.y)*.0045,-1.38,1.38);this.drag.x=e.clientX;this.drag.y=e.clientY;this.estate.draw();});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>{if(e.pointerId!==this.drag?.id)return;const tap=this.drag.travel<4;this.drag=null;if(type==='pointerup'&&tap&&this.active)this.identify(e.clientX,e.clientY);});
    const controls=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
    el.addEventListener('keydown',e=>{const key=e.key.toLowerCase();if(this.active&&controls.includes(key)){e.preventDefault();this.press(key);}});
    window.addEventListener('keyup',e=>this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur',()=>this.stop());el.addEventListener('blur',()=>this.stop());document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stop();});
  }
}
