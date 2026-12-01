/* Local, north-up neighbourhood model. Draw in the same metre grid as the precinct. */
class WindowOutlook {
  constructor(estate, data) {
    this.estate = estate;
    this.data = data;
    this.group = new THREE.Group();
    this.group.visible = false;
    estate.scene.add(this.group);
    this.pickable=[];
    this.addGround();
    this.addBuildings();
    this.addCanopy();
    this.addSky();
  }

  addGround() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2048;
    const ctx = canvas.getContext('2d');
    const extent = 4400, x = 155 - extent / 2, z = 136 - extent / 2;
    const scale = canvas.width / extent;
    ctx.setTransform(scale, 0, 0, scale, -x * scale, -z * scale);
    ctx.fillStyle = '#bcc6ae';
    ctx.fillRect(x, z, extent, extent);
    const fills = {wood:'#718e72', park:'#a2b991', water:'#80abb5'};
    const order={wood:0,park:1,water:2};
    for (const area of [...this.data.land].sort((a,b)=>order[a.kind]-order[b.kind])) {
      if (area.footprint.length < 3) continue;
      tracePath(ctx, area.footprint, true);
      for(const hole of area.holes||[]){hole.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();}
      ctx.fillStyle = fills[area.kind] || '#adbea0';
      ctx.fill('evenodd');
    }
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const road of this.data.roads) {
      tracePath(ctx, road.points);
      ctx.lineWidth = road.width + 1.8;
      ctx.strokeStyle = '#dfe0ce';
      ctx.stroke();
      ctx.lineWidth = road.width;
      ctx.strokeStyle = '#a7aba4';
      ctx.stroke();
    }
    drawGround(ctx, ESTATE_GEOMETRY, false);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(extent, extent), new THREE.MeshLambertMaterial({map:texture}));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(155, -.1, 136);
    ground.userData.ground=true;this.pickable.push(ground);
    this.group.add(ground);
    // Reserve the shadow pass for the detailed precinct plane above this base.
    const beyond = new THREE.Mesh(new THREE.PlaneGeometry(10000, 10000), new THREE.MeshBasicMaterial({color:'#adbcaa'}));
    beyond.rotation.x = -Math.PI / 2;
    beyond.position.y = -.2;
    this.group.add(beyond);
  }

  addBuildings() {
    // Batch geometry into one mesh per material to keep head turns responsive.
    const buckets = Array.from({length:4}, () => ({position:[], uv:[], ranges:[]}));
    const geometry = this.data.buildings;
    for (const building of geometry) {
      const p = building.footprint, height = building.height;
      if (p.length < 3 || !(height > 0)) continue;
      const bucket = buckets[height < 13 ? 0 : height < 35 ? 1 : 2];
      const top = buckets[3];
      for (let i = 0; i < p.length; i++) {
        const [x,z] = p[i], [nx,nz] = p[(i + 1) % p.length];
        const u = Math.max(1, Math.round(Math.hypot(nx-x,nz-z) / 3.4));
        const v = Math.max(1, Math.round(height / 3.1));
        bucket.position.push(x,0,z, x,height,z, nx,height,nz, x,0,z, nx,height,nz, nx,0,nz);
        bucket.uv.push(0,0, 0,v, u,v, 0,0, u,v, u,0);
      }
      const triangles = THREE.ShapeUtils.triangulateShape(p.map(([x,z]) => new THREE.Vector2(x,z)), []);
      for (const [a,b,c] of triangles) {
        for (const i of [c,b,a]) { top.position.push(p[i][0],height,p[i][1]); top.uv.push(0,0); }
      }
      bucket.ranges.push({end:bucket.position.length/9,name:building.name});
      top.ranges.push({end:top.position.length/9,name:building.name});
    }
    const facade = facadeTexture(THREE, 'ivory');
    const palette = ['#d6cbbb','#c6cac4','#d1d8d8','#c1c1b3'];
    buckets.forEach((b,i) => {
      if (!b.position.length) return;
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(b.position,3));
      geom.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv,2));
      geom.computeVertexNormals();
      const material = new THREE.MeshLambertMaterial({color:palette[i],map:i===3?null:facade,side:THREE.DoubleSide});
      const mesh = new THREE.Mesh(geom,material);
      mesh.userData.buildingRanges=b.ranges;this.pickable.push(mesh);
      mesh.castShadow = true;
      this.group.add(mesh);
    });
  }

  addCanopy() {
    // Illustrative crowns only within mapped wooded and park areas.
    const crowns = [];
    const water=this.data.land.filter(a=>a.kind==='water').map(a=>{const xs=a.footprint.map(p=>p[0]),zs=a.footprint.map(p=>p[1]);return {...a,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};});
    let seed = 397;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (const area of this.data.land) {
      if (!['wood','park'].includes(area.kind)) continue;
      const p = area.footprint, xs = p.map(q=>q[0]), zs = p.map(q=>q[1]);
      const step = area.kind === 'wood' ? 18 : 28;
      const minX = Math.max(-1550,Math.min(...xs)), maxX = Math.min(1800,Math.max(...xs));
      const minZ = Math.max(-1550,Math.min(...zs)), maxZ = Math.min(1800,Math.max(...zs));
      for (let x=minX;x<maxX;x+=step) for (let z=minZ;z<maxZ;z+=step) {
        const xx=x+rand()*step, zz=z+rand()*step;
        if (!inPolygon(xx,zz,p) || (area.holes||[]).some(h=>inPolygon(xx,zz,h)) || inPolygon(xx,zz,ESTATE_GEOMETRY.perimeter)) continue;
        if(water.some(a=>xx>=a.minX&&xx<=a.maxX&&zz>=a.minZ&&zz<=a.maxZ&&inPolygon(xx,zz,a.footprint)&&!a.holes.some(h=>inPolygon(xx,zz,h))))continue;
        const r=area.kind==='wood'?7+rand()*5:3+rand()*2;
        crowns.push([xx,zz,r]);
      }
    }
    const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshLambertMaterial({flatShading:true}),crowns.length);
    const dummy = new THREE.Object3D();
    crowns.forEach(([x,z,r],i)=>{
      dummy.position.set(x,r*.8,z); dummy.scale.set(r*1.1,r*.87,r); dummy.rotation.y=i; dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix); mesh.setColorAt(i,new THREE.Color(['#769774','#7e9d74','#92ab80'][i%3]));
    });
    mesh.userData.label='Tree canopy';this.pickable.push(mesh);
    this.group.add(mesh);
  }

  addSky() {
    this.skyMaterial = new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,
      uniforms:{sunDirection:{value:new THREE.Vector3(.7,.55,-.45)},daylight:{value:1}},
      vertexShader:`varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 ray; uniform vec3 sunDirection; uniform float daylight; void main(){vec3 r=normalize(ray);float h=smoothstep(-.04,.8,r.y);vec3 c=mix(vec3(.86,.9,.90),vec3(.33,.62,.86),h);float s=max(0.,dot(r,normalize(sunDirection)));c+=vec3(.16,.12,.055)*pow(s,22.)+vec3(.55,.41,.25)*smoothstep(.9996,.99994,s);c=mix(vec3(.30,.40,.50),c,daylight);gl_FragColor=vec4(c,1.);}`
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(4000,32,18),this.skyMaterial);
    this.sky.renderOrder = -1;
    this.group.add(this.sky);
  }

  sunlight(sun) {
    if (!sun) return;
    this.skyMaterial.uniforms.sunDirection.value.set(sun.east,sun.up,-sun.north);
    this.skyMaterial.uniforms.daylight.value = limit((sun.up+.1)*4,.28,1);
  }
}
