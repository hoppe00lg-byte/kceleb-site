/* ================= K-CELEB 관리자 페이지 ================= */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var LANGS = ['en', 'es', 'zh', 'ru', 'vi'];
  var LANG_NAME = { en: '영어(EN)', es: '스페인어(ES)', zh: '중국어(ZH)', ru: '러시아어(RU)', vi: '베트남어(VI)' };
  var CAT_KO = { skincare: '스킨케어', makeup: '메이크업', hairbody: '헤어·바디', kfood: 'K-푸드', lifestyle: '생활용품', goods: 'K-굿즈' };
  var STATUS_KO = { new: '신규주문', paid_wait: '결제대기', preparing: '접수(준비중)', shipped: '배송중', done: '완료', canceled: '취소' };

  var S = {
    token: localStorage.getItem('kc.admin.token') || '',
    products: [],
    orders: [],
    counts: {},
    settings: {},
    edit: null,
    lang: 'en',
    orderFilter: ''
  };

  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }
  function won(n) { return (Number(n) || 0).toLocaleString('ko-KR') + '원'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function dt(s) {
    if (!s) return '-';
    var d = new Date(s);
    if (isNaN(d)) return s;
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* ---------------- API ---------------- */
  function api(path, opts) {
    opts = opts || {};
    var h = { 'content-type': 'application/json' };
    if (S.token) h.authorization = 'Bearer ' + S.token;
    return fetch(path, {
      method: opts.method || 'GET',
      headers: h,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'HTTP ' + r.status }; }).then(function (j) {
        if (r.status === 401 && path.indexOf('/login') < 0) { showGate('다시 로그인해 주세요.'); }
        if (!r.ok || j.ok === false) throw new Error(j.error || ('HTTP ' + r.status));
        return j;
      });
    });
  }

  /* ---------------- 로그인 ---------------- */
  function showGate(msg) {
    S.token = '';
    localStorage.removeItem('kc.admin.token');
    $('#app').hidden = true;
    $('#gate').hidden = false;
    $('#gateErr').textContent = msg || '';
  }
  function showApp() {
    $('#gate').hidden = true;
    $('#app').hidden = false;
    loadProducts();
    loadSettings();
    loadOrders();
  }
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var pw = $('#pw').value;
    if (!pw) return;
    $('#loginBtn').disabled = true;
    $('#loginBtn').textContent = '확인 중…';
    api('/api/admin/login', { method: 'POST', body: { password: pw } }).then(function (r) {
      S.token = r.token;
      localStorage.setItem('kc.admin.token', r.token);
      $('#pw').value = '';
      showApp();
    }).catch(function (err) {
      $('#gateErr').textContent = err.message;
    }).then(function () {
      $('#loginBtn').disabled = false;
      $('#loginBtn').textContent = '로그인';
    });
  });
  $('#logout').onclick = function () { showGate(''); };

  /* ---------------- 탭 ---------------- */
  $('#tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]');
    if (!b) return;
    $$('#tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
    $$('.pane').forEach(function (p) { p.classList.remove('on'); });
    $('#pane-' + b.dataset.tab).classList.add('on');
  });

  /* ---------------- 상품 ---------------- */
  function loadProducts() {
    return api('/api/admin/products').then(function (r) {
      S.products = r.products;
      renderProducts();
    }).catch(function (e) { toast('상품을 불러오지 못했습니다: ' + e.message); });
  }
  function renderProducts() {
    var q = $('#pSearch').value.trim().toLowerCase();
    var rows = S.products.filter(function (p) {
      if (!q) return true;
      return ((p.name_ko || '') + ' ' + (p.name.en || '') + ' ' + p.id).toLowerCase().indexOf(q) >= 0;
    });
    var live = S.products.filter(function (p) { return !p.deleted && p.visible; }).length;
    var hidden = S.products.filter(function (p) { return !p.deleted && !p.visible; }).length;
    var lowStock = S.products.filter(function (p) { return !p.deleted && p.stock <= 3; }).length;
    $('#pStats').innerHTML =
      '<div class="stat">판매 중<b>' + live + '</b></div>' +
      '<div class="stat">숨김<b>' + hidden + '</b></div>' +
      '<div class="stat">재고 3개 이하<b>' + lowStock + '</b></div>' +
      '<div class="stat">전체<b>' + S.products.filter(function (p) { return !p.deleted; }).length + '</b></div>';

    var tb = $('#pTable tbody');
    if (!rows.length) {
      tb.innerHTML = '<tr><td colspan="7" class="empty">상품이 없습니다. [+ 새 상품]으로 등록하세요.</td></tr>';
      return;
    }
    tb.innerHTML = rows.map(function (p) {
      var img = p.img ? '<img src="' + esc(p.img) + '" alt="">' : '<div style="width:44px;height:44px;border-radius:7px;background:#faf7f3"></div>';
      var nm = p.name_ko || p.name.en || p.id;
      var off = p.was && p.was > p.price ? Math.round((1 - p.price / p.was) * 100) + '% 할인' : '';
      return '<tr data-id="' + esc(p.id) + '">' +
        '<td class="no-l">' + img + '</td>' +
        '<td><div class="nm">' + esc(nm) + '<small>' + esc(p.name.en || '') + ' · ' + esc(p.id) + (p.deleted ? ' · 삭제됨' : '') + '</small></div></td>' +
        '<td data-l="카테고리">' + esc(CAT_KO[p.cat] || p.cat) + '</td>' +
        '<td class="num" data-l="가격">' + won(p.price) +
          (off ? '<br><span class="pill warn">' + off + '</span>' : '') + '</td>' +
        '<td class="num" data-l="재고">' + p.stock + (p.stock <= 3 ? ' <span class="pill warn">부족</span>' : '') + '</td>' +
        '<td data-l="노출"><span class="pill ' + (p.visible && !p.deleted ? 'ok' : 'dim') + '">' + (p.deleted ? '삭제됨' : p.visible ? '노출' : '숨김') + '</span></td>' +
        '<td class="act"><span class="rowbtn">' +
          '<button class="iconbtn" data-edit="' + esc(p.id) + '">수정</button>' +
          (p.deleted ? '<button class="iconbtn" data-restore="' + esc(p.id) + '">복구</button>'
                     : '<button class="iconbtn danger" data-del="' + esc(p.id) + '">삭제</button>') +
        '</span></td></tr>';
    }).join('');
  }
  $('#pSearch').addEventListener('input', renderProducts);

  $('#pTable').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.edit) openEditor(S.products.filter(function (p) { return p.id === b.dataset.edit; })[0]);
    if (b.dataset.del) {
      var p = S.products.filter(function (x) { return x.id === b.dataset.del; })[0];
      if (!confirm('"' + (p.name_ko || p.name.en) + '" 상품을 쇼핑몰에서 삭제할까요?\n(복구할 수 있습니다)')) return;
      api('/api/admin/products/' + encodeURIComponent(b.dataset.del), { method: 'DELETE' })
        .then(function () { toast('삭제했습니다.'); return loadProducts(); })
        .catch(function (err) { toast(err.message); });
    }
    if (b.dataset.restore) {
      api('/api/admin/products/' + encodeURIComponent(b.dataset.restore) + '/restore', { method: 'POST' })
        .then(function () { toast('복구했습니다.'); return loadProducts(); })
        .catch(function (err) { toast(err.message); });
    }
  });

  /* ---------------- 편집 ---------------- */
  function openEditor(p) {
    S.edit = p ? JSON.parse(JSON.stringify(p)) : {
      id: '', name_ko: '', desc_ko: '', cat: 'skincare', price: '', was: '', stock: 50, size: '',
      img: '', visible: true, best: false, deal: false, concerns: [],
      nameRaw: { en: '', es: '', zh: '', ru: '', vi: '' },
      descRaw: { en: '', es: '', zh: '', ru: '', vi: '' }
    };
    if (!S.edit.nameRaw) S.edit.nameRaw = { en: '', es: '', zh: '', ru: '', vi: '' };
    if (!S.edit.descRaw) S.edit.descRaw = { en: '', es: '', zh: '', ru: '', vi: '' };
    $('#pmTitle').textContent = p ? '상품 수정 — ' + (p.name_ko || p.name.en || p.id) : '새 상품';
    $('#fNameKo').value = S.edit.name_ko || '';
    $('#fCat').value = S.edit.cat || 'skincare';
    $('#fPrice').value = S.edit.price || '';
    $('#fWas').value = S.edit.was || '';
    $('#fStock').value = S.edit.stock == null ? 50 : S.edit.stock;
    $('#fSize').value = S.edit.size || '';
    $('#fDescKo').value = S.edit.desc_ko || '';
    $('#fVisible').checked = S.edit.visible !== false;
    $('#fBest').checked = !!S.edit.best;
    $('#fDeal').checked = !!S.edit.deal;
    $('#fImgUrl').value = /^https?:/i.test(S.edit.img || '') ? S.edit.img : '';
    $('#fFile').value = '';
    setThumb(S.edit.img);
    $('#pmErr').textContent = '';
    $('#trMsg').textContent = '';
    $('#pmDelete').style.display = p ? '' : 'none';
    S.lang = 'en';
    renderLangTabs();
    $('#pModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function setThumb(src) {
    $('#fThumb').innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : '사진 없음';
  }
  function closeEditor() {
    $('#pModal').hidden = true;
    document.body.style.overflow = '';
    S.edit = null;
  }
  $('#pmClose').onclick = closeEditor;
  $('#pmCancel').onclick = closeEditor;
  $('#pNew').onclick = function () { openEditor(null); };

  function renderLangTabs() {
    $$('#langTabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.l === S.lang); });
    $('#langTag').textContent = S.lang.toUpperCase();
    $('#fNameLang').value = S.edit.nameRaw[S.lang] || '';
    $('#fDescLang').value = S.edit.descRaw[S.lang] || '';
    $('#fNameLang').placeholder = LANG_NAME[S.lang] + ' 상품명';
    $('#fDescLang').placeholder = LANG_NAME[S.lang] + ' 상품 설명';
  }
  function stashLang() {
    if (!S.edit) return;
    S.edit.nameRaw[S.lang] = $('#fNameLang').value;
    S.edit.descRaw[S.lang] = $('#fDescLang').value;
  }
  $('#langTabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-l]');
    if (!b) return;
    stashLang();
    S.lang = b.dataset.l;
    $('#trMsg').textContent = '';
    renderLangTabs();
  });

  $('#fImgUrl').addEventListener('input', function () {
    if (!S.edit) return;
    var v = this.value.trim();
    S.edit.img = v;
    setThumb(v);
  });
  $('#fFile').addEventListener('change', function () {
    var f = this.files && this.files[0];
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      var im = new Image();
      im.onload = function () {
        var max = 900;
        var w = im.width, h = im.height;
        if (w > max || h > max) {
          var r = Math.min(max / w, max / h);
          w = Math.round(w * r); h = Math.round(h * r);
        }
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(im, 0, 0, w, h);
        var data = cv.toDataURL('image/jpeg', 0.82);
        S.edit.img = data;
        $('#fImgUrl').value = '';
        setThumb(data);
        toast('사진을 ' + w + '×' + h + '로 줄여 넣었습니다.');
      };
      im.src = rd.result;
    };
    rd.readAsDataURL(f);
  });

  $('#btnTranslate').onclick = function () {
    if (!S.edit) return;
    var ko = $('#fNameKo').value.trim();
    var koD = $('#fDescKo').value.trim();
    if (!ko) { $('#trMsg').textContent = '한국어 상품명을 먼저 입력하세요.'; return; }
    var btn = this;
    btn.disabled = true; btn.textContent = '번역 중…';
    var chain = Promise.resolve();
    [['name', ko], ['desc', koD]].forEach(function (pair) {
      if (!pair[1]) return;
      chain = chain.then(function () {
        return api('/api/admin/translate', { method: 'POST', body: { text: pair[1], from: 'ko', to: [S.lang] } })
          .then(function (r) {
            var val = r.translations[S.lang] || '';
            if (pair[0] === 'name') $('#fNameLang').value = val;
            else $('#fDescLang').value = val;
          });
      });
    });
    chain.then(function () {
      $('#trMsg').textContent = '번역을 넣었습니다. 문장을 다듬은 뒤 저장하세요.';
    }).catch(function (e) {
      $('#trMsg').textContent = '번역 실패: ' + e.message;
    }).then(function () {
      btn.disabled = false; btn.textContent = '한국어에서 자동 번역';
    });
  };

  $('#pmSave').onclick = function () {
    if (!S.edit) return;
    stashLang();
    var body = {
      id: S.edit.id || undefined,
      name_ko: $('#fNameKo').value.trim(),
      desc_ko: $('#fDescKo').value.trim(),
      cat: $('#fCat').value,
      price: Number($('#fPrice').value),
      was: Number($('#fWas').value || 0),
      stock: Number($('#fStock').value || 0),
      size: $('#fSize').value.trim(),
      img: S.edit.img || '',
      visible: $('#fVisible').checked,
      best: $('#fBest').checked,
      deal: $('#fDeal').checked,
      concerns: S.edit.concerns || [],
      name: S.edit.nameRaw,
      desc: S.edit.descRaw
    };
    if (!body.name_ko && !LANGS.some(function (l) { return body.name[l]; })) {
      $('#pmErr').textContent = '상품명을 입력해 주세요.'; return;
    }
    if (!body.price) { $('#pmErr').textContent = '판매가를 입력해 주세요.'; return; }
    var btn = this;
    btn.disabled = true; btn.textContent = '저장 중…';
    var req = S.edit.id
      ? api('/api/admin/products/' + encodeURIComponent(S.edit.id), { method: 'PUT', body: body })
      : api('/api/admin/products', { method: 'POST', body: body });
    req.then(function () {
      toast('저장했습니다. 쇼핑몰에 30초 안에 반영됩니다.');
      closeEditor();
      return loadProducts();
    }).catch(function (e) {
      $('#pmErr').textContent = e.message;
    }).then(function () {
      btn.disabled = false; btn.textContent = '저장';
    });
  };
  $('#pmDelete').onclick = function () {
    if (!S.edit || !S.edit.id) return;
    if (!confirm('이 상품을 삭제할까요?')) return;
    api('/api/admin/products/' + encodeURIComponent(S.edit.id), { method: 'DELETE' })
      .then(function () { toast('삭제했습니다.'); closeEditor(); return loadProducts(); })
      .catch(function (e) { $('#pmErr').textContent = e.message; });
  };

  /* ---------------- 주문 ---------------- */
  function loadOrders() {
    return api('/api/admin/orders' + (S.orderFilter ? '?status=' + S.orderFilter : '')).then(function (r) {
      S.orders = r.orders; S.counts = r.counts;
      renderOrders();
    }).catch(function (e) { /* 조용히 */ });
  }
  function renderOrders() {
    var total = Object.keys(S.counts).reduce(function (a, k) { return a + S.counts[k]; }, 0);
    $('#oChips').innerHTML = '<button data-st="" class="' + (S.orderFilter === '' ? 'on' : '') + '">전체 ' + total + '</button>' +
      Object.keys(STATUS_KO).map(function (k) {
        return '<button data-st="' + k + '" class="' + (S.orderFilter === k ? 'on' : '') + '">' + STATUS_KO[k] + ' ' + (S.counts[k] || 0) + '</button>';
      }).join('');
    var tb = $('#oTable tbody');
    $('#oEmpty').hidden = S.orders.length > 0;
    $('#oTable').style.display = S.orders.length ? '' : 'none';
    tb.innerHTML = S.orders.map(function (o) {
      var c = o.customer || {};
      var itemsTxt = (o.items || []).map(function (i) { return i.name + ' ×' + i.q; }).join(', ');
      return '<tr data-no="' + esc(o.no) + '">' +
        '<td data-l="주문번호"><b>' + esc(o.no) + '</b></td>' +
        '<td data-l="일시">' + dt(o.created_at) + '</td>' +
        '<td data-l="주문자">' + esc(c.name || '-') + '<br><small style="color:#7b8496">' + esc(o.country || '') + '</small></td>' +
        '<td data-l="상품">' + esc(itemsTxt.slice(0, 60)) + (itemsTxt.length > 60 ? '…' : '') + '</td>' +
        '<td class="num" data-l="금액">' + won(o.total) + '</td>' +
        '<td data-l="상태"><select data-status="' + esc(o.no) + '">' +
          Object.keys(STATUS_KO).map(function (k) {
            return '<option value="' + k + '" ' + (o.status === k ? 'selected' : '') + '>' + STATUS_KO[k] + '</option>';
          }).join('') + '</select></td>' +
        '<td class="act"><button class="iconbtn" data-open-order="' + esc(o.no) + '">상세</button></td></tr>';
    }).join('');
  }
  $('#oChips').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-st]');
    if (!b) return;
    S.orderFilter = b.dataset.st;
    loadOrders();
  });
  $('#oTable').addEventListener('change', function (e) {
    var sel = e.target.closest('select[data-status]');
    if (!sel) return;
    var no = sel.dataset.status;
    api('/api/admin/orders/' + encodeURIComponent(no), { method: 'PATCH', body: { status: sel.value } })
      .then(function () { toast('상태를 ' + STATUS_KO[sel.value] + '(으)로 바꿨습니다.'); return loadOrders(); })
      .catch(function (err) { toast(err.message); });
  });
  $('#oTable').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-open-order]');
    if (!b) return;
    var o = S.orders.filter(function (x) { return x.no === b.dataset.openOrder; })[0];
    if (!o) return;
    var c = o.customer || {};
    $('#omTitle').textContent = '주문 ' + o.no;
    $('#omBody').innerHTML =
      '<dl class="kv">' +
      '<dt>일시</dt><dd>' + dt(o.created_at) + '</dd>' +
      '<dt>상태</dt><dd>' + esc(STATUS_KO[o.status] || o.status) + '</dd>' +
      '<dt>주문자</dt><dd>' + esc(c.name || '-') + '</dd>' +
      '<dt>이메일</dt><dd>' + esc(o.email || '-') + '</dd>' +
      '<dt>연락처</dt><dd>' + esc(o.phone || '-') + '</dd>' +
      '<dt>배송지</dt><dd>' + esc(o.address || '-') + ' ' + esc(o.country || '') + '</dd>' +
      '<dt>결제수단</dt><dd>' + esc(o.pay || '-') + '</dd>' +
      '<dt>언어</dt><dd>' + esc(o.lang || '-') + '</dd>' +
      '<dt>메모</dt><dd>' + esc(o.note || '-') + '</dd>' +
      '</dl>' +
      '<h4 style="margin:16px 0 8px;font-size:13px">주문 상품</h4>' +
      '<table class="tbl" style="border:1px solid #e8e4df;border-radius:10px"><tbody>' +
      (o.items || []).map(function (i) {
        return '<tr><td>' + esc(i.name) + '</td><td class="num">×' + i.q + '</td><td class="num">' + won(i.price * i.q) + '</td></tr>';
      }).join('') +
      '<tr><td>배송비</td><td></td><td class="num">' + won(o.shipping) + '</td></tr>' +
      '<tr><td><b>합계</b></td><td></td><td class="num"><b>' + won(o.total) + '</b></td></tr>' +
      '</tbody></table>';
    $('#oModal').hidden = false;
    document.body.style.overflow = 'hidden';
  });
  $('#omClose').onclick = $('#omCancel').onclick = function () {
    $('#oModal').hidden = true; document.body.style.overflow = '';
  };
  $('#oReload').onclick = function () { loadOrders(); toast('새로고침했습니다.'); };

  /* ---------------- 시트 ---------------- */
  function loadSettings() {
    return api('/api/admin/settings').then(function (r) {
      S.settings = r;
      $('#sheetUrl').value = r.sheetUrl || '';
      $('#aiKey').value = r.aiKey || '';
      var meta = [];
      if (r.lastSync) meta.push('마지막 동기화 ' + dt(r.lastSync));
      if (r.lastSyncResult) {
        var x = r.lastSyncResult;
        meta.push('신규 ' + (x.inserted || 0) + ' · 갱신 ' + (x.updated || 0) + ' · 건너뜀 ' + (x.skipped || 0));
      }
      $('#sheetMeta').textContent = meta.join(' · ');
      renderAiDoc(r);
    }).catch(function () {});
  }
  $('#sheetSave').onclick = function () {
    var u = $('#sheetUrl').value.trim();
    api('/api/admin/settings', { method: 'POST', body: { sheetUrl: u } })
      .then(function () { toast('시트 주소를 저장했습니다.'); })
      .catch(function (e) { toast(e.message); });
  };
  $('#sheetSync').onclick = function () {
    var btn = this;
    var url = $('#sheetUrl').value.trim();
    btn.disabled = true; btn.textContent = '동기화 중…';
    $('#sheetLog').hidden = false;
    $('#sheetLog').textContent = '시트를 불러오는 중입니다…';
    api('/api/admin/sync-sheet', { method: 'POST', body: { url: url, translate: true } }).then(function (r) {
      $('#sheetLog').textContent =
        '완료 — 신규 ' + r.inserted + '개 · 갱신 ' + r.updated + '개 · 건너뜀 ' + r.skipped + '개' +
        (r.translatedFields ? '\n자동 번역 칸 ' + r.translatedFields + '개' : '') +
        (r.errors && r.errors.length ? '\n\n확인할 행:\n- ' + r.errors.join('\n- ') : '');
      toast('시트 동기화 완료: 신규 ' + r.inserted + ' · 갱신 ' + r.updated);
      loadProducts(); loadSettings();
    }).catch(function (e) {
      $('#sheetLog').textContent = '실패: ' + e.message;
    }).then(function () {
      btn.disabled = false; btn.textContent = '구글 시트 동기화';
    });
  };
  $('#sheetExport').onclick = function () {
    if (!S.token) return;
    fetch('/api/admin/export-csv', { headers: { authorization: 'Bearer ' + S.token } })
      .then(function (r) { return r.blob(); })
      .then(function (b) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = 'kceleb-products.csv';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      });
  };
  $('#csvFile').addEventListener('change', function () {
    var f = this.files && this.files[0];
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () { $('#csvText').value = rd.result; toast('파일을 읽었습니다. [CSV 반영]을 누르세요.'); };
    rd.readAsText(f, 'utf-8');
  });
  $('#csvGo').onclick = function () {
    var csv = $('#csvText').value;
    if (!csv.trim()) { toast('CSV 내용을 붙여넣거나 파일을 선택하세요.'); return; }
    var btn = this;
    btn.disabled = true; btn.textContent = '반영 중…';
    $('#csvLog').hidden = false;
    $('#csvLog').textContent = '반영 중입니다… (자동 번역을 켜면 시간이 걸릴 수 있습니다)';
    api('/api/admin/import-csv', { method: 'POST', body: { csv: csv, translate: $('#csvTranslate').checked } })
      .then(function (r) {
        $('#csvLog').textContent = '완료 — 신규 ' + r.inserted + ' · 갱신 ' + r.updated + ' · 건너뜀 ' + r.skipped +
          (r.errors && r.errors.length ? '\n\n확인할 행:\n- ' + r.errors.join('\n- ') : '');
        toast('CSV 반영 완료');
        loadProducts();
      })
      .catch(function (e) { $('#csvLog').textContent = '실패: ' + e.message; })
      .then(function () { btn.disabled = false; btn.textContent = 'CSV 반영'; });
  };
  $('#sheetCols').innerHTML = [
    ['id', '상품코드 (없으면 자동 생성)'], ['name_ko / 상품명', '한국어 상품명 (필수)'],
    ['category / 카테고리', 'skincare · makeup · hairbody · kfood · lifestyle · goods'],
    ['price / 가격', '판매가(원)'], ['was / 정가', '할인 전 가격(원)'], ['stock / 재고', '재고 수량'],
    ['visible / 노출', 'Y/N'], ['best / 베스트', 'Y/N'], ['deal / 타임딜', 'Y/N'],
    ['size / 사이즈', '예: 30 ml'], ['img / 이미지URL', 'https://… 또는 이미지 주소'],
    ['desc_ko / 설명', '한국어 설명'], ['name_en … name_vi', '각 언어 상품명 (비우면 자동 번역)'],
    ['desc_en … desc_vi', '각 언어 설명 (비우면 자동 번역)'], ['concerns / 피부고민', 'hydration|brightening 등']
  ].map(function (x) { return '<div><b>' + esc(x[0]) + '</b> — ' + esc(x[1]) + '</div>'; }).join('');

  /* ---------------- AI ---------------- */
  function renderAiDoc(s) {
    var key = (s && s.aiKey) || $('#aiKey').value || 'YOUR_AI_KEY';
    $('#aiDoc').textContent =
      'curl -X POST https://www.kceleb.kr/api/ai/products \\\n' +
      '  -H "x-api-key: ' + key + '" -H "content-type: application/json" \\\n' +
      '  -d \'{"name_ko":"제주 감귤 초콜릿","price":12000,"was":15000,"cat":"kfood","stock":30,\n' +
      '       "size":"100 g","img":"https://…/photo.jpg","desc_ko":"제주 감귤로 만든 수제 초콜릿"}\'\n\n' +
      '· 번역이 비어 있으면 자동으로 5개국어를 채웁니다 (translate:false 로 끌 수 있음).\n' +
      '· 여러 개는 {"products":[ … , … ]} 형태로 한 번에 보낼 수 있습니다.\n' +
      '· 이미지 파일은 base64 data URL도 그대로 저장됩니다.';
  }
  $('#aiCopy').onclick = function () {
    var v = $('#aiKey').value;
    if (!v) return;
    if (navigator.clipboard) navigator.clipboard.writeText(v).then(function () { toast('키를 복사했습니다.'); });
    else { $('#aiKey').select(); document.execCommand('copy'); toast('키를 복사했습니다.'); }
  };
  $('#aiRotate').onclick = function () {
    if (!confirm('키를 새로 발급하면 기존 키는 즉시 쓸 수 없게 됩니다. 계속할까요?')) return;
    api('/api/admin/settings', { method: 'POST', body: { rotateAiKey: true } })
      .then(function (r) {
        $('#aiKey').value = r.aiKey;
        renderAiDoc({ aiKey: r.aiKey });
        toast('새 키를 발급했습니다.');
      }).catch(function (e) { toast(e.message); });
  };
  $('#pwGo').onclick = function () {
    var cur = $('#pwCur').value, next = $('#pwNew').value;
    api('/api/admin/password', { method: 'POST', body: { current: cur, next: next } })
      .then(function (r) {
        S.token = r.token;
        localStorage.setItem('kc.admin.token', r.token);
        $('#pwCur').value = ''; $('#pwNew').value = '';
        $('#pwMsg').textContent = '비밀번호를 바꿨습니다.';
      }).catch(function (e) { $('#pwMsg').textContent = e.message; });
  };

  /* ---------------- 시작 ---------------- */
  if (S.token) {
    api('/api/admin/me').then(function () { showApp(); })
      .catch(function () { showGate('로그인이 만료되었습니다. 다시 로그인해 주세요.'); });
  } else {
    showGate('');
  }
})();
