'use strict';
// In port: buying and selling on the market.
const pm = () => UI.tether ? 1.18 : 1, smul = () => UI.tether ? 0.82 : 1;
const buyP = (l, g, d = 0) => Math.round(priceOf(l, g, d) * pm()), sellP = (l, g, d = 0) => Math.max(1, Math.round(sellPrice(l, g, d) * smul()));
