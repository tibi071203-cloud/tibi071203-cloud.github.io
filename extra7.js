// Napi Hírek – 13. kör: helyi hírek (Google Hírek: a megadott települések + Kisalföld), napindító összefoglaló
'use strict';
const { readFeeds, get } = require('./gen.js');

const gnews = (q) => 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=hu&gl=HU&ceid=HU:hu';
const split = (it) => { const m = it.title.match(/^(.*\S)\s+-\s+([^-]{2,40})$/); return m ? { ...it, title: m[1], source: m[2].trim() } : it; };
const LOCAL_DEFAULT = ['Mosonmagyaróvár', 'Moson', 'Győr', 'Hegyeshalom', 'Szigetköz'];

async function readLocal(words) {
  const w = [...new Set(words)].slice(0, 10);
  const q1 = '(' + w.map((x) => '"' + x + '"').join(' OR ') + ') when:2d';
  const items = []
    .concat((await readFeeds([['Helyi hírek (Google Hírek)', gnews(q1)]], 48)).map(split))
    .concat((await readFeeds([['Kisalföld (Google Hírek)', gnews('site:kisalfold.hu when:1d')]], 30)).map(split));
  const seen = new Set(), out = [];
  for (const it of items) {
    const k = it.title.toLowerCase().replace(/\W+/g, ' ').slice(0, 60); if (seen.has(k)) continue; seen.add(k);
    out.push({ title: it.title, source: it.source, link: it.link, t: it.date || new Date().toISOString() });
  }
  return out.sort((a, b) => Date.parse(b.t) - Date.parse(a.t)).slice(0, 40);
}

// ---------- ☀️ napindító: rövid időjárás-összefoglaló a napra ----------
const WMO = (c) => c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 57 ? '🌦️' : c <= 67 ? '🌧️' : c <= 77 ? '❄️' : c <= 82 ? '🌦️' : c <= 86 ? '🌨️' : '⛈️';
async function dayWeather(loc) {
  const r = await get('https://api.open-meteo.com/v1/forecast?latitude=' + loc.lat + '&longitude=' + loc.lon + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&hourly=precipitation_probability&forecast_days=1&timezone=Europe%2FBudapest');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(), d = j.daily, h = j.hourly || {};
  let when = '';
  if ((d.precipitation_probability_max || [0])[0] >= 50) {
    const hrs = (h.time || []).map((t, i) => [+t.slice(11, 13), h.precipitation_probability[i]]).filter(([, p]) => p >= 50).map(([x]) => x);
    if (hrs.length) { const a = hrs[0]; when = a < 12 ? ', délelőtt eső' : a < 18 ? ', délután eső' : ', este eső'; }
  }
  return WMO(d.weather_code[0]) + ' ' + Math.round(d.temperature_2m_min[0]) + '…' + Math.round(d.temperature_2m_max[0]) + '°C' + when;
}

module.exports = { readLocal, dayWeather, LOCAL_DEFAULT };
