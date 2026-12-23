// Les cryptos suivies et leurs couleurs.
// Pour en ajouter une : une ligne ici suffit, si elle existe en contrat perpétuel USDT sur Binance ou Bybit.
// jour / nuit : le ciel, les trois collines (prix, open interest, funding), puis la page de lecture.

export const COINS = [
  { s:'BTC', name:'Bitcoin', on:'sur le Bitcoin',
    jour:{ sky:'#ffbe70', s1:'#f7931a', s2:'#d87204', s3:'#642902', ink:'#270e00', on3:'#ffeadc', line:'#270e00', paper:'#ffede1', text:'#2a1000', soft:'#70482a', rule:'#f6ccb0', accent:'#ae5c0b' },
    nuit:{ sky:'#2f1300', s1:'#8b4805', s2:'#643201', s3:'#1d0800', ink:'#fef3eb', on3:'#dcbda9', line:'#f7931a', paper:'#402108', text:'#fef3eb', soft:'#dcbda9', rule:'#633e22', accent:'#f7931a' } },
  { s:'ETH', name:'Ethereum', on:'sur l’Ethereum',
    jour:{ sky:'#d0cffc', s1:'#adadf7', s2:'#8482e9', s3:'#2b217f', ink:'#131130', on3:'#ebedff', line:'#131130', paper:'#eeefff', text:'#151333', soft:'#4c4d78', rule:'#cfd2fb', accent:'#6965c9' },
    nuit:{ sky:'#18163a', s1:'#524da9', s2:'#393381', s3:'#0c0927', ink:'#f3f4ff', on3:'#bfc1e1', line:'#adadf7', paper:'#262644', text:'#f3f4ff', soft:'#bfc1e1', rule:'#424467', accent:'#adadf7' } },
  { s:'ADA', name:'Cardano', on:'sur Cardano',
    jour:{ sky:'#1160f5', s1:'#034acc', s2:'#0032a8', s3:'#031464', ink:'#ffffff', on3:'#e6efff', line:'#ffffff', paper:'#eaf1ff', text:'#091733', soft:'#3e5279', rule:'#c1d7fe', accent:'#1950cc' },
    nuit:{ sky:'#08193e', s1:'#2554ba', s2:'#153a8a', s3:'#020c28', ink:'#f0f5ff', on3:'#b5c5e2', line:'#75a2fd', paper:'#1a2948', text:'#f0f5ff', soft:'#b5c5e2', rule:'#33476e', accent:'#75a2fd' } },
  { s:'SOL', name:'Solana', on:'sur Solana',
    jour:{ sky:'#8841f1', s1:'#6f21d7', s2:'#520dae', s3:'#2a0066', ink:'#ffffff', on3:'#eeecff', line:'#ffffff', paper:'#f1eeff', text:'#191231', soft:'#534b76', rule:'#d6cffb', accent:'#6539c2' },
    nuit:{ sky:'#1e123b', s1:'#6241b2', s2:'#462b83', s3:'#100725', ink:'#f5f3ff', on3:'#c4bfe0', line:'#a890fe', paper:'#2b2445', text:'#f5f3ff', soft:'#c4bfe0', rule:'#49406a', accent:'#a890fe' } },
  { s:'XRP', name:'XRP', on:'sur le XRP',
    jour:{ sky:'#dbe0e4', s1:'#b7bfc5', s2:'#8a959e', s3:'#2c3740', ink:'#12171a', on3:'#eceff1', line:'#12171a', paper:'#eef1f3', text:'#15191c', soft:'#4e5357', rule:'#d2d6da', accent:'#6b767e' },
    nuit:{ sky:'#181c1f', s1:'#545e65', s2:'#3a4248', s3:'#0c0f11', ink:'#f4f5f6', on3:'#c1c5c7', line:'#b7bfc5', paper:'#272b2d', text:'#f4f5f6', soft:'#c1c5c7', rule:'#44484b', accent:'#b7bfc5' } },
  { s:'BNB', name:'BNB', on:'sur le BNB',
    jour:{ sky:'#fae798', s1:'#f3ba2f', s2:'#cc930c', s3:'#533701', ink:'#211300', on3:'#fcecd3', line:'#211300', paper:'#fdefd8', text:'#231500', soft:'#674e21', rule:'#ead3ad', accent:'#976b02' },
    nuit:{ sky:'#271900', s1:'#795500', s2:'#563c02', s3:'#170c00', ink:'#faf4ea', on3:'#d3c2a4', line:'#f3ba2f', paper:'#382705', text:'#faf4ea', soft:'#d3c2a4', rule:'#584420', accent:'#f3ba2f' } },
  { s:'DOGE', name:'Dogecoin', on:'sur le Dogecoin',
    jour:{ sky:'#ebdfbe', s1:'#d6bc81', s2:'#b39151', s3:'#4b3617', ink:'#201300', on3:'#f6edde', line:'#201300', paper:'#f8f0e1', text:'#221601', soft:'#5f5035', rule:'#e2d4bd', accent:'#8f6f2e' },
    nuit:{ sky:'#251a03', s1:'#755717', s2:'#553c00', s3:'#160c00', ink:'#f8f5ee', on3:'#cdc3b0', line:'#d6bc81', paper:'#322917', text:'#f8f5ee', soft:'#cdc3b0', rule:'#524631', accent:'#d6bc81' } },
  { s:'LINK', name:'Chainlink', on:'sur Chainlink',
    jour:{ sky:'#3657b3', s1:'#23429e', s2:'#182e83', s3:'#091449', ink:'#ffffff', on3:'#e7eeff', line:'#ffffff', paper:'#ebf1ff', text:'#0c1633', soft:'#415179', rule:'#c6d6fb', accent:'#3956ae' },
    nuit:{ sky:'#0e193a', s1:'#3955a9', s2:'#243a81', s3:'#040b27', ink:'#f1f5ff', on3:'#b7c4e1', line:'#7da0fc', paper:'#1e2944', text:'#f1f5ff', soft:'#b7c4e1', rule:'#3a4767', accent:'#7da0fc' } },
  { s:'AVAX', name:'Avalanche', on:'sur Avalanche',
    jour:{ sky:'#ce222c', s1:'#ac011a', s2:'#840513', s3:'#480208', ink:'#ffffff', on3:'#ffe9e6', line:'#ffffff', paper:'#ffecea', text:'#2f0a09', soft:'#74433f', rule:'#fbc7c2', accent:'#a5292b' },
    nuit:{ sky:'#360909', s1:'#a02d2d', s2:'#791317', s3:'#220202', ink:'#fff2f0', on3:'#e0bab6', line:'#f97770', paper:'#421e1b', text:'#fff2f0', soft:'#e0bab6', rule:'#663936', accent:'#f97770' } },
  { s:'LTC', name:'Litecoin', on:'sur le Litecoin',
    jour:{ sky:'#d0e2f5', s1:'#9dc2e9', s2:'#649ad1', s3:'#0f3868', ink:'#03172c', on3:'#e3f0ff', line:'#03172c', paper:'#e7f2ff', text:'#06192c', soft:'#3d556d', rule:'#c4d8ef', accent:'#4378ad' },
    nuit:{ sky:'#091d30', s1:'#2e5f8f', s2:'#17436c', s3:'#020f1f', ink:'#f0f6fc', on3:'#b6c6d7', line:'#9dc2e9', paper:'#1c2b3b', text:'#f0f6fc', soft:'#b6c6d7', rule:'#374a5d', accent:'#9dc2e9' } },
  { s:'HYPE', name:'Hyperliquid', on:'sur Hyperliquid',
    jour:{ sky:'#c3f9e7', s1:'#82eac8', s2:'#3db691', s3:'#014334', ink:'#001c13', on3:'#dcf5eb', line:'#001c13', paper:'#e0f7ee', text:'#001e15', soft:'#2d5d4d', rule:'#bae0d1', accent:'#028969' },
    nuit:{ sky:'#002318', s1:'#006d53', s2:'#024d3a', s3:'#00130c', ink:'#eef8f4', on3:'#aeccc0', line:'#82eac8', paper:'#103126', text:'#eef8f4', soft:'#aeccc0', rule:'#2c5043', accent:'#82eac8' } },
  { s:'SUI', name:'Sui', on:'sur Sui',
    jour:{ sky:'#bbe7ff', s1:'#6ec5fc', s2:'#369be3', s3:'#013b69', ink:'#00182c', on3:'#e1f1ff', line:'#00182c', paper:'#e5f3ff', text:'#001a2f', soft:'#2e5776', rule:'#b9dbf7', accent:'#0b7bbd' },
    nuit:{ sky:'#001e34', s1:'#056198', s2:'#00456e', s3:'#001020', ink:'#eef6fe', on3:'#aec8de', line:'#6ec5fc', paper:'#112d41', text:'#eef6fe', soft:'#aec8de', rule:'#2c4b64', accent:'#6ec5fc' } },
];

export const BY = Object.fromEntries(COINS.map(c => [c.s, c]));

const H = 3600e3;

// Les trois durées proposées, et le pas demandé à chaque bourse.
// liq : pas des liquidations, nombre de barres, durée d'une barre, jours demandés pour la moyenne habituelle, jours récents à ne pas y compter.
// vol : pour le volume habituel, jours récents à ne pas compter, puis nombre de jours à moyenner.
export const WINDOWS = {
  '24h': { label:'24 h', since:'en 24 heures', hours:24,  step:H/4, n:97,  binance:'15m', bybit:['15','15min'], okx:'15m', hl:'15m', fund:8,   liq:['1h', 25, H, 9, 2],      vol:[2, 28] },
  '7j':  { label:'7 j',  since:'en 7 jours',   hours:168, step:H,   n:169, binance:'1h',  bybit:['60','1h'],    okx:'1H',  hl:'1h',  fund:48,  liq:['4h', 43, 4*H, 30, 8],   vol:[8, 28] },
  '30j': { label:'30 j', since:'en 30 jours',  hours:720, step:4*H, n:181, binance:'4h',  bybit:['240','4h'],   okx:'4H',  hl:'4h',  fund:190, liq:['1d', 31, 24*H, 91, 31], vol:[31, 84] },
};
