// Shared by every page: menu, drawings, text size, contents list.
(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const menu = document.querySelector('.menu'), nav = document.getElementById('nav'), topics = document.querySelector('.topics');
  menu.addEventListener('click', () => menu.setAttribute('aria-expanded', nav.classList.toggle('open')));
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (topics.open) { topics.open = false; topics.firstElementChild.focus(); }
    else if (nav.classList.contains('open')) { menu.click(); menu.focus(); }
  });
  document.addEventListener('click', e => { if (!topics.contains(e.target)) topics.open = false; });

  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: 0.35 });
  $$('.draw').forEach(x => seen.observe(x));

  const sizes = $$('.size button');
  if (sizes.length) {
    const set = v => {
      document.documentElement.style.setProperty('--size', v);
      sizes.forEach(b => b.setAttribute('aria-pressed', b.dataset.size === v));
      try { localStorage.setItem('text-size', v); } catch {}
    };
    let v = '1';
    try { v = localStorage.getItem('text-size') || '1'; } catch {}
    set(sizes.some(b => b.dataset.size === v) ? v : '1');
    sizes.forEach(b => b.addEventListener('click', () => set(b.dataset.size)));
  }

  const toc = document.querySelector('.toc');
  if (toc) {
    if (innerWidth < 992) toc.open = false;
    const links = $$('a', toc), heads = links.map(a => document.getElementById(a.hash.slice(1)));
    const mark = () => {
      let i = heads.findLastIndex(h => h.getBoundingClientRect().top < innerHeight * 0.35);
      links.forEach((a, n) => a.classList.toggle('here', n === i));
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }
})();
