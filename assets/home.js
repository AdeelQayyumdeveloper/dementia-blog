// The home page story: one thread that loosens from a knot into a teacup, a house and a kite.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const story = document.getElementById('story'), canvas = story.querySelector('canvas'), ctx = canvas.getContext('2d');
  const scenes = [...story.querySelectorAll('.scene')], says = scenes.map(s => s.querySelector('.say'));
  const N = 680, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const bgs = scenes.map(s => rgb(s.dataset.bg));
  story.classList.add('live');

  const sample = (d, n) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    const L = p.getTotalLength();
    return Array.from({ length: n + 1 }, (_, i) => { const q = p.getPointAtLength(L * i / n); return [q.x, q.y]; });
  };
  const raw = scenes.map(s => { const p = s.querySelector('.art path'); return p ? sample(p.getAttribute('d'), 600) : null; });

  // Spread n points evenly along a line.
  const even = (pts, n) => {
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const out = new Float32Array(n * 2), L = at[at.length - 1];
    for (let i = 0, j = 1; i < n; i++) {
      const t = L * i / (n - 1);
      while (j < at.length - 1 && at[j] < t) j++;
      const f = (t - at[j - 1]) / (at[j] - at[j - 1] || 1);
      out[2 * i] = pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * f;
      out[2 * i + 1] = pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * f;
    }
    return out;
  };

  let W, H, shapes, thick, stops, born = performance.now(), queued = false;
  function layout() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = Math.min(canvas.clientHeight, innerHeight);
    canvas.width = W * dpr; canvas.height = canvas.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const wide = W >= 800;
    const size = wide ? Math.min(W * 0.44, H * 0.74) : Math.min(W * 0.86, H * 0.42, (H - 50 - (says[0].getBoundingClientRect().height + 100)) / 0.78 + 20);
    const ground = wide ? H * 0.86 : H - 34, left = wide ? Math.min(W * 0.75, W / 2 + 350) - size / 2 : (W - size) / 2;
    thick = clamp(size / 30, 8, 17);
    shapes = raw.map(r => {
      let pts;
      if (r) pts = r.map(([x, y]) => [left + x / 200 * size, ground + (y - r[0][1]) / 200 * size]);
      else {
        // Half undone: loose loops across the whole width.
        const R = wide ? H * 0.088 : H * 0.075, turns = wide ? 5 : 3;
        pts = Array.from({ length: 601 }, (_, i) => {
          const t = i / 600, a = t * turns * 2 * Math.PI, k = Math.sin(Math.PI * t);
          return [W * t - Math.sin(a) * R * 1.5 * k, ground - (1 - Math.cos(a)) * R * k * (0.75 + 0.35 * Math.sin(5 * t))];
        });
      }
      return even([[-40, ground], ...pts, [W + 40, ground]], N);
    });
    // The kite climbs away as the story ends.
    const kite = raw[raw.length - 1], rise = H * (wide ? 0.2 : 0.22);
    shapes.push(even([[-40, ground], ...kite.map(([x, y]) => [left + x / 200 * size + (168 - y) / 150 * size * 0.1, ground + (y - 168) / 200 * size - rise * smooth(clamp((168 - y) / 60))]), [W + 40, ground]], N));
    const y0 = story.getBoundingClientRect().top + scrollY;
    stops = scenes.map(s => s.getBoundingClientRect().top + scrollY - y0);
    stops.push(story.offsetHeight);
    draw();
  }

  const cur = new Float32Array(N * 2);
  function draw() {
    queued = false;
    const y = -story.getBoundingClientRect().top;
    if (y > story.offsetHeight + 50) return;
    let k = 0;
    while (k < scenes.length - 1 && y >= stops[k + 1]) k++;
    // The thread follows the scroll the whole way: every bit of scrolling reshapes it.
    const p = clamp((y - stops[k]) / (stops[k + 1] - stops[k]));
    const A = shapes[k], B = shapes[Math.min(k + 1, shapes.length - 1)];
    for (let i = 0; i < N; i++) {
      const e = smooth(clamp(p * 1.3 - (i / N) * 0.3));
      const lift = Math.sin(Math.PI * e) * Math.sin(i / N * 19) * H * 0.03;
      cur[2 * i] = A[2 * i] + (B[2 * i] - A[2 * i]) * e;
      cur[2 * i + 1] = A[2 * i + 1] + (B[2 * i + 1] - A[2 * i + 1]) * e + lift;
    }
    const c0 = bgs[k], c1 = bgs[Math.min(k + 1, bgs.length - 1)], m = smooth(clamp(p * 1.6 - 0.3));
    const bg = `rgb(${c0.map((v, i) => Math.round(v + (c1[i] - v) * m)).join()})`;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, canvas.clientHeight);

    const intro = clamp((performance.now() - born) / 1900), end = Math.ceil(N * (1 - (1 - intro) ** 3));
    const flow = (((y * 0.035) % 2) + 2) % 2; // the wool runs along its own path as you scroll
    ctx.lineJoin = 'round';
    // Drawn in short lengths, each with a gap of background around it, so crossings read as over and under.
    for (let a = 0; a < end - 1; a += 7) {
      const b = Math.min(a + 8, end - 1);
      const line = (from, to, w, color, cap) => {
        ctx.beginPath();
        ctx.moveTo(cur[2 * from], cur[2 * from + 1]);
        for (let i = from + 1; i <= to; i++) ctx.lineTo(cur[2 * i], cur[2 * i + 1]);
        ctx.lineWidth = w; ctx.strokeStyle = color; ctx.lineCap = cap; ctx.stroke();
      };
      line(a, b, thick + 7, bg, 'butt');
      line(Math.max(0, a - 3), b, thick, '#c23e2b', 'round');
      // The twist of the wool.
      ctx.beginPath();
      for (let i = Math.max(1, a - (a % 2) - 1); i < b - 1; i += 2) {
        const dx = cur[2 * i + 2] - cur[2 * i - 2], dy = cur[2 * i + 3] - cur[2 * i - 1], l = Math.hypot(dx, dy) || 1;
        const ux = dx / l * thick * 0.3, uy = dy / l * thick * 0.3, X = cur[2 * i] + dx / 2 * flow, Y = cur[2 * i + 1] + dy / 2 * flow;
        ctx.moveTo(X - ux - uy, Y - uy + ux);
        ctx.lineTo(X + ux + uy, Y + uy - ux);
      }
      ctx.lineWidth = thick * 0.13; ctx.strokeStyle = '#e98a72'; ctx.lineCap = 'round'; ctx.stroke();
    }

    says.forEach((s, i) => {
      const top = scenes[i].getBoundingClientRect(), r = s.getBoundingClientRect();
      const inn = i ? clamp(1 - (r.top - H * 0.28) / (H * 0.15)) : 1, out = clamp((top.bottom - H * 0.62) / (H * 0.22));
      s.style.opacity = s.contains(document.activeElement) ? 1 : Math.min(inn, out);
    });
    if (intro < 1) ask();
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  addEventListener('scroll', ask, { passive: true });
  story.addEventListener('focusin', ask);

  // "Forgetting a name now and then is normal..." fills in word by word.
  const truth = document.getElementById('truth'), words = [...truth.querySelectorAll('span')];
  const fill = () => {
    const r = truth.getBoundingClientRect(), from = innerHeight * 0.6, to = innerHeight * 0.26 + truth.firstElementChild.offsetHeight - r.height;
    const p = clamp((from - r.top) / (from - to));
    words.forEach((w, i) => w.style.setProperty('--o', clamp((p * (words.length + 2) - i), 0.16)));
  };
  addEventListener('scroll', fill, { passive: true });

  // One continuous thread through all the article drawings.
  const trail = document.getElementById('trail'), box = trail.querySelector('.wrap'), path = trail.querySelector('.line path');
  const arts = [...trail.querySelectorAll('.stop .art')], local = arts.map(a => sample(a.firstElementChild.getAttribute('d'), 160));
  let reach = [], total = 0, shown = 0, running = false;
  function weave() {
    trail.classList.add('threaded');
    if (innerWidth < 800 || !arts.length) return void (reach = []);
    const b = box.getBoundingClientRect(), pts = [];
    arts.forEach((a, n) => {
      const r = a.getBoundingClientRect(), k = r.width / 212, shape = local[n].map(([x, y]) => [r.left - b.left + (x + 6) * k, r.top - b.top + y * k]);
      const s = shape[0];
      if (pts.length) {
        // A loose curve through the gap between one drawing and the next.
        const e = pts[pts.length - 1], g = (s[1] - e[1]), right = e[0] > s[0] + 100;
        const c = right ? [[e[0] + 110, e[1] + 10], [e[0] + 60, e[1] + g * 0.3], [(e[0] + s[0]) / 2, e[1] + g * 0.2], [s[0] - 190, e[1] + g * 0.12], [s[0] - 130, s[1]]] : [[s[0] + 60, e[1]], [s[0] - 10, e[1] + g * 0.25], [s[0] - 190, s[1]]];
        const ctl = [e, ...c, s];
        for (let i = 1; i < 60; i++) {
          let q = ctl.map(v => [...v]);
          while (q.length > 1) q = q.slice(1).map((v, j) => [q[j][0] + (v[0] - q[j][0]) * i / 60, q[j][1] + (v[1] - q[j][1]) * i / 60]);
          pts.push(q[0]);
        }
      } else pts.push([-b.left - 20, s[1]]);
      pts.push(...shape);
    });
    path.setAttribute('d', 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L'));
    path.style.strokeWidth = arts[0].getBoundingClientRect().width / 212 * 9;
    let L = 0, low = 0;
    reach = pts.map((p, i) => { if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); low = Math.max(low, p[1]); return [low, L]; });
    total = L;
    path.style.strokeDasharray = `${total} ${total}`;
    pull();
  }
  function pull() {
    if (!reach.length || running) return;
    running = true;
    const step = () => {
      const y = innerHeight * 0.8 - box.getBoundingClientRect().top;
      let goal = 0;
      for (const [low, L] of reach) { if (low > y) break; goal = L; }
      shown = Math.max(shown, shown + (goal - shown) * 0.06);
      path.style.strokeDashoffset = total - Math.min(shown, total);
      if (goal - shown > 1) requestAnimationFrame(step); else running = false;
    };
    step();
  }
  addEventListener('scroll', pull, { passive: true });

  let w = 0;
  const all = () => { if (innerWidth === w && innerWidth < 800) return; w = innerWidth; layout(); fill(); weave(); };
  addEventListener('resize', all);
  addEventListener('load', () => { w = 0; all(); });
  document.fonts?.ready.then(() => { w = 0; all(); });
  all();
})();
