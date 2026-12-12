{
  function speak(text, audioKey){
    if(audioKey&&window.EduardAudio){
      window.EduardAudio.play(audioKey,text);
      return;
    }
    window.EduardAudio?.stop();
    if(!('speechSynthesis' in window))return;
    speechSynthesis.cancel();
    const voice=new SpeechSynthesisUtterance(text);
    voice.lang='nl-NL'; voice.rate=.9;
    speechSynthesis.speak(voice);
  }
  const dialog=document.querySelector('#saturn-info');
  if(dialog){
    const tell=()=>speak(['Saturnus.',document.querySelector('#saturn-fact').textContent,document.querySelector('#saturn-next').textContent].join(' '),'planet:Saturnus-dialog');
    document.querySelector('.saturn-trigger').onclick=()=>{dialog.showModal();tell()};
    document.querySelector('#listen-saturn').onclick=tell;
    dialog.addEventListener('close',()=>window.EduardAudio?.stop());
  }
  const grid=document.querySelector('#planet-grid');
  if(grid){
    const worlds=[
      ['Zon','sun-warm.webp','De zon is een ster. Ze geeft ons licht en warmte.'],
      ['Mercurius','planet-mercury.jpg','Mercurius staat het dichtst bij de zon.'],
      ['Venus','planet-venus_atmosphere.jpg','Venus is de heetste planeet van ons zonnestelsel.'],
      ['Aarde','earth-day.jpg','Hier wonen wij. Het blauwe dat je ziet, is water.'],
      ['Mars','planet-mars.jpg','Mars heet ook wel de rode planeet.'],
      ['Jupiter','planet-jupiter.jpg','Jupiter is de grootste planeet van ons zonnestelsel.'],
      ['Saturnus','saturn-view.webp','De ringen van Saturnus bestaan vooral uit stukjes ijs.'],
      ['Uranus','planet-uranus.jpg','Uranus draait als het ware op zijn zij.'],
      ['Neptunus','planet-neptune.jpg','Neptunus staat van de acht planeten het verst van de zon.']
    ];
    let active=3, revealed=false, gesture=null, suppressUntil=0, lastWheel=-Infinity;
    const sizes=[
      'De zon is een ster van gloeiend heet gas. Ze is ongeveer 109 keer zo groot als de aarde.',
      'Mercurius is van steen. Hij is ruim een derde zo groot als de aarde.',
      'Venus is van steen en bijna even groot als de aarde.',
      'De aarde is een planeet van steen, met veel water aan de buitenkant.',
      'Mars is van steen en ongeveer half zo groot als de aarde.',
      'Jupiter bestaat vooral uit gas. Hij is ongeveer 11 keer zo groot als de aarde.',
      'Saturnus bestaat vooral uit gas. Hij is ongeveer 9 keer zo groot als de aarde, zonder zijn ringen.',
      'Uranus is een ijsreus: diep vanbinnen zit onder meer water onder grote druk. Hij is ongeveer 4 keer zo groot als de aarde.',
      'Neptunus is ook een ijsreus. Hij is bijna 4 keer zo groot als de aarde.'
    ];
    const light=['','3 minuten','6 minuten','8 minuten','13 minuten','43 minuten','80 minuten','2 uur en 40 minuten','4 uur en 10 minuten'];
    const travel=[
      '', '', '', 'Met Apollo 8 duurde de reis naar een baan rond de maan ongeveer drie dagen.',
      'Een ruimtesonde van NASA deed ongeveer zeven en een halve maand over de reis naar Mars.',
      '', '', '', ''
    ];
    const solar=document.querySelector('#solar-line'), solarName=document.querySelector('#solar-name'), solarFact=document.querySelector('#solar-fact');
    let solarSpeech=solarFact.textContent, solarAudioKey;
    const solarListen=document.querySelector('#solar-listen');
    const story=document.querySelector('#solar-story'), answer=document.querySelector('#solar-reveal'), hint=document.querySelector('#solar-hint');
    function guess(image,name,fact,spoken,audioKey){
      window.EduardAudio?.stop();
      window.speechSynthesis?.cancel();
      answer.replaceChildren(image);
      answer.disabled=false;
      solarName.textContent=solarFact.textContent='';
      solarListen.hidden=true;hint.hidden=false;
      answer.onclick=()=>{
        answer.disabled=true;hint.hidden=true;
        solarName.textContent=name;solarFact.textContent=fact;solarSpeech=spoken;solarAudioKey=audioKey;
        solarListen.hidden=!window.EduardAudio&&!('speechSynthesis' in window);
        if(!solarListen.hidden)solarListen.focus();else story.querySelector('form button').focus();
        speak(spoken,audioKey);
      };
      story.showModal();answer.focus();
    }
    story.addEventListener('close',()=>window.EduardAudio?.stop());
    solarListen.hidden=!window.EduardAudio&&!('speechSynthesis' in window);
    solarListen.onclick=()=>speak(solarSpeech,solarAudioKey);
    const nameTag=document.querySelector('#planet-name'), factTag=document.querySelector('#planet-fact'), listen=document.querySelector('#planet-listen');
    const cards=[];
    function tell(){
      const [name,,fact]=worlds[active];
      speak(intro(name)+' '+details(active),'planet:'+name);
    }
    function intro(name){return 'Dit is '+(['Zon','Aarde'].includes(name)?'de '+name.toLowerCase():name)+'.'}
    function details(idx){return [worlds[idx][2],sizes[idx],light[idx]?'Zelfs het licht van de zon doet er ongeveer '+light[idx]+' over om hier te komen.':'',travel[idx]].filter(Boolean).join(' ')}
    function reveal(){
      nameTag.textContent=worlds[active][0];factTag.textContent=details(active);revealed=true;
      listen.hidden=!window.EduardAudio&&!('speechSynthesis' in window);
    }
    function render(){
      [-1,0,1].forEach((step,i)=>{
        const card=cards[(active+step+cards.length)%cards.length];
        card.className='planet-card '+(step===0?'planet-current':'planet-neighbor');
        card.setAttribute('aria-label',step===0?'Ontdek '+worlds[active][0]:(step<0?'Vorige: ':'Volgende: ')+worlds[(active+step+cards.length)%cards.length][0]);
        grid.append(card);
      });
      while(grid.children.length>3)grid.firstElementChild.remove();
    }
    function move(step,focus=false){
      window.EduardAudio?.stop();
      window.speechSynthesis?.cancel();
      active=(active+step+worlds.length)%worlds.length; revealed=false;
      nameTag.textContent=factTag.textContent='';listen.hidden=true;render();
      if(focus)grid.querySelector('.planet-current').focus();
    }
    listen.onclick=()=>{if(revealed)tell()};
    for(const [idx,[name,src,fact]] of worlds.entries()){
      const card=document.createElement('button');card.type='button';card.className='planet-card';
      const canvas=document.createElement('canvas');canvas.width=canvas.height=360;canvas.setAttribute('aria-hidden','true');
      card.append(canvas);cards.push(card);
      const point=document.createElement('button');point.type='button';point.className='solar-point';
      point.dataset.planet=['sun','mercury','venus','earth','mars','jupiter','saturn','uranus','neptune'][idx];
      point.style.setProperty('--diameter',[112,26,38,42,30,94,105,66,64][idx]+'px');
      const mini=document.createElement('canvas');mini.width=mini.height=180;mini.setAttribute('aria-hidden','true');
      const label=document.createElement('span');label.textContent=name;point.append(mini,label);solar.append(point);
      point.onclick=()=>{
        if(!img.complete||!img.naturalWidth)return;
        const portrait=document.createElement('canvas');portrait.width=portrait.height=360;
        portrait.getContext('2d').drawImage(canvas,0,0);
        guess(portrait,name,details(idx),intro(name)+' '+details(idx),'planet:'+name);
      };
      card.onclick=e=>{
        if(e.detail&&performance.now()<suppressUntil)return;
        if(idx!==active){move(idx===(active+1)%worlds.length?1:-1,true);return}
        reveal();tell();
      };
      const img=new Image();
      img.onload=()=>{
        const ctx=canvas.getContext('2d');
        if(name!=='Aarde'){
          const scale=360/Math.max(img.height,img.width),w=img.width*scale,h=img.height*scale;
          if(name==='Zon')ctx.drawImage(img,220,105,850,850,0,0,360,360);
          else ctx.drawImage(img,(360-w)/2,(360-h)/2,w,h);
          const pixels=ctx.getImageData(0,0,360,360);
          for(let i=0;i<pixels.data.length;i+=4){
            const x=(i/4%360-180)/180,y=(Math.floor(i/1440)-180)/180;
            const edge=name==='Saturnus'?Math.max(0,Math.min(1,(1-Math.hypot(x,y*1.45))*5)):name==='Zon'?Math.max(0,Math.min(1,(1-Math.hypot(x,y))*8)):1;
            const peak=Math.max(pixels.data[i],pixels.data[i+1],pixels.data[i+2]);
            pixels.data[i+3]*=edge*Math.min(1,Math.max(0,(peak-7)/40));
          }
          ctx.putImageData(pixels,0,0);mini.getContext('2d').drawImage(canvas,0,0,180,180);return;
        }
        const tex=document.createElement('canvas');tex.width=img.width;tex.height=img.height;
        const tc=tex.getContext('2d');tc.drawImage(img,0,0);
        const data=tc.getImageData(0,0,img.width,img.height).data, out=ctx.createImageData(180,180);
        for(let y=0;y<180;y++)for(let x=0;x<180;x++){
          const a=(x-89.5)/86,b=(89.5-y)/86,q=a*a+b*b;if(q>=1)continue;
          const z=Math.sqrt(1-q),w=Math.floor((.5+Math.atan2(a,z)/(2*Math.PI))*img.width),h=Math.floor((.5-Math.asin(b)/Math.PI)*img.height);
          const i=4*(y*180+x),j=4*(h*img.width+w),light=name==='Zon'?1:.45+.55*Math.max(0,.84*z-.42*a+.3*b);
          for(let k=0;k<3;k++)out.data[i+k]=data[j+k]*light;
          out.data[i+3]=255;
        }
        const globe=document.createElement('canvas');globe.width=globe.height=180;
        globe.getContext('2d').putImageData(out,0,0);ctx.drawImage(globe,0,0,360,360);
        mini.getContext('2d').drawImage(canvas,0,0,180,180);
        const mc=mini.getContext('2d'), frame=mc.createImageData(180,180), samples=[];
        for(let y=0;y<180;y++)for(let x=0;x<180;x++){
          const a=(x-89.5)/86,b=(89.5-y)/86,q=a*a+b*b;if(q>=1)continue;
          const z=Math.sqrt(1-q);
          samples.push([4*(y*180+x),Math.atan2(a,z)/(2*Math.PI)+.5,Math.min(img.height-1,Math.floor((.5-Math.asin(b)/Math.PI)*img.height)),.45+.55*Math.max(0,.84*z-.42*a+.3*b)]);
        }
        let last=0, turn=0;
        function spin(now){
          requestAnimationFrame(spin);
          if(now-last<65)return;
          const dt=Math.min(100,now-last);last=now;
          if(document.hidden||story.open||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
          turn=(turn+dt/85000)%1;
          for(const [i,u,y,l] of samples){
            const j=4*(y*img.width+Math.floor(((u+turn)%1)*img.width));
            frame.data[i]=data[j]*l;frame.data[i+1]=data[j+1]*l;frame.data[i+2]=data[j+2]*l;frame.data[i+3]=255;
          }
          mc.putImageData(frame,0,0);
        }
        requestAnimationFrame(spin);
      };
      img.src=src;
      if(name==='Aarde'){
        const moon=document.createElement('button');moon.type='button';moon.className='solar-point solar-moon';
        moon.innerHTML='<img src="moon-view.webp" alt=""><span>Maan</span>';
        moon.onclick=()=>{
          const fact='De maan is van steen en iets meer dan een kwart zo groot als de aarde. Apollo 8 deed ongeveer drie dagen over de reis van een baan rond de aarde naar een baan rond de maan.';
          guess(moon.querySelector('img').cloneNode(),'Maan',fact,'Dit is de maan. '+fact,'planet:Maan');
        };
        solar.append(moon);
      }
    }
    render();
    grid.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1,true)}});
    grid.addEventListener('pointerdown',e=>{gesture={id:e.pointerId,x:e.clientX,y:e.clientY}});
    grid.addEventListener('pointercancel',()=>gesture=null);
    window.addEventListener('pointerup',e=>{
      if(gesture?.id!==e.pointerId)return;
      const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;
      if(Math.abs(dx)>30&&Math.abs(dx)>Math.abs(dy)){suppressUntil=performance.now()+400;move(dx<0?1:-1)}
    });
    grid.addEventListener('wheel',e=>{
      if(Math.abs(e.deltaX)<=Math.abs(e.deltaY)&&!e.shiftKey)return;
      e.preventDefault();if(performance.now()-lastWheel<280)return;
      lastWheel=performance.now();move((e.deltaX||e.deltaY)>0?1:-1);
    },{passive:false});
    window.addEventListener('pagehide',()=>window.EduardAudio?.stop());
  }
}
