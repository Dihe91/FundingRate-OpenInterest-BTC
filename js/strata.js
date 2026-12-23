// Le paysage : trois collines qui partagent la même échelle de temps.
// La crête de chaque colline est la courbe : le prix au fond, l'open interest devant, le funding au premier plan.
// Le trait du prix s'épaissit quand il y a beaucoup d'échanges, comme un pinceau sur lequel on appuie.
import { valueAt, fundAt, readAt, pace } from 'feeds';
import { moment, BOLT } from 'format';

const NS = 'http://www.w3.org/2000/svg';
const el = (name, attrs = {}) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const LAYERS = ['price', 'oi', 'fund'];

// Épaisseurs possibles du trait du prix, et celle qui correspond à un rythme d'échanges (1 = comme d'habitude).
const BRUSH = [1.5, 2, 2.6, 3.3, 4.1, 5, 6, 7.2];
export const weight = pace => 2.6 * pace ** .62;
const AROUND = { '24h': 45 * 60e3, '7j': 6 * 3600e3, '30j': 12 * 3600e3 };   // on lisse, sinon le trait tremble

const range = pts => { let lo = Infinity, hi = -Infinity; for (const [, v] of pts) { if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; };

export class Strata {
  // box : l'élément qui contient les trois étiquettes [data-layer] ; onScrub(lecture | null) quand le doigt se déplace.
  constructor(box, onScrub) {
    this.box = box; this.onScrub = onScrub; this.shown = null; this.v = null;
    const svg = this.svg = el('svg', { 'aria-hidden': 'true' });
    this.days = svg.appendChild(el('g', { class: 'days' }));
    this.p = {};
    for (const l of LAYERS) this.p[l] = { hill: svg.appendChild(el('path', { class: 'hill ' + l })), ridge: svg.appendChild(el(l === 'price' ? 'g' : 'path', { class: 'ridge ' + l })) };
    this.brush = BRUSH.map(w => this.p.price.ridge.appendChild(el('path', { 'stroke-width': w })));
    this.zero = svg.appendChild(el('line', { class: 'zero' }));
    this.bolts = svg.appendChild(el('g', { class: 'bolts' }));
    this.halo = svg.appendChild(el('circle', { class: 'halo', r: 13 }));
    this.sun = svg.appendChild(el('circle', { class: 'sun', r: 7 }));
    this.axis = svg.appendChild(el('g', { class: 'axis' }));
    this.cursor = svg.appendChild(el('g', { class: 'cursor', visibility: 'hidden' }));
    this.cursor.append(el('line'), ...LAYERS.map(l => el('circle', { class: l, r: 5 })));
    box.prepend(svg);
    this.labels = Object.fromEntries(LAYERS.map(l => [l, box.querySelector(`[data-layer="${l}"]`)]));
    this.when = box.querySelector('.when');
    this.ro = new ResizeObserver(() => { if (this.v) this.draw(false); });
    this.ro.observe(box);
    this.touch();
  }

  set(v, animate) { this.v = v; this.draw(animate); }

  layout() {
    const W = this.box.clientWidth, H = this.box.clientHeight, foot = parseFloat(getComputedStyle(this.box).paddingBottom) || 0;
    const lab = l => this.labels[l]?.offsetHeight || 0, top = 22, axis = 24 + foot;
    const room = Math.max(60, H - top - axis - lab('oi') - lab('fund'));
    const hp = room * .46, ho = room * .27, hf = room * .27;
    const yo = top + hp, yf = yo + lab('oi') + ho;
    return { W, H, axis, foot,
      price: [top, top + hp], oi: [yo + lab('oi'), yo + lab('oi') + ho], fund: [yf + lab('fund'), yf + lab('fund') + hf],
      labelTop: { oi: yo, fund: yf } };
  }

  // Positions verticales de chaque crête, à intervalles réguliers, pour pouvoir passer d'une forme à l'autre.
  shape(G) {
    const { v } = this, n = Math.max(48, Math.min(240, Math.round(G.W / 3))), edge = this.edge(G), out = { n };
    const time = i => Math.min(v.t1, v.t0 + (v.t1 - v.t0) * (i / (n - 1)) * (G.W / edge));
    const put = (pts, [y0, y1], pad) => {
      const [lo, hi] = range(pts), d = hi - lo || Math.abs(hi) * .01 || 1;
      return Array.from({ length: n }, (_, i) => y1 - pad - (valueAt(pts, time(i)) - lo) / d * (y1 - y0 - pad));
    };
    out.price = put(v.price, G.price, 0);
    out.w = Array.from({ length: n }, (_, i) => i / (n - 1) * G.W > edge + 1 ? BRUSH[0] : v.vol ? weight(pace(v.vol, time(i), AROUND[v.key])) : 2.25);
    out.oi = v.oi ? put(v.oi, G.oi, 4) : null;
    if (v.fund) {
      const vals = v.fund.map(s => s.v), lo = Math.min(0, ...vals), hi = Math.max(.012, ...vals), [y0, y1] = G.fund;
      const y = f => y1 - 4 - (f - lo) / (hi - lo) * (y1 - y0 - 4);
      out.fund = Array.from({ length: n }, (_, i) => y(fundAt(v.fund, time(i))));
      out.zero = y(0);
    }
    return out;
  }
  edge(G) { return G.W - Math.min(26, G.W * .06); }           // la courbe s'arrête juste avant le bord, là où se pose le soleil

  draw(animate) {
    const { v } = this, G = this.G = this.layout();
    if (!v || G.W < 20 || G.H < 40) return;
    this.svg.setAttribute('viewBox', `0 0 ${G.W} ${G.H}`); this.svg.setAttribute('width', G.W); this.svg.setAttribute('height', G.H);
    for (const l of ['oi', 'fund']) if (this.labels[l]) this.labels[l].style.top = G.labelTop[l] + 'px';
    this.ticks(G);
    const n = v.bolts?.length || 0;
    while (this.bolts.children.length > n) this.bolts.lastChild.remove();
    while (this.bolts.children.length < n) { const g = this.bolts.appendChild(el('g')); g.append(el('circle', { r: 11 }), el('path', { d: BOLT, transform: 'translate(-6.4 -6.4) scale(.8)' })); }
    const to = this.shape(G), from = this.shown;
    cancelAnimationFrame(this.raf);
    if (!animate || calm.matches || !from || from.n !== to.n) { this.paint(G, to); return; }
    const start = performance.now(), mix = (a, b, k) => a && b ? b.map((y, i) => a[i] + (y - a[i]) * k) : b;
    const go = t => {
      const x = Math.min(1, (t - start) / 520), k = 1 - (1 - x) ** 3;
      this.paint(G, { n: to.n, price: mix(from.price, to.price, k), w: mix(from.w, to.w, k), oi: mix(from.oi, to.oi, k), fund: mix(from.fund, to.fund, k), zero: from.zero == null ? to.zero : from.zero + (to.zero - from.zero) * k });
      if (x < 1) this.raf = requestAnimationFrame(go);
    };
    this.raf = requestAnimationFrame(go);
  }

  paint(G, s) {
    this.shown = s;
    const x = i => (i / (s.n - 1) * G.W).toFixed(1);
    for (const l of LAYERS) {
      const { hill, ridge } = this.p[l], ys = s[l];
      const line = ys ? 'M' + ys.map((y, i) => x(i) + ' ' + y.toFixed(1)).join('L') : '';
      if (l === 'price') this.stroke(ys, s.w, x); else ridge.setAttribute('d', line);
      const flat = l === 'price' ? G.price[1] : G[l][1] - 4;
      hill.setAttribute('d', (line || `M0 ${flat}L${G.W} ${flat}`) + `L${G.W} ${G.H}L0 ${G.H}Z`);
    }
    const z = s.zero != null && s.fund;
    this.zero.setAttribute('visibility', z ? 'visible' : 'hidden');
    if (z) for (const [k, val] of Object.entries({ x1: 0, x2: G.W, y1: s.zero, y2: s.zero })) this.zero.setAttribute(k, val);
    for (const c of [this.sun, this.halo]) { c.setAttribute('cx', this.edge(G)); c.setAttribute('cy', s.price.at(-1)); }
    const put = [];                                           // deux éclairs trop proches se chevauchent : on garde le plus gros
    [...this.bolts.children].forEach((g, i) => {
      const px = Math.max(14, Math.min(this.edge(G) - 24, (this.v.bolts[i].t - this.v.t0) / (this.v.t1 - this.v.t0) * this.edge(G))), k = px / G.W * (s.n - 1), a = Math.floor(k), y = s.price[a] + (s.price[Math.min(s.n - 1, a + 1)] - s.price[a]) * (k - a);
      const hide = put.some(q => Math.abs(q - px) < 26); if (!hide) put.push(px);
      g.setAttribute('visibility', hide ? 'hidden' : 'inherit');
      g.setAttribute('transform', `translate(${px.toFixed(1)} ${Math.max(12, y - 15 - s.w[a] / 2).toFixed(1)})`);
    });
    if (this.z) { this.z.setAttribute('visibility', z ? 'visible' : 'hidden'); this.z.setAttribute('y', z ? s.zero - 6 : 0); }
  }

  // Le trait du prix : des segments rangés par épaisseur, avec des bouts ronds pour qu'on ne voie pas les raccords.
  stroke(ys, w, x) {
    const d = BRUSH.map(() => ''); let last = -1;
    for (let i = 1; i < ys.length; i++) {
      const want = (w[i - 1] + w[i]) / 2, k = BRUSH.reduce((a, b, j) => Math.abs(b - want) < Math.abs(BRUSH[a] - want) ? j : a, 0);
      d[k] += (k === last ? '' : `M${x(i - 1)} ${ys[i - 1].toFixed(1)}`) + `L${x(i)} ${ys[i].toFixed(1)}`; last = k;
    }
    this.brush.forEach((p, i) => p.setAttribute('d', d[i]));
  }

  ticks(G) {
    const { v } = this, span = v.t1 - v.t0, edge = this.edge(G), x = t => (t - v.t0) / span * edge;
    const texts = [], days = [], d = new Date(v.t0);
    d.setHours(0, 0, 0, 0);
    const small = G.W < 480;
    if (v.key === '24h') {
      const every = small ? 6 : 3;
      for (let i = 0; i < 60; i++) {
        const t = new Date(d); t.setHours(i * every);
        if (t > v.t1) break;
        if (t < v.t0) continue;
        const h = t.getHours();
        texts.push([+t, h === 0 ? 'minuit' : h === 12 ? 'midi' : h + ' h']);
      }
    } else {
      const long = v.key === '30j', name = new Intl.DateTimeFormat('fr-FR', long ? { day: 'numeric', month: 'short' } : { weekday: 'short' });
      const every = long ? (small ? 7 : 4) : 1;
      for (let i = 1; i < 40; i++) {
        const t = new Date(d); t.setDate(d.getDate() + i);
        if (t > v.t1) break;
        if (!long) { days.push(+t); if (+t + 12 * 3600e3 < v.t1) texts.push([+t + 12 * 3600e3, name.format(t)]); }
        else if (i % every === 0) { days.push(+t); texts.push([+t, name.format(t)]); }
      }
    }
    this.axis.replaceChildren(); this.days.replaceChildren();
    const y = G.H - G.foot - 9; let last = -99;
    for (const [t, txt] of texts) {
      const px = x(t), half = txt.length * 3.6;
      if (px - half < 6 || px + half > G.W - 6 || px - half < last + 12) continue;
      const e = el('text', { x: px, y, 'text-anchor': 'middle' }); e.textContent = txt; this.axis.append(e); last = px + half;
    }
    this.z = el('text', { x: G.W - 14, 'text-anchor': 'end', class: 'z' }); this.z.textContent = 'zéro'; this.axis.append(this.z);
    for (const t of days) this.days.append(el('line', { x1: x(t), x2: x(t), y1: 0, y2: G.H }));
  }

  // Le doigt remonte le temps : tout l'écran se relit à l'heure touchée.
  touch() {
    const { box } = this;
    const move = px => {
      if (!this.v || !this.G) return;
      const k = Math.max(0, Math.min(1, px / this.edge(this.G))), t = this.v.t0 + (this.v.t1 - this.v.t0) * k;
      this.at(t);
    };
    const end = () => { if (!this.on) return; this.on = false; this.at(null); };
    box.addEventListener('pointerdown', e => { if (e.target.closest('button,a')) return; this.on = true; move(e.clientX - box.getBoundingClientRect().left); });
    box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' ? !e.target.closest('button,a') : this.on) { this.on = true; move(e.clientX - box.getBoundingClientRect().left); } });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(n, e => { if (n === 'pointerup' && e.pointerType === 'mouse') return; end(); });
    box.addEventListener('keydown', e => {
      if (!this.v) return;
      const step = (this.v.t1 - this.v.t0) / 48, cur = this.cur ?? this.v.t1;
      if (e.key === 'ArrowLeft') this.at(Math.max(this.v.t0 + step, cur - step));
      else if (e.key === 'ArrowRight') this.at(cur + step >= this.v.t1 ? null : cur + step);
      else if (e.key === 'Escape') this.at(null);
      else return;
      e.preventDefault();
    });
    box.addEventListener('blur', () => { if (this.cur != null) this.at(null); });
  }

  at(t) {
    const { v, G } = this;
    this.cur = t;
    this.box.classList.toggle('scrubbing', t !== null);
    this.cursor.setAttribute('visibility', t === null ? 'hidden' : 'visible');
    if (t === null) { this.onScrub?.(null); return; }
    const x = (t - v.t0) / (v.t1 - v.t0) * this.edge(G), i = x / G.W * (this.shown.n - 1), [line, ...dots] = this.cursor.children;
    for (const [k, val] of Object.entries({ x1: x, x2: x, y1: 0, y2: G.H })) line.setAttribute(k, val);
    LAYERS.forEach((l, j) => {
      const ys = this.shown[l];
      dots[j].setAttribute('visibility', ys ? 'inherit' : 'hidden');
      if (ys) { const a = Math.floor(i), b = Math.min(ys.length - 1, a + 1); dots[j].setAttribute('cx', x); dots[j].setAttribute('cy', ys[a] + (ys[b] - ys[a]) * (i - a)); }
    });
    if (this.when) {
      this.when.textContent = moment(t, v.key === '24h');
      const w = this.when.offsetWidth; this.when.style.left = Math.max(8, Math.min(G.W - w - 8, x - w / 2)) + 'px';
    }
    this.onScrub?.(readAt(v, t));
  }
}

// Une petite colline seule, pour les tuiles et les illustrations. points : [[heure, valeur]].
// zero : garde le zéro dans l'échelle, pour le funding.
export function hillPath(points, w, h, top = 0, n = 48, zero = false) {
  if (!points?.length) return '';
  let [lo, hi] = range(points); if (zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  const d = hi - lo || 1, t0 = points[0][0], t1 = points.at(-1)[0];
  const ys = Array.from({ length: n }, (_, i) => h - (valueAt(points, t0 + (t1 - t0) * i / (n - 1)) - lo) / d * (h - top));
  return 'M' + ys.map((y, i) => (i / (n - 1) * w).toFixed(1) + ' ' + y.toFixed(1)).join('L');
}
