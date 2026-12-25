/* Curvy's: website, editor and order tracker in one page. Works the way the B'anne editor does. */
(() => {
const read = (id) => JSON.parse(document.getElementById(id).textContent);
const site = read('d-site'), imgs = read('d-imgs'), seed = read('d-seed');
const app = document.querySelector('#app');
const tabs = [['home', 'Home'], ['bakes', 'Bakes'], ['builder', 'Builder'], ['sara', 'Sara'], ['business', 'Business']];
const spot = { home: '#top', bakes: '#bakes', builder: '#flavors', sara: '#sara', business: 'footer' };
const statuses = [['new', 'New request'], ['confirmed', 'Confirmed'], ['baking', 'Baking'], ['ready', 'Ready for pickup'], ['done', 'Picked up']];

const esc = (v = '') => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clone = (v) => JSON.parse(JSON.stringify(v));
const pic = (src) => src?.startsWith('img:') ? imgs[src.slice(4)] || '' : src || '';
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
/* Each area has its own address on the live site. The one-file previews just switch views. */
const web = document.body.dataset.web === '1', paths = { site: '/', orders: '/orders', editor: '/editor' }, asked = web ? new URLSearchParams(location.search).get('code') : null;
const link = (code) => (web ? location.origin : 'https://your-website.com') + '/order?code=' + code;
const start = document.body.dataset.start;
let saved, state, orders, tab = 'home', view = start === 'order' ? 'site' : start, owner = view !== 'site', area = view === 'editor' ? 'editor' : 'orders';
let filter = 'all', search = '', picked = null, reading = false; // reading: on a phone, the open order covers the list
let status = { kind: '', text: '' }, arrived = null;
const openInfo = new Set();
function boot() {
  saved = fill(store.get('content'));
  const draft = store.get('draft'); state = draft ? fill(draft) : clone(saved);
  if (draft && dirty()) status = { kind: 'is-dirty', text: 'Your unpublished changes are back. Check the preview, then publish when ready.' };
  orders = store.get('orders') || examples();
  picked = orderOf(asked) ? asked : (shelf('new')[0] || shelf('next')[0] || orders[0])?.code || null; reading = view === 'orders' && Boolean(asked && orderOf(asked));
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
    d.addEventListener('close', () => { setTimeout(() => d.remove(), 260); done(answer); }); d.showModal();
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
    panel('Pickup', 'Only shown to customers with a confirmed order.', field('business.pickup', 'Where and when to pick up', { area: true, rows: 2, max: 240 }))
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

const shelves = [['new', 'New requests', 'New'], ['next', 'Coming up', 'Coming up'], ['done', 'Picked up', 'Picked up']];
const shelfOf = (o) => o.status === 'new' || o.status === 'done' ? o.status : 'next';
function shelf(key) { const by = (a, b) => (a.date || '9').localeCompare(b.date || '9'), l = orders.filter((o) => shelfOf(o) === key); return key === 'new' ? l : l.sort(key === 'done' ? (a, b) => by(b, a) : by); }
const matches = (o) => !search.trim() || [o.title, o.sub, o.name, o.code, o.phone, o.email, o.notes].join(' ').toLowerCase().includes(search.trim().toLowerCase());
const pill = (o) => '<span class="pill is-' + o.status + '">' + statuses.find(([k]) => k === o.status)[1] + '</span>';
const line = (o) => when(o) + (o.servings ? ' · ' + o.servings + ' servings' : '');
const who = (o) => o.name.replace(/ Example$/, '');
const first = (o) => who(o).split(' ')[0];

const orderFilters = () => [['all', 'All'], ...shelves.map(([k, , l]) => [k, l])].map(([k, l]) => '<button type="button" data-act="filter" data-value="' + k + '" aria-pressed="' + (k === filter) + '">' + l + ' <b></b></button>').join('');
function orderList() {
  const row = (o) => '<button type="button" class="od-row" data-act="read" data-code="' + o.code + '">' + (o.shot ? '<img src="' + esc(pic(o.shot)) + '" alt="">' : '<span class="od-blank" aria-hidden="true">' + esc((o.title || '?').charAt(0)) + '</span>') + '<span class="od-text"><strong>' + esc(who(o) || 'No name yet') + '</strong><span>' + esc(o.title || 'New order') + '</span><span class="soft">' + esc(when(o)) + '</span></span>' + pill(o) + '</button>';
  const items = shelves.filter(([k]) => filter === 'all' || filter === k).flatMap(([k, title]) => { const l = shelf(k).filter(matches); return l.length ? [['title-' + k, '<h2>' + title + '</h2>'], ...l.map((o) => [o.code, row(o)])] : []; });
  return items.length ? items : [['none', '<p class="hint od-none">' + (search.trim() ? 'Nothing matches “' + esc(search.trim()) + '”.' : filter === 'all' ? 'No orders yet. Requests from the website show up here.' : 'Nothing here right now.') + '</p>']];
}
function orderPage(o) {
  if (!o) return '<div class="od-empty"><p>Pick an order from the list.</p></div>';
  const at = statuses.findIndex(([k]) => k === o.status), pics = (o.shot ? '<img src="' + esc(pic(o.shot)) + '" alt="What they built">' : '') + (o.photo ? '<img class="ins" src="' + esc(o.photo) + '" alt="Their inspiration photo">' : '');
  return '<button type="button" class="quiet od-back" data-act="to-list">← All orders</button>' +
    '<header class="od-head"><div><h1>' + esc(headline(o)) + '</h1><p>' + esc(line(o)) + '</p></div><span class="od-code">' + o.code + '</span></header>' +
    '<ol class="track" aria-label="Where the order is">' + statuses.map(([k, l], i) => '<li class="' + (i <= at ? 'on' : '') + (i < at ? ' past' : '') + '"><button type="button" data-act="status" data-code="' + o.code + '" data-value="' + k + '"' + (i === at ? ' aria-current="step"' : '') + '><i aria-hidden="true"><b>' + (i + 1) + '</b><svg viewBox="0 0 16 16"><path d="M3 8.500l3.400 3.400L13 4.800"/></svg></i>' + l + '</button></li>').join('') + '</ol>' +
    '<div class="od-cols"><section class="panel"><h2>The order</h2><div class="facts' + (pics ? '' : ' no-pic') + '">' + (pics ? '<div>' + pics + '</div>' : '') + '<dl data-facts>' + facts(o) + '</dl></div>' +
    '<div class="contact">' + (o.phone ? '<a class="secondary" href="tel:' + digits(o.phone) + '">Call</a><a class="secondary" href="sms:' + digits(o.phone) + '">Text</a>' : '') + (o.email ? '<a class="secondary" href="mailto:' + esc(o.email) + '?subject=' + encodeURIComponent('Your Curvy’s order ' + o.code) + '">Email</a>' : '') + '</div>' +
    '<details class="more-info" data-info="' + o.code + '"' + (openInfo.has(o.code) ? ' open' : '') + '><summary>Edit order details</summary>' + of(o, 'title', 'Flavors or name', { max: 90 }) + of(o, 'sub', 'Details', { max: 160 }) + '<div class="row">' + of(o, 'name', 'Customer', { max: 80 }) + of(o, 'servings', 'Servings', { type: 'number' }) + '</div><div class="row">' + of(o, 'phone', 'Phone', { type: 'tel', max: 30 }) + of(o, 'email', 'Email', { type: 'email', max: 120 }) + '</div>' + of(o, 'allergies', 'Allergies', { max: 200 }) + of(o, 'notes', 'Notes', { area: true, rows: 2, max: 800 }) +
    '<div class="media-actions"><span class="spacer"></span><button type="button" class="quiet danger" data-act="delete-order" data-code="' + o.code + '">Delete order</button></div></details></section>' +
    '<div><section class="panel"><h2>Your reply</h2>' + of(o, 'price', 'Price', { money: true, max: 10, placeholder: 'Not set' }) + '<div class="row trio">' + of(o, 'date', 'Date', { type: 'date' }) + of(o, 'time', 'Pickup time', { type: 'time' }) + '</div>' + of(o, 'message', 'Note to your customer', { area: true, rows: 3, max: 600, placeholder: 'Optional' }) + '</section>' +
    '<section class="panel"><h2>Their order page</h2><p class="help">What your customer sees. It updates when you change something here.</p><div class="link-row"><input type="text" id="l-' + o.code + '" aria-label="Link to their order page" readonly value="' + esc(link(o.code).replace(/^https?:\/\//, '')) + '"><button type="button" class="secondary" data-act="copy" data-code="' + o.code + '">Copy</button></div><button type="button" class="secondary add" data-act="see" data-code="' + o.code + '">See their page</button>' + (web ? '<p class="hint">In this demo the link only opens in this browser.</p>' : '') + '</section></div></div>';
}
views.orders = () => '<div class="od-bar"><div class="od-filters" role="group" aria-label="Show">' + orderFilters() + '</div><input type="search" id="od-search" aria-label="Search orders" placeholder="Search name or flavor" value="' + esc(search) + '"><button type="button" class="primary" data-act="add-order">+ New order</button></div>' +
  '<div class="od"><nav class="od-list" aria-label="Orders"><div class="od-rows"></div></nav><div class="od-main">' + orderPage(orderOf(picked)) + '</div></div>';
/* Rows are kept and moved rather than redrawn, so they can glide to their new spot. */
function drawList(still) {
  const l = app.querySelector('.od-rows'); if (!l) return; const old = new Map([...l.children].map((n) => [n.key, n])), play = Motion.flip([...l.children], (n) => n.key), focused = document.activeElement;
  const next = orderList().map(([key, html]) => { const o = old.get(key); if (o && o.html === html) return o; const t = document.createElement('template'); t.innerHTML = html; const n = t.content.firstChild; n.key = key; n.html = html; return n; });
  if (next.length !== l.children.length || next.some((n, i) => n !== l.children[i])) { const held = l.contains(focused); l.replaceChildren(...next); if (!still) play(next); if (held) focused.focus({ preventScroll: true }); }
  l.querySelectorAll('.od-row').forEach((n) => n.dataset.code === picked ? n.setAttribute('aria-current', 'true') : n.removeAttribute('aria-current'));
  app.querySelectorAll('.od-filters button').forEach((b) => { const k = b.dataset.value, n = String(k === 'all' ? orders.length : shelf(k).length), c = b.querySelector('b'); b.setAttribute('aria-pressed', String(k === filter)); if (c.textContent !== n) { if (c.textContent) bump(c); c.textContent = n; } });
  place(); badge();
}
const bump = (n) => Motion.run(n, [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 420 });
/* Puts every sliding highlight where it belongs. */
function place() {
  const $ = (q) => app.querySelector(q);
  Motion.glide($('.areas'), $('.areas [aria-current]')); Motion.glide($('.tabs'), $('[data-tab][aria-selected="true"]')); Motion.glide($('.od-filters'), $('.od-filters [aria-pressed="true"]'));
  Motion.glide($('.od-list'), $('.od-row[aria-current]')); Motion.glide($('.track'), $('.track [aria-current]')?.parentElement);
  Motion.glide(box.querySelector('.preview-devices'), box.querySelector('[data-device][aria-pressed="true"]')); Motion.glide(box.querySelector('.preview-pages'), box.querySelector('[data-to][aria-pressed="true"]'));
}
function openOrder(code, move) {
  const m = app.querySelector('.od-main'); if (!m) return; const phone = !wide(), at = (c) => [...app.querySelectorAll('.od-row')].findIndex((n) => n.dataset.code === c), way = at(code) < at(picked) ? -1 : 1, same = code === picked && (reading || !phone);
  if (same && move) { reading = true; layout(); address(); return; }
  if (move) Motion.ghost(phone ? app.querySelector('.od-list') : m, phone ? -28 : 0, phone ? 0 : -10 * way);
  picked = code; reading = true; m.innerHTML = orderPage(orderOf(code)); if (move && phone) scrollTo(0, 0); drawList(); layout(); note(); address();
  if (move) arrive(m, phone ? 36 : 0, phone ? 0 : 16 * way);
}
/* An order's parts settle in one after another. */
const arrive = (m, x, y) => m.querySelectorAll('.od-back, .od-head, .track, .od-cols .panel').forEach((n, i) => Motion.enter(n, x, y, { duration: 560, delay: 70 + i * 38 }));
function moveTrack(o) {
  const at = statuses.findIndex(([k]) => k === o.status); app.querySelectorAll('.track li').forEach((n, i) => { n.classList.toggle('on', i <= at); n.classList.toggle('past', i < at); const b = n.firstChild; i === at ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); if (i === at) Motion.run(b.firstChild, [{ scale: 1 }, { scale: 1.22 }, { scale: 1 }], { duration: 480 }); });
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

let arriving = false, shown = null;
function layout() {
  const ed = view === 'editor', show = view === 'site' || arriving || (ed && pv.open), c = document.body.classList, was = shown, spot = box.getBoundingClientRect();
  c.toggle('site', view === 'site'); c.toggle('full', view === 'site' || arriving); c.toggle('at-orders', view === 'orders'); c.toggle('od-reading', view === 'orders' && reading); c.toggle('preview-docked', ed && pv.open && wide()); c.toggle('preview-full', ed && pv.open && !wide());
  const head = app.querySelector('.top'); if (head) document.body.style.setProperty('--head', head.offsetHeight + 'px');
  shown = show; box.inert = !show;
  if (show) { if (was !== true) { box.getAnimations().forEach((a) => a.cancel()); box.removeAttribute('style'); if (was === false && ed && !arriving) Motion.enter(box, wide() ? 28 : 0, wide() ? 0 : 28, { duration: 480 }); } }
  else if (was && !Motion.calm()) { Object.assign(box.style, { left: spot.left + 'px', top: spot.top + 'px', width: spot.width + 'px', height: spot.height + 'px', right: 'auto', bottom: 'auto' }); Motion.done(Motion.run(box, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: wide() ? '28px 0' : '0 28px' }], { duration: 240, fill: 'forwards' })).then(() => { if (!shown) { box.removeAttribute('style'); box.style.visibility = 'hidden'; box.getAnimations().forEach((a) => a.cancel()); } }); }
  else if (was !== false) box.style.visibility = 'hidden';
  const fresh = orders.filter((o) => o.status === 'new').length, home = area === 'editor' ? 'Back to the editor' : 'Back to orders', hide = view !== 'site' || !owner, html = home + (fresh ? '<b>' + fresh + '</b>' : '');
  if (back.innerHTML !== html) { back.innerHTML = html; if (!back.hidden) bump(back.querySelector('b')); } back.setAttribute('aria-label', home + (fresh ? ', ' + fresh + ' new' : '')); if (back.hidden !== hide) { back.hidden = hide; if (!hide) Motion.enter(back, 0, 24, { duration: 560, delay: 260 }); }
  const b = app.querySelector('[data-act="preview"]'); if (b) { b.setAttribute('aria-pressed', String(pv.open)); Motion.label(b, pv.open ? 'Hide preview' : 'Preview'); }
  if (show) fit(); place();
}
function fit() {
  const stage = box.querySelector('.preview-stage'), shell = box.querySelector('.preview-frame'), r = { width: stage.clientWidth, height: stage.clientHeight }; if (!r.width) return;
  const ed = view === 'editor' && !arriving, phone = ed && pv.device === 'phone', slim = ed && !wide(), w = !ed || slim ? r.width : phone ? 390 : 1280, frameUp = phone && !slim;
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
const showPart = (to) => { pv.code = ''; tell('go', { to }); mark(to); };
const mark = (to) => { box.querySelectorAll('[data-to]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.to === to))); if (view === 'editor') place(); };
const follow = () => showPart(spot[tab]);
box.addEventListener('click', (e) => { const p = e.target.closest('[data-to]'), d = e.target.closest('[data-device]'); if (p) showPart(p.dataset.to); if (d && pv.device !== d.dataset.device) { pv.device = d.dataset.device; fit(); place(); Motion.run(frame, [{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }], { duration: 560 }); } });

const titles = { site: 'Curvy’s Cupcakes & Confections', editor: 'Curvy’s website editor', orders: 'Curvy’s orders' };
function address(push) { if (!web) return; const to = view === 'orders' && picked && reading ? '/orders?code=' + picked : view === 'site' && pv.code ? '/order?code=' + pv.code : paths[view]; if (location.pathname + location.search !== to) history[push ? 'pushState' : 'replaceState'](null, '', to); }
let handoff = 0;
function go(next, code, quiet) {
  const from = view, y = scrollY, docked = from === 'editor' && pv.open && wide() ? box.getBoundingClientRect() : null, motion = !Motion.calm(), c = document.body.classList;
  clearTimeout(handoff); arriving = false; c.remove('leaving');
  if (next !== 'site' && from !== 'site' && from !== next) Motion.ghost(app.querySelector('#view'), next === 'editor' ? -22 : 22, 0);
  view = next; if (motion && next !== 'site' && from === 'site') arriving = true;
  if (next !== 'site') { owner = true; area = next; render(); scrollTo(0, 0); }
  if (motion && next === 'site' && from !== 'site') { document.body.style.setProperty('--y', -y + 'px'); document.body.style.setProperty('--w', (docked ? docked.left : innerWidth) + 'px'); c.add('leaving'); handoff = setTimeout(() => c.remove('leaving'), 620); }
  if (arriving) handoff = setTimeout(() => { arriving = false; if (view === 'editor' && pv.open) Motion.run(box, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }); layout(); }, 230);
  layout(); push(true); if (next === 'site') code ? showOrder(code) : from === 'editor' && !pv.code ? 0 : showPart('#top'); else if (next === 'editor') follow();
  document.title = titles[next]; if (!quiet) address(true); if (from === next) return;
  if (next === 'site') docked ? Motion.run(box, [{ clipPath: `inset(${docked.top}px ${innerWidth - docked.right}px ${innerHeight - docked.bottom}px ${docked.left}px round 14px)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 600 }) : Motion.run(box, [{ opacity: 0, scale: .985 }, { opacity: 1, scale: 1 }], { duration: 460 });
  else { if (from === 'site') Motion.run(app, [{ opacity: 0 }, { opacity: 1 }], { duration: 170, easing: 'linear' }); settle(from === 'site' ? 0 : next === 'editor' ? 26 : -26, from === 'site' ? 18 : 0); }
}
/* New content comes in from the side it lives on. */
function settle(x, y) {
  const v = app.querySelector('#view'); if (view === 'orders') { Motion.enter(v.querySelector('.od-bar'), x, y, { duration: 560, delay: 70 }); Motion.enter(v.querySelector('.od-list'), x, y, { duration: 560, delay: 105 }); if (wide() || reading) arrive(v.querySelector('.od-main'), x, y); return; }
  [...v.children].slice(0, 7).forEach((n, i) => Motion.enter(n, x, y, { duration: 560, delay: 70 + i * 42 }));
}
/* Coming back from the website: if a request was just sent, open it. */
function home(to) { if (arrived && orderOf(arrived)) { picked = arrived; to = 'orders'; filter = 'all'; search = ''; reading = true; } arrived = null; go(to); }
back.addEventListener('click', () => home(area));
addEventListener('popstate', () => { const p = location.pathname, c = new URLSearchParams(location.search).get('code'); if (p === '/orders') { if (orderOf(c)) picked = c; reading = Boolean(c); go('orders', null, true); } else if (p === '/editor') go('editor', null, true); else go('site', p === '/order' ? c : null, true); });

/* Another tab changed something: a customer sent a request, or Sara moved an order along. */
addEventListener('storage', (e) => {
  if (e.key === 'curvys-orders') {
    const had = new Set(orders.map((o) => o.code)); orders = store.get('orders') || examples(); if (view === 'site' && pv.code) showOrder(pv.code);
    if (view === 'orders') { drawList(); if (!app.querySelector('.od-main').contains(document.activeElement)) { app.querySelector('.od-main').innerHTML = orderPage(orderOf(picked)); place(); } }
    badge(); layout(); const n = orders.find((o) => !had.has(o.code) && o.status === 'new'); if (n && view !== 'site') say('is-ok', 'New request from ' + esc(first(n)) + '.');
  }
  if (e.key === 'curvys-content') { const clean = !dirty(); saved = fill(store.get('content')); if (clean) { state = clone(saved); if (view === 'editor') rerender(); } push(true); }
});

addEventListener('message', (e) => {
  const m = e.data; if (e.source !== frame.contentWindow || !m?.curvys) return;
  if (m.type === 'painted') box.classList.add('is-ready');
  if (m.type === 'part' && view === 'editor' && !pv.code) mark(m.to);
  if (m.type === 'ready') { pv.ready = true; pv.sent = ''; push(true); if (view === 'editor') follow(); if (start === 'order' && !owner) showOrder((asked || '').toUpperCase()); }
  if (m.type === 'page') pv.code = '';
  if (m.type === 'owner') home('orders');
  if (m.type === 'open') showOrder(m.code);
  if (m.type === 'order') {
    const o = addOrder(Object.fromEntries(['title', 'sub', 'servings', 'date', 'name', 'phone', 'email', 'allergies', 'notes', 'shot', 'photo'].map((k) => [k, String(m.order[k] || '')])));
    arrived = o.code; tell('sent', { code: o.code }); badge(); layout();
    if (view === 'editor') say('is-ok', 'New request from ' + esc(first(o)) + '. It’s in Orders.');
  }
});

/* ---------- drawing the editor ---------- */
function render() {
  const od = view === 'orders', part = (id, label) => '<button type="button" data-act="area" data-value="' + id + '">' + label + '</button>';
  if (!app.querySelector('.top')) app.innerHTML = '<header class="top"><div class="top-row"><img src="' + imgs.logo + '" alt="Curvy’s Cupcakes and Confections" width="82" height="54"><nav class="areas" aria-label="Orders or website">' + part('orders', 'Orders') + part('editor', 'Edit website') + '</nav><span class="spacer"></span><button type="button" class="quiet" data-act="view"><span>View <span class="lg">web</span>site</span></button></div><div class="tab-slot"></div></header><main id="view"></main><p class="demo-note"></p><div class="foot"></div><input type="file" id="picker" accept="image/*" hidden>';
  app.querySelectorAll('.areas button').forEach((b) => b.dataset.value === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const slot = app.querySelector('.tab-slot'), had = Boolean(slot.firstChild);
  if (od) slot.innerHTML = ''; else if (!had) { slot.innerHTML = '<nav class="tabs" role="tablist" aria-label="Parts of the website">' + tabs.map(([id, l]) => '<button type="button" role="tab" data-act="tab" data-tab="' + id + '" aria-selected="' + (id === tab) + '">' + l + '</button>').join('') + '</nav>'; Motion.enter(slot.firstChild, 0, -10); }
  app.querySelector('#view').innerHTML = od ? views.orders() : views[tab]();
  app.querySelector('.demo-note').innerHTML = 'Demo: ' + (od ? 'these orders are examples, and everything' : 'everything') + ' saves in this browser only. <button type="button" class="quiet" data-act="reset">Start over</button>';
  if (od || !had) app.querySelector('.foot').innerHTML = od ? '<p class="status toast" role="status" aria-live="polite"></p>' : '<div class="savebar"><div class="savebar-row"><p class="status" role="status" aria-live="polite"></p><button type="button" class="quiet" data-act="undo">Discard</button><button type="button" class="secondary" data-act="preview"></button><button type="button" class="primary" data-act="save"><span class="label">Publish changes</span></button></div></div>';
  if (!od && !had) Motion.enter(app.querySelector('.savebar'), 0, 40, { duration: 520 });
  drawList(true); badge(); bar();
}
function rerender() {
  const y = scrollY, id = document.activeElement?.id; app.querySelector('#view').innerHTML = view === 'orders' ? views.orders() : views[tab](); app.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  drawList(true); if (id) document.getElementById(id)?.focus({ preventScroll: true }); scrollTo(0, y); badge(); bar(); place();
}
function badge() { const n = shelf('new').length, b = app.querySelector('[data-act="area"][data-value="orders"]'), html = 'Orders' + (n ? '<span class="count" aria-label="' + n + ' new">' + n + '</span>' : ''); if (b && b.innerHTML !== html) { const had = b.querySelector('.count'); b.innerHTML = html; if (n) had ? bump(b.lastChild) : Motion.run(b.lastChild, [{ scale: 0 }, { scale: 1 }], { duration: 420 }); place(); } }
function bar() {
  const s = app.querySelector('.status'); if (!s) return; if (view === 'orders') return note(); const d = dirty();
  const words = status.text || (d ? 'Unpublished changes. Check the preview, then publish.' : 'Everything is published.'); if (s.words !== words) { const had = s.words; s.words = words; s.innerHTML = words; if (had) Motion.enter(s, 0, 8, { duration: 380 }); } s.className = 'status ' + (status.kind || (d ? 'is-dirty' : ''));
  app.querySelector('[data-act="save"]').disabled = !d; const u = app.querySelector('[data-act="undo"]'); if (u.hidden === d) { u.hidden = !d; if (d) Motion.enter(u, 10, 0); }
}
let draftTimer; function changed() { status = { kind: '', text: '' }; bar(); push(); clearTimeout(draftTimer); draftTimer = setTimeout(() => dirty() ? store.set('draft', state) : store.drop('draft'), 400); }
let noteTimer; function note() { const s = app.querySelector('.toast'); if (!s) return; clearTimeout(noteTimer); s.innerHTML = status.text; s.className = 'status toast ' + status.kind + (status.text ? ' is-up' : ''); if (status.text) noteTimer = setTimeout(() => { status = { kind: '', text: '' }; s.classList.remove('is-up'); }, 3200); }
const say = (kind, text) => { status = { kind, text }; bar(); };

/* ---------- editing ---------- */
app.addEventListener('input', (e) => {
  const t = e.target; if (t.id === 'od-search') { search = t.value; drawList(); return; }
  if (t.dataset.orderField) {
    const o = orderOf(t.dataset.code); o[t.dataset.orderField] = t.dataset.orderField === 'price' ? t.value.replace(/[^\d.,]/g, '') : t.value; o.updated = new Date().toISOString();
    app.querySelector('.od-head h1').textContent = headline(o); app.querySelector('.od-head p').textContent = line(o); app.querySelector('[data-facts]').innerHTML = facts(o); drawList(); keepOrders(); return;
  }
  if (t.dataset.path && t.type !== 'checkbox') { setAt(t.dataset.path, t.value); changed(); if (/^(cakes|frosts)\./.test(t.dataset.path)) { clearTimeout(aimTimer); aimTimer = setTimeout(() => { pv.focused = null; point(t.dataset.path); }, 420); } }
});
let aimTimer; function point(path) { if (!pv.open || path === pv.focused) return; pv.focused = path; tell('focus', { path }); }
app.addEventListener('focusin', (e) => { const t = e.target.closest('[data-path]'); if (t) point(t.dataset.path); });
app.addEventListener('focusout', (e) => { if (!e.relatedTarget?.closest?.('[data-path]')) { pv.focused = null; tell('focus', { path: null }); } });
app.addEventListener('toggle', (e) => {
  const d = e.target; if (d.dataset.info) { d.open ? openInfo.add(d.dataset.info) : openInfo.delete(d.dataset.info); return; }
}, true);

app.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return; const { act, path, code } = b.dataset, i = Number(b.dataset.index);
  if (act !== 'save') status = { kind: '', text: '' };
  if (act === 'tab') { if (b.dataset.tab === tab) return; const list = tabs.map(([id]) => id), way = list.indexOf(b.dataset.tab) > list.indexOf(tab) ? 1 : -1; Motion.ghost(app.querySelector('#view'), -22 * way, 0); tab = b.dataset.tab; rerender(); scrollTo(0, 0); settle(26 * way, 0); const row = b.parentElement; row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: Motion.calm() ? 'auto' : 'smooth' }); follow(); return; }
  if (act === 'area') { if (b.dataset.value !== view) { if (b.dataset.value === 'orders') reading = false; go(b.dataset.value); } return; }
  if (act === 'read') return openOrder(code, true);
  if (act === 'to-list') { Motion.ghost(app.querySelector('.od-main'), 36, 0); reading = false; layout(); address(); Motion.enter(app.querySelector('.od-bar'), -28, 0, { delay: 60 }); Motion.enter(app.querySelector('.od-list'), -28, 0, { duration: 520, delay: 80 }); app.querySelector('.od-row[aria-current]')?.focus(); return; }
  if (act === 'filter') { filter = b.dataset.value; drawList(); return; }
  if (act === 'preview') { document.body.classList.add('easing'); setTimeout(() => document.body.classList.remove('easing'), 520); pv.open = !pv.open; layout(); return; }
  if (act === 'view') return go('site');
  if (act === 'save') return save();
  if (act === 'undo') { if (await ask('Throw away your unpublished changes? The website stays as it is now.', 'Discard', true)) { state = clone(saved); store.drop('draft'); rerender(); push(true); } return; }
  if (act === 'reset') { if (await ask('Start the demo over? This clears every change and order you added.', 'Start over', true)) { ['content', 'draft', 'orders'].forEach((k) => store.drop(k)); openInfo.clear(); filter = 'all'; search = ''; boot(); rerender(); push(true); if (view === 'editor') follow(); layout(); address(); } return; }
  if (act === 'tick') {
    const [key] = path.split('.'); if (!b.checked && key !== 'tops' && state[key].filter((x) => x.on).length < 2) { b.checked = true; return say('is-error', 'Keep at least one on the menu.'); }
    setAt(path, b.checked); b.closest('.flavor').classList.toggle('is-off', !b.checked); changed(); return;
  }
  if (act === 'add-flavor') { const color = (path === 'cakes' ? ['#e58aa0', '#7b4a2e'] : ['#b79be0', '#d9a066', '#8fd3c8']).find((c) => !state[path].some((x) => x.color === c)) || '#e8c9a0'; state[path].push({ id: 'own-' + Date.now(), name: '', color, on: true }); rerender(); changed(); const rows = app.querySelectorAll('[data-path^="' + path + '."][type=text]'); const last = rows[rows.length - 1]; Motion.fold(last.closest('.flavor'), true); last.focus({ preventScroll: true }); return; }
  if (act === 'remove') { b.closest('.flavor').inert = true; await Motion.fold(b.closest('.flavor'), false); state[path].splice(i, 1); if (!state[path].some((x) => x.on)) state[path][0].on = true; rerender(); changed(); return; }
  if (act === 'clear') { setAt(path, null); rerender(); changed(); return; }
  if (act === 'pick') { const p = app.querySelector('#picker'); p.value = ''; p.onchange = () => p.files[0] && receive(p.files[0], path); p.click(); return; }
  if (act === 'status') {
    const o = orderOf(code); if (o.status === b.dataset.value) return; const was = shelfOf(o); o.status = b.dataset.value; o.updated = new Date().toISOString(); keepOrders(); moveTrack(o); app.querySelector('.od-head p').textContent = line(o); drawList();
    const now = shelfOf(o); say('is-ok', 'Saved. ' + (was === now ? '' : 'Moved to ' + shelves.find(([k]) => k === now)[1] + '. ') + esc(first(o) ? first(o) + '’s' : 'Their') + ' page is updated.'); return;
  }
  if (act === 'add-order') { const o = addOrder({ status: 'confirmed' }); filter = 'all'; search = ''; app.querySelector('#od-search').value = ''; openInfo.add(o.code); openOrder(o.code, true); app.querySelector('[data-order-field="title"]').focus(); return; }
  if (act === 'delete-order') { if (!await ask('Delete “' + headline(orderOf(code)) + '”? Their order page stops working.', 'Delete order', true)) return; orders = orders.filter((o) => o.code !== code); keepOrders(); const m = app.querySelector('.od-main'); Motion.ghost(m, 0, 10); picked = (shelf('new')[0] || shelf('next')[0] || orders[0])?.code || null; reading = false; m.innerHTML = orderPage(orderOf(picked)); drawList(); layout(); address(); if (wide()) arrive(m, 0, 14); say('is-ok', 'Order deleted.'); return; }
  if (act === 'see') return go('site', code);
  if (act === 'copy') { const f = document.getElementById('l-' + code); let ok = false; try { await navigator.clipboard.writeText(link(code)); ok = true; } catch { f.select(); try { ok = document.execCommand('copy'); } catch { /* selected for them instead */ } } Motion.label(b, ok ? 'Copied' : 'Selected', ok); clearTimeout(b.timer); b.timer = setTimeout(() => Motion.label(b, 'Copy'), 1600); }
});

async function receive(file, path) {
  if (!/^image\//.test(file.type)) return say('is-error', 'Choose a photo.');
  try {
    const m = await createImageBitmap(file), k = Math.min(1, 1300 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.round(m.width * k); c.height = Math.round(m.height * k); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height);
    setAt(path, { src: c.toDataURL('image/jpeg', 0.82), alt: getAt(path)?.alt || '' }); rerender(); changed(); Motion.run(app.querySelector('[data-act="pick"][data-path="' + path + '"]')?.closest('.media').querySelector('.thumb img'), [{ opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1 }], { duration: 700 }); pv.focused = null; setTimeout(() => point(path), 320); say('is-dirty', 'Photo added. Check the preview, then publish.');
  } catch { say('is-error', 'That photo couldn’t be opened. Try a JPEG or PNG.'); }
}
function save() {
  if ([...state.cakes, ...state.frosts].some((x) => !x.name.trim())) { if (tab !== 'builder') { tab = 'builder'; rerender(); follow(); } return say('is-error', 'A flavor has no name. Add one or remove it.'); }
  const names = (l) => new Set(l.map((x) => x.name.trim().toLowerCase())).size === l.length; if (!names(state.cakes) || !names(state.frosts)) return say('is-error', 'Two flavors have the same name. Change one of them.');
  if (!store.set('content', state)) return say('is-error', 'This browser is out of space for the demo. Remove a photo and try again.');
  saved = clone(state); clearTimeout(draftTimer); store.drop('draft'); say('is-ok', 'Published. Your changes are on the website.');
  const b = app.querySelector('[data-act="save"]'); b.classList.add('is-done'); Motion.label(b, 'Published', true); setTimeout(() => { b.classList.remove('is-done'); Motion.label(b, 'Publish changes'); }, 1900);
}

window.curvys = { go, get orders() { return orders; }, get state() { return state; }, store };
boot(); pv.device = innerWidth >= 1080 ? 'desktop' : 'phone'; if (!wide()) pv.open = false;
if (view !== 'site') { render(); settle(0, 18); } layout(); document.title = titles[view];
let lifted = false; addEventListener('scroll', () => { if (lifted !== scrollY > 4) { lifted = !lifted; document.body.classList.toggle('scrolled', lifted); } }, { passive: true }); document.fonts?.ready.then(place);
})();
