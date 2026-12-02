/* 쇼핑몰 상품을 D1 API에서 실시간으로 불러옵니다.
   API가 느리거나 실패하면 js/data.js의 기본 상품으로 그대로 동작합니다(무중단). */
(function () {
  'use strict';
  if (!window.fetch || !window.KC) return;

  function normalize(p) {
    return {
      id: p.id,
      img: p.img || 'img/p1.jpg',
      cat: p.cat || 'skincare',
      concerns: Array.isArray(p.concerns) ? p.concerns : [],
      price: Number(p.price) || 0,
      was: Number(p.was) || 0,
      rat: Number(p.rat) || 5,
      rev: Number(p.rev) || 0,
      best: !!p.best,
      deal: !!p.deal,
      size: p.size || '',
      stock: p.stock == null ? 0 : Number(p.stock),
      name: p.name || {},
      desc: p.desc || {}
    };
  }

  window.KC_READY_PROMISE = fetch('/api/products', { headers: { accept: 'application/json' } })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (j) {
      if (!j || !j.ok || !Array.isArray(j.products) || !j.products.length) throw new Error('empty');
      var list = j.products.map(normalize).filter(function (p) {
        return p.price > 0 && p.name && (p.name.en || p.name.es || p.name.zh || p.name.ru || p.name.vi);
      });
      if (!list.length) throw new Error('empty');
      KC.PRODUCTS = list;
      window.KC_LIVE = true;
      return list;
    })
    .catch(function () {
      window.KC_LIVE = false;
      return null;
    });
})();
