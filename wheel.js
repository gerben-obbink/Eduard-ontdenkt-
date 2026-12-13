const catalog = [...countryData, antarcticaFlag];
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
card.innerHTML='<div class="flag-wheel" role="group" aria-label="Vlaggenrad"><button class="neighbor" type="button"></button><button class="neighbor" type="button"></button><button class="active-flag" type="button" aria-label="Ontdek deze vlag"></button><button class="neighbor" type="button"></button><button class="neighbor" type="button"></button></div><div class="flag-display"><p class="flag-prompt">Kies een vlag en ontdek het land</p><div class="reveal" aria-live="polite"></div><p class="country-fact" hidden></p><button class="replay quiet-button" type="button" aria-label="Luister opnieuw" hidden>🔊</button></div>';
const wheel=card.querySelector('.flag-wheel'), buttons=[...wheel.children], nameBox=card.querySelector('.reveal'), replay=card.querySelector('.replay'), factBox=card.querySelector('.country-fact'), promptBox=card.querySelector('.flag-prompt');
const flagDisplay=card.querySelector('.flag-display');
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
    promptBox.hidden=name==='Antarctica';
    flagDisplay.classList.toggle('is-revealed',name==='Antarctica');
    nameBox.textContent=name==='Antarctica'?'Antarctica heeft geen landen. De True South-vlag is een onofficieel ontwerp.':'';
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
  promptBox.hidden=true;
  if(!items.length)return;
  buttons.forEach((b,k)=>{
    const offset=k-2;
    b.style.visibility=items.length===1&&offset!==0?'hidden':'visible';
    const item=items[wrap(index+offset)];
    const flag=item[5];
    b.classList.toggle('active-flag',offset===0);
    b.classList.toggle('neighbor',offset!==0);
    b.setAttribute('aria-label',offset===0?`Ontdek de vlag van ${item[0]}`:`Toon de vlag van ${item[0]}`);
    b.innerHTML=/^[a-z]{2}(?:-[a-z]{2})?$/.test(flag)?'<img alt="" src="flag-'+flag+'.svg">':'<svg viewBox="0 0 90 60" aria-hidden="true">'+flag+'</svg>';
  });
}
function move(by){
  if(items.length<2)return;
  window.EduardAudio?.stop();
  if('speechSynthesis' in window) speechSynthesis.cancel();
  index=wrap(index+by); revealed=false; nameBox.textContent=''; factBox.hidden=true; promptBox.hidden=true; flagDisplay.classList.remove('is-revealed'); replay.hidden=true; render();
  const [name,lat,lon,,,code]=items[index];
  window.focusEarth?.(lat,lon,name,false,undefined,code);
}
window.EduardFlagWheel={
  previous:()=>move(-1),
  next:()=>move(1)
};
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
  const narration=[where,fact].filter(Boolean).join(' ');
  const hasIntro=narration.toLocaleLowerCase('nl-NL').startsWith(`dit is ${name.toLocaleLowerCase('nl-NL')},`);
  const story=[items[index][9]||hasIntro?'':`Dit is de vlag van ${name}.`,where,fact].filter(Boolean).join(' ');
  window.EduardAudio?.play(items[index][9]||'country:'+name,story);
}
buttons.forEach((button,buttonIndex)=>{
  button.onclick=()=>{
    const offset=buttonIndex-2;
    if(offset){move(offset<0?-1:1);return}
    if(performance.now()-swipedAt<350)return;
    flagDisplay.classList.add('is-revealed');
    const [name]=items[index];
    promptBox.hidden=true;
    nameBox.textContent=name; revealed=true; replay.hidden=!window.EduardAudio&&!('speechSynthesis' in window);
    factBox.textContent=items[index][4];
    factBox.hidden=false;
    window.focusEarth?.(items[index][1],items[index][2],name,false,undefined,items[index][5]);
    speakCountry();
    document.querySelector('#globeStatus').textContent='';
  };
});
replay.onclick=()=>{if(revealed)speakCountry()};
wheel.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?1:-1);buttons[2].focus()}});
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
