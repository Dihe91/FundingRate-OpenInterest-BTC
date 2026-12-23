// Le traducteur : des chiffres en entrée, des phrases simples en sortie.
// La page en direct et le simulateur de la page « Comprendre » utilisent exactement ce fichier.

import { fr } from 'format';

// Seuils sur 24 heures, en %. En dessous du premier, on considère que ça ne bouge pas.
// Au-dessus du second, le mouvement est fort.
const BASE = {
  price: { BTC: [1, 4], ETH: [1.5, 5], autres: [2, 7] },
  oi:    { BTC: [2, 6], ETH: [2, 6],   autres: [3, 9] },
};

// Funding ramené à 8 heures, en %.
export const FUNDING = { veryLow: -0.02, low: -0.002, high: 0.015, veryHigh: 0.04 };

// Volume comparé à d'habitude (1 = comme d'habitude) : peu de monde sous le premier, beaucoup à partir du second.
// Essayé sur les vraies journées de 2018 à mai 2026 : une hausse sur dix se fait avec peu de monde, près d'un grand mouvement sur deux avec beaucoup.
export const VOLUME = { thin: .6, busy: 1.5 };

// Un prix bouge plus en 30 jours qu'en une journée : le seuil suit la racine carrée de la durée.
export function limits(sym, hours) {
  const k = Math.sqrt(Math.max(hours, 1) / 24);
  const pick = t => (t[sym] || t.autres).map(v => v * k);
  return { price: pick(BASE.price), oi: pick(BASE.oi) };
}

const step = (v, [flat, strong]) =>
  v == null || !isFinite(v) ? null : Math.abs(v) < flat ? 0 : Math.sign(v) * (Math.abs(v) >= strong ? 2 : 1);

export function levels({ sym, hours, dPrice, dOi, funding, volume }) {
  const L = limits(sym, hours);
  const g = funding == null || !isFinite(funding) ? null
    : funding >= FUNDING.veryHigh ? 2 : funding >= FUNDING.high ? 1
    : funding <= FUNDING.veryLow ? -2 : funding <= FUNDING.low ? -1 : 0;
  const v = volume == null || !isFinite(volume) ? null : volume >= VOLUME.busy ? 1 : volume < VOLUME.thin ? -1 : 0;
  return { p: step(dPrice, L.price), o: step(dOi, L.oi), g, v };
}

const PRICE = { 2: 'Il monte fort.', 1: 'Il monte.', 0: 'Il bouge peu.', '-1': 'Il baisse.', '-2': 'Il baisse fort.' };
const OI = {
  2: 'Beaucoup de nouveaux paris arrivent.', 1: 'De nouveaux paris arrivent.', 0: 'Le total des paris bouge peu.',
  '-1': 'Des paris se ferment.', '-2': 'Beaucoup de paris se ferment.',
};
const FUND = {
  2: 'Les acheteurs paient très cher pour garder leurs paris.', 1: 'Les acheteurs paient plus que d’habitude.',
  0: 'Niveau normal, les deux camps s’équilibrent.',
  '-1': 'Ce sont les vendeurs qui paient, un peu.', '-2': 'Les vendeurs paient cher pour garder leurs paris.',
};
const VOL = { 1: 'Beaucoup de monde participe.', 0: 'Rien d’inhabituel.', '-1': 'Peu de monde participe.' };

// Prix (signe) puis open interest (signe) : titre, titre si le mouvement est fort, explication, version courte.
const CASES = {
  '1,1':   ['Les acheteurs mènent', 'Les acheteurs mènent largement',
            'Le prix monte et de nouveaux paris arrivent : la hausse est portée par de l’argent frais.', 'Acheteurs en tête'],
  '1,0':   ['Ça monte, sans nouveaux paris', 'Ça monte fort, sans nouveaux paris',
            'Le prix monte, mais le total des paris ne bouge pas. Ce sont sans doute de vrais achats, pas des paris à crédit.', 'Monte sans levier'],
  '1,-1':  ['Les vendeurs lâchent prise', 'Les vendeurs s’enfuient',
            'Le prix monte alors que des paris se ferment. Ce sont sans doute des vendeurs qui rachètent pour sortir. Ce genre de hausse peut s’essouffler plus vite.', 'Vendeurs en fuite'],
  '-1,1':  ['Les vendeurs mènent', 'Les vendeurs mènent largement',
            'Le prix baisse et de nouveaux paris arrivent : de plus en plus de monde mise sur la baisse.', 'Vendeurs en tête'],
  '-1,0':  ['Ça baisse, sans nouveaux paris', 'Ça baisse fort, sans nouveaux paris',
            'Le prix recule, mais le total des paris ne bouge pas. Pas de ruée vers la sortie, pas d’attaque des vendeurs non plus.', 'Baisse ordinaire'],
  '-1,-1': ['Les acheteurs lâchent prise', 'Les acheteurs s’enfuient',
            'Le prix baisse et des paris se ferment. Des acheteurs sortent, parfois de force. Le marché se vide de ses excès.', 'Acheteurs en fuite'],
  '0,1':   ['La tension monte', 'La tension monte',
            'Le prix bouge peu, mais les paris s’accumulent. Cela peut précéder un grand mouvement, sans dire dans quel sens.', 'Tension qui monte'],
  '0,0':   ['C’est calme', 'C’est calme', 'Ni le prix ni les paris ne bougent vraiment. Le marché attend.', 'C’est calme'],
  '0,-1':  ['Des joueurs quittent la table', 'Des joueurs quittent la table',
            'Le prix bouge peu et des paris se ferment. L’intérêt retombe.', 'Intérêt en baisse'],
};
const NO_OI = {
  1:    ['Ça monte', 'Ça monte fort', 'Ça monte'],
  '-1': ['Ça baisse', 'Ça baisse fort', 'Ça baisse'],
  0:    ['Le prix bouge peu', 'Le prix bouge peu', 'Le prix bouge peu'],
};

function watch(p, o, g, v) {
  if (g === 2) return `Le funding. S’il redescend vers 0,01 % sans ${p < 0 ? 'nouvelle ' : ''}chute du prix, le risque se dégonfle.`;
  if (g === -2) return 'Le funding. S’il remonte vers zéro sans envolée du prix, la pression retombe.';
  if (o === null) return 'Dès que l’open interest revient, le site pourra dire si de l’argent frais arrive.';
  if (v === -1 && o >= 0 && p !== 0) return p > 0 ? 'Le volume. S’il augmente avec le prix, la hausse devient plus solide.' : 'Le volume. S’il augmente, c’est que de plus en plus de monde vend.';
  if (p > 0 && o > 0) return (g === 1 ? 'Les acheteurs commencent à payer plus cher. ' : '') + 'Tant que les paris augmentent avec le prix, la hausse garde son soutien.';
  if (p > 0 && o === 0) return 'L’arrivée de nouveaux paris. Elle donnerait de la vitesse à la hausse, mais aussi plus de risque.';
  if (p > 0) return 'Est-ce que les paris reviennent ? Sans eux, la hausse manque de soutien.';
  if (p < 0 && o > 0) return 'Tant que les paris augmentent pendant la baisse, la pression des vendeurs continue.';
  if (p < 0 && o === 0) return 'Si les paris se mettent à augmenter, c’est sans doute que les vendeurs attaquent.';
  if (p < 0) return 'Le moment où les paris arrêtent de diminuer. Le gros des départs est alors souvent passé.';
  if (o > 0) return 'Le sens dans lequel le prix va partir. Le mouvement peut être rapide.';
  if (o === 0) return 'Rien de particulier. Un changement de l’open interest donnerait le premier signe.';
  return 'Moins de paris, c’est souvent moins de mouvement dans l’immédiat.';
}

// ---------- Sain ou pas ? ----------

// Les liquidations comptent quand elles dépassent 2,5 fois la normale, du côté qui pousse le prix.
export const FORCED = 2.5;
export const HEALTH = {
  sain:   { icon: 'ok',    label: 'Mouvement plutôt sain' },
  levier: { icon: 'alert', label: 'Attention, trop de levier' },
  force:  { icon: 'bolt',  label: 'Mouvement forcé' },
  doute:  { icon: 'dots',  label: 'À confirmer' },
  calme:  { icon: 'equal', label: 'Pas de grand mouvement' },
};

// liq : { ratio (1 = comme d'habitude), side (1 : surtout des vendeurs fermés de force, -1 : surtout des acheteurs) } ou null
// v : -1 (peu d'échanges), 0 (comme d'habitude), 1 (beaucoup) ou null
function health(p, o, g, liq, v) {
  const up = p > 0, hot = Math.abs(g) === 2 || (Math.abs(g) === 1 && o === 2), wave = liq ? ' ni vague de liquidations' : '';
  const out = (key, reason) => ({ key, ...HEALTH[key], reason: fr(reason) });
  if (hot) {
    if (p === 0) return out('levier', 'Le prix bouge peu, mais beaucoup de monde parie à crédit. Ça peut partir d’un coup.');
    if (g > 0) return out('levier', up ? 'Beaucoup d’acheteurs parient à crédit et paient cher pour rester. Ce genre de hausse peut se dégonfler d’un coup.' : 'Beaucoup d’acheteurs à crédit sont encore là. S’ils sont forcés de vendre, la baisse peut accélérer.');
    return out('levier', up ? 'Beaucoup de vendeurs parient à crédit. S’ils sont forcés de racheter, le prix peut s’emballer puis retomber.' : 'Beaucoup de vendeurs parient à crédit. Un rebond brutal est possible.');
  }
  if (p === 0) return out('calme', 'Rien d’inhabituel dans les chiffres.');
  if (liq && liq.ratio >= FORCED && liq.side === Math.sign(p)) {
    const n = Math.round(liq.ratio);
    return out('force', up ? `Des vendeurs ont été fermés de force, ${n} fois plus que d’habitude. Leurs rachats poussent le prix, et ça peut retomber ensuite.`
      : `Des acheteurs ont été fermés de force, ${n} fois plus que d’habitude. Leurs ventes enfoncent le prix, et ça peut se calmer ensuite.`);
  }
  if (o === null) return out('doute', 'L’open interest manque pour l’instant, impossible de trancher.');
  if (o < 0) return out('doute', up ? 'Le prix monte pendant que des paris se ferment. Il faut voir si de l’argent frais prend le relais.' : 'Le prix baisse pendant que des paris se ferment. Il faut voir si les départs s’arrêtent.');
  if (v === -1) return out('doute', up ? 'Le prix monte, mais il y a peu d’échanges. Une hausse avec si peu de monde retombe plus souvent.' : 'Le prix baisse, mais il y a peu d’échanges. Il faut voir si d’autres vendeurs suivent.');
  const many = v === 1;
  if (!up) return out('sain', `Pas d’excès de levier${wave}` + (many ? '. La baisse est bien réelle : beaucoup de monde y participe.' : '. C’est une baisse ordinaire.'));
  return out('sain', o > 0 ? `De nouveaux paris arrivent, sans excès de levier${wave}.` + (many ? ' Beaucoup de monde participe.' : '')
    : `Pas d’excès de levier${wave}` + (many ? ', et beaucoup de monde participe' : '') + '. Ce sont plutôt de vrais achats.');
}

// « 4 fois plus que d'habitude »
export const often = r => r == null ? '' : r >= FORCED ? `${Math.round(r)} fois plus que d’habitude` : r >= 1.5 ? 'plus que d’habitude' : r >= .6 ? 'comme d’habitude' : 'moins que d’habitude';

// Traduit des niveaux déjà classés (p, o, g valent -2, -1, 0, 1, 2 ou null ; v vaut -1, 0, 1 ou null).
export function phrase({ p, o, g, v = null, liq = null }) {
  if (p === null) return null;
  const sp = Math.sign(p), strong = Math.abs(p) === 2;
  let title, why, short;
  if (o === null) {
    const c = NO_OI[sp];
    title = strong ? c[1] : c[0]; short = c[2];
    why = 'L’open interest manque pour l’instant. Impossible de dire si de l’argent frais arrive ou s’en va.';
  } else {
    const c = CASES[sp + ',' + Math.sign(o)];
    title = strong ? c[1] : c[0]; why = c[2]; short = c[3];
  }
  const verdict = health(p, o, g, liq, v);
  if (verdict.key === 'doute' && v === -1 && o !== null && o >= 0) short = 'Peu de monde';
  return {
    p, o, g, v, title, why: fr(why), short,
    price: PRICE[p], oi: o === null ? 'Donnée indisponible pour l’instant.' : OI[o], funding: g === null ? 'Donnée indisponible pour l’instant.' : FUND[g], volume: v === null ? '' : VOL[v],
    watch: fr(watch(p, o, g, v)), health: verdict,
  };
}

export const translate = x => phrase({ ...levels(x), liq: x.liq });

// Le loyer payé sur 1 000 $ de pari pendant une journée, au taux actuel (funding en % par 8 h).
export const rentPerDay = funding => Math.abs(funding) / 100 * 1000 * 3;

// Une phrase pour tout le marché, à partir des traductions de chaque crypto.
export function market(list) {
  const r = list.filter(Boolean), n = r.length;
  if (!n) return null;
  const up = r.filter(x => x.p > 0).length, down = r.filter(x => x.p < 0).length, flat = n - up - down;
  const oi = r.filter(x => x.o > 0).length - r.filter(x => x.o < 0).length;
  const hot = r.filter(x => x.g > 0).length, cold = r.filter(x => x.g < 0).length;
  const part = k => k / n;
  let title = part(up) >= .8 ? 'Ça monte presque partout' : part(up) > .55 ? 'La plupart des cryptos montent'
    : part(down) >= .8 ? 'Ça baisse presque partout' : part(down) > .55 ? 'La plupart des cryptos baissent'
    : part(flat) > .55 ? 'Le marché est calme' : 'Le marché est partagé';
  title += oi / n >= .33 ? ', et de nouveaux paris arrivent' : oi / n <= -.33 ? ', et des paris se ferment' : '';
  const count = [[up, 'monte', 'montent'], [down, 'baisse', 'baissent'], [flat, 'bouge peu', 'bougent peu']]
    .filter(x => x[0]).map(([k, one, many]) => `${k} ${k > 1 ? many : one}`).join(', ');
  const rent = part(hot) >= .4 ? ' Les acheteurs paient plus que d’habitude.' : part(cold) >= .4 ? ' Ce sont surtout les vendeurs qui paient.' : '';
  return { title: title + '.', text: fr(`Sur ${n} cryptos : ${count}.${rent}`), up, down, flat };
}
