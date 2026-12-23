// La page « Comprendre ».
import { BY, COINS, WINDOWS } from 'config';
import { phrase, limits, levels, rentPerDay, FUNDING, FORCED, HEALTH, VOLUME, often } from 'translate';
import { state, VENUES } from 'feeds';
import { hillPath } from 'strata';
import * as f from 'format';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let root, bets = 5, rate = null, sim = { p: 1, o: 1, g: 0, l: 0, v: 0 };

const CHAPTERS = [['paris', 'Les paris'], ['prix', 'Prix'], ['oi', 'Open interest'], ['fund', 'Funding rate'], ['vol', 'Volume'], ['sain', 'Sain ou pas ?'], ['liq', 'Liquidations'], ['exemple', 'Exemple en direct'], ['simu', 'Traducteur'], ['quatre', 'Les 4 situations'], ['pieges', 'Pièges'], ['seuils', 'Seuils'], ['mots', 'Petit lexique'], ['sources', 'Sources']];

const choice = (name, label, opts) => `<fieldset data-sim="${name}"><legend>${label}</legend><div class="pick">${opts.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div></fieldset>`;

const FOUR = [
  [1, 1, 'Le prix monte, les paris augmentent', 'De nouveaux acheteurs entrent. C’est la hausse la plus solide, tant que les deux montent ensemble.'],
  [1, -1, 'Le prix monte, les paris diminuent', 'Des vendeurs abandonnent et rachètent pour sortir. Le prix monte, mais sans argent frais derrière.'],
  [-1, 1, 'Le prix baisse, les paris augmentent', 'De nouveaux vendeurs entrent et misent sur la chute. La baisse a du soutien.'],
  [-1, -1, 'Le prix baisse, les paris diminuent', 'Des acheteurs abandonnent ou sont sortis de force. Une fois le ménage fait, la baisse ralentit souvent.'],
];
const curve = (up, x0) => up > 0 ? `M${x0} 34C${x0 + 16} 34 ${x0 + 26} 10 ${x0 + 42} 8` : `M${x0} 8C${x0 + 16} 8 ${x0 + 26} 32 ${x0 + 42} 34`;

// Deux fois la même hausse. Le trait s'épaissit avec les échanges, comme sur la page en direct.
const RISE = ['M0 66L7 63L14 67L22 64L30 68L38 62L46 65L54 60L60 62', 'M60 62L68 55L76 57L84 47', 'M84 47L92 49L100 36L108 39L116 27L124 30L132 19L140 22L150 13L160 15'];
const rise = widths => `<svg viewBox="0 0 160 84" aria-hidden="true"><path class="h" d="${RISE[0]}${RISE.slice(1).map(d => d.replace(/^M[^L]+/, '')).join('')}L160 84L0 84Z"/>${RISE.map((d, i) => `<path class="r" stroke-width="${widths[i]}" d="${d}"/>`).join('')}</svg>`;
const ten = n => `<span class="ten" aria-hidden="true">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(10 - n)}</span>`;

const WORDS = [
  ['Contrat perpétuel', 'Un pari sur le prix d’une crypto, sans date de fin. Tu n’achètes pas la pièce, tu gagnes ou tu perds selon son prix.'],
  ['Volume', 'Tout ce qui a été acheté et vendu pendant une durée, en dollars.'],
  ['Long', 'Un pari sur la hausse. Sur ce site : « acheteur ».'],
  ['Short', 'Un pari sur la baisse. Sur ce site : « vendeur ».'],
  ['Levier', 'Parier plus que ce qu’on a. Avec un levier de 10, 100 $ permettent de parier 1 000 $. Les gains sont multipliés par 10, les pertes aussi.'],
  ['Short squeeze', 'Le prix monte, les vendeurs sont obligés de racheter pour limiter les dégâts, et leurs rachats font monter le prix encore plus vite.'],
  ['Long squeeze', 'La même chose à l’envers : les acheteurs vendent en urgence et la chute s’accélère.'],
  ['Comptes à la hausse', 'Sur 100 comptes ouverts sur la bourse, combien misent sur la hausse. Un petit compte pèse autant qu’un gros, donc la majorité peut se tromper.'],
  ['Indice peur et avidité', 'Une note de 0 à 100 sur l’humeur du marché. Près de 0, tout le monde a peur. Près de 100, tout le monde veut acheter.'],
  ['Md$ et M$', 'Milliards et millions de dollars.'],
];

export function buildGuide(el) {
  root = el;
  root.innerHTML = f.frHtml(`
  <div class="g-top">
    <div class="g-words">
      <h1>Comment lire le marché</h1>
      <p class="lead">Trois chiffres suffisent pour comprendre l’essentiel. Le <b>prix</b> dit où on en est. L’<b>open interest</b> dit combien d’argent est en jeu. Le <b>funding rate</b> dit quel camp paie pour rester. Le <b>volume</b> et les <b>liquidations</b> aident ensuite à juger si un mouvement est sain.</p>
      <div class="jump">${CHAPTERS.map(([k, t]) => `<button type="button" data-go="${k}">${t}</button>`).join('')}</div>
    </div>
    <div class="scene" aria-hidden="true">
      <svg viewBox="0 0 400 240" preserveAspectRatio="none"><path class="hill price"/><path class="hill oi"/><path class="hill fund"/></svg>
      <span class="t1">Le prix, au fond</span><span class="t2">L’open interest, devant</span><span class="t3">Le funding rate, au premier plan</span>
    </div>
  </div>

  <section data-ch="paris"><div>
    <h2>D’abord, tout ça parle de paris</h2>
    <p>Sur les bourses crypto, beaucoup de gens n’achètent pas les pièces. Ils parient sur leur prix, avec des contrats qu’on appelle « perpétuels » parce qu’ils n’ont pas de date de fin.</p>
    <p>Il y a toujours deux camps. Les <b>acheteurs</b> misent sur la hausse. Les <b>vendeurs</b> misent sur la baisse. Tout le reste du site raconte ce que font ces deux camps.</p>
  </div></section>

  <section data-ch="prix"><div>
    <h2>Le prix : où on en est</h2>
    <p>C’est ce que vaut une pièce maintenant, en dollars. Le site regarde surtout de combien il a bougé pendant la durée choisie : 24 heures, 7 jours ou 30 jours.</p>
    <p>Seul, le prix ne dit pas si le mouvement est solide. Une hausse portée par beaucoup d’argent et une hausse dans le vide se ressemblent. Pour les distinguer, il faut les autres chiffres.</p>
  </div><div class="live-strip" data-live="price"><svg viewBox="0 0 400 100" preserveAspectRatio="none"><path/></svg><p></p></div></section>

  <section data-ch="oi"><div>
    <h2>L’open interest : l’argent sur la table</h2>
    <p>Imagine une table de jeu. L’open interest, c’est le total de tous les paris encore ouverts sur la table. Quelqu’un ouvre un pari, il monte. Quelqu’un ferme le sien, il descend.</p>
    <p>Chaque pari a deux moitiés : un acheteur et un vendeur. L’open interest ne dit donc pas qui a raison. Il dit si la foule grossit ou si elle s’en va.</p>
    <p>Quand il monte, de l’argent frais arrive et le mouvement a du soutien. Quand il descend, des gens partent et le mouvement se vide.</p>
  </div><div class="demo table">
    <div class="pairs" aria-hidden="true"></div>
    <p class="big"><span>Open interest</span><output></output></p>
    <div class="btns"><button type="button" data-bet="1">Ouvrir un pari de 1 000 $</button><button type="button" data-bet="-1">En fermer un</button></div>
    <p class="key"><i class="buy"></i> un acheteur <i class="sell"></i> un vendeur</p>
  </div></section>

  <section data-ch="fund"><div>
    <h2>Le funding rate : le loyer entre les deux camps</h2>
    <p>En général toutes les 8 heures, un camp verse un petit loyer à l’autre. Le funding rate, c’est le montant de ce loyer.</p>
    <p>S’il est <b>positif</b>, les acheteurs paient les vendeurs. S’il est <b>négatif</b>, les vendeurs paient les acheteurs. Plus un camp est nombreux et pressé, plus son loyer est cher.</p>
    <p>Le repère à retenir : <b>0,01 %</b> toutes les 8 heures, c’est le niveau normal. Bouge le curseur pour voir ce que ça coûte.</p>
  </div><div class="demo rent">
    <p class="big"><span data-out="level"></span><output></output></p>
    <input id="rent-rate" type="range" min="-0.05" max="0.1" step="0.005" aria-label="Funding rate, en % toutes les 8 heures">
    <div class="flow"><span>Acheteurs</span><i><b></b></i><span>Vendeurs</span></div>
    <p data-out="text"></p>
  </div></section>

  <section data-ch="vol"><div>
    <h2>Le volume : est-ce qu’il y a du monde ?</h2>
    <p>Le volume, c’est tout ce qui a été acheté et vendu pendant la durée choisie. L’open interest compte les paris encore ouverts. Le volume compte tout ce qui est passé, même ce qui est déjà refermé.</p>
    <p>Il ne dit pas si le prix va monter ou baisser. Il dit si beaucoup de monde participe. Quand il y a peu d’échanges, quelques gros ordres suffisent à déplacer le prix.</p>
    <p>Le site le compare toujours à <b>d’habitude</b>. Et sur la courbe du prix, le trait s’épaissit quand ça s’échange beaucoup. Un bond dessiné d’un trait fin mérite de la prudence.</p>
  </div><div class="demo twin">
    <p><b>Même hausse, pas la même force</b></p>
    <div class="duo">
      <figure>${rise([1.6, 1.6, 1.6])}<figcaption><b>Peu de monde</b>${ten(6)}6 fois sur 10, la moitié du gain est perdue en 3 jours.</figcaption></figure>
      <figure>${rise([2.6, 5, 7.5])}<figcaption><b>Beaucoup de monde</b>${ten(4)}4 fois sur 10 seulement.</figcaption></figure>
    </div>
    <p class="small">C’est un indice, pas une certitude. Compté sur les vraies journées de 2018 à mai 2026, pour le Bitcoin, l’Ethereum, Cardano et le Dogecoin (données CoinMetrics). Pour les baisses, l’écart est trop petit pour en tirer une règle.</p>
  </div></section>

  <section data-ch="sain" class="wide"><div>
    <h2>Sain ou pas ? Les cinq verdicts</h2>
    <p>Quand le prix monte ou baisse d’un coup, la vraie question est de savoir si le mouvement tient debout tout seul. Le site regarde s’il repose sur du <b>levier</b>, c’est-à-dire sur des paris à crédit, sur des paris fermés de force, ou sur trop peu de monde. Il affiche alors un de ces verdicts.</p>
    <p>« Sain » ne veut pas dire « bon pour toi ». Une baisse aussi peut être saine : elle est réelle, sans excès derrière.</p>
  </div><ul class="five">
    <li>${f.icon('ok')}<div><h3>${HEALTH.sain.label}</h3><p>Le funding est normal, les paris ne fondent pas, il y a assez d’échanges et pas de vague de liquidations. Le mouvement ne repose pas sur des excès.</p></div></li>
    <li>${f.icon('alert')}<div><h3>${HEALTH.levier.label}</h3><p>Le funding est très loin de la normale, ou les paris gonflent très vite pendant qu’il s’écarte. Trop de monde parie à crédit du même côté. Ça peut se retourner d’un coup.</p></div></li>
    <li>${f.icon('bolt')}<div><h3>${HEALTH.force.label}</h3><p>Des paris sont fermés de force, au moins ${f.times(FORCED)} fois plus que d’habitude, et ça pousse le prix. C’est mécanique, pas forcément une vraie nouvelle.</p></div></li>
    <li>${f.icon('dots')}<div><h3>${HEALTH.doute.label}</h3><p>Le prix bouge pendant que des paris se ferment, ou avec très peu d’échanges, ou il manque un chiffre. Il vaut mieux attendre la suite avant de conclure.</p></div></li>
    <li>${f.icon('equal')}<div><h3>${HEALTH.calme.label}</h3><p>Le prix n’a pas assez bougé pour qu’il y ait quelque chose à juger.</p></div></li>
  </ul></section>

  <section data-ch="liq"><div>
    <h2>Les liquidations : les paris fermés de force</h2>
    <p>Quelqu’un qui parie à crédit n’a mis qu’une petite partie de la somme. Si le prix va trop loin contre lui, la bourse ferme son pari sans lui demander son avis. C’est une liquidation.</p>
    <p>Un <b>acheteur</b> liquidé est vendu de force, et ça fait baisser le prix encore plus. Un <b>vendeur</b> liquidé est racheté de force, et ça le fait monter encore plus. Les liquidations s’enchaînent alors comme des dominos.</p>
    <p>C’est ce qui explique beaucoup de chutes et de bonds très brutaux. Sur la courbe du prix, un éclair marque les heures où il y en a eu beaucoup plus que d’habitude.</p>
  </div><div class="demo dom">
    <p><b>Une chute en dominos</b></p>
    <ol><li>Le prix baisse un peu.</li><li>Les acheteurs les plus endettés sont vendus de force.</li><li>Ces ventes font encore baisser le prix.</li><li>D’autres acheteurs sont vendus de force à leur tour.</li><li>Quand il n’y a plus personne à sortir, la chute ralentit souvent.</li></ol>
  </div></section>

  <section data-ch="exemple" class="wide"><div>
    <h2>Exemple en direct <span data-out="on"></span></h2>
    <p>Voilà comment le site traduit les chiffres de maintenant, étape par étape. Pour un autre exemple, ouvre une autre crypto puis reviens ici.</p>
  </div><ol class="steps"></ol></section>

  <section data-ch="simu" class="wide sim"><div>
    <h2>Le traducteur, à toi de jouer</h2>
    <p>Choisis ce que font les chiffres. Le site te donne la traduction, avec exactement les mêmes règles que la page en direct.</p>
    ${choice('p', 'Le prix', [[-1, 'baisse'], [0, 'bouge peu'], [1, 'monte']])}
    ${choice('o', 'L’open interest', [[-1, 'baisse'], [0, 'bouge peu'], [1, 'monte']])}
    ${choice('g', 'Le funding rate', [[-2, 'très négatif'], [0, 'normal'], [2, 'très élevé']])}
    ${choice('v', 'Le volume', [[-1, 'faible'], [0, 'normal'], [1, 'fort']])}
    ${choice('l', 'Les liquidations', [[0, 'normales'], [1, 'très nombreuses']])}
  </div><div class="answer" aria-live="polite"><h3></h3><p class="a-why"></p><p class="a-fund"></p><p class="a-health"></p><p class="a-reason"></p><h4>À surveiller</h4><p class="a-watch"></p></div></section>

  <section data-ch="quatre" class="wide"><div>
    <h2>Les quatre situations à connaître</h2>
    <p>Regarde le prix et l’open interest ensemble. Ces quatre combinaisons expliquent la plupart des journées.</p>
  </div><div class="four">${FOUR.map(([p, o, t, d]) => `<article data-p="${p}" data-o="${o}"><svg viewBox="0 0 110 42" aria-hidden="true"><path d="${curve(p, 4)}"/><path class="o" d="${curve(o, 62)}"/></svg><h3>${phrase({ p, o, g: 0 }).title}</h3><p><b>${t}.</b> ${d}</p></article>`).join('')}</div></section>

  <section data-ch="pieges"><div>
    <h2>Les pièges</h2>
    <p>Ces chiffres décrivent ce qui se passe. Ils ne prédisent pas l’avenir.</p>
  </div><ul class="traps">
    <li><b>Un funding très élevé n’annonce pas une chute à coup sûr.</b> Pendant une forte hausse, il peut rester élevé des semaines.</li>
    <li><b>Un open interest qui monte n’est pas forcément bon signe.</b> Il monte aussi quand les vendeurs arrivent. Il faut toujours le lire avec le prix.</li>
    <li><b>En dollars, l’open interest gonfle tout seul quand le prix monte.</b> Pour éviter ce piège, le site mesure sa variation en nombre de pièces.</li>
    <li><b>Le loyer se paie sur tout le pari, pas sur ta mise.</b> Avec un levier de 10 et 100 $ de mise, tu paies le loyer sur 1 000 $.</li>
    <li><b>Un gros volume ne dit pas dans quel sens ça va.</b> Il y en a aussi beaucoup pendant les paniques.</li>
    <li><b>Le week-end et pendant les fêtes, il y a moins d’échanges.</b> Le verdict « À confirmer » revient donc plus souvent.</li>
    <li><b>Une surprise peut tout renverser.</b> Une annonce politique ou une panne de bourse ne se voit pas à l’avance dans ces chiffres.</li>
  </ul></section>

  <section data-ch="seuils"><div>
    <h2>Quand est-ce que ça compte ?</h2>
    <p>Un prix bouge tout le temps un peu. Le site ne réagit que si le mouvement dépasse un seuil. Ce seuil grandit avec la durée, car un prix bouge plus en 30 jours qu’en une journée.</p>
  </div><div class="scroll"><table><caption></caption><thead><tr><th></th><th>Bouge peu</th><th>Bouge</th><th>Fort</th></tr></thead><tbody></tbody></table>
  <table class="lv"><caption>Funding rate, toutes les 8 heures</caption><tbody>
    <tr><th>Très élevé</th><td>${f.fund(FUNDING.veryHigh)} et plus</td></tr>
    <tr><th>Élevé</th><td>de ${f.fund(FUNDING.high)} à ${f.fund(FUNDING.veryHigh)}</td></tr>
    <tr><th>Normal</th><td>de ${f.fund(FUNDING.low)} à ${f.fund(FUNDING.high)}</td></tr>
    <tr><th>Négatif</th><td>de ${f.fund(FUNDING.veryLow)} à ${f.fund(FUNDING.low)}</td></tr>
    <tr><th>Très négatif</th><td>${f.fund(FUNDING.veryLow)} et moins</td></tr>
  </tbody></table>
  <table class="lv"><caption>Volume, comparé à d’habitude</caption><tbody>
    <tr><th>Fort</th><td>${f.times(VOLUME.busy)} fois et plus</td></tr>
    <tr><th>Normal</th><td>de ${f.times(VOLUME.thin)} à ${f.times(VOLUME.busy)} fois</td></tr>
    <tr><th>Faible</th><td>moins de ${f.times(VOLUME.thin)} fois</td></tr>
  </tbody></table></div></section>

  <section data-ch="mots" class="wide"><div><h2>Petit lexique</h2></div><dl class="words">${WORDS.map(([w, d]) => `<div><dt>${w}</dt><dd>${d}</dd></div>`).join('')}</dl></section>

  <section data-ch="sources"><div>
    <h2>D’où viennent les chiffres</h2>
    <p>Ton téléphone interroge directement les bourses. Il n’y a ni compte, ni clé, ni serveur au milieu.</p>
    <p>Le prix, le volume et le funding viennent de <b>Binance</b>. L’open interest additionne <b>Binance</b> et <b>Bybit</b>. Les liquidations viennent de <b>Gate</b>, une seule bourse : c’est la comparaison avec d’habitude qui compte, pas le total. La comparaison du funding ajoute <b>OKX</b> et <b>Hyperliquid</b>. Si une bourse ne répond pas, le site passe à la suivante. L’indice peur et avidité vient d’Alternative.me.</p>
    <p>Le volume habituel, c’est la moyenne des quatre semaines d’avant (douze pour la vue 30 jours), sans les jours les plus extrêmes.</p>
    <p>Le prix se met à jour en continu. Le reste suit toutes les 30 secondes sur la crypto affichée, et toutes les 5 minutes au plus sur les autres.</p>
  </div><div>
    <ul class="answers"></ul>
    <h3 class="full">Plein écran sur iPhone</h3>
    <p class="full">Dans Safari, touche Partager, puis « Sur l’écran d’accueil ». Le site s’ouvre ensuite comme une app, sans les barres de Safari.</p>
    <p class="fine">Ce site traduit des chiffres. Ce n’est pas un conseil d’achat ou de vente.</p>
  </div></section>`);

  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.go) $(`[data-ch="${b.dataset.go}"]`, root).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (b.dataset.bet) { bets = Math.max(1, Math.min(12, bets + +b.dataset.bet)); drawBets(); }
    const s = b.closest('[data-sim]'); if (s) { sim[s.dataset.sim] = +b.dataset.v; drawSim(); }
  });
  $('#rent-rate', root).addEventListener('input', e => { rate = +e.target.value; drawRent(); });
  drawBets(); drawSim();
  if (matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) $$('.full', root).forEach(n => n.remove());
}

function drawBets() {
  const box = $('.pairs', root);
  while (box.children.length > bets) box.lastChild.remove();
  while (box.children.length < bets) box.append(Object.assign(document.createElement('i')));
  $('.table output', root).textContent = f.whole(bets * 1000) + '\u00a0$';
  $('[data-bet="1"]', root).disabled = bets >= 12; $('[data-bet="-1"]', root).disabled = bets <= 1;
}

function drawRent() {
  const { g } = levels({ sym: 'BTC', hours: 24, dPrice: 0, dOi: 0, funding: rate }), cost = rentPerDay(rate), up = rate > 0;
  $('.rent output', root).textContent = f.fund(rate);
  $('[data-out="level"]', root).textContent = { 2: 'Très élevé', 1: 'Élevé', 0: 'Normal', '-1': 'Négatif', '-2': 'Très négatif' }[g];
  const flow = $('.flow', root); flow.dataset.dir = cost < .005 ? '0' : up ? '1' : '-1'; flow.style.setProperty('--n', Math.min(1, Math.abs(rate) / .1));
  $('[data-out="text"]', root).textContent = cost < .005 ? 'Personne ne paie personne.'
    : f.fr(`Les ${up ? 'acheteurs' : 'vendeurs'} paient les ${up ? 'vendeurs' : 'acheteurs'}. Sur un pari de 1 000 $, ça fait ${f.dollars(cost)} par jour, soit ${f.dollars(cost * 30)} par mois si rien ne change.`);
}

function drawSim() {
  for (const s of $$('[data-sim]', root)) for (const b of $$('button', s)) b.setAttribute('aria-pressed', +b.dataset.v === sim[s.dataset.sim]);
  const r = phrase({ ...sim, liq: { ratio: sim.l ? 4 : 1, side: Math.sign(sim.p) } }), a = $('.answer', root);
  $('.a-health', a).innerHTML = f.icon(r.health.icon) + r.health.label; $('.a-reason', a).textContent = r.health.reason;
  $('h3', a).textContent = r.title; $('.a-why', a).textContent = r.why; $('.a-fund', a).textContent = r.funding; $('.a-watch', a).textContent = r.watch;
}

const liqText = q => { const o = often(q.ratio); return (o ? o.charAt(0).toUpperCase() + o.slice(1) + ', ' : 'Paris fermés de force, ') + (q.side > 0 ? 'surtout des vendeurs.' : q.side < 0 ? 'surtout des acheteurs.' : 'autant d’acheteurs que de vendeurs.'); };

export function updateGuide(v, key) {
  const w = WINDOWS[key];
  if (rate === null && (v?.fnow || state.live)) { rate = v?.fnow ? Math.max(-.05, Math.min(.1, Math.round(v.fnow.pct / .005) * .005)) : .01; $('#rent-rate', root).value = rate; drawRent(); }
  if (rate === null) { rate = .01; $('#rent-rate', root).value = rate; drawRent(); rate = null; }
  $('.answers', root).innerHTML = Object.entries(VENUES).map(([k, n]) => { const h = state.health[k]; return `<li data-ok="${h.ok === null ? '' : h.ok ? 1 : 0}"><b>${n}</b> ${h.ok === null ? 'pas encore interrogée' : h.ok ? 'répond' : 'ne répond pas'}</li>`; }).join('');
  if (!v) return;
  const c = BY[v.sym], s = v.say, L = limits(v.sym, w.hours), oiUsd = v.oiValue == null ? null : v.oiValue * v.value;

  const [a, b, d] = $$('.scene path', root), fund = v.fund?.flatMap(x => [[Math.max(x.a, v.t0) + 1, x.v], [x.b, x.v]]);
  a.setAttribute('d', hillPath(v.price, 400, 112, 34, 90) + 'L400 240L0 240Z');
  b.setAttribute('d', (v.oi ? hillPath(v.oi, 400, 178, 146, 90) : 'M0 170L400 170') + 'L400 240L0 240Z');
  d.setAttribute('d', (fund ? hillPath(fund, 400, 224, 204, 120, true) : 'M0 214L400 214') + 'L400 240L0 240Z');

  const strip = $('[data-live="price"]', root);
  $('path', strip).setAttribute('d', hillPath(v.price, 400, 98, 10, 110) + 'L400 100L0 100Z');
  $('p', strip).textContent = f.fr(`${c.name} ${w.since} : ${f.pct(v.dPrice)}, à ${f.price(v.value)}`);

  $('[data-out="on"]', root).textContent = c.on;
  const how = (lv, L) => lv === 0 ? `moins de ${f.limit(L[0])}, donc ça bouge peu` : Math.abs(lv) === 2 ? `plus de ${f.limit(L[1])}, donc c’est un mouvement fort` : `plus de ${f.limit(L[0])}, donc ça compte`;
  const step = [
    ['Le prix', f.pct(v.dPrice), `${s.price} C’est ${how(s.p, L.price)}.`],
    ['L’open interest', s.o === null ? 'indisponible' : f.pct(v.dOi), s.o === null ? s.oi : `${s.oi} C’est ${how(s.o, L.oi)}.${oiUsd ? ` Au total, ${f.big(oiUsd)} sont en jeu.` : ''}`],
    ['Le funding rate', f.fund(v.funding), s.funding],
    ['Le volume', v.volume ? f.big(v.volume.usd) : 'indisponible', v.volume ? `Échangés ${w.since}${v.volume.usual ? `, contre ${f.big(v.volume.usual)} d’habitude` : ''}. ${s.volume}` : 'Donnée indisponible pour l’instant.'],
    ['Les liquidations', v.liqSum ? f.money(v.liqSum.usd) : 'indisponible', v.liqSum ? liqText(v.liqSum) : 'Donnée indisponible pour l’instant.'],
    ['Le verdict', s.health.label, s.health.reason],
    ['La traduction', s.title, `${s.why} À surveiller\u00a0: ${s.watch.charAt(0).toLowerCase() + s.watch.slice(1)}`],
  ].map(([t, n, x], i) => `<li class="${i > 4 ? 'end' : ''}"><h3>${t}</h3><b>${n}</b><p>${x}</p></li>`).join('');
  const ol = $('.steps', root); if (ol._h !== step) { ol.innerHTML = step; ol._h = step; }

  const rows = ['price', 'oi'].map((k, i) => `<tr><th>${['Prix', 'Open interest'][i]}</th><td>moins de ${f.limit(L[k][0])}</td><td>plus de ${f.limit(L[k][0])}</td><td>plus de ${f.limit(L[k][1])}</td></tr>`).join('');
  $('[data-ch="seuils"] caption', root).textContent = f.fr(`${c.on.charAt(0).toUpperCase() + c.on.slice(1)}, ${w.since}`);
  const body = $('[data-ch="seuils"] tbody', root);
  if (body._h !== rows) { body.innerHTML = rows; body._h = rows; }
}
