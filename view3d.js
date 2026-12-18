// 3D-weergave van de indeling van ruimte 1.90 (los van het spel).
// Plattegrond (x, y) wordt 3D (x, hoogte, -y). Alles in meters.
// Lokale assen van een kast: x = breedte, z = diepte; de voorkant (looppad) ligt aan de -z kant.
import * as L from './lib/game-libs.js';

const W = (x, y, h = 0) => new L.Vector3(x, h, -y);
const H_KEY = 'ruimte190-3d-instellingen';
const DEF = {wall: 2.6, rack: 2.0, shelf: 2.0, vl: 1.95, beam1: 1.0, levels: 3, walls: true, names: true, zones: true, dims: false};
const COL = {rack: 0x1d1f27, upright: 0x2f5fb3, beam: 0xf07c1b, deck: 0xc9ccd3, vl: 0x3b6fd8, pw: 0xe0115f};
const TYPE = {rack: 'Stellingkast computers', shelf: 'Stelling', shelf2: 'Stelling (twee aan elkaar)', vl: 'Vlinderkast', pw: 'Palletwagen met europallet'};

let ui = null, st = null, plan = null, returnFocus = null;

function settings() {
  try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(H_KEY) || '{}')); } catch (e) { return Object.assign({}, DEF); }
}
function saveSettings(o) { try { localStorage.setItem(H_KEY, JSON.stringify(o)); } catch (e) {} }

export function open(p) {
  plan = p;
  returnFocus = document.activeElement;
  if (!ui) ui = buildUI();
  ui.root.hidden = false;
  document.body.style.overflow = 'hidden';
  ui.set = settings();
  syncPanel();
  build();
  resize();
  view('schuin', true);
  loop();
  ui.closeBtn.focus();
}

function close() {
  ui.root.hidden = true;
  document.body.style.overflow = '';
  cancelAnimationFrame(ui.raf);
  if (returnFocus && returnFocus.focus) returnFocus.focus();
}

// ---------- UI ----------
function buildUI() {
  const root = document.createElement('div');
  root.id = 'v3d';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', '3D-weergave van de indeling');
  root.innerHTML = `
  <style>
    #v3d{position:fixed;inset:0;z-index:1000;background:#dfe4ec;color:#1b2333;font-family:"Red Hat Text",system-ui,sans-serif}
    #v3d canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}
    #v3d canvas:active{cursor:grabbing}
    #v3d [hidden]{display:none!important}
    #v3d .bar{position:absolute;top:10px;left:10px;right:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start;pointer-events:none}
    #v3d .bar>*{pointer-events:auto}
    #v3d .ttl{background:rgba(255,255,255,.92);border-radius:10px;padding:8px 12px;box-shadow:0 1px 4px #0002;margin-right:auto}
    #v3d .ttl b{display:block;font:700 17px "Red Hat Display",system-ui,sans-serif}
    #v3d .ttl small{color:#5a6478;font-size:12.5px}
    #v3d button{font:600 14px "Red Hat Text",system-ui,sans-serif;min-height:40px;padding:0 13px;border-radius:8px;border:1px solid #b9c1d0;background:#fff;color:#1b2333;cursor:pointer}
    #v3d button:hover{background:#f1f4f9}
    #v3d button[aria-pressed="true"]{background:#1b2333;color:#fff;border-color:#1b2333}
    #v3d button.x{background:#e0115f;border-color:#e0115f;color:#fff}
    #v3d .views{display:flex;gap:6px;flex-wrap:wrap;background:rgba(255,255,255,.92);border-radius:10px;padding:6px;box-shadow:0 1px 4px #0002}
    #v3d .panel{position:absolute;right:10px;top:74px;width:250px;max-height:calc(100% - 90px);overflow:auto;background:rgba(255,255,255,.95);border-radius:10px;padding:10px 12px;box-shadow:0 1px 6px #0003;font-size:14px}
    #v3d .panel h3{font:700 14px "Red Hat Display",system-ui,sans-serif;margin:8px 0 6px}
    #v3d .panel label{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:36px;cursor:pointer}
    #v3d .panel input[type=checkbox]{width:20px;height:20px}
    #v3d .panel input[type=number]{width:72px;min-height:34px;font:14px system-ui,sans-serif;padding:0 6px;border:1px solid #b9c1d0;border-radius:6px}
    #v3d .panel small{display:block;color:#5a6478;font-size:12px;line-height:1.35}
    #v3d .legend{display:grid;grid-template-columns:16px 1fr;gap:4px 8px;align-items:center;margin-top:4px;font-size:13px}
    #v3d .legend i{width:14px;height:14px;border-radius:3px;display:block}
    #v3d .info{position:absolute;left:10px;bottom:10px;max-width:min(360px,calc(100% - 20px));background:rgba(255,255,255,.95);border-radius:10px;padding:10px 12px;box-shadow:0 1px 6px #0003;font-size:14px;line-height:1.45}
    #v3d .info b{font:700 15px "Red Hat Display",system-ui,sans-serif}
    #v3d .tgl{display:none}
    @media (max-width:720px){
      #v3d .panel{top:auto;bottom:10px;left:10px;right:10px;width:auto;max-height:45%}
      #v3d .panel.shut{display:none}
      #v3d .tgl{display:inline-block}
      #v3d .info{bottom:auto;top:120px}
    }
  </style>
  <canvas aria-label="3D-model van ruimte 1.90. Sleep om te draaien, scroll of knijp om te zoomen."></canvas>
  <div class="bar">
    <div class="ttl"><b>Ruimte 1.90 in 3D</b><small>Slepen: draaien · rechts slepen of twee vingers: schuiven · scrollen of knijpen: zoomen · klik op een kast voor info</small></div>
    <div class="views" role="group" aria-label="Standpunt">
      <button type="button" data-v="schuin">Schuin</button>
      <button type="button" data-v="boven">Bovenaanzicht</button>
      <button type="button" data-v="deur">Vanaf de deur</button>
      <button type="button" data-v="kop">Vanaf de kopwand</button>
      <button type="button" data-spin aria-pressed="false">Rondraaien</button>
    </div>
    <button type="button" class="tgl" data-panel aria-expanded="false">Instellingen</button>
    <button type="button" class="x" data-close>Sluiten</button>
  </div>
  <div class="panel shut" data-p>
    <h3>Tonen</h3>
    <label><span>Muren</span><input type="checkbox" data-s="walls"></label>
    <label><span>Namen</span><input type="checkbox" data-s="names"></label>
    <label><span>Vrije ruimtes op de vloer</span><input type="checkbox" data-s="zones"></label>
    <label><span>Wandmaten</span><input type="checkbox" data-s="dims"></label>
    <div class="legend" data-legend>
      <i style="background:#2fb3a5"></i><span>pad voor stellingen en kasten</span>
      <i style="background:#e0115f"></i><span>vrije ruimte naast U10 en U11</span>
      <i style="background:#9aa3b5"></i><span>raster van 1 × 1 m</span>
    </div>
    <h3>Hoogtes</h3>
    <small>Hoogtes staan niet op de tekening: dit zijn schattingen. Pas ze aan naar de echte maten.</small>
    <label><span>Wanden</span><input type="number" step="0.05" min="1.5" max="6" data-s="wall"></label>
    <label><span>U10 en U11</span><input type="number" step="0.05" min="0.5" max="3" data-s="rack"></label>
    <label><span>Stellingen</span><input type="number" step="0.05" min="0.5" max="4" data-s="shelf"></label>
    <label><span>Vlinderkasten</span><input type="number" step="0.05" min="0.5" max="3" data-s="vl"></label>
    <label><span>Onderste legbord<small>daaronder de pallet</small></span><input type="number" step="0.05" min="0.3" max="2" data-s="beam1"></label>
    <label><span>Legborden per stelling</span><input type="number" step="1" min="1" max="8" data-s="levels"></label>
    <button type="button" data-def style="margin-top:6px;width:100%">Standaardhoogtes</button>
  </div>
  <div class="info" data-info aria-live="polite" hidden></div>`;
  document.body.appendChild(root);
  const q = s => root.querySelector(s);
  const u = {root, canvas: q('canvas'), info: q('[data-info]'), panel: q('[data-p]'), closeBtn: q('[data-close]'), spinBtn: q('[data-spin]')};
  u.closeBtn.onclick = close;
  root.querySelectorAll('[data-v]').forEach(b => b.onclick = () => view(b.dataset.v));
  u.spinBtn.onclick = () => { const on = u.spinBtn.getAttribute('aria-pressed') !== 'true'; u.spinBtn.setAttribute('aria-pressed', String(on)); st.controls.autoRotate = on; };
  const pb = q('[data-panel]');
  pb.onclick = () => { const shut = u.panel.classList.toggle('shut'); pb.setAttribute('aria-expanded', String(!shut)); };
  root.querySelectorAll('[data-s]').forEach(inp => {
    inp.addEventListener('change', () => {
      const k = inp.dataset.s;
      if (inp.type === 'checkbox') ui.set[k] = inp.checked;
      else { const v = parseFloat(String(inp.value).replace(',', '.')); if (!isFinite(v)) { inp.value = ui.set[k]; return; } ui.set[k] = Math.min(+inp.max, Math.max(+inp.min, k === 'levels' ? Math.round(v) : v)); inp.value = ui.set[k]; }
      saveSettings(ui.set);
      if (inp.type === 'checkbox') applyToggles(); else { const cam = st.cam.position.clone(), tg = st.controls.target.clone(); build(); st.cam.position.copy(cam); st.controls.target.copy(tg); st.controls.update(); }
    });
  });
  q('[data-def]').onclick = () => { const keep = {walls: ui.set.walls, names: ui.set.names, zones: ui.set.zones, dims: ui.set.dims}; ui.set = Object.assign({}, DEF, keep); saveSettings(ui.set); syncPanel(); const cam = st.cam.position.clone(), tg = st.controls.target.clone(); build(); st.cam.position.copy(cam); st.controls.target.copy(tg); };
  addEventListener('keydown', e => { if (!root.hidden && e.key === 'Escape') { e.stopImmediatePropagation(); close(); } }, true);
  addEventListener('resize', resize);
  u.renderer = new L.WebGLRenderer({canvas: u.canvas, antialias: true});
  u.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  u.renderer.shadowMap.enabled = true;
  // klik (zonder slepen) selecteert een kast
  let down = null;
  u.canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  u.canvas.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) pick(e); down = null; });
  if (innerWidth > 720) u.panel.classList.remove('shut');
  return u;
}

function syncPanel() {
  ui.root.querySelectorAll('[data-s]').forEach(inp => { const v = ui.set[inp.dataset.s]; if (inp.type === 'checkbox') inp.checked = !!v; else inp.value = v; });
}

function resize() {
  if (!ui || ui.root.hidden || !st) return;
  const w = ui.root.clientWidth, h = ui.root.clientHeight;
  ui.renderer.setSize(w, h, false);
  st.cam.aspect = w / h; st.cam.updateProjectionMatrix();
}

// ---------- tekst als sprite ----------
function label(text, opt = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), fs = 44;
  g.font = `700 ${fs}px "Red Hat Display",system-ui,sans-serif`;
  const tw = Math.ceil(g.measureText(text).width) + 28;
  c.width = tw; c.height = fs + 22;
  g.font = `700 ${fs}px "Red Hat Display",system-ui,sans-serif`;
  g.fillStyle = opt.bg || 'rgba(27,35,51,.88)';
  const r = 14; g.beginPath(); g.moveTo(r, 0); g.arcTo(tw, 0, tw, c.height, r); g.arcTo(tw, c.height, 0, c.height, r); g.arcTo(0, c.height, 0, 0, r); g.arcTo(0, 0, tw, 0, r); g.fill();
  g.fillStyle = opt.fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, tw / 2, c.height / 2 + 2);
  const tex = new L.CanvasTexture(c); tex.colorSpace = L.SRGBColorSpace;
  const sp = new L.Sprite(new L.SpriteMaterial({map: tex, depthTest: false, transparent: true}));
  const k = (opt.size || 0.22) / c.height;
  sp.scale.set(c.width * k, c.height * k, 1);
  sp.renderOrder = 20;
  return sp;
}

// ---------- scène ----------
function build() {
  if (st) st.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
  const S = ui.set, pts = plan.pts;
  const scene = new L.Scene();
  scene.background = new L.Color(0xdfe4ec);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const cam = st && st.cam ? st.cam : new L.PerspectiveCamera(45, 1, 0.05, 200);
  const controls = st && st.controls ? st.controls : new L.OrbitControls(cam, ui.canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.12; controls.maxPolarAngle = Math.PI / 2 - 0.02; controls.minDistance = 0.5; controls.maxDistance = 40;
  controls.autoRotateSpeed = 1.2;

  scene.add(new L.HemisphereLight(0xf4f7ff, 0x8a8170, 1.5));
  const sun = new L.DirectionalLight(0xffffff, 1.7);
  sun.position.copy(W(cx + 3, cy - 5, 10)); sun.target.position.copy(W(cx, cy, 0));
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, {left: -span, right: span, top: span, bottom: -span, near: 1, far: 40});
  scene.add(sun, sun.target);

  // vloer met raster van 1 m
  const gc = document.createElement('canvas'); gc.width = gc.height = 128;
  const gg = gc.getContext('2d'); gg.fillStyle = '#c9cdd4'; gg.fillRect(0, 0, 128, 128); gg.strokeStyle = '#9aa3b5'; gg.lineWidth = 2; gg.strokeRect(0, 0, 128, 128);
  const gt = new L.CanvasTexture(gc); gt.wrapS = gt.wrapT = 1000; gt.colorSpace = L.SRGBColorSpace; gt.anisotropy = 4; // 1000 = RepeatWrapping
  const floor = new L.Mesh(new L.ShapeGeometry(new L.Shape(pts.map(p => new L.Vector3(p[0], p[1], 0)))), new L.MeshStandardMaterial({map: gt, roughness: 0.95}));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // buitenkant: ondergrond rondom
  const ground = new L.Mesh(new L.PlaneGeometry(60, 60), new L.MeshStandardMaterial({color: 0xcfd5de, roughness: 1}));
  ground.rotation.x = -Math.PI / 2; ground.position.set(cx, -0.01, -cy); ground.receiveShadow = true; scene.add(ground);

  // muren (met deuropening in de gevel), kolom
  const walls = [];
  const wallMat = () => new L.MeshStandardMaterial({color: 0xf3f1ec, roughness: 0.9, transparent: true, opacity: 1});
  const T = 0.2, H = S.wall;
  const wallBox = (a, b, h0, h1, mat) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = uy, ny = -ux;
    const m = new L.Mesh(new L.BoxGeometry(len, h1 - h0, T), mat);
    m.position.copy(W((a[0] + b[0]) / 2 + nx * T / 2, (a[1] + b[1]) / 2 + ny * T / 2, (h0 + h1) / 2));
    m.rotation.y = Math.atan2(uy, ux); m.castShadow = true; m.receiveShadow = true;
    scene.add(m); return m;
  };
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    // hoekstukken zodat de hoeken dicht zijn
    const ext = [a[0] - ux * T, a[1] - uy * T], ext2 = [b[0] + ux * T, b[1] + uy * T];
    const mat = wallMat(), meshes = [];
    let door = null;
    if (i === 0) {
      // deur ligt in de gevel: van dx tot dx + dw, gemeten langs de gevel vanaf de linkerwand
      const s0 = (plan.dx - a[0]) * ux + (0 - a[1]) * uy, s1 = s0 + plan.dw;
      if (s0 > 0 && s1 < len) door = [s0, s1];
    }
    if (door) {
      const p = s => [a[0] + ux * s, a[1] + uy * s];
      meshes.push(wallBox(ext, p(door[0]), 0, H, mat), wallBox(p(door[1]), ext2, 0, H, mat), wallBox(p(door[0]), p(door[1]), 2.1, H, mat));
    } else meshes.push(wallBox(ext, ext2, 0, H, mat));
    walls.push({a, b, n: [uy, -ux], mat, meshes, door: !!door});
  }
  // dubbele deur (dicht, draait naar buiten)
  {
    const a = pts[0], b = pts[1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    const s0 = (plan.dx - a[0]) * ux + (0 - a[1]) * uy, ang = Math.atan2(uy, ux);
    const dmat = new L.MeshStandardMaterial({color: 0x8a6a3a, roughness: 0.6, transparent: true});
    const hmat = new L.MeshStandardMaterial({color: 0x9aa3b5, metalness: 0.8, roughness: 0.3});
    const dg = new L.Group();
    for (let k = 0; k < 2; k++) {
      const w = plan.dw / 2 - 0.01, s = s0 + (k + 0.5) * plan.dw / 2;
      const m = new L.Mesh(new L.BoxGeometry(w, 2.08, 0.05), dmat);
      m.position.copy(W(a[0] + ux * s + uy * 0.12, a[1] + uy * s - ux * 0.12, 1.04)); m.rotation.y = ang; m.castShadow = true; dg.add(m);
      const hd = new L.Mesh(new L.BoxGeometry(0.14, 0.03, 0.08), hmat);
      const hs = s + (k ? -1 : 1) * (w / 2 - 0.08);
      hd.position.copy(W(a[0] + ux * hs + uy * 0.12, a[1] + uy * hs - ux * 0.12, 1.05)); hd.rotation.y = ang; dg.add(hd);
    }
    scene.add(dg);
    walls[0].meshes.push(...dg.children); walls[0].extra = [dmat];
  }
  if (plan.col) {
    const c = plan.col, w = Math.abs(c[1][0] - c[0][0]), d = Math.abs(c[2][1] - c[1][1]);
    const m = new L.Mesh(new L.BoxGeometry(w, H, d), new L.MeshStandardMaterial({color: 0xb7bcc6, roughness: 0.9}));
    m.position.copy(W(c[0][0] + w / 2, c[0][1] + d / 2, H / 2)); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  }

  // kasten
  const picks = [], labels = [];
  for (const it of plan.items) {
    const g = new L.Group();
    g.position.copy(W(it.x, it.y, 0)); g.rotation.y = it.r * Math.PI / 180;
    const h = model(g, it, S);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.item = it; } });
    scene.add(g);
    picks.push(g);
    const lb = label(it.short || it.name, {size: 0.24});
    lb.position.copy(W(it.x, it.y, h + 0.3)); scene.add(lb); labels.push(lb);
    it._h = h; it._g = g;
  }

  // vrije ruimtes op de vloer
  const zoneGrp = new L.Group();
  const zc = {front: 0x2fb3a5, side: 0xe0115f, back: 0xe0115f};
  for (const z of plan.zones || []) {
    const shp = new L.Shape(z.pts.map(p => new L.Vector3(p[0], p[1], 0)));
    const m = new L.Mesh(new L.ShapeGeometry(shp), new L.MeshBasicMaterial({color: zc[z.k] || 0x2fb3a5, transparent: true, opacity: 0.28, depthWrite: false}));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.006 + (z.k === 'front' ? 0 : 0.002); zoneGrp.add(m);
    const e = new L.LineSegments(new L.EdgesGeometry(new L.ShapeGeometry(shp)), new L.LineBasicMaterial({color: zc[z.k] || 0x2fb3a5}));
    e.rotation.x = -Math.PI / 2; e.position.y = 0.01; zoneGrp.add(e);
  }
  scene.add(zoneGrp);

  // wandmaten
  const dimGrp = new L.Group();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    const sp = label(len.toFixed(2).replace('.', ',') + ' m', {size: 0.17, bg: 'rgba(255,255,255,.92)', fg: '#1b2333'});
    sp.position.copy(W((a[0] + b[0]) / 2 - uy * 0.25, (a[1] + b[1]) / 2 + ux * 0.25, 0.12));
    dimGrp.add(sp);
  }
  scene.add(dimGrp);

  st = {scene, cam, controls, walls, picks, labels, zoneGrp, dimGrp, center: W(cx, cy, 0), span, sel: st ? st.sel : null};
  applyToggles();
  if (st.sel) select(plan.items.find(i => i === st.sel) || null);
}

// één kast of wagen opbouwen in zijn eigen assenstelsel; geeft de hoogte terug
function model(g, it, S) {
  const w = it.w, d = it.d;
  const std = (c, o = {}) => new L.MeshStandardMaterial(Object.assign({color: c, roughness: 0.6}, o));
  const box = (bw, bh, bd, mat, x, y, z) => { const m = new L.Mesh(new L.BoxGeometry(bw, bh, bd), mat); m.position.set(x, y, z); g.add(m); return m; };
  if (it.t === 'rack') {
    const h = S.rack, dark = std(COL.rack, {roughness: 0.4, metalness: 0.5});
    box(w, h, d, dark, 0, h / 2, 0);
    // voorkant met servers en lampjes (aan de padkant, -z)
    const c = document.createElement('canvas'); c.width = 64; c.height = 160;
    const gx = c.getContext('2d'); gx.fillStyle = '#16181f'; gx.fillRect(0, 0, 64, 160);
    for (let r = 0; r < 18; r++) { gx.fillStyle = '#2b2f3a'; gx.fillRect(5, 5 + r * 8.6, 54, 6.5); for (let k = 0; k < 3; k++) { gx.fillStyle = (r * 3 + k) % 5 ? '#3cff7a' : '#ffb020'; gx.fillRect(9 + k * 6, 7 + r * 8.6, 3, 3); } }
    const tex = new L.CanvasTexture(c); tex.colorSpace = L.SRGBColorSpace;
    const f = new L.Mesh(new L.PlaneGeometry(w - 0.08, h - 0.12), new L.MeshStandardMaterial({map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.5}));
    f.position.set(0, h / 2, -d / 2 - 0.002); f.rotation.y = Math.PI; g.add(f);
    // en ook aan de achterkant (deuren aan beide kanten)
    const f2 = f.clone(); f2.position.z = d / 2 + 0.002; f2.rotation.y = 0; g.add(f2);
    return h;
  }
  if (it.t === 'shelf' || it.t === 'shelf2') {
    // magazijnstelling: blauwe staanders, oranje liggers, legborden; onderin ruimte voor een pallet
    const h = S.shelf, up = std(COL.upright, {roughness: 0.45, metalness: 0.3}), bm = std(COL.beam, {roughness: 0.45, metalness: 0.3}), dk = std(COL.deck, {roughness: 0.7, metalness: 0.2});
    const bays = it.t === 'shelf2' ? 2 : 1, uw = 0.08;
    for (let i = 0; i <= bays; i++) {
      const x = -w / 2 + uw / 2 + i * (w - uw) / bays;
      for (const z of [-d / 2 + uw / 2, d / 2 - uw / 2]) box(uw, h, uw, up, x, h / 2, z);
      // schoren in het zijframe
      for (let k = 0; k < 3; k++) { const y0 = 0.15 + k * (h - 0.3) / 3, y1 = y0 + (h - 0.3) / 3; const br = box(0.025, Math.hypot(y1 - y0, d - uw), 0.025, up, x, (y0 + y1) / 2, 0); br.rotation.x = (k % 2 ? 1 : -1) * Math.atan2(d - uw, y1 - y0); }
    }
    const n = Math.max(1, Math.round(S.levels)), lv = [];
    const top = h - 0.05, first = Math.min(S.beam1, top);
    for (let k = 0; k < n; k++) lv.push(n === 1 ? first : first + k * (top - first) / (n - 1));
    for (const y of lv) {
      for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) box(w - 0.02, 0.1, 0.05, bm, 0, y - 0.05, z);
      box(w - 0.04, 0.025, d - 0.08, dk, 0, y + 0.012, 0);
    }
    return h;
  }
  if (it.t === 'vl') {
    const h = S.vl, b = std(COL.vl, {roughness: 0.5, metalness: 0.3}), line = std(0x1a2a5a), hm = std(0xc8ccd6, {metalness: 0.8, roughness: 0.3});
    box(w, h, d, b, 0, h / 2, 0);
    box(0.012, h - 0.1, 0.01, line, 0, h / 2, -d / 2 - 0.004);
    for (const sx of [-1, 1]) box(0.02, 0.18, 0.03, hm, sx * 0.05, h * 0.52, -d / 2 - 0.015);
    box(w, 0.05, d, std(0x2a4ea0), 0, 0.025, 0);
    return h;
  }
  if (it.t === 'pw') {
    // palletwagen: in de plattegrond ligt de pallet aan de +y kant (hier -z), het wagenlijf aan de -y kant
    const wood = std(0xc8a06a, {roughness: 0.9}), wood2 = std(0xa57c48, {roughness: 0.9}), red = std(COL.pw, {roughness: 0.5}), dk = std(0x2b2f3a);
    // europallet 80 × 120 (x = 0,8, z = 1,2)
    for (const x of [-0.35, 0, 0.35]) for (const z of [-0.55, 0, 0.55]) box(0.1, 0.078, 0.145, wood2, x, 0.039, -0.2 + z);
    for (const x of [-0.35, 0, 0.35]) box(0.1, 0.022, 1.2, wood, x, 0.089, -0.2);
    for (let k = 0; k < 5; k++) box(0.8, 0.022, 0.12, wood, 0, 0.111 + 0.011, -0.2 - 0.54 + k * 0.27);
    box(0.53, 0.06, 1.15, dk, 0, 0.04, -0.2).visible = false; // vorken zitten onder de pallet
    box(0.55, 0.38, 0.36, red, 0, 0.19, 0.6);
    const hd = box(0.04, 1.1, 0.04, dk, 0, 0.75, 0.9); hd.rotation.x = 0.5;
    box(0.36, 0.04, 0.04, std(0x111111), 0, 1.24, 1.15);
    return 1.25;
  }
  return 1;
}

function applyToggles() {
  const S = ui.set;
  for (const w of st.walls) for (const m of w.meshes) m.visible = S.walls;
  for (const l of st.labels) l.visible = S.names;
  st.zoneGrp.visible = S.zones;
  st.dimGrp.visible = S.dims;
  ui.root.querySelector('[data-legend]').hidden = !S.zones;
}

// muren tussen camera en ruimte doorzichtig maken (doorkijk)
function fadeWalls() {
  if (!ui.set.walls) return;
  const c = st.cam.position, cp = [c.x, -c.z], top = c.y > ui.set.wall + 2.5 && Math.abs(st.controls.getPolarAngle()) < 0.5;
  for (const w of st.walls) {
    const mid = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2];
    const outside = (cp[0] - mid[0]) * w.n[0] + (cp[1] - mid[1]) * w.n[1] > 0;
    const o = top ? 1 : outside ? 0.12 : 1;
    for (const m of [w.mat, ...(w.extra || [])]) { m.opacity = o; m.depthWrite = o > 0.99; }
  }
}

// ---------- standpunten ----------
function view(kind, instant) {
  const C = st.center, s = st.span, d0 = [plan.dx + plan.dw / 2, 0];
  let pos, tgt = C.clone().setY(0.8);
  ui.root.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === kind)));
  if (kind === 'boven') { pos = C.clone().add(new L.Vector3(0.001, s * 1.35 + 3, 0.001)); tgt = C.clone(); }
  else if (kind === 'deur') { pos = W(d0[0], d0[1] - 2.2, 2.1); tgt = W(d0[0] + 0.4, d0[1] + 3, 0.6); }
  else if (kind === 'kop') {
    // tegenover de deur: het verste punt van de ruimte
    let far = plan.pts[0], fd = -1; for (const p of plan.pts) { const dd = Math.hypot(p[0] - d0[0], p[1] - d0[1]); if (dd > fd) { fd = dd; far = p; } }
    const dir = [d0[0] - far[0], d0[1] - far[1]], l = Math.hypot(...dir);
    // buiten de kopwand en boven de muren, zodat je over de kasten heen kijkt
    pos = W(far[0] - dir[0] / l * 1.6, far[1] - dir[1] / l * 1.6, ui.set.wall + 1.2); tgt = W(far[0] + dir[0] / l * 4, far[1] + dir[1] / l * 4, 0.5);
  }
  else { pos = C.clone().add(new L.Vector3(s * 0.55, s * 0.75, s * 0.75)); }
  if (instant) { st.cam.position.copy(pos); st.controls.target.copy(tgt); st.controls.update(); return; }
  st.fly = {p0: st.cam.position.clone(), t0: st.controls.target.clone(), p1: pos, t1: tgt, start: performance.now()};
}

// ---------- kast aanklikken ----------
function pick(e) {
  const r = ui.canvas.getBoundingClientRect();
  const v = new L.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  const rc = new L.Raycaster(); rc.setFromCamera(v, st.cam);
  const hit = rc.intersectObjects(st.picks, true)[0];
  select(hit ? hit.object.userData.item : null);
}

function select(it) {
  if (st.sel && st.sel._g) st.sel._g.traverse(o => { if (o.isMesh && o.userData.em != null) { [].concat(o.material).forEach(m => m.emissive && m.emissive.setHex(o.userData.em)); } });
  st.sel = it;
  if (!it) { ui.info.hidden = true; return; }
  it._g.traverse(o => { if (o.isMesh) { const m0 = [].concat(o.material)[0]; if (m0.emissive && !m0.emissiveMap) { o.userData.em = m0.emissive.getHex(); [].concat(o.material).forEach(m => { m.emissive = m.emissive.clone(); m.emissive.setHex(0x553300); }); o.material = Array.isArray(o.material) ? o.material.map(m => m) : o.material; } } });
  const f = n => n.toFixed(2).replace('.', ',');
  ui.info.hidden = false;
  ui.info.textContent = '';
  const b = document.createElement('b'); b.textContent = it.name; ui.info.appendChild(b);
  const lines = [TYPE[it.t] || '', `${f(it.w)} m breed × ${f(it.d)} m diep × ${f(it._h)} m hoog${it.t === 'pw' ? '' : ' (hoogte geschat)'}`];
  if (it.note) lines.push(it.note);
  for (const t of lines) { if (!t) continue; const p = document.createElement('div'); p.textContent = t; ui.info.appendChild(p); }
}

// ---------- lus ----------
function loop() {
  cancelAnimationFrame(ui.raf);
  const step = now => {
    if (ui.root.hidden) return;
    if (st.fly) {
      const k = Math.min(1, (now - st.fly.start) / 700), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      st.cam.position.lerpVectors(st.fly.p0, st.fly.p1, e); st.controls.target.lerpVectors(st.fly.t0, st.fly.t1, e);
      if (k >= 1) st.fly = null;
    }
    st.controls.update();
    fadeWalls();
    // namen die vlak voor de camera hangen verbergen, anders vullen ze het beeld
    for (const l of st.labels) { const dd = l.position.distanceTo(st.cam.position); l.visible = ui.set.names && dd > 1.7; l.material.opacity = Math.min(1, (dd - 1.7) / 0.8); }
    ui.renderer.render(st.scene, st.cam);
    ui.raf = requestAnimationFrame(step);
  };
  ui.raf = requestAnimationFrame(step);
}
