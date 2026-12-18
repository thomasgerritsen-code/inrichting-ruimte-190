// Sloopmodus: rij met de palletwagen door ruimte 1.90 in 3D en maak zoveel mogelijk schade.
// Plattegrond (x, y) wordt 3D (x, hoogte, -y). Alles in meters.
import * as L from './lib/game-libs.js';

const H_WALL = 2.6, GAME_TIME = 60, REC_KEY = 'ruimte190-sloop-record';
const KIND = {
  rack:   {h: 2.0, mass: 160, val: 900, tip: 8000, col: 0x1d1f27, label: 'versneller-computer'},
  shelf:  {h: 2.0, mass: 45,  val: 120, tip: 1500, col: 0x0a8f8f, label: 'stelling'},
  shelf2: {h: 2.0, mass: 80,  val: 120, tip: 2500, col: 0x0a8f8f, label: 'dubbele stelling'},
  vl:     {h: 1.95, mass: 90, val: 150, tip: 1200, col: 0x3b6fd8, label: 'vlinderkast'},
  box:    {mass: 6, val: 45, tip: 0}
};
const eur = n => '€ ' + Math.round(n).toLocaleString('nl-NL');
const W = (x, y, h = 0) => new L.Vector3(x, h, -y);

let ui = null, state = null;
if (typeof window !== "undefined") window.__sloopState = () => state;

export function open(plan) {
  if (!ui) ui = buildUI();
  ui.root.hidden = false;
  document.body.style.overflow = 'hidden';
  ui.plan = plan;
  stopGame(); state = null;
  showIntro();
  resize();
}

function close() {
  stopGame();
  if (sfx.eng) sfx.eng.g.gain.value = 0;
  ui.root.hidden = true;
  document.body.style.overflow = '';
}

// ---------- UI ----------
function buildUI() {
  const root = document.createElement('div');
  root.id = 'sloop';
  root.innerHTML = `
  <style>
    #sloop{position:fixed;inset:0;z-index:1000;background:#0c1222;color:#fff;font-family:"Red Hat Text",system-ui,sans-serif;user-select:none;-webkit-user-select:none}
    #sloop canvas{display:block;width:100%;height:100%;touch-action:none}
    #sloop .hud{position:absolute;top:12px;left:12px;display:flex;gap:10px;flex-wrap:wrap;pointer-events:none}
    #sloop .pill{background:rgba(12,18,34,.78);border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:8px 14px;font-weight:600;font-size:18px}
    #sloop .pill small{display:block;font-size:11px;font-weight:500;opacity:.7;letter-spacing:.04em;text-transform:uppercase}
    #sloop .tr{position:absolute;top:12px;right:12px;display:flex;gap:8px}
    #sloop button{font:600 15px "Red Hat Text",system-ui,sans-serif;min-height:44px;padding:0 16px;border-radius:8px;border:1px solid rgba(255,255,255,.35);background:rgba(12,18,34,.78);color:#fff;cursor:pointer}
    #sloop button.main{background:#e0115f;border-color:#e0115f;font-size:17px;padding:0 26px}
    #sloop [hidden]{display:none!important}
    #sloop .card{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(8,12,24,.72)}
    #sloop .card>div{max-width:460px;margin:16px;background:#141c33;border:1px solid rgba(255,255,255,.15);border-radius:14px;padding:24px 26px;text-align:left}
    #sloop .card h2{font:700 28px "Red Hat Display",system-ui,sans-serif;margin:0 0 8px}
    #sloop .card p{margin:8px 0;line-height:1.45;opacity:.9}
    #sloop .card .big{font:700 40px "Red Hat Display",system-ui,sans-serif;margin:10px 0;color:#ff5c8d}
    #sloop .keys{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:12px 0;font-size:14px;opacity:.9}
    #sloop kbd{background:#26304d;border-radius:4px;padding:1px 6px;font:600 13px monospace}
    #sloop .pops{position:absolute;inset:0;pointer-events:none;overflow:hidden}
    #sloop .pop{position:absolute;transform:translate(-50%,-50%);font-weight:700;font-size:18px;color:#ffd166;text-shadow:0 2px 4px #000;white-space:nowrap;transition:transform 1.1s ease-out,opacity 1.1s ease-in}
    #sloop .pop.big{font-size:24px;color:#ff5c8d}
    #sloop .pop.neg{color:#ff8a8a}
    #sloop .top{margin:12px 0 4px;font-size:14px}
    #sloop .top h3{font:700 15px "Red Hat Display",system-ui,sans-serif;margin:0 0 6px}
    #sloop .top table{width:100%;border-collapse:collapse}
    #sloop .top td{padding:3px 6px;border-top:1px solid rgba(255,255,255,.1)}
    #sloop .top td:nth-child(3){text-align:right;font-variant-numeric:tabular-nums;font-weight:600}
    #sloop .top td:nth-child(4){opacity:.6;text-align:right}
    #sloop .top tr.me td{color:#ffd166}
    #sloop .top form{display:flex;gap:8px;margin:10px 0}
    #sloop .top input{flex:1;min-width:0;min-height:44px;border-radius:8px;border:1px solid rgba(255,255,255,.35);background:#0c1222;color:#fff;padding:0 12px;font:500 16px system-ui,sans-serif}
    #sloop .top .wis{min-height:32px;font-size:13px;padding:0 10px;margin-top:6px;opacity:.75}
    #sloop .pop.pu{font-size:26px;color:#7dffb0}
    #sloop .pop.talk{background:#fff;color:#c8102e;text-shadow:none;font-size:15px;padding:5px 10px;border-radius:12px;box-shadow:0 2px 8px #0008;transition:transform 2s ease-out,opacity 2s ease-in}
    #sloop .pad{position:absolute;bottom:14px;right:14px;display:grid;grid-template-areas:". u ." "l d r";gap:8px}
    #sloop .pad2{position:absolute;bottom:14px;left:14px}
    #sloop .pad button,#sloop .pad2 button{width:68px;height:60px;font-size:24px;touch-action:none;padding:0}
    #sloop .pad button.on,#sloop .pad2 button.on{background:#e0115f}
    #sloop .pill.warn{color:#ff5c8d;animation:sl-pulse .5s infinite alternate}
    #sloop .bar{display:block;width:90px;height:6px;border-radius:3px;background:rgba(255,255,255,.18);margin-top:4px;overflow:hidden}
    #sloop .bar b{display:block;height:100%;width:100%;background:#ffd166;transition:width .15s}
    #sloop .jarrow{position:absolute;width:54px;height:54px;margin:-27px 0 0 -27px;pointer-events:none;display:flex;align-items:center;justify-content:center}
    #sloop .jarrow svg{position:absolute;inset:0}
    #sloop .jarrow span{position:relative;font:800 13px system-ui,sans-serif;color:#fff}
    #sloop .jarrow.close{animation:sl-pulse .25s infinite alternate}
    @keyframes sl-pulse{from{opacity:1}to{opacity:.45}}
    @media (hover:hover) and (pointer:fine){#sloop .pad,#sloop .pad2{opacity:.55}}
  </style>
  <canvas aria-label="3D-sloopspel in ruimte 1.90"></canvas>
  <div class="pops"></div>
  <div class="hud"><div class="pill"><small>Schade</small><span data-s>€ 0</span></div><div class="pill" data-tp><small>Tijd</small><span data-t>1:00</span></div><div class="pill"><small>Record</small><span data-r>€ 0</span></div><div class="pill" data-jp hidden><small>Jack</small><span data-js>loopt</span><i class="bar"><b data-jb></b></i></div><div class="pill" data-pp hidden><small>Power-up</small><span data-pw></span></div><div class="pill" data-cp hidden><small>Combo</small><span data-c>×1</span></div></div>
  <div class="jarrow" data-ja hidden><svg viewBox="0 0 54 54"><circle cx="27" cy="27" r="20" fill="#d0102a" stroke="#fff" stroke-width="2"/><path data-jah d="M27 2 L36 14 L18 14 Z" fill="#fff"/></svg><span>JACK</span></div>
  <div class="tr"><button type="button" data-snd aria-pressed="true">Geluid aan</button><button type="button" data-view>Bovenaanzicht</button><button type="button" data-restart>Opnieuw</button><button type="button" data-close>Sluiten</button></div>
  <div class="pad" aria-label="Besturing">
    <button type="button" data-k="up" style="grid-area:u" aria-label="Vooruit">↑</button>
    <button type="button" data-k="left" style="grid-area:l" aria-label="Links">←</button>
    <button type="button" data-k="down" style="grid-area:d" aria-label="Achteruit">↓</button>
    <button type="button" data-k="right" style="grid-area:r" aria-label="Rechts">→</button>
  </div>
  <div class="pad2"><button type="button" data-k="boost" aria-label="Turbo">⚡</button></div>
  <div class="card" data-card><div></div></div>`;
  document.body.appendChild(root);
  const q = s => root.querySelector(s);
  const u = {root, canvas: q('canvas'), pops: q('.pops'), sEl: q('[data-s]'), tEl: q('[data-t]'), rEl: q('[data-r]'), card: q('[data-card]'), keys: {}, jp: q('[data-jp]'), js: q('[data-js]'), jb: q('[data-jb]'), cp: q('[data-cp]'), pp: q('[data-pp]'), pw: q('[data-pw]'), cEl: q('[data-c]'), tp: q('[data-tp]'), ja: q('[data-ja]'), jah: q('[data-jah]')};
  q('[data-close]').onclick = close;
  q('[data-restart]').onclick = () => startGame();
  const sb = q('[data-snd]');
  const sndLabel = () => { sb.textContent = sfx.on ? 'Geluid aan' : 'Geluid uit'; sb.setAttribute('aria-pressed', String(sfx.on)); };
  sndLabel();
  sb.onclick = () => { sfx.on = !sfx.on; try { localStorage.setItem(SND_KEY, sfx.on ? 'aan' : 'uit'); } catch (e) {} sndLabel(); if (sfx.on) audioInit(); else if (sfx.eng) sfx.eng.g.gain.value = 0; };
  q('[data-view]').onclick = e => { u.top = !u.top; e.target.textContent = u.top ? 'Achter de wagen' : 'Bovenaanzicht'; };
  root.querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k, set = on => { u.keys[k] = on; b.classList.toggle('on', on); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(x => b.addEventListener(x, () => set(false)));
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  const KM = {ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'boost', ShiftRight: 'boost', Space: 'boost'};
  addEventListener('keydown', e => {
    if (root.hidden) return;
    if (e.target && e.target.tagName === 'INPUT') return; // naam typen voor de top 10
    if (e.key === 'Escape') { close(); return; }
    if (e.code === 'KeyV') { q('[data-view]').click(); return; }
    if (e.code === 'KeyM') { sb.click(); return; }
    if (e.code === 'Enter' && !u.card.hidden) { const b = u.card.querySelector('button.main'); if (b) b.click(); return; }
    const k = KM[e.code]; if (!k) return;
    e.preventDefault(); e.stopImmediatePropagation(); u.keys[k] = true;
  }, true);
  addEventListener('keyup', e => { const k = KM[e.code]; if (k) u.keys[k] = false; }, true);
  addEventListener('blur', () => { u.keys = {}; });
  addEventListener('resize', resize);
  u.renderer = new L.WebGLRenderer({canvas: u.canvas, antialias: true});
  u.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  u.renderer.shadowMap.enabled = true;
  return u;
}

function resize() {
  if (!ui || ui.root.hidden) return;
  const w = ui.root.clientWidth, h = ui.root.clientHeight;
  ui.renderer.setSize(w, h, false);
  if (state) { state.cam.aspect = w / h; state.cam.updateProjectionMatrix(); }
}

const record = () => { try { return +localStorage.getItem(REC_KEY) || 0; } catch (e) { return 0; } };

function card(html, btn, fn) {
  ui.card.hidden = false;
  const d = ui.card.firstElementChild;
  d.innerHTML = html;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'main'; b.textContent = btn; b.onclick = fn;
  const c = document.createElement('button');
  c.type = 'button'; c.textContent = 'Terug naar de plattegrond'; c.style.marginLeft = '8px'; c.onclick = close;
  d.append(b, c);
  b.focus();
}

function showIntro() {
  ui.rEl.textContent = eur(record());
  if (!state) buildWorld();
  card(`<h2>Sloopmodus</h2>
    <p>Rij met de palletwagen door ruimte 1.90 en maak in ${GAME_TIME} seconden zoveel mogelijk schade. Omgevallen kasten leveren een bonus op; de computers in U10 en U11 zijn het duurst.</p>
    <p><b>Pas op voor manager Jack.</b> Hij komt je halen. Ontwijk hem, of rij hem met vaart omver (turbo!). Rij je te langzaam tegen hem aan, dan heeft hij je te pakken en is het spel voorbij. Als hij gaat sprinten raakt hij daarna buiten adem: dat is je kans. Laat je hem op het nippertje achter je, dan krijg je een combobonus.</p>
    <p>Later komen er meer collega's. <b>IT'er Bas</b> zet omgevallen computers weer recht en dat kost je punten. <b>Beveiliger Ron</b> gaat vóór je wagen staan; die krijg je alleen met volle turbo omver. Pak de power-ups op de vloer: <b>+10s</b>, <b>Mega-turbo</b>, <b>Sloopwagen</b> en <b>Koffie</b> (iedereen 5 seconden stil).</p>
    <div class="keys"><span><kbd>↑</kbd> <kbd>↓</kbd></span><span>vooruit (vorken voorop) en achteruit</span><span><kbd>←</kbd> <kbd>→</kbd></span><span>sturen</span><span><kbd>Shift</kbd> / <kbd>spatie</kbd></span><span>turbo</span><span><kbd>V</kbd></span><span>bovenaanzicht</span><span><kbd>M</kbd></span><span>geluid aan/uit</span><span><kbd>Esc</kbd></span><span>stoppen</span></div>
    <p style="font-size:13px;opacity:.7">De kasten staan zoals in je huidige indeling. Alleen voor de grap: echte schade raden we af.</p><div data-top></div>`, 'Start', () => startGame());
  renderTop(ui.card.querySelector('[data-top]'), 5);
  loop();
}

// ---------- wereld ----------
function buildWorld() {
  const plan = ui.plan;
  const scene = new L.Scene();
  scene.background = new L.Color(0x0c1222);
  const cam = new L.PerspectiveCamera(60, 1, 0.05, 80);
  const world = new L.World({gravity: new L.Vec3(0, -9.82, 0)});
  world.broadphase = new L.SAPBroadphase(world);
  world.allowSleep = true;
  const mGround = new L.Material('vloer'), mThing = new L.Material('ding'), mTruck = new L.Material('wagen');
  world.addContactMaterial(new L.ContactMaterial(mGround, mThing, {friction: 0.5, restitution: 0.05}));
  world.addContactMaterial(new L.ContactMaterial(mThing, mThing, {friction: 0.45, restitution: 0.1}));
  world.addContactMaterial(new L.ContactMaterial(mTruck, mThing, {friction: 0.35, restitution: 0.15}));
  world.addContactMaterial(new L.ContactMaterial(mTruck, mGround, {friction: 0.0, restitution: 0}));

  // licht
  scene.add(new L.HemisphereLight(0xdfe8ff, 0x3a3226, 0.9));
  const pts = plan.pts, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const sun = new L.DirectionalLight(0xffffff, 1.6);
  sun.position.copy(W(cx + 3, cy - 4, 9));
  sun.target.position.copy(W(cx, cy, 0));
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -span, right: span, top: span, bottom: -span, near: 1, far: 30});
  scene.add(sun, sun.target);

  // vloer
  const shp = new L.Shape(pts.map(p => new L.Vector3(p[0], p[1], 0)));
  const floor = new L.Mesh(new L.ShapeGeometry(shp), new L.MeshStandardMaterial({color: 0xb9bcc4, roughness: 0.9}));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const gb = new L.Body({mass: 0, material: mGround});
  gb.addShape(new L.Plane());
  gb.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(gb);

  // muren (doorzichtig, zodat je erover kijkt)
  const walls = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = uy, ny = -ux, t = 0.2;
    const mx = (a[0] + b[0]) / 2 + nx * t / 2, my = (a[1] + b[1]) / 2 + ny * t / 2, ang = Math.atan2(uy, ux);
    const geo = new L.BoxGeometry(len + t, H_WALL, t);
    const wallMat = new L.MeshStandardMaterial({color: 0xe8ecf5, transparent: true, opacity: 0.28, roughness: 0.8, depthWrite: false});
    const edgeMat = new L.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 1});
    walls.push({a, b, mats: [wallMat, edgeMat], base: [0.28, 1], f: 1});
    const m = new L.Mesh(geo, wallMat);
    m.position.copy(W(mx, my, H_WALL / 2)); m.rotation.y = ang;
    scene.add(m);
    const e = new L.LineSegments(new L.EdgesGeometry(geo), edgeMat);
    e.position.copy(m.position); e.rotation.copy(m.rotation); scene.add(e);
    const body = new L.Body({mass: 0, material: mGround});
    body.addShape(new L.Box(new L.Vec3((len + t) / 2, H_WALL, t / 2)));
    body.position.set(mx, H_WALL / 2, -my);
    body.quaternion.setFromAxisAngle(new L.Vec3(0, 1, 0), ang);
    world.addBody(body);
  }
  // deuren (dicht) in de gevel
  const doorMat = new L.MeshStandardMaterial({color: 0x8a6a3a, roughness: 0.7, transparent: true, opacity: 0.35, depthWrite: false});
  const door = new L.Mesh(new L.BoxGeometry(plan.dw, 2.1, 0.06), doorMat);
  door.position.copy(W(plan.dx + plan.dw / 2, -0.04, 1.05)); door.castShadow = true;
  scene.add(door);
  if (walls[0]) { walls[0].mats.push(doorMat); walls[0].base.push(0.35); }
  // kolom
  if (plan.col) {
    const c = plan.col, w = Math.abs(c[1][0] - c[0][0]), d = Math.abs(c[2][1] - c[1][1]);
    const m = new L.Mesh(new L.BoxGeometry(w, H_WALL, d), new L.MeshStandardMaterial({color: 0x6c7285}));
    m.position.copy(W(c[0][0] + w / 2, c[0][1] + d / 2, H_WALL / 2)); scene.add(m);
    const body = new L.Body({mass: 0, material: mGround});
    body.addShape(new L.Box(new L.Vec3(w / 2, H_WALL / 2, d / 2)));
    body.position.copy(m.position); world.addBody(body);
  }

  const things = [];
  const boxMats = [0xc89b5a, 0xb8894a, 0xd6ad70, 0xa77a3e].map(c => new L.MeshStandardMaterial({color: c, roughness: 0.85}));
  const add = (body, mesh, kind, name) => {
    body.material = mThing; world.addBody(body); scene.add(mesh);
    mesh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const t = {body, mesh, kind, name, cd: 0, tipped: false};
    body.addEventListener('collide', e => hit(t, e));
    things.push(t); return t;
  };
  const addBox = (x, y, z, s, yaw) => {
    const [bw, bh, bd] = s;
    const body = new L.Body({mass: KIND.box.mass * bw * bh * bd / 0.05 + 2});
    body.addShape(new L.Box(new L.Vec3(bw / 2, bh / 2, bd / 2)));
    body.position.set(x, y, z); body.quaternion.setFromAxisAngle(new L.Vec3(0, 1, 0), yaw);
    body.sleepSpeedLimit = 0.15;
    const mesh = new L.Mesh(new L.BoxGeometry(bw, bh, bd), boxMats[Math.floor(Math.random() * boxMats.length)]);
    return add(body, mesh, 'box', 'doos');
  };

  // kasten uit de indeling
  const ledTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = '#16181f'; g.fillRect(0, 0, 64, 128);
    for (let r = 0; r < 14; r++) { g.fillStyle = '#2b2f3a'; g.fillRect(4, 4 + r * 9, 56, 7); for (let k = 0; k < 3; k++) { g.fillStyle = Math.random() < .6 ? '#3cff7a' : '#ffb020'; g.fillRect(8 + k * 6, 6 + r * 9, 3, 3); } }
    const t = new L.CanvasTexture(c); t.colorSpace = L.SRGBColorSpace; return t;
  })();
  for (const it of plan.items) {
    const K = KIND[it.t]; if (!K) continue;
    const w = it.w, d = it.d, h = K.h, ang = it.r * Math.PI / 180;
    const pos = W(it.x, it.y, h / 2 + 0.005);
    const body = new L.Body({mass: K.mass});
    body.position.set(pos.x, pos.y, pos.z);
    body.quaternion.setFromAxisAngle(new L.Vec3(0, 1, 0), ang);
    body.sleepSpeedLimit = 0.1;
    const grp = new L.Group();
    if (it.t === 'shelf' || it.t === 'shelf2') {
      const mat = new L.MeshStandardMaterial({color: K.col, roughness: 0.5, metalness: 0.3});
      const nPost = it.t === 'shelf2' ? 3 : 2, levels = [0.12, 0.7, 1.25, 1.8];
      for (let i = 0; i < nPost; i++) for (const sz of [-1, 1]) {
        const px = -w / 2 + 0.03 + i * (w - 0.06) / (nPost - 1), pz = sz * (d / 2 - 0.03);
        body.addShape(new L.Box(new L.Vec3(0.03, h / 2, 0.03)), new L.Vec3(px, 0, pz));
        const m = new L.Mesh(new L.BoxGeometry(0.06, h, 0.06), mat); m.position.set(px, 0, pz); grp.add(m);
      }
      for (const lv of levels) {
        const py = -h / 2 + lv;
        body.addShape(new L.Box(new L.Vec3(w / 2, 0.015, d / 2)), new L.Vec3(0, py, 0));
        const m = new L.Mesh(new L.BoxGeometry(w, 0.03, d), mat); m.position.set(0, py, 0); grp.add(m);
      }
      const t = add(body, grp, it.t, it.name);
      t.half = new L.Vec3(w / 2, h / 2, d / 2);
      // dozen op de planken (niet op de onderste: daar komen pallets)
      for (const lv of levels.slice(1)) {
        let x = -w / 2 + 0.08;
        while (x < w / 2 - 0.3) {
          const bw = 0.25 + Math.random() * 0.25, bh = 0.18 + Math.random() * 0.3, bd = Math.min(d - 0.12, 0.3 + Math.random() * 0.3);
          if (x + bw > w / 2 - 0.05) break;
          const lx = x + bw / 2, ly = -h / 2 + lv + 0.015 + bh / 2 + 0.003;
          const wp = new L.Vec3(); body.pointToWorldFrame(new L.Vec3(lx, ly, (Math.random() - .5) * 0.08), wp);
          addBox(wp.x, wp.y, wp.z, [bw, bh, bd], ang + (Math.random() - .5) * 0.15);
          x += bw + 0.05 + Math.random() * 0.12;
        }
      }
      t.shelfBody = body;
    } else {
      body.addShape(new L.Box(new L.Vec3(w / 2, h / 2, d / 2)));
      const mats = it.t === 'rack'
        ? [1, 1, 1, 1, 1, 2].map(k => k === 2 ? new L.MeshStandardMaterial({map: ledTex, roughness: 0.4, emissive: 0x112211}) : new L.MeshStandardMaterial({color: K.col, roughness: 0.4, metalness: 0.5}))
        : new L.MeshStandardMaterial({color: K.col, roughness: 0.6, metalness: 0.2});
      const m = new L.Mesh(new L.BoxGeometry(w, h, d), mats);
      grp.add(m);
      const ledMat = Array.isArray(mats) ? mats[5] : null;
      if (it.t === 'vl') { // vlinderdeuren
        const line = new L.Mesh(new L.BoxGeometry(0.01, h - 0.1, 0.005), new L.MeshBasicMaterial({color: 0x1a2a5a}));
        line.position.set(0, 0, -(d / 2 + 0.003)); grp.add(line);
      }
      const tt = add(body, grp, it.t, it.name); tt.half = new L.Vec3(w / 2, h / 2, d / 2); tt.ledMat = ledMat; tt.home = {p: body.position.clone(), q: body.quaternion.clone()};
    }
  }

  // palletwagen met europallet en lading
  const truck = new L.Body({mass: 350, material: mTruck, linearDamping: 0.05, angularDamping: 0.6});
  truck.angularFactor = new L.Vec3(0, 1, 0);
  truck.allowSleep = false;
  // lokaal: +x = vorken/pallet vooruit; pallet 1,2 × 0,8, wagenlijf achter
  truck.addShape(new L.Box(new L.Vec3(0.6, 0.075, 0.4)), new L.Vec3(0.2, 0.08, 0));
  truck.addShape(new L.Box(new L.Vec3(0.2, 0.2, 0.275)), new L.Vec3(-0.6, 0.2, 0));
  const tg = new L.Group();
  const pal = new L.Mesh(new L.BoxGeometry(1.2, 0.144, 0.8), new L.MeshStandardMaterial({color: 0xc8a06a, roughness: 0.9}));
  pal.position.set(0.2, 0.08, 0); tg.add(pal);
  for (const z of [-0.37, 0, 0.37]) { const blk = new L.Mesh(new L.BoxGeometry(1.2, 0.02, 0.1), new L.MeshStandardMaterial({color: 0xa57c48})); blk.position.set(0.2, 0.162, z); tg.add(blk); }
  const bodyM = new L.Mesh(new L.BoxGeometry(0.4, 0.4, 0.55), new L.MeshStandardMaterial({color: 0xe0115f, roughness: 0.5}));
  bodyM.position.set(-0.6, 0.2, 0); tg.add(bodyM);
  const handle = new L.Mesh(new L.CylinderGeometry(0.025, 0.025, 1.1), new L.MeshStandardMaterial({color: 0x2b2f3a}));
  handle.position.set(-1.0, 0.7, 0); handle.rotation.z = 0.6; tg.add(handle);
  const grip = new L.Mesh(new L.CylinderGeometry(0.03, 0.03, 0.4), new L.MeshStandardMaterial({color: 0x111111}));
  grip.position.set(-1.33, 1.17, 0); grip.rotation.x = Math.PI / 2; tg.add(grip);
  tg.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(tg);
  const th0 = Math.PI / 2; // vorken de ruimte in
  truck.position.set(plan.dx + plan.dw / 2, 0.01, -1.0);
  truck.quaternion.setFromAxisAngle(new L.Vec3(0, 1, 0), th0);
  world.addBody(truck);
  // lading op de pallet
  for (let i = 0; i < 4; i++) {
    const lx = 0.2 + (i % 2 ? 0.3 : -0.3), lz = i < 2 ? -0.2 : 0.2, wp = new L.Vec3();
    truck.pointToWorldFrame(new L.Vec3(lx, 0.36, lz), wp);
    addBox(wp.x, wp.y, wp.z, [0.5, 0.36, 0.36], th0);
  }

  const jack = buildJack(scene, plan), npc = buildHelpers(scene, jack.grid);
  state = {npc, pups: [], power: null, nextPup: 6, walls, fx: fxInit(scene), shake: 0, combo: 0, comboT: 0, lastSec: GAME_TIME, jack, scene, cam, world, things, truck, truckMesh: tg, v: 0, steer: 0, score: 0, time: GAME_TIME, running: false, ended: false, last: 0, camPos: null, center: W(cx, cy), span};
  resize();
}

function stopGame() {
  if (state) { state.running = false; }
  cancelAnimationFrame(ui && ui.raf);
  if (ui) ui.raf = 0;
}

function startGame() {
  stopGame();
  // wereld opnieuw opbouwen
  if (state) { state.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  state = null;
  ui.pops.textContent = '';
  buildWorld();
  ui.card.hidden = true;
  audioInit();
  ui.jp.hidden = true; ui.cp.hidden = true; ui.pp.hidden = true; ui.ja.hidden = true; ui.tp.classList.remove('warn');
  state.running = true;
  state.startAt = performance.now();
  ui.sEl.textContent = eur(0);
  ui.rEl.textContent = eur(record());
  loop();
}

// ---------- schade ----------
function hit(t, e) {
  const s = state; if (!s || !s.running || performance.now() - s.startAt < 600) return;
  let v = Math.abs(e.contact.getImpactVelocityAlongNormal());
  const byTruck = e.body === s.truck;
  if (byTruck) v = Math.max(v, Math.abs(s.v) * 0.8); // ook schampen telt
  if (v < 0.9) return;
  const now = performance.now(); if (now < t.cd) return;
  t.cd = now + 250;
  if (t.kind === 'box') play('doos', Math.min(1, v / 3));
  else { play('bonk', Math.min(1, v / 4)); s.shake = Math.max(s.shake, Math.min(0.12, v * 0.025)); spawn(s, e.contact, 'spark', t.kind === 'rack' ? 8 : 3, t); }
  const ram = byTruck && s.power && s.power.kind === 'sloop';
  if (byTruck && t.kind !== 'box' && Math.abs(s.v) > (ram ? 0.7 : 1.3) && !t.tipped) {
    // arcade: een harde klap geeft de kast een duw hoog tegen de bovenkant, zodat hij kan omvallen
    const yaw = yawOf(s.truck.quaternion), sg = Math.sign(s.v), f = t.body.mass * (0.6 + Math.abs(s.v) * 0.65) * (ram ? 1.8 : 1);
    const top = new L.Vec3(0, 0.9, 0); // relatief t.o.v. het zwaartepunt
    // kies een valrichting die niet tegen een muur aan ligt
    const fx = Math.cos(yaw) * sg, fz = -Math.sin(yaw) * sg, G = s.jack.grid, B = t.body;
    let best = null, bd = -0.3;
    for (const [ax, az] of (t.kind === 'rack' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 1], [0, -1]])) {
      const w = new L.Vec3(); B.vectorToWorldFrame(new L.Vec3(ax, 0, az), w);
      const hl = Math.hypot(w.x, w.z); if (hl < 0.5) continue;
      const ux = w.x / hl, uz = w.z / hl, px = B.position.x + ux * 1.0, py = -(B.position.z + uz * 1.0);
      const ci = Math.floor((px - G.x0) / G.c), cj = Math.floor((py - G.y0) / G.c);
      if (ci < 0 || cj < 0 || ci >= G.nx || cj >= G.ny || !G.stat[cj * G.nx + ci]) continue;
      const d = ux * fx + uz * fz; if (d > bd) { bd = d; best = [ux, uz]; }
    }
    const [dx, dz] = best || [fx, fz];
    (s.kicks || (s.kicks = [])).push([t.body, new L.Vec3(dx * f, 0, dz * f), top]);
    t.fall = {dx, dz, until: performance.now() + 1100}; // blijf duwen tot hij echt valt
    s.v *= 0.35; // de wagen stuit terug
  }
  const K = KIND[t.kind], dmg = K.val * (v - 0.6) * (t.kind === 'box' ? 1 : 1.5) * (ram ? 2 : 1);
  addScore(dmg, t, false);
}

function addScore(dmg, t, big, label, talk) {
  const s = state;
  s.score += dmg;
  ui.sEl.textContent = eur(s.score);
  const p = t.body.position, v = new L.Vector3(p.x, p.y + 0.6, p.z).project(s.cam);
  if (v.z > 1) { if (!talk) return; v.x = -v.x; v.y = -1; } // tekstballon van Jack achter je: onderin tonen
  if (talk) { v.x = Math.max(-0.75, Math.min(0.75, v.x)); v.y = Math.max(-0.72, Math.min(0.8, v.y)); }
  const el = document.createElement('div');
  el.className = 'pop' + (big ? ' big' : '');
  el.textContent = talk ? label : dmg < 0 ? `${label} −${eur(-dmg)}` : (label ? label + ' ' : '') + '+' + eur(dmg);
  if (dmg < 0) el.classList.add('neg');
  if (talk) el.classList.add('talk');
  el.style.left = ((v.x + 1) / 2 * ui.root.clientWidth) + 'px';
  el.style.top = ((1 - v.y) / 2 * ui.root.clientHeight) + 'px';
  ui.pops.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = 'translate(-50%,-160%)'; el.style.opacity = '0'; });
  setTimeout(() => el.remove(), talk ? 2100 : 1200);
}

function endGame(reason) {
  const s = state; s.running = false; s.ended = true;
  play('eind'); if (sfx.eng) sfx.eng.g.gain.value = 0;
  ui.ja.hidden = true; ui.tp.classList.remove('warn');
  ui.keys = {};
  ui.root.querySelectorAll('[data-k]').forEach(b => b.classList.remove('on'));
  const old = record(), isRec = s.score > old;
  if (isRec) { try { localStorage.setItem(REC_KEY, String(Math.round(s.score))); } catch (e) {} }
  ui.rEl.textContent = eur(Math.max(old, s.score));
  const tipped = s.things.filter(t => t.tipped && t.kind !== 'box').length;
  const jk = (s.jack.knocks ? ` Jack ${s.jack.knocks}× platgereden.` : '') + (s.jack.dodges ? ` ${s.jack.dodges}× ontweken (beste combo ×${s.bestCombo}).` : '');
  const fixes = s.npc.bas.fixes ? ` Bas heeft ${s.npc.bas.fixes}× een computer rechtgezet.` : '';
  card(`<h2>${reason === 'jack' ? 'Betrapt door Jack!' : reason === 'ron' ? 'Opgepakt door Ron!' : 'Tijd om!'}</h2><div class="big">${eur(s.score)}</div>
    ${reason === 'jack' ? '<p>Manager Jack heeft je te pakken: <i>"Dit gaat van je loon af!"</i></p>' : reason === 'ron' ? '<p>Beveiliger Ron houdt je vast: <i>"Jij gaat even mee naar de portiersloge."</i></p>' : ''}
    <p>${tipped ? `${tipped} ${tipped === 1 ? 'kast' : 'kasten'} omvergereden.` : 'Geen enkele kast omver. Meer gas!'}${jk}${fixes} ${isRec ? '<b>Nieuw record!</b>' : `Record: ${eur(old)}.`}</p><div data-top></div>`, 'Nog een keer', () => startGame());
  topCard(s);
}

// ---------- lus ----------
function loop() {
  cancelAnimationFrame(ui.raf);
  const s0 = state;
  s0.last = performance.now();
  const step = now => {
    const s = state; if (s !== s0 || ui.root.hidden) return;
    const dt = Math.min(0.05, (now - s.last) / 1000); s.last = now;
    if (s.running) {
      s.time -= dt;
      const sec = Math.max(0, Math.ceil(s.time));
      ui.tEl.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      if (sec !== s.lastSec) { s.lastSec = sec; if (sec <= 10 && sec > 0) { play(sec % 2 ? 'tick' : 'sirene'); ui.tp.classList.add('warn'); } }
      if (s.combo && now > s.comboT) { s.combo = 0; ui.cp.hidden = true; }
      drive(s, dt);
      jackStep(s, dt);
      pupStep(s, dt, now);
    }
    s.world.step(1 / 60, dt, 4);
    { // wagen nooit door de muur
      const T = s.truck, G = s.jack.grid, ci = Math.floor((T.position.x - G.x0) / G.c), cj = Math.floor((-T.position.z - G.y0) / G.c);
      const ok = ci >= 0 && cj >= 0 && ci < G.nx && cj < G.ny && G.stat[cj * G.nx + ci];
      if (ok) s.lastOk = [T.position.x, T.position.z];
      else if (s.lastOk) { T.position.x = s.lastOk[0]; T.position.z = s.lastOk[1]; T.velocity.set(0, 0, 0); s.v = 0; }
    }
    if (s.kicks) { for (const [b, imp, at] of s.kicks) { b.wakeUp(); b.applyImpulse(imp, at); } s.kicks = null; }
    for (const t of s.things) {
      if (!t.fall || t.tipped) continue;
      if (now > t.fall.until) { t.fall = null; continue; }
      const q = t.body.quaternion, uy = 1 - 2 * (q.x * q.x + q.z * q.z);
      if (uy < 0.985) { const F = t.body.mass * 9.82 * 0.9; t.body.wakeUp(); t.body.applyForce(new L.Vec3(t.fall.dx * F, 0, t.fall.dz * F), new L.Vec3(0, 0.9, 0)); }
    }
    // omgevallen kasten
    if (s.running) for (const t of s.things) {
      if (t.tipped || t.kind === 'box') continue;
      const up = new L.Vec3(); t.body.quaternion.vmult(new L.Vec3(0, 1, 0), up);
      if (up.y < 0.8) { t.tipped = true; onTip(s, t); addScore(KIND[t.kind].tip, t, true, t.kind === 'rack' ? 'Computer omver!' : 'Omver!'); }
    }
    for (const t of s.things) { t.mesh.position.copy(t.body.position); t.mesh.quaternion.copy(t.body.quaternion); }
    s.truckMesh.position.copy(s.truck.position); s.truckMesh.quaternion.copy(s.truck.quaternion);
    fxStep(s, dt, now);
    engine(s);
    camera(s, dt);
    fadeWalls(s, dt);
    ui.renderer.render(s.scene, s.cam);
    jackHud(s);
    if (s.running && s.jack.caught) endGame(s.jack.caught);
    else if (s.running && s.time <= 0) endGame();
    ui.raf = requestAnimationFrame(step);
  };
  ui.raf = requestAnimationFrame(step);
}

function yawOf(q) { return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z)); }

function drive(s, dt) {
  const k = ui.keys, T = s.truck;
  const mega = s.power && s.power.kind === 'turbo';
  const vmax = (k.boost ? 4.2 : 2.4) * (mega ? 1.45 : 1), acc = (k.boost ? 6 : 4) * (mega ? 1.7 : 1);
  const want = (k.up ? 1 : 0) - (k.down ? 1 : 0);
  if (want) s.v += Math.sign(want * vmax - s.v) * Math.min(Math.abs(want * vmax - s.v), acc * dt);
  else s.v -= Math.sign(s.v) * Math.min(Math.abs(s.v), 5 * dt);
  const st = (k.left ? 1 : 0) - (k.right ? 1 : 0);
  s.steer += (st * 1 - s.steer) * Math.min(1, dt * 8);
  const yaw = yawOf(T.quaternion), fx = Math.cos(yaw), fz = -Math.sin(yaw);
  T.velocity.x = fx * s.v; T.velocity.z = fz * s.v;
  T.angularVelocity.set(0, s.steer * (0.6 + Math.min(1.6, Math.abs(s.v) * 0.9)) * (s.v < -0.05 ? -1 : 1), 0);
  // houd de wagen rechtop en op de vloer
  T.quaternion.setFromAxisAngle(new L.Vec3(0, 1, 0), yaw);
  if (T.position.y > 0.05) T.velocity.y = Math.min(T.velocity.y, 0);
}

function camera(s, dt) {
  const T = s.truck, yaw = yawOf(T.quaternion), fx = Math.cos(yaw), fz = -Math.sin(yaw);
  let pos, look;
  if (ui.top) {
    pos = s.center.clone().add(new L.Vector3(0.01, s.span * 1.15 + 2, 0.01));
    look = s.center.clone();
  } else {
    pos = new L.Vector3(T.position.x - fx * 2.3, 3.5, T.position.z - fz * 2.3);
    look = new L.Vector3(T.position.x + fx * 1.2, 0.2, T.position.z + fz * 1.2);
  }
  if (!s.camPos) { s.camPos = pos.clone(); s.look = look.clone(); }
  const a = Math.min(1, dt * 4);
  s.camPos.lerp(pos, a); s.look.lerp(look, a);
  s.cam.position.copy(s.camPos); s.cam.lookAt(s.look);
  if (s.shake > 0.002) { const k = s.shake; s.cam.position.x += (Math.random() - .5) * k; s.cam.position.y += (Math.random() - .5) * k; s.cam.position.z += (Math.random() - .5) * k; s.cam.rotation.z += (Math.random() - .5) * k * 0.3; }
  s.shake *= Math.exp(-dt * 7);
}

// ---------- figuren: manager Jack, IT'er Bas, beveiliger Ron ----------
const JACK = {r: 0.25, cell: 0.15, start: 4, speed: 1.15, quotes: ['Wat doe je nou?!', 'STOP!', 'Dat gaat van je loon af!', 'Mijn computers!!', 'Kom hier!', 'Wie heeft jou een palletwagen gegeven?!', 'Ik bel de baas!']};
const BAS = {start: 22, speed: 1.05, repair: 3, quotes: ['Heb je al geprobeerd hem uit en aan te zetten?', 'Zucht... alweer.', 'Wie ruimt dit op? Ik dus.', 'Niet aankomen, ik ben bezig!']};
const RON = {start: 25, speed: 1.0, strong: 3.0, quotes: ['Halt! Beveiliging!', 'Hier kom je niet langs.', 'Ik heb alles op camera!', 'Wagen aan de kant!']};

function buildGrid(plan) {
  // raster over de vloer: vrij = binnen de muren, niet bij de kolom
  const pts = plan.pts, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), c = JACK.cell;
  const nx = Math.ceil((Math.max(...xs) - x0) / c), ny = Math.ceil((Math.max(...ys) - y0) / c);
  const inPoly = (P, x, y) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
  const segD = (P, x, y) => { let m = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); m = Math.min(m, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)); } return m; };
  const stat = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + .5) * c, y = y0 + (j + .5) * c;
    let ok = inPoly(pts, x, y) && segD(pts, x, y) > JACK.r;
    if (ok && plan.col) ok = !inPoly(plan.col, x, y) && segD(plan.col, x, y) > JACK.r;
    stat[j * nx + i] = ok ? 1 : 0;
  }
  return {x0, y0, nx, ny, c, stat, free: stat.slice(), dist: new Int32Array(nx * ny)};
}

function makePerson(scene, o) {
  const g = new L.Group(), inner = new L.Group(); g.add(inner);
  const M = col => new L.MeshStandardMaterial({color: col, roughness: 0.7});
  const box = (w, h, d, col, x, y, z, par = inner) => { const m = new L.Mesh(new L.BoxGeometry(w, h, d), M(col)); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; };
  const legs = [-1, 1].map(sd => { const p = new L.Group(); p.position.set(0, 0.85, sd * 0.1); inner.add(p); box(0.14, 0.85, 0.15, o.pants, 0, -0.42, 0, p); box(0.24, 0.07, 0.14, 0x111111, 0.05, -0.83, 0, p); return p; });
  box(0.26, 0.6, 0.46, o.shirt, 0, 1.15, 0);
  if (o.tie) box(0.02, 0.4, 0.07, o.tie, 0.135, 1.2, 0);
  if (o.badge) box(0.02, 0.08, 0.12, o.badge, 0.135, 1.33, -0.12);
  const arms = [-1, 1].map(sd => { const p = new L.Group(); p.position.set(0, 1.42, sd * 0.29); inner.add(p); box(0.12, 0.6, 0.12, o.shirt, 0, -0.28, 0, p); box(0.1, 0.1, 0.1, 0xe9b48a, 0, -0.62, 0, p); return p; });
  const head = box(0.26, 0.28, 0.24, o.skin || 0xe9b48a, 0, 1.6, 0);
  if (o.cap) { box(0.3, 0.09, 0.28, o.cap, -0.01, 1.78, 0); box(0.14, 0.02, 0.24, o.cap, 0.17, 1.74, 0); }
  else box(0.28, 0.07, 0.26, o.hair, -0.01, 1.76, 0);
  for (const sd of [-1, 1]) {
    const b = box(0.02, 0.025, 0.09, 0x111111, 0.135, 1.68, sd * 0.06); b.rotation.x = o.angry ? sd * 0.5 : 0;
    box(0.02, 0.03, 0.03, 0x111111, 0.135, 1.63, sd * 0.06);
  }
  if (o.glasses) box(0.02, 0.02, 0.2, 0x111111, 0.14, 1.63, 0);
  box(0.02, 0.03, 0.1, o.angry ? 0x6a1010 : 0x7a3a2a, 0.135, 1.52, 0);
  if (o.scale) inner.scale.setScalar(o.scale);
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 64;
  const cx = cv.getContext('2d'); cx.fillStyle = o.tagCol; cx.fillRect(0, 0, 384, 64); cx.fillStyle = '#fff'; cx.font = 'bold 32px system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(o.tag, 192, 34);
  const tex = new L.CanvasTexture(cv); tex.colorSpace = L.SRGBColorSpace;
  const tag = new L.Mesh(new L.PlaneGeometry(0.9, 0.15), new L.MeshBasicMaterial({map: tex, transparent: true, depthTest: false}));
  tag.renderOrder = 10; tag.visible = false;
  g.visible = false; scene.add(g, tag);
  return {g, inner, legs, arms, head, tag, name: o.name, x: 0, y: 0, yaw: 0, active: false, down: 0, knocks: 0, phase: 0, nextTalk: 0, grace: 0, speed: 1, dist: null};
}

function buildJack(scene, plan) {
  const j = makePerson(scene, {name: 'Jack', shirt: 0xf2f2f2, pants: 0x2a2f45, hair: 0x3a2a1a, tie: 0xd0102a, angry: true, tag: 'MANAGER JACK', tagCol: '#d0102a'});
  const grid = buildGrid(plan);
  return Object.assign(j, {grid, dist: grid.dist, dodges: 0, nearT: 0, stam: 0.4, mode: 'loopt', modeT: 0, nextPath: 0, caught: false});
}
function buildHelpers(scene, grid) {
  const n = grid.nx * grid.ny;
  const bas = Object.assign(makePerson(scene, {name: 'Bas', shirt: 0x2e8b57, pants: 0x3b3b3b, hair: 0xc8a060, glasses: true, badge: 0xffffff, tag: "IT'ER BAS", tagCol: '#1f7a4d'}), {dist: new Int32Array(n), work: 0, target: null, fixes: 0});
  const ron = Object.assign(makePerson(scene, {name: 'Ron', shirt: 0x1b2a4a, pants: 0x161616, cap: 0x10182c, badge: 0xffd166, angry: true, scale: 1.1, tag: 'BEVEILIGER RON', tagCol: '#22305a'}), {dist: new Int32Array(n)});
  return {bas, ron};
}

function jackFree(s) {
  // vrije cellen opnieuw bepalen: kasten (ook omgevallen) blokkeren
  const G = s.jack.grid, lp = new L.Vec3(), wp = new L.Vec3(), m = JACK.r;
  G.free.set(G.stat);
  const things = s.things.filter(t => t.half);
  for (const t of things) t.body.updateAABB();
  for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) {
    const k = j * G.nx + i; if (!G.free[k]) continue;
    const x = G.x0 + (i + .5) * G.c, y = G.y0 + (j + .5) * G.c;
    for (const t of things) {
      const a = t.body.aabb; if (x < a.lowerBound.x - m || x > a.upperBound.x + m || -y < a.lowerBound.z - m || -y > a.upperBound.z + m) continue;
      let hitT = false;
      for (const h of [0.15, 0.9]) {
        wp.set(x, h, -y); t.body.pointToLocalFrame(wp, lp);
        if (Math.abs(lp.x) < t.half.x + m && Math.abs(lp.y) < t.half.y + m && Math.abs(lp.z) < t.half.z + m) { hitT = true; break; }
      }
      if (hitT) { G.free[k] = 0; break; }
    }
  }
}

function field(s, tx, ty, D) {
  // afstandsveld (BFS) vanaf een doelpunt
  const G = s.jack.grid; D.fill(-1);
  const ci = Math.max(0, Math.min(G.nx - 1, Math.floor((tx - G.x0) / G.c))), cj = Math.max(0, Math.min(G.ny - 1, Math.floor((ty - G.y0) / G.c)));
  const q = new Int32Array(G.nx * G.ny); let h = 0, e = 0;
  const k0 = cj * G.nx + ci; D[k0] = 0; q[e++] = k0;
  while (h < e) {
    const k = q[h++], i = k % G.nx, j = (k - i) / G.nx;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= G.nx || b >= G.ny) continue;
      const n = b * G.nx + a; if (D[n] >= 0 || !G.free[n]) continue;
      if (di && dj && (!G.free[j * G.nx + a] || !G.free[b * G.nx + i])) continue; // geen hoeken afsnijden
      D[n] = D[k] + 1; q[e++] = n;
    }
  }
}

function say(s, n, text, big) {
  play('jack');
  addScore(0, {body: {position: {x: n.x, y: 1.5, z: -n.y}}}, big, text, true);
}
const jackSay = (s, text, big) => say(s, s.jack, text, big);

function appear(s, n, x, y, text) {
  n.x = x; n.y = y; n.active = true; n.g.visible = true; n.tag.visible = true; n.nextTalk = performance.now() + 2500; n.grace = 2;
  say(s, n, text, true);
}
// binnenkomen bij de deur, of zo ver mogelijk weg als de wagen bij de deur staat
function doorSpot(s) {
  const T = s.truck, d = [ui.plan.dx + ui.plan.dw / 2, 0.45];
  if (Math.hypot(T.position.x - d[0], -T.position.z - d[1]) > 3.5) return d;
  const G = s.jack.grid, D = s.jack.dist; let best = -1, bk = -1;
  for (let k = 0; k < D.length; k++) if (D[k] > best) { best = D[k]; bk = k; }
  if (bk < 0) return d;
  const i = bk % G.nx; return [G.x0 + (i + .5) * G.c, G.y0 + ((bk - i) / G.nx + .5) * G.c];
}

// een stap langs het afstandsveld richting doel; stop op 'stopAt' cellen afstand
function walk(s, n, D, gx0, gy0, dt, stopAt = 2) {
  const G = s.jack.grid, i = Math.floor((n.x - G.x0) / G.c), jj = Math.floor((n.y - G.y0) / G.c);
  let gx = gx0, gy = gy0, here = -1;
  if (i >= 0 && jj >= 0 && i < G.nx && jj < G.ny) {
    here = D[jj * G.nx + i];
    let bd = 1e9, bx = 0, by = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = i + di, b = jj + dj; if (a < 0 || b < 0 || a >= G.nx || b >= G.ny) continue;
      const d = D[b * G.nx + a]; if (d >= 0 && d < bd) { bd = d; bx = a; by = b; }
    }
    if (bd < 1e9 && bd > stopAt) { gx = G.x0 + (bx + .5) * G.c; gy = G.y0 + (by + .5) * G.c; }
    else if (bd <= stopAt && here >= 0 && here <= stopAt) return false; // aangekomen
  }
  const dx = gx - n.x, dy = gy - n.y, L2 = Math.hypot(dx, dy);
  if (L2 > 0.01) {
    const st = Math.min(L2, n.speed * dt);
    n.x += dx / L2 * st; n.y += dy / L2 * st;
    const want = Math.atan2(dy, dx); let dyaw = want - n.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); n.yaw += dyaw * Math.min(1, dt * 10);
  }
  n.phase += dt * n.speed * 6;
  n.legs[0].rotation.z = Math.sin(n.phase) * 0.6; n.legs[1].rotation.z = -Math.sin(n.phase) * 0.6;
  n.arms[0].rotation.z = -Math.sin(n.phase) * 0.5 + 0.2; n.arms[1].rotation.z = Math.sin(n.phase) * 0.5 + 0.2;
  return true;
}
function idlePose(n, dt) {
  for (const l of n.legs) l.rotation.z *= 1 - Math.min(1, dt * 8);
  n.arms[0].rotation.z *= 1 - Math.min(1, dt * 8); n.arms[1].rotation.z *= 1 - Math.min(1, dt * 8);
}
// afstand van een figuur tot de omtrek van de palletwagen
function truckGap(s, n) {
  const lp = new L.Vec3(); s.truck.pointToLocalFrame(new L.Vec3(n.x, 0.2, -n.y), lp);
  return Math.hypot(Math.max(0, Math.abs(lp.x - 0.05) - 0.85), Math.max(0, Math.abs(lp.z) - 0.4));
}
// omverrijden: figuur vliegt een stukje weg en ligt even plat
function knock(s, n, dur, bonus, label) {
  const G = s.jack.grid, T = s.truck;
  n.knocks++; n.down = dur;
  play('boing'); s.shake = Math.max(s.shake, 0.2); comboUp(s);
  const yaw = yawOf(T.quaternion), sg = Math.sign(s.v) || 1, nx = n.x + Math.cos(yaw) * 0.7 * sg, ny = n.y + Math.sin(yaw) * 0.7 * sg;
  const ci = Math.floor((nx - G.x0) / G.c), cj = Math.floor((ny - G.y0) / G.c);
  if (ci >= 0 && cj >= 0 && ci < G.nx && cj < G.ny && G.stat[cj * G.nx + ci]) { n.x = nx; n.y = ny; }
  n.yaw = yaw + Math.PI;
  addScore(bonus * s.combo, {body: {position: {x: n.x, y: 1, z: -n.y}}}, true, s.combo > 1 ? `${label} ×${s.combo}` : label);
  s.v *= 0.5;
}
// ligt plat / staat op; true = ligt nog
function downStep(s, n, dt, upText) {
  if (n.down > 0) {
    n.down -= dt;
    n.inner.rotation.z = Math.min(n.inner.rotation.z + dt * 8, Math.PI / 2);
    if (n.down <= 0) { n.down = 0; n.grace = 1; n.nextTalk = performance.now() + 800; if (upText) say(s, n, upText); }
    return true;
  }
  n.inner.rotation.z = Math.max(0, n.inner.rotation.z - dt * 4);
  n.grace = Math.max(0, n.grace - dt);
  return false;
}
function place(s, n) {
  n.g.position.set(n.x, 0, -n.y); n.g.rotation.y = n.yaw;
  n.tag.position.set(n.x, n.down > 0 ? 0.7 : 2.05 * (n.name === 'Ron' ? 1.1 : 1), -n.y); n.tag.quaternion.copy(s.cam.quaternion);
}
const frozen = s => performance.now() < (s.freezeUntil || 0);

function jackStep(s, dt) {
  const j = s.jack, T = s.truck, el = GAME_TIME - s.time, now = performance.now();
  const tx = T.position.x, ty = -T.position.z;
  if (now > j.nextPath) {
    jackFree(s); field(s, tx, ty, j.dist);
    const R = s.npc.ron; if (R.active) { const yaw = yawOf(T.quaternion), a = Math.sign(s.v || 1) * 2.2; field(s, tx + Math.cos(yaw) * a, ty + Math.sin(yaw) * a, R.dist); }
    const B = s.npc.bas; if (B.active && B.target) { const p = B.target.home ? B.target.body.position : null; if (p) field(s, p.x, -p.z, B.dist); }
    j.nextPath = now + 300;
  }
  const G = j.grid, D = j.dist;
  if (!j.active) {
    if (el < JACK.start) return;
    // verschijnt zo ver mogelijk van de wagen
    let best = -1, bk = -1; for (let k = 0; k < D.length; k++) if (D[k] > best) { best = D[k]; bk = k; }
    if (bk < 0) return;
    const i = bk % G.nx;
    appear(s, j, G.x0 + (i + .5) * G.c, G.y0 + ((bk - i) / G.nx + .5) * G.c, 'Manager Jack: "HEE! Wat gebeurt hier?!"');
    j.nextTalk = now + 1500;
    ui.jp.hidden = false;
  }
  j.speed = JACK.speed + el * 0.008 + j.knocks * 0.2;
  // uithouding: sprinten als hij dichtbij is en fris, daarna buiten adem
  const dist = Math.hypot(tx - j.x, ty - j.y);
  if (j.down <= 0 && !frozen(s)) {
    if (j.mode === 'sprint') { j.stam -= dt * 0.38; if (j.stam <= 0) { j.stam = 0; j.mode = 'moe'; j.modeT = now + 2300; jackSay(s, '*hijg* *puf* ...even...'); } }
    else if (j.mode === 'moe') { if (now > j.modeT) j.mode = 'loopt'; }
    else { j.stam = Math.min(1, j.stam + dt * 0.22); if (j.stam >= 1 && dist < 5 && el > JACK.start + 3) { j.mode = 'sprint'; jackSay(s, 'Nu heb ik je!', true); play('sprint'); } }
  }
  if (j.mode === 'sprint') j.speed *= 1.75; else if (j.mode === 'moe') j.speed *= 0.4;
  if (!downStep(s, j, dt, 'Jack: "NU ben ik pas echt boos!"')) {
    if (frozen(s)) idlePose(j, dt);
    else {
      walk(s, j, D, tx, ty, dt);
      j.arms[0].rotation.x = -0.6 - Math.abs(Math.sin(j.phase * 2)) * 0.4; // zwaaien van woede
      if (now > j.nextTalk && j.mode !== 'moe') { j.nextTalk = now + 3500 + Math.random() * 2500; jackSay(s, JACK.quotes[Math.floor(Math.random() * JACK.quotes.length)]); }
    }
    const gap = truckGap(s, j);
    // op het nippertje ontwijken = combo
    if (gap < 0.75 && gap >= JACK.r && !frozen(s)) j.nearT = now;
    if (j.nearT && gap > 2.2) {
      if (now - j.nearT < 2500) { j.dodges++; comboUp(s); addScore(250 * s.combo, {body: {position: {x: tx, y: 1, z: -ty}}}, true, `Ontweken! ×${s.combo}`); }
      j.nearT = 0;
    }
    if (gap < JACK.r) {
      if (Math.abs(s.v) >= 1.6) { knock(s, j, 3.5, 1000 * (j.knocks + 1), 'Jack ligt plat!'); j.nearT = 0; j.mode = 'loopt'; j.stam = 0.3; }
      else if (!j.grace && !frozen(s)) j.caught = 'jack';
    }
  }
  const red = Math.min(1, j.knocks * 0.3 + el / GAME_TIME * 0.4);
  j.head.material.color.setRGB(0.91, 0.71 - red * 0.4, 0.54 - red * 0.35);
  place(s, j);
  basStep(s, dt, el, now);
  ronStep(s, dt, el, now);
}

function basStep(s, dt, el, now) {
  const b = s.npc.bas;
  if (!b.active) {
    if (el < BAS.start && !s.things.some(t => t.broken)) return;
    const [x, y] = doorSpot(s);
    appear(s, b, x, y, 'IT\'er Bas: "Wat is hier gebeurd?! Ik ga het maken."');
  }
  b.speed = BAS.speed + b.knocks * 0.15;
  if (downStep(s, b, dt, 'Bas: "Au. Ik meld dit bij Jack."')) { b.work = 0; place(s, b); return; }
  // doel: dichtstbijzijnde kapotte computer
  if (!b.target || !b.target.broken) {
    b.target = null; b.work = 0; let bd = 1e9;
    for (const t of s.things) if (t.broken) { const d = Math.hypot(t.body.position.x - b.x, -t.body.position.z - b.y); if (d < bd) { bd = d; b.target = t; } }
    if (b.target) { const p = b.target.body.position; field(s, p.x, -p.z, b.dist); }
  }
  if (frozen(s)) idlePose(b, dt);
  else if (b.target) {
    const t = b.target, lp = new L.Vec3(); t.body.pointToLocalFrame(new L.Vec3(b.x, t.body.position.y, -b.y), lp);
    const near = Math.hypot(Math.max(0, Math.abs(lp.x) - t.half.x), Math.max(0, Math.abs(lp.z) - t.half.z)) < 0.55;
    if (!near) { walk(s, b, b.dist, t.body.position.x, -t.body.position.z, dt, 0); b.work = 0; }
    else {
      // repareren: armen bewegen, na een paar seconden staat de computer weer recht
      idlePose(b, dt); b.arms[0].rotation.x = -1.2 + Math.sin(now / 80) * 0.3; b.arms[1].rotation.x = 1.2 - Math.sin(now / 70) * 0.3;
      const tp = s.truck.position, h = t.home.p;
      if (b.work === 0) say(s, b, 'Repareren... 🔧');
      b.work += dt;
      if (b.work > BAS.repair && Math.hypot(tp.x - h.x, tp.z - h.z) > 1.4) {
        t.body.position.copy(h); t.body.quaternion.copy(t.home.q); t.body.velocity.set(0, 0, 0); t.body.angularVelocity.set(0, 0, 0);
        t.tipped = false; t.broken = false; t.fall = null; if (t.ledMat) t.ledMat.emissive.setHex(0x112211);
        const loss = Math.min(s.score, KIND[t.kind].tip * 0.5);
        addScore(-loss, t, true, `Bas zet ${t.name} recht`);
        b.fixes++; b.work = 0; b.target = null; play('combo');
      }
    }
  } else {
    // niets te doen: Jack achterna lopen
    const j = s.jack; if (Math.hypot(j.x - b.x, j.y - b.y) > 1.2) { field(s, j.x, j.y, b.dist); walk(s, b, b.dist, j.x, j.y, dt * 0.7); } else idlePose(b, dt);
  }
  if (now > b.nextTalk && b.work === 0 && !frozen(s)) { b.nextTalk = now + 6000 + Math.random() * 4000; say(s, b, BAS.quotes[Math.floor(Math.random() * BAS.quotes.length)]); }
  if (truckGap(s, b) < JACK.r && Math.abs(s.v) >= 1.6) knock(s, b, 4, 1500, 'Bas ligt plat!');
  place(s, b);
}

function ronStep(s, dt, el, now) {
  const r = s.npc.ron;
  if (!r.active) {
    if (el < RON.start) return;
    const [x, y] = doorSpot(s);
    appear(s, r, x, y, 'Beveiliger Ron: "Halt! Niemand gaat hier weg."');
    const T = s.truck; field(s, T.position.x, -T.position.z, r.dist);
  }
  r.speed = RON.speed + (el - RON.start) * 0.01;
  if (downStep(s, r, dt, 'Ron: "Dat ga je bezuren..."')) { place(s, r); return; }
  const T = s.truck, yaw = yawOf(T.quaternion), a = Math.sign(s.v || 1) * 2.2;
  if (frozen(s)) idlePose(r, dt);
  else {
    // Ron loopt naar het punt vóór de wagen: hij verspert je de weg
    if (!walk(s, r, r.dist, T.position.x + Math.cos(yaw) * a, -T.position.z + Math.sin(yaw) * a, dt, 1)) {
      idlePose(r, dt); const want = Math.atan2(-T.position.z - r.y, T.position.x - r.x); r.yaw += Math.atan2(Math.sin(want - r.yaw), Math.cos(want - r.yaw)) * Math.min(1, dt * 6);
      r.arms[0].rotation.x = -1.4; r.arms[1].rotation.x = 1.4; // armen wijd
    }
    if (now > r.nextTalk) { r.nextTalk = now + 4500 + Math.random() * 3000; say(s, r, RON.quotes[Math.floor(Math.random() * RON.quotes.length)]); }
  }
  if (truckGap(s, r) < JACK.r) {
    const v = Math.abs(s.v);
    if (v >= RON.strong) knock(s, r, 4, 2000, 'Ron ligt plat!');
    else if (v >= 1.6) { if (!r.grace) { s.v = -s.v * 0.6; r.grace = 1; s.shake = Math.max(s.shake, 0.15); play('bonk'); say(s, r, 'Ha! Daar heb je meer vaart voor nodig.'); } }
    else if (!r.grace && !frozen(s)) s.jack.caught = 'ron';
  }
  place(s, r);
}

// ---------- geluid (alles ter plekke gesynthetiseerd, geen bestanden) ----------
const SND_KEY = 'ruimte190-sloop-geluid';
const sfx = {ctx: null, on: (() => { try { return localStorage.getItem(SND_KEY) !== 'uit'; } catch (e) { return true; } })(), master: null, noise: null, eng: null, last: {}};

function audioInit() {
  if (!sfx.on) return;
  if (sfx.ctx) { if (sfx.ctx.state === 'suspended') sfx.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const c = sfx.ctx = new AC();
  sfx.master = c.createGain(); sfx.master.gain.value = 0.55; sfx.master.connect(c.destination);
  const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  sfx.noise = buf;
  // elektrische motor van de palletwagen
  const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.value = 50; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0;
  o.connect(f); f.connect(g); g.connect(sfx.master); o.start();
  sfx.eng = {o, f, g};
}

function sNoise(t0, dur, freq, vol, type = 'lowpass') {
  const c = sfx.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = sfx.noise; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(sfx.master); src.start(t0, Math.random() * 0.5); src.stop(t0 + dur);
}
function sTone(t0, dur, f0, f1, vol, type = 'sine') {
  const c = sfx.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(sfx.master); o.start(t0); o.stop(t0 + dur + 0.02);
}

function play(kind, k = 1) {
  if (!sfx.ctx || !sfx.on) return;
  const t = sfx.ctx.currentTime, gap = {bonk: 0.07, doos: 0.05, zap: 0.25, jack: 0.4}[kind] || 0;
  if (gap && t - (sfx.last[kind] || 0) < gap) return;
  sfx.last[kind] = t;
  switch (kind) {
    case 'bonk': sNoise(t, 0.2, 400 + 400 * k, 0.3 * k); sTone(t, 0.16, 150, 55, 0.3 * k); break;
    case 'doos': sNoise(t, 0.12, 900 + 600 * Math.random(), 0.14 * k, 'bandpass'); break;
    case 'crash': sNoise(t, 1.0, 900, 0.55); sNoise(t + 0.04, 0.7, 3200, 0.18, 'highpass'); sTone(t, 0.6, 120, 38, 0.45); for (let i = 1; i < 4; i++) sNoise(t + i * 0.11, 0.15, 2500, 0.12, 'bandpass'); break;
    case 'zap': for (let i = 0; i < 5; i++) sTone(t + i * 0.06, 0.05, 1500 + Math.random() * 2000, 300, 0.09 * k, 'square'); sNoise(t, 0.35, 5000, 0.12 * k, 'highpass'); break;
    case 'jack': { const f0 = 160 + Math.random() * 50; sTone(t, 0.12, f0, f0 * 1.6, 0.16, 'sawtooth'); sTone(t + 0.13, 0.24, f0 * 1.5, f0 * 0.8, 0.16, 'sawtooth'); break; }
    case 'boing': sTone(t, 0.55, 160, 720, 0.28, 'triangle'); sNoise(t, 0.25, 350, 0.35); break;
    case 'sprint': sTone(t, 0.35, 220, 480, 0.13, 'sawtooth'); break;
    case 'tick': sTone(t, 0.08, 1250, 1250, 0.1, 'square'); break;
    case 'sirene': sTone(t, 0.42, 620, 940, 0.1, 'sawtooth'); sTone(t + 0.42, 0.42, 940, 620, 0.1, 'sawtooth'); break;
    case 'combo': sTone(t, 0.08, 880, 880, 0.14, 'triangle'); sTone(t + 0.08, 0.14, 1320, 1320, 0.14, 'triangle'); break;
    case 'pickup': sTone(t, 0.09, 660, 660, 0.15, 'triangle'); sTone(t + 0.08, 0.09, 990, 990, 0.15, 'triangle'); sTone(t + 0.16, 0.18, 1320, 1320, 0.15, 'triangle'); break;
    case 'eind': sTone(t, 0.7, 420, 90, 0.22, 'sawtooth'); break;
  }
}

function engine(s) {
  if (!sfx.eng || !sfx.on) return;
  const v = Math.abs(s.v), t = sfx.ctx.currentTime;
  sfx.eng.o.frequency.setTargetAtTime(45 + v * 42, t, 0.08);
  sfx.eng.f.frequency.setTargetAtTime(300 + v * 260, t, 0.08);
  sfx.eng.g.gain.setTargetAtTime(s.running ? 0.025 + v * 0.02 : 0, t, 0.1);
}

// ---------- effecten: vonken, rook, stof ----------
function fxInit(scene) {
  return {scene, list: [], geo: new L.BoxGeometry(1, 1, 1),
    spark: [0xffe066, 0xffa31a, 0xffffff].map(c => new L.MeshBasicMaterial({color: c}))};
}

function spawn(s, at, kind, n, t) {
  const F = s.fx; if (!F || F.list.length > 260) return;
  let p;
  if (at && at.ri) { const b = at.bi; p = {x: b.position.x + at.ri.x, y: b.position.y + at.ri.y, z: b.position.z + at.ri.z}; }
  else p = at;
  for (let i = 0; i < n; i++) {
    let m, v, life, size;
    if (kind === 'spark') {
      m = new L.Mesh(F.geo, F.spark[i % 3]); size = 0.025 + Math.random() * 0.02; life = 0.4 + Math.random() * 0.5;
      v = {x: (Math.random() - .5) * 5, y: 1 + Math.random() * 3.5, z: (Math.random() - .5) * 5};
    } else {
      const smoke = kind === 'smoke';
      m = new L.Mesh(F.geo, new L.MeshBasicMaterial({color: smoke ? 0x3a3d44 : 0xc9b79a, transparent: true, opacity: 0.5, depthWrite: false}));
      size = smoke ? 0.18 + Math.random() * 0.12 : 0.15 + Math.random() * 0.15; life = smoke ? 1.8 + Math.random() : 0.7 + Math.random() * 0.4;
      v = smoke ? {x: (Math.random() - .5) * 0.3, y: 0.5 + Math.random() * 0.4, z: (Math.random() - .5) * 0.3} : {x: (Math.random() - .5) * 2.4, y: 0.2 + Math.random() * 0.5, z: (Math.random() - .5) * 2.4};
      m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    }
    m.position.set(p.x + (Math.random() - .5) * 0.1, p.y + (Math.random() - .5) * 0.1, p.z + (Math.random() - .5) * 0.1);
    m.scale.setScalar(size);
    F.scene.add(m);
    F.list.push({m, v, life, max: life, size, kind});
  }
}

function fxStep(s, dt, now) {
  const F = s.fx;
  for (let i = F.list.length - 1; i >= 0; i--) {
    const P = F.list[i]; P.life -= dt;
    if (P.life <= 0) { F.scene.remove(P.m); if (P.kind !== 'spark') P.m.material.dispose(); F.list.splice(i, 1); continue; }
    const m = P.m, a = P.life / P.max;
    m.position.x += P.v.x * dt; m.position.y += P.v.y * dt; m.position.z += P.v.z * dt;
    if (P.kind === 'spark') { P.v.y -= 9.8 * dt; if (m.position.y < 0.02) { m.position.y = 0.02; P.v.y *= -0.3; P.v.x *= 0.6; P.v.z *= 0.6; } m.scale.setScalar(P.size * (0.4 + a)); }
    else { m.scale.setScalar(P.size * (1 + (1 - a) * (P.kind === 'smoke' ? 3.5 : 2))); m.material.opacity = 0.5 * a; P.v.x *= 1 - dt * 1.5; P.v.z *= 1 - dt * 1.5; m.rotation.y += dt; }
  }
  // kapotte computers blijven roken en vonken
  for (const t of s.things) {
    if (!t.broken) continue;
    const top = new L.Vec3(); t.body.pointToWorldFrame(new L.Vec3(0, t.half.y * 0.7, 0), top);
    if (now > t.smokeT) { t.smokeT = now + 140; spawn(s, top, 'smoke', 1); }
    if (now > t.sparkT) { t.sparkT = now + 500 + Math.random() * 1100; spawn(s, top, 'spark', 10); if (Math.random() < 0.5) play('zap', 0.6); }
    if (t.ledMat) t.ledMat.emissive.setHex(Math.sin(now / 90) > 0 ? 0x661010 : 0x110000);
  }
}

function onTip(s, t) {
  const p = t.body.position;
  play('crash'); s.shake = Math.max(s.shake, t.kind === 'rack' ? 0.4 : 0.28);
  spawn(s, {x: p.x, y: 0.1, z: p.z}, 'dust', 14);
  if (t.kind === 'rack') { play('zap'); t.broken = true; t.smokeT = 0; t.sparkT = 0; spawn(s, {x: p.x, y: p.y + 0.5, z: p.z}, 'spark', 30); }
  if (t.kind === 'shelf' || t.kind === 'shelf2') {
    // dozen vliegen eraf
    for (const b of s.things) {
      if (b.kind !== 'box') continue;
      const dx = b.body.position.x - p.x, dz = b.body.position.z - p.z;
      if (dx * dx + dz * dz > 6.5 || b.body.position.y < 0.5) continue;
      b.body.wakeUp();
      b.body.applyImpulse(new L.Vec3((Math.random() - .5) * 3 * b.body.mass, (1 + Math.random() * 2) * b.body.mass, (Math.random() - .5) * 3 * b.body.mass), new L.Vec3(0.05, 0.05, 0));
    }
  }
}

function comboUp(s) {
  s.combo = Math.min(9, s.combo + 1); s.comboT = performance.now() + 10000;
  s.bestCombo = Math.max(s.bestCombo || 1, s.combo);
  if (s.combo > 1) { ui.cp.hidden = false; ui.cEl.textContent = '×' + s.combo; play('combo'); }
}

// ---------- muren tussen camera en wagen vervagen ----------
function segX(p1, p2, a, b) {
  const d = (p2[0] - p1[0]) * (b[1] - a[1]) - (p2[1] - p1[1]) * (b[0] - a[0]); if (Math.abs(d) < 1e-9) return false;
  const u = ((a[0] - p1[0]) * (b[1] - a[1]) - (a[1] - p1[1]) * (b[0] - a[0])) / d, w = ((a[0] - p1[0]) * (p2[1] - p1[1]) - (a[1] - p1[1]) * (p2[0] - p1[0])) / d;
  return u > 0 && u < 1 && w > -0.05 && w < 1.05;
}
function fadeWalls(s, dt) {
  const c = [s.cam.position.x, -s.cam.position.z], T = s.truck, tp = [T.position.x, -T.position.z];
  const yaw = yawOf(T.quaternion), ahead = [tp[0] + Math.cos(yaw) * 1.4, tp[1] + Math.sin(yaw) * 1.4];
  for (const w of s.walls) {
    const block = !ui.top && (segX(c, tp, w.a, w.b) || segX(c, ahead, w.a, w.b));
    w.f += ((block ? 0.08 : 1) - w.f) * Math.min(1, dt * 8);
    w.mats.forEach((m, i) => { m.opacity = w.base[i] * (i === 1 ? Math.max(0.15, w.f) : w.f); });
  }
}

// ---------- HUD voor Jack: uithouding en pijl als hij buiten beeld is ----------
function jackHud(s) {
  const j = s.jack;
  if (!s.running || !j.active) { ui.ja.hidden = true; return; }
  ui.js.textContent = j.down > 0 ? 'ligt plat' : j.mode === 'sprint' ? 'SPRINT!' : j.mode === 'moe' ? 'buiten adem' : 'loopt';
  ui.jb.style.width = Math.round((j.down > 0 ? 0 : j.stam) * 100) + '%';
  ui.jb.style.background = j.mode === 'sprint' ? '#ff5c8d' : j.mode === 'moe' ? '#7a8199' : '#ffd166';
  ui.jp.classList.toggle('warn', j.mode === 'sprint' && j.down <= 0);
  const p = new L.Vector3(j.x, 1.1, -j.y).project(s.cam), behind = p.z > 1;
  let x = behind ? -p.x : p.x, y = behind ? -p.y : p.y;
  const off = behind || Math.abs(x) > 0.92 || Math.abs(y) > 0.92;
  if (!off || j.down > 0) { ui.ja.hidden = true; return; }
  const k = 0.86 / Math.max(Math.abs(x), Math.abs(y), 1e-3); x *= k; y *= k;
  const W2 = ui.root.clientWidth / 2, H2 = ui.root.clientHeight / 2;
  ui.ja.hidden = false;
  ui.ja.style.left = (W2 + x * W2) + 'px'; ui.ja.style.top = (H2 - y * H2) + 'px';
  ui.jah.setAttribute('transform', `rotate(${Math.atan2(x, y) * 180 / Math.PI} 27 27)`);
  const d = Math.hypot(s.truck.position.x - j.x, -s.truck.position.z - j.y);
  ui.ja.classList.toggle('close', d < 3);
}

// ---------- power-ups ----------
const PUPS = {
  tijd:  {label: '+10s',  col: '#22a35a', text: '+10 seconden!'},
  turbo: {label: 'TURBO', col: '#e0a000', text: 'Mega-turbo!', dur: 6},
  sloop: {label: 'SLOOP', col: '#c8102e', text: 'Sloopwagen!', dur: 8},
  koffie:{label: 'KOFFIE', col: '#7a4a24', text: 'Koffiepauze! Iedereen staat 5 s stil.'}
};
const pupTex = {};
function pupMesh(kind) {
  const P = PUPS[kind];
  if (!pupTex[kind]) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = P.col; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(6, 6, 116, 116);
    g.fillStyle = '#fff'; g.font = `bold ${P.label.length > 4 ? 26 : 38}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.label, 64, 66);
    pupTex[kind] = new L.CanvasTexture(c); pupTex[kind].colorSpace = L.SRGBColorSpace;
  }
  const grp = new L.Group();
  const cube = new L.Mesh(new L.BoxGeometry(0.34, 0.34, 0.34), new L.MeshBasicMaterial({map: pupTex[kind]}));
  cube.position.y = 0.45; grp.add(cube);
  const ring = new L.Mesh(new L.CylinderGeometry(0.38, 0.38, 0.015, 28), new L.MeshBasicMaterial({color: P.col, transparent: true, opacity: 0.55, depthWrite: false}));
  ring.position.y = 0.01; grp.add(ring);
  return {grp, cube, ring};
}

function pupStep(s, dt, now) {
  const el = GAME_TIME - s.time, G = s.jack.grid, T = s.truck;
  // nieuwe power-up neerleggen
  if (el > s.nextPup && s.pups.length < 2) {
    s.nextPup = el + 7 + Math.random() * 3;
    const kinds = Object.keys(PUPS), kind = kinds[Math.floor(Math.random() * kinds.length)];
    for (let tries = 0; tries < 60; tries++) {
      const k = Math.floor(Math.random() * G.stat.length); if (!G.free[k]) continue;
      const i = k % G.nx, x = G.x0 + (i + .5) * G.c, y = G.y0 + ((k - i) / G.nx + .5) * G.c;
      if (Math.hypot(x - T.position.x, y + T.position.z) < 2.2) continue;
      const m = pupMesh(kind); m.grp.position.set(x, 0, -y); s.scene.add(m.grp);
      s.pups.push({kind, x, y, m, until: el + 12});
      break;
    }
  }
  for (let i = s.pups.length - 1; i >= 0; i--) {
    const p = s.pups[i];
    p.m.cube.rotation.y += dt * 2.2; p.m.cube.position.y = 0.45 + Math.sin(now / 250 + i) * 0.06;
    const left = p.until - el; p.m.grp.visible = left > 3 || Math.sin(now / 80) > 0; // knippert als hij bijna weg is
    const lp = new L.Vec3(); T.pointToLocalFrame(new L.Vec3(p.x, 0.2, -p.y), lp);
    const gap = Math.hypot(Math.max(0, Math.abs(lp.x - 0.05) - 0.85), Math.max(0, Math.abs(lp.z) - 0.4));
    if (gap < 0.3) { collect(s, p.kind, now); }
    if (gap < 0.3 || left <= 0) { s.scene.remove(p.m.grp); p.m.cube.material.dispose(); p.m.ring.material.dispose(); s.pups.splice(i, 1); }
  }
  // actieve power-up
  if (s.power && now > s.power.until) { s.power = null; ui.pp.hidden = true; }
  if (s.power) ui.pw.textContent = `${PUPS[s.power.kind].label} ${Math.ceil((s.power.until - now) / 1000)}s`;
  else if (now < (s.freezeUntil || 0)) { ui.pp.hidden = false; ui.pw.textContent = `KOFFIE ${Math.ceil((s.freezeUntil - now) / 1000)}s`; }
  else if (!ui.pp.hidden && !s.power) ui.pp.hidden = true;
  // sloopwagen: stalen ram voor op de pallet
  if (!s.ram) {
    s.ram = new L.Mesh(new L.BoxGeometry(0.16, 0.5, 0.86), new L.MeshStandardMaterial({color: 0x9aa3b5, metalness: 0.8, roughness: 0.3, emissive: 0x330000}));
    s.ram.position.set(0.88, 0.35, 0); s.truckMesh.add(s.ram);
  }
  s.ram.visible = !!(s.power && s.power.kind === 'sloop');
}

function collect(s, kind, now) {
  const P = PUPS[kind], T = s.truck;
  play('pickup');
  if (kind === 'tijd') s.time += 10;
  else if (kind === 'koffie') {
    s.freezeUntil = now + 5000;
    for (const n of [s.jack, s.npc.bas, s.npc.ron]) if (n.active && n.down <= 0) say(s, n, '☕ Koffiepauze!');
  } else { s.power = {kind, until: now + P.dur * 1000}; ui.pp.hidden = false; }
  const v = new L.Vector3(T.position.x, 1.2, T.position.z).project(s.cam);
  const el = document.createElement('div'); el.className = 'pop pu'; el.textContent = P.text;
  el.style.left = ((v.x + 1) / 2 * ui.root.clientWidth) + 'px'; el.style.top = ((1 - v.y) / 2 * ui.root.clientHeight) + 'px';
  ui.pops.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = 'translate(-50%,-200%)'; el.style.opacity = '0'; });
  setTimeout(() => el.remove(), 1300);
}

// ---------- top 10 (per browser bewaard) ----------
const TOP_KEY = 'ruimte190-sloop-top10', NAME_KEY = 'ruimte190-sloop-naam';
function topList() { try { const a = JSON.parse(localStorage.getItem(TOP_KEY) || '[]'); return Array.isArray(a) ? a.filter(e => e && typeof e.n === 'string' && isFinite(e.s)).slice(0, 10) : []; } catch (e) { return []; } }
function topSave(a) { try { localStorage.setItem(TOP_KEY, JSON.stringify(a.slice(0, 10))); } catch (e) {} }

function renderTop(box, max = 10, meIdx = -1) {
  if (!box) return;
  box.textContent = ''; box.className = 'top';
  const list = topList().slice(0, max);
  if (!list.length) return;
  const h = document.createElement('h3'); h.textContent = max < 10 ? 'Top 5' : 'Top 10'; box.appendChild(h);
  const tb = document.createElement('table');
  list.forEach((e, i) => {
    const tr = tb.insertRow(); if (i === meIdx) tr.className = 'me';
    const d = new Date(e.d);
    [`${i + 1}.`, e.n, eur(e.s), isNaN(d) ? '' : `${d.getDate()}-${d.getMonth() + 1}`].forEach(t => { tr.insertCell().textContent = t; });
  });
  box.appendChild(tb);
  if (max === 10) {
    const w = document.createElement('button'); w.type = 'button'; w.className = 'wis'; w.textContent = 'Lijst wissen';
    w.onclick = () => { if (confirm('De top 10 op dit apparaat wissen?')) { topSave([]); renderTop(box, max); } };
    box.appendChild(w);
  }
}

function topCard(s) {
  const box = ui.card.querySelector('[data-top]'); if (!box) return;
  const list = topList(), score = Math.round(s.score);
  const fits = score > 0 && (list.length < 10 || score > list[list.length - 1].s);
  renderTop(box, 10);
  if (!fits) return;
  const f = document.createElement('form');
  const inp = document.createElement('input'); inp.maxLength = 20; inp.placeholder = 'Jouw naam'; inp.setAttribute('aria-label', 'Naam voor de top 10');
  try { inp.value = localStorage.getItem(NAME_KEY) || ''; } catch (e) {}
  const b = document.createElement('button'); b.type = 'submit'; b.textContent = 'Zet in top 10';
  f.append(inp, b);
  const lab = document.createElement('p'); lab.textContent = 'Je staat in de top 10! Vul je naam in:';
  box.prepend(lab, f);
  f.onsubmit = e => {
    e.preventDefault();
    const n = inp.value.trim().slice(0, 20) || 'Anoniem';
    try { localStorage.setItem(NAME_KEY, n); } catch (er) {}
    const entry = {n, s: score, d: new Date().toISOString(), j: s.jack.knocks};
    const a = topList(); a.push(entry); a.sort((x, y) => y.s - x.s); topSave(a);
    renderTop(box, 10, a.indexOf(entry));
    ui.card.querySelector('button.main').focus();
  };
  setTimeout(() => inp.focus(), 50);
}
