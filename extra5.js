// Napi Hírek – 6. kör: névnapok + „ma történt” (magyar Wikipédia), lottó nyerőszámok (Szerencsejáték Zrt.),
// „Magyarázd el” (Claude API, ha van kulcs)
'use strict';
const { STATUS, get } = require('./gen.js');

const HO = ['Január', 'Február', 'Március', 'Április', 'Május', 'Június', 'Július', 'Augusztus', 'Szeptember', 'Október', 'November', 'December'];
const bpParts = (d) => { const s = d.toLocaleDateString('en-CA', { timeZone: 'Europe/Budapest' }); return { y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10), key: s.slice(5) }; };
const strip = (h) => String(h || '').replace(/<sup[\s\S]*?<\/sup>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim();

// ---------- magyar Wikipédia napi oldal: névnapok + események ----------
async function wikiDay(date) {
  const p = bpParts(date), page = HO[p.m - 1] + ' ' + p.d + '.';
  const r = await get('https://hu.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&redirects=1&prop=text&page=' + encodeURIComponent(page));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(); if (j.error) throw new Error(j.error.info || 'wiki hiba');
  const html = (j.parse && j.parse.text) || '';
  // névnapok: „Névnapok: Fő név + további, nevek, …”
  let main = [], other = [];
  const txt = strip(html), km = txt.match(/Névnapok\s*:/), k0 = km ? km.index + km[0].length - 9 : -1;
  if (k0 >= 0) {
    const NAME = /^[A-ZÁÉÍÓÖŐÚÜŰ][\p{L}-]{1,20}$/u;
    const take = (str) => { const out = []; for (const t0 of str.split(',')) { const t = t0.trim(); if (NAME.test(t)) { out.push(t); continue; } const w = t.split(/\s+/)[0]; if (NAME.test(w)) out.push(w); break; } return out; };
    const rest = txt.slice(k0 + 9, k0 + 700), plus = rest.indexOf('+');
    if (plus >= 0 && plus < 80) { main = take(rest.slice(0, plus).replace(/\s+és\s+/g, ',')); other = take(rest.slice(plus + 1)); }
    else main = take(rest);
  }
  // események: az „Események” fejezet listaelemei
  const i0 = html.search(/id="Esem(é|%C3%A9)nyek"/), i1 = html.search(/id="Sz(ü|%C3%BC)let(é|%C3%A9)sek"/);
  const items = [];
  if (i0 >= 0) {
    const part = html.slice(i0, i1 > i0 ? i1 : undefined);
    for (const li of part.match(/<li[\s\S]*?<\/li>/g) || []) {
      const t = strip(li), mm = t.match(/^(\d{1,4})\s*[–-]\s*(.{10,260})$/);
      if (mm) items.push({ y: +mm[1], t: mm[2] });
    }
  }
  return { key: p.key, main, other, events: items };
}
async function readDays(prevDays) {
  const days = { ...(prevDays || {}) }, today = new Date();
  const want = [...Array(8)].map((_, i) => new Date(today.getTime() + i * 86400e3));
  let ok = 0, err = null, hist = null;
  for (const d of want) {
    const k = bpParts(d).key;
    if (days[k] && days[k].main && days[k].main.length && d !== want[0]) continue;   // a mai napot mindig frissítjük
    try { const w = await wikiDay(d); days[k] = { main: w.main, other: w.other }; if (d === want[0]) hist = w.events; ok++; } catch (e) { err = e; if (/429/.test(e.message)) break; }
    await new Promise((r) => setTimeout(r, 1200));   // kíméletesen, egyesével
  }
  const keep = new Set(want.map((d) => bpParts(d).key)); for (const k of Object.keys(days)) if (!keep.has(k)) delete days[k];
  STATUS.feeds['Névnapok, ma történt (Wikipédia)'] = ok || Object.keys(days).length ? { ok: true, n: Object.keys(days).length, t: Date.now() } : { ok: false, err: String(err && err.message || err).slice(0, 80), t: Date.now() };
  // „ma történt”: magyar vonatkozású és újabb események előre
  const pick = (hist || []).map((e) => ({ ...e, sc: (/magyar|budapest|pest|buda|erdély|szeged|debrecen|győr|pécs|kossuth|széchenyi|petőfi/i.test(e.t) ? 3 : 0) + (e.y >= 1800 ? 1 : 0) + (e.y >= 1900 ? 1 : 0) })).sort((a, b) => b.sc - a.sc || b.y - a.y).slice(0, 8).map(({ y, t }) => ({ y, t }));
  return { days, history: hist ? { key: bpParts(today).key, items: pick } : null };
}

// ---------- lottó: a Szerencsejáték Zrt. nyilvános eredmény-fájljai ----------
const LOTTO = { otos: ['Ötöslottó', 'otos', 5, 0], hatos: ['Hatoslottó', 'hatos', 6, 0], ej: ['Eurojackpot', 'eurojackpot', 5, 2] };
function parseLottoCSV(txt, n, extra) {
  let best = null;
  for (const line of txt.split(/\r?\n/)) {
    const f = line.split(';').map((x) => x.trim()); if (f.length < 3 + n + extra) continue;
    const y = +f[0], w = +f[1]; if (!(y > 1950 && w >= 1 && w <= 53)) continue;
    const nums = f.slice(-(n + extra)).map((x) => +x); if (!nums.every((x) => Number.isInteger(x) && x >= 1 && x <= 90)) continue;
    const dm = (f[2] || '').match(/(\d{4})\.(\d{2})\.(\d{2})/), date = dm ? dm[1] + '-' + dm[2] + '-' + dm[3] : null;
    const key = (date || (y + '-w' + String(w).padStart(2, '0')));
    if (!best || key > best.key) best = { key, year: y, week: w, date, nums: nums.slice(0, n).sort((a, b) => a - b), extra: nums.slice(n).sort((a, b) => a - b), jackpot: (f[4] || '').replace(/\s+/g, ' ') };
  }
  return best;
}
async function readLotto() {
  const out = {};
  for (const [k, [name, file, n, ex]] of Object.entries(LOTTO)) {
    try {
      const r = await get('https://bet.szerencsejatek.hu/cmsfiles/' + file + '.csv');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = Buffer.from(await r.arrayBuffer()).toString('latin1');
      const d = parseLottoCSV(txt, n, ex); if (!d) throw new Error('nem értelmezhető');
      out[k] = { name, ...d }; STATUS.feeds['Lottó: ' + name] = { ok: true, n: 1, t: Date.now() };
    } catch (e) { STATUS.feeds['Lottó: ' + name] = { ok: false, err: String(e.message || e).slice(0, 80), t: Date.now() }; }
  }
  return out;
}
const lottoHits = (draw, my) => { if (!draw || !my || !my.length) return null; const h = my.filter((x) => draw.nums.includes(+x)).length; return h; };

// ---------- „Magyarázd el” – a legfontosabb események rövid háttere (csak ha van ANTHROPIC_API_KEY) ----------
async function explainTop(clusters, prev, claudeJSON) {
  const out = { ...(prev || {}) };
  const todo = clusters.filter((c) => !out[c.items[0].link]).slice(0, 4);
  if (!todo.length) return out;
  const prompt = 'Magyar hírolvasó alkalmazásnak írsz. Minden alábbi hírhez írj 3-4 mondatos, közérthető, semleges hangvételű magyar háttér-magyarázatot: mi történt, miért fontos, mi az előzménye. Ne találj ki konkrét számokat vagy idézeteket, amit nem tudsz biztosan; ha bizonytalan vagy, fogalmazz általánosan. Pártpolitikai kérdésben ne foglalj állást.\n' +
    'Válasz kizárólag JSON: {"x":[{"i":0,"txt":"..."}]}\n\n' + todo.map((c, i) => i + '. ' + c.items[0].title + ' (' + c.items.map((x) => x.source).join(', ') + ')' + (c.items[0].d ? ' – ' + String(c.items[0].d).slice(0, 300) : '')).join('\n');
  const j = await claudeJSON(prompt, 1800);
  for (const x of j.x || []) { const c = todo[x.i]; if (c && x.txt) out[c.items[0].link] = { t: Date.now(), txt: String(x.txt).slice(0, 900) }; }
  for (const k of Object.keys(out)) if (Date.now() - out[k].t > 3 * 86400e3) delete out[k];
  return out;
}

module.exports = { readDays, readLotto, lottoHits, explainTop, bpParts, LOTTO, parseLottoCSV };
