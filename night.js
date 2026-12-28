(() => {
  'use strict';
  const root = document.documentElement;
  const header = document.querySelector('header');
  const menu = document.querySelector('#menu');
  const toggle = document.querySelector('#effects');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const smallScreen = matchMedia('(max-width: 800px)');
  const canvas = document.querySelector('#night');
  const ctx = canvas.getContext('2d');
  const orbit = document.querySelector('.orbit');
  const typing = document.querySelector('#typing');
  const message = typing.textContent;
  const cursor = typing.nextElementSibling;
  const pointer = {x: -1000, y: -1000};
  const random = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  const tau = Math.PI * 2;

  root.classList.add('js');
  toggle.hidden = false;
  function setMenu(open) {
    header.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  function layoutMenu() {
    menu.hidden = !smallScreen.matches;
    setMenu(false);
  }
  layoutMenu();
  smallScreen.addEventListener('change', layoutMenu);
  menu.addEventListener('click', event => {
    const open = !header.classList.contains('open');
    setMenu(open);
    if (open && event.detail === 0) header.querySelector('nav a').focus();
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  header.addEventListener('focusout', event => {
    if (!header.contains(event.relatedTarget)) setMenu(false);
  });

  let width, height, compact, leaves, insects, safe, zones;
  let frame = 0, last = 0, time = 0, effects = !reduced.matches;
  try {
    if (localStorage.getItem('night-effects') === 'off') effects = false;
  } catch { /* File previews and private browsing may disable storage. */ }

  function adjustScene() {
    const sameWidth = width === window.innerWidth;
    const oldHeight = height;
    width = window.innerWidth;
    height = window.innerHeight;
    compact = smallScreen.matches;
    const ratio = Math.min(window.devicePixelRatio || 1, compact ? 2 : 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const rect = orbit.getBoundingClientRect();
    const top = rect.top + scrollY;
    // Flight ranges keep the three tracked insects on different sides of the artwork.
    zones = compact
      ? [[.24, top + 61], [.80, top + rect.height * .61], [.28, top + rect.height - 9]]
      : [[.54, height * .26], [.90, height * .62], [.55, height * .79]];
    for (const zone of zones) zone[1] = clamp(zone[1], 115, height - 22);
    // A mobile browser's collapsing toolbar shouldn't reshuffle the scene.
    if (sameWidth) {
      insects.forEach((insect, index) => {
        insect.y = index < 3 ? zones[index][1] : insect.y * height / oldHeight;
      });
      measure();
      return;
    }
    leaves = Array.from({length: compact ? 8 : 20}, (_, i) => ({
      x: (i + .5) * width / (compact ? 8 : 20), y: random(0, height + 50),
      size: random(.45, 1.08) * (compact ? .8 : 1), phase: random(0, tau),
      speed: random(15, 33), sway: random(19, 57), opacity: random(.4, .88)
    }));
    insects = Array.from({length: compact ? 16 : 44}, (_, i) => ({
      x: i < 3 ? zones[i][0] * width : random(0, width),
      y: i < 3 ? zones[i][1] : random(85, height),
      phase: random(0, tau), beat: random(1.3, 3.4), speed: random(.38, .8),
      size: i < 3 ? 2.4 : random(.85, 2.35), dx: 0, dy: 0
    }));
    measure();
  }

  // Read layout only on a layout change, never in the animation loop.
  function measure() {
    safe = [...document.querySelectorAll('[data-clear],footer')].map(node => {
      const r = node.getBoundingClientRect();
      return {l: r.left, r: r.right, t: r.top + scrollY, b: r.bottom + scrollY};
    });
  }
  function visibility(x, y, padX, padY) {
    const pageY = y + scrollY;
    let d = y - (compact ? 68 : 80) - padY;
    for (const s of safe) {
      d = Math.min(d, Math.max(s.l - x - padX, x - s.r - padX,
                                  s.t - pageY - padY, pageY - s.b - padY));
    }
    return clamp(d / 22, 0, 1);
  }

  const blade = new Path2D('M-11 6 Q-9 -7 12 -8 Q8 8 -11 6');
  const vein = new Path2D('M-13 8 Q0 2 10 -7 M-5 3 L-3 -3 M0 0 L6 -1');
  function drawLeaf(leaf) {
    const t = time * .64 + leaf.phase;
    const x = leaf.x + leaf.sway * Math.sin(t) + 12 * Math.sin(.45*t);
    const y = (leaf.y + time * leaf.speed) % (height + 50) - 25;
    const light = visibility(x, y, 2, 2);
    if (!light) return;
    ctx.save();
    ctx.globalAlpha = leaf.opacity * light;
    ctx.translate(x, y);
    ctx.rotate(leaf.phase + .73 * Math.cos(t) + .28 * Math.sin(2*t));
    ctx.scale(leaf.size, leaf.size * (.76 + .24 * Math.sin(t)));
    ctx.fillStyle = leaf.phase > 3 ? '#52c6a0' : '#77e4b1';
    ctx.fill(blade);
    ctx.strokeStyle = '#115453';
    ctx.stroke(vein);
    ctx.restore();
  }

  // Cache the radial glow so drawing a frame doesn't allocate dozens of gradients.
  const glow = document.createElement('canvas');
  glow.width = glow.height = 80;
  const g = glow.getContext('2d');
  const gradient = g.createRadialGradient(40, 40, 0, 40, 40, 40);
  gradient.addColorStop(0, '#fffed5');
  gradient.addColorStop(.12, '#fff68f');
  gradient.addColorStop(.29, '#ffdc4180');
  gradient.addColorStop(.6, '#ffca2333');
  gradient.addColorStop(1, '#ffbd1800');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 80, 80);

  const tags = ['firefly 0.97', 'firefly 0.94', 'firefly 0.91'];
  function track(x, y, id) {
    const r = compact ? 12 : 16;
    const size = compact ? 10 : 12;
    ctx.font = 'bold ' + size + 'px Consolas, monospace';
    const w = Math.ceil(ctx.measureText(tags[id]).width) + 10;
    const left = clamp(id === 1 ? x + r - w : x - r, 5, width - w - 5);
    const top = y - r - size - 7;
    const a = visibility(left + w / 2, top + size / 2 + 3, w / 2, size / 2 + 3);
    if (!a) return;
    ctx.globalAlpha = Math.min(ctx.globalAlpha, a);
    ctx.fillStyle = ctx.strokeStyle = '#ffe274';
    ctx.lineWidth = 1.35;
    ctx.strokeRect(x-r, y-r, 2*r, 2*r);
    ctx.fillRect(left, top, w, size + 7);
    ctx.fillStyle = '#17172c';
    ctx.fillText(tags[id], left + 5, top + size + 2);
  }
  function drawFirefly(f, id, dt) {
    const t = time * f.speed + f.phase;
    const span = compact ? 17 : 38;
    const bx = f.x + span * (Math.sin(t) + .38 * Math.cos(t * 1.86));
    const by = f.y + span * (.65 * Math.cos(t * .86) + .39 * Math.sin(t * 1.43));
    const dx = pointer.x - bx, dy = pointer.y - by;
    const attraction = Math.max(0, 1 - Math.hypot(dx, dy) / 235) * .55;
    const ease = 1 - Math.exp(-dt * 3.6);
    f.dx += (dx * attraction - f.dx) * ease;
    f.dy += (dy * attraction - f.dy) * ease;
    const x = id < 3 ? clamp(bx + f.dx, 21, width-21) : bx + f.dx;
    const y = id < 3 ? clamp(by + f.dy, 117, height-19) : by + f.dy;
    const opacity = visibility(x, y, id < 3 ? 17 : 2, id < 3 ? 17 : 2);
    if (!opacity) return;
    ctx.save();
    const pulse = .65 + .35 * Math.sin(f.phase + time * f.beat);
    const radius = f.size * (5 + pulse * 4);
    ctx.globalAlpha = pulse * opacity;
    ctx.drawImage(glow, x-radius, y-radius, radius*2, radius*2);
    ctx.fillStyle = '#fffbc6';
    ctx.beginPath();
    ctx.arc(x, y, f.size, 0, tau);
    ctx.fill();
    ctx.globalAlpha = opacity;
    if (id < 3) track(x, y, id);
    ctx.restore();
  }
  function meteor(delay, start, distance) {
    const p = (time - delay) % 9;
    if (p < 0 || p > 1) return;
    const x = width * start - p * distance;
    const y = 80 + p * distance * .34;
    const length = distance * .36;
    const trail = ctx.createLinearGradient(x, y, x + length, y - length * .34);
    trail.addColorStop(0, '#eefeff');
    trail.addColorStop(1, '#8ccfff00');
    ctx.save();
    ctx.globalAlpha = Math.sin(Math.PI * p) * visibility(x, y, 5, 5);
    ctx.strokeStyle = trail;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y - length * .34);
    ctx.stroke();
    ctx.restore();
  }

  // Keep the accessible text intact. Only its painted width changes.
  function type() {
    const t = time % 12;
    const fraction = t < 8.4 ? 1 : t < 9.36 ? (9.36-t)/.96 : clamp((t-9.6)/2.4, 0, 1);
    const length = Math.round(message.length * fraction) + 'ch';
    if (typing.style.width !== length) typing.style.width = length;
    cursor.style.opacity = Math.sin(time * 5) > -.48 ? 1 : 0;
  }
  function draw(now) {
    const dt = last ? Math.min((now - last) / 1000, .05) : 0;
    last = now;
    time += dt;
    ctx.clearRect(0, 0, width, height);
    meteor(.7, .64, Math.min(width * .31, 410));
    meteor(1.09, .52, Math.min(width * .22, 270));
    for (const leaf of leaves) drawLeaf(leaf);
    for (let i=0; i<insects.length; i++) drawFirefly(insects[i], i, dt);
    type();
    frame = requestAnimationFrame(draw);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    root.classList.toggle('quiet', !effects);
    toggle.setAttribute('aria-checked', String(effects));
    if (!effects) {
      ctx.clearRect(0, 0, width, height);
      typing.style.width = '';
      cursor.style.opacity = 0;
    } else if (!document.hidden) frame = requestAnimationFrame(draw);
  }
  toggle.addEventListener('click', () => {
    effects = !effects;
    try { localStorage.setItem('night-effects', effects ? 'on' : 'off'); } catch {}
    sync();
  });
  reduced.addEventListener('change', event => {
    if (event.matches) effects = false;
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { pointer.x = e.clientX; pointer.y = e.clientY; }
  }, {passive:true});
  document.addEventListener('pointerleave', () => {pointer.x = pointer.y = -1000;});
  function scrollState() { header.classList.toggle('solid', scrollY > 16); }
  window.addEventListener('scroll', scrollState, {passive:true});
  window.addEventListener('resize', adjustScene);
  document.fonts.ready.then(measure);
  scrollState();
  adjustScene();
  sync();
})();
