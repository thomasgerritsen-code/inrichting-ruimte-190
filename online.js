// Gedeelde voorbeelden: online opslag via Supabase (alleen op de openbare site;
// binnen Claude blokkeert de pagina verbindingen met andere servers).
const $ = id => document.getElementById(id);
const cfg = window.R190_SUPABASE || {};
const url = String(cfg.url || '').replace(/\/+$/, '');
const key = String(cfg.key || '');
const inClaude = !!window.claude || /claude\.ai$|claudeusercontent\.com$/.test(location.hostname);
const SITE = 'https://thomasgerritsen-code.github.io/inrichting-ruimte-190/';
const MAKER = 'ruimte190-maker', SECRET = 'ruimte190-sleutel';

const note = t => { $('shNote').textContent = t; };
const stat = t => { $('shStat').textContent = t; };
const ls = {
  get: k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
};

// Elke browser krijgt een eigen geheime sleutel; online staat alleen de hash ervan.
// Daarmee kun je later je eigen gedeelde voorbeelden weer verwijderen.
function secret() {
  let s = ls.get(SECRET);
  if (!/^[0-9a-f-]{36}$/.test(s)) { s = crypto.randomUUID(); ls.set(SECRET, s); }
  return s;
}
async function sha(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

function headers(extra) {
  const h = { apikey: key, 'Content-Type': 'application/json', ...extra };
  if (!key.startsWith('sb_')) h.Authorization = 'Bearer ' + key; // oude anon-JWT
  return h;
}
async function api(path, opt = {}) {
  const r = await fetch(url + '/rest/v1/' + path, { ...opt, headers: headers(opt.headers) });
  if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch (e) {} throw new Error(r.status + ' ' + m); }
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

let mine = '', rows = [];

function render() {
  const ul = $('shList'); ul.textContent = '';
  if (!rows.length) { const li = document.createElement('li'); li.className = 'note'; li.textContent = 'Nog geen gedeelde voorbeelden.'; ul.appendChild(li); return; }
  for (const e of rows) {
    const li = document.createElement('li'), sp = document.createElement('span'), b = document.createElement('b'), sm = document.createElement('small');
    b.textContent = String(e.naam || 'Voorbeeld');
    const when = new Date(e.gemaakt);
    sm.textContent = [e.maker ? String(e.maker) : 'Onbekend', isNaN(when) ? '' : when.toLocaleString('nl-NL', {dateStyle: 'medium', timeStyle: 'short'})].filter(Boolean).join(' · ') + (e.eigenaar === mine ? ' · van jou' : '');
    sp.append(b, sm); li.appendChild(sp);
    const mk = (t, f) => { const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = t; bt.addEventListener('click', f); li.appendChild(bt); return bt; };
    mk('Laden', () => { try { window.R190.apply(e.data); stat(`"${e.naam}" geladen.`); } catch (x) { stat('Dit voorbeeld kon niet worden geladen.'); } });
    mk('Bewaren', () => {
      // kopie in "Mijn voorbeelden" van deze browser
      try {
        const k = 'ruimte190-voorbeelden'; let v = []; try { v = JSON.parse(localStorage.getItem(k) || '[]'); } catch (x) {}
        if (!Array.isArray(v)) v = [];
        v.unshift({name: String(e.naam).slice(0, 60), at: Date.now(), d: e.data}); localStorage.setItem(k, JSON.stringify(v));
        window.R190.render(); stat(`"${e.naam}" bewaard bij Mijn voorbeelden.`);
      } catch (x) { stat('Bewaren lukt niet in deze browser.'); }
    });
    if (e.eigenaar === mine) {
      const del = mk('Verwijderen', async () => {
        if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Zeker verwijderen?'; setTimeout(() => { del.dataset.sure = ''; del.textContent = 'Verwijderen'; }, 4000); return; }
        del.disabled = true;
        try {
          const ok = await api('rpc/verwijder_voorbeeld', {method: 'POST', body: JSON.stringify({p_id: e.id, p_sleutel: secret()})});
          stat(ok ? `"${e.naam}" is online verwijderd.` : 'Verwijderen lukte niet: dit voorbeeld is niet vanuit deze browser gedeeld.');
          await refresh();
        } catch (x) { del.disabled = false; stat('Verwijderen lukte niet. Probeer het later opnieuw.'); }
      });
    }
    ul.appendChild(li);
  }
}

async function refresh() {
  try {
    const r = await api('voorbeelden?select=id,gemaakt,naam,maker,data,eigenaar&order=gemaakt.desc&limit=200');
    rows = Array.isArray(r) ? r : [];
    note(`Iedereen ziet deze voorbeelden. Je kunt alleen je eigen voorbeelden (gedeeld vanuit deze browser) verwijderen.`);
    render();
  } catch (x) {
    note('De gedeelde voorbeelden konden niet worden geladen. Controleer je internetverbinding en klik op Vernieuwen.');
  }
}

async function share(name, data) {
  const naam = (String(name || '').trim() || 'Voorbeeld').slice(0, 60);
  const maker = $('shMaker').value.trim().slice(0, 40);
  if (!maker) { stat('Vul eerst je naam in bij Gedeelde voorbeelden, dan weten anderen van wie het voorbeeld is.'); $('shMaker').focus(); return false; }
  const body = JSON.stringify({naam, maker, data, eigenaar: mine});
  if (body.length > 18000) { stat('Dit voorbeeld is te groot om online te delen.'); return false; }
  try {
    await api('voorbeelden', {method: 'POST', headers: {Prefer: 'return=minimal'}, body});
    stat(`"${naam}" is online gedeeld.`);
    await refresh();
    return true;
  } catch (x) { stat('Online delen lukte niet. Probeer het later opnieuw.'); return false; }
}

async function start() {
  const box = $('shared'); if (!box) return;
  if (inClaude) {
    note(''); const a = document.createElement('a'); a.href = SITE; a.textContent = 'openbare site';
    $('shNote').append('Gedeelde voorbeelden staan online en werken alleen op de ', a, '. Hier in Claude kun je voorbeelden in je browser bewaren en delen met een deelcode.');
    return;
  }
  if (!url || !key) { note('Online delen is nog niet ingesteld. Voorbeelden bewaar je voorlopig in je browser of deel je met een deelcode.'); return; }
  if (!window.crypto?.subtle) { note('Online delen werkt alleen via een beveiligde (https) verbinding.'); return; }
  mine = await sha(secret());
  $('shTools').hidden = false; $('exShare').hidden = false;
  $('shMaker').value = ls.get(MAKER);
  $('shMaker').addEventListener('input', e => ls.set(MAKER, e.target.value.trim().slice(0, 40)));
  $('shRefresh').addEventListener('click', refresh);
  $('exShare').addEventListener('click', async () => {
    const n = $('exName').value;
    if (await share(n || 'Voorbeeld', window.R190.snap())) $('exName').value = '';
  });
  window.R190online = {ready: true, share};
  window.R190.render(); // knoppen "Online delen" bij Mijn voorbeelden
  note('Laden…');
  await refresh();
}
start();
