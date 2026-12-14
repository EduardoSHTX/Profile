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
  const phaseIds = ['phase-launch', 'phase-cruise', 'phase-descent', 'phase-science'];
  const briefs = phaseIds.map(id => document.getElementById(id));
  const phaseNames = ['Launch', 'Cruise', 'Titan descent', 'Surface science'];

  // Cinematic geometry only. These control points are not mission data.
  const curves = [
    [[134, 377], [29, 411], [31, 241], [209, 247], 0],
    [[209, 247], [337, 249], [367, 77], [579, 102], 1],
    [[579, 102], [778, 126], [720, 287], [595, 277], 1],
    [[595, 277], [498, 267], [550, 184], [659, 220], 1],
    [[659, 220], [749, 249], [702, 363], [781, 360], 2],
    [[781, 360], [810, 359], [814, 371], [834, 360], 3]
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
      const previous = points.at(-1);
      if (previous) length += Math.hypot(x - previous.x, y - previous.y);
      points.push({ x, y, length, phase });
    }
  }

  const sky = document.createElement('canvas');
  sky.width = map.width;
  sky.height = map.height;
  const paint = sky.getContext('2d');
  const tokens = getComputedStyle(map);
  const ink = tokens.getPropertyValue('--on-dark').trim();
  const dark = tokens.getPropertyValue('--nav').trim();
  const glow = tokens.getPropertyValue('--dark-muted').trim();
  const accent = tokens.getPropertyValue('--focus').trim();

  const nebula = paint.createRadialGradient(610, 140, 15, 610, 140, 610);
  nebula.addColorStop(0, '#51356c');
  nebula.addColorStop(1, dark);
  paint.fillStyle = nebula;
  paint.fillRect(0, 0, sky.width, sky.height);
  paint.fillStyle = ink;
  for (let i = 0; i < 150; i++) {
    paint.globalAlpha = .18 + (i % 6) * .08;
    paint.fillRect((i * 97 + i * i * 13) % 900, (i * 67 + i * i * 3) % 500, i % 9 ? 2 : 3, i % 9 ? 2 : 3);
  }
  paint.globalAlpha = 1;

  function planet(x, y, radius, title, light, shade, ring = false) {
    if (ring) {
      paint.beginPath();
      paint.ellipse(x, y, radius * 1.65, radius * .45, -.32, 0, Math.PI * 2);
      paint.lineWidth = 4;
      paint.strokeStyle = glow;
      paint.stroke();
    }
    const sphere = paint.createRadialGradient(x - radius / 3, y - radius / 3, 0, x, y, radius);
    sphere.addColorStop(0, light);
    sphere.addColorStop(1, shade);
    paint.beginPath();
    paint.arc(x, y, radius, 0, Math.PI * 2);
    paint.fillStyle = sphere;
    paint.fill();
    if (ring) {
      paint.beginPath();
      paint.ellipse(x, y, radius * 1.65, radius * .45, -.32, 0, Math.PI);
      paint.stroke();
    }
    paint.fillStyle = ink;
    paint.font = '650 34px system-ui';
    paint.textAlign = 'center';
    paint.fillText(title, x, y + radius + 39);
  }

  planet(124, 314, 32, 'Earth', '#d8c7f5', '#513b82');
  planet(606, 176, 42, 'Saturn', '#edcfef', '#915eaa', true);
  planet(820, 318, 33, 'Titan', '#f7d4ae', '#995e81');

  paint.beginPath();
  paint.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) paint.lineTo(point.x, point.y);
  paint.strokeStyle = glow;
  paint.lineWidth = 3;
  paint.setLineDash([7, 10]);
  paint.stroke();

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
    const from = points[index - 1];
    const to = points[index];
    const fraction = Math.max(0, (distance - from.length) / (to.length - from.length));
    const x = from.x + (to.x - from.x) * fraction;
    const y = from.y + (to.y - from.y) * fraction;
    context.drawImage(sky, 0, 0);
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < index; i++) context.lineTo(points[i].x, points[i].y);
    context.lineTo(x, y);
    context.strokeStyle = '#c99df4';
    context.lineWidth = 4;
    context.stroke();

    // A vector ship rotates with the tangent rather than following pointer orientation.
    context.save();
    context.translate(x, y);
    context.rotate(Math.atan2(to.y - from.y, to.x - from.x));
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-13, -12);
    context.lineTo(-7, 0);
    context.lineTo(-13, 12);
    context.closePath();
    context.fillStyle = ink;
    context.fill();
    context.strokeStyle = accent;
    context.lineWidth = 3;
    context.stroke();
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
    let nearest = points[0];
    let closest = Infinity;
    for (const point of points) {
      const distance = (x - point.x) ** 2 + (y - point.y) ** 2;
      if (distance < closest) {
        closest = distance;
        nearest = point;
      }
    }
    seek(nearest.length / length * 1000);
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
  draw(0);
  player.hidden = false;
}
