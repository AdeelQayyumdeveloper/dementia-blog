// Search, filter and arrange the articles page.
(() => {
  const $ = id => document.getElementById(id), shelf = $('shelf'), items = [...shelf.children];
  const by = {
    order: (a, b) => a.dataset.i - b.dataset.i,
    short: (a, b) => a.dataset.min - b.dataset.min || a.dataset.i - b.dataset.i,
    az: (a, b) => a.querySelector('h2').textContent.localeCompare(b.querySelector('h2').textContent, 'en', { numeric: true })
  };
  const featured = items.filter(li => li.classList.contains('big'));
  function show() {
    const words = $('q').value.toLowerCase().trim().split(/\s+/), topic = $('topic').value, plainView = !topic && !$('q').value.trim() && $('sort').value === 'order';
    featured.forEach(li => li.classList.toggle('big', plainView));
    const list = [...items].sort((a, b) => (plainView ? featured.includes(b) - featured.includes(a) : 0) || by[$('sort').value](a, b));
    let n = 0;
    for (const li of list) {
      li.hidden = !(words.every(w => li.dataset.text.includes(w)) && (!topic || li.dataset.cat === topic));
      n += !li.hidden;
      shelf.append(li);
    }
    $('count').textContent = `${n} ${n === 1 ? 'article' : 'articles'}`;
    $('none').hidden = n > 0;
  }
  ['q', 'topic', 'sort'].forEach(id => $(id).addEventListener('input', show));
  show();
})();
