/* ================= K-CELEB storefront app ================= */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LANGS = [
    { id: 'en', code: 'EN', name: 'English' },
    { id: 'es', code: 'ES', name: 'Español' },
    { id: 'zh', code: '中文', name: '中文' },
    { id: 'ru', code: 'RU', name: 'Русский' },
    { id: 'vi', code: 'VI', name: 'Tiếng Việt' }
  ];
  function flagc(c) { return '<span class="flagc">' + c + '</span>'; }
  var CCY_LIST = ['USD', 'EUR', 'CNY', 'RUB', 'VND'];
  var WEIGHT = { skincare: 0.25, makeup: 0.15, hairbody: 0.6, kfood: 0.12, lifestyle: 0.4, goods: 0.08 };

  var state = {
    lang: localStorage.getItem('kc.lang') || 'en',
    ccy: localStorage.getItem('kc.ccy') || null,
    country: localStorage.getItem('kc.country') || 'US',
    cart: JSON.parse(localStorage.getItem('kc.cart') || '[]'),
    wish: JSON.parse(localStorage.getItem('kc.wish') || '[]'),
    cat: 'all',
    concern: 'all',
    q: '',
    coStep: 1,
    pay: '',
    order: null,
    customer: null
  };
  if (!KC.I18N[state.lang]) state.lang = 'en';
  if (!KC.COUNTRIES.some(function (c) { return c.code === state.country; })) state.country = 'US';
  if (CCY_LIST.indexOf(state.ccy) < 0) state.ccy = country().ccy;

  function t(path) {
    var v = KC.I18N[state.lang];
    path.split('.').forEach(function (k) { v = v && v[k]; });
    return v == null ? path : v;
  }
  function country() { return KC.COUNTRIES.filter(function (c) { return c.code === state.country; })[0]; }
  function product(id) { return KC.PRODUCTS.filter(function (p) { return p.id === id; })[0]; }

  /* ---------- money ---------- */
  function conv(krw) { return krw * (KC.RATES[state.ccy] || 1); }
  function money(krw) {
    var v = conv(krw), s = KC.SYMBOL[state.ccy], out;
    if (state.ccy === 'VND') out = Math.round(v / 100) * 100;
    else if (state.ccy === 'RUB') out = Math.round(v / 10) * 10;
    else out = Math.round(v * 100) / 100;
    out = out.toLocaleString(state.lang === 'zh' ? 'zh-CN' : state.lang === 'ru' ? 'ru-RU' : state.lang === 'vi' ? 'vi-VN' : state.lang === 'es' ? 'es-ES' : 'en-US', { maximumFractionDigits: state.ccy === 'VND' || state.ccy === 'RUB' ? 0 : 2, minimumFractionDigits: state.ccy === 'VND' || state.ccy === 'RUB' ? 0 : 2 });
    return state.ccy === 'VND' ? out + ' ' + s : s + out;
  }
  function pct(p) { return Math.round((1 - p.price / p.was) * 100); }

  /* ---------- persistence ---------- */
  function save() {
    localStorage.setItem('kc.cart', JSON.stringify(state.cart));
    localStorage.setItem('kc.wish', JSON.stringify(state.wish));
    localStorage.setItem('kc.lang', state.lang);
    localStorage.setItem('kc.ccy', state.ccy);
    localStorage.setItem('kc.country', state.country);
  }

  /* ---------- i18n apply ---------- */
  function applyLang() {
    document.documentElement.lang = state.lang;
    document.title = 'K-CELEB — ' + t('hero.title').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '');
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-html]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    $('#q').placeholder = t('search');
    $('#newsEmail').placeholder = t('news.ph');
    $('#langCode').textContent = (LANGS.filter(function (l) { return l.id === state.lang; })[0] || LANGS[0]).code;
    $('#langName').textContent = t('langName');
    $('#ccyName').textContent = state.ccy + ' ' + KC.SYMBOL[state.ccy];
    $('#shipName').innerHTML = flagc(state.country) + country().name[state.lang];
    $('#utilShip').textContent = t('utilShipTo') + ' ' + country().name[state.lang] + ' · ' + country().days + ' ' + t('unit.days');
    $('#heroCcyK').textContent = t('utilShipTo').toUpperCase() + ' ' + country().name[state.lang].toUpperCase();
    $('#heroCcyV').textContent = 'K-Packet · ' + country().days + ' ' + t('unit.days') + ' · ' + t('cart.shipping') + ' ' + money(country().ship);
    renderDeals(); renderConcerns(); renderTabs(); renderGrid(); renderReviews(); renderLangs();
    renderCart(); renderWish();
    if ($('#loginModal').classList.contains('on')) renderLogin();
    if ($('#coModal').classList.contains('on')) renderCo();
    if (typeof renderMenu === 'function') renderMenu();
    renderMenus();
  }

  function renderMenus() {
    var lm = $('#pickLang .menu');
    lm.innerHTML = LANGS.map(function (l) {
      return '<button type="button" data-lang="' + l.id + '" class="' + (l.id === state.lang ? 'on' : '') + '"><span class="flagc">' + l.code + '</span>' + l.name + '</button>';
    }).join('');
    var cm = $('#pickCcy .menu');
    cm.innerHTML = CCY_LIST.map(function (c) {
      return '<button type="button" data-ccy="' + c + '" class="' + (c === state.ccy ? 'on' : '') + '">' + c + ' ' + KC.SYMBOL[c] + '</button>';
    }).join('');
    var sm = $('#pickShip .menu');
    sm.innerHTML = KC.COUNTRIES.map(function (c) {
      return '<button type="button" data-country="' + c.code + '" class="' + (c.code === state.country ? 'on' : '') + '">' + flagc(c.code) + c.name[state.lang] + '</button>';
    }).join('');
  }

  /* ---------- render: tabs / concerns / grid ---------- */
  function renderConcerns() {
    $('#concerns').innerHTML = KC.CONCERNS.map(function (c) {
      return '<button class="chip ' + (c.id === state.concern ? 'on' : '') + '" data-concern="' + c.id + '">' + c.name[state.lang] + '</button>';
    }).join('');
  }
  function renderTabs() {
    var cats = [{ id: 'all', name: { en: 'All', es: 'Todo', zh: '全部', ru: 'Все', vi: 'Tất cả' } }].concat(KC.CATEGORIES);
    $('#tabs').innerHTML = cats.map(function (c) {
      return '<button data-cat="' + c.id + '" class="' + (c.id === state.cat ? 'on' : '') + '">' + (c.id === 'all' ? t('best.all') : c.name[state.lang]) + '</button>';
    }).join('');
  }
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return KC.PRODUCTS.filter(function (p) {
      if (state.cat !== 'all' && p.cat !== state.cat) return false;
      if (state.concern !== 'all' && p.concerns.indexOf(state.concern) < 0) return false;
      if (q) {
        var hay = (p.name[state.lang] + ' ' + p.desc[state.lang] + ' ' + p.name.en).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function stars(n) {
    var full = Math.round(n);
    var s = '';
    for (var i = 0; i < 5; i++) s += '<span style="opacity:' + (i < full ? 1 : .25) + '">★</span>';
    return s;
  }
  function catName(id) { return (KC.CATEGORIES.filter(function (c) { return c.id === id; })[0] || { name: {} }).name[state.lang] || ''; }

  function renderGrid() {
    var list = filtered();
    if (!list.length) {
      $('#grid').innerHTML = '<div style="grid-column:1/-1;padding:40px 0;color:#878d97">' + t('noResults') + '</div>';
      return;
    }
    $('#grid').innerHTML = list.map(function (p) {
      var off = p.was ? pct(p) : 0;
      var wished = state.wish.indexOf(p.id) >= 0;
      return '<article class="card" data-p="' + p.id + '">' +
        '<div class="ph">' +
          '<div class="flags">' + (p.best ? '<span class="flag best">BEST</span>' : '') + (off ? '<span class="flag off">-' + off + '%</span>' : '') + '</div>' +
          '<button class="heart ' + (wished ? 'on' : '') + '" data-wish="' + p.id + '" aria-label="wishlist"><svg width="17" height="17"><use href="#' + (wished ? 'i-heart-f' : 'i-heart') + '"/></svg></button>' +
          '<img src="' + p.img + '" alt="' + p.name[state.lang] + '" loading="lazy">' +
          '<button class="quick" data-add="' + p.id + '">' + t('best.add') + '</button>' +
        '</div>' +
        '<div class="meta">' +
          '<div class="cat">' + catName(p.cat) + '</div>' +
          '<a class="nm" href="#" data-open="' + p.id + '">' + p.name[state.lang] + '</a>' +
          '<div class="rate"><span class="stars">' + stars(p.rat) + '</span><span>' + p.rat.toFixed(1) + ' (' + p.rev.toLocaleString() + ')</span></div>' +
          '<div class="pr"><b>' + money(p.price) + '</b>' + (p.was ? '<s>' + money(p.was) + '</s><span class="pc">' + off + '% ' + t('deal.off') + '</span>' : '') + '</div>' +
          '<div class="size">' + p.size + '</div>' +
        '</div></article>';
    }).join('');
  }

  /* ---------- deals ---------- */
  function renderDeals() {
    var deals = KC.PRODUCTS.filter(function (p) { return p.deal; }).slice(0, 3);
    $('#deals').innerHTML = deals.map(function (p, i) {
      var off = pct(p) + 10;
      var claimed = [72, 88, 61][i];
      return '<article class="deal" data-open="' + p.id + '" style="cursor:pointer">' +
        '<div class="im"><img src="' + p.img + '" alt="' + p.name[state.lang] + '"></div>' +
        '<div class="b"><div class="tag">' + t('deal.kicker') + '</div>' +
        '<div class="nm">' + p.name[state.lang] + '</div>' +
        '<div class="pr"><b>' + money(Math.round(p.price * 0.9)) + '</b><s>' + money(p.was) + '</s><span class="pc">' + off + '%</span></div>' +
        '<div class="bar"><i style="width:' + claimed + '%"></i></div>' +
        '<div class="bar-t">' + claimed + '% ' + t('deal.claimed') + '</div></div></article>';
    }).join('');
  }
  function tick() {
    var now = new Date(), end = new Date(now); end.setHours(24, 0, 0, 0);
    var d = Math.max(0, Math.floor((end - now) / 1000));
    var h = Math.floor(d / 3600), m = Math.floor((d % 3600) / 60), s = d % 60;
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    $('#ch').textContent = p(h); $('#cm').textContent = p(m); $('#cs').textContent = p(s);
  }

  /* ---------- reviews ---------- */
  function renderReviews() {
    $('#reviews').innerHTML = KC.REVIEWS.map(function (r) {
      var p = product(r.prod);
      return '<article class="rev">' +
        '<div class="q">“</div>' +
        '<div class="stars">' + stars(r.stars) + '</div>' +
        '<p class="tx">' + r.text[state.lang] + '</p>' +
        '<div class="who"><span class="av">' + r.who.slice(0, 1) + '</span>' +
        '<span><b>' + r.who + '</b><span>' + r.city[state.lang] + ' · ' + t('reviews.from') + ' ' + p.name[state.lang] + '</span></span>' +
        '<span class="vf">' + t('reviews.verified') + '</span></div></article>';
    }).join('');
  }
  function renderLangs() {
    $('#langs').innerHTML = LANGS.map(function (l) {
      return '<span class="' + (l.id === state.lang ? 'on' : '') + '" data-lang="' + l.id + '" style="cursor:pointer">' + l.code + ' · ' + l.name + '</span>';
    }).join('');
  }

  /* ---------- cart ---------- */
  function cartCount() { return state.cart.reduce(function (a, i) { return a + i.q; }, 0); }
  function cartTotal() { return state.cart.reduce(function (a, i) { return a + product(i.id).price * i.q; }, 0); }
  function cartWeight() { return state.cart.reduce(function (a, i) { return a + (WEIGHT[product(i.id).cat] || .3) * i.q; }, 0); }
  function shipCost() {
    if (!state.cart.length) return 0;
    var tot = cartTotal();
    if (tot >= KC.FREE_SHIP_KRW) return 0;
    var extra = Math.max(0, Math.ceil((cartWeight() - 0.5) / 0.5));
    return country().ship + extra * country().add;
  }
  function renderCart() {
    var n = cartCount();
    [['#cartN'], ['#cartN2']].forEach(function (sel) {
      var el = $(sel[0]); if (!el) return;
      el.style.display = n ? 'grid' : 'none'; el.textContent = n;
    });
    var wn = state.wish.length;
    [['#wishN'], ['#wishN2']].forEach(function (sel) {
      var el = $(sel[0]); if (!el) return;
      el.style.display = wn ? 'grid' : 'none'; el.textContent = wn;
    });
    var body = $('#cartBody');
    if (!state.cart.length) {
      body.innerHTML = '<div class="empty"><b>' + t('cart.empty') + '</b><p>' + t('cart.emptySub') + '</p></div>';
    } else {
      body.innerHTML = state.cart.map(function (i) {
        var p = product(i.id);
        return '<div class="ci"><img src="' + p.img + '" alt=""><div>' +
          '<div class="nm">' + p.name[state.lang] + '</div><div class="sz">' + p.size + '</div>' +
          '<div class="row"><div class="qty"><button data-dec="' + p.id + '">−</button><span>' + i.q + '</span><button data-inc="' + p.id + '">+</button></div>' +
          '<div class="pr">' + money(p.price * i.q) + '</div></div>' +
          '<button class="rm" data-rm="' + p.id + '">' + t('cart.remove') + '</button>' +
          '</div></div>';
      }).join('');
    }
    var tot = cartTotal(), ship = shipCost();
    $('#cartSub').textContent = money(tot);
    $('#cartShip').textContent = state.cart.length ? (ship ? money(ship) : t('cart.free')) : '—';
    $('#cartTot').textContent = money(tot + ship);
    var left = KC.FREE_SHIP_KRW - tot;
    var pctDone = Math.min(100, Math.round(tot / KC.FREE_SHIP_KRW * 100));
    $('#freeDel').innerHTML = (left > 0
      ? '<b>' + money(left) + '</b> ' + t('cart.freeLeft')
      : t('cart.freeOk')) + '<div class="bar"><i style="width:' + pctDone + '%"></i></div>';
    $('#goCheckout').disabled = !state.cart.length;
    $('#goCheckout').style.opacity = state.cart.length ? 1 : .45;
  }
  function addToCart(id, q) {
    var line = state.cart.filter(function (i) { return i.id === id; })[0];
    if (line) line.q += (q || 1); else state.cart.push({ id: id, q: q || 1 });
    save(); renderCart(); toast(t('toast.cart'));
    openDrawer('#cartDrawer');
  }
  function setQty(id, d) {
    var line = state.cart.filter(function (i) { return i.id === id; })[0];
    if (!line) return;
    line.q += d;
    if (line.q <= 0) state.cart = state.cart.filter(function (i) { return i.id !== id; });
    save(); renderCart();
  }
  function toggleWish(id, silent) {
    var i = state.wish.indexOf(id);
    if (i >= 0) { state.wish.splice(i, 1); if (!silent) toast(t('toast.unwish')); }
    else { state.wish.push(id); if (!silent) toast(t('toast.wish')); }
    save(); renderCart(); renderGrid(); renderWish(); syncHearts();
  }
  function syncHearts() {
    $$('.card').forEach(function (c) {
      var id = c.getAttribute('data-p'), h = $('.heart', c), on = state.wish.indexOf(id) >= 0;
      h.classList.toggle('on', on);
      $('use', h).setAttribute('href', on ? '#i-heart-f' : '#i-heart');
    });
  }
  function renderWish() {
    var body = $('#wishBody');
    if (!state.wish.length) {
      body.innerHTML = '<div class="empty"><b>' + t('wish.empty') + '</b><p>' + t('wish.emptySub') + '</p></div>';
      return;
    }
    body.innerHTML = state.wish.map(function (id) {
      var p = product(id);
      return '<div class="ci"><img src="' + p.img + '" alt=""><div>' +
        '<div class="nm">' + p.name[state.lang] + '</div><div class="sz">' + p.size + '</div>' +
        '<div class="row"><div class="pr">' + money(p.price) + '</div>' +
        '<button class="btn btn-ghost" style="height:32px;padding:0 12px;font-size:10px" data-move="' + p.id + '">' + t('wish.move') + '</button></div>' +
        '</div></div>';
    }).join('');
  }

  function closePicks() { $$('.pick').forEach(function (x) { x.classList.remove('open'); }); }

  /* ---------- drawers / modals ---------- */
  function openDrawer(sel) { closeAll(); $('#scrim').classList.add('on'); $(sel).classList.add('on'); document.body.style.overflow = 'hidden'; }
  function openModal(sel) { closeAll(); $('#scrim').classList.add('on'); $(sel).classList.add('on'); document.body.style.overflow = 'hidden'; }
  function closeAll() {
    $('#scrim').classList.remove('on');
    $$('.drawer,.modal').forEach(function (el) { el.classList.remove('on'); });
    document.body.style.overflow = '';
    $('#chat').classList.remove('open');
  }

  /* ---------- login ---------- */
  var SOCS = {
    global: [
      { id: 'google', label: 'Google', cls: 'google', mark: '<span style="font-weight:800;color:#4285f4;font-size:17px">G</span>' },
      { id: 'apple', label: 'Apple', cls: 'apple', mark: appleMark() },
      { id: 'wa', label: 'WhatsApp', cls: 'wa', mark: '<svg width="13" height="13" style="color:#fff"><use href="#i-wa"/></svg>' }
    ],
    es: [
      { id: 'google', label: 'Google', cls: 'google', mark: '<span style="font-weight:800;color:#4285f4;font-size:17px">G</span>' },
      { id: 'wa', label: 'WhatsApp', cls: 'wa', mark: '<svg width="13" height="13" style="color:#fff"><use href="#i-wa"/></svg>' },
      { id: 'fb', label: 'Facebook', cls: 'fb', mark: '<span style="font-weight:800;font-size:15px">f</span>' },
      { id: 'apple', label: 'Apple', cls: 'apple', mark: appleMark() }
    ],
    cn: [
      { id: 'wc', label: 'WeChat 微信', cls: 'wc', mark: '<svg width="13" height="13" style="color:#fff"><use href="#i-chat"/></svg>' },
      { id: 'ap', label: 'Alipay 支付宝', cls: 'ap', mark: '<span style="font-weight:800;font-size:13px">支</span>' },
      { id: 'google', label: 'Google', cls: 'google', mark: '<span style="font-weight:800;color:#4285f4;font-size:17px">G</span>' }
    ],
    cis: [
      { id: 'tg', label: 'Telegram', cls: 'tg', mark: '<svg width="13" height="13" style="color:#fff"><use href="#i-tg"/></svg>' },
      { id: 'vk', label: 'VK ID', cls: 'vk', mark: '<span style="font-weight:800;font-size:9.5px">VK</span>' },
      { id: 'google', label: 'Google', cls: 'google', mark: '<span style="font-weight:800;color:#4285f4;font-size:17px">G</span>' }
    ],
    vn: [
      { id: 'zalo', label: 'Zalo', cls: 'zalo', mark: '<span style="font-weight:800;font-size:9px">Zalo</span>' },
      { id: 'fb', label: 'Facebook', cls: 'fb', mark: '<span style="font-weight:800;font-size:15px">f</span>' },
      { id: 'google', label: 'Google', cls: 'google', mark: '<span style="font-weight:800;color:#4285f4;font-size:17px">G</span>' },
      { id: 'wa', label: 'WhatsApp', cls: 'wa', mark: '<svg width="13" height="13" style="color:#fff"><use href="#i-wa"/></svg>' }
    ]
  };
  function appleMark() {
    return '<svg width="13" height="13" viewBox="0 0 24 24" fill="#fff"><path d="M12.2 7.3c-.3-1.8.7-3.5 2.4-4.1.3 1.8-.8 3.6-2.4 4.1Z"/><path d="M12.1 8.2c1.9-1.6 4.9-.7 5.9 1.7 1.6 3.7-.5 8.2-2.8 10.4-1 1-2.1 1-3.1 0-1 1-2.1 1-3.1 0C6.6 18.1 4.5 13.6 6.1 9.9c1-2.4 4-3.3 5.9-1.7Z"/></svg>';
  }
  var loginMode = 'soc';
  function renderLogin() {
    var reg = country().region;
    var provs = SOCS[reg] || SOCS.global;
    var body = $('#loginBody');
    if (loginMode === 'otp') {
      body.innerHTML = '<h4 style="font-size:15px">' + t('login.otpTitle') + '</h4>' +
        '<p style="font-size:12px;color:#878d97;margin-top:6px">' + t('login.otpSub') + ' +1 (415) ••• 24 88</p>' +
        '<div class="otp">' + [1, 2, 3, 4, 5, 6].map(function () { return '<input maxlength="1" inputmode="numeric" value="' + (Math.floor(Math.random() * 9) + 1) + '">'; }).join('') + '</div>' +
        '<button class="btn btn-pri block" id="otpOk">' + t('login.otpBtn') + '</button>' +
        '<div style="text-align:center;margin-top:12px"><button class="fine" style="text-decoration:underline" id="otpBack">' + t('login.resend') + '</button></div>';
      $('#otpOk').onclick = function () { closeAll(); toast(t('login.signin')); };
      $('#otpBack').onclick = function () { loginMode = 'soc'; renderLogin(); };
      return;
    }
    body.innerHTML =
      '<div class="socs">' + provs.map(function (s) {
        return '<button class="soc ' + s.cls + '" data-soc="' + s.id + '"><span class="ic">' + s.mark + '</span>' + s.label + '<span class="arw">›</span></button>';
      }).join('') + '</div>' +
      (provs.some(function (s) { return s.id === 'wa'; }) ? '<div class="soc-hint">' + t('login.whatsappNote') + '</div>' : '') +
      '<div class="or">' + t('login.or') + '</div>' +
      '<div class="fld"><input type="email" placeholder="' + t('login.email') + '"></div>' +
      '<div class="fld"><input type="password" placeholder="' + t('login.pw') + '"></div>' +
      '<button class="btn btn-pri block" id="emailIn">' + t('login.signin') + '</button>' +
      '<div style="display:flex;justify-content:space-between;margin-top:12px"><button class="fine" style="text-decoration:underline">' + t('login.forgot') + '</button><button class="fine" style="text-decoration:underline">' + t('login.create') + '</button></div>' +
      '<p class="fine">' + t('login.terms') + '</p>';
    $$('[data-soc]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-soc');
        if (id === 'wa') { loginMode = 'otp'; renderLogin(); return; }
        toast(b.textContent.replace('›', '').trim() + ' · ' + t('login.demo'));
        setTimeout(closeAll, 600);
      };
    });
    $('#emailIn').onclick = function () { closeAll(); toast(t('login.signin')); };
  }

  /* ---------- checkout ---------- */
  var PAYMENTS = {
    global: [
      { id: 'card', label: 'Visa / Mastercard / JCB / AMEX', tag: 'Eximbay', lg: 'CARD' },
      { id: 'paypal', label: 'PayPal', tag: 'Buyer protection', lg: 'PP' },
      { id: 'applepay', label: 'Apple Pay', tag: '1-tap', lg: 'APPLE' },
      { id: 'googlepay', label: 'Google Pay', tag: '1-tap', lg: 'GPAY' },
      { id: 'klarna', label: 'Klarna — pay in 3', tag: 'BNPL', lg: 'KLARNA' }
    ],
    es: [
      { id: 'card', label: 'Visa / Mastercard / AMEX', tag: 'Eximbay', lg: 'CARD' },
      { id: 'mercadopago', label: 'Mercado Pago', tag: 'LatAm wallets', lg: 'MP' },
      { id: 'oxxo', label: 'OXXO — cash in store', tag: 'Mexico only', lg: 'OXXO' },
      { id: 'paypal', label: 'PayPal', tag: 'Cross-border', lg: 'PP' }
    ],
    cn: [
      { id: 'alipay', label: 'Alipay 支付宝', tag: 'Alipay+', lg: 'ALI' },
      { id: 'wechatpay', label: 'WeChat Pay 微信支付', tag: 'QR / in-app', lg: 'WECHAT' },
      { id: 'unionpay', label: 'UnionPay 银联', tag: 'CN debit cards', lg: 'UP' },
      { id: 'card', label: 'Visa / Mastercard / JCB', tag: 'Foreign cards', lg: 'CARD' }
    ],
    cis: [
      { id: 'card', label: 'Visa / Mastercard', tag: 'Non-RU issued', lg: 'CARD' },
      { id: 'kaspi', label: 'Kaspi Pay', tag: 'Kazakhstan', lg: 'KASPI' },
      { id: 'uzcard', label: 'Uzcard / Humo', tag: 'Uzbekistan', lg: 'UZCARD' },
      { id: 'paypal', label: 'PayPal', tag: 'Where available', lg: 'PP' }
    ],
    vn: [
      { id: 'momo', label: 'MoMo', tag: 'Wallet', lg: 'MOMO' },
      { id: 'vnpay', label: 'VNPay', tag: 'QR / bank', lg: 'VNPAY' },
      { id: 'zalopay', label: 'ZaloPay', tag: 'Wallet', lg: 'ZALO' },
      { id: 'card', label: 'Visa / Mastercard / JCB', tag: 'International', lg: 'CARD' }
    ]
  };
  function payList() { return PAYMENTS[country().region] || PAYMENTS.global; }

  function renderCo() {
    var wrap = $('#coBody');
    $('#coSteps').innerHTML = [t('co.step1'), t('co.step2'), t('co.step3')].map(function (s, i) {
      return '<div class="' + (state.coStep === i + 1 ? 'on' : '') + '"><b>' + (i + 1) + '</b>' + s + '</div>';
    }).join('');

    if (state.order) {
      wrap.innerHTML = '<div class="done" style="grid-column:1/-1"><div class="tick">✓</div><h3>' + t('co.done') + '</h3><p>' + t('co.doneSub') + '</p>' +
        '<div class="od">' + t('co.orderNo') + ' <b>' + state.order.no + '</b><br><span style="font-size:11px;color:#878d97">' + t('co.eta') + ' · ' + country().days + ' ' + t('unit.days') + '</span></div><br>' +
        '<button class="btn btn-pri" id="againBtn">' + t('co.again') + '</button></div>';
      $('#againBtn').onclick = function () {
        state.order = null; state.cart = []; save(); closeAll(); renderCart();
      };
      return;
    }

    var side = '<div class="co-side"><h4>' + t('co.order') + '</h4>' +
      state.cart.map(function (i) {
        var p = product(i.id);
        return '<div class="side-item"><img src="' + p.img + '"><div class="n">' + p.name[state.lang] + '<div class="q">x' + i.q + ' · ' + p.size + '</div></div><div class="p">' + money(p.price * i.q) + '</div></div>';
      }).join('') +
      '<div style="margin-top:16px"><div class="side-line"><span>' + t('cart.subtotal') + '</span><span>' + money(cartTotal()) + '</span></div>' +
      '<div class="side-line"><span>' + t('cart.shipping') + '</span><span>' + (shipCost() ? money(shipCost()) : t('cart.free')) + '</span></div>' +
      '<div class="side-line"><span>' + t('co.eta') + '</span><span>' + country().days + ' ' + t('unit.days') + '</span></div>' +
      '<div class="side-line tot"><span>' + t('cart.total') + '</span><span>' + money(cartTotal() + shipCost()) + '</span></div></div>' +
      '<div class="fine">' + t('ccyNote') + '</div></div>';

    var main = '';
    if (state.coStep === 1) {
      main = '<div class="co-main"><h4>' + t('co.step1') + '</h4>' +
        '<div class="fld"><label>' + t('co.name') + '</label><input id="fName" value="Maria Lopez"></div>' +
        '<div class="two-f"><div class="fld"><label>' + t('co.email') + '</label><input id="fEmail" type="email" value="maria@example.com"></div>' +
        '<div class="fld"><label>' + t('co.phone') + '</label><input id="fPhone" value="+1 415 555 0182"></div></div>' +
        '<div class="fld"><label>' + t('co.addr') + '</label><input id="fAddr" value="1200 Market Street"></div>' +
        '<div class="fld"><label>' + t('co.addr2') + '</label><input id="fAddr2" placeholder="Apt 4B"></div>' +
        '<div class="two-f"><div class="fld"><label>' + t('co.city') + '</label><input id="fCity" value="San Francisco"></div>' +
        '<div class="fld"><label>' + t('co.zip') + '</label><input id="fZip" value="94102"></div></div>' +
        '<div class="fld"><label>' + t('co.country') + '</label><select id="fCountry">' +
        KC.COUNTRIES.map(function (c) { return '<option value="' + c.code + '" ' + (c.code === state.country ? 'selected' : '') + '>' + c.code + ' — ' + c.name[state.lang] + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="fld"><label>' + t('co.note') + '</label><textarea></textarea></div>' +
        '<div class="co-nav"><span></span><button class="btn btn-pri" id="to2">' + t('co.next') + '</button></div></div>';
    } else if (state.coStep === 2) {
      var list = payList();
      if (!state.pay || !list.some(function (p) { return p.id === state.pay; })) state.pay = list[0].id;
      main = '<div class="co-main"><h4>' + t('co.method') + '</h4>' +
        '<div class="fine" style="margin:0 0 12px">' + t('co.localNote') + ' — ' + country().name[state.lang] + ' (' + state.country + ')</div>' +
        '<div class="pay-list">' + list.map(function (p) {
          return '<label class="payopt ' + (p.id === state.pay ? 'on' : '') + '"><input type="radio" name="pay" value="' + p.id + '" ' + (p.id === state.pay ? 'checked' : '') + '><span class="lg">' + p.lg + '</span>' + p.label + '<span class="tag">' + p.tag + '</span></label>';
        }).join('') + '</div>' +
        '<div class="cardf ' + (state.pay === 'card' ? 'on' : '') + '" id="cardf">' +
        '<div class="fld" style="margin-bottom:10px"><label>' + t('co.cardNo') + '</label><input value="4242 4242 4242 4242"></div>' +
        '<div class="two-f"><div class="fld" style="margin:0"><label>' + t('co.exp') + '</label><input value="12 / 28"></div><div class="fld" style="margin:0"><label>' + t('co.cvc') + '</label><input value="123"></div></div>' +
        '<div class="fld" style="margin:10px 0 0"><label>' + t('co.holder') + '</label><input value="MARIA LOPEZ"></div></div>' +
        '<div class="fine">' + t('co.payNote') + '</div>' +
        '<div class="co-nav"><button class="btn btn-ghost" id="to1">' + t('co.back') + '</button><button class="btn btn-pri" id="to3">' + t('co.next') + '</button></div></div>';
    } else {
      var pm = payList().filter(function (p) { return p.id === state.pay; })[0] || payList()[0];
      var cu = state.customer || {};
      main = '<div class="co-main"><h4>' + t('co.step3') + '</h4>' +
        '<div style="border:1px solid #eae5e0;padding:16px;font-size:12.5px;line-height:1.8">' +
        '<b>' + (cu.name || '') + '</b><br>' + (cu.addr || '') + '<br>' + (cu.city || '') + ', ' + (cu.zip || '') + '<br>' + country().name[state.lang] + '<br>' +
        (cu.email || '') + ' · ' + (cu.phone || '') + '</div>' +
        '<div style="border:1px solid #eae5e0;border-top:0;padding:14px 16px;font-size:12.5px"><b>' + t('co.method') + '</b><br><span class="lg" style="display:inline-block;margin-top:4px">' + pm.lg + '</span> ' + pm.label + '</div>' +
        '<div class="co-nav"><button class="btn btn-ghost" id="to2b">' + t('co.back') + '</button><button class="btn btn-rose" id="place">' + t('co.place') + '</button></div>' +
        '<div class="fine">' + t('co.payNote') + '</div></div>';
    }
    wrap.innerHTML = main + side;

    var bind = function (id, fn) { var el = $('#' + id); if (el) el.onclick = fn; };
    bind('to2', function () { captureCustomer(); state.coStep = 2; renderCo(); });
    bind('to1', function () { state.coStep = 1; renderCo(); });
    bind('to2b', function () { state.coStep = 2; renderCo(); });
    bind('to3', function () { state.coStep = 3; renderCo(); });
    bind('place', function () {
      var b = $('#place'); b.textContent = t('co.paying'); b.disabled = true;
      var localNo = 'KC-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 8999);
      var done = function (no) {
        state.order = { no: no || localNo };
        state.cart = [];
        save(); renderCo();
      };
      var payload = {
        items: state.cart.map(function (i) { return { id: i.id, q: i.q }; }),
        customer: state.customer || {},
        country: state.country,
        lang: state.lang,
        pay: state.pay,
        shipping: shipCost()
      };
      var sent = false;
      try {
        sent = fetch('/api/orders', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload)
        }).then(function (r) { return r.json(); }).then(function (j) {
          return j && j.ok ? j.no : null;
        }).catch(function () { return null; });
      } catch (e) { sent = Promise.resolve(null); }
      Promise.resolve(sent).then(function (no) {
        setTimeout(function () { done(no); }, 500);
      });
    });
    var fc = $('#fCountry');
    if (fc) fc.onchange = function () {
      state.country = fc.value;
      var c = country(); state.ccy = c.ccy; save(); applyLang(); renderCo();
    };
    $$('.payopt input').forEach(function (r) {
      r.onchange = function () {
        state.pay = r.value;
        $$('.payopt').forEach(function (l) { l.classList.toggle('on', $('input', l).checked); });
        $('#cardf').classList.toggle('on', state.pay === 'card');
      };
    });
  }

  function captureCustomer() {
    var g = function (id) { var el = $('#' + id); return el ? el.value.trim() : ''; };
    state.customer = {
      name: g('fName'), email: g('fEmail'), phone: g('fPhone'),
      addr: g('fAddr') + (g('fAddr2') ? ' ' + g('fAddr2') : ''),
      city: g('fCity'), zip: g('fZip'), country: state.country
    };
    save();
  }

  /* ---------- product modal ---------- */
  function openProduct(id) {
    var p = product(id);
    var off = p.was ? pct(p) : 0;
    $('#prodBody').innerHTML =
      '<div class="im"><img src="' + p.img + '" alt="' + p.name[state.lang] + '"></div>' +
      '<div class="dt"><div class="cat">' + catName(p.cat) + '</div><h3>' + p.name[state.lang] + '</h3>' +
      '<div class="rate" style="font-size:11.5px;color:#878d97"><span class="stars">' + stars(p.rat) + '</span> ' + p.rat.toFixed(1) + ' · ' + p.rev.toLocaleString() + ' ' + t('prod.reviews') + '</div>' +
      '<div class="pr"><b>' + money(p.price) + '</b>' + (p.was ? '<s>' + money(p.was) + '</s><span class="pc">-' + off + '%</span>' : '') + '</div>' +
      '<p class="tx">' + p.desc[state.lang] + '</p>' +
      '<div class="size">' + t('prod.size') + ': <b>' + p.size + '</b></div>' +
      '<div class="acts"><button class="btn btn-pri" id="pmAdd" style="flex:2">' + t('prod.add') + '</button>' +
      '<button class="btn btn-ghost" id="pmWish" style="flex:1">' + t('prod.wish') + '</button></div>' +
      '<div class="trustm"><span>' + t('prod.auth') + '</span><span>' + t('prod.freeShip') + '</span><span>' + t('cart.estimate') + ': ' + country().days + ' ' + t('unit.days') + '</span></div>' +
      '</div>';
    $('#pmAdd').onclick = function () { addToCart(id); closeAll(); };
    $('#pmWish').onclick = function () { toggleWish(id); };
    openModal('#prodModal');
  }

  /* ---------- toast ---------- */
  var toastTimer;
  function toast(msg) {
    $('#toastT').textContent = msg;
    $('#toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $('#toast').classList.remove('on'); }, 2200);
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var mc = e.target.closest('[data-mcat]'), mg = e.target.closest('[data-mgo]'), dc = e.target.closest('[data-close2]');
    if (dc) { $('#searchOv').classList.remove('on'); return; }
    if (mc) { e.preventDefault(); state.cat = mc.getAttribute('data-mcat'); state.concern = 'all'; renderTabs(); renderGrid(); closeAll(); setTimeout(function(){ $('#best').scrollIntoView({behavior:'smooth'}); },80); return; }
    if (mg) {
      e.preventDefault(); var k = mg.getAttribute('data-mgo');
      if (k === 'login') { loginMode = 'soc'; renderLogin(); openModal('#loginModal'); return; }
      if (k === 'wish') { openDrawer('#wishDrawer'); return; }
      closeAll(); setTimeout(function(){ (k === 'deal' ? $('#deal') : $('#best')).scrollIntoView({behavior:'smooth'}); },80); return;
    }
    var el = e.target.closest('[data-add],[data-wish],[data-open],[data-inc],[data-dec],[data-rm],[data-move],[data-lang],[data-ccy],[data-country],[data-cat],[data-concern],[data-close],[data-go],[data-chat]');
    if (!el) {
      if (!e.target.closest('.pick') ) $$('.pick').forEach(function (p) { p.classList.remove('open'); });
      return;
    }
    var d = el.dataset;
    if (d.add) { e.preventDefault(); addToCart(d.add); }
    else if (d.wish) { e.preventDefault(); toggleWish(d.wish); }
    else if (d.open) { e.preventDefault(); openProduct(d.open); }
    else if (d.inc) { setQty(d.inc, 1); }
    else if (d.dec) { setQty(d.dec, -1); }
    else if (d.rm) { state.cart = state.cart.filter(function (i) { return i.id !== d.rm; }); save(); renderCart(); }
    else if (d.move) { addToCart(d.move); toggleWish(d.move, true); }
    else if (d.lang) { state.lang = d.lang; save(); applyLang(); closePicks(); toast(t('toast.lang')); }
    else if (d.ccy) { state.ccy = d.ccy; save(); applyLang(); closePicks(); toast(t('toast.ccy')); }
    else if (d.country) { state.country = d.country; state.ccy = country().ccy; save(); applyLang(); closePicks(); }
    else if (d.cat) { state.cat = d.cat; renderTabs(); renderGrid(); }
    else if (d.concern) { state.concern = d.concern; renderConcerns(); renderGrid(); }
    else if (d.close !== undefined) { closeAll(); }
    else if (d.go) {
      if (d.go === 'top') { window.scrollTo({ top: 0, behavior: 'smooth' }); }
      else if (d.go === 'best') { $('#best').scrollIntoView({ behavior: 'smooth' }); }
      else if (d.go === 'grid') { $('#best').scrollIntoView({ behavior: 'smooth' }); }
      else if (d.go === 'cart') { openDrawer('#cartDrawer'); }
      else if (d.go === 'wish') { openDrawer('#wishDrawer'); }
    }
    else if (d.chat) {
      var map = { wa: 'https://wa.me/821000000000', tg: 'https://t.me/kceleb_support', kk: 'https://pf.kakao.com/_kcelebsupport/chat' };
      window.open(map[d.chat], '_blank');
    }
  });

  $$('.pick > button').forEach(function (b) {
    b.onclick = function (e) {
      e.stopPropagation();
      var p = b.parentElement, was = p.classList.contains('open');
      $$('.pick').forEach(function (x) { x.classList.remove('open'); });
      if (!was) p.classList.add('open');
    };
  });

  $('#btnCart').onclick = function () { openDrawer('#cartDrawer'); };
  $('#btnWish').onclick = function () { openDrawer('#wishDrawer'); };
  $('#btnLogin').onclick = function () { loginMode = 'soc'; renderLogin(); openModal('#loginModal'); };
  $('#goCheckout').onclick = function () { if (!state.cart.length) return; state.coStep = 1; state.order = null; state.pay = ''; renderCo(); openModal('#coModal'); };
  $('#scrim').onclick = closeAll;
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAll();
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); $('#q').focus(); }
  });
  $('#chatFab').onclick = function () { $('#chat').classList.toggle('open'); };
  $('#q').addEventListener('input', function (e) { state.q = e.target.value; renderGrid(); });
  $('#newsForm').onsubmit = function (e) { e.preventDefault(); $('#newsOk').style.display = 'block'; $('#newsEmail').value = ''; };
  $('#burger').onclick = function () { openDrawer('#menuDrawer'); };
  $('#btnSearch').onclick = function () { closeAll(); $('#searchOv').classList.add('on'); $('#q2').value = state.q; $('#q2').focus(); };
  $('#q2').addEventListener('input', function (e) { state.q = e.target.value; $('#q').value = state.q; renderGrid(); });
  $('#q2').addEventListener('keydown', function (e) { if (e.key === 'Enter') { $('#searchOv').classList.remove('on'); $('#best').scrollIntoView({ behavior: 'smooth' }); } });
  function renderMenu() {
    var cats = KC.CATEGORIES.map(function (c) {
      return '<a class="m-lnk" href="#grid" data-mcat="' + c.id + '">' + c.name[state.lang] + '<span>›</span></a>';
    }).join('');
    $('#menuBody').innerHTML =
      '<a class="m-lnk" href="#best" data-mgo="best">' + t('nav.best') + '<span>›</span></a>' + cats +
      '<a class="m-lnk" href="#deal" data-mgo="deal">' + t('nav.sale') + '<span>›</span></a>' +
      '<a class="m-lnk" href="#" data-mgo="wish">' + t('util.wishlist') + '<span>' + state.wish.length + '</span></a>' +
      '<a class="m-lnk" href="#" data-mgo="login">' + t('util.account') + '<span>›</span></a>' +
      '<div class="m-h">' + t('util.lang').toUpperCase() + '</div><div class="m-langs">' +
      LANGS.map(function (l) { return '<button data-lang="' + l.id + '" class="' + (l.id === state.lang ? 'on' : '') + '">' + l.name + '</button>'; }).join('') + '</div>' +
      '<div class="m-h">' + t('util.ccy').toUpperCase() + '</div><div class="m-langs">' +
      CCY_LIST.map(function (c) { return '<button data-ccy="' + c + '" class="' + (c === state.ccy ? 'on' : '') + '">' + c + '</button>'; }).join('') + '</div>' +
      '<div class="m-h">' + t('util.ship').toUpperCase() + '</div><div class="m-langs">' +
      KC.COUNTRIES.map(function (c) { return '<button data-country="' + c.code + '" class="' + (c.code === state.country ? 'on' : '') + '">' + c.name[state.lang] + '</button>'; }).join('') + '</div>';
  }

  /* ---------- init ---------- */
  var booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    applyLang();
    tick(); setInterval(tick, 1000);
  }
  if (window.KC_READY_PROMISE) {
    Promise.race([
      window.KC_READY_PROMISE,
      new Promise(function (res) { setTimeout(res, 1500); })
    ]).then(boot);
  } else {
    boot();
  }
})();
