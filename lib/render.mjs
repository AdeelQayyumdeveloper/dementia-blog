// Turns the files in /data and /content into the finished web pages.
// Used by the dashboard (in the browser) and by build.mjs (in Node).

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const knot = (() => {
  const p = [];
  for (let i = 0; i <= 220; i++) {
    const t = i / 220, a = t * Math.PI * 2, e = Math.min(1, Math.min(t, 1 - t) * 14), k = e * e * (3 - 2 * e);
    const x = 100 + 60 * Math.sin(3 * a + 0.5) + 17 * Math.sin(8 * a + 1.3);
    const y = 98 + 54 * Math.sin(4 * a + 2.1) + 15 * Math.cos(7 * a);
    p.push([(t < 0.5 ? 40 : 160) * (1 - k) + x * k, 168 * (1 - k) + y * k].map(n => n.toFixed(1)).join(' '));
  }
  return `M0 168 L${p.join(' L')} L200 168`;
})();

// Every drawing is one unbroken line that enters on the left and leaves on the right.
export const ART = {
  knot: { label: 'Knot', d: knot },
  key: { label: 'Key', d: 'M0 130 H24 C24 88 92 88 92 130 C92 172 24 172 24 130 C24 88 92 88 92 130 H146 V156 H159 V130 H172 V150 H185 V130 H200' },
  cup: { label: 'Teacup', d: 'M0 168 H114 H78 C54 152 44 122 44 78 H148 C148 86 148 92 147 98 C192 84 190 144 138 134 C143 122 146 110 147 98 C146 110 143 122 138 134 C133 150 126 160 114 168 H200' },
  house: { label: 'House', d: 'M0 168 H84 H42 V92 L100 40 L128 65 V42 H143 V79 L158 92 V168 H118 V118 H84 V168 H200' },
  heart: { label: 'Heart', d: 'M0 168 C40 168 76 166 100 150 C42 112 22 86 32 58 C44 30 84 32 100 66 C116 32 156 30 168 58 C178 86 158 112 100 150 C124 166 160 168 200 168' },
  kite: { label: 'Kite', d: 'M0 168 C44 168 60 154 70 134 C80 112 102 126 120 106 L98 54 L148 18 L170 70 L120 106 L148 18 L120 106 C146 112 124 136 148 142 C170 148 160 168 200 168' },
  bubble: { label: 'Speech bubble', d: 'M0 168 H62 L80 131 C34 128 20 106 20 84 C20 50 56 32 100 32 C144 32 180 50 180 84 C180 118 146 134 108 133 L62 168 H200' },
  leaf: { label: 'Leaf', d: 'M0 168 C50 168 74 150 92 122 C50 112 44 64 64 24 C108 40 128 84 92 122 C88 92 80 62 64 24 C80 62 88 92 92 122 C112 80 148 74 176 84 C166 116 128 134 92 122 C110 150 150 168 200 168' },
  bow: { label: 'Bow', d: 'M0 168 C54 168 84 138 100 100 C70 36 16 40 24 78 C30 112 80 110 100 100 C120 110 170 112 176 78 C184 40 130 36 100 100 C116 138 146 168 200 168' }
};

// Raise this when anything in /assets changes, so browsers fetch the new files.
const V = '5';

const TONES = ['sage', 'butter', 'sky', 'blush'];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const slugify = s => String(s).toLowerCase().replace(/&[a-z#0-9]+;/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
export const readingTime = h => Math.max(1, Math.round(plain(h).split(' ').length / 200));
export const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
export const money = (site, n) => `${site.currency} ${Number(n || 0).toLocaleString('en-GB')}`;

const art = (key, cls = 'art') => `<svg class="${cls}" viewBox="-6 0 212 190" aria-hidden="true"><path pathLength="1" d="${(ART[key] || ART.knot).d}"/></svg>`;

// An article's photo, or its drawing when it has none.
const cover = (p, root = '', { eager = false, alt = p.photoAlt } = {}) => p.photo
  ? `<img class="cover" src="${root}${esc(p.photo)}" alt="${esc(alt)}" width="1400" height="933"${eager ? '' : ' loading="lazy"'}>`
  : `<span class="cover drawn">${art(p.art)}</span>`;
// A drawing with the people who stand in front of it.
const people = (key, photo, w, h, alt, eager) => `<div class="pic ${key}">${art(key, 'art draw')}<img src="images/${photo}.webp?v=${V}" alt="${alt}" width="${w}" height="${h}"${eager ? ' fetchpriority="high"' : ''}></div>`;

function shell({ photo, site, posts, title, description, root, current, body, cls = '', scripts = [] }) {
  const on = k => (k === current ? ' aria-current="page"' : '');
  const links = posts.map(p => `<li><a href="${root}posts/${p.slug}.html"${on(p.slug)}>${esc(p.title)}</a></li>`).join('\n          ');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${photo && site.url ? `<meta property="og:image" content="${esc(site.url + photo)}">\n` : ''}<meta name="theme-color" content="#d3e2bc">
<link rel="icon" href="${root}assets/icon.svg" type="image/svg+xml">
<link rel="preload" href="${root}assets/fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/site.css?v=${V}">
<script>document.documentElement.classList.add('js')</script>
</head>
<body class="${cls}">
<a class="skip" href="#main">Skip to main content</a>
<header class="top">
  <div class="wrap">
    <a class="brand" href="${root}index.html">${art('bow', 'mark')}<span>${esc(site.name).replace(' — ', '<br>')}</span></a>
    <button class="menu" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
    <nav id="nav" aria-label="Main">
      <a href="${root}index.html"${on('home')}>Home</a>
      <a href="${root}articles.html"${on('articles')}>All articles</a>
      <details class="topics">
        <summary>Topics</summary>
        <ul>
          ${links}
        </ul>
      </details>
      <a href="${root}about.html"${on('about')}>About</a>
      <a class="btn book" href="${root}book.html"${on('book')}>Book an appointment</a>
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <div class="wrap">
    ${art('bow', 'art draw')}
    <div>
      <p class="note"><strong>Please note:</strong> The articles on this site share general information only. They are not medical advice and cannot diagnose or treat any condition. If you are worried about yourself or someone else, please speak to a doctor.</p>
      <ul>
          <li><a href="${root}index.html">Home</a></li>
          <li><a href="${root}articles.html">All articles</a></li>
          <li><a href="${root}about.html">About</a></li>
          <li><a href="${root}book.html">Book an appointment</a></li>
          ${links}
      </ul>
      <p>${esc(site.name)}. Written with care, for families everywhere.</p>
    </div>
  </div>
</footer>
<script src="${root}assets/site.js?v=${V}" defer></script>${scripts.map(s => `\n<script src="${root}assets/${s}?v=${V}" defer></script>`).join('')}
</body>
</html>
`;
}

function home({ site, posts, content }) {
  const has = s => posts.some(p => p.slug === s);
  const go = (slug, text) => `<a class="btn" href="${has(slug) ? `posts/${slug}.html` : 'articles.html'}">${text}</a>`;
  const say = 'Forgetting a name now and then is normal. Forgetting how to get home is not.';
  const lead = posts.find(p => p.featured) || posts[0];
  const rows = lead ? [lead, ...posts.filter(p => p !== lead)].slice(0, 6) : [];
  const body = `<div class="walk" id="walk">
  <div class="view">
    <canvas aria-hidden="true"></canvas>
    <div class="track">
      <section class="panel sage" data-art="knot" data-bg="#d3e2bc">
        <div class="say">
          <h1>Understanding dementia, one step at a time</h1>
          <p>Plain, honest information about dementia — what it is, how to spot the early signs, and how to support the people you love.</p>
          <ul class="paths">
            <li><a href="#worried">I’m worried about someone</a></li>
            <li><a href="#caring">I’m caring for someone</a></li>
            <li><a href="#child">I want to explain it to a child</a></li>
          </ul>
        </div>
        ${people('knot', 'people-wool', 1500, 1490, 'An older woman and her daughter winding red wool together', true)}
      </section>
      <section class="panel" data-art="loops" data-bg="#fffbf0">
        <img class="frame" src="images/woman-window.webp" alt="An older woman sitting by a window with a tangle of red wool in her lap" width="1400" height="933">
        <div class="say">
          <h2>At first, it can feel like one big knot</h2>
          <p>Dementia touches millions of families, yet it is often misunderstood. Here it is in plain English — no jargon, no scare stories, just clear facts and practical help.</p>
          ${go('what-is-dementia', 'Start with what dementia is')}
        </div>
      </section>
      <section class="panel butter" id="worried" data-art="cup" data-bg="#f7e2a4">
        <div class="say">
          <h2>You’re worried about someone</h2>
          <p>Start with a calm moment and a conversation. Ten early signs, each shown next to what normal ageing usually looks like.</p>
          ${go('early-signs', 'See the ten early signs')}
        </div>
        ${people('cup', 'people-tea', 1500, 1437, 'An older man and his son talking over mugs of tea')}
      </section>
      <section class="panel blush" id="caring" data-art="house" data-bg="#f6d3c4">
        <div class="say">
          <h2>You’re caring for someone</h2>
          <p>How to communicate, build a steady routine and make the home safer — and how to look after yourself too.</p>
          ${go('caring-for-someone', 'Get day-to-day help')}
        </div>
        ${people('house', 'people-walking', 942, 1500, 'A woman walking arm in arm with an older man')}
      </section>
      <section class="panel sky" id="child" data-art="kite" data-bg="#c4dfe8">
        <div class="say">
          <h2>You’re explaining it to a child</h2>
          <p>Honest words at the right level for each age, so children can stay close to the person they love.</p>
          ${go('talking-to-children', 'Find the right words')}
        </div>
        ${people('kite', 'people-kite', 751, 1500, 'A grandfather and grandson pointing up at a kite')}
      </section>
    </div>
  </div>
</div>

<section class="truth" id="truth">
  <div>
    <p class="big">${say.split(' ').map(w => `<span>${w}</span>`).join(' ')}</p>
    ${go('early-signs', 'Know the difference')}
  </div>
  <img src="images/safe-hallway.webp" alt="A bright hallway at home, with a red cardigan on the hook by the door" width="1400" height="933" loading="lazy">
</section>

<section class="guides">
  <div class="wrap">
    <div class="top-line"><h2>Guides for every stage</h2><a href="articles.html">See all articles</a></div>
    <ul class="mosaic">
      ${rows.map(p => `<li>
        ${cover(p)}
        <h3><a href="posts/${p.slug}.html">${esc(p.title)}</a></h3>
        <p>${esc(p.summary)}</p>
        <p class="meta">${esc(p.category)}, ${readingTime(content[p.slug] || '')} minute read</p>
      </li>`).join('\n      ')}
    </ul>
  </div>
</section>

<section class="invite">
  <img src="images/hands-wool.webp" alt="Younger and older hands winding a ball of red wool together" width="1920" height="1080" loading="lazy">
  <div>
    <h2>Would it help to talk to a doctor?</h2>
    <p>See each doctor’s qualifications, fee and timings, choose a time, and send your request on WhatsApp.</p>
    <a class="btn book" href="book.html">Book an appointment</a>
  </div>
</section>`;
  return shell({ site, posts, title: site.name, description: 'A gentle guide to dementia: what it is, the early signs, caring for someone, lowering risk, and talking to children.', root: '', current: 'home', photo: 'images/hands-wool.webp', body, cls: 'home', scripts: ['home.js'] });
}

function articles({ site, posts, content }) {
  const cats = [...new Set(posts.map(p => p.category))];
  const tone = p => TONES[cats.indexOf(p.category) % TONES.length];
  const body = `<div class="wrap page">
  <h1>All articles</h1>
  <form class="finder" role="search" onsubmit="return false">
    <label class="find">Search <input id="q" type="search" placeholder="Try “sleep” or “money”" autocomplete="off"></label>
    <label>Topic <select id="topic"><option value="">All topics</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select></label>
    <label>Arrange by <select id="sort"><option value="order">Our suggested order</option><option value="short">Shortest first</option><option value="az">A to Z</option></select></label>
  </form>
  <p class="count" id="count" role="status"></p>
  <ul class="shelf" id="shelf">
    ${posts.map((p, i) => {
      const m = readingTime(content[p.slug] || '');
      return `<li class="${p.featured ? 'big ' : ''}${tone(p)}" data-i="${i}" data-min="${m}" data-cat="${esc(p.category)}" data-text="${esc(plain(`${p.title} ${p.summary} ${p.lede} ${content[p.slug] || ''}`).toLowerCase())}">
      ${cover(p, '', { eager: i < 2 })}
      <div>
        <h2><a href="posts/${p.slug}.html">${esc(p.title)}</a></h2>
        <p>${esc(p.summary)}</p>
        <p class="meta">${esc(p.category)}, ${m} minute read</p>
      </div>
    </li>`;
    }).join('\n    ')}
  </ul>
  <p class="none" id="none" hidden>No articles match that. Try a shorter word, or choose “All topics”.</p>
</div>`;
  return shell({ site, posts, title: `All articles | ${site.name}`, description: 'Every guide on this site: understanding dementia, early signs, caring, lowering risk, children and myths.', root: '', current: 'articles', body, scripts: ['articles.js'] });
}

// Adds an id to each h2 and collects them for the contents list.
function contents(html) {
  const seen = {}, items = [];
  const out = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, t) => {
    let id = slugify(plain(t)) || 'section';
    seen[id] = (seen[id] || 0) + 1;
    if (seen[id] > 1) id += `-${seen[id]}`;
    items.push(`<li><a href="#${id}">${plain(t)}</a></li>`);
    return `<h2 id="${id}">${t}</h2>`;
  });
  return { out, items };
}

function post({ site, posts, content }, p) {
  const { out, items } = contents(content[p.slug] || '');
  const cats = [...new Set(posts.map(x => x.category))];
  const i = posts.indexOf(p), next = posts[(i + 1) % posts.length];
  const more = posts.filter(x => x !== p && x !== next);
  const date = p.date ? `, ${new Date(p.date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}` : '';
  const body = `<article>
  <header class="lead ${p.photo ? 'pictured ' : ''}${TONES[cats.indexOf(p.category) % TONES.length]}">
    <div class="wrap">
      <div>
        <h1>${esc(p.title)}</h1>
        <p class="lede">${esc(p.lede)}</p>
        <p class="meta">${esc(p.category)}, ${readingTime(content[p.slug] || '')} minute read${date}</p>
      </div>
      ${p.photo ? cover(p, '../', { eager: true }) : art(p.art, 'art draw now')}
    </div>
  </header>
  <div class="wrap read">
    <aside>
      ${items.length > 1 ? `<details class="toc" open>
        <summary>In this article</summary>
        <ul>${items.join('\n          ')}</ul>
      </details>` : ''}
      <div class="size" role="group" aria-label="Text size"><span>Text size</span><button type="button" data-size="1">Normal</button><button type="button" data-size="1.2">Large</button><button type="button" data-size="1.4">Largest</button></div>
    </aside>
    <div class="prose">
${out}
    </div>
  </div>
</article>
<section class="after">
  <div class="wrap">
    ${next && next !== p ? `<a class="next" href="${next.slug}.html">${cover(next, '../', { alt: '' })}<span><small>Read next</small>${esc(next.title)}</span></a>` : ''}
    <div>
      <h2>Keep reading</h2>
      <ul>${more.map(x => `<li><a href="${x.slug}.html">${esc(x.title)}</a></li>`).join('\n        ')}</ul>
      <p>Want to talk to someone? <a href="../book.html">Book an appointment with a doctor</a>.</p>
    </div>
  </div>
</section>`;
  return shell({ site, posts, title: `${p.title} | ${site.name}`, description: p.description || p.summary, root: '../', current: p.slug, photo: p.photo, body });
}

function about({ site, posts, content }) {
  const body = `<header class="lead pictured sage">
  <div class="wrap">
    <div>
      <h1>About this blog</h1>
      <p class="lede">Dementia can feel frightening and confusing — for the person living with it, and for everyone around them. This blog exists to make it a little less so.</p>
    </div>
    ${cover({ photo: 'images/old-photos.webp', photoAlt: 'Two pairs of hands looking through old family photographs' }, '', { eager: true })}
  </div>
</header>
<div class="wrap read solo"><div class="prose">
${content.about}
</div></div>`;
  return shell({ site, posts, title: `About | ${site.name}`, description: 'About Dementia — A Gentle Guide: a plain-English blog for families and carers.', root: '', current: 'about', body });
}

function book({ site, posts, doctors }) {
  const list = doctors.filter(d => d.visible !== false);
  const body = `<div class="wrap page">
  <h1>Book an appointment</h1>
  <p class="lede">Choose a doctor, pick a day and time, and send your request on WhatsApp. Your appointment is set once the clinic replies to confirm it.</p>
  <div class="doctors">
  ${list.map(d => {
    const num = String(d.whatsapp || site.whatsapp || '').replace(/\D/g, '');
    const week = [1, 2, 3, 4, 5, 6, 0].map(n => [n, d.hours.filter(h => h.day === n)]).filter(x => x[1].length);
    return `<article class="doctor" id="${esc(d.id)}" data-doctor="${esc(JSON.stringify({ id: d.id, name: d.name, specialty: d.specialty, minutes: d.minutes, hours: d.hours, fee: money(site, d.fee), num }))}">
    <div class="who">
      ${d.photo ? `<img src="${esc(d.photo)}" alt="${esc(d.name)}" width="160" height="190" loading="lazy">` : `<svg class="face" viewBox="0 0 160 190" aria-hidden="true"><path d="M0 178 C34 178 30 136 62 130 C40 112 38 46 80 46 C122 46 120 112 98 130 C130 136 126 178 160 178"/></svg>`}
      <div>
        ${d.sample ? '<p class="sample">Sample profile, not a real doctor</p>' : ''}
        <h2>${esc(d.name)}</h2>
        <p class="spec">${esc(d.specialty)}</p>
        <p>${esc(d.bio)}</p>
      </div>
    </div>
    <dl>
      <div><dt>Degree</dt><dd>${esc(d.degree)}</dd></div>
      <div><dt>Experience</dt><dd>${esc(d.experience)}</dd></div>
      <div><dt>Where</dt><dd>${esc(d.place)}</dd></div>
      <div class="fee"><dt>Fee for ${esc(d.minutes)} minutes</dt><dd>${esc(money(site, d.fee))}</dd></div>
    </dl>
    <div class="slots">
      <h3>Timings</h3>
      <ul class="week">${week.map(([n, hs]) => `<li><span>${DAYS[n]}</span> ${hs.map(h => `${clock(h.from)} to ${clock(h.to)}`).join(', ')}</li>`).join('')}</ul>
      <form class="pick" hidden></form>
      ${num ? `<a class="btn book plain" href="https://wa.me/${num}?text=${encodeURIComponent(`Hello, I would like to book an appointment with ${d.name} (${d.specialty}).`)}">Book on WhatsApp</a>` : '<p class="plain">Online booking opens once the clinic’s WhatsApp number is added.</p>'}
    </div>
  </article>`;
  }).join('\n  ') || '<p>No doctors are taking bookings right now. Please check again soon.</p>'}
  </div>
  <p class="urgent"><strong>Don’t use this page in an emergency.</strong> Sudden confusion, a fall with a head injury, or weakness on one side of the body needs emergency help straight away.</p>
</div>`;
  return shell({ site, posts, title: `Book an appointment | ${site.name}`, description: 'See doctors’ qualifications, fees and timings, and request an appointment on WhatsApp.', root: '', current: 'book', body, scripts: ['book.js'] });
}

// Returns { 'path/to/file.html': 'finished page' } for the whole site.
export function renderSite({ site, posts, doctors, content }) {
  const live = posts.filter(p => p.status === 'published');
  const all = { site, posts: live, doctors, content };
  const out = { 'index.html': home(all), 'articles.html': articles(all), 'about.html': about(all), 'book.html': book(all) };
  for (const p of live) out[`posts/${p.slug}.html`] = post(all, p);
  return out;
}
