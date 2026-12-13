(() => {
  const screen = document.querySelector('#welcomeScreen');
  const startButton = document.querySelector('#welcomeStart');
  const worldApp = document.querySelector('#worldApp');
  const universeLink = document.querySelector('.universe-link');
  const eduardHost = document.querySelector('#eduardHost');
  if (!screen || !startButton || !worldApp || !universeLink || !eduardHost) {
    console.error('De welkomstpagina kon niet volledig worden gestart.');
    return;
  }

  const translations = {
    nl: {
      audioKey: 'avatar:Welcome',
      text: 'Hallo, ik ben Eduard!\n\nSamen met mijn honden Sam en Lisa ga ik de wereld ontdekken.\n\nIk hou heel veel van vlaggen. Met mijn vlaggenspel kunnen we alle vlaggen van de hele wereld leren kennen.\n\nMaar we gaan ook de planeten, de sterren en het grote universum ontdekken.\n\nWelkom op mijn website en heel veel plezier!\n\nDruk maar op START!'
    },
    ru: null,
    es: null,
    de: null,
    en: null
  };
  const supportedLanguages = Object.keys(translations);
  const language = supportedLanguages.includes(screen.dataset.language)
    ? screen.dataset.language
    : 'nl';
  const introduction = translations[language] || translations.nl;
  let speechStarted = false;
  let launchStarted = false;

  function startWelcomeSpeech() {
    if (speechStarted) return;
    speechStarted = true;
    if (!window.EduardAudioFiles?.[introduction.audioKey] || !window.EduardAudio?.play) {
      console.error('De lokale welkomstspraak ontbreekt.');
      return;
    }
    window.EduardAudio.play(introduction.audioKey, introduction.text);
  }

  function finishLaunch() {
    worldApp.removeAttribute('aria-hidden');
    worldApp.removeAttribute('inert');
    universeLink.removeAttribute('aria-hidden');
    universeLink.removeAttribute('inert');
    eduardHost.removeAttribute('aria-hidden');
    eduardHost.removeAttribute('inert');
    document.body.classList.remove('welcome-pending');
    screen.remove();

    const focusWorldApp = () => worldApp.focus({ preventScroll: true });
    const onFadeComplete = event => {
      if (event.target !== worldApp || event.propertyName !== 'opacity') return;
      worldApp.removeEventListener('transitionend', onFadeComplete);
      focusWorldApp();
    };
    worldApp.addEventListener('transitionend', onFadeComplete);
    window.setTimeout(() => {
      worldApp.removeEventListener('transitionend', onFadeComplete);
      focusWorldApp();
    }, 800);
  }

  function startLaunch(event) {
    if (launchStarted) return;
    event.preventDefault();
    launchStarted = true;
    startWelcomeSpeech();
    startButton.classList.add('is-pressed');
    startButton.disabled = true;
    window.setTimeout(() => startButton.classList.remove('is-pressed'), 900);
    screen.classList.add('is-launching');

    const launchSound = new Audio('audio/space-launch.wav?v=1.0-welcome');
    launchSound.volume = 0.22;
    launchSound.play().catch(error => {
      console.warn('Het lokale ruimtevaartgeluid kon niet worden afgespeeld.', error);
    });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(finishLaunch, reducedMotion ? 300 : 4300);
  }

  screen.addEventListener('pointerdown', startWelcomeSpeech, { once: true });
  screen.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') startWelcomeSpeech();
  });
  startButton.addEventListener('click', startLaunch);

  if (new URLSearchParams(window.location.search).get('skipWelcome') === '1') {
    finishLaunch();
  }
})();
