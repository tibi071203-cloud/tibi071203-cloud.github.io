// Napi Hírek – 15. kör: helyi programok (Google Hírek), helyi bejelentések (a felhasználók jelzései)
'use strict';
const { readFeeds, get } = require('./gen.js');
const gnews = (q) => 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=hu&gl=HU&ceid=HU:hu';
const split = (it) => { const m = it.title.match(/^(.*\S)\s+-\s+([^-]{2,40})$/); return m ? { ...it, title: m[1], source: m[2].trim() } : it; };
const EV_RE = /program|rendezvény|koncert|fesztivál|vásár|kiállítás|előadás|bemutató|színház|mozi|futás|verseny|ünnepség|adventi|karácsonyi|farsang|majális|búcsú|hangverseny|táncház|workshop|gyereknap|nyílt nap|családi nap|piac|tárlat|felvonulás|szilveszter|bál\b|est\b|meccs/i;

async function readEvents(cities) {
  const c = [...new Set(cities)].slice(0, 8); if (!c.length) return [];
  const q = '(' + c.map((x) => '"' + x + '"').join(' OR ') + ') (program OR programok OR rendezvény OR koncert OR fesztivál OR vásár OR kiállítás OR adventi OR hétvége) when:10d';
  const items = (await readFeeds([['Helyi programok (Google Hírek)', gnews(q)]], 240)).map(split).filter((it) => EV_RE.test(it.title));
  const seen = new Set(), out = [];
  for (const it of items) { const k = it.title.toLowerCase().slice(0, 50); if (seen.has(k)) continue; seen.add(k); out.push({ title: it.title, source: it.source, link: it.link, t: it.date || null, city: c.find((x) => it.title.toLowerCase().includes(x.toLowerCase().slice(0, Math.max(4, x.length - 3)))) || null }); }
  return out.slice(0, 40);
}

// a felhasználók bejelentései: a „bejelentesek” ágon egyetlen JSON-fájl (az app írja GitHub-kulccsal)
async function readReports() {
  const repo = process.env.GITHUB_REPOSITORY;
  let txt = null;
  if (process.env.BEJELENTES_FILE) { try { txt = require('node:fs').readFileSync(process.env.BEJELENTES_FILE, 'utf8'); } catch (e) {} }
  else if (repo) { const r = await get('https://raw.githubusercontent.com/' + repo + '/bejelentesek/bejelentesek.json?t=' + Date.now()); if (r.ok) txt = await r.text(); }
  if (!txt) return [];
  try { const j = JSON.parse(txt); return (j.items || []).filter((x) => x && x.id && Date.now() - x.t < 6 * 3600e3); } catch (e) { return []; }
}
module.exports = { readEvents, readReports };
