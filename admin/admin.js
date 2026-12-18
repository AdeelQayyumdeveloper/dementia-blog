import { renderSite, ART, DAYS, esc, slugify, readingTime, money, clock } from '../lib/render.mjs?v=5';
import { github } from './github.js?v=5';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const view = $('#view'), dialog = $('#dialog'), publishBtn = $('#publish');
const FILES = ['site', 'posts', 'doctors'];
let db, saved, gh, editing = false;
const images = {};   // new pictures waiting to be published: path -> base64
const urls = {};     // path -> address to show them with until then

/* ---------- Loading, connecting, publishing ---------- */
const snapshot = () => JSON.stringify([db.site, db.posts, db.doctors, db.content]);
const changed = () => db && (snapshot() !== saved);

function notice(text, good) {
  const n = $('#notice');
  n.hidden = !text; n.textContent = text || ''; n.className = good ? 'good' : '';
}
function status() {
  $('#state').textContent = !gh ? 'Not connected' : changed() ? 'Changes not published yet' : 'Everything is published';
  publishBtn.textContent = gh ? 'Publish changes' : 'Connect to GitHub';
  publishBtn.disabled = editing || (!!gh && !changed());
}
function adopt(files) {
  db = { content: {} };
  for (const f of FILES) db[f] = JSON.parse(files[`data/${f}.json`]);
  for (const [p, t] of Object.entries(files)) if (p.startsWith('content/')) db.content[p.slice(8, -5)] = t;
  saved = snapshot();
}
async function loadPublic() {
  const get = async p => { const r = await fetch(`../${p}`, { cache: 'no-store' }); if (!r.ok) throw new Error(p); return r.text(); };
  const files = {};
  await Promise.all(FILES.map(async f => (files[`data/${f}.json`] = await get(`data/${f}.json`))));
  const slugs = ['about', ...JSON.parse(files['data/posts.json']).map(p => p.slug)];
  await Promise.all(slugs.map(async s => (files[`content/${s}.html`] = await get(`content/${s}.html`))));
  adopt(files);
}
// The key stays in this tab, or on this device if the person ticks "Stay connected".
const session = {
  get: () => { for (const s of [() => sessionStorage, () => localStorage]) try { const v = JSON.parse(s().getItem('gh')); if (v) return v; } catch {} return null; },
  set: (v, keep) => { try { sessionStorage.removeItem('gh'); localStorage.removeItem('gh'); if (v) (keep ? localStorage : sessionStorage).setItem('gh', JSON.stringify(v)); } catch {} }
};

async function connect(details) {
  const g = github(details), files = await g.load();
  adopt(files); gh = g;
}
publishBtn.addEventListener('click', async () => {
  if (!gh) { location.hash = 'settings'; $('[name=token]')?.focus(); return; }
  publishBtn.disabled = true; $('#state').textContent = 'Publishing…';
  try {
    const files = { ...renderSite(db) };
    for (const f of FILES) files[`data/${f}.json`] = JSON.stringify(db[f], null, 2) + '\n';
    for (const [s, t] of Object.entries(db.content)) files[`content/${s}.html`] = t;
    const text = JSON.stringify([files]), used = Object.fromEntries(Object.entries(images).filter(([p]) => text.includes(p)));
    await gh.publish(files, used, 'Update site from the dashboard');
    Object.keys(images).forEach(k => delete images[k]);
    saved = snapshot();
    notice('Published. Your website usually updates within a few minutes.', true);
  } catch (e) { notice(e.message); }
  status();
});
addEventListener('beforeunload', e => { if (changed() || editing) e.preventDefault(); });

/* ---------- Small helpers ---------- */
const art = key => `<svg class="art" viewBox="-6 0 212 190" aria-hidden="true"><path d="${(ART[key] || ART.knot).d}"/></svg>`;
const field = (label, name, value = '', extra = '', hint = '') => `<label>${label}<input name="${name}" value="${esc(value)}" ${extra}>${hint ? `<small>${hint}</small>` : ''}</label>`;
const area = (label, name, value = '', extra = '', hint = '') => `<label>${label}<textarea name="${name}" ${extra}>${esc(value)}</textarea>${hint ? `<small>${hint}</small>` : ''}</label>`;
const check = (label, name, on) => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}> ${label}</label>`;

function ask(html) {
  return new Promise(done => {
    dialog.className = '';
    dialog.innerHTML = `<form method="dialog" class="form" style="margin:0">${html}</form>`;
    dialog.onclose = () => done(dialog.returnValue === 'ok' ? Object.fromEntries(new FormData($('form', dialog))) : null);
    dialog.returnValue = '';
    dialog.showModal();
  });
}
const buttons = (ok, danger) => `<div class="save"><button class="btn ${danger ? 'book' : ''}" value="ok">${ok}</button><button class="ghost" value="" formnovalidate>Cancel</button></div>`;

async function picture(file, path, max) {
  const img = await createImageBitmap(file).catch(() => { throw new Error('That file could not be read as a picture. Use a JPG or PNG.'); });
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  const data = c.toDataURL('image/jpeg', 0.84);
  images[path] = data.split(',')[1]; urls[path] = data;
  return path;
}
const stamp = () => Date.now().toString(36);

// Keeps only the simple formatting the site uses.
const KEEP = { P: 'p', H2: 'h2', H3: 'h3', H1: 'h2', UL: 'ul', OL: 'ol', LI: 'li', STRONG: 'strong', B: 'strong', EM: 'em', I: 'em', A: 'a', BR: 'br', IMG: 'img', DIV: 'div' };
function clean(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = node => [...node.childNodes].map(n => {
    if (n.nodeType === 3) return esc(n.data).replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|IFRAME|SVG|OBJECT)$/i.test(n.tagName)) return '';
    const tag = KEEP[n.tagName], inside = walk(n);
    if (!tag) return inside;
    if (tag === 'br') return '<br>';
    if (tag === 'img') {
      const src = n.dataset.path ? `../${n.dataset.path}` : n.getAttribute('src') || '';
      const size = ['width', 'height'].map(k => [k, parseInt(n.getAttribute(k), 10)]).filter(x => x[1] > 0).map(([k, v]) => ` ${k}="${v}"`).join('');
      return /^(\.\.\/images\/|https:\/\/)/.test(src) ? `<img src="${esc(src)}" alt="${esc(n.alt)}"${size} loading="lazy">` : '';
    }
    if (tag === 'a') {
      const href = n.getAttribute('href') || '';
      return /^(https?:|mailto:|tel:|#|\.\.\/|[a-z0-9-]+\.html)/i.test(href) ? `<a href="${esc(href)}">${inside}</a>` : inside;
    }
    if (tag === 'div') {
      const c = ['callout', 'compare'].find(c => n.classList.contains(c));
      if (c) return inside.trim() ? `<div class="${c}">\n${inside.trim()}\n</div>\n\n` : '';
      return /<(p|h2|h3|ul|ol|div)\b/.test(inside) ? inside : inside.trim() ? `<p>${inside.trim()}</p>\n` : '';
    }
    if (/^(p|h2|h3|ul|ol)$/.test(tag)) {
      if (!inside.replace(/<br>/g, '').trim()) return '';
      if (tag === 'p' && /<(p|h2|h3|ul|ol|div)\b/.test(inside)) return inside;
    }
    if (tag === 'h2' || tag === 'h3') return `<${tag}>${inside.replace(/<\/?strong>/g, '')}</${tag}>\n`;
    return `<${tag}>${inside}</${tag}>${/^(p|h2|h3|ul|ol|li)$/.test(tag) ? '\n' : ''}`;
  }).join('');
  return walk(doc.body).replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

function preview(path, data) {
  const page = renderSite(data)[path];
  dialog.className = 'wide';
  dialog.innerHTML = '<div class="head" style="margin:0"><strong>Preview</strong><button class="ghost" type="button">Close preview</button></div><iframe sandbox title="Preview of the page"></iframe>';
  $('button', dialog).onclick = () => dialog.close();
  dialog.onclose = () => (dialog.innerHTML = '');
  let html = page.replace('<head>', `<head><base href="${new URL(`../${path}`, location.href)}">`);
  for (const [p, u] of Object.entries(urls)) html = html.split(`../${p}`).join(u).split(`"${p}"`).join(`"${u}"`);
  $('iframe', dialog).srcdoc = html;
  dialog.showModal();
}

/* ---------- Lists that can be rearranged ---------- */
function arrange(list, redraw) {
  const rows = $$('.row');
  const move = (from, to) => { if (to < 0 || to >= list.length || from === to) return; list.splice(to, 0, ...list.splice(from, 1)); redraw(); status(); };
  let from = null;
  rows.forEach((row, i) => {
    const grip = $('.grip', row);
    grip.addEventListener('pointerdown', () => (row.draggable = true));
    row.addEventListener('dragstart', e => { from = i; row.classList.add('moving'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
    row.addEventListener('dragover', e => { if (from === null) return; e.preventDefault(); rows.forEach(r => r.classList.toggle('over', r === row)); });
    row.addEventListener('drop', e => { e.preventDefault(); if (from !== null) move(from, from < i ? i - (e.clientY < row.getBoundingClientRect().top + row.offsetHeight / 2 ? 1 : 0) : i); });
    row.addEventListener('dragend', () => { from = null; row.draggable = false; rows.forEach(r => r.classList.remove('over', 'moving')); });
    for (const [name, step] of [['up', -1], ['down', 1]]) {
      const b = $(`[data-do=${name}]`, row);
      b.disabled = !list[i + step];
      b.onclick = () => { move(i, i + step); const next = $(`.row:nth-child(${i + step + 1}) [data-do=${name}]`); (next?.disabled ? $(`.row:nth-child(${i + step + 1}) .ghost:not(:disabled)`) : next)?.focus(); };
    }
  });
}
const movers = name => `<button class="ghost" data-do="up" type="button" aria-label="Move ${esc(name)} up">Up</button><button class="ghost" data-do="down" type="button" aria-label="Move ${esc(name)} down">Down</button>`;

/* ---------- Articles ---------- */
function articles() {
  view.innerHTML = `<div class="head"><h1>Articles</h1><button class="btn" id="new" type="button">Write a new article</button></div>
  <p class="hint">Drag an article by its handle, or use Up and Down, to set the order on the articles page and the home page. The featured article always comes first and is shown largest.</p>
  <ul class="rows">${db.posts.map(p => `<li class="row"><span class="grip" aria-hidden="true">⠿</span>${p.photo ? `<img class="cover" src="${esc(urls[p.photo] || `../${p.photo}`)}" alt="">` : art(p.art)}
    <div><h2>${esc(p.title)}</h2><span>${esc(p.category)}, ${readingTime(db.content[p.slug] || '')} minute read</span> ${p.status === 'published' ? '' : '<span class="tag">Draft</span>'}</div>
    <div class="acts">${movers(p.title)}<button class="ghost" data-do="star" type="button" aria-pressed="${!!p.featured}">${p.featured ? 'Featured' : 'Feature'}</button><button class="ghost" data-do="edit" type="button" aria-label="Edit ${esc(p.title)}">Edit</button></div></li>`).join('')}</ul>`;
  $('#new').onclick = () => (location.hash = 'write');
  $$('.row').forEach((row, i) => {
    $('[data-do=edit]', row).onclick = () => (location.hash = `edit-${db.posts[i].slug}`);
    $('[data-do=star]', row).onclick = () => { const on = !db.posts[i].featured; db.posts.forEach((p, n) => (p.featured = on && n === i)); articles(); status(); $$('[data-do=star]')[i].focus(); };
  });
  arrange(db.posts, articles);
}

function editor(post) {
  const isNew = !post;
  const today = new Date(), p = post || { slug: '', title: '', category: '', art: 'leaf', summary: '', lede: '', description: '', date: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`, status: 'published', featured: false };
  const body = clean(isNew ? '' : db.content[p.slug] || '');
  editing = true;
  view.innerHTML = `<h1>${isNew ? 'Write a new article' : 'Edit article'}</h1>
  <form class="form" id="edit" novalidate>
    ${field('Title', 'title', p.title, 'required maxlength="120"')}
    ${area('Opening line', 'lede', p.lede, 'required', 'One or two sentences shown large at the top of the article.')}
    ${area('Short summary', 'summary', p.summary, 'required maxlength="260"', 'Shown on the articles page, the home page and in search results.')}
    <div class="two three">
      ${field('Topic', 'category', p.category, 'required list="cats"', 'Pick one or type a new one.')}
      <datalist id="cats">${[...new Set(db.posts.map(x => x.category))].map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <label>Drawing<select name="art">${Object.entries(ART).map(([k, a]) => `<option value="${k}" ${k === p.art ? 'selected' : ''}>${a.label}</option>`).join('')}</select></label>
      <label>Visibility<select name="status"><option value="published">Published</option><option value="draft" ${p.status === 'draft' ? 'selected' : ''}>Draft, not on the website</option></select><small>Drafts are hidden from the website, but anyone who opens your public GitHub repository can read them.</small></label>
    </div>
    <div><span class="field">Main photo</span><div class="photo"><span id="shot"></span><input type="file" id="main-photo" accept="image/*" aria-label="Choose the main photo"><button class="ghost" type="button" id="nophoto">Remove photo</button></div><small class="hint">Shown at the top of the article and wherever it is listed. Wide pictures work best. Without one, the drawing is used.</small></div>
    ${field('Describe the main photo', 'photoAlt', p.photoAlt || '', '', 'Read aloud to people who can’t see it.')}
    <div><span class="field" id="write-label">Article</span>
      <div class="tools" role="toolbar" aria-label="Formatting">
        <button type="button" data-f="p">Text</button><button type="button" data-f="h2">Heading</button><button type="button" data-f="h3">Small heading</button>
        <button type="button" data-c="bold"><b>Bold</b></button><button type="button" data-c="italic"><i>Italic</i></button>
        <button type="button" data-c="insertUnorderedList">Bullets</button><button type="button" data-c="insertOrderedList">Numbers</button>
        <button type="button" data-x="link">Link</button><button type="button" data-x="callout">Highlight box</button><button type="button" data-x="compare">Side by side</button><button type="button" data-x="image">Picture</button>
        <button type="button" data-c="undo">Undo</button>
      </div>
      <div class="write prose" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="write-label">${body.trim() || '<p><br></p>'}</div>
    </div>
    <div class="save"><button class="btn" type="submit">${isNew ? 'Add article' : 'Keep changes'}</button><button class="ghost" type="button" id="see">Preview</button><button class="ghost" type="button" id="back">Cancel</button>${isNew ? '' : '<button class="ghost danger" type="button" id="del">Delete article</button>'}</div>
  </form>`;
  const form = $('#edit'), write = $('.write');
  let photo = p.photo || '';
  const shot = () => { $('#shot').innerHTML = photo ? `<img src="${esc(urls[photo] || `../${photo}`)}" alt="Current main photo">` : 'No photo yet'; $('#nophoto').hidden = !photo; };
  shot();
  $('#main-photo').onchange = async e => { if (!e.target.files[0]) return; try { photo = await picture(e.target.files[0], `images/article-${stamp()}.jpg`, 1400); form.photoAlt.value = ''; shot(); form.photoAlt.focus(); } catch (err) { notice(err.message); } };
  $('#nophoto').onclick = () => { photo = ''; form.photoAlt.value = ''; shot(); };
  $$('img', write).forEach(i => { const path = i.getAttribute('src').replace('../', ''); if (urls[path]) { i.dataset.path = path; i.src = urls[path]; } });
  document.execCommand('defaultParagraphSeparator', false, 'p');
  write.addEventListener('paste', e => {
    e.preventDefault();
    const h = e.clipboardData.getData('text/html');
    document.execCommand('insertHTML', false, h ? clean(h) : e.clipboardData.getData('text/plain').split(/\n\s*\n/).map(t => `<p>${esc(t)}</p>`).join(''));
  });
  let spot = null;
  const remember = () => { const s = getSelection(); if (s.rangeCount && write.contains(s.anchorNode)) spot = s.getRangeAt(0).cloneRange(); };
  const restore = () => { write.focus(); const s = getSelection(); if (spot) { s.removeAllRanges(); s.addRange(spot); } else { s.selectAllChildren(write); s.collapseToEnd(); } };
  ['keyup', 'mouseup', 'blur'].forEach(t => write.addEventListener(t, remember));
  const insertBlock = node => {
    let at = spot?.startContainer;
    while (at && at.parentNode !== write) at = at === write ? null : at.parentNode;
    if (at) at.after(node); else write.append(node);
    if (!node.nextSibling) node.after(Object.assign(document.createElement('p'), { innerHTML: '<br>' }));
    const r = document.createRange(); r.selectNodeContents(node); r.collapse(true); spot = r; restore();
  };
  $('.tools').addEventListener('mousedown', e => e.target.closest('button') && e.preventDefault());
  $('.tools').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    remember();
    if (b.dataset.f) { restore(); document.execCommand('formatBlock', false, b.dataset.f); }
    else if (b.dataset.c) { restore(); document.execCommand(b.dataset.c); }
    else if (b.dataset.x === 'callout' || b.dataset.x === 'compare') {
      const d = document.createElement('div'); d.className = b.dataset.x;
      d.innerHTML = d.className === 'callout' ? '<p><strong>Key point:</strong> write it here.</p>' : '<p><strong>Sign:</strong> write it here.</p><p><strong>Normal ageing:</strong> write it here.</p>';
      insertBlock(d);
    } else if (b.dataset.x === 'link') {
      const text = spot ? spot.toString() : '';
      const v = await ask(`<h2>Add a link</h2>${field('Words to show', 'text', text, 'required')}${field('Web address', 'href', 'https://', 'required')}${buttons('Add link')}`);
      if (!v) return;
      const href = v.href.trim();
      if (!/^(https?:\/\/[^\s]+\.|mailto:|tel:|[a-z0-9-]+\.html)/i.test(href)) return notice('That link was not added. Use a full address that starts with https://');
      restore(); document.execCommand('insertHTML', false, `<a href="${esc(href)}">${esc(v.text)}</a>`);
    } else if (b.dataset.x === 'image') {
      const v = await ask(`<h2>Add a picture</h2><label>Picture<br><input type="file" name="file" accept="image/*" required></label>${field('Describe the picture', 'alt', '', 'required', 'Read aloud to people who can’t see it.')}${buttons('Add picture')}`);
      if (!v || !v.file.size) return;
      try {
        const path = await picture(v.file, `images/${slugify(v.alt) || 'picture'}-${stamp()}.jpg`, 1400);
        const img = Object.assign(document.createElement('img'), { src: urls[path], alt: v.alt }); img.dataset.path = path;
        const holder = document.createElement('p'); holder.append(img); insertBlock(holder);
      } catch (err) { notice(err.message); }
    }
  });
  const read = () => {
    const v = Object.fromEntries(new FormData(form));
    for (const k in v) v[k] = v[k].trim();
    let slug = p.slug;
    if (isNew) { const base = slugify(v.title) || 'article'; slug = base; for (let n = 2; slug === 'about' || db.posts.some(x => x.slug === slug); n++) slug = `${base}-${n}`; }
    return { next: { ...p, ...v, photo, slug, description: isNew || p.summary !== v.summary ? v.summary : p.description }, text: clean(write.innerHTML) };
  };
  const merged = ({ next, text }) => ({ ...db, posts: (isNew ? [...db.posts, next] : db.posts.map(x => (x === post ? next : x))), content: { ...db.content, [next.slug]: text } });
  $('#see').onclick = () => { const r = read(); r.next.status = 'published'; preview(`posts/${r.next.slug}.html`, merged(r)); };
  $('#back').onclick = async () => { const r = read(); const same = JSON.stringify(r.next) === JSON.stringify({ ...p, photoAlt: p.photoAlt || '', photo: p.photo || '', slug: r.next.slug, description: r.next.description }) && r.text === body; if (same || await ask(`<h2>Leave without keeping changes?</h2><p>What you typed here will be lost.</p>${buttons('Leave', true)}`)) leave('articles'); };
  if (!isNew) $('#del').onclick = async () => {
    if (!await ask(`<h2>Delete “${esc(p.title)}”?</h2><p>It will be removed from the website the next time you publish. To hide it and keep it, set it to Draft instead.</p>${buttons('Delete article', true)}`)) return;
    db.posts.splice(db.posts.indexOf(post), 1); delete db.content[p.slug]; leave('articles');
  };
  form.onsubmit = e => {
    e.preventDefault();
    const bad = $$(':invalid', form).find(x => x.name);
    if (bad) { bad.focus(); return notice(`Fill in “${bad.closest('label').firstChild.textContent}” before you continue.`); }
    const r = read();
    if (photo && !r.next.photoAlt) { form.photoAlt.focus(); return notice('Describe the main photo in a few words before you continue.'); }
    if (!r.text.trim()) { write.focus(); return notice('The article is empty. Write something before you continue.'); }
    const m = merged(r); db.posts = m.posts; db.content = m.content;
    leave('articles');
    notice(gh ? 'Kept. Press “Publish changes” to put it on your website.' : 'Kept for now. Connect to GitHub in Settings to publish it.', true);
  };
}
function leave(to) { editing = false; notice(''); location.hash = to; if (location.hash === `#${to}`) route(); }

/* ---------- Doctors ---------- */
function doctors() {
  view.innerHTML = `<div class="head"><h1>Doctors</h1><button class="btn" id="new" type="button">Add a doctor</button></div>
  <p class="hint">These appear on the “Book an appointment” page in this order. Replace every sample profile with a real doctor before you share that page.</p>
  <ul class="rows">${db.doctors.map(d => `<li class="row"><span class="grip" aria-hidden="true">⠿</span>${d.photo ? `<img src="${esc(urls[d.photo] || `../${d.photo}`)}" alt="" width="80">` : '<svg class="art" viewBox="0 0 160 190" aria-hidden="true"><path d="M0 178 C34 178 30 136 62 130 C40 112 38 46 80 46 C122 46 120 112 98 130 C130 136 126 178 160 178"/></svg>'}
    <div><h2>${esc(d.name)}</h2><span>${esc(d.specialty)}, ${esc(money(db.site, d.fee))}</span> ${d.sample ? '<span class="tag">Sample</span>' : ''} ${d.visible === false ? '<span class="tag">Hidden</span>' : ''}</div>
    <div class="acts">${movers(d.name)}<button class="ghost" data-do="edit" type="button" aria-label="Edit ${esc(d.name)}">Edit</button></div></li>`).join('')}</ul>`;
  $('#new').onclick = () => (location.hash = 'doctor-new');
  $$('.row').forEach((row, i) => ($('[data-do=edit]', row).onclick = () => (location.hash = `doctor-at-${i + 1}`)));
  arrange(db.doctors, doctors);
}
const phone = v => v.replace(/[^\d]/g, '').replace(/^00/, '');
const phoneOk = v => !v || /^[1-9]\d{7,14}$/.test(phone(v));

function doctorForm(doc) {
  const d = doc || { id: `doctor-${stamp()}`, name: '', specialty: '', degree: '', experience: '', bio: '', fee: '', minutes: 30, place: '', photo: '', whatsapp: '', hours: [{ day: 1, from: '17:00', to: '20:00' }], sample: false, visible: true };
  let photo = d.photo;
  editing = true;
  const hour = h => `<div><select name="day" aria-label="Day">${[1, 2, 3, 4, 5, 6, 0].map(n => `<option value="${n}" ${n === h.day ? 'selected' : ''}>${DAYS[n]}</option>`).join('')}</select><input type="time" name="from" aria-label="From" value="${esc(h.from)}" required><input type="time" name="to" aria-label="To" value="${esc(h.to)}" required><button class="ghost" type="button" data-x>Remove</button></div>`;
  view.innerHTML = `<h1>${doc ? 'Edit doctor' : 'Add a doctor'}</h1>
  <form class="form" id="edit" novalidate>
    <div class="two">${field('Full name', 'name', d.name, 'required placeholder="Dr. …"')}${field('Speciality', 'specialty', d.specialty, 'required')}</div>
    <div class="two">${field('Degree', 'degree', d.degree, 'required', 'For example: MBBS, FCPS (Neurology)')}${field('Experience', 'experience', d.experience, '', 'For example: 12 years')}</div>
    ${area('What they help with', 'bio', d.bio)}
    <div class="two three">${field(`Fee (${esc(db.site.currency)})`, 'fee', d.fee, 'required type="number" min="0" step="1"')}${field('Minutes per visit', 'minutes', d.minutes, 'required type="number" min="5" max="240" step="5"')}${field('Where', 'place', d.place, '', 'For example: Clinic or video call')}</div>
    ${field('WhatsApp number for this doctor', 'whatsapp', d.whatsapp, 'inputmode="tel"', 'Leave empty to use the number in Settings. Start with the country code, for example 92 300 1234567.')}
    <div><span class="field">Photo</span><div class="photo"><span id="shot"></span><input type="file" accept="image/*" aria-label="Choose a photo"><button class="ghost" type="button" id="nophoto">Remove photo</button></div></div>
    <div><span class="field">Timings</span><div class="hours">${d.hours.map(hour).join('')}</div><button class="ghost" type="button" id="more" style="margin-top:.6rem">Add another day</button></div>
    <div>${check('Show on the booking page', 'visible', d.visible !== false)}${check('This is a sample profile, not a real doctor', 'sample', d.sample)}</div>
    <div class="save"><button class="btn" type="submit">${doc ? 'Keep changes' : 'Add doctor'}</button><button class="ghost" type="button" id="back">Cancel</button>${doc ? '<button class="ghost danger" type="button" id="del">Delete doctor</button>' : ''}</div>
  </form>`;
  const form = $('#edit'), hours = $('.hours');
  const shot = () => { $('#shot').innerHTML = photo ? `<img src="${esc(urls[photo] || `../${photo}`)}" alt="Current photo">` : 'No photo yet'; $('#nophoto').hidden = !photo; };
  shot();
  $('input[type=file]').onchange = async e => { if (!e.target.files[0]) return; try { photo = await picture(e.target.files[0], `images/${d.id}-${stamp()}.jpg`, 700); shot(); } catch (err) { notice(err.message); } };
  $('#nophoto').onclick = () => { photo = ''; shot(); };
  $('#more').onclick = () => { const last = $$('.hours > div').at(-1), v = last ? { day: (Number($('select', last).value) + 1) % 7, from: $('[name=from]', last).value, to: $('[name=to]', last).value } : { day: 1, from: '17:00', to: '20:00' }; hours.insertAdjacentHTML('beforeend', hour(v)); };
  hours.onclick = e => { if (e.target.matches('[data-x]')) e.target.parentNode.remove(); };
  $('#back').onclick = () => leave('doctors');
  if (doc) $('#del').onclick = async () => { if (await ask(`<h2>Delete ${esc(d.name)}?</h2><p>They will be removed from the booking page the next time you publish.</p>${buttons('Delete doctor', true)}`)) { db.doctors.splice(db.doctors.indexOf(doc), 1); leave('doctors'); } };
  form.onsubmit = e => {
    e.preventDefault();
    const bad = $$(':invalid', form).find(x => x.name);
    if (bad) { bad.focus(); return notice(`Check “${bad.getAttribute('aria-label') || bad.closest('label').firstChild.textContent}” before you continue.`); }
    const v = Object.fromEntries(new FormData(form));
    if (!phoneOk(v.whatsapp)) { form.whatsapp.focus(); return notice('Check the WhatsApp number. Start with the country code and leave out the first 0, for example 92 300 1234567.'); }
    const list = $$('.hours > div').map(r => ({ day: Number($('select', r).value), from: $('[name=from]', r).value, to: $('[name=to]', r).value }));
    const wrong = list.find(h => h.from >= h.to);
    if (wrong) return notice(`On ${DAYS[wrong.day]}, the finish time must be later than the start time (${clock(wrong.from)}).`);
    if (!list.length) return notice('Add at least one day and time.');
    const next = { id: d.id, name: v.name.trim(), specialty: v.specialty.trim(), degree: v.degree.trim(), experience: v.experience.trim(), bio: v.bio.trim(), fee: Number(v.fee), minutes: Number(v.minutes), place: v.place.trim(), photo, whatsapp: phone(v.whatsapp), hours: list, sample: 'sample' in v, visible: 'visible' in v };
    if (doc) db.doctors[db.doctors.indexOf(doc)] = next; else db.doctors.push(next);
    leave('doctors');
    notice(gh ? 'Kept. Press “Publish changes” to put it on your website.' : 'Kept for now. Connect to GitHub in Settings to publish it.', true);
  };
}

/* ---------- Settings ---------- */
function settings() {
  const s = db.site;
  view.innerHTML = `<h1>Settings</h1>
  <form class="form" id="edit" novalidate>
    <h2>Booking</h2>
    <div class="two">${field('WhatsApp number for bookings', 'whatsapp', s.whatsapp, 'inputmode="tel"', 'Start with the country code, for example 92 300 1234567.')}${field('Currency shown before fees', 'currency', s.currency, 'required maxlength="6"')}</div>
    <div><button class="btn" type="submit">Keep settings</button></div>
  </form>
  <hr style="margin-block:2.5rem;border:0;border-top:2px solid var(--leaf)">
  ${gh ? `<h2>Connected to GitHub</h2><p class="hint" style="margin-block:.6rem 1rem">Disconnect when you finish on a shared computer. It removes the key from this browser.</p><button class="ghost" id="off" type="button">Disconnect</button>` : `
  <h2>Connect to GitHub</h2>
  <p class="hint">You need a key so that only you can publish. Never share it or send it to anyone.</p>
  <ol class="steps">
    <li>Open <a href="https://github.com/settings/personal-access-tokens/new?name=Dementia+blog+dashboard&contents=write" target="_blank" rel="noopener">GitHub’s new key page</a>.</li>
    <li>Under “Repository access”, choose “Only select repositories” and pick this website’s repository.</li>
    <li>Under “Permissions”, check that “Contents” is set to “Read and write”. Leave the rest alone.</li>
    <li>Create the key, copy it and paste it here.</li>
  </ol>
  <form class="form" id="join" novalidate>
    <div class="two">${field('Repository', 'repo', s.repo, 'required')}${field('Branch', 'branch', s.branch || 'main', 'required', 'The branch your website is published from.')}</div>
    ${field('GitHub key', 'token', '', 'required type="password" autocomplete="off"')}
    ${check('Stay connected on this device', 'keep', false)}
    <p class="hint">Tick this only on your own phone or computer. Otherwise the key is forgotten when you close this tab.</p>
    <div><button class="btn" type="submit">Connect</button></div>
  </form>`}`;
  $('#edit').onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    if (!phoneOk(v.whatsapp)) return notice('Check the WhatsApp number. Start with the country code and leave out the first 0, for example 92 300 1234567.');
    db.site = { ...s, whatsapp: phone(v.whatsapp), currency: v.currency.trim() || 'Rs' };
    settings(); status();
    notice(gh ? 'Kept. Press “Publish changes” to put it on your website.' : 'Kept for now. Connect to GitHub below to publish it.', true);
  };
  if (gh) $('#off').onclick = () => { session.set(null); gh = null; settings(); status(); };
  else $('#join').onsubmit = async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target)), b = $('button', e.target);
    for (const k in v) v[k] = v[k].trim();
    const keep = 'keep' in v; delete v.keep;
    if (!v.token || !/^[\w.-]+\/[\w.-]+$/.test(v.repo) || !v.branch) return notice('Fill in the repository (owner/name), branch and key.');
    if (changed() && !await ask(`<h2>Connect and lose changes?</h2><p>Connecting loads the latest site from GitHub. Changes you made before connecting will be lost.</p>${buttons('Connect anyway', true)}`)) return;
    b.disabled = true; b.textContent = 'Connecting…';
    try { await connect(v); session.set(v, keep); notice('Connected. You can publish now.', true); settings(); } catch (err) { notice(err.message); b.disabled = false; b.textContent = 'Connect'; }
    status();
  };
}

/* ---------- Moving between screens ---------- */
let here = '';
function route() {
  const h = location.hash.slice(1) || 'articles';
  if (editing && h !== here) { history.replaceState(null, '', `#${here}`); return notice('Keep or cancel your changes on this screen first.'); }
  here = h;
  const post = h.startsWith('edit-') && db.posts.find(p => p.slug === h.slice(5)), doc = h.startsWith('doctor-at-') && db.doctors[h.slice(10) - 1];
  const tab = /^doctor/.test(h) ? 'doctors' : h === 'settings' ? 'settings' : 'articles';
  $$('.bar nav a').forEach(a => (a.hash === `#${tab}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (h === 'write') editor(); else if (post) editor(post);
  else if (h === 'doctor-new') doctorForm(); else if (doc) doctorForm(doc);
  else if (tab === 'doctors') doctors(); else if (tab === 'settings') settings(); else articles();
  status(); scrollTo(0, 0); view.focus({ preventScroll: true });
}
addEventListener('hashchange', route);

(async () => {
  const s = session.get();
  let trouble = '';
  if (s) try { await connect(s); } catch (e) { trouble = e.message; if (e.status === 401) session.set(null); }
  if (!db) try { await loadPublic(); } catch { view.innerHTML = '<p>The site’s files could not be loaded. Open this page from your website, not as a file on your computer.</p>'; return; }
  route();
  if (trouble) notice(trouble); else if (!gh) notice('You can look around, but you need to connect to GitHub before you can publish.');
})();
