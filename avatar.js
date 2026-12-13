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
    let intro;
    let sequence;
    let sequenceTimer;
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

    function stopNarration() {
      const activeAudio = audio;
      audio = undefined;
      sequence = undefined;
      clearTimeout(sequenceTimer);
      if (activeAudio) window.EduardAudio.stop(activeAudio);
      else window.EduardAudio.stop();
      setSpeaking(false);
      if (host.classList.contains('is-departing')) window.UniverseEffects?.finishDeparture();
      else window.UniverseEffects?.cancelStory();
    }

    function playSegment() {
      if (!sequence) return;
      const segment = sequence.segments[sequence.index];
      if (segment.onStart === 'show-ufo') window.UniverseEffects?.showStoryUfo();
      if (segment.onStart === 'departure') window.UniverseEffects?.startDeparture();

      audio = window.EduardAudio.play(segment.audioKey, segment.text);
      if (!audio) {
        stopNarration();
        return;
      }
      setSpeaking(true);

      if (segment.flightRange) {
        const [from, to] = segment.flightRange;
        const updateFlight = () => {
          if (audio.duration > 0) {
            const progress = Math.min(1, audio.currentTime / audio.duration);
            window.UniverseEffects?.setDepartureProgress(from + (to - from) * progress);
          }
        };
        audio.addEventListener('loadedmetadata', updateFlight);
        audio.addEventListener('timeupdate', updateFlight);
      }
    }

    window.addEventListener('eduard-audio-stopped', event => {
      if (!audio || event.detail.audio !== audio) return;
      audio = undefined;
      if (event.detail.reason === 'ended' && sequence) {
        const segment = sequence.segments[sequence.index];
        if (segment.onEnd === 'complete') window.UniverseEffects?.completeStory();
        if (sequence.index + 1 < sequence.segments.length) {
          sequence.index += 1;
          sequenceTimer = setTimeout(playSegment, 260);
          return;
        }
        sequence = undefined;
        setSpeaking(false);
        if (!host.classList.contains('eduard-host--astronaut')) celebrate();
        return;
      }

      sequence = undefined;
      clearTimeout(sequenceTimer);
      setSpeaking(false);
      if (event.detail.reason === 'ended' && !host.classList.contains('eduard-host--astronaut')) celebrate();
      if (host.classList.contains('is-departing')) window.UniverseEffects?.finishDeparture();
      else window.UniverseEffects?.cancelStory();
    });

    fetch(`${configPath}?v=1.8-universe`, { cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error(`Intro ophalen: HTTP ${response.status}`);
        return response.json();
      })
      .then(config => {
        const requestedLanguage = document.documentElement.lang.split('-')[0];
        const language = config.translations[requestedLanguage] ? requestedLanguage : config.defaultLanguage;
        intro = config.translations[language];
        const requiredAudioKeys = intro?.segments?.length
          ? intro.segments.map(segment => segment.audioKey)
          : [intro?.audioKey];
        if (!intro || requiredAudioKeys.some(key => !window.EduardAudioFiles?.[key])) {
          throw new Error(`Introductie of audio ontbreekt voor taal ${language}.`);
        }

        button.disabled = false;
        button.addEventListener('click', () => {
          if (audio || sequence) {
            stopNarration();
            return;
          }
          if (host.classList.contains('is-departing') || host.classList.contains('is-gone')) return;

          window.EduardAudio.stop();
          window.speechSynthesis?.cancel();
          host.classList.remove('is-reacting');
          void host.offsetWidth;
          host.classList.add('is-reacting');
          setTimeout(() => host.classList.remove('is-reacting'), 700);
          if (intro.segments?.length) {
            sequence = { segments: intro.segments, index: 0 };
            setSpeaking(true);
            playSegment();
          } else {
            audio = window.EduardAudio.play(intro.audioKey, intro.text);
            if (audio) setSpeaking(true);
          }
        });
      })
      .catch(error => {
        console.error('Eduards introductie kon niet worden geladen.', error);
        button.disabled = true;
        status.textContent = 'Eduards introductie is tijdelijk niet beschikbaar.';
      });
  });
})();
