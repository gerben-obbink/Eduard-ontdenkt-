(() => {
  document.querySelectorAll('.eduard-host').forEach(host => {
    const button = host.querySelector('button');
    const status = host.querySelector('.eduard-host__status');
    const labels = {
      start: host.dataset.startLabel || 'Luister naar Eduard',
      stop: host.dataset.stopLabel || 'Stop Eduards introductie',
      speaking: host.dataset.speakingLabel || 'Eduard vertelt zijn verhaal.'
    };
    const configPath = host.dataset.intro || 'avatar-intro.json';
    let audio;
    let finishedTimer;

    function setSpeaking(speaking) {
      host.dataset.speaking = String(speaking);
      button.setAttribute('aria-pressed', String(speaking));
      button.setAttribute('aria-label', speaking ? labels.stop : labels.start);
      status.textContent = speaking ? labels.speaking : '';
    }

    function celebrate() {
      host.classList.remove('is-finished');
      void host.offsetWidth;
      host.classList.add('is-finished');
      clearTimeout(finishedTimer);
      finishedTimer = setTimeout(() => host.classList.remove('is-finished'), 1300);
    }

    window.addEventListener('eduard-audio-stopped', event => {
      if (!audio || event.detail.audio !== audio) return;
      const finished = event.detail.reason === 'ended';
      audio = undefined;
      setSpeaking(false);
      if (finished) celebrate();
    });

    fetch(`${configPath}?v=1.6-universe`, { cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error(`Intro ophalen: HTTP ${response.status}`);
        return response.json();
      })
      .then(config => {
        const requestedLanguage = document.documentElement.lang.split('-')[0];
        const language = config.translations[requestedLanguage] ? requestedLanguage : config.defaultLanguage;
        const intro = config.translations[language];
        if (!intro || !window.EduardAudioFiles?.[intro.audioKey]) {
          throw new Error(`Introductie of audio ontbreekt voor taal ${language}.`);
        }

        button.disabled = false;
        button.addEventListener('click', () => {
          if (audio) {
            window.EduardAudio.stop(audio);
            return;
          }

          window.EduardAudio.stop();
          window.speechSynthesis?.cancel();
          host.classList.remove('is-reacting');
          void host.offsetWidth;
          host.classList.add('is-reacting');
          setTimeout(() => host.classList.remove('is-reacting'), 700);
          audio = window.EduardAudio.play(intro.audioKey, intro.text);
          if (audio) setSpeaking(true);
        });
      })
      .catch(error => {
        console.error('Eduards introductie kon niet worden geladen.', error);
        button.disabled = true;
        status.textContent = 'Eduards introductie is tijdelijk niet beschikbaar.';
      });
  });
})();
