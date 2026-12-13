(() => {
  const behind = document.querySelector('.sam-journey--behind');
  const foreground = document.querySelector('.sam-journey--foreground');
  const images = [behind?.querySelector('img'), foreground?.querySelector('img')];
  if (!behind || !foreground || images.some(image => !image)) return;

  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const greetingKey = 'avatar:Sam';
  const greetingText = 'Hi Ed! Woef, woef!';
  let startTimer;
  let progressTimer;
  let animations = [];
  let travelling = false;
  let greeted = false;

  function deferNextJourney(min = 15000, max = 30000) {
    clearTimeout(startTimer);
    startTimer = setTimeout(startJourney, min + Math.random() * (max - min));
  }

  function pauseIfNeeded() {
    if (!travelling) return;
    if (document.hidden || window.scrollY > 40 || document.body.classList.contains('calm') || motionPreference.matches) {
      clearTimeout(progressTimer);
      progressTimer = undefined;
      animations.forEach(animation => animation.pause());
      if (motionPreference.matches) endJourney(false);
      return;
    }

    animations.forEach(animation => animation.play());
    if (progressTimer === undefined) progressTimer = setTimeout(checkProgress, 250);
  }

  function startJourney() {
    startTimer = undefined;
    if (motionPreference.matches) return;
    if (document.hidden || window.scrollY > 40 || document.body.classList.contains('calm')) {
      deferNextJourney(10000, 15000);
      return;
    }
    if (images.some(image => image.complete && !image.naturalWidth)) {
      console.error('Sam kon niet vertrekken omdat zijn afbeelding niet geladen is.');
      return;
    }
    if (!images.every(image => image.complete && image.naturalWidth)) {
      deferNextJourney(2000, 3000);
      return;
    }

    greeted = false;
    behind.classList.remove('is-traveling');
    foreground.classList.remove('is-traveling');
    void behind.offsetWidth;
    behind.classList.add('is-traveling');
    foreground.classList.add('is-traveling');
    animations = [...behind.getAnimations(), ...foreground.getAnimations()];
    if (!animations.length) {
      console.error('Sams animaties konden niet worden gestart.');
      behind.classList.remove('is-traveling');
      foreground.classList.remove('is-traveling');
      deferNextJourney();
      return;
    }

    travelling = true;
    pauseIfNeeded();
  }

  function checkProgress() {
    progressTimer = undefined;
    if (!travelling) return;
    if (document.hidden || window.scrollY > 40 || document.body.classList.contains('calm') || motionPreference.matches) {
      pauseIfNeeded();
      return;
    }

    const elapsed = Number(animations[0].currentTime) || 0;
    const activation = navigator.userActivation;
    if (
      !greeted
      && elapsed >= 104000
      && elapsed < 119000
      && (!activation || activation.hasBeenActive)
      && !window.EduardAudio?.isPlaying?.()
    ) {
      if (!window.EduardAudioFiles?.[greetingKey]) {
        console.error('Sam begroet Eduard niet: het lokale begroetingsbestand ontbreekt.');
        greeted = true;
      } else {
        greeted = true;
        window.EduardAudio.play(greetingKey, greetingText);
      }
    }

    if (elapsed >= 120000) {
      endJourney(true);
      return;
    }
    progressTimer = setTimeout(checkProgress, 250);
  }

  function endJourney(scheduleNext) {
    clearTimeout(progressTimer);
    progressTimer = undefined;
    animations.forEach(animation => animation.cancel());
    animations = [];
    behind.classList.remove('is-traveling');
    foreground.classList.remove('is-traveling');
    travelling = false;
    if (scheduleNext && !motionPreference.matches) deferNextJourney(180000, 300000);
  }

  document.addEventListener('visibilitychange', pauseIfNeeded);
  window.addEventListener('scroll', pauseIfNeeded, { passive: true });
  new MutationObserver(pauseIfNeeded).observe(document.body, {
    attributes: true,
    attributeFilter: ['class']
  });
  motionPreference.addEventListener?.('change', () => {
    if (motionPreference.matches) {
      clearTimeout(startTimer);
      startTimer = undefined;
      if (travelling) endJourney(false);
    } else if (!travelling) {
      deferNextJourney(15000, 20000);
    }
  });
  window.addEventListener('pagehide', () => {
    clearTimeout(startTimer);
    endJourney(false);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted && !motionPreference.matches) deferNextJourney(15000, 20000);
  });

  deferNextJourney();
})();
