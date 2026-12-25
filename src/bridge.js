/* Connects the page to the editor: shows Sara's content, passes orders along, and draws the order page. */
(() => {
  const $ = (q, r = document) => r.querySelector(q), all = (q, r = document) => [...r.querySelectorAll(q)];
  const say = (type, more = {}) => parent.postMessage({ curvys: 1, type, ...more }, '*');
  const esc = (v = '') => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pics = {}; all('img[data-n]').forEach((i) => { pics['img:' + i.dataset.n] = i.src; });
  const url = (s) => pics[s] || s, get = (o, p) => p.split('.').reduce((n, k) => n?.[k], o);
  const page = $('#page'), track = $('#track'), bench = $('#flavors');
  let C = null, shown = null, mode = 'home', code = '', hush = 0;

  function apply(c) {
    C = c;
    all('[data-e]').forEach((n) => { const v = get(c, n.dataset.e) ?? ''; if (n.textContent !== v) n.textContent = v; });
    all('[data-gone]:not(button)').forEach((n) => { n.hidden = !String(get(c, n.dataset.gone) ?? '').trim(); });
    all('[data-price]').forEach((n) => { n.textContent = '$' + String(get(c, n.dataset.price) ?? '').replace(/^\$/, ''); });
    all('img[data-p]').forEach((n) => { const p = get(c, n.dataset.p); if (!p) return; const s = url(p.src); if (n.getAttribute('src') !== s) n.src = s; n.alt = p.alt || ''; });
    all('[data-h]').forEach((n) => { const [k, p] = n.dataset.h.split(':'), v = String(get(c, p) ?? '').trim(); n.href = k === 'tel' ? 'tel:+1' + v.replace(/\D/g, '').replace(/^1(?=\d{10})/, '') : k === 'mail' ? 'mailto:' + v : /^https?:\/\//.test(v) ? v : '#'; n.hidden = !v; });
    const strip = c.strip.split('\n').map((t) => t.trim()).filter(Boolean).join(' \u00a0 ✻ \u00a0 ') + ' \u00a0 ✻'; all('.tick span').forEach((n) => { if (n.textContent !== strip) n.textContent = strip; });
    const box = $('[data-sara]'), text = c.sara.text.split(/\n\s*\n/).filter((t) => t.trim()); if (box.dataset.t !== c.sara.text) { box.dataset.t = c.sara.text; box.innerHTML = text.map((t) => '<p style="margin:0;font-size:19px;max-width:34em">' + esc(t.trim()) + '</p>').join(''); }
    const slot = $('[data-me]'), me = c.sara.photo; slot.textContent = me?.src ? '' : 'Photo of Sara'; slot.style.background = me?.src ? `#EFC0C9 url("${url(me.src)}") center/cover` : '#EFC0C9'; if (me?.src) { slot.setAttribute('role', 'img'); slot.setAttribute('aria-label', me.alt || 'Sara'); }
    if (bench.stock) bench.stock(c);
    if (mode === 'order' && shown) order(shown);
  }

  /* ---------- the customer's order page ---------- */
  const layers = [
    '<path d="M13 46H51L46 74Q32 78 18 74Z" fill="#A82A38"/><path d="M20 46h5l2 30h-5zM31 46h5v31h-5zM41 46h5l-4 30h-4z" fill="#F3C9D1"/>',
    '<ellipse cx="32" cy="46" rx="19" ry="4.500" fill="#F0CE62"/>',
    '<path d="M9 47Q7 32 32 32T55 47Q50 51 44 48Q38 52 32 48Q26 52 20 48Q14 51 9 47Z" fill="#5B2F24"/>',
    '<path d="M13 37Q9 28 20 26Q17 17 27 15Q28 8 34 4Q34 12 39 15Q48 18 45 26Q55 28 51 37Q42 43 32 40Q22 43 13 37Z" fill="#EFC0C9"/><path d="M20 26Q32 32 45 26M27 15Q33 18 39 15" fill="none" stroke="#D99AA8" stroke-width="2" stroke-linecap="round"/>',
    '<path d="M20 33l3 2M42 31l-3 2M30 22l3 1M36 27l2-2M27 35l3-1" stroke="#17767D" stroke-width="2.600" stroke-linecap="round"/><path d="M25 21l2 2M41 22l-2 1M34 34l3 1M46 34l-2-1" stroke="#A82A38" stroke-width="2.600" stroke-linecap="round"/><circle cx="33" cy="3" r="5.500" fill="#A82A38"/>'
  ];
  const steps = [['new', 'Request sent', 'Sara has your request', 'She reads every request herself and replies with a price. Nothing is booked until you both agree.'],
    ['confirmed', 'Confirmed', 'You’re on the calendar', 'Your date is saved. Sara starts baking close to the day so everything is fresh.'],
    ['baking', 'Baking', 'It’s in the oven', 'Sara is working on your order right now.'],
    ['ready', 'Ready for pickup', 'Ready when you are', 'Your order is boxed up and waiting for you.'],
    ['done', 'Picked up', 'Enjoy every bite', 'Thank you for ordering from Curvy’s. Send Sara a photo from the party.']];
  const day = (d) => d ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : 'To be agreed';
  const clock = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return ', ' + (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm'); };
  const top = (right, h, p) => '<div class="tk-top"><div class="tk-in"><div class="tk-bar"><button type="button" data-home>Curvy’s</button><span>' + right + '</span></div><h1>' + h + '</h1><p>' + p + '</p></div></div>';

  function find(missed) {
    last = {}; drawn = ''; track.innerHTML = top('', 'Track your order', 'Type in the code from your confirmation.') + '<div class="tk-body"><form class="tk-find"><label>Order code<input name="code" maxlength="12" autocomplete="off" required value="' + esc(missed || '') + '"></label><button type="submit">Find it</button>' + (missed ? '<p role="alert">No order matches that code. Check it and try again.</p>' : '') + '</form></div>';
  }
  let last = {}, drawn = '';
  function order(o) {
    shown = o; const all_ = JSON.stringify([o, C?.business]); if (drawn === all_ && track.firstChild && !$('.tk-find', track)) return; drawn = all_;
    const at = Math.max(0, steps.findIndex(([k]) => k === o.status)), s = steps[at], b = C?.business || {}, row = (k, v, f) => v ? '<dt>' + k + '</dt><dd' + (f ? ' data-f="' + f + '"' : '') + '>' + v + '</dd>' : '';
    const same = last.code === o.code, moved = !same || last.at !== at, from = same ? last.at : -1;
    track.innerHTML = top('Order ' + esc(o.code), s[2], (o.name ? 'Hi ' + esc(o.name.split(' ')[0]) + '. ' : '') + s[3]) +
      '<div class="tk-body"><ol class="tk-steps" data-f="status">' + steps.map(([, label], i) => '<li class="' + (i <= at ? 'on' : '') + (i === at ? ' here' : '') + (moved && i <= at && i > from ? ' fresh' : '') + '" style="--d:' + Math.max(0, i - Math.max(from, 0)) + '"' + (i === at ? ' aria-current="step"' : '') + '><svg viewBox="0 0 64 78" aria-hidden="true">' + layers.slice(0, i + 1).join('') + '</svg>' + label + '</li>').join('') + '</ol>' +
      '<div class="tk-two"><div>' + (o.shot ? '<img class="tk-pic" src="' + esc(o.shot) + '" alt="' + esc(o.title) + '">' : '') +
      (o.message ? '<div class="tk-note" data-f="message"><h2>A note from Sara</h2><p>' + esc(o.message) + '</p>' + (o.updated ? '<small>' + new Date(o.updated).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '</small>' : '') + '</div>' : '') + '</div>' +
      '<div class="tk-card" data-f="details"><h2>' + esc(o.title || 'Your order') + '</h2><dl>' + row('What', esc(o.sub), 'sub') + row('Servings', esc(o.servings || ''), 'servings') + row('Date', esc(day(o.date) + clock(o.time)), 'date') + row('Price', o.price ? '$' + esc(o.price) : 'Sara will reply with a price', 'price') + row('Allergies', esc(o.allergies), 'allergies') + row('Notes', esc(o.notes).replace(/\n/g, '<br>'), 'notes') + (at > 0 && at < 4 ? row('Pickup', esc(b.pickup), 'pickup') : '') + '</dl></div></div>' +
      '<p class="tk-help">Questions or changes? Call <a href="tel:+1' + esc(String(b.phone || '').replace(/\D/g, '')) + '">' + esc(b.phone) + '</a> or email <a href="mailto:' + esc(b.email) + '">' + esc(b.email) + '</a> and mention order ' + esc(o.code) + '.</p></div>';
    if (same && mode === 'order') {
      if (moved) all('h1, .tk-top p', track).forEach((n, i) => Motion.enter(n, 0, 20, { duration: 620, delay: i * 70 }));
      ['price', 'date', 'servings', 'allergies', 'notes', 'sub'].forEach((k) => { if (last.o[k] !== o[k]) Motion.run($('[data-f="' + k + '"]', track), [{ backgroundColor: '#F0CE62' }, { backgroundColor: '#F0CE6200' }], { duration: 1400, easing: 'ease' }); });
      if (last.o.message !== o.message && !last.o.message) Motion.run($('.tk-note', track), [{ opacity: 0, scale: .94 }, { opacity: 1, scale: 1 }], { duration: 560 });
    }
    last = { code: o.code, at, o: { ...o } };
  }
  function show(next, quiet) { const change = next !== mode; mode = next; page.hidden = next !== 'home'; track.hidden = next === 'home'; if (change) { scrollTo(0, 0); dispatchEvent(new Event('resize')); const n = next === 'home' ? page : track; Motion.run(n, [{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease' }); if (next !== 'home') all('.tk-bar, h1, .tk-top p, .tk-steps, .tk-find, .tk-two > *, .tk-help', track).forEach((e, i) => Motion.enter(e, 0, 26, { duration: 680, delay: i * 55 })); } if (!quiet) say('page', { page: next }); }

  /* ---------- pointing the preview at what's being edited ---------- */
  let ring = null;
  const into = (n, block = 'center') => n.scrollIntoView({ block, behavior: still ? 'auto' : 'smooth' });
  function focus(path) {
    if (ring) ring.classList.remove('focus-ring'); ring = null; if (!path) return;
    let n = null;
    if (path.startsWith('order.')) { const f = path.slice(6); n = $('[data-f="' + f + '"]', track) || $('[data-f="details"]', track); if (n?.matches('dd')) n = n.closest('.tk-card'); }
    else {
      const [a, i] = path.split('.');
      if (a === 'cakes' || a === 'frosts') { const x = C[a][i]; if (x && x.on && x.name && bench.choose) { bench.choose(a === 'cakes' ? 'cake' : 'frost', x.name); n = all('[data-fid]', bench).find((b) => b.dataset.fid === x.id); } if (!n) n = $(a === 'cakes' ? '.sl' : '.sr'); }
      else if (a === 'tops') n = $('.tops');
      else if (path === 'strip') n = $('.tick').parentElement;
      else if (path === 'sara.text') n = $('[data-sara]'); else if (path.startsWith('sara.photo')) n = $('[data-me]').parentElement;
      else if (path === 'business.pickup') n = $('[data-e="steps.2.text"]');
      else for (let p = path; p && !n; p = p.includes('.') ? p.slice(0, p.lastIndexOf('.')) : '') { const hits = all(`[data-e="${p}"],[data-price="${p}"],[data-p="${p}"],[data-h$=":${p}"]`).filter((q) => q.offsetParent); n = a === 'business' ? hits.at(-1) : hits[0]; if (n?.matches('[data-price]')) n = n.parentElement; }
    }
    if (n) { ring = n; n.classList.add('focus-ring'); into(n); }
  }

  /* ---------- sending a request ---------- */
  const form = $('#order-form'), date = form.elements.date, t = new Date(); date.min = new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const small = async (file) => { try { const b = await createImageBitmap(file), k = Math.min(1, 900 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.8); } catch { return ''; } };
  const snap = () => { const c = $('[data-shot]'); if (!c || c.style.opacity !== '1' || c.parentElement.style.display === 'none') return ''; const o = document.createElement('canvas'); o.width = o.height = 420; const g = o.getContext('2d'); g.drawImage(c, 0, 0, 420, 420); return o.toDataURL('image/webp', 0.85); };
  form.addEventListener('submit', async () => {
    const v = Object.fromEntries(new FormData(form)); const file = form.elements.photo.files[0];
    const other = !['Cupcakes', 'Cake'].includes(v.item);
    say('order', { order: { title: $('[data-title]').textContent, sub: other ? '' : $('[data-sub]').textContent, servings: v.servings, date: v.date, name: v.name, phone: v.phone, email: v.email, allergies: v.allergies, notes: v.notes, shot: snap(), photo: file ? await small(file) : '' } });
  });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button,a'); if (!b) return;
    if ('home' in b.dataset) { show('home'); return; }
    if ('owner' in b.dataset) { say('owner'); return; }
    if ('find' in b.dataset) { shown = null; find(); show('order'); return; }
    if ('mine' in b.dataset) { say('open', { code }); return; }
    if (b.matches('a[target],a[href^="http"]')) { b.target = '_blank'; b.rel = 'noopener'; }
  });
  track.addEventListener('submit', (e) => { e.preventDefault(); say('open', { code: e.target.elements.code.value.toUpperCase().replace(/[^A-Z0-9]/g, '') }); });

  addEventListener('message', (e) => {
    const m = e.data; if (e.source !== parent || !m || !m.curvys) return;
    if (m.type === 'content') apply(m.content);
    if (m.type === 'focus') focus(m.path);
    if (m.type === 'go') { hush = Date.now() + 1100; if (ring) focus(null); show('home', true); const n = $(m.to || '#top'); if (m.to === '#top' || !m.to) scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); else into(n, 'start'); }
    if (m.type === 'order') { order(m.order); show('order', true); }
    if (m.type === 'missing') { shown = null; find(m.code); show('order', true); }
    if (m.type === 'sent') { code = m.code; $('[data-code]').textContent = m.code; into($('#order'), 'start'); }
  });

  /* ---------- how the page moves ---------- */
  const seg = $('.seg'), slide = () => Motion.glide(seg, $('[aria-pressed="true"]', seg)); new MutationObserver(slide).observe(seg, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] }); addEventListener('resize', slide); document.fonts.ready.then(slide); slide();
  all('[data-title], [data-sub]').forEach((n) => { let was = n.textContent; new MutationObserver(() => { if (n.textContent === was) return; was = n.textContent; n.getAnimations().forEach((a) => a.cancel()); Motion.enter(n, 0, 10, { duration: 420 }); }).observe(n, { childList: true, characterData: true, subtree: true }); });

  /* Sections rise in the first time they're seen. */
  if (!Motion.calm()) {
    const parts = all('#bakes h2, #bakes h2 + p, .bake, .khead > *, .side, .tops, .ideas, #order, #page section > div > h2, #page ol > li, [data-sara], #sara h2, #page footer > div > *').concat($('.ideas').previousElementSibling, $('[data-me]').parentElement);
    const seen = new IntersectionObserver((list) => { let i = 0; for (const e of list) if (e.isIntersecting) { const n = e.target; seen.unobserve(n); n.style.opacity = ''; Motion.run(n, [{ opacity: 0, translate: '0 38px' }, { opacity: 1, translate: '0 0' }], { duration: 900, delay: i++ * 80 }); } }, { rootMargin: '0px 0px -7% 0px' });
    new Set(parts).forEach((n) => { n.style.opacity = 0; seen.observe(n); });
  }

  /* Tells the editor which part of the page is showing. */
  let part = '#top', busy = 0; const spots = ['#top', '#bakes', '#flavors', '#sara'];
  addEventListener('scroll', () => { if (busy || mode !== 'home') return; busy = setTimeout(() => { busy = 0; if (Date.now() < hush) return; const now = spots.filter((q) => $(q).getBoundingClientRect().top < innerHeight * 0.45).at(-1) || '#top'; if (now !== part) say('part', { to: now }); part = now; }, 120); }, { passive: true });

  say('ready');
  /* The opening waits for the lettering, then plays as the page fades in. */
  const root = document.documentElement; root.classList.add('hold'); let up = false; const open = () => { if (up) return; up = true; root.classList.remove('hold'); say('painted'); };
  Promise.all(['400 60px Anton', '400 20px "Caveat Brush"', '400 16px "DM Sans"', '700 16px "DM Sans"'].map((x) => document.fonts.load(x))).then(open, open); setTimeout(open, 1500);
})();
