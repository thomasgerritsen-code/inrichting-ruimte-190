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
    #sloop .pop.talk{background:#fff;color:#c8102e;text-shadow:none;font-size:15px;padding:5px 10px;border-radius:12px;box-shadow:0 2px 8px #0008;transition:transform 2s ease-out,opacity 2s ease-in}
    #sloop .pad{position:absolute;bottom:14px;right:14px;display:grid;grid-template-areas:". u ." "l d r";gap:8px}
    #sloop .pad2{position:absolute;bottom:14px;left:14px}
    #sloop .pad button,#sloop .pad2 button{width:68px;height:60px;font-size:24px;touch-action:none;padding:0}
    #sloop .pad button.on,#sloop .pad2 button.on{background:#e0115f}
    @media (hover:hover) and (pointer:fine){#sloop .pad,#sloop .pad2{opacity:.55}}
  </style>
  <canvas aria-label="3D-sloopspel in ruimte 1.90"></canvas>
  <div class="pops"></div>
  <div class="hud"><div class="pill"><small>Schade</small><span data-s>€ 0</span></div><div class="pill"><small>Tijd</small><span data-t>1:00</span></div><div class="pill"><small>Record</small><span data-r>€ 0</span></div></div>
  <div class="tr"><button type="button" data-view>Bovenaanzicht</button><button type="button" data-restart>Opnieuw</button><button type="button" data-close>Sluiten</button></div>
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
  const u = {root, canvas: q('canvas'), pops: q('.pops'), sEl: q('[data-s]'), tEl: q('[data-t]'), rEl: q('[data-r]'), card: q('[data-card]'), keys: {}};
  q('[data-close]').onclick = close;
  q('[data-restart]').onclick = () => startGame();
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
    if (e.key === 'Escape') { close(); return; }
    if (e.code === 'KeyV') { q('[data-view]').click(); return; }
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
    <p><b>Pas op voor manager Jack.</b> Hij komt je halen. Ontwijk hem, of rij hem met vaart omver (turbo!). Rij je te langzaam tegen hem aan, dan heeft hij je te pakken en is het spel voorbij.</p>
    <div class="keys"><span><kbd>↑</kbd> <kbd>↓</kbd></span><span>vooruit (vorken voorop) en achteruit</span><span><kbd>←</kbd> <kbd>→</kbd></span><span>sturen</span><span><kbd>Shift</kbd> / <kbd>spatie</kbd></span><span>turbo</span><span><kbd>V</kbd></span><span>bovenaanzicht</span><span><kbd>Esc</kbd></span><span>stoppen</span></div>
    <p style="font-size:13px;opacity:.7">De kasten staan zoals in je huidige indeling. Alleen voor de grap: echte schade raden we af.</p>`, 'Start', () => startGame());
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
  const wallMat = new L.MeshStandardMaterial({color: 0xe8ecf5, transparent: true, opacity: 0.28, roughness: 0.8, depthWrite: false});
  const edgeMat = new L.LineBasicMaterial({color: 0xffffff});
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = uy, ny = -ux, t = 0.2;
    const mx = (a[0] + b[0]) / 2 + nx * t / 2, my = (a[1] + b[1]) / 2 + ny * t / 2, ang = Math.atan2(uy, ux);
    const geo = new L.BoxGeometry(len + t, H_WALL, t);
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
      if (it.t === 'vl') { // vlinderdeuren
        const line = new L.Mesh(new L.BoxGeometry(0.01, h - 0.1, 0.005), new L.MeshBasicMaterial({color: 0x1a2a5a}));
        line.position.set(0, 0, -(d / 2 + 0.003)); grp.add(line);
      }
      add(body, grp, it.t, it.name).half = new L.Vec3(w / 2, h / 2, d / 2);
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

  const jack = buildJack(scene, plan);
  state = {jack, scene, cam, world, things, truck, truckMesh: tg, v: 0, steer: 0, score: 0, time: GAME_TIME, running: false, ended: false, last: 0, camPos: null, center: W(cx, cy), span};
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
  state.running = true;
  state.startAt = performance.now();
  ui.sEl.textContent = eur(0);
  ui.rEl.textContent = eur(record());
  loop();
}

// ---------- schade ----------
function hit(t, e) {
  const s = state; if (!s || !s.running || performance.now() - s.startAt < 600) return;
  const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
  if (v < 0.9) return;
  const now = performance.now(); if (now < t.cd) return;
  t.cd = now + 250;
  if (e.body === s.truck && t.kind !== 'box' && Math.abs(s.v) > 1.8 && !t.tipped) {
    // arcade: een harde klap geeft de kast een duw hoog tegen de bovenkant, zodat hij kan omvallen
    const yaw = yawOf(s.truck.quaternion), sg = Math.sign(s.v), f = t.body.mass * Math.abs(s.v) * 0.9;
    const top = new L.Vec3(0, 0.9, 0); // relatief t.o.v. het zwaartepunt
    // kies een valrichting die niet tegen een muur aan ligt
    const fx = Math.cos(yaw) * sg, fz = -Math.sin(yaw) * sg, G = s.jack.grid, B = t.body;
    let best = null, bd = -0.3;
    for (const [ax, az] of (t.kind === 'rack' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 1], [0, -1]])) {
      const w = new L.Vec3(); B.vectorToWorldFrame(new L.Vec3(ax, 0, az), w);
      const hl = Math.hypot(w.x, w.z); if (hl < 0.5) continue;
      const ux = w.x / hl, uz = w.z / hl, px = B.position.x + ux * 1.3, py = -(B.position.z + uz * 1.3);
      const ci = Math.floor((px - G.x0) / G.c), cj = Math.floor((py - G.y0) / G.c);
      if (ci < 0 || cj < 0 || ci >= G.nx || cj >= G.ny || !G.stat[cj * G.nx + ci]) continue;
      const d = ux * fx + uz * fz; if (d > bd) { bd = d; best = [ux, uz]; }
    }
    const [dx, dz] = best || [fx, fz];
    (s.kicks || (s.kicks = [])).push([t.body, new L.Vec3(dx * f, 0, dz * f), top]);
    s.v *= 0.35; // de wagen stuit terug
  }
  const K = KIND[t.kind], dmg = K.val * (v - 0.6) * (t.kind === 'box' ? 1 : 1.5);
  addScore(dmg, t, false);
}

function addScore(dmg, t, big, label, talk) {
  const s = state;
  s.score += dmg;
  ui.sEl.textContent = eur(s.score);
  const p = t.body.position, v = new L.Vector3(p.x, p.y + 0.6, p.z).project(s.cam);
  if (v.z > 1) return;
  const el = document.createElement('div');
  el.className = 'pop' + (big ? ' big' : '');
  el.textContent = talk ? label : (label ? label + ' ' : '') + '+' + eur(dmg);
  if (talk) el.classList.add('talk');
  el.style.left = ((v.x + 1) / 2 * ui.root.clientWidth) + 'px';
  el.style.top = ((1 - v.y) / 2 * ui.root.clientHeight) + 'px';
  ui.pops.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = 'translate(-50%,-160%)'; el.style.opacity = '0'; });
  setTimeout(() => el.remove(), talk ? 2100 : 1200);
}

function endGame(reason) {
  const s = state; s.running = false; s.ended = true;
  ui.keys = {};
  ui.root.querySelectorAll('[data-k]').forEach(b => b.classList.remove('on'));
  const old = record(), isRec = s.score > old;
  if (isRec) { try { localStorage.setItem(REC_KEY, String(Math.round(s.score))); } catch (e) {} }
  ui.rEl.textContent = eur(Math.max(old, s.score));
  const tipped = s.things.filter(t => t.tipped && t.kind !== 'box').length;
  const jk = s.jack.knocks ? ` Jack ${s.jack.knocks}× platgereden.` : '';
  card(`<h2>${reason === 'jack' ? 'Betrapt door Jack!' : 'Tijd om!'}</h2><div class="big">${eur(s.score)}</div>
    ${reason === 'jack' ? '<p>Manager Jack heeft je te pakken: <i>"Dit gaat van je loon af!"</i></p>' : ''}
    <p>${tipped ? `${tipped} ${tipped === 1 ? 'kast' : 'kasten'} omvergereden.` : 'Geen enkele kast omver. Meer gas!'}${jk} ${isRec ? '<b>Nieuw record!</b>' : `Record: ${eur(old)}.`}</p>`, 'Nog een keer', () => startGame());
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
      drive(s, dt);
      jackStep(s, dt);
    }
    s.world.step(1 / 60, dt, 4);
    { // wagen nooit door de muur
      const T = s.truck, G = s.jack.grid, ci = Math.floor((T.position.x - G.x0) / G.c), cj = Math.floor((-T.position.z - G.y0) / G.c);
      const ok = ci >= 0 && cj >= 0 && ci < G.nx && cj < G.ny && G.stat[cj * G.nx + ci];
      if (ok) s.lastOk = [T.position.x, T.position.z];
      else if (s.lastOk) { T.position.x = s.lastOk[0]; T.position.z = s.lastOk[1]; T.velocity.set(0, 0, 0); s.v = 0; }
    }
    if (s.kicks) { for (const [b, imp, at] of s.kicks) { b.wakeUp(); b.applyImpulse(imp, at); } s.kicks = null; }
    // omgevallen kasten
    if (s.running) for (const t of s.things) {
      if (t.tipped || t.kind === 'box') continue;
      const up = new L.Vec3(); t.body.quaternion.vmult(new L.Vec3(0, 1, 0), up);
      if (up.y < 0.8) { t.tipped = true; addScore(KIND[t.kind].tip, t, true, t.kind === 'rack' ? 'Computer omver!' : 'Omver!'); }
    }
    for (const t of s.things) { t.mesh.position.copy(t.body.position); t.mesh.quaternion.copy(t.body.quaternion); }
    s.truckMesh.position.copy(s.truck.position); s.truckMesh.quaternion.copy(s.truck.quaternion);
    camera(s, dt);
    ui.renderer.render(s.scene, s.cam);
    if (s.running && s.jack.caught) endGame('jack');
    else if (s.running && s.time <= 0) endGame();
    ui.raf = requestAnimationFrame(step);
  };
  ui.raf = requestAnimationFrame(step);
}

function yawOf(q) { return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z)); }

function drive(s, dt) {
  const k = ui.keys, T = s.truck;
  const vmax = k.boost ? 4.2 : 2.4, acc = k.boost ? 6 : 4;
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
    pos = new L.Vector3(T.position.x - fx * 3.4, 3.3, T.position.z - fz * 3.4);
    look = new L.Vector3(T.position.x + fx * 1.6, 0.4, T.position.z + fz * 1.6);
  }
  if (!s.camPos) { s.camPos = pos.clone(); s.look = look.clone(); }
  const a = Math.min(1, dt * 4);
  s.camPos.lerp(pos, a); s.look.lerp(look, a);
  s.cam.position.copy(s.camPos); s.cam.lookAt(s.look);
}

// ---------- manager Jack ----------
const JACK = {r: 0.25, cell: 0.15, start: 4, speed: 1.15, quotes: ['Wat doe je nou?!', 'STOP!', 'Dat gaat van je loon af!', 'Mijn computers!!', 'Kom hier!', 'Wie heeft jou een palletwagen gegeven?!', 'Ik bel de baas!']};

function buildJack(scene, plan) {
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
  // poppetje
  const g = new L.Group(), inner = new L.Group(); g.add(inner);
  const M = col => new L.MeshStandardMaterial({color: col, roughness: 0.7});
  const box = (w, h, d, col, x, y, z, par = inner) => { const m = new L.Mesh(new L.BoxGeometry(w, h, d), M(col)); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; };
  const legs = [-1, 1].map(sd => { const p = new L.Group(); p.position.set(0, 0.85, sd * 0.1); inner.add(p); box(0.14, 0.85, 0.15, 0x2a2f45, 0, -0.42, 0, p); box(0.24, 0.07, 0.14, 0x111111, 0.05, -0.83, 0, p); return p; });
  box(0.26, 0.6, 0.46, 0xf2f2f2, 0, 1.15, 0);              // overhemd
  box(0.02, 0.4, 0.07, 0xd0102a, 0.135, 1.2, 0);            // stropdas
  const arms = [-1, 1].map(sd => { const p = new L.Group(); p.position.set(0, 1.42, sd * 0.29); inner.add(p); box(0.12, 0.6, 0.12, 0xf2f2f2, 0, -0.28, 0, p); box(0.1, 0.1, 0.1, 0xe9b48a, 0, -0.62, 0, p); return p; });
  const head = box(0.26, 0.28, 0.24, 0xe9b48a, 0, 1.6, 0);
  box(0.28, 0.07, 0.26, 0x3a2a1a, -0.01, 1.76, 0);          // haar
  for (const sd of [-1, 1]) { const b = box(0.02, 0.025, 0.09, 0x111111, 0.135, 1.68, sd * 0.06); b.rotation.x = sd * 0.5; box(0.02, 0.03, 0.03, 0x111111, 0.135, 1.63, sd * 0.06); }
  box(0.02, 0.03, 0.1, 0x6a1010, 0.135, 1.52, 0);           // boze mond
  // naambordje
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const cx = cv.getContext('2d'); cx.fillStyle = '#d0102a'; cx.fillRect(0, 0, 256, 64); cx.fillStyle = '#fff'; cx.font = 'bold 34px system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('MANAGER JACK', 128, 34);
  const tex = new L.CanvasTexture(cv); tex.colorSpace = L.SRGBColorSpace;
  const tag = new L.Mesh(new L.PlaneGeometry(0.7, 0.175), new L.MeshBasicMaterial({map: tex, transparent: true, depthTest: false}));
  tag.renderOrder = 10; tag.visible = false;
  g.visible = false; scene.add(g, tag);
  return {g, inner, legs, arms, head, tag, grid: {x0, y0, nx, ny, c, stat, free: stat.slice(), dist: new Int32Array(nx * ny)}, x: 0, y: 0, yaw: 0, active: false, down: 0, knocks: 0, speed: JACK.speed, phase: 0, nextPath: 0, nextTalk: 0, caught: false, mood: 0};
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

function jackField(s, tx, ty) {
  // afstandsveld vanaf de palletwagen (BFS)
  const G = s.jack.grid, D = G.dist; D.fill(-1);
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

function jackSay(s, text, big) {
  const j = s.jack;
  addScore(0, {body: {position: {x: j.x, y: 1.5, z: -j.y}}}, big, text, true);
}

function jackStep(s, dt) {
  const j = s.jack, T = s.truck, el = GAME_TIME - s.time, now = performance.now();
  const tx = T.position.x, ty = -T.position.z;
  if (now > j.nextPath) { jackFree(s); jackField(s, tx, ty); j.nextPath = now + 300; }
  const G = j.grid, D = G.dist;
  if (!j.active) {
    if (el < JACK.start) return;
    // verschijnt zo ver mogelijk van de wagen
    let best = -1, bk = -1; for (let k = 0; k < D.length; k++) if (D[k] > best) { best = D[k]; bk = k; }
    if (bk < 0) return;
    const i = bk % G.nx; j.x = G.x0 + (i + .5) * G.c; j.y = G.y0 + ((bk - i) / G.nx + .5) * G.c;
    j.active = true; j.g.visible = true; j.tag.visible = true; j.nextTalk = now + 1500;
    jackSay(s, 'Manager Jack: "HEE! Wat gebeurt hier?!"', true);
  }
  j.speed = JACK.speed + el * 0.008 + j.knocks * 0.25;
  if (j.down > 0) {
    j.down -= dt;
    j.inner.rotation.z = Math.min(j.inner.rotation.z + dt * 8, Math.PI / 2);
    if (j.down <= 0) { j.down = 0; j.grace = 1; j.nextTalk = now + 800; jackSay(s, 'Jack: "NU ben ik pas echt boos!"'); }
  } else {
    j.inner.rotation.z = Math.max(0, j.inner.rotation.z - dt * 4);
    // volgende stap: buurcel met de kleinste afstand tot de wagen
    const i = Math.floor((j.x - G.x0) / G.c), jj = Math.floor((j.y - G.y0) / G.c);
    let gx = tx, gy = ty;
    if (i >= 0 && jj >= 0 && i < G.nx && jj < G.ny) {
      let bd = 1e9, bx = 0, by = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = jj + dj; if (a < 0 || b < 0 || a >= G.nx || b >= G.ny) continue;
        const d = D[b * G.nx + a]; if (d >= 0 && d < bd) { bd = d; bx = a; by = b; }
      }
      if (bd < 1e9 && bd > 2) { gx = G.x0 + (bx + .5) * G.c; gy = G.y0 + (by + .5) * G.c; }
    }
    const dx = gx - j.x, dy = gy - j.y, L2 = Math.hypot(dx, dy);
    if (L2 > 0.01) {
      const st = Math.min(L2, j.speed * dt);
      j.x += dx / L2 * st; j.y += dy / L2 * st;
      const want = Math.atan2(dy, dx); let dyaw = want - j.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); j.yaw += dyaw * Math.min(1, dt * 10);
    }
    j.phase += dt * j.speed * 6;
    j.legs[0].rotation.z = Math.sin(j.phase) * 0.6; j.legs[1].rotation.z = -Math.sin(j.phase) * 0.6;
    j.arms[0].rotation.z = -Math.sin(j.phase) * 0.5 + 0.2; j.arms[1].rotation.z = Math.sin(j.phase) * 0.5 + 0.2;
    j.arms[0].rotation.x = -0.6 - Math.abs(Math.sin(j.phase * 2)) * 0.4; // zwaaien van woede
    if (now > j.nextTalk) { j.nextTalk = now + 3500 + Math.random() * 2500; jackSay(s, JACK.quotes[Math.floor(Math.random() * JACK.quotes.length)]); }
    j.grace = Math.max(0, (j.grace || 0) - dt);
    // botsing met de palletwagen
    const lp = new L.Vec3(); T.pointToLocalFrame(new L.Vec3(j.x, 0.2, -j.y), lp);
    const ox = Math.max(0, Math.abs(lp.x - 0.05) - 0.85), oz = Math.max(0, Math.abs(lp.z) - 0.4);
    if (Math.hypot(ox, oz) < JACK.r) {
      if (Math.abs(s.v) >= 1.6) {
        j.knocks++; j.down = 3.5;
        const yaw = yawOf(T.quaternion), sg = Math.sign(s.v), nx = j.x + Math.cos(yaw) * 0.7 * sg, ny = j.y + Math.sin(yaw) * 0.7 * sg;
        const ci = Math.floor((nx - G.x0) / G.c), cj = Math.floor((ny - G.y0) / G.c);
        if (ci >= 0 && cj >= 0 && ci < G.nx && cj < G.ny && G.stat[cj * G.nx + ci]) { j.x = nx; j.y = ny; }
        j.yaw = yaw + Math.PI;
        addScore(1000 * j.knocks, {body: {position: {x: j.x, y: 1, z: -j.y}}}, true, 'Jack ligt plat!');
        s.v *= 0.5;
      } else if (!j.grace) j.caught = true;
    }
  }
  const red = Math.min(1, j.knocks * 0.3 + el / GAME_TIME * 0.4);
  j.head.material.color.setRGB(0.91, 0.71 - red * 0.4, 0.54 - red * 0.35);
  j.g.position.set(j.x, 0, -j.y); j.g.rotation.y = j.yaw;
  j.tag.position.set(j.x, j.down > 0 ? 0.7 : 2.05, -j.y); j.tag.quaternion.copy(s.cam.quaternion);
}
