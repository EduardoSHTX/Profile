'use strict';

const player = document.querySelector('#trajectory-player');
const map = document.querySelector('#trajectory-map');
const context = map.getContext('2d');

if (context) {
  const slider = document.querySelector('#journey-progress');
  const percent = document.querySelector('#journey-percent');
  const reverse = document.querySelector('#journey-reverse');
  const pause = document.querySelector('#journey-pause');
  const play = document.querySelector('#journey-play');
  const speed = document.querySelector('#journey-speed');
  const flat = document.querySelector('#journey-2d');
  const perspective = document.querySelector('#journey-3d');
  const camera = document.querySelector('#journey-camera');
  const angle = document.querySelector('#journey-angle');
  const phaseIds = ['phase-launch', 'phase-cruise', 'phase-descent', 'phase-science'];
  const briefs = phaseIds.map(id => document.getElementById(id));
  const phaseNames = ['Launch', 'Cruise', 'Titan descent', 'Surface science'];

  // Cinematic geometry only. These control points are not mission data.
  const curves = [
    [[134, 377, 15], [29, 411, 72], [31, 241, 132], [209, 247, 65], 0],
    [[209, 247, 65], [337, 249, 45], [367, 77, -168], [579, 102, -115], 1],
    [[579, 102, -115], [778, 126, -122], [720, 287, 88], [595, 277, 146], 1],
    [[595, 277, 146], [498, 267, 158], [550, 184, -100], [659, 220, -62], 1],
    [[659, 220, -62], [749, 249, -46], [702, 363, 92], [781, 360, 64], 2],
    [[781, 360, 64], [810, 359, 54], [814, 371, 48], [834, 360, 42], 3]
  ];
  const points = [];
  let length = 0;

  function cubic(a, b, c, d, t) {
    const u = 1 - t;
    return u ** 3 * a + 3 * u ** 2 * t * b + 3 * u * t ** 2 * c + t ** 3 * d;
  }

  for (const [start, first, second, end, phase] of curves) {
    for (let step = 0; step <= 64; step++) {
      if (step === 0 && points.length) continue;
      const t = step / 64;
      const x = cubic(start[0], first[0], second[0], end[0], t);
      const y = cubic(start[1], first[1], second[1], end[1], t);
      const z = cubic(start[2], first[2], second[2], end[2], t);
      const previous = points.at(-1);
      if (previous) length += Math.hypot(x - previous.x, y - previous.y, z - previous.z);
      points.push({ x, y, z, length, phase });
    }
  }

  const sky = document.createElement('canvas');
  sky.width = map.width;
  sky.height = map.height;
  const paint = sky.getContext('2d');
  const tokens = getComputedStyle(map);
  const ink = tokens.getPropertyValue('--on-dark').trim();
  const glow = tokens.getPropertyValue('--dark-muted').trim();
  const accent = tokens.getPropertyValue('--focus').trim();
  const violet = tokens.getPropertyValue('--violet').trim();
  const bodies = [
    { x: 124, y: 309, z: 0, radius: 40, width: 119, title: 'Earth', key: 'earth', light: '#70b7de', shade: '#193b69' },
    { x: 606, y: 179, z: 0, radius: 49, width: 193, title: 'Saturn', key: 'saturn', light: '#e8d4aa', shade: '#856a4e' },
    { x: 820, y: 309, z: 42, radius: 34, width: 85, title: 'Titan', key: 'titan', light: '#f3c38f', shade: '#a16a4b' }
  ];
  const images = {};
  const imageFiles = {
    earth: 'flight-earth.jpg', saturn: 'flight-saturn.jpg', titan: 'flight-titan.jpg',
    background: 'flight-deep-field.jpg', ship: 'flight-dragonfly.png'
  };
  let useDepth = false;
  let projected = points;

  function project(point) {
    if (!useDepth) return { ...point, scale: 1 };
    const yaw = Number(angle.value) * Math.PI / 180;
    const tilt = .48;
    const x = point.x - 450;
    const y = point.y - 250;
    const horizontal = x * Math.cos(yaw) - point.z * Math.sin(yaw);
    const depth = x * Math.sin(yaw) + point.z * Math.cos(yaw);
    const vertical = y * Math.cos(tilt) - depth * Math.sin(tilt);
    const scale = 920 / (1030 - y * Math.sin(tilt) - depth * Math.cos(tilt));
    return { ...point, x: 450 + horizontal * scale, y: 250 + vertical * scale, scale };
  }

  function drawSky() {
    projected = points.map(project);
    paint.fillStyle = '#050a13';
    paint.fillRect(0, 0, sky.width, sky.height);
    const background = images.background;
    if (background) {
      const scale = Math.max(sky.width / background.width, sky.height / background.height);
      paint.globalAlpha = .6;
      paint.drawImage(background, (sky.width - background.width * scale) / 2,
        (sky.height - background.height * scale) / 2, background.width * scale, background.height * scale);
      paint.globalAlpha = 1;
    } else {
      paint.fillStyle = ink;
      for (let i = 0; i < 140; i++) {
        paint.globalAlpha = .18 + (i % 6) * .08;
        paint.fillRect((i * 97 + i * i * 13) % 900, (i * 67 + i * i * 3) % 500, i % 9 ? 2 : 3, i % 9 ? 2 : 3);
      }
      paint.globalAlpha = 1;
    }
    for (const body of bodies) drawPlanet(project(body));
    paint.beginPath();
    paint.moveTo(projected[0].x, projected[0].y);
    for (const point of projected.slice(1)) paint.lineTo(point.x, point.y);
    paint.strokeStyle = '#91adcd';
    paint.lineWidth = 3;
    paint.setLineDash([7, 10]);
    paint.stroke();
    paint.setLineDash([]);
  }

  function drawPlanet({ x, y, radius, width, scale, key, title, light, shade }) {
    const photo = images[key];
    if (photo) {
      const w = width * scale;
      const h = w * photo.height / photo.width;
      paint.save();
      paint.globalCompositeOperation = 'screen';
      paint.drawImage(photo, x - w / 2, y - h / 2, w, h);
      paint.restore();
    } else {
      const r = radius * scale;
      const sphere = paint.createRadialGradient(x - r / 3, y - r / 3, 0, x, y, r);
      sphere.addColorStop(0, light);
      sphere.addColorStop(1, shade);
      paint.beginPath();
      paint.arc(x, y, r, 0, Math.PI * 2);
      paint.fillStyle = sphere;
      paint.fill();
    }
    paint.fillStyle = ink;
    paint.font = '650 28px system-ui';
    paint.textAlign = 'center';
    paint.strokeStyle = '#050a13';
    paint.lineWidth = 5;
    const labelY = y + radius * scale + 32;
    paint.strokeText(title, x, labelY);
    paint.fillText(title, x, labelY);
  }

  let position = 0;
  let phase = -1;
  let direction = 0;
  let frame = 0;
  let lastTime = 0;
  let pointer = null;

  function draw(value) {
    position = Math.min(1000, Math.max(0, value));
    const distance = length * position / 1000;
    const match = points.findIndex(point => point.length >= distance);
    const index = match < 0 ? points.length - 1 : Math.max(1, match);
    const from = projected[index - 1];
    const to = projected[index];
    const fraction = Math.max(0, (distance - from.length) / (to.length - from.length));
    const x = from.x + (to.x - from.x) * fraction;
    const y = from.y + (to.y - from.y) * fraction;
    context.drawImage(sky, 0, 0);
    context.beginPath();
    context.moveTo(projected[0].x, projected[0].y);
    for (let i = 1; i < index; i++) context.lineTo(projected[i].x, projected[i].y);
    context.lineTo(x, y);
    context.strokeStyle = violet;
    context.lineWidth = 4;
    context.stroke();

    const ship = images.ship;
    const shipWidth = 72 * (from.scale + (to.scale - from.scale) * fraction);
    context.save();
    context.shadowColor = glow;
    context.shadowBlur = 9;
    if (ship) {
      const height = shipWidth * ship.height / ship.width;
      context.drawImage(ship, x - shipWidth / 2, y - height / 2, shipWidth, height);
    } else {
      context.beginPath();
      context.arc(x, y, 7, 0, Math.PI * 2);
      context.fillStyle = ink;
      context.fill();
      context.strokeStyle = accent;
      context.stroke();
    }
    context.restore();

    const label = `${Math.round(position / 10)}%`;
    slider.value = Math.round(position);
    percent.textContent = label;
    const currentPhase = position === 0 ? 0 : to.phase;
    slider.setAttribute('aria-valuetext', `${phaseNames[currentPhase]}, ${label} of illustrative route`);
    if (currentPhase !== phase) {
      phase = currentPhase;
      briefs.forEach((brief, i) => { brief.hidden = i !== phase; });
    }
  }

  function setPlayback(next) {
    cancelAnimationFrame(frame);
    direction = next;
    lastTime = 0;
    reverse.setAttribute('aria-pressed', String(direction === -1));
    play.setAttribute('aria-pressed', String(direction === 1));
    pause.disabled = direction === 0;
    if (!direction) return;
    if (direction === 1 && position === 1000) draw(0);
    if (direction === -1 && position === 0) draw(1000);
    frame = requestAnimationFrame(tick);
  }

  function tick(time) {
    if (lastTime) draw(position + direction * Math.min(time - lastTime, 50) * Number(speed.value) / 22);
    lastTime = time;
    if (position === (direction < 0 ? 0 : 1000)) setPlayback(0);
    else frame = requestAnimationFrame(tick);
  }

  function seek(value) {
    setPlayback(0);
    draw(value);
  }

  function seekPointer(event) {
    const bounds = map.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width * map.width;
    const y = (event.clientY - bounds.top) / bounds.height * map.height;
    let nearest = projected[0];
    let closest = Infinity;
    for (const point of projected) {
      const distance = (x - point.x) ** 2 + (y - point.y) ** 2;
      if (distance < closest) {
        closest = distance;
        nearest = point;
      }
    }
    seek(nearest.length / length * 1000);
  }

  function refreshScene() {
    drawSky();
    draw(position);
  }

  function setView(depth) {
    useDepth = depth;
    flat.setAttribute('aria-pressed', String(!depth));
    perspective.setAttribute('aria-pressed', String(depth));
    camera.hidden = !depth;
    refreshScene();
  }

  if (!document.querySelector('#journey-view-options').hidden) {
    flat.addEventListener('click', () => setView(false));
    perspective.addEventListener('click', () => setView(true));
    angle.addEventListener('input', refreshScene);
  }
  for (const [key, file] of Object.entries(imageFiles)) {
    const image = new Image();
    image.addEventListener('load', () => {
      images[key] = image;
      if (key === 'ship') draw(position);
      else refreshScene();
    });
    image.src = file;
  }

  reverse.addEventListener('click', () => setPlayback(direction === -1 ? 0 : -1));
  play.addEventListener('click', () => setPlayback(direction === 1 ? 0 : 1));
  pause.addEventListener('click', () => setPlayback(0));
  slider.addEventListener('input', () => seek(Number(slider.value)));
  map.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId;
    map.focus({ preventScroll: true });
    map.setPointerCapture(pointer);
    seekPointer(event);
  });
  map.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) seekPointer(event);
  });
  map.addEventListener('lostpointercapture', () => { pointer = null; });
  map.addEventListener('wheel', event => {
    if (document.activeElement !== map || event.ctrlKey) return;
    const delta = event.deltaY || event.deltaX;
    if (!delta || (delta < 0 && position === 0) || (delta > 0 && position === 1000)) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 180 : 1;
    seek(position + delta * unit * (event.shiftKey ? 3 : 1));
  }, { passive: false });
  map.addEventListener('keydown', event => {
    const step = event.shiftKey ? 100 : 10;
    const moves = { ArrowLeft: position - step, ArrowDown: position - step,
      ArrowRight: position + step, ArrowUp: position + step, Home: 0, End: 1000 };
    if (!Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    seek(moves[event.key]);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) setPlayback(0);
  });
  refreshScene();
  player.hidden = false;
}
