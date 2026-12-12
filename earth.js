{
  const globe = document.querySelector('#globe');
  const canvas = document.createElement('canvas');
  const size = 440;
  canvas.width = canvas.height = size;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:3';
  globe.setAttribute('aria-label','Aarde vanuit de ruimte');
  const ctx = canvas.getContext('2d');
  const frame = ctx.createImageData(size,size);
  const vectors = [];
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const u=(2*x+1)/size-1,v=1-(2*y+1)/size,r=u*u+v*v;
    if(r>1)continue;
    const z=Math.sqrt(1-r);
    vectors.push([4*(y*size+x),u,v,z,.58+.42*Math.max(0,.82*z-.35*u+.29*v)]);
  }
  const rad=Math.PI/180, reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let lat=24,lon=0,target=null,pending=null,zoom=1,wantedZoom=1;
  const pin = globe.querySelector('#targetPin');
  window.focusEarth=(a,b,name,overview=false,scale=zoom)=>{
    target=[a,b];pending=[a,b];
    wantedZoom=scale;
    pending.overview=overview;
    pin.classList.remove('show');
    globe.setAttribute('aria-label','Aarde: '+name);
  };
  window.resumeEarth=()=>{
    target=null;pending=null;
    wantedZoom=1;
    pin.classList.remove('show');
    globe.setAttribute('aria-label','Aarde vanuit de ruimte');
  };
  const image=new Image();
  image.onload=()=>{
    const map=document.createElement('canvas');
    const w=map.width=image.naturalWidth,h=map.height=image.naturalHeight;
    const mc=map.getContext('2d');
    mc.drawImage(image,0,0);
    const tex=mc.getImageData(0,0,w,h).data;
    globe.append(canvas);
    globe.querySelector('.world').hidden=true;
    globe.querySelector('.globe-grid').hidden=true;
    if(!document.querySelector('.earth-credit')){
      const credit=document.createElement('a');
      credit.className='earth-credit';
      credit.href='https://www.solarsystemscope.com/textures/';
      credit.textContent='Aardebeeld: Solar System Scope (CC BY 4.0)';
      credit.style.cssText='display:block;text-align:center;color:#aac0d7;font-size:.8rem;margin-top:12px';
      document.querySelector('footer').after(credit);
    }
    let last=0,dirty=true;
    function tick(now){
      requestAnimationFrame(tick);
      if(now-last<48)return;
      const dt=Math.min(100,now-last);last=now;
      const still=reduce.matches||document.body.classList.contains('calm');
      if(Math.abs(wantedZoom-zoom)>.002){
        zoom=still?wantedZoom:zoom+(wantedZoom-zoom)*.12;
        canvas.style.transform='scale('+zoom+')';
      }
      if(target){
        const d=((target[1]-lon+540)%360)-180,e=target[0]-lat;
        if(still||Math.abs(d)+Math.abs(e)<.2){
          [lat,lon]=target;target=null;
          if(!pending.overview)pin.classList.add('show');
        }
        else{lat+=e*.085;lon=(lon+d*.085+360)%360}
        dirty=true;
      }else if(!still&&!pending){lon=(lon+dt*.002)%360;dirty=true}
      if(!dirty)return;
      dirty=false;
      const c=Math.cos(lat*rad),s=Math.sin(lat*rad),offset=lon/360+.5;
      for(const [i,x,y,z,light] of vectors){
        const u=Math.atan2(x,z*c-y*s)/(2*Math.PI)+offset;
        const v=.5-Math.asin(Math.max(-1,Math.min(1,y*c+z*s)))/Math.PI;
        const j=4*(Math.min(h-1,Math.floor(v*h))*w+Math.floor((u-Math.floor(u))*w));
        frame.data[i]=tex[j]*light;frame.data[i+1]=tex[j+1]*light;
        frame.data[i+2]=tex[j+2]*light;frame.data[i+3]=255;
      }
      ctx.putImageData(frame,0,0);
    }
    requestAnimationFrame(tick);
  };
  image.onerror=()=>{globe.querySelector('.world').hidden=true;globe.querySelector('.globe-grid').hidden=true;globe.setAttribute('aria-label','Aardetextuur ontbreekt in ontwikkelkopie');const msg=document.createElement('span');msg.textContent='Aardetextuur ontbreekt';msg.style.cssText='position:absolute;inset:0;display:grid;place-items:center;z-index:5;text-align:center;padding:20px';globe.append(msg);};
  image.src='earth-day.jpg';
}
