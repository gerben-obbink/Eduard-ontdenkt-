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
    if (key === 'avatar:Sam') return;
    stop();

    const file = window.EduardAudioFiles?.[key];
    if (!file) {
      speakLocally(text);
      return;
    }

    const separator = file.includes("?") ? "&" : "?";
    const audio = new Audio(`${file}${separator}v=1.4-personal`);
    currentAudio = audio;
    audio.addEventListener("ended", () => {
      if (currentAudio !== audio) return;
      currentAudio = undefined;
      window.dispatchEvent(new CustomEvent("eduard-audio-stopped", {
        detail: { audio, reason: "ended" }
      }));
    }, { once: true });
    audio.play().catch(error => {
      if (currentAudio !== audio) return;
      currentAudio = undefined;
      window.dispatchEvent(new CustomEvent("eduard-audio-stopped", {
        detail: { audio, reason: "error" }
      }));
      console.warn('Lokale audio kon niet worden afgespeeld; lokale spraak wordt gebruikt.', error);
      speakLocally(text);
    });
    return audio;
  }

  function stop(expectedAudio) {
    if (expectedAudio && currentAudio !== expectedAudio) return;
    const stoppedAudio = currentAudio;
    if (stoppedAudio) {
      stoppedAudio.pause();
      stoppedAudio.currentTime = 0;
      currentAudio = undefined;
    }
    window.speechSynthesis?.cancel();
    if (stoppedAudio) {
      window.dispatchEvent(new CustomEvent("eduard-audio-stopped", {
        detail: { audio: stoppedAudio, reason: "stopped" }
      }));
    }
  }

  function isPlaying() {
    return Boolean(currentAudio && !currentAudio.ended)
      || Boolean(window.speechSynthesis?.speaking || window.speechSynthesis?.pending);
  }

  window.addEventListener("pagehide", () => stop());
  return { play, stop, isPlaying };
})();
