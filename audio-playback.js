window.EduardAudio = (() => {
  let currentAudio;

  function speakLocally(text) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'nl-NL';
    utterance.rate = 0.9;
    speechSynthesis.speak(utterance);
  }

  function play(key, text) {
    currentAudio?.pause();
    currentAudio = undefined;
    window.speechSynthesis?.cancel();

    const file = window.EduardAudioFiles?.[key];
    if (!file) {
      speakLocally(text);
      return;
    }

    const separator = file.includes("?") ? "&" : "?";
    const audio = new Audio(`${file}${separator}v=1.4-personal`);
    currentAudio = audio;
    audio.addEventListener("ended", () => {
      if (currentAudio === audio) currentAudio = undefined;
    }, { once: true });
    audio.play().catch(error => {
      if (currentAudio !== audio) return;
      currentAudio = undefined;
      console.warn('Lokale audio kon niet worden afgespeeld; lokale spraak wordt gebruikt.', error);
      speakLocally(text);
    });
  }

  function stop() {
    currentAudio?.pause();
    currentAudio = undefined;
    window.speechSynthesis?.cancel();
  }

  window.addEventListener("pagehide", stop);
  return { play, stop };
})();
