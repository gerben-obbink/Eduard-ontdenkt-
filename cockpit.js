(() => {
  const mode = document.body.dataset.cockpit;
  if (mode !== 'world') return;
  if (!window.matchMedia('(orientation: landscape) and (min-width: 701px)').matches) return;

  const stage = document.querySelector('#worldApp');
  if (!stage) {
    console.error('De vlaggencockpit kon niet worden geplaatst.');
    return;
  }

  const artwork = new Image();
  artwork.className = 'cockpit-art';
  artwork.alt = '';
  artwork.setAttribute('aria-hidden', 'true');
  artwork.decoding = 'async';
  artwork.fetchPriority = 'low';
  artwork.addEventListener('error', () => {
    console.error('De cockpitafbeelding kon niet worden geladen.', artwork.src);
    stage.classList.add('cockpit-art-missing');
  }, { once: true });
  stage.prepend(artwork);

  const orbitArtwork = new Image();
  orbitArtwork.className = 'cockpit-orbits';
  orbitArtwork.alt = '';
  orbitArtwork.setAttribute('aria-hidden', 'true');
  orbitArtwork.decoding = 'async';
  orbitArtwork.addEventListener('error', () => {
    console.error('De vaste goudgele banen konden niet worden geladen.', orbitArtwork.src);
  }, { once: true });
  stage.prepend(orbitArtwork);

  const blinkLayer = document.createElement('div');
  blinkLayer.className = 'cockpit-blinks';
  blinkLayer.setAttribute('aria-hidden', 'true');
  const blinkPositions = [
    ['eduard', 17.2, 34.6],
    ['eduard', 19.2, 34.3],
    ['sam', 73.3, 37.6],
    ['sam', 77.6, 37.8],
    ['lisa', 85.55, 42.55],
    ['lisa', 89.25, 42.55]
  ];
  for (const [character, left, top] of blinkPositions) {
    const eye = document.createElement('span');
    eye.className = `cockpit-blink-eye cockpit-blink-eye--${character}`;
    eye.style.left = `${left}%`;
    eye.style.top = `${top}%`;
    blinkLayer.append(eye);
  }
  stage.append(blinkLayer);

  let artworkRequested = false;
  const loadArtwork = () => {
    if (artworkRequested) return;
    artworkRequested = true;
    artwork.src = 'cockpit-overlay.png';
    orbitArtwork.src = 'cockpit-orbits.png';
  };

  const host = document.querySelector('#eduardHost');
  if (host) {
    host.hidden = true;
    host.setAttribute('aria-hidden', 'true');
    host.inert = true;
  }
  else console.error('De interactieve Eduard-avatar ontbreekt.');

  const universeLink = document.querySelector('.universe-link');
  if (universeLink) {
    universeLink.classList.add('cockpit-route');
    universeLink.setAttribute('aria-label', 'Open het universum');
    universeLink.removeAttribute('aria-hidden');
    universeLink.removeAttribute('inert');
    stage.append(universeLink);
  } else {
    console.error('De navigatie naar het universum ontbreekt.');
  }

  const regionButtons = [...stage.querySelectorAll('.continent-bar button')];
  if (!regionButtons.length) {
    console.error('De bestaande continentbediening ontbreekt.');
  } else {
    const regionControls = document.createElement('div');
    regionControls.className = 'cockpit-continent-controls';
    regionControls.setAttribute('role', 'group');
    regionControls.setAttribute('aria-label', 'Kies een continent');

    const label = document.createElement('output');
    label.className = 'cockpit-continent-label';
    label.setAttribute('aria-live', 'polite');

    const updateLabel = () => {
      const current = regionButtons.find(button => button.getAttribute('aria-pressed') === 'true');
      if (!current) return;
      const text = current.textContent.trim().toLocaleUpperCase('nl-NL');
      label.textContent = text.replace('-', '-\n');
      label.setAttribute('aria-label', text);
      label.classList.toggle('is-long', text.length > 10);
      activeRegion = regionButtons.indexOf(current);
    };

    const makeArrow = (className, accessibleName, onClick) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = className;
      button.setAttribute('aria-label', accessibleName);
      button.addEventListener('click', onClick);
      return button;
    };

    let activeRegion = regionButtons.findIndex(button => button.getAttribute('aria-pressed') === 'true');
    const selectRegion = direction => {
      if (activeRegion < 0) activeRegion = 0;
      activeRegion = (activeRegion + direction + regionButtons.length) % regionButtons.length;
      regionButtons[activeRegion].click();
      updateLabel();
    };
    regionButtons.forEach(button => button.addEventListener('click', updateLabel));

    regionControls.append(
      makeArrow('cockpit-arrow cockpit-arrow--continent-previous', 'Vorig continent', () => selectRegion(-1)),
      label,
      makeArrow('cockpit-arrow cockpit-arrow--continent-next', 'Volgend continent', () => selectRegion(1))
    );
    updateLabel();
    stage.append(regionControls);

    const chooseWorld = () => {
      const worldButton = regionButtons.find(button => button.textContent.trim() === 'Wereld');
      if (worldButton) worldButton.click();
    };
    const worldButton = makeButton('cockpit-world-button', 'Toon de hele wereld', chooseWorld);
    const landButton = makeButton('cockpit-land-button', 'Open landen en vlaggen', chooseWorld);
    stage.append(worldButton, landButton);
  }

  const flagControls = document.createElement('div');
  flagControls.className = 'cockpit-flag-controls';
  flagControls.setAttribute('role', 'group');
  flagControls.setAttribute('aria-label', 'Blader door de vlaggen');
  const flagWheel = stage.querySelector('.flag-wheel');
  const flagButtons = flagWheel ? [...flagWheel.querySelectorAll('button')] : [];
  if (!flagButtons.length || !window.EduardFlagWheel) {
    console.error('De bestaande vlaggencarrousel ontbreekt.');
  } else {
    const flagLights = document.createElement('div');
    flagLights.className = 'cockpit-flag-lights';
    flagLights.setAttribute('aria-hidden', 'true');
    flagButtons.forEach((_, index) => {
      const light = document.createElement('span');
      light.className = `cockpit-flag-light cockpit-flag-light--${index + 1}`;
      flagLights.append(light);
    });

    flagControls.append(
      makeButton('cockpit-arrow cockpit-arrow--flag-previous', 'Vorige vlag', window.EduardFlagWheel.previous),
      makeButton('cockpit-arrow cockpit-arrow--flag-next', 'Volgende vlag', window.EduardFlagWheel.next)
    );
    stage.append(flagLights, flagControls);
  }

  function makeButton(className, accessibleName, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.setAttribute('aria-label', accessibleName);
    button.addEventListener('click', onClick);
    return button;
  }

  const startButton = document.querySelector('#welcomeStart');
  if (document.body.classList.contains('welcome-pending') && startButton) {
    startButton.addEventListener('pointerdown', loadArtwork, { once: true });
    startButton.addEventListener('click', loadArtwork, { once: true });
    startButton.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') loadArtwork();
    });
  } else {
    loadArtwork();
  }
})();
