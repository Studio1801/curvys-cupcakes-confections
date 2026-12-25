/* Shared motion helpers. Only transforms and fades, so nothing here slows the page down. */
const Motion = (() => {
  const OUT = 'cubic-bezier(.22, 1, .36, 1)', quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => quiet.matches;
  const run = (el, frames, more = {}) => el && !calm() && el.animate ? el.animate(frames, { duration: 420, easing: OUT, fill: 'backwards', ...more }) : null;
  const done = (a) => a ? a.finished.catch(() => {}) : Promise.resolve();
  const enter = (el, x = 0, y = 12, more = {}) => run(el, [{ opacity: 0, translate: x + 'px ' + y + 'px' }, { opacity: 1, translate: '0 0' }], more);

  /* Slides the highlight in a group to the chosen item. */
  function glide(group, item) {
    if (!group) return;
    let i = group.querySelector(':scope > .glider'); const fresh = !i;
    if (fresh) { i = document.createElement('i'); i.className = 'glider'; i.setAttribute('aria-hidden', 'true'); group.append(i); }
    if (!item || !item.offsetWidth) { i.style.opacity = 0; i.dataset.v = ''; return; }
    const v = [item.offsetLeft, item.offsetTop, item.offsetWidth, item.offsetHeight].join(); if (i.dataset.v === v) return;
    const jump = fresh || !i.dataset.v; i.dataset.v = v; if (jump) i.style.transition = 'none';
    Object.assign(i.style, { opacity: 1, width: item.offsetWidth + 'px', height: item.offsetHeight + 'px', transform: 'translate(' + item.offsetLeft + 'px, ' + item.offsetTop + 'px)' });
    if (jump) { void i.offsetWidth; i.style.transition = ''; }
  }

  /* Leaves a fading copy behind while the new content comes in, so nothing blinks. */
  function ghost(el, x = 0, y = 0) {
    if (!el || calm() || !el.firstChild) return; const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0) return;
    const c = el.cloneNode(true), from = el.querySelectorAll('input, textarea, select'); c.querySelectorAll('input, textarea, select').forEach((n, i) => { if (n.type !== 'file') n.value = from[i].value; });
    c.removeAttribute('id'); c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id')); c.setAttribute('aria-hidden', 'true'); c.inert = true; c.classList.add('ghost');
    Object.assign(c.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, maxWidth: 'none', maxHeight: 'none', zIndex: 2, pointerEvents: 'none' });
    el.parentElement.append(c); done(c.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: x + 'px ' + y + 'px' }], { duration: 120, easing: 'linear', fill: 'forwards' })).then(() => c.remove());
  }

  /* Remember where things are, change them, then glide each one to its new place. */
  function flip(nodes, key) {
    const was = new Map(nodes.map((n) => [key(n), n.getBoundingClientRect().top]));
    return (after) => { if (calm()) return; let n = 0; for (const el of after) { const t = was.get(key(el)); if (t === undefined) run(el, [{ opacity: 0, scale: .96, translate: '0 8px' }, { opacity: 1, scale: 1, translate: '0 0' }], { duration: 460, delay: Math.min(n++, 6) * 35 }); else { const d = t - el.getBoundingClientRect().top; if (Math.abs(d) > 1) run(el, [{ translate: '0 ' + d + 'px' }, { translate: '0 0' }], { duration: 520 }); } } };
  }

  /* Eases a box between two heights while its content changes. */
  function resize(el, change) {
    const a = el.getBoundingClientRect().height; change(); const b = el.getBoundingClientRect().height; if (calm() || Math.abs(a - b) < 2) return;
    el.style.overflow = 'clip'; done(run(el, [{ height: a + 'px' }, { height: b + 'px' }], { duration: 520 })).then(() => { el.style.overflow = ''; });
  }
  function fold(el, open) {
    if (!el || calm()) return Promise.resolve(); const s = getComputedStyle(el), full = { height: el.offsetHeight + 'px', paddingTop: s.paddingTop, paddingBottom: s.paddingBottom, marginTop: s.marginTop, marginBottom: s.marginBottom, opacity: 1 }, none = { height: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, marginBottom: 0, opacity: 0 };
    el.style.overflow = 'clip'; return done(run(el, open ? [none, full] : [full, none], { duration: open ? 380 : 260, fill: 'both' })).then(() => { if (open) { el.getAnimations().forEach((a) => a.cancel()); el.style.overflow = ''; } });
  }

  /* Swaps a button's words without the button jumping. */
  function label(b, text, tick) {
    const now = tick ? '<svg class="tickmark" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.500l3.400 3.400L13 4.800"/></svg>' + text : text; if (b.dataset.label === now) return; b.dataset.label = now; if (!b.textContent) { b.innerHTML = '<span class="label">' + now + '</span>'; return; }
    const a = b.offsetWidth; b.innerHTML = '<span class="label">' + now + '</span>'; const z = b.offsetWidth; if (a && a !== z) run(b, [{ width: a + 'px' }, { width: z + 'px' }], { duration: 380 }); run(b.firstChild, [{ opacity: 0, translate: '0 5px' }, { opacity: 1, translate: '0 0' }], { duration: 320 });
  }
  return { calm, run, done, enter, glide, ghost, flip, resize, fold, label };
})();
