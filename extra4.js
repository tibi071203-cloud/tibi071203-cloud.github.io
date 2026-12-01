// Napi Hírek – 4. kör: közlekedés, pénztárca (benzinár, MNB, infláció), sport + F1, időjárás-riasztás,
// és az értesítési feliratkozás automatikus frissítése.
'use strict';
const crypto = require('node:crypto');
const { STATUS, readFeeds, get } = require('./gen.js');
const B = require('./beallitas.js');

const fold = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const TEAM_AL = { fradi: ['Ferencváros', 'Ferencvaros'], ftc: ['Ferencváros', 'Ferencvaros'], eto: ['Győr', 'Gyor'], loki: ['Debrecen', 'DVSC'], dvsc: ['Debrecen'], vidi: ['Fehérvár', 'Fehervar', 'Videoton'], ujpest: ['Újpest', 'Ujpest'], lila: ['Újpest', 'Ujpest'], pak: ['Paks'], barca: ['Barcelona'], real: ['Real Madrid'], juve: ['Juventus'], bayern: ['Bayern'], 'man utd': ['Manchester United', 'Man United'], pool: ['Liverpool'], psg: ['Paris Saint-Germain', 'PSG'], magyarorszag: ['Hungary', 'Magyarország'], valogatott: ['Hungary'] };
const teamWords = (arr) => arr.flatMap((t) => [t, ...(TEAM_AL[fold(t).trim()] || [])]);
const hit = (text, words) => { const t = fold(text); return words.find((w) => { const k = fold(w).trim(); return k && new RegExp('(^|[^a-z0-9])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(t); }) || null; };
const bpDate = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/Budapest' });
const bpHM = (d = new Date()) => { const s = d.toLocaleTimeString('en-GB', { timeZone: 'Europe/Budapest', hour12: false }); return +s.slice(0, 2) * 60 + +s.slice(3, 5); };
const gnews = (q) => 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=hu&gl=HU&ceid=HU:hu';
// a Google Hírek címe „Cím - Lap” alakú: szétválasztjuk
const splitTitle = (it) => { const m = it.title.match(/^(.*\S)\s+-\s+([^-]{2,40})$/); return m ? { ...it, title: m[1], source: m[2].trim() } : it; };

// ---------- MNB kamatdöntések (az MNB által előre közölt időpontok; a döntés 14:00-kor jelenik meg) ----------
const MNB_DATES = ['2026-12-15', '2027-02-16', '2027-03-23', '2027-05-04', '2027-06-22', '2027-08-03', '2027-09-21', '2027-11-09', '2027-12-14'];
const nextMNB = (today = bpDate()) => MNB_DATES.find((d) => d >= today) || null;

// =====================================================================
// 1) Közlekedés – friss hírek balesetekről, dugókról, lezárásokról, határátkelőkről, vonatkésésekről
// =====================================================================
const TRAFFIC_DEFAULT = ['M1', 'M85', 'M86', 'Hegyeshalom', 'Mosonmagyaróvár', 'Győr', 'Rajka', 'Bécs'];
const TRAFFIC_WORDS = ['baleset', 'dugó', 'torlódás', 'lezárás', 'lezárták', 'forgalomkorlátozás', 'terelés', 'várakozás', 'határátkelő', 'késés', 'vonatpótló', 'kamion', 'útlezárás', 'karambol', 'ónos', 'csúszós'];
async function readTraffic(words) {
  const w = [...new Set(words)].slice(0, 12);
  const q = '(' + w.map((x) => '"' + x + '"').join(' OR ') + ') (' + TRAFFIC_WORDS.slice(0, 10).join(' OR ') + ') when:1d';
  const items = (await readFeeds([['Közlekedés (Google Hírek)', gnews(q)]], 30)).map(splitTitle);
  return items.filter((it) => hit(it.title, TRAFFIC_WORDS) || hit(it.title, ['MÁV', 'GYSEV', 'Útinform', 'rendőrség']))
    .map((it) => ({ title: it.title, source: it.source, link: it.link, t: it.date || new Date().toISOString(), place: hit(it.title, w) }));
}

// =====================================================================
// 2) Pénztárca – benzinár-változás, MNB kamatdöntés, infláció (Google Hírek alapján)
// =====================================================================
const MONEY = {
  fuel: { q: '(benzin OR gázolaj OR üzemanyag) (drágul OR olcsóbb OR "csökken az ára" OR "emelkedik az ára" OR árváltozás) when:3d', must: [/benzin|gázolaj|gazolaj|üzemanyag|uzemanyag|tankol/i, /drág|olcsó|csökk|emelk|változ|forint|ft\b/i] },
  mnb: { q: '(MNB OR jegybank) (alapkamat OR kamatdöntés) when:7d', must: [/alapkamat|kamatdönt|kamatot|kamatcsökk|kamatemel/i] },
  infl: { q: '(KSH OR infláció) (infláció OR fogyasztói árak) when:14d', must: [/infláció|inflacio|fogyasztói ár/i] },
};
async function readMoney() {
  const out = {};
  for (const [k, m] of Object.entries(MONEY)) {
    const items = (await readFeeds([[{ fuel: 'Benzinár (Google Hírek)', mnb: 'MNB (Google Hírek)', infl: 'Infláció (Google Hírek)' }[k], gnews(m.q)]], k === 'fuel' ? 72 : k === 'mnb' ? 168 : 336)).map(splitTitle);
    out[k] = items.filter((it) => m.must.every((re) => re.test(it.title))).slice(0, 8)
      .map((it) => ({ title: it.title, source: it.source, link: it.link, t: it.date || null }));
  }
  // átlagár keresése a címekben („… 589 forint …”) – csak tájékoztató
  const price = (re) => { for (const it of out.fuel || []) { const m = it.title.match(re); if (m) return +m[1].replace(',', '.'); } return null; };
  out.fuelPrice = { benzin: price(/benzin[^0-9]{0,40}(\d{3}(?:[,.]\d)?)\s*(?:Ft|forint)/i), gazolaj: price(/gázolaj[^0-9]{0,40}(\d{3}(?:[,.]\d)?)\s*(?:Ft|forint)/i) };
  out.nextMNB = nextMNB();
  return out;
}

// =====================================================================
// 3) Sport – foci (ESPN eredmény-adatok) és Forma–1 (Jolpica, az Ergast utódja)
// =====================================================================
const LEAGUES = { 'hun.1': 'NB I', 'uefa.champions': 'Bajnokok Ligája', 'uefa.europa': 'Európa-liga', 'uefa.europa.conf': 'Konferencia-liga', 'eng.1': 'Premier League', 'esp.1': 'La Liga', 'ger.1': 'Bundesliga', 'ita.1': 'Serie A', 'fra.1': 'Ligue 1', 'fifa.world': 'Vb', 'uefa.nations': 'Nemzetek Ligája', 'fifa.worldq.uefa': 'Vb-selejtező' };
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
const dayList = (full) => (full ? [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7] : [-1, 0]).map((k) => new Date(Date.now() + k * 86400e3));
const sportCache = {};   // liga → { full: időpont, days: { nap: [meccsek] } }
// ESPN (nemzetközi ligák) – naponként kérdezzük le (időszakot nem enged)
async function espnDay(l, d) {
  const r = await get('https://site.api.espn.com/apis/site/v2/sports/soccer/' + l + '/scoreboard?dates=' + ymd(d));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  return (j.events || []).map((e) => {
    const c = (e.competitions || [])[0] || {}, cs = c.competitors || [], h = cs.find((x) => x.homeAway === 'home') || cs[0] || {}, a = cs.find((x) => x.homeAway === 'away') || cs[1] || {};
    const st = (e.status || c.status || {}).type || {};
    return { id: String(e.id), t: e.date, state: st.state || 'pre', detail: st.shortDetail || st.detail || '', home: (h.team || {}).shortDisplayName || (h.team || {}).displayName || '?', away: (a.team || {}).shortDisplayName || (a.team || {}).displayName || '?', homeFull: (h.team || {}).displayName || '', awayFull: (a.team || {}).displayName || '', hs: h.score != null ? String(h.score) : '', as: a.score != null ? String(a.score) : '', hl: (h.team || {}).logo || '', al: (a.team || {}).logo || '' };
  });
}
// NB I: TheSportsDB (az ESPN nem tartalmazza)
const TSDB = { 'hun.1': 4690 };
async function tsdbDay(l, d) {
  const r = await get('https://www.thesportsdb.com/api/v1/json/123/eventsday.php?d=' + d.toISOString().slice(0, 10) + '&l=' + TSDB[l]);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  return (j.events || []).map((e) => {
    const s = String(e.strStatus || 'NS').toUpperCase(), post = /^(FT|AET|PEN|AWD|WO|MATCH FINISHED)$/.test(s), pre = /^(NS|TBD|PST|CANC|NOT STARTED|)$/.test(s);
    const t = e.strTimestamp ? e.strTimestamp.replace(/(\+00:00)?$/, '') + (/Z$/.test(e.strTimestamp) ? '' : 'Z') : e.dateEvent + 'T' + (e.strTime || '00:00:00') + 'Z';
    return { id: 'ts' + e.idEvent, t, state: post ? 'post' : pre ? 'pre' : 'in', detail: post ? 'vége' : pre ? '' : (e.strProgress ? e.strProgress + "'" : s), home: e.strHomeTeam || '?', away: e.strAwayTeam || '?', homeFull: e.strHomeTeam || '', awayFull: e.strAwayTeam || '', hs: e.intHomeScore != null ? String(e.intHomeScore) : '', as: e.intAwayScore != null ? String(e.intAwayScore) : '', hl: e.strHomeTeamBadge || '', al: e.strAwayTeamBadge || '' };
  });
}
async function readSport(leagues, wantF1) {
  const out = { leagues: {}, f1: null };
  for (const l of leagues.filter((x) => LEAGUES[x])) {
    const nm = 'Sport: ' + LEAGUES[l], c = sportCache[l] = sportCache[l] || { full: 0, days: {} };
    const full = Date.now() - c.full > 60 * 60e3;
    let ok = 0, err = null;
    for (const d of dayList(full)) {
      try { c.days[ymd(d)] = await (TSDB[l] ? tsdbDay(l, d) : espnDay(l, d)); ok++; } catch (e) { err = e; }
    }
    if (full && ok) c.full = Date.now();
    const keep = new Set(dayList(true).map(ymd)); for (const k of Object.keys(c.days)) if (!keep.has(k)) delete c.days[k];
    const ev = Object.values(c.days).flat().sort((x, y) => Date.parse(x.t) - Date.parse(y.t));
    if (ok) { out.leagues[l] = { name: LEAGUES[l], events: ev }; STATUS.feeds[nm] = { ok: true, n: ev.length, t: Date.now() }; }
    else STATUS.feeds[nm] = { ok: false, err: String(err && err.message || err).slice(0, 80), t: Date.now() };
  }
  if (wantF1) {
    try {
      const [nx, ls] = await Promise.all(['next', 'last/results'].map(async (p) => { const r = await get('https://api.jolpi.ca/ergast/f1/current/' + p + '.json'); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }));
      const rn = ((nx.MRData || {}).RaceTable || {}).Races || [], rl = ((ls.MRData || {}).RaceTable || {}).Races || [];
      const n = rn[0], l = rl[0];
      out.f1 = {
        next: n ? { round: n.round, name: n.raceName, circuit: (n.Circuit || {}).circuitName, country: ((n.Circuit || {}).Location || {}).country, t: n.date + 'T' + (n.time || '13:00:00Z'), quali: n.Qualifying ? n.Qualifying.date + 'T' + (n.Qualifying.time || '14:00:00Z') : null, sprint: n.Sprint ? n.Sprint.date + 'T' + (n.Sprint.time || '') : null } : null,
        last: l ? { round: l.round, season: l.season, name: l.raceName, date: l.date, podium: (l.Results || []).slice(0, 10).map((x) => ({ pos: x.position, name: (x.Driver || {}).givenName + ' ' + (x.Driver || {}).familyName, team: (x.Constructor || {}).name, time: (x.Time || {}).time || x.status })) } : null,
      };
      STATUS.feeds['Sport: Forma–1'] = { ok: true, n: 1, t: Date.now() };
    } catch (e) { STATUS.feeds['Sport: Forma–1'] = { ok: false, err: String(e.message || e).slice(0, 80), t: Date.now() }; }
  }
  return out;
}

// =====================================================================
// 4) Időjárás-riasztás (Open-Meteo előrejelzés alapján, a következő 24 órára)
// =====================================================================
async function wxAlerts(loc) {
  const r = await get('https://api.open-meteo.com/v1/forecast?latitude=' + loc.lat + '&longitude=' + loc.lon + '&hourly=temperature_2m,wind_gusts_10m,weather_code,snowfall,precipitation&forecast_days=2&timezone=Europe%2FBudapest');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return alertsFrom(await r.json());
}
function alertsFrom(j) {
  const h = j.hourly || {}, now = Date.now(), idx = (h.time || []).map((t, i) => [Date.parse(t + ':00'), i]).filter(([t]) => t >= now - 3600e3 && t <= now + 24 * 3600e3).map(([, i]) => i);
  if (!idx.length) return [];
  const at = (i) => new Date(Date.parse(h.time[i] + ':00')).toLocaleString('hu-HU', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const out = [], first = (pred) => idx.find(pred);
  let i;
  if ((i = first((k) => h.wind_gusts_10m[k] >= 70)) != null) out.push({ k: 'szel', ic: '💨', t: 'Viharos szél', d: 'Széllökések akár ' + Math.round(Math.max(...idx.map((k) => h.wind_gusts_10m[k]))) + ' km/h – ' + at(i) + '-tól' });
  if ((i = first((k) => [66, 67].includes(h.weather_code[k]))) != null) out.push({ k: 'onos', ic: '🧊', t: 'Ónos eső', d: 'Ónos eső várható ' + at(i) + ' körül – csúszós utak!' });
  if ((i = first((k) => h.weather_code[k] >= 95)) != null) out.push({ k: 'zivatar', ic: '⛈️', t: 'Zivatar', d: 'Zivatar várható ' + at(i) + ' körül' });
  const snow = idx.reduce((s, k) => s + (h.snowfall[k] || 0), 0);
  if (snow >= 5) out.push({ k: 'ho', ic: '❄️', t: 'Havazás', d: 'Kb. ' + Math.round(snow) + ' cm hó a következő 24 órában' });
  const rain = idx.reduce((s, k) => s + (h.precipitation[k] || 0), 0);
  if (rain >= 25 && !out.some((x) => x.k === 'zivatar')) out.push({ k: 'eso', ic: '🌧️', t: 'Sok csapadék', d: 'Kb. ' + Math.round(rain) + ' mm eső a következő 24 órában' });
  const tmax = Math.max(...idx.map((k) => h.temperature_2m[k])), tmin = Math.min(...idx.map((k) => h.temperature_2m[k]));
  if (tmax >= 33) out.push({ k: 'hoseg', ic: '🥵', t: 'Hőség', d: 'Akár ' + Math.round(tmax) + ' °C' });
  if (tmin <= -10) out.push({ k: 'fagy', ic: '🥶', t: 'Erős fagy', d: 'Akár ' + Math.round(tmin) + ' °C' });
  return out;
}

// =====================================================================
// 5) Feliratkozás-frissítés: ha a telefon értesítési kódja megváltozott, az app feltölti az újat
//    (titkosítva, a beallitasok ágra: sub-<kulcs-azonosító>.enc), és a szerver azt használja.
// =====================================================================
const pubId = (c) => crypto.createHash('sha256').update(String(c.vapidPublic || '')).digest('hex').slice(0, 16);
async function refreshSubs(cfgs) {
  const repo = process.env.GITHUB_REPOSITORY; let n = 0;
  await Promise.all(cfgs.map(async (c) => {
    if (c._mb !== undefined) return;
    try {
      let txt = null;
      if (process.env.BEALLITAS_DIR) { try { txt = require('node:fs').readFileSync(require('node:path').join(process.env.BEALLITAS_DIR, 'sub-' + pubId(c) + '.enc'), 'utf8'); } catch (e) {} }
      else if (repo) { const r = await get('https://raw.githubusercontent.com/' + repo + '/beallitasok/sub-' + pubId(c) + '.enc?t=' + Date.now()); if (r.ok) txt = await r.text(); }
      if (!txt) return;
      const d = B.decrypt(c, txt);
      if (d && d.sub && d.sub.endpoint && d.sub.keys && d.sub.endpoint !== (c.sub || {}).endpoint) { c.sub = d.sub; c._refreshed = d.t || Date.now(); n++; }
    } catch (e) { console.warn('Feliratkozás-frissítés hiba:', e.message); }
  }));
  if (n) console.log(n + ' készülék új értesítési kódot használ (automatikus frissítés).');
  return n;
}

module.exports = { teamWords, readTraffic, readMoney, readSport, wxAlerts, alertsFrom, refreshSubs, pubId, hit, fold, bpDate, bpHM, nextMNB, MNB_DATES, LEAGUES, TRAFFIC_DEFAULT };
