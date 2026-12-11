/* «Хочу» — кошик заявки на сторінках Послуг. Кнопка «До заявки» відкриває вікно заявки (assets/site-form.js → BOS), вибір потрапляє в поле «Суть запиту». */
(function () {
  var KEY = 'blitzWant:' + location.pathname;
  var cards = document.querySelectorAll('.product-card, .promo-card');
  if (!cards.length) return;
  var cart = {};
  try { cart = JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch (e) { cart = {}; }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} }
  function txt(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }

  var catEl = document.querySelector('.cta-band h3');
  var cat = /akcii/.test(location.pathname) ? 'Акції' : '';
  document.querySelectorAll('.cta-band h3').forEach(function (h) {
    var m = txt(h).match(/^Замовити:\s*(.+)$/); if (m) cat = m[1];
  });

  var bar = document.createElement('div');
  bar.className = 'want-bar'; bar.hidden = true;
  bar.innerHTML = '<span class="want-count"></span><button type="button" class="want-go">До заявки</button><button type="button" class="want-clear" title="Очистити">✕</button>';
  document.body.appendChild(bar);

  function count() { return Object.keys(cart).length; }
  function refresh() {
    var n = count();
    bar.hidden = n === 0;
    bar.querySelector('.want-count').textContent = 'Обрано: ' + n;
    cards.forEach(function (c) {
      var b = c.querySelector('.want-btn'); if (!b) return;
      var on = !!cart[b.dataset.name];
      b.classList.toggle('on', on);
      b.textContent = on ? '✓ В заявці' : 'Хочу';
    });
  }

  cards.forEach(function (c, i) {
    if (c.hasAttribute('data-lead-name') || c.hasAttribute('data-nowant')) return; /* картки акцій мають власну кнопку «Залишити заявку» (window.blitzLead) */
    var body = c.querySelector('.body') || c; if (!body) return;
    var name = txt(c.querySelector('h4')) || ('Позиція ' + (i + 1));
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'want-btn'; b.dataset.name = name; b.textContent = 'Хочу';
    b.addEventListener('click', function () {
      if (cart[name]) delete cart[name];
      else { cart[name] = { price: txt(c.querySelector('.price')), qty: txt(c.querySelector('.qty')) }; var sk = c.getAttribute('data-sku'); if (sk) cart[name].sku = sk; }   /* data-sku — код каталогу BOS (лише радіо-картки); у кошику тримаємо для calc */
      save(); refresh();
    });
    body.appendChild(b);
  });

  function buildText() {
    var lines = ['ЗАПИТ: ' + (cat || 'послуги') + ' (обрано з сайту)'];
    Object.keys(cart).forEach(function (k, i) {
      var v = cart[k];
      lines.push((i + 1) + '. ' + k + (v.qty ? ' — ' + v.qty : '') + (v.price ? ' — ' + v.price : ''));
    });
    var c = buildCalc();
    if (c && c.total_grn && c.items.length > 1 && Object.keys(cart).length > 1) lines.push('Разом за набір за прайсом: ' + c.total_grn + ' грн на 28 днів, без податку');
    lines.push('Сторінка: ' + location.href.split('#')[0]);
    if (window.blitzUtmText) { var u = window.blitzUtmText().replace(/^\n/, ''); if (u) lines.push(u); }
    return lines.join('\n');
  }

  /* Радіостанції з сайту: разом із кодами передаємо суму за прайсом і 28 днів, щоб BOS створив замовлення на ту ціну, яку бачив клієнт.
     Правило ціни набору те саме, що в калькуляторах (radio-set.js). Якщо порахувати не можна, ідуть самі коди. */
  window.blitzStationCalc = function (skus) {
    var S = window.BlitzRadioSet, P = window.RADIO_PRICES;
    var calc = { pkg: null, items: skus.map(function (s) { return { sku: s, qty: 1 }; }) };
    if (!S || !S.tables || !P) return calc;
    var bc = [], reg = [];
    for (var i = 0; i < skus.length; i++) {
      var n = S.BC_SKU.indexOf(skus[i]);
      if (n >= 0) { bc.push(n); continue; }
      var r = S.REG.filter(function (x) { return x.sku === skus[i]; })[0];
      if (!r) return calc;   /* не станція */
      reg.push(r.k);
    }
    if (S.check(bc)) return calc;
    var x = S.price(bc, reg, S.tables(P));
    if (x && x.vals[0] > 0) { calc.total_grn = x.vals[0]; calc.days = 28; }
    return calc;
  };

  /* Структурований calc для BOS (поле payload.calc у site-form.js). Лише коли кожна позиція кошика має SKU (data-sku) або це одна акція з пакетом (blitzLead з pkg); інакше — без calc */
  var SKU_RE = /^\d{1,2}\.\d{1,2}\.\d{3}$/;
  function buildCalc() {
    var ks = Object.keys(cart); if (!ks.length) return undefined;
    if (ks.length === 1 && cart[ks[0]].calc) return cart[ks[0]].calc;
    var seen = {}, items = [];
    for (var i = 0; i < ks.length; i++) {
      var sk = cart[ks[i]].sku;
      if (!sk || !SKU_RE.test(sk)) return undefined;
      if (!seen[sk]) { seen[sk] = 1; items.push({ sku: sk, qty: 1 }); }
    }
    if (!items.length || items.length > 40) return undefined;
    return window.blitzStationCalc(items.map(function (x) { return x.sku; }));
  }

  bar.querySelector('.want-go').addEventListener('click', function () {
    if (window.blitzOpenForm) { window.blitzOpenForm({ message: buildText(), source: 'want', calc: buildCalc() }); return; }   /* вікно заявки (site-form.js): текст кошика — у «Суть запиту» */
    location.href = '/kontakty.html#zayavka';   /* запасний шлях, якщо site-form.js не завантажився */
  });
  bar.querySelector('.want-clear').addEventListener('click', function () { cart = {}; save(); refresh(); });
  /* Заявка з картки акції: одна позиція → вікно заявки */
  window.blitzLead = function (name, price, pkg, skus) {
    cart = {}; cart[name] = { price: price || '', qty: '' };
    /* pkg (SKU пакета з data-lead-pkg картки акції): calc {pkg, items:[], total_grn (з тексту ціни), days:28}; без pkg або без розпізнаної ціни — без calc */
    var tm = /^\s*(\d[\d\s\u00a0]*)\s*грн/.exec(price || ''), tot = tm ? parseInt(tm[1].replace(/[\s\u00a0]/g, ''), 10) : 0;
    if (pkg && SKU_RE.test(pkg) && tot > 0) cart[name].calc = { pkg: pkg, items: [], total_grn: tot, days: 28 };
    /* картка без готового пакета в каталозі (data-lead-skus): передаємо станції окремими кодами */
    var list = String(skus || '').split(',').filter(function (s) { return SKU_RE.test(s); });
    if (!cart[name].calc && list.length && tot > 0) cart[name].calc = { pkg: null, items: list.map(function (s) { return { sku: s, qty: 1 }; }), total_grn: tot, days: 28 };
    save(); refresh();
    bar.querySelector('.want-go').click();
  };
  refresh();
})();
