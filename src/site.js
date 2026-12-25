var f=document.getElementById('form-view'),t=document.getElementById('sent-view');
function swapForm(sent){if(t.hidden!==sent)return;var a=sent?f:t,b=sent?t:f;Motion.ghost(a,0,-10);Motion.resize(a.parentElement,function(){a.hidden=true;b.hidden=false});(sent?b.firstElementChild.children:b.children[0].children).length&&[].forEach.call(sent?b.firstElementChild.children:[b],function(n,i){Motion.enter(n,0,18,{duration:600,delay:90+i*70})})}
document.getElementById('order-form').addEventListener('submit',function(e){e.preventDefault();swapForm(true)});
document.getElementById('again').addEventListener('click',function(){swapForm(false)});
document.querySelectorAll('a[href^="#"]').forEach(function(a){a.addEventListener('click',function(e){var d=document.querySelector(a.getAttribute('href'));if(d){e.preventDefault();d.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}})});
function setupHero(root) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const lobes = [[0,96,176,34],[176,280,352,58],[352,470,548,20],[548,640,742,36],[742,820,930,24],[930,1014,1110,52],[1110,1196,1280,30],[1280,1376,1456,34],[1456,1560,1632,58],[1632,1750,1828,20],[1828,1920,2022,36],[2022,2100,2210,24],[2210,2294,2390,52],[2390,2476,2560,30],[2560,2656,2736,34],[2736,2840,2912,58],[2912,3030,3108,20],[3108,3200,3302,36],[3302,3380,3490,24],[3490,3574,3670,52],[3670,3756,3840,30]].map(([a, b, g, h]) => ({ a, b, g, h, e: 0, v: 0 }));
    const frost = root.querySelectorAll('[data-frost]');
    const dots = root.querySelectorAll('[data-dots]');
    const rays = root.querySelector('.rays'), word = root.querySelector('.word'), shelves = root.querySelectorAll('.shelf');
    let drawn = 1;
    let px = 0, py = 0, on = false, raf = 0, later = [], mx = 0, my = 0, tx = 0, ty = 0;
    const draw = () => {
      let d = 'M0 0H3840V26';
      for (let i = lobes.length - 1; i >= 0; i--) {
        const l = lobes[i], y = (26 + l.h + l.e).toFixed(1), r = (l.b - l.a) / 2;
        d += `A${(l.g - l.b) / 2} 26 0 0 0 ${l.b} 26V${y}A${r} ${r} 0 0 1 ${l.a} ${y}V26`;
        if (dots[i] && Math.abs(l.e - (l.d || 0)) > 0.05) { l.d = l.e; dots[i].setAttribute('transform', `translate(0 ${(l.e * 0.8).toFixed(1)})`); }
      }
      frost.forEach((p) => p.setAttribute('d', d + 'Z'));
    };
    const step = () => {
      raf = 0;
      let busy = false;
      const near = on ? Math.max(0, Math.min(1, 1.25 - py / 380)) : 0;
      for (const l of lobes) {
        const dx = (px - (l.a + l.b) / 2) / 120;
        const goal = near * 78 * Math.exp(-dx * dx);
        l.v = (l.v + (goal - l.e) * 0.09) * 0.84;
        l.e = Math.max(-l.h, l.e + l.v);
        if (Math.abs(l.v) > 0.03 || Math.abs(goal - l.e) > 0.1) busy = true;
      }
      mx += (tx - mx) * 0.08;
      my += (ty - my) * 0.08;
      if (Math.abs(tx - mx) + Math.abs(ty - my) > 0.002) busy = true;
      if (rays) rays.style.transform = `rotate(${(mx * 7).toFixed(2)}deg)`;
      if (word) word.style.transform = `translate(${(mx * -8).toFixed(2)}px, ${(my * -5).toFixed(2)}px)`;
      shelves.forEach((e) => { e.style.transform = `translateX(${(mx * 9).toFixed(2)}px)`; });
      const total = lobes.reduce((n, l) => n + Math.abs(l.e), 0);
      if (total > 0.05 || drawn > 0.05) draw();
      drawn = total;
      if (busy) raf = requestAnimationFrame(step); else root.classList.remove('live');
    };
    const wake = () => { if (!raf) { root.classList.add('live'); raf = requestAnimationFrame(step); } };
    const move = (e) => {
      if (calm.matches) return;
      const b = root.getBoundingClientRect(), k = root.offsetWidth / b.width;
      px = (e.clientX - b.left) * k;
      py = (e.clientY - b.top) * k;
      on = true;
      if (e.pointerType === 'mouse') { tx = px / root.offsetWidth * 2 - 1; ty = py / root.offsetHeight * 2 - 1; }
      wake();
    };
    const leave = () => { on = false; tx = 0; ty = 0; if (!calm.matches) wake(); };
    const out = (e) => { if (e.pointerType === 'mouse') leave(); else later.push(setTimeout(leave, 420)); };
    const ev = [['pointermove', move], ['pointerdown', move], ['pointerleave', out], ['pointercancel', out]];
    ev.forEach(([n, f]) => root.addEventListener(n, f, { passive: true }));
    if (!calm.matches) lobes.slice(0, Math.ceil(root.offsetWidth / 1280) * 7).forEach((l, i) => later.push(setTimeout(() => { l.v += 9; wake(); }, 1500 + i * 85)));
    return () => { later.forEach(clearTimeout); cancelAnimationFrame(raf); ev.forEach(([n, f]) => root.removeEventListener(n, f)); };
  }
setupHero(document.getElementById('top'));
CurvysKitchen.mount(document.getElementById('flavors'),function(){swapForm(false)});
