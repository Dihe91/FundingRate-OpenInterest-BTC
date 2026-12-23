# Crypto en clair

Le prix, l’open interest, le funding rate et le volume de 12 grandes cryptos, en direct, traduits en phrases simples.

**Le site : https://dihe91.github.io/FundingRate-OpenInterest-BTC/**

## Ce qu’on y trouve

- **Tout** : les 12 cryptos sur un seul écran, chacune avec sa couleur, sa courbe et une conclusion en trois mots.
- **Le verdict « sain ou pas »** : quand le prix monte ou baisse d’un coup, le site dit si le mouvement est plutôt sain, s’il repose sur trop de levier, s’il est forcé par des liquidations, ou s’il reste à confirmer, par exemple parce que peu de monde participe.
- **Une crypto** : trois collines qui partagent la même échelle de temps (le prix au fond, l’open interest devant, le funding rate au premier plan) et la traduction de ce qui se passe. Le trait du prix s’épaissit quand ça s’échange beaucoup. En glissant le doigt sur les collines, on remonte le temps et la conclusion se réécrit. En le glissant sur le titre, on passe à la crypto suivante.
- **Comprendre** : tout est expliqué, avec un exemple en direct et un traducteur à essayer soi-même.

Le site remplit l’écran de l’iPhone Duo plié ou déplié, dans les deux sens. Pour enlever les barres de Safari : Partager, puis « Sur l’écran d’accueil ».

## D’où viennent les chiffres

Le navigateur interroge directement les bourses. Il n’y a ni compte, ni clé, ni serveur.

| Chiffre | Source | Si elle ne répond pas |
| --- | --- | --- |
| Prix et volume | Binance (contrats perpétuels USDT) | Bybit, OKX, Hyperliquid |
| Funding rate, ramené à 8 heures | Binance | Bybit, OKX, Hyperliquid |
| Open interest | Binance + Bybit | l’une des deux seule |
| Liquidations (comparées à d’habitude) | Gate, et la dernière vue sur Binance | masqué |
| Comptes à la hausse ou à la baisse | Binance | Bybit |
| Peur et avidité | Alternative.me | masqué |

## Modifier le site

Il n’y a rien à compiler : ce sont des fichiers HTML, CSS et JavaScript.

| Fichier | Rôle |
| --- | --- |
| `js/config.js` | la liste des cryptos et leurs couleurs |
| `js/translate.js` | les seuils, les verdicts et toutes les phrases de conclusion |
| `js/feeds.js` | la connexion aux bourses |
| `js/strata.js` | le dessin des collines |
| `js/guide.js` | la page « Comprendre » |
| `js/app.js` | l’affichage et la navigation |

Après une modification, augmenter les `v=` dans `index.html`, puis publier sur les deux branches : `main` (le code) et `gh-pages` (ce que le site affiche).

```bash
git push origin main main:gh-pages
```

## À savoir

Le site traduit des chiffres. Ce n’est pas un conseil d’achat ou de vente.

Le volume est comparé à la moyenne des semaines d’avant, sans les jours extrêmes : « peu de monde » sous 0,6 fois, « beaucoup de monde » à partir de 1,5 fois. Ces seuils ont été essayés sur les vraies journées de 2018 à mai 2026 (Bitcoin, Ethereum, Cardano, Dogecoin, volume au comptant, données [CoinMetrics](https://github.com/coinmetrics/data)). Une hausse avec peu de monde a perdu la moitié de son gain en trois jours 59 fois sur 100 (411 cas), contre 43 avec beaucoup de monde (1 020 cas). Pour les baisses, il n’y a pas d’écart net.

Police : Mona Sans, licence SIL OFL (`fonts/LICENCE-mona-sans.txt`).
