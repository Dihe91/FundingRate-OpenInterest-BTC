// Nombres et dates à la française.
const nb = (v, d) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v).replace(/\u202f/g, '\u00a0');
const S = '\u00a0';

export const price = v => v == null ? '…' : nb(v, v >= 1000 ? 0 : v >= 100 ? 1 : v >= 1 ? 2 : 4) + S + '$';
export const pct = (v, d = 1) => v == null ? '…' : (v > 0 ? '+' : v < 0 ? '−' : '') + nb(Math.abs(v), Math.abs(v) >= 100 ? 0 : d) + S + '%';
export const pctPlain = v => v == null ? '…' : nb(Math.abs(v), Math.abs(v) >= 100 ? 0 : 1) + S + '%';
export const fund = v => v == null ? '…' : (v < 0 ? '−' : '') + nb(Math.abs(v), 4) + S + '%';
export const big = v => v == null ? '…' : v >= 1e9 ? nb(v / 1e9, 1) + S + 'Md$' : nb(v / 1e6, v >= 1e8 ? 0 : 1) + S + 'M$';
export const money = v => v >= 1e6 ? big(v) : nb(Math.round(v / 100) * 100, 0) + S + '$';
export const dollars = v => nb(v, 2) + S + '$';
export const whole = v => nb(v, 0);
export const times = v => nb(v, 1);
export const limit = v => nb(v, v < 10 && Math.abs(v - Math.round(v)) > .05 ? 1 : 0) + S + '%';
export const hour = t => { const d = new Date(t); return d.getHours() + S + 'h' + S + String(d.getMinutes()).padStart(2, '0'); };
export const moment = (t, short) => new Intl.DateTimeFormat('fr-FR', short ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' }).format(t) + (short ? ' ' + hour(t) : ', ' + new Date(t).getHours() + S + 'h');

const tri = 'M5 0l5 9H0z';
export const arrow = p => p === 0 || p == null
  ? '<svg class="ar" viewBox="0 0 10 9" aria-hidden="true"><path d="M0 1.5h10v2H0zM0 5.5h10v2H0z"/></svg>'
  : `<svg class="ar${p < 0 ? ' down' : ''}" viewBox="0 0 10 9" aria-hidden="true"><path d="${tri}"/></svg>`;

const ICONS = {
  ok: '<path d="M2.4 8.6 6.2 12.4 13.6 4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  alert: '<path fill-rule="evenodd" d="M8 .8 15.8 15H.2zM6.9 5.6v4.6h2.2V5.6zm0 5.7v2h2.2v-2z"/>',
  bolt: '<path d="M10.2 0 2.6 9.2h4.2L5.4 16l8-9.8H9z"/>',
  dots: '<path d="M1 6.4h3.2v3.2H1zm5.4 0h3.2v3.2H6.4zm5.4 0H15v3.2h-3.2z"/>',
  equal: '<path d="M2 4.2h12v2.6H2zm0 5h12v2.6H2z"/>',
};
export const BOLT = 'M10.2 0 2.6 9.2h4.2L5.4 16l8-9.8H9z';
export const icon = k => `<svg class="ic ${k}" viewBox="0 0 16 16" aria-hidden="true">${ICONS[k]}</svg>`;

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Espaces insécables là où le français en veut : « mots », deux-points, points d'interrogation, 1 000 $, 24 heures.
export const fr = s => s.replace(/« /g, '«' + S).replace(/ ([»:;?!%$])/g, S + '$1').replace(/(\d) (\d{3})/g, '$1' + S + '$2').replace(/(\d) (heures|jours|h\b|j\b|M)/g, '$1' + S + '$2');
export const frHtml = h => h.replace(/>([^<]+)</g, (m, t) => '>' + fr(t) + '<');
