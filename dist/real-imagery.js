/* Independent camera coordinates for Google Earth, and a nearby public-road point for Street View. */
function siteToWgs84([east, south]) {
  const origin = NEIGHBOURHOOD.registration.originWgs84;
  return {
    lat: origin.lat - south / 110574.9,
    lon: origin.lon + east / (111319.4908 * Math.cos(radians(1.35)))
  };
}

function nearestThomsonRoad(point) {
  let distance = Infinity, result;
  for (const road of NEIGHBOURHOOD.roads) {
    if (road.name !== 'Upper Thomson Road') continue;
    for (let i = 1; i < road.points.length; i++) {
      const [x,z] = road.points[i-1], [x2,z2] = road.points[i];
      const dx = x2-x, dz = z2-z, length2 = dx*dx + dz*dz;
      if (!length2) continue;
      const t = limit(((point[0]-x)*dx + (point[1]-z)*dz)/length2, 0, 1);
      const nearest = [x+t*dx, z+t*dz];
      const d = Math.hypot(nearest[0]-point[0], nearest[1]-point[1]);
      if (d < distance) { distance=d; result=nearest; }
    }
  }
  return result;
}

function roomCameras(selection) {
  const block=ESTATE_UNITS[selection.block];
  const page=block.plans.find(p => selection.floor>=p.from && selection.floor<=p.to).page;
  const layout=getFlatInterior(page,selection.stack);
  const cameras=layout.windows.filter(w=>w.kind==='W1').map(w=>{
    const point=[(w.a[0]+w.b[0])/2,(w.a[1]+w.b[1])/2];
    const heading=(Math.atan2(w.normal[0],-w.normal[1])*180/Math.PI+360)%360;
    return {room:w.room,point,heading,geo:siteToWgs84(point),height:(selection.floor-1)*STOREY_HEIGHT+WALK_EYE_HEIGHT};
  });
  return cameras.sort((a,b)=>Number(/living/i.test(b.room))-Number(/living/i.test(a.room)));
}

function cameraKml(selection, camera) {
  const escape=text=>String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const name=escape(`Block ${selection.block} ${unitNumber(selection)} · ${camera.room} window`);
  const lon=camera.geo.lon.toFixed(7),lat=camera.geo.lat.toFixed(7),height=camera.height.toFixed(2);
  const viewpoint=`<Camera><longitude>${lon}</longitude><latitude>${lat}</latitude><altitude>${height}</altitude><heading>${camera.heading.toFixed(2)}</heading><tilt>82</tilt><roll>0</roll><altitudeMode>relativeToGround</altitudeMode></Camera>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${name}</name>${viewpoint}<Placemark><name>${name}</name><description>Estimated eye position from the HDB plan. Google Earth supplies the imagery and terrain for this location.</description>${viewpoint}<Style><IconStyle><scale>0</scale></IconStyle><LabelStyle><scale>0</scale></LabelStyle></Style><Point><altitudeMode>relativeToGround</altitudeMode><coordinates>${lon},${lat},${height}</coordinates></Point></Placemark></Document></kml>`;
}

class RealImagery {
  constructor() {
    this.photo=0;
    $('imagery-room').onchange=()=>this.updateCamera();
    $('camera-kml').onclick=()=>this.downloadCamera();
    const tabs=$('imagery-sources');
    const names=[...LOCAL_PHOTOS.map(p=>p.title),'Satellite'];
    names.forEach((name,i)=>{
      const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',String(i===0));
      b.onclick=()=>{this.photo=i;this.showImage();};tabs.append(b);
    });
  }

  show(selection, room) {
    this.selection={...selection};const select=$('imagery-room');
    const previous=room||select.value;
    this.cameras=roomCameras(selection);
    select.replaceChildren(...this.cameras.map(c=>option(c.room,c.room)));
    if(this.cameras.some(c=>c.room===previous)) select.value=previous;
    $('imagery-unit').textContent=`Block ${selection.block} · ${unitNumber(selection)}`;
    this.updateCamera();this.showImage();
  }

  updateCamera() {
    this.camera=this.cameras[$('imagery-room').selectedIndex];
    const {geo,heading,point,height}=this.camera;
    const coords=`${geo.lat.toFixed(6)},${geo.lon.toFixed(6)}`;
    const road=siteToWgs84(nearestThomsonRoad(point));
    const street=new URL('https://www.google.com/maps/@');
    street.search=new URLSearchParams({api:'1',map_action:'pano',viewpoint:`${road.lat.toFixed(6)},${road.lon.toFixed(6)}`,heading:heading.toFixed(1),pitch:'0',fov:'80'});
    $('street-view').href=street.href;
    $('google-earth').href='https://earth.google.com/web/search/'+encodeURIComponent(coords);
    const satellite=new URL('https://www.google.com/maps/@');
    satellite.search=new URLSearchParams({api:'1',map_action:'map',center:coords,zoom:'18',basemap:'satellite'});
    $('satellite-map').href=satellite.href;
    $('imagery-bearing').textContent=`${direction(heading)} · ${Math.round(heading)%360}° · approx. ${height.toFixed(1)} m above ground`;
    const [l,t,r,b]=GROUND_IMAGERY.bounds, marker=$('satellite-marker');
    marker.style.left=((point[0]-l)/(r-l)*100)+'%';marker.style.top=((point[1]-t)/(b-t)*100)+'%';
    marker.style.setProperty('--azimuth',heading+'deg');
  }

  showImage() {
    Array.from($('imagery-sources').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===this.photo));
    const isSatellite=this.photo===LOCAL_PHOTOS.length;
    const p=LOCAL_PHOTOS[this.photo], img=$('real-photo');
    img.src=isSatellite?GROUND_IMAGERY.url:p.src;
    img.alt=isSatellite?'North-up satellite image of Upper Thomson and MacRitchie Reservoir':p.alt;
    $('real-image-frame').classList.toggle('satellite-picture',isSatellite);
    $('satellite-marker').hidden=!isSatellite;
    const caption=$('real-caption');caption.replaceChildren();
    const name=document.createElement('strong');name.textContent=isSatellite?'Upper Thomson · 4 km across':p.title;
    const meta=document.createElement('span');meta.textContent=isSatellite?'25 Mar 2026 · 10 m per pixel · Arrow shows the selected window facing':`Ground photograph · ${p.date}`;
    caption.append(name,meta);
    const source=$('photo-credit'),license=$('photo-license');
    source.href=isSatellite?GROUND_IMAGERY.sourceUrl:p.sourceUrl;source.textContent=isSatellite?GROUND_IMAGERY.attribution:p.credit;
    license.href=isSatellite?GROUND_IMAGERY.licenceUrl:p.licenseUrl;license.textContent=isSatellite?'Sentinel data terms':p.license;
  }

  downloadCamera() {
    const blob=new Blob([cameraKml(this.selection,this.camera)],{type:'application/vnd.google-earth.kml+xml'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;
    const room=this.camera.room.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
    a.download=`Lakeview-${this.selection.block}-${pad(this.selection.floor)}-${this.selection.stack}-${room}.kml`;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
}
