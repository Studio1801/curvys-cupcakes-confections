/* Curvy's: website, editor and order tracker in one page. Works the way the B'anne editor does. */
(() => {
const read = (id) => JSON.parse(document.getElementById(id).textContent);
const site = read('d-site'), imgs = read('d-imgs'), seed = read('d-seed');
const app = document.querySelector('#app');
const tabs = [['orders', 'Orders'], ['home', 'Home'], ['bakes', 'Bakes'], ['builder', 'Builder'], ['sara', 'Sara'], ['business', 'Business']];
const spot = { orders: '#top', home: '#top', bakes: '#bakes', builder: '#flavors', sara: '#sara', business: 'footer' };
const statuses = [['new', 'New request'], ['confirmed', 'Confirmed'], ['baking', 'Baking'], ['ready', 'Ready for pickup'], ['done', 'Picked up']];

const esc = (v = '') => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clone = (v) => JSON.parse(JSON.stringify(v));
const pic = (src) => src?.startsWith('img:') ? imgs[src.slice(4)] || '' : src || '';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const day = (n) => { const d = new Date(Date.now() + n * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

/* Saved in this browser. If the browser doesn't allow that, it lasts until the page closes. */
const memory = {};
const store = {
  get(k) { try { const v = localStorage.getItem('curvys-' + k); if (v) return JSON.parse(v); } catch { /* not available */ } return memory[k] ?? null; },
  set(k, v) { memory[k] = v; try { localStorage.setItem('curvys-' + k, JSON.stringify(v)); return true; } catch (e) { return e.name !== 'QuotaExceededError'; } },
  drop(k) { delete memory[k]; try { localStorage.removeItem('curvys-' + k); } catch { /* not available */ } }
};

function examples() {
  const made = new Date().toISOString(), o = (code, status, title, sub, servings, inDays, time, name, n, allergies, notes, price, message, shot) => ({ code, status, title, sub, servings, date: day(inDays), time, name, phone: '203-555-01' + n, email: name.split(' ')[0].toLowerCase() + '@example.com', allergies, notes, price, message, shot, photo: '', made, updated: made, example: true });
  return [
    o('K7QF2M', 'new', 'Red velvet with cream cheese', 'Cupcakes with sprinkles', '24', 15, '', 'Jamie Example', '41', 'Tree nuts', 'Baby shower. Soft greens and gold if you can.', '', '', 'img:ex1'),
    o('B4TW9H', 'baking', 'Chocolate with strawberry', 'Cake with chocolate drizzle and a strawberry', '16', 2, '11:00', 'Morgan Example', '42', 'None', 'Says “Happy 40th, Dana”.', '95', 'Your layers are baking today. I’ll add the writing in the morning.', 'img:ex2'),
    o('R8NC3V', 'confirmed', 'Vanilla with key lime', 'Cupcakes with a candle', '36', 9, '15:30', 'Taylor Example', '43', 'Gluten free', 'Half with candles, half without.', '110', '', 'img:ex3'),
    o('P2XD6L', 'done', 'Cake pops', '', '30', -4, '10:00', 'Casey Example', '44', 'None', 'School fair.', '60', '', '')
  ];
}

const fill = (c) => ({ ...clone(seed), ...(c || {}) });
let saved, state, orders, tab = 'orders', view = document.body.dataset.start, owner = view === 'editor';
let status = { kind: '', text: '' };
const openOrders = new Set(), openInfo = new Set();
function boot() {
  saved = fill(store.get('content'));
  const draft = store.get('draft'); state = draft ? fill(draft) : clone(saved);
  if (draft && dirty()) status = { kind: 'is-dirty', text: 'Your unpublished changes are back. Check the preview, then publish when ready.' };
  orders = store.get('orders') || examples();
  if (view === 'editor' && !openOrders.size) { const first = orders.find((o) => o.status === 'new'); if (first && innerWidth >= 760) openOrders.add(first.code); }
}
const dirty = () => JSON.stringify(state) !== JSON.stringify(saved);
const getAt = (path) => path.split('.').reduce((n, k) => n?.[k], state);
const setAt = (path, value) => { const k = path.split('.'), last = k.pop(); k.reduce((n, x) => n[x], state)[last] = value; };
const orderOf = (code) => orders.find((o) => o.code === code);
const keepOrders = () => { if (!store.set('orders', orders)) say('is-error', 'This browser is out of space for the demo. Delete an old order or a photo.'); };

/* ---------- small helpers ---------- */
function ask(text, yes, red) {
  return new Promise((done) => {
    const d = document.createElement('dialog'); d.className = 'ask-box';
    d.innerHTML = '<p>' + esc(text) + '</p><div><button type="button" class="secondary" data-no>Cancel</button><button type="button" class="primary' + (red ? ' red' : '') + '" data-yes>' + esc(yes) + '</button></div>';
    document.body.append(d); let answer = false;
    d.addEventListener('click', (e) => { if (e.target.closest('[data-yes]')) { answer = true; d.close(); } else if (e.target.closest('[data-no]') || e.target === d) d.close(); });
    d.addEventListener('close', () => { d.remove(); done(answer); }); d.showModal();
  });
}
function field(path, label, o = {}) {
  const v = getAt(path) ?? '', id = 'f-' + path.replaceAll('.', '-');
  const at = ' id="' + id + '" data-path="' + path + '"' + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '');
  const input = o.area ? '<textarea rows="' + (o.rows || 3) + '"' + at + '>' + esc(v) + '</textarea>' : '<input type="' + (o.type || 'text') + '"' + at + ' value="' + esc(v) + '">';
  return '<div class="field"><label for="' + id + '"><span>' + esc(label) + '</span></label>' + (o.money ? '<div class="money">' + input + '</div>' : input) + (o.hint ? '<small>' + esc(o.hint) + '</small>' : '') + '</div>';
}
function photo(path, o = {}) {
  const p = getAt(path), src = pic(p?.src);
  return '<div class="media"><div class="thumb' + (o.tall ? ' tall' : '') + '"' + (o.tall ? ' style="aspect-ratio:4/5"' : '') + '>' + (src ? '<img src="' + esc(src) + '" alt="">' : '<div class="empty">No photo yet</div>') + '</div><div class="media-body">' +
    (o.extra || '') + (p && !o.bare ? field(path + '.alt', 'Describe the photo', { max: 200, hint: 'For people using screen readers.' }) : '') +
    '<div class="media-actions"><button type="button" class="secondary" data-act="pick" data-path="' + path + '">' + (src ? 'Replace photo' : 'Add a photo') + '</button>' + (o.optional && p ? '<button type="button" class="quiet danger" data-act="clear" data-path="' + path + '">Remove photo</button>' : '') + '</div></div></div>';
}
const panel = (title, help, body) => '<section class="panel">' + (title ? '<h2>' + title + '</h2>' : '') + (help ? '<p class="help">' + help + '</p>' : title ? '<p class="help" style="margin-bottom:.4rem"></p>' : '') + body + '</section>';

/* ---------- tabs ---------- */
const views = {
  home: () => '<p class="intro">Changes show in the preview right away. They go live when you press Publish.</p>' +
    panel('Top of the page', '', field('cta', 'Yellow button', { max: 28, hint: 'Also used at the bottom of the page.' }) + field('hint', 'Line under the button', { max: 60 })) +
    panel('Bakes heading', '', '<div class="row">' + field('ask', 'Heading', { max: 30 }) + field('party', 'Highlighted word', { max: 18 }) + '</div>' + field('bakesIntro', 'Line under the heading', { max: 140 })) +
    panel('Moving red strip', 'One thing per line.', field('strip', 'What you make', { area: true, rows: 7, max: 400 })) +
    panel('How ordering works', '', field('stepsTitle', 'Heading', { max: 40 }) + state.steps.map((s, i) => '<div class="item"><div class="item-head"><h3>Step ' + (i + 1) + '</h3></div>' + field('steps.' + i + '.title', 'Title', { max: 30 }) + field('steps.' + i + '.text', 'Text', { area: true, rows: 2, max: 200 }) + '</div>').join('')),

  bakes: () => '<p class="intro">The four big cards, with their photos and starting prices.</p>' +
    state.bakes.map((b, i) => panel(esc(b.title || 'Card ' + (i + 1)), '', photo('bakes.' + i + '.photo') + '<div class="row">' + field('bakes.' + i + '.title', 'Name', { max: 24 }) + field('bakes.' + i + '.price', 'Starting price', { max: 10, money: true, hint: 'Leave empty to hide the price tag.' }) + '</div>' + field('bakes.' + i + '.text', 'Line under the photo', { max: 90 }) + field('bakes.' + i + '.link', 'Order link', { max: 34 }))).join(''),

  builder: () => '<p class="intro">What people can pick when they build a cupcake or cake. Untick something and it disappears until you tick it again.</p>' +
    panel('Cake flavors', 'The color is used in the 3D cake.', flavors('cakes', 'cake flavor')) + panel('Frostings', 'Pick a color and the 3D cupcake gets piped in it.', flavors('frosts', 'frosting')) +
    panel('Toppings', '', state.tops.map((t, i) => '<div class="flavor plain"><strong>' + esc(t.name) + '</strong>' + tick('tops.' + i) + '</div>').join('')) +
    panel('Your cakes, for ideas', 'The photo row under the builder.', state.ideas.map((x, i) => '<div class="item">' + photo('ideas.' + i + '.photo', { bare: true, extra: field('ideas.' + i + '.name', 'Name', { max: 24 }) }) + '</div>').join('')) +
    panel('Heading', '', field('buildTitle', 'Builder heading', { max: 36 })),

  sara: () => '<p class="intro">The Meet Sara part of the page.</p>' + panel('', '', field('sara.title', 'Heading', { max: 60 }) + field('sara.text', 'Your story', { area: true, rows: 8, max: 1500, hint: 'Leave a blank line between paragraphs.' })) +
    panel('Your photo', 'A tall photo works best.', photo('sara.photo', { tall: true, optional: true }) + field('sara.caption', 'Handwritten line', { max: 36 })),

  business: () => '<p class="intro">Used across the whole site and on every customer’s order page.</p>' + panel('', '', field('business.town', 'Town', { max: 60 }) + '<div class="row">' + field('business.phone', 'Phone', { type: 'tel', max: 30 }) + field('business.email', 'Email', { type: 'email', max: 120 }) + '</div>' + field('business.instagram', 'Instagram link', { type: 'url', max: 300 }) + field('business.facebook', 'Facebook link', { type: 'url', max: 300 })) +
    panel('Pickup', 'Only shown to customers with a confirmed order.', field('business.pickup', 'Where and when to pick up', { area: true, rows: 2, max: 240 })),

  orders() {
    const late = (a, b) => (a.date || '9').localeCompare(b.date || '9'), group = (title, list) => list.length ? '<h2 class="group">' + title + '</h2>' + list.map(card).join('') : '';
    const fresh = orders.filter((o) => o.status === 'new'), done = orders.filter((o) => o.status === 'done'), next = orders.filter((o) => !['new', 'done'].includes(o.status)).sort(late);
    return '<div class="order-top"><p class="intro">Requests from the website land here. Each customer gets their own page that updates when you change something.</p><button type="button" class="secondary" data-act="add-order">+ New order</button></div>' +
      (orders.length ? '' : '<p class="hint">No orders yet.</p>') + group('New requests', fresh) + group('Coming up', next) + group('Picked up', done.sort((a, b) => late(b, a)));
  }
};
const tick = (path) => '<label class="check"><input type="checkbox" data-act="tick" data-path="' + path + '.on"' + (getAt(path).on ? ' checked' : '') + '> On<span class="tm"> the menu</span></label>';
const flavors = (key, noun) => state[key].map((x, i) => '<div class="flavor' + (x.on ? '' : ' is-off') + '"><input type="color" aria-label="Color for ' + esc(x.name || noun) + '" data-path="' + key + '.' + i + '.color" value="' + esc(x.color) + '"><input type="text" aria-label="Name" placeholder="Name this ' + noun + '" maxlength="24" data-path="' + key + '.' + i + '.name" value="' + esc(x.name) + '"><div class="end">' + tick(key + '.' + i) + (x.id.startsWith('own-') ? '<button type="button" class="quiet danger" data-act="remove" data-path="' + key + '" data-index="' + i + '" aria-label="Remove ' + esc(x.name || noun) + '">Remove</button>' : '') + '</div></div>').join('') +
  (state[key].length < 6 ? '<button type="button" class="secondary add" data-act="add-flavor" data-path="' + key + '">+ Add a ' + noun + '</button>' : '<p class="hint">Six is the most that fits.</p>');

/* ---------- orders ---------- */
const when = (o) => { if (!o.date) return 'No date yet'; const d = new Date(o.date + 'T12:00:00'), n = Math.round((d - new Date(day(0) + 'T12:00:00')) / 864e5); return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + (o.status === 'done' || n < 0 ? '' : n === 0 ? ', today' : n === 1 ? ', tomorrow' : ', in ' + n + ' days'); };
const noAllergy = (a) => !a || /^(none|no|n\/a|nope|-)\.?$/i.test(a.trim());
const digits = (p) => '+1' + String(p || '').replace(/\D/g, '').replace(/^1(?=\d{10})/, '');
function of(o, key, label, x = {}) {
  const id = 'o-' + o.code + '-' + key, at = ' id="' + id + '" data-order-field="' + key + '" data-code="' + o.code + '"' + (x.placeholder ? ' placeholder="' + esc(x.placeholder) + '"' : '') + ' maxlength="' + (x.max || 200) + '"', v = esc(o[key]);
  const input = x.area ? '<textarea rows="' + (x.rows || 3) + '"' + at + '>' + v + '</textarea>' : '<input type="' + (x.type || 'text') + '"' + at + ' value="' + v + '">';
  return '<div class="field"><label for="' + id + '"><span>' + label + '</span></label>' + (x.money ? '<div class="money">' + input + '</div>' : input) + (x.hint ? '<small>' + x.hint + '</small>' : '') + '</div>';
}
const headline = (o) => (o.title || 'New order') + (o.name ? ' for ' + o.name.replace(/ Example$/, '') : '');
const facts = (o) => { const row = (k, v, c) => v ? '<dt>' + k + '</dt><dd' + (c ? ' class="' + c + '"' : '') + '>' + esc(v) + '</dd>' : ''; return row('What', o.sub || o.title) + row('Servings', o.servings) + row('Allergies', o.allergies || 'Not given', noAllergy(o.allergies) ? '' : 'warn') + row('Notes', o.notes) + row('From', o.name); };
function card(o) {
  const label = statuses.find(([k]) => k === o.status)[1], pics = (o.shot ? '<img src="' + esc(pic(o.shot)) + '" alt="What they built">' : '') + (o.photo ? '<img class="ins" src="' + esc(o.photo) + '" alt="Their inspiration photo">' : '');
  return '<details class="section-card order-card" data-order="' + o.code + '"' + (openOrders.has(o.code) ? ' open' : '') + '><summary><strong>' + esc(headline(o)) + '</strong><span class="when">' + esc(when(o)) + (o.servings ? ' · ' + esc(o.servings) + ' servings' : '') + '</span><span class="pill is-' + o.status + '">' + label + '</span></summary><div class="section-body">' +
    '<div class="facts' + (pics ? '' : ' no-pic') + '">' + (pics ? '<div>' + pics + '</div>' : '') + '<div><dl data-facts>' + facts(o) + '</dl><div class="contact">' + (o.phone ? '<a class="secondary" href="tel:' + digits(o.phone) + '">Call</a><a class="secondary" href="sms:' + digits(o.phone) + '">Text</a>' : '') + (o.email ? '<a class="secondary" href="mailto:' + esc(o.email) + '?subject=' + encodeURIComponent('Your Curvy’s order ' + o.code) + '">Email</a>' : '') + '</div></div></div>' +
    '<div class="field"><span class="label" id="s-' + o.code + '">Where the order is</span><div class="steps" role="group" aria-labelledby="s-' + o.code + '">' + statuses.map(([k, l]) => '<button type="button" data-act="status" data-code="' + o.code + '" data-value="' + k + '" aria-pressed="' + (k === o.status) + '">' + l + '</button>').join('') + '</div></div>' +
    '<div class="row trio">' + of(o, 'price', 'Your price', { money: true, max: 10, placeholder: 'Not set' }) + of(o, 'date', 'Date', { type: 'date' }) + of(o, 'time', 'Pickup time', { type: 'time' }) + '</div>' +
    of(o, 'message', 'Note to your customer', { area: true, rows: 2, max: 600, placeholder: 'Optional', hint: 'Shows on their order page.' }) +
    '<div class="field"><label for="l-' + o.code + '"><span>Their order page</span></label><div class="link-row"><input type="text" id="l-' + o.code + '" readonly value="your-website.com/order/' + o.code + '"><button type="button" class="secondary" data-act="copy" data-code="' + o.code + '">Copy</button><button type="button" class="secondary" data-act="see" data-code="' + o.code + '">Open</button></div><small>The link works once the site is live. For now, press Open.</small></div>' +
    '<details class="more-info" data-info="' + o.code + '"' + (openInfo.has(o.code) ? ' open' : '') + '><summary>Edit order details</summary>' + of(o, 'title', 'Flavors or name', { max: 90 }) + of(o, 'sub', 'Details', { max: 160 }) + '<div class="row">' + of(o, 'name', 'Customer', { max: 80 }) + of(o, 'servings', 'Servings', { type: 'number' }) + '</div><div class="row">' + of(o, 'phone', 'Phone', { type: 'tel', max: 30 }) + of(o, 'email', 'Email', { type: 'email', max: 120 }) + '</div>' + of(o, 'allergies', 'Allergies', { max: 200 }) + of(o, 'notes', 'Notes', { area: true, rows: 2, max: 800 }) +
    '<div class="media-actions"><span class="spacer"></span><button type="button" class="quiet danger" data-act="delete-order" data-code="' + o.code + '">Delete order</button></div></details></div></details>';
}
function newCode() { const l = 'ABCDEFGHJKMNPQRTUVWXYZ2346789'; let c; do c = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => l[b % l.length]).join(''); while (orderOf(c)); return c; }
function addOrder(o) { const at = new Date().toISOString(), n = { code: newCode(), status: 'new', title: '', sub: '', servings: '', date: '', time: '', name: '', phone: '', email: '', allergies: '', notes: '', price: '', message: '', shot: '', photo: '', ...o, made: at, updated: at }; orders.unshift(n); keepOrders(); return n; }

/* ---------- the website, shown full size or beside the editor ---------- */
const pv = { ready: false, open: true, device: 'phone', timer: 0, sent: '', focused: null, code: '' };
const box = document.createElement('aside'); box.className = 'preview'; box.setAttribute('aria-label', 'Website preview');
box.innerHTML = '<div class="preview-head"><div class="preview-title"><strong>Preview</strong><span>Only you see this until you publish.</span></div><div class="preview-pages" role="group" aria-label="Part of the page">' + [['#top', 'Top'], ['#bakes', 'Bakes'], ['#flavors', 'Builder'], ['#sara', 'Sara']].map(([t, l]) => '<button type="button" data-to="' + t + '">' + l + '</button>').join('') + '</div><div class="preview-devices" role="group" aria-label="Screen size"><button type="button" data-device="desktop">Computer</button><button type="button" data-device="phone">Phone</button></div></div><div class="preview-stage"><div class="preview-frame"><iframe title="Curvy’s website"></iframe></div><p class="preview-loading">Loading the website…</p></div>';
document.body.append(box);
const frame = box.querySelector('iframe'), back = document.createElement('button'); back.type = 'button'; back.className = 'back'; back.hidden = true; document.body.append(back);
const tell = (type, more = {}) => { if (pv.ready) frame.contentWindow.postMessage({ curvys: 1, type, ...more }, '*'); };
const wide = () => innerWidth >= 760;
frame.srcdoc = site.replace(/@@([\w-]+)@@/g, (_, n) => imgs[n]);

function layout() {
  const ed = view === 'editor', show = !ed || pv.open;
  document.body.classList.toggle('site', !ed); document.body.classList.toggle('preview-docked', ed && show && wide()); document.body.classList.toggle('preview-full', ed && show && !wide());
  box.classList.toggle('is-shut', !show); box.style.visibility = show ? '' : 'hidden'; box.inert = !show;
  const fresh = orders.filter((o) => o.status === 'new').length; back.hidden = ed || !owner; back.innerHTML = 'Back to the editor' + (fresh ? '<b>' + fresh + '</b>' : ''); back.setAttribute('aria-label', 'Back to the editor' + (fresh ? ', ' + fresh + ' new' : ''));
  const b = app.querySelector('[data-act="preview"]'); if (b) { b.setAttribute('aria-pressed', String(pv.open)); b.textContent = pv.open ? 'Hide preview' : 'Preview'; }
  fit(); ink(false);
}
function fit() {
  const stage = box.querySelector('.preview-stage'), shell = box.querySelector('.preview-frame'), r = stage.getBoundingClientRect(); if (!r.width) return;
  const ed = view === 'editor', phone = ed && pv.device === 'phone', slim = ed && !wide(), w = !ed || slim ? r.width : phone ? 390 : 1280, frameUp = phone && !slim;
  const k = !ed || slim ? 1 : frameUp ? Math.min(1, (r.width - 32) / 390, (r.height - 32) / 700) : Math.min(1, r.width / 1280), h = frameUp ? Math.min(844, (r.height - 32) / k) : r.height / k;
  shell.classList.toggle('is-phone', frameUp); shell.style.width = w * k + 'px'; shell.style.height = h * k + 'px'; frame.style.width = w + 'px'; frame.style.height = h + 'px'; frame.style.transform = k === 1 ? '' : 'scale(' + k + ')';
  box.querySelectorAll('[data-device]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.device === pv.device)));
}
new ResizeObserver(fit).observe(box.querySelector('.preview-stage')); addEventListener('resize', layout);
function push(now) {
  clearTimeout(pv.timer);
  const go = () => { const c = view === 'editor' ? state : saved, s = JSON.stringify(c); if (pv.ready && s !== pv.sent) { pv.sent = s; tell('content', { content: c }); } };
  now ? go() : pv.timer = setTimeout(go, 250);
}
const showOrder = (code) => { const o = orderOf(code); pv.code = o ? code : ''; if (o) tell('order', { order: { ...o, name: o.name.replace(/ Example$/, ''), shot: pic(o.shot), photo: '' } }); else tell('missing', { code }); };
const showPart = (to) => { pv.code = ''; tell('go', { to }); };
let orderTimer; const refreshOrder = (code) => { clearTimeout(orderTimer); orderTimer = setTimeout(() => { if (pv.code === code) showOrder(code); }, 250); };
const follow = () => { if (tab === 'orders') { const c = [...openOrders].at(-1); c ? showOrder(c) : showPart('#top'); } else showPart(spot[tab]); };
box.addEventListener('click', (e) => { const p = e.target.closest('[data-to]'), d = e.target.closest('[data-device]'); if (p) showPart(p.dataset.to); if (d) { pv.device = d.dataset.device; fit(); } });

function go(next, code) {
  view = next; if (next === 'editor') owner = true;
  if (next === 'editor' && !app.innerHTML) render(); else if (next === 'editor') rerender();
  layout(); push(true); if (code) showOrder(code); else if (next === 'editor') follow(); else showPart('#top');
  document.title = next === 'editor' ? 'Curvy’s website editor' : 'Curvy’s Cupcakes & Confections';
}
back.addEventListener('click', () => { if (orders.some((o) => o.status === 'new')) tab = 'orders'; go('editor'); });

addEventListener('message', (e) => {
  const m = e.data; if (e.source !== frame.contentWindow || !m?.curvys) return;
  if (m.type === 'ready') { pv.ready = true; pv.sent = ''; box.classList.add('is-ready'); push(true); if (view === 'editor') follow(); }
  if (m.type === 'page') pv.code = '';
  if (m.type === 'owner') go('editor');
  if (m.type === 'open') showOrder(m.code);
  if (m.type === 'order') {
    const o = addOrder(Object.fromEntries(['title', 'sub', 'servings', 'date', 'name', 'phone', 'email', 'allergies', 'notes', 'shot', 'photo'].map((k) => [k, String(m.order[k] || '')])));
    openOrders.clear(); openOrders.add(o.code); tell('sent', { code: o.code });
    if (view === 'editor') { if (tab === 'orders') rerender(); badge(); say('is-ok', 'New request from ' + esc(o.name) + '. It’s at the top of Orders.'); } else layout();
  }
});

/* ---------- drawing the editor ---------- */
function render() {
  app.innerHTML = '<header class="top"><div class="top-row"><img src="' + imgs.logo + '" alt="Curvy’s Cupcakes and Confections" width="82" height="54"><strong>Website editor</strong><span class="spacer"></span><button type="button" class="quiet" data-act="view">View website</button></div>' +
    '<nav class="tabs" role="tablist" aria-label="Parts of the editor">' + tabs.map(([id, l]) => '<button type="button" role="tab" data-act="tab" data-tab="' + id + '" aria-selected="' + (id === tab) + '">' + l + '</button>').join('') + '<span class="tab-ink" aria-hidden="true"></span></nav></header>' +
    '<div class="notice is-demo"><strong>Demo.</strong> The orders are examples, and everything saves in this browser only. <button type="button" class="quiet" data-act="reset">Start over</button></div>' +
    '<main id="view">' + views[tab]() + '</main><div class="savebar"><div class="savebar-row"><p class="status" role="status" aria-live="polite"></p><button type="button" class="quiet" data-act="undo">Discard</button><button type="button" class="secondary" data-act="preview">Preview</button><button type="button" class="primary" data-act="save">Publish changes</button></div></div><input type="file" id="picker" accept="image/*" hidden>';
  badge(); bar(); layout();
}
function rerender() {
  const y = scrollY, id = document.activeElement?.id; app.querySelector('#view').innerHTML = views[tab](); app.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  if (id) document.getElementById(id)?.focus({ preventScroll: true }); scrollTo(0, y); badge(); bar(); ink(false);
}
function badge() { const n = orders.filter((o) => o.status === 'new').length, b = app.querySelector('[data-tab="orders"]'); if (b) b.innerHTML = 'Orders' + (n ? '<span class="count" aria-label="' + n + ' new">' + n + '</span>' : ''); }
function ink(move) { const i = app.querySelector('.tab-ink'), c = app.querySelector('[data-tab][aria-selected="true"]'); if (!i || !c) return; i.classList.toggle('is-moving', move && !still()); i.style.transform = 'translateX(' + c.offsetLeft + 'px)'; i.style.width = c.offsetWidth + 'px'; }
function bar() {
  const s = app.querySelector('.status'); if (!s) return; const d = dirty();
  s.innerHTML = status.text || (d ? 'Unpublished changes. Check the preview, then publish.' : tab === 'orders' ? 'Orders save on their own.' : 'Everything is published.'); s.className = 'status ' + (status.kind || (d ? 'is-dirty' : ''));
  app.querySelector('[data-act="save"]').disabled = !d; app.querySelector('[data-act="undo"]').hidden = !d;
}
let draftTimer; function changed() { status = { kind: '', text: '' }; bar(); push(); clearTimeout(draftTimer); draftTimer = setTimeout(() => dirty() ? store.set('draft', state) : store.drop('draft'), 400); }
const say = (kind, text) => { status = { kind, text }; bar(); };
const glow = (n) => { if (!n || still()) return; n.classList.add('is-entering'); setTimeout(() => n.classList.remove('is-entering'), 900); };
const leave = (n) => { if (!n || still()) return Promise.resolve(); n.classList.add('is-leaving'); return new Promise((r) => setTimeout(r, 200)); };

/* ---------- editing ---------- */
app.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.orderField) {
    const o = orderOf(t.dataset.code); o[t.dataset.orderField] = t.dataset.orderField === 'price' ? t.value.replace(/[^\d.,]/g, '') : t.value; o.updated = new Date().toISOString();
    const c = t.closest('[data-order]'); c.querySelector('summary strong').textContent = headline(o); c.querySelector('.when').textContent = when(o) + (o.servings ? ' · ' + o.servings + ' servings' : ''); c.querySelector('[data-facts]').innerHTML = facts(o);
    refreshOrder(o.code); keepOrders(); return;
  }
  if (t.dataset.path && t.type !== 'checkbox') { setAt(t.dataset.path, t.value); changed(); if (/^(cakes|frosts)\./.test(t.dataset.path)) { clearTimeout(aimTimer); aimTimer = setTimeout(() => { pv.focused = null; point(t.dataset.path); }, 420); } }
});
let aimTimer; function point(path) { if (!pv.open || path === pv.focused) return; pv.focused = path; tell('focus', { path }); }
app.addEventListener('focusin', (e) => { const t = e.target.closest('[data-path],[data-order-field]'); if (!t) return; if (t.dataset.orderField) { if (pv.code !== t.dataset.code) showOrder(t.dataset.code); point('order.' + t.dataset.orderField); } else if (t.dataset.path) point(t.dataset.path); });
app.addEventListener('focusout', (e) => { if (!e.relatedTarget?.closest?.('[data-path],[data-order-field]')) { pv.focused = null; tell('focus', { path: null }); } });
app.addEventListener('toggle', (e) => {
  const d = e.target; if (d.dataset.info) { d.open ? openInfo.add(d.dataset.info) : openInfo.delete(d.dataset.info); return; }
  if (!d.dataset.order || !d.isConnected) return; const c = d.dataset.order; if (d.open === openOrders.has(c)) return; if (d.open) { openOrders.add(c); showOrder(c); } else { openOrders.delete(c); if (pv.code === c) follow(); }
}, true);

app.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return; const { act, path, code } = b.dataset, i = Number(b.dataset.index);
  if (act !== 'save') status = { kind: '', text: '' };
  if (act === 'tab') { if (b.dataset.tab === tab) return; tab = b.dataset.tab; rerender(); ink(true); scrollTo(0, 0); const v = app.querySelector('#view'); glow(v); follow(); return; }
  if (act === 'preview') { pv.open = !pv.open; layout(); return; }
  if (act === 'view') return go('site');
  if (act === 'save') return save();
  if (act === 'undo') { if (await ask('Throw away your unpublished changes? The website stays as it is now.', 'Discard', true)) { state = clone(saved); store.drop('draft'); rerender(); push(true); } return; }
  if (act === 'reset') { if (await ask('Start the demo over? This clears every change and order you added.', 'Start over', true)) { ['content', 'draft', 'orders'].forEach((k) => store.drop(k)); openOrders.clear(); openInfo.clear(); tab = 'orders'; boot(); rerender(); push(true); follow(); } return; }
  if (act === 'tick') {
    const [key] = path.split('.'); if (!b.checked && key !== 'tops' && state[key].filter((x) => x.on).length < 2) { b.checked = true; return say('is-error', 'Keep at least one on the menu.'); }
    setAt(path, b.checked); b.closest('.flavor').classList.toggle('is-off', !b.checked); changed(); return;
  }
  if (act === 'add-flavor') { const color = (path === 'cakes' ? ['#e58aa0', '#7b4a2e'] : ['#b79be0', '#d9a066', '#8fd3c8']).find((c) => !state[path].some((x) => x.color === c)) || '#e8c9a0'; state[path].push({ id: 'own-' + Date.now(), name: '', color, on: true }); rerender(); changed(); const rows = app.querySelectorAll('[data-path^="' + path + '."][type=text]'); const last = rows[rows.length - 1]; glow(last.closest('.flavor')); last.focus(); return; }
  if (act === 'remove') { await leave(b.closest('.flavor')); state[path].splice(i, 1); if (!state[path].some((x) => x.on)) state[path][0].on = true; rerender(); changed(); return; }
  if (act === 'clear') { setAt(path, null); rerender(); changed(); return; }
  if (act === 'pick') { const p = app.querySelector('#picker'); p.value = ''; p.onchange = () => p.files[0] && receive(p.files[0], path); p.click(); return; }
  if (act === 'status') {
    const o = orderOf(code), was = b.closest('[data-order]').getBoundingClientRect().top; o.status = b.dataset.value; o.updated = new Date().toISOString(); keepOrders(); rerender();
    const c = app.querySelector('[data-order="' + code + '"]'); scrollBy(0, c.getBoundingClientRect().top - was); c.querySelector('.steps [aria-pressed="true"]').focus({ preventScroll: true }); showOrder(code); say('is-ok', 'Saved. ' + esc(o.name ? o.name.split(' ')[0] + '’s' : 'Their') + ' order page is updated.'); return;
  }
  if (act === 'add-order') { const o = addOrder({ status: 'confirmed' }); openOrders.clear(); openOrders.add(o.code); openInfo.add(o.code); rerender(); const c = app.querySelector('[data-order="' + o.code + '"]'); glow(c); c.scrollIntoView({ block: 'start' }); scrollBy(0, -130); c.querySelector('[data-order-field="title"]').focus({ preventScroll: true }); showOrder(o.code); return; }
  if (act === 'delete-order') { if (!await ask('Delete “' + headline(orderOf(code)) + '”? Their order page stops working.', 'Delete order', true)) return; await leave(app.querySelector('[data-order="' + code + '"]')); orders = orders.filter((o) => o.code !== code); openOrders.delete(code); keepOrders(); rerender(); follow(); return; }
  if (act === 'see') return go('site', code);
  if (act === 'copy') { const f = document.getElementById('l-' + code); let ok = false; try { await navigator.clipboard.writeText(f.value); ok = true; } catch { f.select(); try { ok = document.execCommand('copy'); } catch { /* selected for them instead */ } } b.textContent = ok ? 'Copied' : 'Selected'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); }
});

async function receive(file, path) {
  if (!/^image\//.test(file.type)) return say('is-error', 'Choose a photo.');
  try {
    const m = await createImageBitmap(file), k = Math.min(1, 1300 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.round(m.width * k); c.height = Math.round(m.height * k); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height);
    setAt(path, { src: c.toDataURL('image/jpeg', 0.82), alt: getAt(path)?.alt || '' }); rerender(); changed(); pv.focused = null; setTimeout(() => point(path), 320); say('is-dirty', 'Photo added. Check the preview, then publish.');
  } catch { say('is-error', 'That photo couldn’t be opened. Try a JPEG or PNG.'); }
}
function save() {
  if ([...state.cakes, ...state.frosts].some((x) => !x.name.trim())) { if (tab !== 'builder') { tab = 'builder'; rerender(); follow(); } return say('is-error', 'A flavor has no name. Add one or remove it.'); }
  const names = (l) => new Set(l.map((x) => x.name.trim().toLowerCase())).size === l.length; if (!names(state.cakes) || !names(state.frosts)) return say('is-error', 'Two flavors have the same name. Change one of them.');
  if (!store.set('content', state)) return say('is-error', 'This browser is out of space for the demo. Remove a photo and try again.');
  saved = clone(state); clearTimeout(draftTimer); store.drop('draft'); say('is-ok', 'Published. Your changes are on the website.');
  const b = app.querySelector('[data-act="save"]'); b.classList.add('is-done'); b.textContent = 'Published'; setTimeout(() => { b.classList.remove('is-done'); b.textContent = 'Publish changes'; }, 1800);
}

window.curvys = { go, get orders() { return orders; }, get state() { return state; }, store };
boot(); pv.device = innerWidth >= 1080 ? 'desktop' : 'phone'; if (!wide()) pv.open = false;
if (view === 'editor') render(); layout();
})();
