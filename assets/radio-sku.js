/* Радіо: відповідність станцій і пакетів кодам SKU каталогу BOS (формат NN.N.NNN).
   Використовується калькулятором міст (cities/city.tpl.html): разом із заявкою у BOS іде структуроване поле calc
   { pkg: "<SKU>"|null, items: [{sku, qty:1}], total_grn: <ціна кампанії, яку бачив клієнт>, days: <int> }.
   qty завжди 1: ціна кампанії, а не за секунду. Де відповідність невпевнена — повертаємо null (calc не надсилається).
   Ключі станцій БЦ = 1-базований індекс у RADIO_PRICES.bc.stations (Байрактар, БЛІЦ-ФМ, Перець ФМ, Люкс ФМ, Мелодія, Хіт FM, Kiss FM, Рокс).
   Підключення: <script src="https://blitz.com.ua/assets/radio-sku.js?v=…"></script>; window.BlitzRadioSku. ES5. */
(function (root) {
  'use strict';
  var SKU_RE = /^\d{1,2}\.\d{1,2}\.\d{3}$/;
  var MAX_ITEMS = 40;

  // Станції Білої Церкви: 1-базований індекс у RADIO_PRICES.bc.stations → SKU
  var BC_STATION = { 1: '10.3.001', 2: '11.2.001', 3: '15.2.001', 4: '18.2.001', 5: '10.5.001', 6: '10.2.001', 7: '10.4.001', 8: '10.6.001' };
  // Пакет «N станцій БЦ» (лише на 28 днів)
  var BC_PKG28 = { 1: '11.2.016', 2: '11.2.014', 3: '11.2.015', 4: '11.2.013', 5: '11.2.012', 6: '11.2.011', 7: '11.2.010', 8: '11.2.009' };
  // Комбінації за днями; індекс: 28→0, 14→1, 7→2, 1→3
  var COMBO_DAYS = [28, 14, 7, 1];
  var COMBO_PKG = {
    fm6: ['11.2.002', '11.2.003', '11.2.005', '11.2.004'],     // увага: 7 днів = 11.2.005, 1 день = 11.2.004
    c13: ['11.2.018', '11.2.019', '11.2.020', '11.2.021'],
    all16: ['11.2.022', '11.2.023', '11.2.024', '11.2.025']
  };
  // Мережа БЛІЦ-ФМ (ключі RADIO_PRICES.network / S.netSel) → SKU
  var NET = { bt: '11.2.001', fs: '02.2.001', um: '07.2.001', sm: '03.2.001', bg: '04.2.001', rk: '01.2.001' };
  var NET_ALL = ['bt', 'fs', 'um', 'sm', 'bg', 'rk'];
  // Регіони: ключ = id-індексВаріанта (як у S.regSel). item: окрема станція/набір; pkg: пакет (лише 28 днів)
  var REG = {
    'fs-0': { items: ['02.2.001'] },
    'fs-1': { items: ['02.3.001'] },
    'fs-2': { pkg: '02.2.002', items: ['02.2.001', '02.3.001'] },
    'fs-3': { pkg: '02.2.003', items: ['11.2.001', '02.2.001'] },
    'fs-4': { pkg: '02.2.004', items: ['11.2.001', '02.2.001', '02.3.001'] },
    'um-0': { items: ['07.2.001'] },
    'um-1': { items: ['07.3.001'] },
    'um-2': { pkg: '07.2.002', items: ['07.2.001', '07.3.001'] },
    'um-3': { pkg: '07.2.004', items: ['11.2.001', '07.2.001'] },
    'um-4': { pkg: '07.2.003', items: ['11.2.001', '07.2.001', '07.3.001'] },
    'bg-0': { items: ['04.2.001'] },
    'bg-1': { items: ['04.2.001', '11.2.001'] },
    'rk-0': { items: ['01.2.001'] },
    'rk-1': { items: ['01.2.001', '11.2.001'] },
    'sm-0': { items: ['03.2.001'] },
    'st-0': { items: ['15.3.001'] }
  };

  function keys(o) { var r = []; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && o[k]) r.push(k); return r; }
  function uniq(a) { var s = {}, r = []; for (var i = 0; i < a.length; i++) if (!s[a[i]]) { s[a[i]] = 1; r.push(a[i]); } return r; }
  function dayIdx(days) { for (var i = 0; i < COMBO_DAYS.length; i++) if (COMBO_DAYS[i] === days) return i; return -1; }

  // Складає calc або повертає null, якщо щось не пройшло перевірку
  function make(pkg, skus, total, days) {
    total = +total; days = Math.round(+days);
    if (!isFinite(total) || total <= 0 || !isFinite(days) || days < 1) return null;
    skus = uniq(skus || []);
    if (pkg && !SKU_RE.test(pkg)) return null;
    for (var i = 0; i < skus.length; i++) if (!SKU_RE.test(skus[i])) return null;
    if (skus.length > MAX_ITEMS) return null;
    if (!pkg && !skus.length) return null;
    return { pkg: pkg || null, items: skus.map(function (s) { return { sku: s, qty: 1 }; }), total_grn: Math.round(total * 100) / 100, days: days };
  }

  function fromCombo(code, skus, days, total) {
    var i = dayIdx(days), arr = COMBO_PKG[code];
    if (!arr) return null;
    if (i >= 0) return make(arr[i], [], total, days);      // пакет: тільки pkg
    if (code === 'fm6') return make(null, NET_ALL.map(function (k) { return NET[k]; }), total, days);   // нестандартні дні: пакета нема, склад = 6 міст мережі
    return null;                                           // c13 / all16 на нестандартні дні: склад не зафіксовано — calc не надсилаємо
  }

  // opts: { tab:'bc'|'reg'|'net', days:int, total:number, bcSel:{}, combo:'', regSel:{}, netSel:{}, netPreset:bool }
  function calc(opts) {
    try {
      if (!opts) return null;
      var days = Math.round(+opts.days), total = opts.total, tab = opts.tab, i, ks;
      if (tab === 'bc') {
        if (opts.combo) return fromCombo(opts.combo, null, days, total);
        ks = keys(opts.bcSel || {}).map(Number).filter(function (n) { return BC_STATION[n]; }).sort(function (a, b) { return a - b; });
        if (!ks.length || ks.length !== keys(opts.bcSel || {}).length) return null;
        var skus = ks.map(function (n) { return BC_STATION[n]; });
        // БЛІЦ-ФМ БЦ окремо — ціна мережевого тарифу, а не пакета «1 станція»: лише item
        var single2 = ks.length === 1 && ks[0] === 2;
        var pkg = (days === 28 && !single2) ? (BC_PKG28[ks.length] || null) : null;
        return make(pkg, skus, total, days);
      }
      if (tab === 'reg') {
        ks = keys(opts.regSel || {});
        if (!ks.length) return null;
        for (i = 0; i < ks.length; i++) if (!REG[ks[i]]) return null;
        if (ks.length === 1 && days === 28 && REG[ks[0]].pkg) return make(REG[ks[0]].pkg, [], total, days);
        var all = []; ks.forEach(function (k) { all = all.concat(REG[k].items); });
        return make(null, all, total, days);
      }
      if (tab === 'net') {
        if (opts.netPreset) return fromCombo('fm6', null, days, total);
        ks = keys(opts.netSel || {}).filter(function (k) { return k !== ''; });
        if (!ks.length) return null;
        for (i = 0; i < ks.length; i++) if (!NET[ks[i]]) return null;
        if (ks.length === NET_ALL.length) return fromCombo('fm6', null, days, total);
        return make(null, ks.map(function (k) { return NET[k]; }), total, days);
      }
      return null;   // спонсорство, виготовлення роликів: calc не надсилаємо
    } catch (e) { return null; }
  }

  root.BlitzRadioSku = { calc: calc, make: make, SKU_RE: SKU_RE, BC_STATION: BC_STATION, BC_PKG28: BC_PKG28, COMBO_PKG: COMBO_PKG, NET: NET, REG: REG };
})(window);
