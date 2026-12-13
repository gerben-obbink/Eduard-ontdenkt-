(() => {
  const behind = document.querySelector('.sam-journey--behind');
  const foreground = document.querySelector('.sam-journey--foreground');
  const images = [behind?.querySelector('img'), foreground?.querySelector('img')];
  if (!behind || !foreground || images.some(image => !image)) return;

  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let startTimer;
  let progressTimer;
  let animations = [];
  let travelling = false;

  function isJourneyPaused() {
    return document.hidden
      || window.scrollY > 40
      || document.body.classList.contains('calm')
      || document.body.classList.contains('welcome-pending')
      || motionPreference.matches;
  }

  function deferNextJourney(min = 15000, max = 30000) {
    clearTimeout(startTimer);
    startTimer = setTimeout(startJourney, min + Math.random() * (max - min));
  }

  function pauseIfNeeded() {
    if (!travelling) return;
    if (isJourneyPaused()) {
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
    if (
      document.body.dataset.cockpit === 'world'
      && matchMedia('(orientation: landscape) and (min-width: 701px)').matches
      && !document.body.classList.contains('welcome-pending')
    ) return;
    if (motionPreference.matches) return;
    if (isJourneyPaused()) {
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
    if (isJourneyPaused()) {
      pauseIfNeeded();
      return;
    }

    const elapsed = Number(animations[0].currentTime) || 0;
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
