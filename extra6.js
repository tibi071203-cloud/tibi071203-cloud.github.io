// Napi Hírek – 11. kör: TV-műsor (port.hu), lakáspiaci hírek (Google Hírek)
'use strict';
const { STATUS, readFeeds, get } = require('./gen.js');

// ---------- 📺 Ma este a tévében (port.hu) ----------
const TV_WANT = [/^m1\b/, /^m4 sport\b/, /^m4 sport\+/, /^duna\b(?! world)/, /^rtl\b(?! klub)/, /^rtl klub/, /^rtl kett/, /^rtl h[aá]rom/, /^tv2\b/, /^super tv2/, /^atv\b/, /^h[ií]r tv/, /^sport ?1\b/, /^sport ?2\b/, /^arena ?4/, /^sp[ií]ler ?1/, /^film\+/, /^cool\b/, /^viasat ?3/, /^max4/, /^eurosport\b/];
const fold = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const tvDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Budapest' });
async function tvBatch(ids, day) {
  const q = ids.map((i) => 'channel_id[]=tvchannel-' + i).join('&');
  const r = await get('https://port.hu/tvapi?' + q + '&i_datetime_from=' + day + '&i_datetime_to=' + day);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(), k = Object.keys(j)[0];
  return ((j[k] || {}).channels || []);
}
let tvChanCache = null;   // a futás alatt megjegyezzük, melyik azonosító melyik csatorna
async function readTV() {
  const day = tvDay(), out = [];
  const ids = tvChanCache || [...Array(80)].map((_, i) => i + 1);
  const found = [];
  let err = null;
  for (let i = 0; i < ids.length; i += 8) {
    try {
      const chs = await tvBatch(ids.slice(i, i + 8), day);
      for (const c of chs) {
        if (!TV_WANT.some((re) => re.test(fold(c.name)))) continue;
        found.push(+String(c.id).replace(/\D/g, ''));
        const progs = (c.programs || []).filter((p) => p.start_datetime).map((p) => ({ t: p.start_datetime, e: p.end_datetime, title: p.title, ep: p.episode_title || '', live: !!p.is_live_mp, desc: (p.short_description || '').slice(0, 140) }))
          .filter((p) => { const h = +new Date(p.t).toLocaleTimeString('en-GB', { timeZone: 'Europe/Budapest', hour12: false }).slice(0, 2); return h >= 17 || h < 2; });
        out.push({ name: c.name, logo: c.logo || '', progs });
      }
    } catch (e) { err = e; }
    await new Promise((r) => setTimeout(r, 400));
  }
  if (found.length) tvChanCache = [...new Set(found)];
  STATUS.feeds['TV-műsor (port.hu)'] = out.length ? { ok: true, n: out.length, t: Date.now() } : { ok: false, err: String(err && err.message || 'nincs csatorna').slice(0, 80), t: Date.now() };
  return out.length ? { date: day, channels: out } : null;
}

// ---------- 🏠 Lakáspiac – hírek ----------
const gnews = (q) => 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=hu&gl=HU&ceid=HU:hu';
const clean = (it) => ({ title: it.title.replace(/\s+-\s+[^-]{2,40}$/, ''), source: (it.title.match(/\s+-\s+([^-]{2,40})$/) || [])[1] || it.source, link: it.link, t: it.date || null });
async function readHousing() {
  const Q = {
    orszag: ['Lakáspiac (Google Hírek)', '(lakásárak OR "lakások ára" OR albérletárak OR "albérlet ára" OR lakásárindex) when:14d'],
    hitel: ['Lakáshitel (Google Hírek)', '(lakáshitel OR "lakáshitel kamat" OR "Otthon Start" OR CSOK) when:14d'],
    regio: ['Lakáspiac – régió (Google Hírek)', '(Győr OR Mosonmagyaróvár OR "Győr-Moson-Sopron") (lakás OR ingatlan OR albérlet) when:30d'],
  };
  const out = {};
  for (const [k, [name, q]] of Object.entries(Q)) out[k] = (await readFeeds([[name, gnews(q)]], k === 'regio' ? 720 : 336)).map(clean).filter((x) => /lakás|ingatlan|albérlet|hitel|csok|otthon/i.test(x.title)).slice(0, 10);
  return out;
}

module.exports = { readTV, readHousing };

// ---------- 🏆 Tabellák (ESPN; NB I: TheSportsDB – az ingyenes változat csak az első 5 helyet adja) ----------
const SEASON = () => { const d = new Date(), y = d.getUTCFullYear(); return d.getUTCMonth() >= 6 ? y + '-' + (y + 1) : (y - 1) + '-' + y; };
async function readTables(leagues) {
  const out = {};
  for (const l of leagues) {
    const nm = 'Tabella: ' + l;
    try {
      if (l === 'hun.1') {
        const r = await get('https://www.thesportsdb.com/api/v1/json/123/lookuptable.php?l=4690&s=' + SEASON()); if (!r.ok) throw new Error('HTTP ' + r.status);
        const t = ((await r.json()).table || []).map((x) => ({ r: +x.intRank, team: x.strTeam, p: +x.intPlayed, w: +x.intWin, d: +x.intDraw, l: +x.intLoss, gd: +x.intGoalDifference, pts: +x.intPoints, logo: x.strBadge || '' }));
        if (!t.length) throw new Error('üres'); out[l] = { rows: t, partial: t.length < 12 };
      } else {
        const r = await get('https://site.api.espn.com/apis/v2/sports/soccer/' + l + '/standings'); if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json(), ch = (j.children || [])[0] || j, en = ((ch.standings || {}).entries) || [];
        const st = (e, n) => { const s = (e.stats || []).find((x) => x.name === n); return s ? +s.value : null; };
        const t = en.map((e) => ({ r: st(e, 'rank'), team: (e.team || {}).shortDisplayName || (e.team || {}).displayName, full: (e.team || {}).displayName, p: st(e, 'gamesPlayed'), w: st(e, 'wins'), d: st(e, 'ties'), l: st(e, 'losses'), gd: st(e, 'pointDifferential'), pts: st(e, 'points'), logo: (((e.team || {}).logos || [])[0] || {}).href || '' })).sort((a, b) => a.r - b.r);
        if (!t.length) throw new Error('üres'); out[l] = { rows: t };
      }
      STATUS.feeds[nm] = { ok: true, n: out[l].rows.length, t: Date.now() };
    } catch (e) { STATUS.feeds[nm] = { ok: false, err: String(e.message || e).slice(0, 80), t: Date.now() }; }
    await new Promise((r) => setTimeout(r, 300));
  }
  return out;
}

// ---------- 🌬️ Levegőminőség és pollen (Open-Meteo) ----------
const POLLEN = { birch_pollen: ['nyírfa', 100], grass_pollen: ['fűfélék', 50], ragweed_pollen: ['parlagfű', 30], alder_pollen: ['éger', 100], mugwort_pollen: ['üröm', 50] };
async function airAlerts(loc) {
  const r = await get('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + loc.lat + '&longitude=' + loc.lon + '&hourly=european_aqi,' + Object.keys(POLLEN).join(',') + '&forecast_days=2&timezone=Europe%2FBudapest');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const h = (await r.json()).hourly || {}, now = Date.now(), idx = (h.time || []).map((t, i) => [Date.parse(t + ':00'), i]).filter(([t]) => t >= now - 3600e3 && t <= now + 18 * 3600e3).map(([, i]) => i);
  const out = [];
  const aqi = Math.max(...idx.map((i) => h.european_aqi[i] || 0));
  if (aqi >= 60) out.push({ k: 'aqi', ic: '😷', t: aqi >= 80 ? 'Nagyon rossz levegő' : 'Rossz levegőminőség', d: 'Európai levegőminőség-index: ' + Math.round(aqi) + ' (60 fölött rossz). Érzékenyeknek kerülni a szabadtéri sportot.' });
  for (const [k, [name, lim]] of Object.entries(POLLEN)) { const v = Math.max(...idx.map((i) => (h[k] || [])[i] || 0)); if (v >= lim) out.push({ k: 'p-' + k, ic: '🤧', t: 'Erős pollenterhelés: ' + name, d: 'Akár ' + Math.round(v) + ' pollen/m³ a következő órákban.' }); }
  return out;
}

module.exports.readTables = readTables;
module.exports.airAlerts = airAlerts;
