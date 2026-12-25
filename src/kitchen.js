import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, LatheGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, CapsuleGeometry, PlaneGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, Vector2, Color, HemisphereLight, DirectionalLight, PointLight, CanvasTexture, PMREMGenerator, RepeatWrapping, SRGBColorSpace, NeutralToneMapping, PCFShadowMap, Raycaster, DoubleSide } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const CAKES = { 'Chocolate': '#4b2418', 'Vanilla': '#f0c66a', 'Red velvet': '#9c1a2b', 'Alcohol-infused': '#cf8436' };
const FROSTS = { 'Secret recipe vanilla': '#fff0cb', 'Cream cheese': '#fffdf8', 'Key lime': '#c9e58a', 'Strawberry': '#f79db4' };
const TOPS = { sprinkles: 'sprinkles', choc: 'chocolate drizzle', caramel: 'caramel drizzle', berry: 'a strawberry', candle: 'a candle' };
let boozy = 'Alcohol-infused';
const CAKES0 = { ...CAKES }, FROSTS0 = { ...FROSTS }, TOPS0 = { ...TOPS };
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mixn = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const back = (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* a rope swept along a path, with any cross-section */
class Sweep extends BufferGeometry {
  constructor(U, V) {
    super(); this.U = U; this.V = V; const n = (U + 1) * (V + 1);
    this.p = new Float32Array(n * 3); this.n = new Float32Array(n * 3); this.c = new Float32Array(n * 3).fill(1);
    const ix = new Uint32Array(U * V * 6); let k = 0;
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; ix[k++] = a; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b; ix[k++] = a + 1; ix[k++] = b + 1; }
    this.setIndex(new BufferAttribute(ix, 1)); this.setAttribute('position', new BufferAttribute(this.p, 3)); this.setAttribute('normal', new BufferAttribute(this.n, 3)); this.setAttribute('color', new BufferAttribute(this.c, 3));
  }
  build(path, radius, shape, ref) {
    const { U, V, p, n, c } = this, P = [], a = new Vector3(), t = new Vector3(), e1 = new Vector3(), e2 = new Vector3();
    for (let i = 0; i <= U; i++) P.push(path(i / U));
    for (let i = 0; i <= U; i++) {
      const s = i / U, o = P[i]; t.subVectors(P[Math.min(U, i + 1)], P[Math.max(0, i - 1)]).normalize();
      ref(s, o, a); e2.crossVectors(t, a).normalize(); e1.crossVectors(e2, t).normalize();
      const r = radius(s);
      for (let j = 0; j <= V; j++) {
        const v = j / V * TAU, q = shape(v, s), k = (i * (V + 1) + j) * 3, C = Math.cos(v) * r * q, S = Math.sin(v) * r * q;
        p[k] = o.x + e1.x * C + e2.x * S; p[k + 1] = o.y + e1.y * C + e2.y * S; p[k + 2] = o.z + e1.z * C + e2.z * S;
        const g = Math.pow(clamp((q - 0.76) / 0.34), 0.7) * 0.36 + 0.64; c[k] = g; c[k + 1] = g * (0.985 + 0.015 * g); c[k + 2] = g * (0.95 + 0.05 * g);
      }
    }
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
      const k = (i * (V + 1) + j) * 3, A = (Math.min(U, i + 1) * (V + 1) + j) * 3, B = (Math.max(0, i - 1) * (V + 1) + j) * 3, D = (i * (V + 1) + (j + 1 > V ? 1 : j + 1)) * 3, E = (i * (V + 1) + (j - 1 < 0 ? V - 1 : j - 1)) * 3;
      const ux = p[A] - p[B], uy = p[A + 1] - p[B + 1], uz = p[A + 2] - p[B + 2], vx = p[D] - p[E], vy = p[D + 1] - p[E + 1], vz = p[D + 2] - p[E + 2];
      let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux; const l = Math.hypot(x, y, z) || 1; n[k] = x / l; n[k + 1] = y / l; n[k + 2] = z / l;
    }
    this.attributes.position.needsUpdate = this.attributes.normal.needsUpdate = this.attributes.color.needsUpdate = true; this.boundingSphere = null; this.computeBoundingSphere();
    return this;
  }
  show(f) { this.setDrawRange(0, Math.floor(clamp(f) * this.U) * this.V * 6); }
}

function mount(root, send) {
  const canvas = root.querySelector('canvas'), box = canvas.parentElement, poster = root.querySelector('[data-poster]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (q) => root.querySelector(q), all = (q) => [...root.querySelectorAll(q)], pick = (a) => a[Math.floor(Math.random() * a.length)];
  const st = { kind: 'Cupcakes', cake: 'Chocolate', frost: 'Secret recipe vanilla', tops: new Set(['sprinkles']), extra: 0, other: '' };
  let k3 = null; Object.defineProperty(root, 'k3', { get: () => k3 });

  /* ---------- words and buttons ---------- */
  const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const paint = () => {
    const press = (q, k, f) => all(q).forEach((e) => e.setAttribute('aria-pressed', f(e.dataset[k])));
    press('[data-kind]', 'kind', (v) => v === st.kind); press('[data-cake]', 'cake', (v) => v === st.cake); press('[data-frost]', 'frost', (v) => v === st.frost); press('[data-topping]', 'topping', (v) => st.tops.has(v));
    const key = [st.kind, st.cake, st.frost, [...st.tops].join()].join('|'); press('[data-idea]', 'idea', (v) => v === key);
    const flavor = `${st.cake} with ${st.frost.toLowerCase()}`, extra = st.extra > 0.15, t = [...(extra ? ['extra frosting'] : []), ...Object.keys(TOPS).filter((x) => st.tops.has(x)).map((x) => TOPS[x])];
    $('[data-title]').textContent = flavor; $('[data-sub]').textContent = st.kind + (t.length ? ' with ' + list(t) : ', kept simple');
    if (poster && !box.dataset.on) all('[data-c]').forEach((e) => e.setAttribute('fill', { cake: CAKES[st.cake], fr: FROSTS[st.frost] }[e.dataset.c] || e.getAttribute('fill')));
    const line = st.other || `${st.kind}: ${flavor} frosting${t.length ? ', with ' + list(t) : ''}`; if (st.other) { $('[data-title]').textContent = st.other; $('[data-sub]').textContent = 'Tell Sara your flavors and colors in the notes.'; }
    const sh = $('.shot'); if (sh) sh.style.display = st.other ? 'none' : ''; const sel = $('[data-item]'), hid = $('[data-creation]'); if (sel) sel.value = st.other || st.kind; if (hid) hid.value = line; return line;
  };

  /* ---------- the 3D kitchen ---------- */
  function kitchen() {
    const R = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    R.toneMapping = NeutralToneMapping; R.toneMappingExposure = 1.06; R.shadowMap.enabled = true; R.shadowMap.type = PCFShadowMap; R.shadowMap.autoUpdate = false;
    const scene = new Scene(), cam = new PerspectiveCamera(27, 1, 0.1, 60), pm = new PMREMGenerator(R);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture; scene.environmentIntensity = 0.5;
    scene.add(new HemisphereLight('#fff6e6', '#8fd0d2', 0.5));
    const key = new DirectionalLight('#fff1dc', 2.75); key.position.set(-4.5, 8, 5.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3, near: 1, far: 22 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 6; scene.add(key);
    const rim = new DirectionalLight('#ffd0dc', 1.3); rim.position.set(5, 4, -5); scene.add(rim);
    const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; return t; };
    const std = (o) => new MeshStandardMaterial({ roughness: 0.6, ...o }), phy = (o) => new MeshPhysicalMaterial({ roughness: 0.4, ...o });
    const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };

    /* counter and stand */
    const chk = tex(256, 256, (g) => { g.fillStyle = '#fffdf8'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#1b1512'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128); }); chk.colorSpace = SRGBColorSpace; chk.repeat.set(26, 5); chk.anisotropy = 8;
    const top = add(scene, new PlaneGeometry(40, 7.7), std({ map: chk, roughness: 0.42, envMapIntensity: 0.3 }), 0, -0.86, 0.6); top.rotation.x = -Math.PI / 2; top.castShadow = false;
    const turn = new Group(); scene.add(turn);
    const lathe = (pts, n = 96, a = 0, l = TAU) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n, a, l);
    const china = std({ color: '#fff6ea', roughness: 0.16 });
    add(turn, lathe([[0, -0.86], [0.98, -0.86], [1.0, -0.8], [0.9, -0.74], [0.34, -0.62], [0.24, -0.44], [0.3, -0.22], [0.8, -0.14], [1.82, -0.1], [1.93, -0.02], [1.9, 0.05], [1.82, 0.02], [1.7, 0], [0, 0]]), china);
    const pinkRim = add(turn, lathe([[1.9, -0.05], [1.97, -0.02], [1.97, 0.04], [1.9, 0.06]]), std({ color: '#e58ba0', roughness: 0.2 }));

    /* shared materials */
    const crumb = tex(256, 256, (g) => { const r = rng(4); g.fillStyle = '#efefef'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = 150 + r() * 105 | 0; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); g.arc(r() * 256, r() * 256, 0.8 + r() * 2.6, 0, TAU); g.fill(); } }); crumb.repeat.set(5, 2);
    const mCake = std({ color: CAKES[st.cake], roughness: 0.88, map: crumb, bumpMap: crumb, bumpScale: 2.2 });
    const mFro = std({ color: FROSTS[st.frost], roughness: 0.34, vertexColors: true, side: DoubleSide });
    const mFlat = std({ color: FROSTS[st.frost], roughness: 0.38, side: DoubleSide });
    const mChoc = phy({ color: '#35130b', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }), mCar = phy({ color: '#c26a12', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06 });
    const comb = tex(8, 256, (g) => { const q = rng(9); for (let y = 0; y < 256; y++) { const v = 128 + 70 * Math.sin(y * 0.42) * q() + 50 * q() | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, 8, 1); } }); comb.repeat.set(1, 1); mFlat.bumpMap = comb; mFlat.bumpScale = 0.9;
    const tCake = mCake.color.clone(), tFro = mFro.color.clone();

    /* cupcake */
    const cup = new Group(), cake = new Group(); turn.add(cup, cake); cake.visible = false; cake.scale.setScalar(1.05);
    { const N = 200, M = 14, g = new BufferGeometry(), p = [], c = [], ix = [], a = new Color('#fff7ec'), b = new Color('#d8495f');
      for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) { const h = i / M, th = j / N * TAU, z = Math.abs(((j / N * 25) % 1) * 2 - 1), r = mixn(0.84, 1.2, h) * (1 + (z - 0.5) * 0.085 * (0.45 + h * 0.75)); p.push(Math.cos(th) * r, h * 1.17 + (i === M ? (z - 0.5) * 0.07 : 0), Math.sin(th) * r); const k = Math.floor(j / N * 25) % 2 ? a : b, s = 0.82 + 0.18 * z; c.push(k.r * s, k.g * s, k.b * s); }
      for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const q = i * (N + 1) + j; ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
      g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.setIndex(ix); g.computeVertexNormals(); add(cup, g, std({ vertexColors: true, side: DoubleSide, roughness: 0.75 })); }
    const dome = add(cup, lathe((() => { const o = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 0.74; o.push([Math.pow(Math.sin(Math.min(a, 1.571)), 0.9) * 1.34 - (a > 1.571 ? (1 - Math.sin(a)) * 0.62 : 0), 1.2 + Math.cos(a) * (a > 1.571 ? 0.26 : 0.43)]); } return o; })(), 128), mCake); dome.userData.hit = 'cake';
    { const r = rng(8), p = dome.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.atan2(z, x), b = 1 + 0.022 * Math.sin(th * 5 + 1) + 0.016 * Math.sin(th * 9 + y * 7); p.setXYZ(i, x * b, y + 0.02 * Math.sin(th * 7 + x * 3), z * b); } dome.geometry.computeVertexNormals(); }
    const Y0 = 1.72, swirl = new Sweep(430, 48), fro = add(cup, swirl, mFro); fro.userData.hit = 'frost';
    const core = add(cup, new ConeGeometry(0.86, 1, 40, 1), mFlat);
    const spec = (e) => { const T = 3.25 + e * 2.1, H = 0.47 * T; return { T, H }; };
    const curve = (e) => { const { T, H } = spec(e); return (s) => { const q = Math.pow(s, 1.18), r = 0.93 * Math.pow(1 - q, 0.92), a = s * T * TAU + 0.4; return new Vector3(Math.cos(a) * r, Y0 + H * Math.pow(s, 1.08), Math.sin(a) * r); }; };
    let path = curve(0), tip = new Vector3(); const seeds = []; { const r = rng(21); for (let i = 0; i < 150; i++) seeds.push([0.02 + r() * 0.9, r(), r() * TAU, i % 5, r()]); }
    const G = 80, L = 1.5, hf = new Float32Array(G * G);
    const height = (x, z) => { const i = clamp(Math.round((x + L) / (2 * L) * (G - 1)), 1, G - 2), j = clamp(Math.round((z + L) / (2 * L) * (G - 1)), 1, G - 2); let m = 0, n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const h = hf[(j + b) * G + i + a]; if (h > 0) { m += h; n++; } } return n ? m / n : 1.5; };
    const mkDrizzle = (mat, rot, waves, ph) => { const g = new Sweep(300, 8), m = add(cup, g, mat); m.userData = { g, rot, waves, ph }; return m; };
    const driz = { choc: mkDrizzle(mChoc, 0.5, 6.5, 0), caramel: mkDrizzle(mCar, 1.95, 6.5, 0.4) };
    const layDrizzle = (m) => { const { g, rot, waves, ph } = m.userData, P = []; for (let i = 0; i <= 300; i++) { const t = i / 300, x = -1.19 + 2.38 * t, w = ((t * waves + ph) % 1) * 2 - 1, tri = 1 - 2 * Math.abs(w), z = Math.sin(tri * 1.45) * Math.sqrt(Math.max(0.01, 1.47 - x * x)) * 1.0, X = x * Math.cos(rot) - z * Math.sin(rot), Z = x * Math.sin(rot) + z * Math.cos(rot); P.push(new Vector3(X, height(X, Z) + 0.025, Z)); }
      for (let k = 0; k < 4; k++) for (let i = 1; i < 300; i++) P[i].y = Math.max(P[i].y * 0.5 + (P[i - 1].y + P[i + 1].y) * 0.25, P[i].y - 0.012);
      g.build((s) => P[Math.round(s * 300)], (s) => 0.058 * Math.min(1, s * 30, (1 - s) * 30 + 0.05), () => 1, (s, o, a) => a.set(0, 1, 0.001)); };
    const frost = (e, full = true) => { path = curve(e); const { H } = spec(e), rad = (s) => 0.41 * (1 - 0.6 * s) * Math.min(1, 0.25 + s * 28) * Math.pow(clamp((1 - s) / 0.085), 0.62);
      swirl.build(path, rad, (v, s) => 0.78 + 0.42 * Math.pow(Math.abs(Math.cos((v * 8 + s * 46) / 2)), 0.8), (s, o, a) => a.set(o.x, 0.35, o.z).normalize());
      core.scale.set(1, H * 0.94, 1); core.position.y = Y0 - 0.1 + H * 0.47; tip.copy(path(0.995));
      hf.fill(0); const p = swirl.p; for (let i = 0; i < p.length; i += 3) { const a = Math.round((p[i] + L) / (2 * L) * (G - 1)), b = Math.round((p[i + 2] + L) / (2 * L) * (G - 1)), q = b * G + a; if (p[i + 1] > hf[q]) hf[q] = p[i + 1]; }
      if (full) { layDrizzle(driz.choc); layDrizzle(driz.caramel); } place(); };

    /* cake with a slice out */
    const GAP = 0.78, A0 = Math.PI / 2 - 0.62 + GAP / 2, SP = TAU - GAP; /* lathe angle: x = sin, z = cos */
    const shell = add(cake, lathe([[0, 1.62], [1.3, 1.62], [1.42, 1.585], [1.48, 1.49], [1.49, 1.36], [1.49, 0.02]], 110, A0, SP), mFlat); shell.userData.hit = 'frost';
    for (const a of [A0, A0 + SP]) { const f = new Group(); f.rotation.y = a - Math.PI / 2; cake.add(f); const p = add(f, new PlaneGeometry(1.46, 1.58), mFlat, 0.74, 0.8, 0); for (let i = 0; i < 4; i++) for (const z of [-0.008, 0.008]) { const l = add(f, new PlaneGeometry(1.37, 0.315), mCakeSide(), 0.685, 0.2 + i * 0.375, z); l.userData.hit = 'cake'; l.castShadow = false; } }
    function mCakeSide() { mCake.side = DoubleSide; return mCake; }
    const kissG = new Sweep(84, 18).build((s) => { const r = 0.155 * (1 - Math.pow(s, 1.2)), a = s * TAU * 2.4; return new Vector3(Math.cos(a) * r, 0.05 + 0.44 * s, Math.sin(a) * r); }, (s) => 0.135 * (1 - 0.6 * s) * Math.min(1, 0.3 + s * 14) * Math.pow(clamp((1 - s) / 0.12), 0.6), (v, s) => 0.78 + 0.4 * Math.pow(Math.abs(Math.cos((v * 6 + s * 22) / 2)), 0.8), (s, o, a) => a.set(o.x, 0.3, o.z).normalize());
    const NK = 10, kiss = [], ang = (f) => A0 + 0.14 + f * (SP - 0.28); for (let i = 0; i < NK; i++) { const a = ang(i / (NK - 1)), m = add(cake, kissG, mFro, Math.sin(a) * 1.18, 1.6, Math.cos(a) * 1.18); m.userData.hit = 'frost'; m.rotation.y = i; kiss.push(m); }
    const beads = new InstancedMesh(new SphereGeometry(0.12, 12, 8), mFlat, 40); { const m = new Matrix4(); for (let i = 0; i < 40; i++) { const a = A0 + 0.05 + i / 39 * (SP - 0.1); m.makeScale(1, 0.85, 1).setPosition(Math.sin(a) * 1.52, 0.09, Math.cos(a) * 1.52); beads.setMatrixAt(i, m); } } beads.castShadow = beads.receiveShadow = true; cake.add(beads);
    const drip = (mat, seed, r0, y) => { const N = 420, M = 16, g = new BufferGeometry(), p = [], ix = [], r = rng(seed), D = []; let a = 0; while (a < SP) { const w = 0.1 + r() * 0.05; D.push([a + w, w, 0.22 + r() * 0.62]); a += w * 2 + 0.06 + r() * 0.13; }
      for (let i = 0; i <= N; i++) { const t = i / N * SP, th = A0 + t; let len = 0.1; for (const [c, w, l] of D) { const d = Math.abs(t - c) / w; if (d < 1) len = Math.max(len, 0.1 + l * Math.pow(1 - d * d, 0.55)); len += 0.075 * Math.exp(-Math.pow((d - 1.05) / 0.28, 2)); }
        for (let j = 0; j <= M; j++) { const q = j / M; let R0, Y; if (q < 0.3) { R0 = mixn(0, 1.36, q / 0.3); Y = 1.66 + y; } else if (q < 0.48) { const e = (q - 0.3) / 0.18 * Math.PI / 2; R0 = 1.36 + Math.sin(e) * 0.165; Y = 1.49 + y + Math.cos(e) * 0.17; } else { const e = (q - 0.48) / 0.52; R0 = 1.525 + 0.03 * Math.sin(e * Math.PI) + 0.02 * e; Y = 1.49 + y - e * len; if (j === M) R0 = 1.485; } p.push(Math.sin(th) * (R0 + r0), Y, Math.cos(th) * (R0 + r0)); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); }
      g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); mat.side = DoubleSide; const m = add(cake, g, mat); m.userData = { n: ix.length }; return m; };
    const dripM = { choc: drip(mChoc, 3, 0.012, 0.012), caramel: drip(mCar, 11, 0, 0) };

    /* toppings */
    const sprG = new CapsuleGeometry(0.026, 0.125, 2, 6), sprM = std({ roughness: 0.25 }), SC = ['#c4213a', '#f3b81f', '#139aa3', '#fffaf0', '#e96f8d'].map((c) => new Color(c));
    const spr = { Cupcakes: new InstancedMesh(sprG, sprM, 150), Cake: new InstancedMesh(sprG, sprM, 150) }; const spots = { Cupcakes: [], Cake: [] };
    for (const [k, m] of Object.entries(spr)) { m.castShadow = true; m.frustumCulled = false; seeds.forEach((s, i) => m.setColorAt(i, SC[s[3]])); (k === 'Cake' ? cake : cup).add(m); }
    const UP = new Vector3(0, 1, 0), qq = new Quaternion(), q2 = new Quaternion(), mm = new Matrix4(), sc = new Vector3(), v1 = new Vector3(), v2 = new Vector3();
    { const r = rng(77); for (let i = 0; i < 150; i++) { let p, n, a = A0 + 0.06 + r() * (SP - 0.12); if (r() < 0.55) { const d = Math.sqrt(r()) * 0.98; p = new Vector3(Math.sin(a) * d, 1.65, Math.cos(a) * d); n = UP.clone(); } else { p = new Vector3(Math.sin(a) * 1.5, 0.2 + Math.pow(r(), 1.8) * 0.75, Math.cos(a) * 1.5); n = new Vector3(Math.sin(a), 0, Math.cos(a)); } spots.Cake.push([p, n]); } }
    function place() { const { U, V, p, n } = swirl; spots.Cupcakes = seeds.map(([a, b]) => { const i = Math.round(a * U); let best = null, bs = -9; for (let t = 0; t < 7; t++) { const j = Math.floor((b + t * 0.143) % 1 * V), k = (i * (V + 1) + j) * 3, out = (n[k] * p[k] + n[k + 2] * p[k + 2]) / (Math.hypot(p[k], p[k + 2]) + 0.05), w = n[k + 1] * 0.8 + out + ((b * 7 + t) % 1) * 0.7; if (n[k + 1] > -0.05 && w > bs) { bs = w; best = k; } } const k = best ?? 0; return [new Vector3(p[k], p[k + 1], p[k + 2]), new Vector3(n[k], n[k + 1], n[k + 2])]; }); }
    const sprAt = (time) => { for (const kind of ['Cupcakes', 'Cake']) { const m = spr[kind]; seeds.forEach((s, i) => { const [p, n] = spots[kind][i], t = clamp((time - s[4] * 0.75) / 0.42); q2.setFromUnitVectors(UP, n); v1.set(Math.cos(s[2]), 0, Math.sin(s[2])).applyQuaternion(q2); qq.setFromUnitVectors(UP, v1); if (t < 1) { q2.setFromAxisAngle(v2.set(0.6, 0.3, 0.74), (1 - t) * 9); qq.multiply(q2); } const h = (1 - t * t) * 3.2; mm.compose(v2.copy(p).addScaledVector(n, 0.02).add(v1.set(0, h, 0)), qq, sc.setScalar(t <= 0 ? 0 : 1)); m.setMatrixAt(i, mm); }); m.instanceMatrix.needsUpdate = true; } };

    const berry = new Group(); { const b = add(berry, lathe([[0, -0.44], [0.08, -0.42], [0.2, -0.28], [0.31, -0.05], [0.34, 0.12], [0.28, 0.27], [0.14, 0.33], [0, 0.31]], 48), phy({ color: '#d3152c', roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12 }));
      const sg = new InstancedMesh(new SphereGeometry(0.02, 6, 4), std({ color: '#f7d774' }), 56), M4 = new Matrix4(), prof = [[-0.44, 0], [-0.28, 0.2], [-0.05, 0.31], [0.12, 0.34], [0.27, 0.28]]; for (let i = 0; i < 56; i++) { const h = i / 56, a = i * 2.4, y = -0.34 + h * 0.56, r = prof.reduce((o, c, k, A) => (k && y >= A[k - 1][0] && y <= c[0]) ? mixn(A[k - 1][1], c[1], (y - A[k - 1][0]) / (c[0] - A[k - 1][0])) : o, 0.2); M4.makeScale(0.8, 1.3, 0.8).setPosition(Math.cos(a) * r, y, Math.sin(a) * r); sg.setMatrixAt(i, M4); } berry.add(sg);
      const lm = std({ color: '#4f9a35', side: DoubleSide }), lg = new ConeGeometry(0.11, 0.36, 8); for (let i = 0; i < 8; i++) { const g = new Group(); g.rotation.y = i / 8 * TAU; const m = add(g, lg, lm, 0.17, 0.33, 0); m.rotation.z = -1.35 - (i % 2) * 0.25; m.scale.z = 0.35; berry.add(g); } const s = add(berry, new CylinderGeometry(0.02, 0.03, 0.2, 8), lm, 0.02, 0.42, 0); s.rotation.z = -0.3; }
    const cndl = new Group(), stripes = tex(64, 64, (g) => { g.fillStyle = '#fff8ea'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d8344e'; for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(i * 32, 64); g.lineTo(i * 32 + 16, 64); g.lineTo(i * 32 + 80, 0); g.lineTo(i * 32 + 64, 0); g.fill(); } }); stripes.colorSpace = SRGBColorSpace; stripes.repeat.set(1, 4);
    add(cndl, new CylinderGeometry(0.062, 0.062, 0.95, 20), std({ map: stripes, roughness: 0.3 }), 0, 0.42, 0); add(cndl, new CylinderGeometry(0.009, 0.009, 0.1, 6), std({ color: '#2b1a14' }), 0, 0.94, 0);
    const flame = new Group(); flame.position.y = 0.95; cndl.add(flame); { const g = lathe([[0, 0], [0.055, 0.05], [0.075, 0.12], [0.05, 0.22], [0.018, 0.32], [0, 0.37]], 20), m = new Mesh(g, new MeshBasicMaterial({ color: '#ff9d1c', transparent: true, opacity: 0.93, depthWrite: false })), n = new Mesh(g, new MeshBasicMaterial({ color: '#fff3b0' })); n.scale.set(0.55, 0.6, 0.55); n.position.set(0, 0.03, 0); m.renderOrder = 2; flame.add(m, n); } const glow = new PointLight('#ffb050', 0, 5, 1.6); turn.add(glow);
    cndl.traverse((o) => { o.userData.hit = 'candle'; }); let lit = 1, litTo = 1;
    const umb = new Group(); { const N = 8, r = 0.62; for (let i = 0; i < N; i++) { const m = add(umb, new ConeGeometry(r, 0.32, 5, 1, true, i / N * TAU, TAU / N), std({ color: ['#f2b71f', '#c4213a', '#fff6e6', '#139aa3'][i % 4], side: DoubleSide, roughness: 0.7 }), 0, 1.12, 0); } add(umb, new CylinderGeometry(0.018, 0.018, 1.5, 8), std({ color: '#e9cd9a' }), 0, 0.52, 0); add(umb, new SphereGeometry(0.04, 12, 10), std({ color: '#c4213a' }), 0, 1.31, 0); }
    turn.add(berry, cndl, umb);

    /* piping bag */
    const bag = new Group(); scene.add(bag); add(bag, lathe([[0.075, 0], [0.09, 0.02], [0.17, 0.34], [0.19, 0.38], [0.19, 0.46]], 24), std({ color: '#d9dee2', metalness: 1, roughness: 0.22, side: DoubleSide })); const mBag = std({ color: '#ffffff', roughness: 0.4 }); add(bag, lathe([[0.18, 0.42], [0.3, 0.72], [0.46, 1.15], [0.52, 1.5], [0.44, 1.78], [0.2, 1.96], [0.12, 2.04]], 40), mBag); const tw = add(bag, lathe([[0.12, 2.02], [0.09, 2.1], [0.2, 2.32], [0.3, 2.5], [0.27, 2.52], [0, 2.2]], 9), std({ color: '#fff8ee', side: DoubleSide })); add(bag, lathe([[0.1, 2.05], [0.145, 2.08], [0.1, 2.11]], 20), std({ color: '#c4213a' })); bag.visible = false;

    /* motion */
    const now = () => performance.now() / 1000; let tw_ = []; const tween = (id, d, f, done, delay = 0) => { tw_ = tw_.filter((t) => t.id !== id); if (calm.matches) { f(1); done && done(); return; } tw_.push({ id, t0: now() + delay, d, f, done }); };
    const show = { berry: 0, candle: 0, umb: 0, spr: 0, choc: 0, caramel: 0 }; let sprT = 9, spin = -0.45, vel = 0, tilt = 0.0, tiltTo = 0, drag = null, extra = 0, hold = false, piping = 0, dist = 1, squash = 0, sqV = 0, wob = 0, visible = true, raf = 0, last = now();
    const bump = (v = 1) => { if (!calm.matches) sqV -= 3.4 * v; };
    const face = () => { const to = st.kind === 'Cake' ? -(Math.PI / 2 - 0.62) + 0.5 : spin; if (st.kind !== 'Cake') return; const a = spin, d = ((to - a) % TAU + TAU * 1.5) % TAU - Math.PI; vel = 0; tween('face', 1.5, (t) => { spin = a + d * smooth(t); }); };
    const pipe = () => { extra = 0; face(); st.extra = 0; frost(0); bag.visible = !calm.matches; if (st.kind === 'Cupcakes') { swirl.show(0); core.visible = false; ['choc', 'caramel'].forEach((k) => driz[k].userData.g.show(0)); show.hide = 1; tween('pipe', 1.9, (t) => { const e = t < 1 ? smooth(t) * 0.55 + t * 0.45 : 1; swirl.show(e); core.visible = e > 0.5; piping = 1; const p = path(clamp(e, 0, 0.999)); bag.userData.at = p.clone(); }, () => { piping = 0; show.hide = 0; bump(0.5); topsIn(); }); } else { kiss.forEach((k) => k.scale.setScalar(0.001)); show.hide = 1; tween('pipe', 1.7, (t) => { piping = 1; kiss.forEach((k, i) => k.scale.setScalar(Math.max(0.001, back(clamp(t * (NK + 1.5) - i))))); const i = clamp(t * NK / (NK - 1)), a = ang(clamp(i)); bag.userData.at = new Vector3(Math.sin(a) * 1.18, 2.08 + Math.abs(Math.sin(t * NK * Math.PI)) * 0.2, Math.cos(a) * 1.18).multiplyScalar(1.05); }, () => { piping = 0; show.hide = 0; topsIn(); }); } };
    const topIn = (k, d = 0) => { if (k === 'sprinkles') { show.spr = 1; sprT = calm.matches ? 9 : -d; } else if (k === 'choc' || k === 'caramel') { show[k] = 1; const g = driz[k].userData.g, m = dripM[k]; tween(k, 1.05, (t) => { g.show(t); m.geometry.setDrawRange(0, Math.floor(t * 420) * 16 * 6); }, null, d); if (!calm.matches) { g.show(0); m.geometry.setDrawRange(0, 0); } } else { show[k] = 0.0001; tween(k, 0.75, (t) => { show[k] = t; }, () => bump(0.55), d); } };
    const topOut = (k) => { if (k === 'sprinkles') show.spr = 0; else if (k === 'choc' || k === 'caramel') show[k] = 0; else tween(k, 0.2, (t) => { show[k] = 1 - t; }); };
    const topsIn = () => { let d = 0; for (const k of Object.keys(TOPS)) if (st.tops.has(k)) { topIn(k, d); d += 0.22; } if (st.cake === boozy) topIn('umb', d); else show.umb = 0; };
    const clearTops = () => { show.spr = show.choc = show.caramel = show.berry = show.candle = show.umb = 0; };
    const drop = (g, k, x, y, z, s, tz = 0) => { const v = show[k]; g.visible = v > 0; if (!g.visible) return; const t = clamp(v), h = t < 0.55 ? 1 - Math.pow(t / 0.55, 2) : 0, b = t > 0.55 ? Math.sin((t - 0.55) / 0.45 * Math.PI) * 0.12 : 0; g.position.set(x, y + h * 3 + b, z); g.rotation.z = tz; g.scale.setScalar(s); };
    const white = new Color('#ffffff'); let beat = 0, snapped = false, early = false; const ray = new Raycaster(), nd = new Vector2();
    const frame = () => {
      raf = 0; if (!visible || !ready) return; const t = now(), gap = t - last, dt = Math.min(0.05, gap); last = t; beat++;
      if (keep) { keep = false; run = 0; } else if (still) { still = false; run = 0; sharp(q); } else if (++run > 6 && gap < 0.4) { ema = ema ? ema * 0.9 + gap * 0.1 : gap; if (run > 18 && ema > 0.0225 && q > 0.7) { q = Math.max(0.7, q * 0.82); run = 0; ema = 0; sharp(q); } }
      for (const w of [...tw_]) { const x = (t - w.t0) / w.d; if (x < 0) continue; w.f(Math.min(1, x)); if (x >= 1) { tw_ = tw_.filter((q) => q !== w); w.done && w.done(); } }
      const k = calm.matches ? 1 : 1 - Math.exp(-dt * 9); mCake.color.lerp(tCake, k); mFro.color.lerp(tFro, k); mFlat.color.copy(mFro.color); mBag.color.copy(mFro.color).lerp(white, 0.15);
      if (hold && !piping) { const e = Math.min(1, extra + dt * 0.62); if (e !== extra) { extra = st.extra = e; if (st.kind === 'Cupcakes') { frost(e, false); if (beat % 4 === 0) { if (show.choc) layDrizzle(driz.choc); if (show.caramel) layDrizzle(driz.caramel); } } } else { wob = Math.min(1, wob + dt * 3); } bag.visible = !calm.matches; bag.userData.at = st.kind === 'Cupcakes' ? tip.clone() : new Vector3(0, 2.0 + extra * 0.9, 0); }
      const isCup = st.kind === 'Cupcakes'; cup.visible = isCup; cake.visible = !isCup; if (!isCup && !piping) kiss.forEach((q) => q.scale.setScalar(1 + extra * 0.55));
      sqV += (-squash * 190 - sqV * 11) * dt; squash += sqV * dt; const sq = clamp(squash, -0.22, 0.22); (isCup ? cup : cake).scale.set((isCup ? 1 : 1.05) * (1 - sq * 0.55), (isCup ? 1 : 1.05) * (1 + sq), (isCup ? 1 : 1.05) * (1 - sq * 0.55)); if (!hold) wob *= Math.exp(-dt * 3);
      if (!drag) { spin += (vel + (calm.matches || piping ? 0 : 0.2 * clamp((until - t) / 1.5))) * dt; vel *= Math.exp(-dt * 2.4); tiltTo *= Math.exp(-dt * 2); } tilt += (tiltTo - tilt) * (1 - Math.exp(-dt * 10)); turn.rotation.y = spin; turn.rotation.z = Math.sin(t * 17) * 0.035 * wob;
      const hid = show.hide; const sy = isCup ? tip.y * (1 + sq) : 1.7 * 1.05; sprT += dt; spr.Cupcakes.visible = spr.Cake.visible = !!show.spr && !hid; if (show.spr && sprT < 1.5) sprAt(sprT); else if (show.spr && hold) sprAt(9); else if (show.spr && !spr.done) { sprAt(9); }
      for (const q of ['choc', 'caramel']) { driz[q].visible = !!show[q] && !hid; dripM[q].visible = !!show[q] && !hid; }
      const both = st.tops.has('berry'); if (isCup) { drop(berry, 'berry', tip.x, sy + 0.12, tip.z, 0.84, 0.12); drop(cndl, 'candle', both ? -0.34 : tip.x, sy - (both ? 0.5 : 0.16), both ? 0.1 : tip.z, 1, both ? 0.2 : 0); drop(umb, 'umb', 0.42, sy - 0.62, 0.05, 1, -0.38); } else { drop(berry, 'berry', 0.12, sy + 0.24, 0.1, 1.0, 0.1); drop(cndl, 'candle', -0.42, sy, 0.15, 1.1, 0); drop(umb, 'umb', -0.05, sy - 0.05, -0.55, 1.15, -0.25); }
      lit += (litTo - lit) * (1 - Math.exp(-dt * 12)); flame.visible = lit > 0.04; flame.scale.set(lit * (1 + Math.sin(t * 23) * 0.07), lit * (1 + Math.sin(t * 17 + 1) * 0.1), lit); glow.position.copy(cndl.position); glow.position.y += 1.15; glow.intensity = cndl.visible ? lit * (3.2 + Math.sin(t * 29) * 0.5) : 0;
      if (bag.visible) { const a = bag.userData.at; if (a) { const w = a.clone(); if (piping || hold) { w.applyAxisAngle(UP, spin); bag.position.lerp(w, 1 - Math.exp(-dt * 30)); bag.rotation.set(0.16 + w.z * 0.05, 0, -0.22 - w.x * 0.1); mBag; bag.scale.set(1, 1 - Math.abs(Math.sin(t * 9)) * 0.025, 1); } else { bag.position.y += dt * 9; bag.position.x += dt * 4; if (bag.position.y > 8) bag.visible = false; } } }
      const want = isCup ? 1 + extra * 0.27 + (show.candle > 0.5 ? 0.1 : 0) + (show.umb > 0.5 && !show.candle ? 0.04 : 0) : 0.98 + (show.candle > 0.5 || show.umb > 0.5 ? 0.06 : 0); dist += (want - dist) * (1 - Math.exp(-dt * 4)); const D = 11.4 * dist * fit; cam.position.set(0, 2.5 + tilt * 3.2 + (dist - 1) * 1.6, D); cam.lookAt(0, (isCup ? 1.42 : 0.98) + (dist - 1) * 2.1, 0);
      const moving = t < until || tw_.length || hold || piping || drag || Math.abs(vel) > 0.01 || sprT < 1.6 || Math.abs(squash) > 0.002 || Math.abs(sqV) > 0.02 || bag.visible || Math.abs(want - dist) > 0.002 || wob > 0.02 || Math.abs(tiltTo - tilt) > 0.002 || Math.abs(litTo - lit) > 0.02 || Math.abs(tFro.r - mFro.color.r) + Math.abs(tFro.g - mFro.color.g) + Math.abs(tCake.r - mCake.color.r) + Math.abs(tCake.b - mCake.color.b) > 0.004;
      if (!moving) { still = true; sharp(Math.max(q, Math.min(BASE, 2))); }
      R.shadowMap.needsUpdate = !moving || q > 1.1 || beat % 2 === 0; R.render(scene, cam); if (poster && !box.dataset.on) box.dataset.on = 1;
      /* The ticket photo: taken as soon as the piping is done, and again once it stops turning. */
      const made = !(tw_.length || hold || piping || bag.visible || sprT < 1.6) && Math.abs(tFro.r - mFro.color.r) + Math.abs(tFro.g - mFro.color.g) + Math.abs(tCake.r - mCake.color.r) + Math.abs(tCake.b - mCake.color.b) < 0.02;
      if (!made) early = false; if (moving) snapped = false;
      if ((made && !early) || (!moving && !snapped)) { early = true; if (!moving) snapped = true; const c = $('[data-shot]'); if (c) { const k = canvas.width / W, h = box.clientHeight, side = Math.min(W, h * 0.98), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(canvas, (W - side) / 2 * k, Math.max(0, h - side) * 0.62 * k, side * k, side * k, 0, 0, c.width, c.height); c.style.opacity = 1; } }
      if (moving) go(); else if (cndl.visible && lit > 0.1 && !calm.matches) { clearTimeout(nap); nap = setTimeout(() => { still = false; run = 0; last = now(); keep = true; go(); }, 110); }
    };
    const BASE = Math.min(2, devicePixelRatio || 1); let q = Math.min(1.5, BASE), cur = 0, W = 1, H = 1, run = 0, ema = 0, still = false, keep = false, until = 0, nap = 0, ready = false;
    const sharp = (r) => { const cap = Math.sqrt((r > q ? 4e6 : 2e6) / (W * H)), v = Math.min(r, cap); if (Math.abs(v - cur) > 0.01) { cur = v; R.setPixelRatio(v); } };
    const kick = (s = 6) => { until = Math.max(until, now() + s); go(); };
    let fit = 1; const go = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
    const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight, h0 = box.clientHeight; if (!w || !h) return; W = w; H = h; cur = 0; R.setSize(w, h, false); sharp(q); cam.aspect = w / h; fit = Math.max(1, 0.86 / cam.aspect) * h / h0; cam.setViewOffset(w, h, 0, (h - h0) / 2, w, h); cam.updateProjectionMatrix(); kick(0.2); };
    new ResizeObserver(size).observe(box); size(); new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; last = now(); if (visible) kick(4); }, { rootMargin: '0px' }).observe(box);
    frost(0); show.spr = 1; sprAt(9);
    const start = () => { ready = true; kick(6); }; if (R.compileAsync) R.compileAsync(scene, cam).then(start, start); else start();

    /* hands */
    const hit = (e) => { const b = canvas.getBoundingClientRect(); nd.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); ray.setFromCamera(nd, cam); const h = ray.intersectObjects([cndl, berry, cup, cake].filter((g) => g.visible), true).find((x) => { let o = x.object; while (o) { if (!o.visible) return false; o = o.parent; } return x.object.userData.hit; }); return h && h.object.userData.hit; };
    canvas.addEventListener('pointerdown', (e) => { kick(5); drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: now() }; vel = 0; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} canvas.style.cursor = 'grabbing'; });
    canvas.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, n = now(), d = Math.max(0.008, n - drag.t); kick(5); spin += dx * 0.011; vel = mixn(vel, clamp(dx * 0.011 / d, -9, 9), 0.5); tiltTo = clamp(tiltTo + (e.clientY - drag.y) * 0.005, -0.45, 1); drag.x = e.clientX; drag.y = e.clientY; drag.t = n; });
    const end = (e) => { if (!drag) return; const tap = e.type === 'pointerup' && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 7; if (now() - drag.t > 0.09) vel = 0; drag = null; canvas.style.cursor = 'grab'; if (tap) { const h = hit(e); if (h) api.tap(h); } }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    const api3 = { set() { tCake.set(CAKES[st.cake]); tFro.set(FROSTS[st.frost]); }, pipe, bump, clearTops, topIn, topOut, topsIn, frost, blow() { litTo = litTo ? 0 : 1; }, hold(v) { hold = v; if (v) { show.berry = show.candle = show.umb = 0; tw_ = tw_.filter((q) => !['berry', 'candle', 'umb'].includes(q.id)); } else { let d = 0.25; for (const q of ['berry', 'candle']) if (st.tops.has(q)) { topIn(q, d); d += 0.2; } if (st.cake === boozy) topIn('umb', d); } if (v) bag.position.copy(tip).applyAxisAngle(UP, spin).add(new Vector3(0, 1.2, 0)); else { frost(st.kind === 'Cupcakes' ? extra : 0); if (show.spr) sprAt(9); } }, get busy() { return !!piping; }, get extra() { return extra; }, get lit() { return litTo; }, get piping() { return bag.visible; }, umb() { if (st.cake === boozy) topIn('umb', 0.25); else if (show.umb) topOut('umb'); }, spinBy(v) { vel += v; } };
    for (const n of ['set', 'pipe', 'bump', 'topIn', 'topOut', 'blow', 'hold', 'umb', 'spinBy', 'clearTops']) { const f = api3[n]; api3[n] = (...a) => { const o = f(...a); kick(); return o; }; } Object.defineProperty(api3, 'info', { get: () => ({ q, cur, still }) }); return api3;
  }

  /* ---------- actions ---------- */
  let timer = 0; const hideTip = () => { const t = $('.tip'); if (t) t.style.opacity = 0; };
  const setCake = (v) => { st.cake = v; paint(); if (k3) { k3.set(); k3.bump(1.1); k3.umb(); } };
  const setFrost = (v) => { st.frost = v; st.extra = 0; paint(); if (k3) { k3.set(); k3.clearTops(); k3.pipe(); } };
  const setKind = (v) => { if (st.kind === v) { paint(); return; } st.kind = v; st.extra = 0; paint(); if (k3) { k3.clearTops(); k3.pipe(); k3.bump(1); } };
  const next = (o, v) => { const n = Object.keys(o); return n[(n.indexOf(v) + 1) % n.length]; };
  const api = { tap(h) { hideTip(); st.other = ''; if (h === 'candle') k3.blow(); else if (h === 'cake') setCake(next(CAKES, st.cake)); else setFrost(next(FROSTS, st.frost)); } };
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !root.contains(b) || b.closest('form')) return; const d = b.dataset; clearInterval(timer); if (!('more' in d)) st.other = '';
    if (d.kind) setKind(d.kind); else if (d.cake) setCake(d.cake); else if (d.frost) setFrost(d.frost);
    else if (d.topping) { const on = !st.tops.has(d.topping); on ? st.tops.add(d.topping) : st.tops.delete(d.topping); paint(); if (k3 && !k3.busy) on ? k3.topIn(d.topping) : k3.topOut(d.topping); }
    else if (d.idea) { const [kind, cake, frost, tops] = d.idea.split('|'); Object.assign(st, { kind, cake, frost, extra: 0, tops: new Set(tops ? tops.split(',') : []) }); paint(); if (k3) { k3.set(); k3.clearTops(); k3.pipe(); k3.bump(1); } const r = box.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) box.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); }
    else if ('shuffle' in d) { let n = calm.matches || !k3 ? 1 : 7; if (k3) { k3.clearTops(); k3.spinBy(9); } const go = () => { st.cake = pick(Object.keys(CAKES).filter((x) => x !== st.cake)); st.frost = pick(Object.keys(FROSTS).filter((x) => x !== st.frost)); st.extra = 0; st.tops = new Set(Object.keys(TOPS).filter(() => Math.random() < 0.45)); paint(); if (k3) { k3.set(); k3.bump(0.5); } if (--n <= 0) { clearInterval(timer); if (k3) k3.pipe(); } }; go(); if (n > 0) timer = setInterval(go, 110); }
  });
  root.addEventListener('change', (e) => { if (!e.target.matches('[data-item]')) return; const v = e.target.value; if (v === 'Cupcakes' || v === 'Cake') { st.other = ''; if (st.kind === v) paint(); else setKind(v); } else { st.other = v; paint(); } });
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-make]'); if (!a) return; const v = a.dataset.make; send(); if (v === 'Cupcakes' || v === 'Cake') { st.other = ''; if (st.kind !== v) setKind(v); } else st.other = v; setTimeout(paint, 30); });
  /* the owner's flavor list: names, colors, and what's on the menu today */
  const icons = {}, dark = (h) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.8).toString(16).padStart(2, '0')).join('');
  let now_ = { cakes: Object.keys(CAKES).map((n) => ({ id: n, name: n })), frosts: Object.keys(FROSTS).map((n) => ({ id: n, name: n })) }, sig = '';
  const safe = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const rack = (key, list, base, model) => {
    const old = all(`button[data-${key}]`), wrap = old[0].parentElement; if (!icons[key]) { icons[key] = {}; old.forEach((b) => { icons[key][b.dataset[key]] = b.querySelector('svg').outerHTML; }); }
    wrap.classList.toggle('many', list.length > 4);
    wrap.innerHTML = list.map((x) => {
      let svg = icons[key][x.id] || icons[key][model];
      if (base[x.id] !== x.color) { const f = key === 'cake' ? svg.match(/<ellipse[^>]*fill="(#\w+)"/g).map((q) => q.match(/fill="(#\w+)"/)[1]).reverse() : [svg.match(/M28 13H44[^>]*fill="(#\w+)"/)[1], svg.match(/M44 13C[^>]*fill="(#\w+)"/)[1]]; svg = svg.replaceAll(f[0], '@L').replaceAll(f[1], dark(x.color)).replaceAll('@L', x.color); }
      return `<button type="button" class="prop" data-${key}="${safe(x.name)}" data-fid="${safe(x.id)}">${svg}<span>${safe(x.name)}</span></button>`;
    }).join('');
  };
  root.stock = (m) => {
    const s = JSON.stringify([m.cakes, m.frosts, m.tops]); if (s === sig) return; sig = s;
    const on = (l) => l.filter((x) => x.on && x.name.trim()), cakes = on(m.cakes), frosts = on(m.frosts), tops = m.tops.filter((x) => x.on).map((x) => x.id); if (!cakes.length || !frosts.length) return;
    const keep = (l, was, name) => { const id = (was.find((x) => x.name === name) || {}).id; return (l.find((x) => x.id === id) || l[0]).name; };
    const c = keep(cakes, now_.cakes, st.cake), f = keep(frosts, now_.frosts, st.frost); now_ = { cakes, frosts };
    for (const [o, l] of [[CAKES, cakes], [FROSTS, frosts]]) { for (const k in o) delete o[k]; for (const x of l) o[x.name] = x.color; }
    for (const k in TOPS) delete TOPS[k]; for (const k in TOPS0) if (tops.includes(k)) TOPS[k] = TOPS0[k];
    boozy = (cakes.find((x) => x.id === 'Alcohol-infused') || {}).name || '\0';
    rack('cake', cakes, CAKES0, 'Vanilla'); rack('frost', frosts, FROSTS0, 'Strawberry');
    all('button[data-topping]').forEach((b) => { b.hidden = !tops.includes(b.dataset.topping); }); const tray = $('.p5'); if (tray) { tray.style.gridTemplateColumns = `repeat(${tops.length || 1},minmax(0,1fr))`; tray.parentElement.hidden = !tops.length; }
    for (const k of [...st.tops]) if (!TOPS[k]) { st.tops.delete(k); if (k3) k3.topOut(k); }
    all('[data-idea]').forEach((b) => { const raw = b.dataset.raw || (b.dataset.raw = b.dataset.idea), [kind, a, d, t] = raw.split('|'), x = cakes.find((q) => q.id === a), y = frosts.find((q) => q.id === d); b.dataset.gone = x && y ? '' : 1; if (x && y) b.dataset.idea = [kind, x.name, y.name, t.split(',').filter((q) => TOPS[q]).join()].join('|'); b.hidden = !(x && y); });
    st.cake = c; st.frost = f; paint(); if (k3) { k3.set(); k3.umb(); }
  };
  root.choose = (key, name) => { if (key === 'cake' ? !(name in CAKES) || st.cake === name : !(name in FROSTS) || st.frost === name) return; st.other = ''; key === 'cake' ? setCake(name) : setFrost(name); };
  const more = $('[data-more]'), label = more.querySelector('span'), idle = label.textContent; let held = false;
  const down = (e) => { if (e.type === 'keydown' && (e.repeat || (e.key !== ' ' && e.key !== 'Enter'))) return; if (e.type === 'keydown') e.preventDefault(); if (!k3 || k3.busy || held) return; held = true; if (k3.extra >= 1) label.textContent = 'That’s the limit!'; else label.textContent = 'Keep going…'; more.dataset.on = 1; k3.hold(true); };
  const up = () => { if (!held) return; held = false; delete more.dataset.on; k3.hold(false); label.textContent = k3.extra >= 1 ? 'That’s the limit!' : idle; setTimeout(() => { if (!held) label.textContent = idle; }, 1600); paint(); };
  more.addEventListener('pointerdown', (e) => { try { more.setPointerCapture(e.pointerId); } catch (_) {} down(e); }); more.addEventListener('contextmenu', (e) => e.preventDefault()); ['pointerup', 'pointercancel', 'lostpointercapture', 'keyup', 'blur'].forEach((n) => more.addEventListener(n, up)); more.addEventListener('keydown', down);
  canvas.addEventListener('pointerdown', hideTip, { once: true });
  const open = () => { try { k3 = kitchen(); k3.set(); if (st.kind !== 'Cupcakes' || st.tops.size !== 1 || !st.tops.has('sprinkles')) { k3.clearTops(); k3.pipe(); } } catch (err) { console.warn('3D view unavailable', err); const sh = $('.shot'); if (sh) sh.remove(); canvas.style.display = 'none'; more.style.display = 'none'; } };
  const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); open(); } }, { rootMargin: '700px 0px' }); io.observe(root);
}
window.CurvysKitchen = { mount };
