import { COINS, BY, WINDOWS } from 'config';
import { state, onChange, load, loadAll, refreshNow, refreshDetails, refreshFlow, refreshMood, start, stop, restore, view, venuesFunding, VENUES } from 'feeds';
import { market, rentPerDay, often } from 'translate';
import { Strata, hillPath } from 'strata';
import * as f from 'format';
import { buildGuide, updateGuide } from 'guide';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), pages = { tout: $('.tout'), coin: $('.coin'), guide: $('.guide') };
const dark = matchMedia('(prefers-color-scheme: dark)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const read = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* refusé */ } };

const ui = { page: 'tout', coin: BY[read('cec-coin')] ? read('cec-coin') : 'BTC', key: '24h', scrub: null, failed: false };
const put = (e, txt) => { if (e.textContent !== txt) e.textContent = txt; };
const html = (e, h) => { if (e._h !== h) { e.innerHTML = h; e._h = h; } };
const pal = s => BY[s][dark.matches ? 'nuit' : 'jour'];

// ---------- Construction ----------

$('.index .coins').innerHTML = COINS.map(c => `<a href="#${c.s.toLowerCase()}" data-s="${c.s}" title="${c.name}">${c.s}</a>`).join('');

$('.tiles').innerHTML = COINS.map(c => `<a class="tile" href="#${c.s.toLowerCase()}" data-s="${c.s}">
  <svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path/></svg>
  <b>${c.s}</b><span class="nm">${c.name === c.s ? '&nbsp;' : c.name}</span><span class="tp">…</span><span class="tc"></span><span class="ts"></span></a>`).join('');

for (const box of $$('.period')) {
  box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Durée observée');
  box.innerHTML = Object.entries(WINDOWS).map(([k, w]) => `<button type="button" data-k="${k}" aria-label="${w.since.replace('en ', '')}">${w.label}</button>`).join('');
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setKey(b.dataset.k); });
}

const strata = new Strata($('.strata'), r => {
  // Pendant qu'on remonte le temps, la conclusion change mais le paysage ne doit pas bouger sous le doigt.
  const box = $('.verdict'); if (r && !ui.scrub) box.style.height = box.offsetHeight + 'px'; if (!r) box.style.height = '';
  ui.scrub = r; paintCoin();
});

// Sur un écran étroit, le paysage remplit tout ce qui reste sous la conclusion.
function fit() {
  const box = $('.strata'), narrow = getComputedStyle($('.left', pages.coin)).display === 'contents';
  const h = narrow ? Math.max(255, pages.coin.clientHeight - box.offsetTop - 34) + 'px' : '';   // 34 px laissent deviner la suite
  if (box.style.height !== h) box.style.height = h;
}
new ResizeObserver(() => { if (ui.page === 'coin') fit(); }).observe(pages.coin);
buildGuide(pages.guide);

// ---------- Couleurs ----------

function theme() {
  const c = pal(ui.coin), root = document.documentElement.style, night = dark.matches;
  for (const k in c) root.setProperty('--' + k, c[k]);
  const bg = ui.page === 'tout' ? (night ? '#000000' : '#ffffff') : ui.page === 'coin' ? c.sky : c.paper;
  root.setProperty('--bg', bg);
  root.setProperty('--fg', ui.page === 'tout' ? (night ? '#ffffff' : '#000000') : ui.page === 'coin' ? c.ink : c.text);
  root.setProperty('--edge', ui.page === 'tout' ? '#000000' : c.s3);
  $('meta[name="theme-color"]').content = bg;
  for (const a of $$('.index .coins a, .tile')) {
    const p = pal(a.dataset.s);
    const v = BY[a.dataset.s].jour, deep = v.ink === '#ffffff', [b, h] = deep ? [v.sky, v.s1] : [v.s1, v.s2];   // l'index et la mosaïque gardent leurs couleurs vives la nuit
    const on = a.parentElement.className === 'coins' && ui.page === 'coin' && a.dataset.s === ui.coin;
    a.style.setProperty('--b', on ? p.sky : b); a.style.setProperty('--h', h); a.style.setProperty('--i', on ? p.ink : v.ink);
  }
}
dark.addEventListener('change', () => { theme(); paint(true); });

// ---------- Navigation ----------

function where() {
  const h = decodeURIComponent(location.hash.slice(1)).toUpperCase();
  return BY[h] ? ['coin', h] : h === 'COMPRENDRE' ? ['guide', ui.coin] : ['tout', ui.coin];
}

function show() {
  const [page, coin] = where(), changed = page !== ui.page || coin !== ui.coin;
  Object.assign(ui, { page, coin, scrub: null });
  app.dataset.view = page;
  for (const k in pages) pages[k].hidden = k !== page;
  for (const a of $$('.index a')) {
    const on = a.classList.contains('all') ? page === 'tout' : a.classList.contains('learn') ? page === 'guide' : page === 'coin' && a.dataset.s === coin;
    on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  }
  const cur = $('.index .coins [aria-current]');
  if (cur) { const b = cur.parentElement; b.scrollLeft = cur.offsetLeft - b.offsetLeft - (b.clientWidth - cur.offsetWidth) / 2; b.scrollTop = 0; }
  document.title = page === 'coin' ? `${BY[coin].name} en clair` : page === 'guide' ? 'Comprendre, Crypto en clair' : 'Crypto en clair';
  theme();
  if (changed) { pages[page].scrollTop = 0; const r = $('.right', pages[page]); if (r) r.scrollTop = 0; }
  if (page === 'coin') keep('cec-coin', coin);
  if (page !== 'tout') details(coin);
  paint(true);
}

function go() {
  if (!document.startViewTransition || calm.matches || document.hidden) { show(); return; }
  const [page, coin] = where(), tile = $(`.tile[data-s="${page === 'coin' ? coin : ui.coin}"]`);
  const opens = ui.page === 'tout' && page === 'coin', closes = ui.page === 'coin' && page === 'tout';
  if (!opens && !closes) { show(); return; }
  if (opens) tile.style.viewTransitionName = 'crypto'; else pages.coin.style.viewTransitionName = 'crypto';
  const t = document.startViewTransition(() => {
    tile.style.viewTransitionName = pages.coin.style.viewTransitionName = '';
    show();
    (opens ? pages.coin : tile).style.viewTransitionName = 'crypto';
  });
  t.finished.finally(() => { tile.style.viewTransitionName = pages.coin.style.viewTransitionName = ''; });
}
addEventListener('hashchange', go);

// Glisser le doigt sur le titre ou la conclusion : crypto suivante ou précédente.
for (const zone of [$('.head'), $('.verdict')]) {
  let from = null;
  zone.addEventListener('pointerdown', e => { from = e.pointerType === 'mouse' ? null : [e.clientX, e.clientY]; });
  zone.addEventListener('pointerup', e => {
    if (!from) return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    const n = COINS.findIndex(c => c.s === ui.coin) + (dx < 0 ? 1 : -1);
    location.hash = COINS[(n + COINS.length) % COINS.length].s.toLowerCase();
  });
}

async function setKey(k) {
  if (k === ui.key) return;
  ui.key = k; ui.scrub = null; memo.clear();
  paint(true);
  await loadAll(k, ui.coin); paint(true);
}

// ---------- Affichage ----------

// Quand un chiffre hésite autour d'un seuil, la phrase attend 8 secondes avant de changer. Un vrai mouvement passe tout de suite.
const memo = new Map();
function steady(v) {
  const id = v.sym + v.key, s = v.say, now = [s.p, s.o, s.g, s.health.key].join(), m = memo.get(id), t = Date.now();
  if (!m || m.now === now) { memo.set(id, { now, say: s }); return s; }
  if (m.next !== now) { m.next = now; m.t = t; }
  const jump = s.health.key !== m.say.health.key && s.p !== m.say.p || ['p', 'o', 'g'].some(k => m.say[k] === null || s[k] === null || Math.abs(s[k] - m.say[k]) >= 2);
  if (!jump && t - m.t < 8000) return { ...m.say, volume: s.volume };
  memo.set(id, { now, say: s }); return s;
}

const views = {};
function current(sym) { const v = view(sym, ui.key); if (v) { v.say = v.say && steady(v); views[sym] = v; } return v; }

function paint(animate) {
  for (const b of $$('.period button')) b.setAttribute('aria-pressed', b.dataset.k === ui.key);
  if (ui.page === 'tout') paintTout(); else if (ui.page === 'coin') { const v = current(ui.coin); paintCoin(); fit(); if (v) strata.set(v, animate); } else updateGuide(current(ui.coin), ui.key);
}

const RETRY = 'Le site réessaie tout seul. Si ça dure, vérifie ta connexion, puis <button type="button" class="again">recharge les chiffres</button>.';

function status() {
  if (state.savedAt) return `Chiffres de ${f.hour(state.savedAt)}, mise à jour…`;
  if (state.live) return 'En direct';
  return 'Connexion…';
}

// Dit l'heure des chiffres quand ils ne sont plus en direct.
const age = () => state.savedAt ? 'chiffres de ' + f.hour(state.savedAt) : !state.live && state.lastTick && Date.now() - state.lastTick > 20e3 ? 'chiffres de ' + f.hour(state.lastTick) : '';

function paintTout() {
  const all = COINS.map(c => [c, current(c.s)]);
  const m = market(all.map(([, v]) => v?.say));
  const [h, p] = [$('.market h1'), $('.market .m-words p')];
  if (m) {
    put(h, m.title);
    const mood = state.mood;
    const who = k => all.filter(([, v]) => v?.say?.health.key === k).map(([c]) => c.s), risky = who('levier'), forced = who('force');
    const names = l => l.length > 4 ? `${l.length} cryptos` : l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l.at(-1) : l[0];
    const flag = [[risky, 'alert', 'Trop de levier'], [forced, 'bolt', 'Mouvement forcé']].filter(x => x[0].length).map(([l, k, txt]) => `<span class="flag">${f.icon(k)}${txt} sur ${names(l)}.</span>`).join('');
    html(p, `<span>${m.text}</span>` + flag + (mood == null ? '' : `<span>Humeur générale\u00a0: ${mood < 25 ? 'grosse peur' : mood < 45 ? 'peur' : mood <= 55 ? 'neutre' : mood <= 75 ? 'avidité' : 'grosse avidité'}, ${mood} sur 100.</span>`));
  } else if (ui.failed) {
    put(h, 'Les bourses ne répondent pas'); html(p, RETRY);
  }
  put($('.market .status'), ui.failed && !state.live ? (m ? 'Connexion perdue' : '') : status());
  $('.market .status').dataset.on = state.live && !state.savedAt ? '1' : '';
  for (const [c, v] of all) {
    const t = $(`.tile[data-s="${c.s}"]`), p = state.coins[c.s].price;
    if (!v) { if (p) put($('.tp', t), f.price(p)); continue; }
    put($('.tp', t), f.price(v.value));
    html($('.tc', t), f.arrow(Math.sign(Math.round(v.dPrice * 10))) + f.pctPlain(v.dPrice));
    html($('.ts', t), v.say ? `<span>${v.say.short}</span>${v.say.health.key === 'calme' ? '' : f.icon(v.say.health.icon)}` : '');
    t.setAttribute('aria-label', `${c.name}, ${f.price(v.value)}, ${f.pct(v.dPrice)}. ${v.say ? v.say.title + '. ' + v.say.health.label : ''}`);
    $('path', t).setAttribute('d', hillPath(v.price, 100, 48, 2) + 'L100 50L0 50Z');
  }
}

function paintCoin() {
  const c = BY[ui.coin], v = views[ui.coin]?.key === ui.key ? views[ui.coin] : null, page = pages.coin, w = WINDOWS[ui.key];
  put($('.head h1', page), c.name);
  if (!v) {
    const p = state.coins[ui.coin].price;
    put($('.px', page), f.price(p)); html($('.ch', page), ''); put($('.verdict h2', page), !ui.failed ? 'Lecture des chiffres…' : p ? 'Le prix arrive, pas l’historique' : 'Les bourses ne répondent pas');
    html($('.why', page), ui.failed ? RETRY : '');
    page.classList.add('empty'); return;
  }
  page.classList.remove('empty'); $('.strata').classList.toggle('on', !!state.live && !state.savedAt);
  const r = ui.scrub || v, s = r.say, past = !!ui.scrub;
  put($('.px', page), f.price(r.value));
  html($('.ch', page), `${f.arrow(Math.sign(Math.round(r.dPrice * 10)))}<b>${f.pctPlain(r.dPrice)}</b> <span>${past ? 'à ce moment-là' : age() || f.fr(w.since)}</span>`);
  put($('.verdict h2', page), s.title); html($('.why', page), f.esc(s.why));
  const hz = s.health, box = $('.health', page);
  html($('b', box), f.icon(hz.icon) + hz.label); put($('p', box), hz.reason); box.dataset.k = hz.key;
  put($('.reason h3', page), hz.label); put($('.reason p', page), hz.reason);

  const oiUsd = r.oiValue == null ? null : r.oiValue * r.value, rent = r.funding == null ? null : rentPerDay(r.funding);
  const [oi, fu] = $$('.cap', page);
  put($('output', oi), f.big(oiUsd)); html($('p', oi), `<b>${s.o === null ? '' : f.pct(r.dOi)}</b> <span>${s.oi}</span>`);
  put($('output', fu), f.fund(r.funding)); html($('p', fu), `<span>${s.funding}</span>`);

  const [a, b, d, e] = $$('.nums > div', page), vol = r.volume;
  put($('.v', a), f.pct(r.dPrice)); put($('.s', a), s.price);
  put($('.v', b), s.o === null ? '…' : f.pct(r.dOi)); put($('.s', b), s.oi + (oiUsd ? ` ${f.big(oiUsd)} sur la table.` : ''));
  put($('.v', d), f.fund(r.funding));
  put($('.s', d), s.funding + (rent == null ? '' : rent < .005 ? '' : ` Pour 1\u00a0000\u00a0$ misés à la ${r.funding >= 0 ? 'hausse' : 'baisse'}, ${f.dollars(rent)} par jour.`));
  e.hidden = !vol;
  if (vol) {
    put($('.v', e), f.big(vol.usd));
    put($('.s', e), `Échangés ${past ? 'jusque-là' : f.fr(w.since)}${vol.usual ? `, contre ${f.big(vol.usual)} d’habitude` : ''}. ${s.volume ? s.volume + ' ' : ''}Plus le trait du prix est épais, plus ça s’échange.`);
  }
  put($('.watch p', page), s.watch);

  const q = r.liqSum, liq = $('.liq', page); liq.hidden = !q;
  if (q) {
    const say = often(q.ratio), side = q.side > 0 ? 'surtout des vendeurs' : q.side < 0 ? 'surtout des acheteurs' : 'autant d’acheteurs que de vendeurs';
    put($('.l-say', liq), q.usd < 1 ? 'Aucun pour l’instant.' : (say ? say.charAt(0).toUpperCase() + say.slice(1) + ', ' + side : side.charAt(0).toUpperCase() + side.slice(1)) + '.');
    const top = Math.max(1, ...v.liq.bars.map(b => Math.max(b[1], b[2])));
    html($('.bars', liq), v.liq.bars.map(b => `<i class="${past && b[0] > r.at ? 'off' : ''}"><b style="height:${(b[2] / top * 100).toFixed(1)}%"></b><u style="height:${(b[1] / top * 100).toFixed(1)}%"></u></i>`).join(''));
    const last = state.coins[ui.coin].lastLiq;
    put($('.l-src', liq), f.fr(`En haut les vendeurs, en bas les acheteurs. ${f.money(q.usd)} ${past ? 'jusque-là' : w.since} sur Gate.${v.bolts.length ? ' Les éclairs sur la courbe marquent les pics.' : ''}${last && !past ? ` Dernier vu sur Binance : ${f.hour(last.t)}, un ${last.side > 0 ? 'vendeur' : 'acheteur'}, ${f.money(last.usd)}.` : ''}`));
  }

  const k = state.coins[ui.coin], crowd = $('.crowd', page), ven = $('.venues', page);
  crowd.hidden = !k.longShare;
  if (k.longShare) {
    const up = Math.round(k.longShare.v);
    put($('h3', crowd), `${up} comptes sur 100 misent sur la hausse`); $('.split i', crowd).style.width = up + '%';
    put($('p', crowd), `Les ${100 - up} autres misent sur la baisse. Source\u00a0: ${VENUES[k.longShare.venue]}.`);
  }
  const vf = venuesFunding(ui.coin); ven.hidden = vf.length < 2;
  if (vf.length > 1) {
    const max = Math.max(.02, ...vf.map(x => Math.abs(x.pct)));
    html($('ul', ven), vf.map(x => `<li class="${x.pct < 0 ? 'neg' : ''}"><span>${VENUES[x.venue]}</span><i><b style="width:${(Math.abs(x.pct) / max * 50).toFixed(1)}%"></b></i><em>${f.fund(x.pct)}</em></li>`).join(''));
  }
  const from = v.oiVenues.map(x => VENUES[x]).join(' et ');
  const hp = state.coins[ui.coin].hist[ui.key];
  put($('.src', page), `${state.savedAt ? status() + ' ' : ''}Prix, volume et funding\u00a0: ${VENUES[hp.priceFrom]}.${from ? ` Open interest\u00a0: ${from}.` : ''}`);
}

document.addEventListener('click', e => { if (e.target.closest('.again')) { ui.failed = false; paint(); refresh(); } });

// ---------- Rythme ----------

let dirty = false;
onChange(() => { dirty = true; });
setInterval(() => { if (dirty && !document.hidden && !ui.scrub) { dirty = false; paint(false); } }, 1000);

async function details(sym) { refreshNow(sym); refreshDetails(sym); refreshFlow(sym, ui.key); }
async function refresh() {
  const ok = await loadAll(ui.key, ui.page === 'tout' ? 'BTC' : ui.coin);
  ui.failed = !ok;
  memo.clear(); paint(true);
  for (const c of COINS) refreshNow(c.s);
}

const every = (ms, fn) => setInterval(() => { if (!document.hidden) fn(); }, ms);
every(15e3, () => { if (ui.failed) refresh(); });
every(30e3, () => { if (ui.page !== 'tout') details(ui.coin); });
every(120e3, () => COINS.forEach(c => refreshNow(c.s)));
every(300e3 + 5e3, () => loadAll(ui.key, ui.coin));
every(3600e3, refreshMood);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stop(); return; }
  start(); loadAll(ui.key, ui.coin).then(ok => { ui.failed = !ok; dirty = true; }); if (ui.page !== 'tout') details(ui.coin);
});
addEventListener('online', refresh);

// ---------- Départ ----------

ui.key = restore() || ui.key;
show();
start();
refresh();
refreshMood();
