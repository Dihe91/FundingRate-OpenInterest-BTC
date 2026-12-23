// Les données : le téléphone interroge directement les bourses, sans compte ni clé.
// Prix, volume et funding : Binance. Open interest : Binance + Bybit. Liquidations : Gate. Si une bourse ne répond pas, une autre prend le relais.
import { COINS, WINDOWS } from 'config';
import { translate } from 'translate';

const H = 3600e3;
const num = v => { const n = typeof v === 'string' ? parseFloat(v) : v; return Number.isFinite(n) ? n : null; };

export const VENUES = { binance: 'Binance', bybit: 'Bybit', okx: 'OKX', hyperliquid: 'Hyperliquid', gate: 'Gate' };

export const state = {
  coins: Object.fromEntries(COINS.map(c => [c.s, { price: null, funding: {}, oiNow: {}, longShare: null, lastLiq: null, usual: null, hist: {} }])),
  mood: null,          // indice peur / avidité, 0 à 100
  live: null,          // bourse qui envoie le prix en ce moment
  lastTick: 0,
  savedAt: 0,          // heure des chiffres gardés en mémoire, tant que rien de neuf n'est arrivé
  health: Object.fromEntries(Object.keys(VENUES).map(v => [v, { ok: null, fails: 0, until: 0 }])),
};

const listeners = new Set();
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = sym => listeners.forEach(fn => fn(sym));

// ---------- Requêtes ----------

let running = 0;
const queue = [];
const pump = () => { while (running < 10 && queue.length) { running++; const { job, ok, ko } = queue.shift(); job().then(ok, ko).finally(() => { running--; pump(); }); } };
const slot = job => new Promise((ok, ko) => { queue.push({ job, ok, ko }); pump(); });

async function getJson(url, body) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 9000);
  try {
    const r = await fetch(url, { signal: stop.signal, ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(timer); }
}

// Une bourse qui échoue trois fois de suite est laissée tranquille deux minutes.
function ask(venue, url, body) {
  const h = state.health[venue];
  if (h.until > Date.now()) return Promise.reject(new Error(venue + ' en pause'));
  return slot(() => getJson(url, body)).then(
    r => { Object.assign(h, { ok: true, fails: 0, until: 0 }); return r; },
    e => { h.fails++; if (h.fails >= 3) Object.assign(h, { ok: false, until: Date.now() + 120e3 }); throw e; });
}

const HL = 'https://api.hyperliquid.xyz/info';
const list = v => { if (!Array.isArray(v) || !v.length) throw new Error('réponse vide'); return v; };

// Bougies [début, ouverture, clôture, dollars échangés], de la plus ancienne à la plus récente. Leurs prix deviennent des points [heure, prix].
const toPoints = (rows, stepMs) => {
  const now = Date.now(), out = [[rows[0][0], rows[0][1]]];
  for (const [t, , c] of rows) out.push([Math.min(t + stepMs, now), c]);
  return out.filter(p => p[1] > 0);
};
const toBars = (rows, stepMs) => rows.map(([a, , , usd]) => [a, Math.min(a + stepMs, Date.now()), usd || 0]);   // [début, fin, dollars échangés]
const single = r => num(r.singleOpenInterest) ?? (num(r.openInterest) === null ? null : num(r.openInterest) / 2); // Bybit compte les deux côtés

const API = {
  binance: {
    candles: async (s, w) => list(await ask('binance', `https://fapi.binance.com/fapi/v1/klines?symbol=${s}USDT&interval=${w.binance}&limit=${w.n}`)).map(k => [k[0], num(k[1]), num(k[4]), num(k[7])]),
    oi: async (s, w) => list(await ask('binance', `https://fapi.binance.com/futures/data/openInterestHist?symbol=${s}USDT&period=${w.binance}&limit=${w.n}`)).map(r => [num(r.timestamp), num(r.sumOpenInterest)]),
    fund: async (s, w) => list(await ask('binance', `https://fapi.binance.com/fapi/v1/fundingRate?symbol=${s}USDT&limit=${w.fund}`)).map(r => [num(r.fundingTime), num(r.fundingRate)]),
  },
  bybit: {
    candles: async (s, w) => list((await ask('bybit', `https://api.bybit.com/v5/market/kline?category=linear&symbol=${s}USDT&interval=${w.bybit[0]}&limit=${w.n}`)).result.list).map(k => [num(k[0]), num(k[1]), num(k[4]), num(k[6])]).reverse(),
    oi: async (s, w) => list((await ask('bybit', `https://api.bybit.com/v5/market/open-interest?category=linear&symbol=${s}USDT&intervalTime=${w.bybit[1]}&limit=${Math.min(w.n, 200)}`)).result.list).map(r => [num(r.timestamp), single(r)]).reverse(),
    fund: async (s, w) => list((await ask('bybit', `https://api.bybit.com/v5/market/funding/history?category=linear&symbol=${s}USDT&limit=${w.fund}`)).result.list).map(r => [num(r.fundingRateTimestamp), num(r.fundingRate)]).reverse(),
  },
  okx: {
    candles: async (s, w) => list((await ask('okx', `https://www.okx.com/api/v5/market/candles?instId=${s}-USDT-SWAP&bar=${w.okx}&limit=${w.n}`)).data).map(k => [num(k[0]), num(k[1]), num(k[4]), num(k[7])]).reverse(),
    fund: async (s, w) => list((await ask('okx', `https://www.okx.com/api/v5/public/funding-rate-history?instId=${s}-USDT-SWAP&limit=${Math.min(w.fund, 100)}`)).data).map(r => [num(r.fundingTime), num(r.realizedRate) ?? num(r.fundingRate)]).reverse(),
  },
  hyperliquid: {
    candles: async (s, w) => list(await ask('hyperliquid', HL, { type: 'candleSnapshot', req: { coin: s, interval: w.hl, startTime: Date.now() - w.hours * H - w.step, endTime: Date.now() } })).map(k => [k.t, num(k.o), num(k.c), num(k.v) * num(k.c)]),
    fund: async (s, w) => {
      const start = Date.now() - w.hours * H - H, page = t => ask('hyperliquid', HL, { type: 'fundingHistory', coin: s, startTime: Math.floor(t) });
      const a = list(await page(start)), b = a.length >= 500 ? await page(a.at(-1).time + 1) : [];
      return [...a, ...b].map(r => [r.time, num(r.fundingRate)]);
    },
  },
};

// Liquidations : les barres de la période, et ce qu'on voit d'habitude en une journée. Rangées : [début, acheteurs fermés en $, vendeurs fermés en $].
const closed = async (s, interval, limit) => list(await ask('gate', `https://api.gateio.ws/api/v4/futures/usdt/contract_stats?contract=${s}_USDT&interval=${interval}&limit=${limit}`))
  .map(r => [num(r.time) * 1000, num(r.long_liq_usd) || 0, num(r.short_liq_usd) || 0]);
async function liquidations(s, [every, n, , days, skip]) {
  const [bars, daily] = every === '1d' ? await closed(s, '1d', days).then(d => [d.slice(-n), d]) : await Promise.all([closed(s, every, n), closed(s, '1d', days)]);
  const past = daily.slice(0, -skip);
  return { bars, perDay: past.length >= 3 ? past.reduce((t, r) => t + r[1] + r[2], 0) / past.length : null };
}

const first = async (kind, order, s, w) => {
  let why;
  for (const v of order) try { return { venue: v, rows: await API[v][kind](s, w) }; } catch (e) { why = e; }
  throw why;
};

// ---------- Historique ----------

const loading = new Map();
const FRESH = 5 * 60e3, ORDER = ['binance', 'bybit', 'okx', 'hyperliquid'];

// Ce qui s'échange d'habitude en une journée : la moyenne des semaines d'avant, sans les jours les plus extrêmes.
// Une seule demande de bougies d'un jour sert aux trois durées.
const DAYS = { step: 24 * H, n: 116, hours: 115 * 24, binance: '1d', bybit: ['D'], okx: '1Dutc', hl: '1d' };
async function usualVolume(sym) {
  const c = state.coins[sym];
  if (c.usual && Date.now() - c.usual.at < (c.usual.venue === 'binance' ? 6 * H : FRESH)) return;
  const { venue, rows } = await first('candles', ORDER, sym, DAYS);
  const typical = ([skip, days]) => {
    const d = rows.slice(0, -skip).slice(-days).map(r => r[3]).filter(v => v > 0).sort((a, b) => a - b), cut = Math.round(d.length / 10), kept = d.slice(cut, d.length - cut);
    return d.length >= 14 ? kept.reduce((a, b) => a + b, 0) / kept.length : null;
  };
  c.usual = { at: Date.now(), venue, day: Object.fromEntries(Object.entries(WINDOWS).map(([k, w]) => [k, typical(w.vol)])) };
}

export function load(sym, key, force) {
  const c = state.coins[sym], w = WINDOWS[key], id = sym + key;
  if (!force && c.hist[key]?.at > Date.now() - FRESH) return Promise.resolve();
  if (loading.has(id)) return loading.get(id);
  const job = Promise.allSettled([
    first('candles', ORDER, sym, w),
    API.binance.oi(sym, w), API.bybit.oi(sym, w),
    first('fund', ORDER, sym, w),
    liquidations(sym, w.liq),
    usualVolume(sym),
  ]).then(([candles, oiA, oiB, fund, liq]) => {
    const old = c.hist[key] || {}, val = r => r.status === 'fulfilled' ? r.value : null;
    const got = val(candles), price = got && toPoints(got.rows, w.step);
    if (!got && !old.price) throw new Error('aucune bourse ne répond');
    const good = rows => rows && rows.filter(p => p[1] > 0);
    c.hist[key] = {
      at: Date.now(),
      price: price || old.price, priceFrom: got?.venue || old.priceFrom,
      vol: got ? toBars(got.rows, w.step) : old.vol || null,
      oi: { binance: good(val(oiA)) || old.oi?.binance || null, bybit: good(val(oiB)) || old.oi?.bybit || null },
      fund: val(fund)?.rows || old.fund || null, fundFrom: val(fund)?.venue || old.fundFrom,
      liq: val(liq) || old.liq || null,
    };
    if (price) { state.savedAt = 0; c.price ??= price.at(-1)[1]; }
    if (c.price === null || (!state.live && price)) c.price = c.hist[key].price.at(-1)[1];
    emit(sym);
  }).finally(() => loading.delete(id));
  loading.set(id, job);
  return job;
}

// Charge toutes les cryptos : la crypto affichée d'abord, puis les autres.
export async function loadAll(key, firstSym) {
  const order = [...COINS].sort((a, b) => (b.s === firstSym) - (a.s === firstSym));
  const r = await Promise.allSettled(order.map(c => load(c.s, key)));
  if (r.some(x => x.status === 'fulfilled')) save(key);
  return r.some(x => x.status === 'fulfilled');
}

// ---------- Valeurs du moment ----------

export async function refreshNow(sym) {
  const c = state.coins[sym];
  await Promise.allSettled([
    ask('binance', `https://fapi.binance.com/fapi/v1/openInterest?symbol=${sym}USDT`).then(r => { c.oiNow.binance = num(r.openInterest) || c.oiNow.binance; }),
    ask('bybit', `https://api.bybit.com/v5/market/tickers?category=linear&symbol=${sym}USDT`).then(r => {
      const d = r.result.list[0];
      c.oiNow.bybit = single(d) || c.oiNow.bybit;
      c.funding.bybit = { rate: num(d.fundingRate), hours: num(d.fundingIntervalHour) || 8, next: num(d.nextFundingTime) };
      if (!state.live) c.price = num(d.lastPrice) ?? c.price;
    }),
  ]);
  emit(sym);
}

export async function refreshDetails(sym) {
  const c = state.coins[sym];
  await Promise.allSettled([
    ask('binance', `https://fapi.binance.com/fapi/v1/premiumIndex?symbol=${sym}USDT`).then(r => { setBinanceFunding(c, num(r.lastFundingRate), num(r.nextFundingTime)); }),
    ask('okx', `https://www.okx.com/api/v5/public/funding-rate?instId=${sym}-USDT-SWAP`).then(r => {
      const d = r.data[0], gap = Math.round((num(d.nextFundingTime) - num(d.fundingTime)) / H);
      c.funding.okx = { rate: num(d.fundingRate), hours: gap > 0 && gap <= 24 ? gap : 8, next: num(d.fundingTime) };
    }),
    ask('hyperliquid', HL, { type: 'metaAndAssetCtxs' }).then(([meta, ctx]) => {
      meta.universe.forEach((u, i) => { const k = state.coins[u.name]; if (k) k.funding.hyperliquid = { rate: num(ctx[i].funding), hours: 1 }; });
    }),
    ask('binance', `https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=${sym}USDT&period=5m&limit=1`)
      .then(r => { c.longShare = { v: num(list(r).at(-1).longAccount) * 100, venue: 'binance' }; })
      .catch(() => ask('bybit', `https://api.bybit.com/v5/market/account-ratio?category=linear&symbol=${sym}USDT&period=5min&limit=1`)
        .then(r => { c.longShare = { v: num(list(r.result.list)[0].buyRatio) * 100, venue: 'bybit' }; })),
  ]);
  emit(sym);
}

// Les dernières barres de volume et de liquidations, pour que le verdict suive un mouvement brusque.
export async function refreshFlow(sym, key) {
  const h = state.coins[sym].hist[key], w = WINDOWS[key];
  const join = (old, last) => [...old.filter(b => b[0] < last[0][0]), ...last];
  if (!h) return;
  await Promise.allSettled([
    h.vol && API[h.priceFrom].candles(sym, { ...w, n: 3, hours: 3 * w.step / H }).then(rows => { h.vol = join(h.vol, toBars(rows, w.step)); }),
    h.liq && closed(sym, w.liq[0], 2).then(rows => { h.liq = { ...h.liq, bars: join(h.liq.bars, rows) }; }),
  ]);
  emit(sym);
}

export async function refreshMood() {
  try { const r = await getJson('https://api.alternative.me/fng/?limit=1'); state.mood = num(r.data[0].value); emit(null); } catch { /* facultatif */ }
}

// Binance ne donne pas la durée entre deux paiements : on la lit dans les paiements déjà faits.
const gapHours = rows => {
  if (!rows || rows.length < 2) return 8;
  const g = rows.slice(1).map((r, i) => r[0] - rows[i][0]).sort((a, b) => a - b)[Math.floor((rows.length - 1) / 2)];
  return [1, 2, 4, 8].reduce((a, b) => Math.abs(b * H - g) < Math.abs(a * H - g) ? b : a);
};
const setBinanceFunding = (c, rate, next) => { if (rate !== null) c.funding.binance = { rate, next }; };

// ---------- Prix en direct ----------

const pair = s => s.toLowerCase() + 'usdt';
const strip = s => (s || '').replace(/USDT$/, '');
const SOCKETS = [
  { venue: 'binance',
    url: 'wss://fstream.binance.com/market/stream?streams=' + COINS.flatMap(c => ['@miniTicker', '@markPrice', '@forceOrder'].map(x => pair(c.s) + x)).join('/'),
    read: ({ data: d }) => d && (d.e === '24hrMiniTicker' ? { s: strip(d.s), price: num(d.c) } : d.e === 'markPriceUpdate' ? { s: strip(d.s), rate: num(d.r), next: num(d.T) }
      : d.e === 'forceOrder' ? { s: strip(d.o.s), liq: { t: num(d.o.T), side: d.o.S === 'SELL' ? -1 : 1, usd: (num(d.o.ap) || num(d.o.p)) * (num(d.o.z) || num(d.o.q)) } } : null) },
  { venue: 'bybit', url: 'wss://stream.bybit.com/v5/public/linear', hello: [{ op: 'subscribe', args: COINS.map(c => `tickers.${c.s}USDT`) }], ping: { op: 'ping' },
    read: m => m.topic?.startsWith('tickers.') && { s: strip(m.data.symbol || m.topic.slice(8)), price: num(m.data.lastPrice), rate: num(m.data.fundingRate), next: num(m.data.nextFundingTime), hours: num(m.data.fundingIntervalHour), oi: num(m.data.singleOpenInterest) } },
  { venue: 'hyperliquid', url: 'wss://api.hyperliquid.xyz/ws', hello: COINS.map(c => ({ method: 'subscribe', subscription: { type: 'activeAssetCtx', coin: c.s } })), ping: { method: 'ping' },
    read: m => m.channel === 'activeAssetCtx' && { s: m.data.coin, price: num(m.data.ctx.midPx) ?? num(m.data.ctx.markPx), rate: num(m.data.ctx.funding), hours: 1 } },
];

let ws = null, turn = 0, tries = 0, guard = 0, pinger = 0, retry = 0, awake = false;

function open() {
  clearTimeout(retry);
  const src = SOCKETS[turn], me = ws = new WebSocket(src.url);
  let alive = false;
  const lost = () => {
    if (ws !== me) return;
    ws = null; clearTimeout(guard); clearInterval(pinger);
    me.onclose = me.onerror = me.onmessage = null; try { me.close(); } catch { /* déjà fermée */ }
    state.live = null; emit(null);
    if (!awake) return;
    turn = alive ? 0 : (turn + 1) % SOCKETS.length;              // après une coupure on reprend par Binance, sinon on passe à la suivante
    tries = alive ? 0 : tries + 1;
    retry = setTimeout(open, Math.min(15e3, 400 * 2 ** Math.max(0, tries - SOCKETS.length)));
  };
  const watch = ms => { clearTimeout(guard); guard = setTimeout(lost, ms); };
  watch(8000);
  me.onopen = () => {
    (src.hello || []).forEach(m => me.send(JSON.stringify(m)));
    if (src.ping) pinger = setInterval(() => me.readyState === 1 && me.send(JSON.stringify(src.ping)), 20e3);
  };
  me.onmessage = e => {
    let m; try { m = src.read(JSON.parse(e.data)); } catch { return; }
    const c = m && state.coins[m.s];
    if (!c) return;
    alive = true; watch(20e3);
    if (m.price) { c.price = m.price; state.savedAt = 0; }
    if (m.rate !== null && m.rate !== undefined) {
      if (src.venue === 'binance') setBinanceFunding(c, m.rate, m.next);
      else c.funding[src.venue] = { ...c.funding[src.venue], rate: m.rate, ...(m.hours && { hours: m.hours }), ...(m.next && { next: m.next }) };
    }
    if (m.oi) c.oiNow.bybit = m.oi;
    if (m.liq?.usd > 0) c.lastLiq = m.liq;
    state.live = src.venue; state.lastTick = Date.now(); state.health[src.venue].ok = true;
    emit(m.s);
  };
  me.onclose = me.onerror = lost;
}

export function start() { if (awake) return; awake = true; turn = tries = 0; open(); }
export function stop() { awake = false; clearTimeout(retry); const s = ws; ws = null; clearTimeout(guard); clearInterval(pinger); if (s) { s.onclose = s.onerror = s.onmessage = null; s.close(); } state.live = null; }

// ---------- Ce que l'écran affiche ----------

export function valueAt(points, t) {
  if (!points?.length) return null;
  if (t <= points[0][0]) return points[0][1];
  let lo = 0, hi = points.length - 1;
  if (t >= points[hi][0]) return points[hi][1];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (points[m][0] <= t) lo = m; else hi = m; }
  const [a, va] = points[lo], [b, vb] = points[hi];
  return va + (vb - va) * (t - a) / (b - a || 1);
}
const clip = (points, t0, t1) => [[t0, valueAt(points, t0)], ...points.filter(p => p[0] > t0 && p[0] < t1), [t1, valueAt(points, t1)]];

// Additionne Binance et Bybit, heure par heure. S'il en manque une, on garde l'autre.
function sumOi(oi, now) {
  const parts = ['binance', 'bybit'].filter(v => oi[v]?.length > 1);
  if (!parts.length) return null;
  const base = oi[parts[0]], t = Date.now();
  const rows = base.map(([at]) => [at, parts.reduce((s, v) => s + valueAt(oi[v], at), 0)]).filter(p => p[0] < t - 30e3);
  rows.push([t, parts.reduce((s, v) => s + (now[v] || oi[v].at(-1)[1]), 0)]);
  return { rows, venues: parts };
}

// Le funding du moment, ramené à 8 heures et en %. Binance d'abord.
export function fundingNow(c, rows) {
  const v = ['binance', 'bybit', 'okx', 'hyperliquid'].find(k => c.funding[k]?.rate !== null && c.funding[k]?.rate !== undefined);
  if (!v) return null;
  const f = c.funding[v], hours = f.hours || (v === 'binance' ? gapHours(rows) : 8);
  return { pct: f.rate * 100 * 8 / hours, raw: f.rate * 100, hours, next: f.next, venue: v };
}

export function venuesFunding(sym) {
  const c = state.coins[sym], rows = c.hist['24h']?.fundFrom === 'binance' ? c.hist['24h'].fund : Object.values(c.hist).find(h => h.fundFrom === 'binance')?.fund;
  return Object.keys(VENUES).filter(v => c.funding[v]?.rate !== null && c.funding[v]?.rate !== undefined)
    .map(v => ({ venue: v, pct: c.funding[v].rate * 100 * 8 / (c.funding[v].hours || (v === 'binance' ? gapHours(rows) : 8)) }));
}

export function view(sym, key) {
  const c = state.coins[sym], h = c.hist[key], w = WINDOWS[key];
  if (!h?.price) return null;
  const now = state.savedAt || Date.now(), t0 = now - w.hours * H;
  const price = clip([...h.price.filter(p => p[0] < now - 1e3), [now, c.price ?? h.price.at(-1)[1]]], t0, now);
  const sum = sumOi(h.oi, state.savedAt ? {} : c.oiNow);
  const oi = sum && clip(sum.rows, t0, now);
  const fnow = fundingNow(c, h.fundFrom === 'binance' ? h.fund : null);
  let fund = null;
  if (h.fund?.length) {
    const g = gapHours(h.fund);
    fund = h.fund.map(([t, r]) => ({ a: t - g * H, b: t, v: r * 100 * 8 / g })).filter(s => s.b > t0);
    const last = h.fund.at(-1);
    if (last[0] < now) fund.push({ a: last[0], b: now, v: fnow ? fnow.pct : last[1] * 100 * 8 / g });
    for (let i = 1; i < fund.length; i++) fund[i].a = fund[i - 1].b;
    if (fund.length) fund[0].a = Math.min(fund[0].a, t0);
  } else if (fnow) fund = [{ a: t0, b: now, v: fnow.pct }];
  const v = { sym, key, t0, t1: now, price, oi, oiVenues: sum?.venues || [], fund, fnow, liq: h.liq && { ...h.liq, step: w.liq[2], bars: h.liq.bars.filter(b => b[0] + w.liq[2] / 2 > t0) } };
  v.vol = h.vol && { bars: h.vol.filter(b => b[1] > t0), perDay: c.usual?.venue === h.priceFrom ? c.usual.day[key] : null };
  v.bolts = peaks(v.liq);
  return Object.assign(v, readAt(v, now));
}

export const fundAt = (fund, t) => fund ? (fund.find(s => t < s.b) || fund.at(-1))?.v ?? null : null;

// Les trois plus gros pics de liquidations, s'ils sortent vraiment de l'ordinaire.
function peaks(liq) {
  if (!liq?.perDay) return [];
  const usual = liq.perDay * liq.step / (24 * H);
  return liq.bars.map(([t, l, s]) => ({ t: t + liq.step / 2, usd: l + s, side: s >= l ? 1 : -1 })).filter(b => b.usd >= 5 * usual && b.usd > 2e4).sort((a, b) => b.usd - a.usd).slice(0, 3);
}

// Ce qui a été fermé de force jusqu'à l'heure t, comparé à d'habitude sur la même durée.
function liqAt(liq, t0, t, live) {
  if (!liq) return null;
  const rows = live ? liq.bars : liq.bars.filter(b => b[0] + liq.step / 2 <= t), long = rows.reduce((s, b) => s + b[1], 0), short = rows.reduce((s, b) => s + b[2], 0), usd = long + short;
  const days = (t - t0) / (24 * H), share = usd ? short / usd : .5;
  return { long, short, usd, side: share >= .6 ? 1 : share <= .4 ? -1 : 0, ratio: liq.perDay && t - t0 > 3 * H ? usd / (liq.perDay * days) : null };
}

// Ce qui s'est échangé jusqu'à l'heure t, et ce qui s'échange d'habitude pendant la même durée.
// Avant douze heures on ne compare pas : l'heure de la journée compte trop.
function volAt(vol, t0, t) {
  if (!vol) return null;
  const usd = vol.bars.reduce((s, [a, b, v]) => s + v * Math.max(0, Math.min(b, t) - Math.max(a, t0)) / (b - a || 1), 0);
  const usual = vol.perDay && t - t0 >= 12 * H ? vol.perDay * (t - t0) / (24 * H) : null;
  return { usd, usual, ratio: usual ? usd / usual : null };
}

// Le rythme des échanges autour de l'heure t, comparé à d'habitude (1 = comme d'habitude). Il donne l'épaisseur du trait du prix.
export function pace(vol, t, around) {
  let usd = 0, ms = 0, all = 0, span = 0;
  for (const [a, b, v] of vol.bars) { if (b > t - around && a < t + around) { usd += v; ms += b - a; } all += v; span += b - a; }
  const usual = vol.perDay ? vol.perDay / (24 * H) : all / span;
  return ms && usual ? usd / ms / usual : 1;
}

// La lecture entre le bord gauche du graphique et l'heure t.
export function readAt(v, t) {
  const pct = pts => pts ? (valueAt(pts, t) / pts[0][1] - 1) * 100 : null;
  const live = t >= v.t1, hours = Math.max(1, (t - v.t0) / H);
  const r = { at: t, value: valueAt(v.price, t), dPrice: pct(v.price), oiValue: v.oi ? valueAt(v.oi, t) : null, dOi: pct(v.oi), funding: live && v.fnow ? v.fnow.pct : fundAt(v.fund, t), liqSum: liqAt(v.liq, v.t0, t, live), volume: volAt(v.vol, v.t0, t) };
  r.say = translate({ sym: v.sym, hours, dPrice: r.dPrice, dOi: r.dOi, funding: r.funding, volume: r.volume?.ratio, liq: r.liqSum?.ratio != null ? r.liqSum : null });
  return r;
}

// ---------- Mémoire du téléphone : pour afficher quelque chose dès l'ouverture ----------

const KEEP = 'crypto-en-clair-1';
function save(key) {
  try {
    const coins = {};
    for (const { s } of COINS) { const h = state.coins[s].hist[key]; if (h) coins[s] = { h, p: state.coins[s].price, f: state.coins[s].funding, u: state.coins[s].usual }; }
    localStorage.setItem(KEEP, JSON.stringify({ at: Date.now(), key, coins }));
  } catch { /* mémoire pleine ou refusée */ }
}
export function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(KEEP));
    if (!d || Date.now() - d.at > 24 * H || !WINDOWS[d.key]) return null;
    for (const [s, v] of Object.entries(d.coins)) if (state.coins[s]) { state.coins[s].hist[d.key] = { ...v.h, at: 0 }; state.coins[s].price = v.p; state.coins[s].funding = v.f || {}; state.coins[s].usual = v.u || null; }
    state.savedAt = d.at;
    return d.key;
  } catch { return null; }
}
