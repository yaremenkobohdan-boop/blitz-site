// Ціни карток радіопакетів (головна й «Акції») беруться з прайсу BOS: його віддає calc.blitz.com.ua/prices.js.
// Числа, набрані в HTML, — лише запас на випадок, якщо прайс не завантажився.
(function () {
  var combo = function (P, id) { return P.bc.combos.filter(function (c) { return c[0] === id; })[0][2][0]; };
  var CARDS = {
    'radio-8': function (P) { return P.bc.byCount['8'][0]; },
    'radio-10': function (P) { return P.bc.byTotal['10'][0]; },
    'radio-16': function (P) { return combo(P, 'all16'); },
    'radio-uman2': function (P) { return P.regions.filter(function (r) { return r.id === 'um'; })[0].v[2][1][0]; }
  };
  function apply() {
    var P = window.RADIO_PRICES;
    if (!P) return;
    Object.keys(CARDS).forEach(function (id) {
      var card = document.getElementById(id), n;
      if (!card) return;
      try { n = CARDS[id](P); } catch (e) { return; }
      if (!(n > 0)) return;
      var t = String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' грн';
      var b = card.querySelector('.pc-price b');
      if (b) b.textContent = t;
      var lead = card.getAttribute('data-lead-price');
      if (lead) card.setAttribute('data-lead-price', lead.replace(/^[\d\s]+грн/, t));
    });
  }
  var s = document.createElement('script');
  s.src = 'https://calc.blitz.com.ua/prices.js';
  s.onload = apply;
  document.head.appendChild(s);
})();
