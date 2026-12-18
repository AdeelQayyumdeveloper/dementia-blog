// The home page walk. On computers, scrolling down moves sideways along one thread of wool
// that ties itself into a knot, a teacup, a house and a kite. Phones get the stacked scenes.
(() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const still = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width: 60rem) and (min-height: 34rem) and (min-aspect-ratio: 11/10)');
  const walk = document.getElementById('walk'), canvas = walk.querySelector('canvas'), ctx = canvas.getContext('2d'), track = walk.querySelector('.track');
  const panels = [...walk.querySelectorAll('.panel')];
  const PACE = 1.45; // sideways pixels for each pixel scrolled

  const sample = (d, n) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    const L = p.getTotalLength();
    return Array.from({ length: n + 1 }, (_, i) => { const q = p.getPointAtLength(L * i / n); return [q.x, q.y]; });
  };
  const raw = panels.map(p => { const a = p.querySelector('.art path'); return a ? sample(a.getAttribute('d'), 500) : null; });
  // Where each drawing sits: left edge (share of width, share of height) and size of its 200 units (share of height).
  const place = { knot: [0.44, 0.1, 1.12], cup: [0.42, -0.36, 1.62], house: [0.42, -0.24, 1.3], kite: [0.41, 0, 1.12] };

  let on = false, W, H, pts = [], top = [], far, edges, span, head = 0, goal = 0, queued = false, thick;

  function layout() {
    on = wide.matches && !still.matches;
    walk.classList.toggle('going', on);
    if (!on) { walk.style.height = ''; track.style.transform = ''; return; }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = document.documentElement.clientWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    thick = clamp(H / 48, 12, 24);
    const ground = H * 0.888;
    edges = panels.map(p => p.offsetLeft); edges.push(track.offsetWidth);
    const line = [[-60, ground]];
    panels.forEach((p, i) => {
      const x0 = edges[i], w = edges[i + 1] - x0, r = raw[i];
      if (r) {
        const [a, b, s] = place[p.dataset.art], size = s * H, left = x0 + a * W + b * H;
        r.forEach(([x, y]) => line.push([left + x / 200 * size, ground + (y - r[0][1]) / 200 * size]));
      } else {
        for (let k = 0; k <= 400; k++) {
          const t = k / 400, q = t * 4 * 2 * Math.PI, e = Math.min(1, Math.min(t, 1 - t) * 7), R = H * 0.058 * e;
          line.push([x0 + w * (0.03 + 0.94 * t) - Math.sin(q) * R * 2.4, ground - (1 - Math.cos(q)) * R]);
        }
      }
    });
    line.push([edges[panels.length] + 60, ground]);
    // Even steps along the whole thread.
    pts = []; far = [];
    const step = 6; let carry = 0, reach = -1e9;
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], [bx, by] = line[i], d = Math.hypot(bx - ax, by - ay);
      for (; carry < d; carry += step) { const f = carry / d, x = ax + (bx - ax) * f; pts.push([x, ay + (by - ay) * f]); reach = Math.max(reach, x); far.push(reach); }
      carry -= d;
    }
    span = edges[panels.length] - W;
    walk.style.height = `${span / PACE + H}px`;
    draw();
  }
  const along = () => clamp(-walk.getBoundingClientRect().top * PACE, 0, span);

  function draw() {
    queued = false;
    if (!on) return;
    const box = walk.getBoundingClientRect();
    if (box.bottom < -20) return;
    const X = along();
    track.style.transform = `translate3d(${-X}px,0,0)`;
    // The thread runs ahead of the reader and is always finished before it reaches the middle of the screen.
    const ahead = X + W * 1.02;
    let i = goal; while (i < far.length - 1 && far[i] < ahead) i++;
    goal = Math.max(goal, i);
    head = Math.min(goal, head + Math.max(6, (goal - head) * 0.16));

    panels.forEach((p, n) => { const a = edges[n] - X, b = edges[n + 1] - X; if (b > 0 && a < W) { ctx.fillStyle = p.dataset.bg; ctx.fillRect(Math.floor(a), 0, Math.ceil(b - a) + 1, H); } });
    ctx.lineJoin = 'round';
    const stroke = (from, to, w, color, cap) => {
      ctx.beginPath(); ctx.moveTo(pts[from][0] - X, pts[from][1]);
      for (let k = from + 1; k <= to; k++) ctx.lineTo(pts[k][0] - X, pts[k][1]);
      ctx.lineWidth = w; ctx.strokeStyle = color; ctx.lineCap = cap; ctx.stroke();
    };
    // Short lengths, each with a gap around it, so the wool passes over and under itself.
    for (let a = 0; a < head - 1; a += 6) {
      const b = Math.min(a + 7, Math.floor(head)), x = pts[a][0] - X;
      if (x < -80 || x > W + 80 || b <= a) continue;
      let n = 0; while (n < panels.length - 1 && pts[a][0] >= edges[n + 1]) n++;
      if (Math.abs(pts[a][1] - H * 0.888) > 2 || Math.abs(pts[b][1] - H * 0.888) > 2) stroke(a, b, thick + 8, panels[n].dataset.bg, 'butt');
      stroke(Math.max(0, a - 3), b, thick, '#c23e2b', 'round');
      ctx.beginPath();
      for (let k = Math.max(1, a - (a % 3)); k < b; k += 3) {
        const [px, py] = pts[k - 1], [qx, qy] = pts[Math.min(k + 1, pts.length - 1)], l = Math.hypot(qx - px, qy - py) || 1;
        const ux = (qx - px) / l * thick * 0.3, uy = (qy - py) / l * thick * 0.3, cx = pts[k][0] - X, cy = pts[k][1];
        ctx.moveTo(cx - ux - uy, cy - uy + ux); ctx.lineTo(cx + ux + uy, cy + uy - ux);
      }
      ctx.lineWidth = thick * 0.13; ctx.strokeStyle = '#e98a72'; ctx.lineCap = 'round'; ctx.stroke();
    }
    if (head < goal) ask();
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  // Links and keyboard focus go to the right place along the walk.
  const goTo = (p, smooth) => scrollTo({ top: walk.getBoundingClientRect().top + scrollY + Math.min(span, p.offsetLeft) / PACE + 1, behavior: smooth ? 'smooth' : 'instant' });
  walk.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'), p = a && on && document.getElementById(a.hash.slice(1));
    if (!p) return;
    e.preventDefault(); goTo(p, true); history.replaceState(null, '', a.hash);
    const next = p.querySelector('.btn'); next?.focus({ preventScroll: true });
  });
  walk.addEventListener('focusin', e => {
    if (!on || !e.target.matches(':focus-visible')) return;
    const r = e.target.getBoundingClientRect();
    if (r.left < 0 || r.right > W) goTo(e.target.closest('.panel'));
  });

  // "Forgetting a name now and then is normal..." fills in as it comes up the screen.
  const truth = document.getElementById('truth'), big = truth.querySelector('.big'), words = [...big.querySelectorAll('span')];
  if (!still.matches) big.classList.add('lit');
  const fill = () => {
    const r = big.getBoundingClientRect(), p = clamp((innerHeight * 0.95 - r.top) / (innerHeight * 0.5 + r.height * 0.3));
    words.forEach((w, i) => w.style.setProperty('--o', clamp(p * (words.length + 2) - i, 0.18)));
  };

  addEventListener('scroll', () => { ask(); fill(); }, { passive: true });
  let w = 0, h = 0;
  addEventListener('resize', () => { if (innerWidth === w && Math.abs(innerHeight - h) < 120 && !on) return; w = innerWidth; h = innerHeight; layout(); fill(); });
  layout(); fill();
  const target = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
  if (on && target?.matches('.panel')) addEventListener('load', () => setTimeout(() => goTo(target), 60));
  addEventListener('load', layout);
})();
