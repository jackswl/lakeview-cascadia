/* Independent massing study. Site coordinates are metres east and south, y is height. */
const STOREY_HEIGHT = 2.9;
const limit = (value, low, high) => Math.max(low, Math.min(high, value));
const radians = degrees => degrees * Math.PI / 180;
function solarPosition(date, minutes) {
  // NOAA fractional-year approximation. Singapore uses UTC+8 with no DST.
  const [year, month, day] = date.split('-').map(Number);
  const ordinal = 1 + (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86400000;
  const days = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
  const a = 2 * Math.PI / days * (ordinal - 1 + (minutes / 60 - 12) / 24);
  const eq = 229.18 * (.000075 + .001868*Math.cos(a) - .032077*Math.sin(a) - .014615*Math.cos(2*a) - .040849*Math.sin(2*a));
  const dec = .006918 - .399912*Math.cos(a) + .070257*Math.sin(a) - .006758*Math.cos(2*a) + .000907*Math.sin(2*a) - .002697*Math.cos(3*a) + .00148*Math.sin(3*a);
  const lat = radians(1.35), hour = radians((minutes + eq + 4*103.84 - 480) / 4 - 180);
  const east = -Math.cos(dec)*Math.sin(hour);
  const north = Math.cos(lat)*Math.sin(dec) - Math.sin(lat)*Math.cos(dec)*Math.cos(hour);
  const up = Math.sin(lat)*Math.sin(dec) + Math.cos(lat)*Math.cos(dec)*Math.cos(hour);
  return {east, north, up, elevation:Math.asin(limit(up,-1,1))*180/Math.PI, azimuth:(Math.atan2(east,north)*180/Math.PI+360)%360};
}
function tracePath(context, points, close = false) {
  context.beginPath(); points.forEach(([x,y],i) => i ? context.lineTo(x,y) : context.moveTo(x,y)); if(close) context.closePath();
}
function drawGround(ctx, g, grid = true) {
  if (grid) {
  ctx.fillStyle='#eaf0e5';ctx.fillRect(-700,-700,1750,1750);
  ctx.strokeStyle='#d8e1d4';ctx.lineWidth=.18;ctx.beginPath();
  for(let n=-700;n<1050;n+=12){ctx.moveTo(n,-700);ctx.lineTo(n,1050);ctx.moveTo(-700,n);ctx.lineTo(1050,n);} ctx.stroke();
  }
  ctx.lineJoin='round';ctx.lineCap='round';
  g.roads.forEach(r=>{tracePath(ctx,r.points);ctx.strokeStyle='#c6d0c4';ctx.lineWidth=r.width+2.5;ctx.stroke();ctx.lineWidth=r.width+1.7;ctx.strokeStyle='#f6f7f0';ctx.stroke();ctx.lineWidth=r.width;ctx.strokeStyle='#d5dbd2';ctx.stroke();ctx.setLineDash([3.2,3.6]);ctx.strokeStyle='#f4f6f0';ctx.lineWidth=.45;ctx.stroke();ctx.setLineDash([]);});
  tracePath(ctx,g.perimeter,true);ctx.fillStyle='#c6d8b6';ctx.fill();ctx.strokeStyle='#98ad91';ctx.lineWidth=.55;ctx.stroke();
  // Subtle ground-cover texture remains clipped to the landscaped site boundary.
  ctx.save();ctx.clip();let seed=421;const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
  for(let i=0;i<2350;i++){const x=random()*310,y=random()*272,r=.1+random()*.53;ctx.fillStyle=i%2?'#aecca331':'#eff2d742';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}ctx.restore();
  g.paths.forEach(p=>{tracePath(ctx,p.points);ctx.lineWidth=p.width+1.1;ctx.strokeStyle='#afba9d';ctx.stroke();ctx.lineWidth=p.width;ctx.strokeStyle=p.kind==='bridge'?'#b4a388':'#eee8d6';ctx.stroke();});
}
function facadeTexture(THREE, kind) {
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=96;const c=canvas.getContext('2d');
  const pal = {ivory:['#efede3','#cccdc1','#93a6a0','#c2d0c9','#e1e3d6'],sage:['#97b49a','#839e85','#4f7266','#acc4af','#bdd2b8'],accent:['#fb9a58','#c47243','#a75637','#f0a16d','#f9bf84'],core:['#d2d5c8','#c3c9ba','#a3b2a3','#c4cabe','#dde0d5'],garage:['#d2cbbb','#c3c2b3','#9ca89b','#b8c2b7','#e3dfd0']}[kind];
  c.fillStyle=pal[0];c.fillRect(0,0,128,96);c.fillStyle=pal[1];c.fillRect(0,85,128,9);c.fillRect(0,0,128,4);
  c.fillStyle=pal[1];c.fillRect(8,16,111,46);c.fillStyle=pal[2];c.fillRect(10,18,108,40);
  c.fillStyle=pal[3];c.fillRect(11,36,106,18);c.fillStyle=pal[4];[10,44,80,115].forEach(x=>c.fillRect(x,17,3,42));c.fillRect(7,58,114,4);c.fillStyle=pal[0];c.fillRect(0,4,5,82);
  const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
function prismGeometry(T, poly, height){
  const positions=[],uvs=[];
  function point(x,y,z,u,v){positions.push(x,y,z);uvs.push(u,v);}
  for(let i=0;i<poly.length;i++){
    const [x,z]=poly[i],[nx,nz]=poly[(i+1)%poly.length], repeats=Math.max(1,Math.round(Math.hypot(nx-x,nz-z)/3.2)),v=height/STOREY_HEIGHT;
    point(x,0,z,0,0);point(x,height,z,0,v);point(nx,height,nz,repeats,v);point(x,0,z,0,0);point(nx,height,nz,repeats,v);point(nx,0,nz,repeats,0);
  }
  const wallCount=positions.length/3;
  const tris=T.ShapeUtils.triangulateShape(poly.map(([x,z])=>new T.Vector2(x,z)),[]);
  tris.forEach(([a,b,c])=>{[c,b,a].forEach(i=>{const [x,z]=poly[i];point(x,height,z,x/8,z/8);});});
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geom.addGroup(0,wallCount,0);geom.addGroup(wallCount,positions.length/3-wallCount,1);geom.computeVertexNormals();return geom;
}
function inPolygon(x,y,p){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;}return inside;}
class PrecinctModel {
  constructor(canvas,onPick,onLabels){
    const T=THREE;this.canvas=canvas;this.onPick=onPick;this.onLabels=onLabels;this.scene=new T.Scene();this.scene.background=new T.Color('#eaf0e5');
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.camera=new T.OrthographicCamera(-1,1,1,-1,1,1600);this.ray=new T.Raycaster();this.meshes={};this.picks=[];this.labels=[];this.samplePoints=[];this.mat={};this.g=ESTATE_GEOMETRY;
    const basic=(color,map=null)=>new T.MeshStandardMaterial({map,color,roughness:.98,side:T.DoubleSide});
    ['ivory','sage','accent','core','garage'].forEach(k=>{this.mat[k]=basic('#ffffff',facadeTexture(T,k));});this.mat.roof=basic('#e8e9dd');this.mat.greenRoof=basic('#adc2a2');this.mat.brightRoof=basic('#e28a53');this.mat.lawn=basic('#adbf95');this.mat.stone=basic('#d9d7c9');
    this.scene.add(new T.HemisphereLight(0xfffcf1,0xc4d3c6,1.95));
    this.sun=new T.DirectionalLight(0xffefce,2);this.sun.target.position.set(153,0,138);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);Object.assign(this.sun.shadow.camera,{left:-250,right:250,top:245,bottom:-245,near:1,far:1200});this.sun.shadow.normalBias=.16;this.sun.shadow.bias=-.00022;this.scene.add(this.sun,this.sun.target);
    const ground=document.createElement('canvas');ground.width=ground.height=2048;const ctx=ground.getContext('2d');const extent=800,left=-245,top=-264;ctx.setTransform(2048/extent,0,0,2048/extent,-left*2048/extent,-top*2048/extent);drawGround(ctx,this.g);
    const texture=new T.CanvasTexture(ground);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
    this.ground=new T.Mesh(new T.PlaneGeometry(extent,extent),new T.MeshBasicMaterial({map:texture}));this.ground.rotation.x=-Math.PI/2;this.ground.position.set(left+extent/2,-.08,top+extent/2);this.scene.add(this.ground);
    const shadows=new T.Mesh(new T.PlaneGeometry(extent,extent),new T.ShadowMaterial({opacity:.19}));shadows.rotation.x=-Math.PI/2;shadows.position.copy(this.ground.position);shadows.position.y=-.02;shadows.receiveShadow=true;this.scene.add(shadows);
    this.addBuildings();this.addLandscape();this.reset();this.bind();
  }
  addPrism(poly,height,side,roof,base=0){const mesh=new THREE.Mesh(prismGeometry(THREE,poly,height),[side,roof]);mesh.position.y=base;mesh.castShadow=mesh.receiveShadow=true;this.scene.add(mesh);return mesh;}
  addBuildings(){
    const g=this.g;
    Object.entries(g.stacks).forEach(([id,s])=>{
      const floor=ESTATE_UNITS[s.block].stacks[id].at(-1).to,h=floor*STOREY_HEIGHT;
      const mesh=this.addPrism(s.footprint,h,this.mat.ivory,this.mat.roof);mesh.userData.stack=id;this.meshes[id]=mesh;this.picks.push(mesh);
      s.footprint.forEach(([x,z])=>{this.samplePoints.push(new THREE.Vector3(x,0,z),new THREE.Vector3(x,h,z));});
    });
    Object.entries(g.blocks).forEach(([id,b])=>{
      // Split long corridors near stepped wings at the 24th storey. A floor plan's
      // central, taller core continues up to the highest stack it connects to.
      const entries=Object.entries(g.stacks).filter(([,s])=>s.block===id);
      const top=ESTATE_UNITS[id].maxFloor*STOREY_HEIGHT;
      b.cores.forEach(p=>this.addPrism(p,Math.min(top,24*STOREY_HEIGHT),this.mat.core,this.mat.roof));
      if(top>24*STOREY_HEIGHT){
        const tall=entries.filter(([s])=>ESTATE_UNITS[id].stacks[s].at(-1).to===ESTATE_UNITS[id].maxFloor);
        if(tall.length===entries.length)b.cores.forEach(p=>this.addPrism(p,top-24*STOREY_HEIGHT,this.mat.core,this.mat.roof,24*STOREY_HEIGHT));
        else b.cores.forEach(p=>{const nearest=(point,set)=>Math.min(...set.map(([,s])=>Math.hypot(s.center[0]-point[0],s.center[1]-point[1])));const shorter=entries.filter(([s])=>!tall.some(([n])=>n===s));const cells=[];const xs=p.map(a=>a[0]),zs=p.map(a=>a[1]);for(let x=Math.min(...xs);x<Math.max(...xs);x+=1.15)for(let z=Math.min(...zs);z<Math.max(...zs);z+=1.15)if(inPolygon(x,z,p)&&nearest([x,z],tall)<nearest([x,z],shorter))cells.push([x,z]);if(cells.length){const h=top-24*STOREY_HEIGHT;const fill=new THREE.InstancedMesh(new THREE.BoxGeometry(1.2,h,1.2),this.mat.roof,cells.length);cells.forEach(([x,z],i)=>fill.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,24*STOREY_HEIGHT+h/2,z)));fill.castShadow=fill.receiveShadow=true;this.scene.add(fill);}});
      }
      const anchor=entries.filter(([s])=>ESTATE_UNITS[id].stacks[s].at(-1).to===ESTATE_UNITS[id].maxFloor).map(([,s])=>s.center);const x=anchor.reduce((a,c)=>a+c[0],0)/anchor.length,z=anchor.reduce((a,c)=>a+c[1],0)/anchor.length;
      this.labels.push({id,point:new THREE.Vector3(x,top+6,z)});
    });
    g.amenities.forEach(a=>{const garage=a.kind==='carpark',h=a.storeys*STOREY_HEIGHT;const amenity=this.addPrism(a.footprint,h,garage?this.mat.garage:this.mat.stone,garage?this.mat.lawn:this.mat.roof);amenity.userData.label=a.name;
      if(garage){const p=a.footprint;for(const t of [.15,.38,.62,.85]){const ux=p[1][0]-p[0][0],uz=p[1][1]-p[0][1],vx=p[3][0]-p[0][0],vz=p[3][1]-p[0][1];const patch=[[t-.025,.16],[t+.025,.16],[t+.025,.82],[t-.025,.82]].map(([u,v])=>[p[0][0]+ux*u+vx*v,p[0][1]+uz*u+vz*v]);this.addPrism(patch,.36,this.mat.stone,this.mat.roof,h);}}
    });
  }
  addLandscape(){
    const T=THREE,points=this.g.trees,tmp=new T.Object3D();const trunks=new T.InstancedMesh(new T.CylinderGeometry(.26,.33,1,5),new T.MeshStandardMaterial({color:'#8e947a'}),points.length);
    const leaves=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({flatShading:true,roughness:1}),points.length);const colors=['#91ab80','#9bb58c','#849f78','#b1c29b','#91a783'];
    points.forEach(([x,z],i)=>{const r=1.15+(Math.sin(i*76.13)*.5+.5)*1.25;tmp.position.set(x,1.25,z);tmp.scale.set(1,2.5,1);tmp.rotation.set(0,0,0);tmp.updateMatrix();trunks.setMatrixAt(i,tmp.matrix);tmp.position.set(x,2.3+r*.7,z);tmp.scale.set(r,r*1.18,r*.92);tmp.rotation.y=i*.78;tmp.updateMatrix();leaves.setMatrixAt(i,tmp.matrix);leaves.setColorAt(i,new T.Color(colors[i%colors.length]));});leaves.castShadow=trunks.castShadow=true;leaves.receiveShadow=true;this.scene.add(trunks,leaves);
  }
  reset(){this.yaw=radians(-26);this.pitch=radians(27);this.zoom=1;this.panX=this.panY=0;this.draw();}
  setSun(value){this.sunPosition=value;this.walkthrough?.outlook?.sunlight(value);this.renderer.shadowMap.needsUpdate=true;const p=this.sun.target.position;this.sun.position.set(p.x+value.east*510,p.y+value.up*510,p.z-value.north*510);this.sun.intensity=value.up>0?1.7:0;this.draw();}
  select(stack,floor){
    if(this.selected)this.meshes[this.selected].material=[this.mat.ivory,this.mat.roof];
    this.selected=String(stack);this.meshes[stack].material=[this.mat.sage,this.mat.greenRoof];if(this.highlight){this.scene.remove(this.highlight);this.highlight.geometry.dispose();}
    const s=this.g.stacks[stack],p=s.footprint.map(([x,z])=>[s.center[0]+(x-s.center[0])*1.028,s.center[1]+(z-s.center[1])*1.028]);this.highlight=this.addPrism(p,STOREY_HEIGHT,this.mat.accent,this.mat.brightRoof,(floor-1)*STOREY_HEIGHT+.02);this.draw();
  }
  changeZoom(factor){this.zoom=limit(this.zoom*factor,.48,5);this.draw();}
  draw(){if(!this.camera||!this.canvas.clientWidth||this.canvas.hidden)return;const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(this.w!==w||this.h!==h){this.w=w;this.h=h;this.renderer.setSize(w,h,false);}
    if(this.walkthrough?.active){this.walkthrough.render(w,h);return;}
    const c=this.camera,yaw=this.yaw,pitch=this.pitch,center=new THREE.Vector3(153,40,138);
    const eye=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));c.position.copy(center).addScaledVector(eye,650);c.lookAt(center);c.updateMatrixWorld();
    // Fit the initial viewing angle to projected roof and ground bounds. Preserve
    // that scale while orbiting so the scene does not pulse under the pointer.
    const ratio=w/h;if(!this.baseFit||this.fitRatio!==ratio||this.fitYaw!==undefined){this.fitRatio=ratio;const right=new THREE.Vector3(Math.cos(radians(-26)),0,-Math.sin(radians(-26)));const up=new THREE.Vector3(-Math.sin(radians(-26))*Math.sin(radians(27)),Math.cos(radians(27)),-Math.cos(radians(-26))*Math.sin(radians(27)));
      const xv=this.samplePoints.map(p=>p.dot(right)),yv=this.samplePoints.map(p=>p.dot(up));this.baseFit=Math.max((Math.max(...xv)-Math.min(...xv))*1.12/ratio,(Math.max(...yv)-Math.min(...yv))*1.2)+10;}
    const height=this.baseFit/this.zoom,width=height*ratio;
    const right=new THREE.Vector3().setFromMatrixColumn(c.matrixWorld,0),up=new THREE.Vector3().setFromMatrixColumn(c.matrixWorld,1);
    const xs=this.samplePoints.map(p=>p.dot(right)),ys=this.samplePoints.map(p=>p.dot(up));const dx=(Math.min(...xs)+Math.max(...xs))/2-center.dot(right)+this.panX,dy=(Math.min(...ys)+Math.max(...ys))/2-center.dot(up)+this.panY;
    c.left=-width/2+dx;c.right=width/2+dx;c.bottom=-height/2+dy;c.top=height/2+dy;c.updateProjectionMatrix();this.renderer.render(this.scene,c);
    this.onLabels(this.labels.map(({id,point})=>{const pos=point.clone().project(c);return {id,x:(pos.x+1)*w/2,y:(1-pos.y)*h/2};}),this.yaw*180/Math.PI);
  }
  bind(){const el=this.canvas,pointers=new Map();let moved=false,dist=0,origin=null;
    const span=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
    el.addEventListener('pointerdown',e=>{if(this.walkthrough?.active)return;el.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){origin=[e.clientX,e.clientY];moved=false;}else{dist=span();moved=true;}});
    el.addEventListener('pointermove',e=>{const last=pointers.get(e.pointerId);if(!last)return;const dx=e.clientX-last.x,dy=e.clientY-last.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size>1){const d=span();if(dist>0)this.changeZoom(d/dist);dist=d;return;}if(!moved&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])<4)return;moved=true;if(e.shiftKey||e.buttons===2){const unit=this.baseFit/this.zoom/this.h;this.panX-=dx*unit;this.panY+=dy*unit;}else{this.yaw-=dx*.007;this.pitch=limit(this.pitch+dy*.005,radians(8),radians(84));}this.draw();});
    el.addEventListener('pointerup',e=>{if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(!moved&&!pointers.size&&e.button===0){const box=el.getBoundingClientRect();this.ray.setFromCamera({x:(e.clientX-box.left)*2/box.width-1,y:1-(e.clientY-box.top)*2/box.height},this.camera);const hit=this.ray.intersectObjects(this.picks)[0];if(hit)this.onPick(hit.object.userData.stack,hit.face.normal.y>.6?null:Math.floor(hit.point.y/STOREY_HEIGHT)+1);}});
    el.addEventListener('pointercancel',e=>{moved=true;pointers.delete(e.pointerId);});el.addEventListener('contextmenu',e=>e.preventDefault());el.addEventListener('wheel',e=>{if(this.walkthrough?.active)return;e.preventDefault();this.changeZoom(Math.exp(-e.deltaY*.0016));},{passive:false});
    el.addEventListener('keydown',e=>{if(this.walkthrough?.active)return;if(e.key==='ArrowLeft')this.yaw-=.14;else if(e.key==='ArrowRight')this.yaw+=.14;else if(e.key==='ArrowUp')this.pitch=limit(this.pitch+.1,.14,1.46);else if(e.key==='ArrowDown')this.pitch=limit(this.pitch-.1,.14,1.46);else if(e.key==='+'||e.key==='=')this.changeZoom(1.2);else if(e.key==='-')this.changeZoom(1/1.2);else if(e.key==='Home')this.reset();else return;e.preventDefault();this.draw();});
  }
}
