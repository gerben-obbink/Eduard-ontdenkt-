const countries = [
  {name:'Nederland', flag:'🇳🇱', x:475, region:'Europa'},
  {name:'Spanje', flag:'🇪🇸', x:455, region:'Europa'},
  {name:'Duitsland', flag:'🇩🇪', x:495, region:'Europa'},
  {name:'Frankrijk', flag:'🇫🇷', x:470, region:'Europa'},
  {name:'China', flag:'🇨🇳', x:725, region:'Azië'},
  {name:'Japan', flag:'🇯🇵', x:830, region:'Azië'},
  {name:'Brazilië', flag:'🇧🇷', x:255, region:'Zuid-Amerika'},
  {name:'Australië', flag:'🇦🇺', x:850, region:'Oceanië'},
  {name:'Verenigde Staten', flag:'🇺🇸', x:170, region:'Noord-Amerika'},
  {name:'Canada', flag:'🇨🇦', x:150, region:'Noord-Amerika'},
  {name:'Zuid-Afrika', flag:'🇿🇦', x:540, region:'Afrika'},
  {name:'Italië', flag:'🇮🇹', x:505, region:'Europa'}
];

const globe = document.querySelector('#globe');
const world = document.querySelector('.world');
const rail = document.querySelector('#flagRail');
const question = document.querySelector('#question');
const answers = document.querySelector('#answers');
const chosenFlag = document.querySelector('#chosenFlag');
const feedback = document.querySelector('#feedback');
const nextButton = document.querySelector('#nextButton');
const status = document.querySelector('#globeStatus');
const taskTitle = document.querySelector('#taskTitle');
const taskText = document.querySelector('#taskText');
const targetPin = document.querySelector('#targetPin');
let current = null;

function renderFlags(){
  rail.innerHTML='';
  countries.slice(0,8).forEach(country=>{
    const button=document.createElement('button');
    button.className='flag-button'; button.type='button'; button.textContent=country.flag;
    button.setAttribute('aria-label',`Kies de vlag van ${country.name}`);
    button.addEventListener('click',()=>chooseFlag(country,button));
    rail.appendChild(button);
  });
}

function chooseFlag(country,button){
  current=country; feedback.textContent=''; feedback.className='feedback'; nextButton.hidden=true;
  document.querySelectorAll('.flag-button').forEach(b=>b.classList.remove('selected'));
  button.classList.add('selected');
  taskTitle.textContent='Kijk naar de wereldbol';
  taskText.textContent='De wereldbol draait naar het land van de vlag.';
  status.textContent='De wereldbol draait…'; targetPin.classList.remove('show'); question.hidden=true;
  const shift=(500-country.x)*.5;
  world.style.transform=`translateX(${shift}%)`;
  window.setTimeout(()=>{
    targetPin.classList.add('show'); status.textContent=`Het land ligt in ${country.region}.`;
    taskTitle.textContent='Welk land is dit?'; taskText.textContent='Kies het antwoord dat bij de vlag hoort.';
    chosenFlag.textContent=country.flag; buildAnswers(country); question.hidden=false;
  },document.body.classList.contains('calm')?50:1900);
}

function buildAnswers(country){
  const others=countries.filter(c=>c!==country).sort(()=>Math.random()-.5).slice(0,2);
  const options=[country,...others].sort(()=>Math.random()-.5); answers.innerHTML='';
  options.forEach(option=>{
    const button=document.createElement('button'); button.className='answer'; button.type='button'; button.textContent=option.name;
    button.addEventListener('click',()=>checkAnswer(option,button)); answers.appendChild(button);
  });
}

function checkAnswer(option,button){
  if(option===current){
    button.classList.add('correct'); feedback.textContent=`Goed gedaan! Dit is ${current.name}.`; feedback.className='feedback good';
    answers.querySelectorAll('button').forEach(b=>b.disabled=true); nextButton.hidden=false;
  }else{
    button.classList.add('wrong'); feedback.textContent='Bijna. Kijk nog eens rustig naar de vlag.'; feedback.className='feedback try';
    window.setTimeout(()=>button.classList.remove('wrong'),700);
  }
}

nextButton.addEventListener('click',()=>{
  current=null; question.hidden=true; nextButton.hidden=true; feedback.textContent=''; targetPin.classList.remove('show');
  taskTitle.textContent='Kies een vlag'; taskText.textContent='Raak een vlag aan. Dan draait de wereldbol naar dat land.'; status.textContent='Kies een vlag om te beginnen.';
  document.querySelectorAll('.flag-button').forEach(b=>b.classList.remove('selected'));
});

document.querySelector('#calmButton').addEventListener('click',event=>{
  const active=document.body.classList.toggle('calm'); event.currentTarget.setAttribute('aria-pressed',String(active));
  event.currentTarget.textContent=active?'Rustige modus aan':'Rustige modus'; globe.classList.add('learn');
});

renderFlags();
window.setTimeout(()=>{globe.classList.add('learn');status.textContent='De leerwereldbol is klaar. Kies een vlag.';},2200);
