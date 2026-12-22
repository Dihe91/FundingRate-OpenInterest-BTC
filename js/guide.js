// La page « Comprendre ».
import { BY, COINS, WINDOWS } from 'config';
import { phrase, limits, levels, rentPerDay, FUNDING } from 'translate';
import { state, VENUES } from 'feeds';
import { hillPath } from 'strata';
import * as f from 'format';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let root, bets = 5, rate = null, sim = { p: 1, o: 1, g: 0 };

const CHAPTERS = [['paris', 'Les paris'], ['prix', 'Prix'], ['oi', 'Open interest'], ['fund', 'Funding rate'], ['exemple', 'Exemple en direct'], ['simu', 'Traducteur'], ['quatre', 'Les 4 situations'], ['pieges', 'Pièges'], ['seuils', 'Seuils'], ['mots', 'Petit lexique'], ['sources', 'Sources']];

const choice = (name, label, opts) => `<fieldset data-sim="${name}"><legend>${label}</legend><div class="pick">${opts.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div></fieldset>`;

const FOUR = [
  [1, 1, 'Le prix monte, les paris augmentent', 'De nouveaux acheteurs entrent. C’est la hausse la plus solide, tant que les deux montent ensemble.'],
  [1, -1, 'Le prix monte, les paris diminuent', 'Des vendeurs abandonnent et rachètent pour sortir. Le prix monte, mais sans argent frais derrière.'],
  [-1, 1, 'Le prix baisse, les paris augmentent', 'De nouveaux vendeurs entrent et misent sur la chute. La baisse a du soutien.'],
  [-1, -1, 'Le prix baisse, les paris diminuent', 'Des acheteurs abandonnent ou sont sortis de force. Une fois le ménage fait, la baisse ralentit souvent.'],
];
const curve = (up, x0) => up > 0 ? `M${x0} 34C${x0 + 16} 34 ${x0 + 26} 10 ${x0 + 42} 8` : `M${x0} 8C${x0 + 16} 8 ${x0 + 26} 32 ${x0 + 42} 34`;

const WORDS = [
  ['Contrat perpétuel', 'Un pari sur le prix d’une crypto, sans date de fin. Tu n’achètes pas la pièce, tu gagnes ou tu perds selon son prix.'],
  ['Long', 'Un pari sur la hausse. Sur ce site : « acheteur ».'],
  ['Short', 'Un pari sur la baisse. Sur ce site : « vendeur ».'],
  ['Levier', 'Parier plus que ce qu’on a. Avec un levier de 10, 100 $ permettent de parier 1 000 $. Les gains sont multipliés par 10, les pertes aussi.'],
  ['Liquidation', 'La bourse ferme ton pari de force parce que tes pertes ont mangé ta mise.'],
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
      <p class="lead">Trois chiffres suffisent pour comprendre l’essentiel. Le <b>prix</b> dit où on en est. L’<b>open interest</b> dit combien d’argent est en jeu. Le <b>funding rate</b> dit quel camp paie pour rester.</p>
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
    <p>Seul, le prix ne dit pas si le mouvement est solide. Une hausse portée par beaucoup d’argent et une hausse dans le vide se ressemblent. Pour les distinguer, il faut les deux autres chiffres.</p>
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

  <section data-ch="exemple" class="wide"><div>
    <h2>Exemple en direct <span data-out="on"></span></h2>
    <p>Voilà comment le site traduit les chiffres de maintenant, étape par étape. Pour un autre exemple, ouvre une autre crypto puis reviens ici.</p>
  </div><ol class="steps"></ol></section>

  <section data-ch="simu" class="wide sim"><div>
    <h2>Le traducteur, à toi de jouer</h2>
    <p>Choisis ce que font les trois chiffres. Le site te donne la traduction, avec exactement les mêmes règles que la page en direct.</p>
    ${choice('p', 'Le prix', [[-1, 'baisse'], [0, 'bouge peu'], [1, 'monte']])}
    ${choice('o', 'L’open interest', [[-1, 'baisse'], [0, 'bouge peu'], [1, 'monte']])}
    ${choice('g', 'Le funding rate', [[-2, 'négatif'], [0, 'normal'], [2, 'très élevé']])}
  </div><div class="answer" aria-live="polite"><h3></h3><p class="a-why"></p><p class="a-fund"></p><h4>À surveiller</h4><p class="a-watch"></p></div></section>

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
  </tbody></table></div></section>

  <section data-ch="mots" class="wide"><div><h2>Petit lexique</h2></div><dl class="words">${WORDS.map(([w, d]) => `<div><dt>${w}</dt><dd>${d}</dd></div>`).join('')}</dl></section>

  <section data-ch="sources"><div>
    <h2>D’où viennent les chiffres</h2>
    <p>Ton téléphone interroge directement les bourses. Il n’y a ni compte, ni clé, ni serveur au milieu.</p>
    <p>Le prix et le funding viennent de <b>Binance</b>. L’open interest additionne <b>Binance</b> et <b>Bybit</b>. La comparaison du funding ajoute <b>OKX</b> et <b>Hyperliquid</b>. Si une bourse ne répond pas, le site passe à la suivante. L’indice peur et avidité vient d’Alternative.me.</p>
    <p>Le prix se met à jour en continu, l’open interest toutes les 30 secondes sur la crypto affichée.</p>
  </div><div>
    <ul class="health"></ul>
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
  const r = phrase(sim), a = $('.answer', root);
  $('h3', a).textContent = r.title; $('.a-why', a).textContent = r.why; $('.a-fund', a).textContent = r.funding; $('.a-watch', a).textContent = r.watch;
}

export function updateGuide(v, key) {
  const w = WINDOWS[key];
  if (rate === null && (v?.fnow || state.live)) { rate = v?.fnow ? Math.max(-.05, Math.min(.1, Math.round(v.fnow.pct / .005) * .005)) : .01; $('#rent-rate', root).value = rate; drawRent(); }
  if (rate === null) { rate = .01; $('#rent-rate', root).value = rate; drawRent(); rate = null; }
  $('.health', root).innerHTML = Object.entries(VENUES).map(([k, n]) => { const h = state.health[k]; return `<li data-ok="${h.ok === null ? '' : h.ok ? 1 : 0}"><b>${n}</b> ${h.ok === null ? 'pas encore interrogée' : h.ok ? 'répond' : 'ne répond pas'}</li>`; }).join('');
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
    ['La traduction', s.title, `${s.why} À surveiller\u00a0: ${s.watch.charAt(0).toLowerCase() + s.watch.slice(1)}`],
  ].map(([t, n, x], i) => `<li class="${i === 3 ? 'end' : ''}"><h3>${t}</h3><b>${n}</b><p>${x}</p></li>`).join('');
  const ol = $('.steps', root); if (ol._h !== step) { ol.innerHTML = step; ol._h = step; }

  const rows = ['price', 'oi'].map((k, i) => `<tr><th>${['Prix', 'Open interest'][i]}</th><td>moins de ${f.limit(L[k][0])}</td><td>plus de ${f.limit(L[k][0])}</td><td>plus de ${f.limit(L[k][1])}</td></tr>`).join('');
  $('[data-ch="seuils"] caption', root).textContent = f.fr(`${c.on.charAt(0).toUpperCase() + c.on.slice(1)}, ${w.since}`);
  const body = $('[data-ch="seuils"] tbody', root);
  if (body._h !== rows) { body.innerHTML = rows; body._h = rows; }
}
