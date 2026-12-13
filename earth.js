{
  const globe = document.querySelector('#globe');
  const pin = globe.querySelector('#targetPin');
  const pinLabel = pin.querySelector('.target-label');
  const status = document.querySelector('#globeStatus');
  const size = 440;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';
  const ctx = canvas.getContext('2d');
  const frame = ctx.createImageData(size, size);
  const screen = new Float32Array(size * size * 2);
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      screen[i * 2] = (2 * x + 1) / size - 1;
      screen[i * 2 + 1] = 1 - (2 * y + 1) / size;
    }
  }

  const boundaryCanvas = document.createElement('canvas');
  boundaryCanvas.id = 'country-boundaries-layer';
  boundaryCanvas.width = boundaryCanvas.height = size;
  boundaryCanvas.setAttribute('aria-hidden', 'true');
  boundaryCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none';
  const boundaryContext = boundaryCanvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const rad = Math.PI / 180;
  let lat = 24;
  let lon = 0;
  let zoom = 1;
  let camera = null;
  let spinning = true;
  let activeBoundary = null;
  let boundariesPromise = null;
  let focusRequest = 0;

  function loadBoundaries() {
    if (!boundariesPromise) {
      boundariesPromise = fetch('country-boundaries.json', { cache: 'force-cache' })
        .then(response => {
          if (!response.ok) throw new Error(`Landsgrenzen laden: HTTP ${response.status}`);
          return response.json();
        })
        .then(data => {
          if (data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
            throw new Error('Ongeldig bestand met landsgrenzen');
          }
          return new Map(data.features.map(feature => [feature.properties.code, feature]));
        })
        .catch(error => {
          boundariesPromise = null;
          throw error;
        });
    }
    return boundariesPromise;
  }

  function startCamera(latitude, longitude, name, overview, scale, feature) {
    activeBoundary = feature;
    camera = {
      latitude,
      longitude,
      name,
      overview,
      scale: Math.max(1, Math.min(32, scale)),
      phase: zoom > 1.015 ? 'zoom-out' : 'rotate'
    };
    spinning = false;
    pinLabel.textContent = overview ? '' : name;
    pin.classList.remove('show');
    status.classList.remove('error');
    globe.setAttribute('aria-label', overview ? 'Aarde vanuit de ruimte' : `Aarde: ${name}`);
    status.textContent = '';
  }

  window.focusEarth = (latitude, longitude, name, overview = false, scale, code) => {
    const request = ++focusRequest;
    pin.classList.remove('show');
    pinLabel.textContent = '';
    activeBoundary = null;
    status.classList.remove('error');
    status.textContent = '';

    if (overview) {
      startCamera(latitude, longitude, name, true, scale || 1, null);
      return;
    }

    status.textContent = `Kaartinformatie voor ${name} laden.`;
    loadBoundaries().then(boundaries => {
      if (request !== focusRequest) return;
      const feature = boundaries.get(code);
      if (!feature) throw new Error(`Geen landsgrens beschikbaar voor ${name} (${code})`);
      const targetScale = Number.isFinite(feature.properties.zoom)
        ? feature.properties.zoom
        : 2;
      startCamera(latitude, longitude, name, false, scale || targetScale, feature);
    }).catch(error => {
      if (request !== focusRequest) return;
      console.error(`Geografische gegevens voor ${name} konden niet worden geladen.`, error);
      startCamera(latitude, longitude, name, false, scale || 2, null);
      status.classList.add('error');
      status.textContent = `De kaartgrens voor ${name} kon niet worden geladen.`;
    });
  };

  window.resumeEarth = () => {
    window.focusEarth(24, 0, 'Wereld', true, 1);
    spinning = true;
  };

  function drawBoundaries() {
    boundaryContext.clearRect(0, 0, size, size);
    if (!activeBoundary) return;
    if (!window.d3 || !window.d3.geoOrthographic || !window.d3.geoPath) {
      throw new Error('De lokale D3-geografische projectie ontbreekt.');
    }

    const projection = window.d3.geoOrthographic()
      .clipAngle(90)
      .precision(0.2)
      .rotate([-lon, -lat, 0])
      .scale(half * zoom)
      .translate([half, half]);
    const path = window.d3.geoPath(projection, boundaryContext);

    boundaryContext.save();
    boundaryContext.beginPath();
    boundaryContext.arc(half, half, half, 0, Math.PI * 2);
    boundaryContext.clip();
    boundaryContext.beginPath();
    path(activeBoundary);
    boundaryContext.fillStyle = 'rgba(107, 230, 190, 0.24)';
    boundaryContext.fill('evenodd');
    boundaryContext.strokeStyle = 'rgba(202, 255, 235, 0.94)';
    boundaryContext.lineWidth = Math.max(1.2, size / 440);
    boundaryContext.shadowColor = 'rgba(91, 255, 204, 0.72)';
    boundaryContext.shadowBlur = size / 55;
    boundaryContext.stroke();
    boundaryContext.restore();
  }

  const image = new Image();
  image.onload = () => {
    const sourceWidth = Math.min(image.naturalWidth, 4096);
    const sourceHeight = Math.round(image.naturalHeight * sourceWidth / image.naturalWidth);
    const map = document.createElement('canvas');
    map.width = sourceWidth;
    map.height = sourceHeight;
    const mapContext = map.getContext('2d', { willReadFrequently: true });
    mapContext.drawImage(image, 0, 0, sourceWidth, sourceHeight);
    const texture = mapContext.getImageData(0, 0, sourceWidth, sourceHeight).data;

    globe.append(canvas);
    globe.insertBefore(boundaryCanvas, pin);
    globe.querySelector('.world').hidden = true;
    globe.querySelector('.globe-grid').hidden = true;
    if (!document.querySelector('.earth-credit')) {
      const credit = document.createElement('p');
      credit.className = 'earth-credit';
      credit.style.cssText = 'display:block;text-align:center;color:#aac0d7;font-size:.8rem;margin-top:12px';
      credit.append('Aardebeeld: ');
      const source = document.createElement('a');
      source.href = 'https://www.solarsystemscope.com/textures/';
      source.textContent = 'Solar System Scope, 8K Earth Day Map';
      credit.append(source, ' (');
      const license = document.createElement('a');
      license.href = 'https://creativecommons.org/licenses/by/4.0/';
      license.textContent = 'CC BY 4.0';
      credit.append(license, '). Afbeelding ongewijzigd.');
      document.querySelector('footer').after(credit);
    }

    let last = 0;
    let dirty = true;
    function tick(now) {
      requestAnimationFrame(tick);
      if (now - last < 48) return;
      const dt = Math.min(100, now - last);
      last = now;
      const still = reduce.matches || document.body.classList.contains('calm');

      if (camera) {
        const factor = still ? 1 : 1 - Math.exp(-dt / 390);
        if (camera.phase === 'zoom-out') {
          zoom += (1 - zoom) * (still ? 1 : 1 - Math.exp(-dt / 540));
          if (Math.abs(zoom - 1) < 0.012) {
            zoom = 1;
            camera.phase = 'rotate';
          }
          dirty = true;
        } else if (camera.phase === 'rotate') {
          const longitudeDelta = ((camera.longitude - lon + 540) % 360) - 180;
          const latitudeDelta = camera.latitude - lat;
          if (still || Math.abs(longitudeDelta) + Math.abs(latitudeDelta) < 0.18) {
            lat = camera.latitude;
            lon = camera.longitude;
            camera.phase = 'zoom-in';
          } else {
            lat += latitudeDelta * factor;
            lon = (lon + longitudeDelta * factor + 360) % 360;
          }
          dirty = true;
        } else {
          zoom += (camera.scale - zoom) * (still ? 1 : 1 - Math.exp(-dt / 680));
          if (still || Math.abs(camera.scale - zoom) < 0.018) {
            zoom = camera.scale;
            const completed = camera;
            camera = null;
            if (!completed.overview) {
              pin.classList.add('show');
            } else if (completed.name === 'Wereld') {
              spinning = true;
            }
          }
          dirty = true;
        }
      } else if (spinning && !still && !document.hidden) {
        lon = (lon + dt * 0.002 + 360) % 360;
        dirty = true;
      }

      if (!dirty) return;
      dirty = false;
      const cosine = Math.cos(lat * rad);
      const sine = Math.sin(lat * rad);
      const offset = lon / 360 + 0.5;

      for (let pixel = 0; pixel < size * size; pixel++) {
        const i = pixel * 4;
        const u = screen[pixel * 2] / zoom;
        const v = screen[pixel * 2 + 1] / zoom;
        const radius = u * u + v * v;
        if (radius > 1) {
          frame.data[i + 3] = 0;
          continue;
        }
        const z = Math.sqrt(1 - radius);
        const worldU = Math.atan2(u, z * cosine - v * sine) / (2 * Math.PI) + offset;
        const worldV = 0.5 - Math.asin(Math.max(-1, Math.min(1, v * cosine + z * sine))) / Math.PI;
        const mapX = Math.floor((worldU - Math.floor(worldU)) * sourceWidth);
        const mapY = Math.min(sourceHeight - 1, Math.max(0, Math.floor(worldV * sourceHeight)));
        const source = 4 * (mapY * sourceWidth + mapX);
        const directionalLight = 0.58 + 0.42 * Math.max(0, 0.82 * z - 0.35 * u + 0.29 * v);
        const limb = Math.max(0, Math.min(1, (radius - 0.9) / 0.1));
        const light = directionalLight + (0.92 - directionalLight) * limb;
        frame.data[i] = texture[source] * light;
        frame.data[i + 1] = texture[source + 1] * light;
        frame.data[i + 2] = texture[source + 2] * light;
        frame.data[i + 3] = 255;
      }
      ctx.putImageData(frame, 0, 0);
      drawBoundaries();
    }
    requestAnimationFrame(tick);
  };
  image.onerror = () => {
    globe.querySelector('.world').hidden = true;
    globe.querySelector('.globe-grid').hidden = true;
    globe.setAttribute('aria-label', 'Aardetextuur ontbreekt in ontwikkelkopie');
    const message = document.createElement('span');
    message.textContent = 'Aardetextuur ontbreekt';
    message.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;z-index:5;text-align:center;padding:20px';
    globe.append(message);
  };
  image.src = 'earth-day-8k.jpg';
}
