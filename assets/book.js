// Choose a day and time, then send the request on WhatsApp.
(() => {
  const pad = n => String(n).padStart(2, '0');
  const clock = m => `${Math.floor(m / 60) % 12 || 12}:${pad(m % 60)} ${m < 720 ? 'am' : 'pm'}`;
  const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

  document.querySelectorAll('.doctor').forEach(card => {
    const d = JSON.parse(card.dataset.doctor), form = card.querySelector('.pick'), now = new Date();
    const days = [];
    for (let i = 0; i < 14 && days.length < 6; i++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), times = [];
      for (const h of d.hours.filter(h => h.day === date.getDay()))
        for (let t = mins(h.from); t + d.minutes <= mins(h.to); t += Math.max(5, d.minutes))
          if (i || t > now.getHours() * 60 + now.getMinutes() + 30) times.push(t);
      if (times.length) days.push({ date, times });
    }
    if (!days.length) return;
    const chips = (name, list, pick) => {
      const box = el('div', { className: 'chips' });
      list.forEach(([value, text], i) => {
        const input = el('input', { type: 'radio', name: `${d.id}-${name}`, value, checked: i === 0 });
        input.addEventListener('change', () => pick(i));
        box.append(el('label', {}, input, el('span', { textContent: text })));
      });
      return box;
    };
    let day = 0, time = 0;
    const timeSet = el('fieldset'), name = el('input', { type: 'text', autocomplete: 'name', id: `${d.id}-name` });
    const says = el('output'), send = el('a', { className: 'btn book', target: '_blank', rel: 'noopener' }), tip = el('p', { className: 'tip' });
    const update = () => {
      const { date, times } = days[day];
      const when = `${date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} at ${clock(times[time])}`;
      const who = name.value.trim();
      const text = `Hello, I would like to book an appointment with ${d.name} (${d.specialty}) on ${when}.${who ? ` My name is ${who}.` : ''} Fee shown: ${d.fee}.`;
      says.textContent = text;
      if (d.num) send.href = `https://wa.me/${d.num}?text=${encodeURIComponent(text)}`;
    };
    const drawTimes = () => {
      time = 0;
      timeSet.replaceChildren(el('legend', { textContent: 'Choose a time' }), chips('time', days[day].times.map(t => [t, clock(t)]), i => { time = i; update(); }));
    };
    const daySet = el('fieldset', {}, el('legend', { textContent: 'Choose a day' }), chips('day', days.map(({ date }, i) => [i, date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })]), i => { day = i; drawTimes(); update(); }));
    drawTimes();
    name.addEventListener('input', update);
    if (d.num) { send.textContent = 'Book on WhatsApp'; tip.textContent = 'This opens WhatsApp with your message ready. You press send.'; }
    else { send.textContent = 'Book on WhatsApp'; send.setAttribute('aria-disabled', 'true'); send.setAttribute('role', 'link'); send.style.opacity = 0.55; tip.textContent = 'Online booking opens once the clinic’s WhatsApp number is added.'; }
    form.append(daySet, timeSet, el('label', { className: 'name', htmlFor: name.id, textContent: 'Your name' }), name, el('p', { className: 'tip', textContent: 'Your message will say:' }), says, send, tip);
    form.addEventListener('submit', e => e.preventDefault());
    update();
    form.hidden = false;
    card.querySelectorAll('.plain').forEach(x => x.remove());
  });
})();
