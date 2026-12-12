const catalog = [
  ['Spanje',40,-4,'Spanje ligt in Zuid-Europa.','In Spanje groeien veel sinaasappels.','<path fill="#aa151b" d="M0 0h90v60H0z"/><path fill="#f1bf00" d="M0 15h90v30H0z"/><path fill="#aa151b" d="M22 24h9v12h-9z"/>'],
  ['Duitsland',51,10,'Duitsland ligt in Europa, naast Nederland.','Je kunt er kastelen op heuvels zien.','<path d="M0 0h90v20H0z"/><path fill="#d00" d="M0 20h90v20H0z"/><path fill="#ffce00" d="M0 40h90v20H0z"/>'],
  ['Denemarken',56,10,'Denemarken ligt in Noord-Europa.','LEGO is daar bedacht.','<path fill="#c8102e" d="M0 0h90v60H0z"/><path stroke="white" stroke-width="8" d="M32 0v60M0 30h90"/>'],
  ['Jamaica',18,-77,'Jamaica ligt in de Caribische Zee.','Reggaemuziek komt daarvandaan.','<path fill="#009b3a" d="M0 0h90v60H0z"/><path d="M0 0l45 30L0 60zm90 0L45 30l45 30z"/><path stroke="#fed100" stroke-width="9" d="m0 0 90 60m0-60L0 60"/>']
];
catalog.forEach((item,i)=>item[6]=i<3?'Europa':'Noord-Amerika');
catalog.splice(0,3,...europeFlags);
catalog.push(
  ['Japan',36,138,'Japan ligt in Azië.','Japan bestaat uit eilanden.','jp','Azië'],
  ['Zuid-Afrika',-29,25,'Zuid-Afrika ligt in Afrika.','Er leven olifanten.','za','Afrika'],
  ['Brazilië',-12,-53,'Brazilië ligt in Zuid-Amerika.','Een groot deel van het Amazonewoud ligt hier.','br','Zuid-Amerika'],
  ['Australië',-25,134,'Australië ligt in Oceanië.','Hier leven kangoeroes.','au','Oceanië']
);
const regions={
  Wereld:null,Europa:[49,15,2.1],Afrika:[6,19,1.42],Azië:[39,94,1.35],
  'Noord-Amerika':[35,-96,1.42],'Zuid-Amerika':[-16,-60,1.48],
  Oceanië:[-24,148,1.45],Antarctica:[-90,0,1.35]
};
let items=catalog, region='Wereld';
const globe=document.querySelector('#globe');
const card=document.querySelector('.game-card');
document.title='Eduard ontdekt';
document.querySelector('.brand strong').textContent='Eduard ontdekt';
document.querySelector('.brand small').hidden=true;
document.querySelector('.intro').hidden=true;
document.querySelector('.play-area').classList.add('wheel-layout');
card.innerHTML='<div class="flag-wheel" aria-label="Vlaggenrad"><button class="neighbor" aria-label="Vorige vlag"></button><button class="active-flag" aria-label="Ontdek deze vlag"></button><button class="neighbor" aria-label="Volgende vlag"></button></div><p>Tik op de middelste vlag</p><div class="reveal" aria-live="polite"></div><button class="replay quiet-button" type="button" aria-label="Luister opnieuw" hidden>🔊</button>';
const wheel=card.querySelector('.flag-wheel'), buttons=[...wheel.children], nameBox=card.querySelector('.reveal'), replay=card.querySelector('.replay');
const factBox=document.createElement('p');
factBox.className='country-fact';
factBox.hidden=true;
nameBox.after(factBox);
const regionBar=document.createElement('nav');
regionBar.className='continent-bar';
regionBar.setAttribute('aria-label','Kies een continent');
document.querySelector('.play-area').before(regionBar);
for(const name of Object.keys(regions)){
  const b=document.createElement('button');
  b.type='button'; b.className='quiet-button'; b.textContent=name;
  b.setAttribute('aria-pressed',String(name===region));
  b.onclick=()=>{
    region=name; items=name==='Wereld'?catalog:catalog.filter(item=>item[6]===name);
    for(const button of regionBar.children)button.setAttribute('aria-pressed',String(button===b));
    index=0; revealed=false; replay.hidden=true;
    factBox.hidden=true;
    nameBox.textContent=name==='Antarctica'?'Antarctica heeft geen landenvlaggen.':'';
    const view=regions[name];
    if(view)window.focusEarth(view[0],view[1],name,true,view[2]);
    else window.resumeEarth();
    say(name==='Antarctica'?'Dit is Antarctica. Hier zijn geen landen.':name);
    render();
  };
  regionBar.append(b);
}
let index=0, revealed=false, startX, startY, swipedAt=-Infinity;
const wrap=n=>(n+items.length)%items.length;
function render(){
  wheel.hidden=!items.length;
  card.querySelector('p').hidden=!items.length;
  if(!items.length)return;
  buttons.forEach((b,k)=>{
    b.style.visibility=items.length===1&&k!==1?'hidden':'visible';
    const flag=items[wrap(index+k-1)][5];
    b.innerHTML=flag.length===2?'<img alt="" src="flag-'+flag+'.svg">':'<svg viewBox="0 0 90 60" aria-hidden="true">'+flag+'</svg>';
  });
}
function move(by){
  if(items.length<2)return;
  const view=regions[region];
  if(view)window.focusEarth(view[0],view[1],region,true,view[2]);
  else window.resumeEarth();
  window.EduardAudio?.stop();
  if('speechSynthesis' in window) speechSynthesis.cancel();
  index=wrap(index+by); revealed=false; nameBox.textContent=''; factBox.hidden=true; replay.hidden=true; render();
}
let currentUtterance;
function say(text){
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
  const synth=window.speechSynthesis;
  window.EduardAudio?.stop();
  if(synth.speaking||synth.pending)synth.cancel();
  if(synth.paused)synth.resume();
  const voices=synth.getVoices();
  const dutch=voices.find(v=>v.lang.toLowerCase()==='nl-nl')||voices.find(v=>/^nl[-_]/i.test(v.lang));
  currentUtterance=new SpeechSynthesisUtterance(text);
  currentUtterance.lang=dutch?.lang||'nl-NL';
  currentUtterance.rate=.9;
  if(dutch)currentUtterance.voice=dutch;
  currentUtterance.onerror=e=>console.warn('Spraak:',e.error);
  synth.speak(currentUtterance);
}
function speakCountry(){
  const [name,,,where,fact]=items[index];
  const story=['Dit is de vlag van '+name+'.',where,fact].filter(Boolean).join(' ');
  window.EduardAudio?.play('country:'+name,story);
}
buttons[0].onclick=()=>move(-1);
buttons[2].onclick=()=>move(1);
buttons[1].onclick=()=>{
  if(performance.now()-swipedAt<350)return;
  const [name,lat,lon]=items[index];
  nameBox.textContent=name; revealed=true; replay.hidden=!window.EduardAudio&&!('speechSynthesis' in window);
  factBox.textContent=items[index][4];
  factBox.hidden=false;
  speakCountry();
  window.focusEarth?.(lat,lon,name,false,regions[region]?.[2]??1);
  document.querySelector('#globeStatus').textContent='';
};
replay.onclick=()=>{if(revealed)speakCountry()};
wheel.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?1:-1);buttons[1].focus()}});
wheel.addEventListener('pointerdown',e=>{startX=e.clientX;startY=e.clientY});
wheel.addEventListener('pointercancel',()=>startX=undefined);
wheel.addEventListener('pointerup',e=>{if(startX!==undefined&&Math.abs(e.clientX-startX)>30&&Math.abs(e.clientX-startX)>Math.abs(e.clientY-startY)){swipedAt=performance.now();move(e.clientX<startX?1:-1)} startX=undefined});
wheel.addEventListener('click',e=>{if(performance.now()-swipedAt<350)e.stopImmediatePropagation()},true);
let lastWheel=-Infinity;
wheel.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY)||e.shiftKey){e.preventDefault();if(performance.now()-lastWheel>280){lastWheel=performance.now();move((e.deltaX||e.deltaY)>0?1:-1)}}},{passive:false});
document.querySelector('#calmButton').onclick=e=>{const on=document.body.classList.toggle('calm');e.currentTarget.setAttribute('aria-pressed',String(on));globe.classList.add('learn')};
document.querySelector('#globeStatus').textContent='';
setTimeout(()=>globe.classList.add('learn'),1800);
render();
