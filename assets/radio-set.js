/* Радіо: ціна й склад будь-якого набору станцій (рішення власника 10.12.2026).
   Станції клієнт обирає вільно. Від 9 станцій ціна залежить лише від їх кількості (будь-які), крім пакета «8 міських + 5 БЛІЦ-ФМ».
   Інакше: якщо в прайсі є ціна саме на такий набір, беремо її; якщо немає, додаємо місто (за кількістю) і регіон (за містами).
   Ціни приходять параметром T (їх джерело — BOS), тут лише правило. */
(function (root) {
  'use strict';
  // Біла Церква: порядок як у RD_BC_STATIONS (Байрактар, БЛІЦ-ФМ, Перець, Люкс, Мелодія, Хіт, Kiss, Рокс)
  var BC_SKU = ['10.3.001', '11.2.001', '15.2.001', '18.2.001', '10.5.001', '10.2.001', '10.4.001', '10.6.001'];
  var BLITZ = 1;
  var REG = [
    { k: 'fs_b', city: 'fastiv', v: 'blitz', sku: '02.2.001', label: 'БЛІЦ-ФМ Фастів 95,0' },
    { k: 'um_b', city: 'uman', v: 'blitz', sku: '07.2.001', label: 'БЛІЦ-ФМ Умань 90,6' },
    { k: 'sm_b', city: 'smila', v: 'blitz', sku: '03.2.001', label: 'БЛІЦ-ФМ Сміла 102,0' },
    { k: 'bg_b', city: 'bohuslav', v: 'blitz', sku: '04.2.001', label: 'БЛІЦ-ФМ Богуслав 94,4' },
    { k: 'rk_b', city: 'rokytne', v: 'blitz', sku: '01.2.001', label: 'БЛІЦ-ФМ Рокитне 100,3' },
    { k: 'fs_p', city: 'fastiv', v: 'perec', sku: '02.3.001', label: 'Перець ФМ Фастів 99,6' },
    { k: 'um_p', city: 'uman', v: 'perec', sku: '07.3.001', label: 'Перець ФМ Умань 105,7' },
    { k: 'st_p', city: 'stavysche', v: 'perec', sku: '15.3.001', label: 'Перець ФМ Ставище 89,2' }
  ];
  var BLITZ_REG = REG.filter(function (r) { return r.v === 'blitz'; }).map(function (r) { return r.k; });
  var ALL_BC = [0, 1, 2, 3, 4, 5, 6, 7];
  // Швидкий вибір: лише ставить галочки, далі їх можна змінювати
  var PRESETS = {
    c13: { label: '8 станцій міста + 5 міст БЛІЦ-ФМ (13)', bc: ALL_BC, reg: BLITZ_REG },
    fm6: { label: 'Лише БЛІЦ-ФМ, 6 міст', bc: [BLITZ], reg: BLITZ_REG },
    all16: { label: 'Усі 16 станцій', bc: ALL_BC, reg: REG.map(function (r) { return r.k; }) }
  };
  var RULE = 'Від 3 станцій у Білій Церкві серед них обовʼязково має бути БЛІЦ-ФМ';

  function bcList(bc) { return ALL_BC.filter(function (i) { return (bc || []).indexOf(i) >= 0; }); }
  function regList(reg) { return REG.filter(function (r) { return (reg || []).indexOf(r.k) >= 0; }); }
  function check(bc) { var b = bcList(bc); return b.length >= 3 && b.indexOf(BLITZ) < 0 ? RULE : null; }

  // T = { byCount:[[28,14,7,1]×8], blitzAlone:[…], special:{c13,fm6,all16}, region:{місто:{blitz,perec,combo2,withbc,all3}}, byTotal:{кількість станцій: [28,14,7,1]} }
  // → null (нічого не обрано) | { vals:[4], city:[4]|null, region:[4]|null, exact:[bool×4], count: N, якщо ціна узята за кількістю станцій, інакше 0 }
  function price(bc, reg, T) {
    var B = bcList(bc), R = regList(reg);
    if (!B.length && !R.length) return null;
    var onlyBlitz = B.length === 1 && B[0] === BLITZ;
    var fiveBlitz = R.length === 5 && R.every(function (r) { return r.v === 'blitz'; });
    var city = !B.length ? null : (onlyBlitz ? T.blitzAlone : T.byCount[B.length - 1]);
    var byCity = {};
    R.forEach(function (r) { (byCity[r.city] = byCity[r.city] || []).push(r.v); });
    var region = !R.length ? null : [0, 1, 2, 3].map(function (i) {
      return Object.keys(byCity).reduce(function (sum, c) {
        var t = T.region[c], v = byCity[c];
        if (v.length > 1 && t.combo2) return sum + t.combo2[i];
        return sum + v.reduce(function (a, k) { return a + t[k][i]; }, 0);
      }, 0);
    });
    var exact = null;
    if (B.length === 8 && R.length === 8) exact = T.special.all16;
    else if (B.length === 8 && fiveBlitz) exact = T.special.c13;
    else if (onlyBlitz && fiveBlitz) exact = T.special.fm6;
    else if (onlyBlitz && R.length === 1 && R[0].v === 'blitz') exact = T.region[R[0].city].withbc || null;
    else if (onlyBlitz && R.length === 2 && R[0].city === R[1].city) exact = T.region[R[0].city].all3 || null;
    var n = B.length + R.length;
    // Пакет «8 міських + 5 БЛІЦ-ФМ» має свою ціну; будь-які інші 13 станцій — ціну за кількістю.
    var byN = n === 16 ? T.special.all16 : (B.length === 8 && fiveBlitz) ? null : (T.byTotal || {})[n] || (n === 13 ? T.special.c13 : null);
    var flags = [0, 1, 2, 3].map(function () { return !!exact; });
    var vals = [0, 1, 2, 3].map(function (i) {
      if (byN) return byN[i];
      if (exact) return exact[i];
      return (city ? city[i] : 0) + (region ? region[i] : 0);
    });
    return { vals: vals, city: city, region: region, exact: flags, count: byN ? n : 0 };
  }

  // Таблиці для price() прямо з прайсу BOS (те, що віддає prices.js): так їх бере калькулятор на сайті.
  var CITY_OF = { fs: 'fastiv', um: 'uman', sm: 'smila', bg: 'bohuslav', rk: 'rokytne', st: 'stavysche' };
  var VARIANTS = { fastiv: ['blitz', 'perec', 'combo2', 'withbc', 'all3'], uman: ['blitz', 'perec', 'combo2', 'withbc', 'all3'], smila: ['blitz'], bohuslav: ['blitz', 'withbc'], rokytne: ['blitz', 'withbc'], stavysche: ['perec'] };
  function tables(P) {
    var special = {}, region = {};
    P.bc.combos.forEach(function (c) { special[c[0]] = c[2]; });
    P.regions.forEach(function (r) {
      var city = CITY_OF[r.id];
      if (!city) return;
      region[city] = {};
      r.v.forEach(function (v, i) { if (VARIANTS[city][i]) region[city][VARIANTS[city][i]] = v[1]; });
    });
    return {
      byCount: [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return P.bc.byCount[n]; }),
      blitzAlone: P.network.filter(function (n) { return n[0] === 'bt'; })[0][3],
      special: special, region: region, byTotal: P.bc.byTotal || {}
    };
  }

  function skus(bc, reg) { return bcList(bc).map(function (i) { return BC_SKU[i]; }).concat(regList(reg).map(function (r) { return r.sku; })); }
  function same(a, b) { return a.length === b.length && a.every(function (x) { return b.indexOf(x) >= 0; }); }
  function presetOf(bc, reg) { return Object.keys(PRESETS).filter(function (k) { return same(PRESETS[k].bc, bc || []) && same(PRESETS[k].reg, reg || []); })[0] || null; }

  root.BlitzRadioSet = { REG: REG, BC_SKU: BC_SKU, BLITZ: BLITZ, PRESETS: PRESETS, price: price, tables: tables, check: check, skus: skus, presetOf: presetOf };
})(typeof window !== 'undefined' ? window : globalThis);
