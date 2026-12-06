/* =========================================================================
   K-CELEB store API — Cloudflare Pages advanced-mode worker (_worker.js)
   Zero-cost stack: Pages (static + functions) + D1 (SQLite) only.
   Build: tools/build.py 가 시드 JSON 을 주입해 ../_worker.js 를 만든다
   ========================================================================= */

const SEED = __SEED_JSON__;
/* 배포되는 정적 파일 목록 — 없는 주소를 200 HTML 로 돌려주던 SPA 폴백을 막기 위해
   워커가 직접 존재 여부를 판단합니다(build.py 가 주입). */
const ASSET_PATHS = __ASSET_PATHS__;
const ASSET_SET = new Set(ASSET_PATHS);

const LANGS = ['en', 'es', 'zh', 'ru', 'vi'];
const ALL_LANGS = ['ko'].concat(LANGS);
const SESSION_HOURS = 12;

const ORDER_STATUS = ['new', 'paid_wait', 'preparing', 'shipped', 'done', 'canceled'];
const ORDER_STATUS_KO = {
  new: '신규주문', paid_wait: '결제대기', preparing: '접수(준비중)',
  shipped: '배송중', done: '완료', canceled: '취소'
};

const JSON_H = { 'content-type': 'application/json; charset=utf-8' };

function json(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: JSON_H });
}
function nowIso() { return new Date().toISOString(); }
function enc(s) { return new TextEncoder().encode(s); }
function b64url(buf) {
  let s = '';
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  return atob(s + pad);
}
function safeEqual(a, b) {
  const x = enc(String(a || '')), y = enc(String(b || ''));
  if (x.length !== y.length) return false;
  let r = 0;
  for (let i = 0; i < x.length; i++) r |= x[i] ^ y[i];
  return r === 0;
}

/* ---------------- crypto: session token + password hash ---------------- */
async function hmacKey(env) {
  const secret = env.SESSION_SECRET || env.ADMIN_PASSWORD || 'kceleb-dev-secret';
  return crypto.subtle.importKey('raw', enc(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function makeToken(env) {
  const exp = String(Date.now() + SESSION_HOURS * 3600 * 1000);
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), enc(exp));
  return exp + '.' + b64url(sig);
}
async function checkToken(env, token) {
  if (!token) return false;
  const parts = String(token).split('.');
  if (parts.length !== 2) return false;
  const exp = Number(parts[0]);
  if (!exp || exp < Date.now()) return false;
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), enc(parts[0]));
  return safeEqual(parts[1], b64url(sig));
}
async function pbkdf2Hash(pw, saltB64, iter) {
  const salt = Uint8Array.from(b64urlDecode(saltB64), c => c.charCodeAt(0));
  const base = await crypto.subtle.importKey('raw', enc(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: iter || 100000, hash: 'SHA-256' }, base, 256);
  return b64url(bits);
}
async function makePasswordRecord(pw) {
  const salt = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const iter = 100000;
  const h = await pbkdf2Hash(pw, salt, iter);
  return 'pbkdf2$' + iter + '$' + salt + '$' + h;
}
async function verifyPasswordRecord(pw, rec) {
  const p = String(rec || '').split('$');
  if (p.length !== 4 || p[0] !== 'pbkdf2') return false;
  const h = await pbkdf2Hash(pw, p[2], Number(p[1]) || 100000);
  return safeEqual(h, p[3]);
}

/* ---------------- D1 schema / seed ---------------- */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS products (
     id TEXT PRIMARY KEY,
     name_ko TEXT, name_en TEXT, name_es TEXT, name_zh TEXT, name_ru TEXT, name_vi TEXT,
     desc_ko TEXT, desc_en TEXT, desc_es TEXT, desc_zh TEXT, desc_ru TEXT, desc_vi TEXT,
     cat TEXT, concerns TEXT, price INTEGER DEFAULT 0, was INTEGER DEFAULT 0,
     stock INTEGER DEFAULT 0, visible INTEGER DEFAULT 1, best INTEGER DEFAULT 0, deal INTEGER DEFAULT 0,
     size TEXT, img TEXT, rat REAL DEFAULT 5, rev INTEGER DEFAULT 0, sort INTEGER DEFAULT 0,
     deleted INTEGER DEFAULT 0, source TEXT DEFAULT 'admin',
     created_at TEXT, updated_at TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS orders (
     no TEXT PRIMARY KEY, created_at TEXT, status TEXT, lang TEXT, country TEXT, pay TEXT,
     customer TEXT, address TEXT, items TEXT, subtotal INTEGER, shipping INTEGER, total INTEGER,
     email TEXT, phone TEXT, note TEXT, updated_at TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_products_visible ON products(visible, deleted, sort)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at)`
];

let READY = null;
async function ready(env) {
  if (!env.DB) throw new Error('D1 binding "DB" is missing on this Pages project');
  if (!READY) {
    READY = (async () => {
      const stmts = SCHEMA.map(s => env.DB.prepare(s));
      await env.DB.batch(stmts);
      const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM products').first();
      if (!row || Number(row.n) === 0) await seed(env);
      const ai = await env.DB.prepare("SELECT value FROM settings WHERE key='ai_key'").first();
      if (!ai) {
        await setSetting(env, 'ai_key', randomKey('aikey'));
        await setSetting(env, 'store_name', 'K-CELEB');
      }
      if (!await getSetting(env, 'admin_hash')) {
        // first boot: hash the env password so a later change is possible without redeploy
        if (env.ADMIN_PASSWORD) await setSetting(env, 'admin_hash', await makePasswordRecord(String(env.ADMIN_PASSWORD)));
      }
    })().catch(e => { READY = null; throw e; });
  }
  return READY;
}
function randomKey(prefix) {
  const b = crypto.getRandomValues(new Uint8Array(20));
  return (prefix ? prefix + '_' : '') + b64url(b).replace(/[-_]/g, m => (m === '-' ? 'x' : 'y')).slice(0, 32);
}

async function seed(env) {
  const stmts = SEED.map(p => {
    const n = p.name || {}, d = p.desc || {};
    return env.DB.prepare(
      `INSERT OR IGNORE INTO products
        (id,name_ko,name_en,name_es,name_zh,name_ru,name_vi,desc_ko,desc_en,desc_es,desc_zh,desc_ru,desc_vi,
         cat,concerns,price,was,stock,visible,best,deal,size,img,rat,rev,sort,deleted,source,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,'seed',?,?)`
    ).bind(
      p.id, n.ko || '', n.en || '', n.es || '', n.zh || '', n.ru || '', n.vi || '',
      d.ko || '', d.en || '', d.es || '', d.zh || '', d.ru || '', d.vi || '',
      p.cat || 'skincare', JSON.stringify(p.concerns || []),
      p.price || 0, p.was || 0, p.stock == null ? 50 : p.stock, 1,
      p.best ? 1 : 0, p.deal ? 1 : 0, p.size || '', p.img || '',
      p.rat || 5, p.rev || 0, p.sort == null ? 0 : p.sort, nowIso(), nowIso()
    );
  });
  for (let i = 0; i < stmts.length; i += 20) await env.DB.batch(stmts.slice(i, i + 20));
}

async function getSetting(env, key) {
  const r = await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(key).first();
  return r ? r.value : null;
}
async function setSetting(env, key, value) {
  await env.DB.prepare(
    'INSERT INTO settings (key,value,updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at'
  ).bind(key, value == null ? '' : String(value), nowIso()).run();
}

/* ---------------- product mapping ---------------- */
function rowToProduct(r, admin) {
  const o = {
    id: r.id, cat: r.cat, concerns: safeJson(r.concerns, []),
    price: r.price, was: r.was, stock: r.stock, size: r.size, img: r.img,
    rat: r.rat, rev: r.rev, best: !!r.best, deal: !!r.deal,
    name: {}, desc: {}
  };
  LANGS.forEach(l => { o.name[l] = r['name_' + l] || r.name_en || r.name_ko || ''; });
  LANGS.forEach(l => { o.desc[l] = r['desc_' + l] || r.desc_en || r.desc_ko || ''; });
  if (admin) {
    o.name_ko = r.name_ko || ''; o.desc_ko = r.desc_ko || '';
    o.nameRaw = {}; o.descRaw = {};
    LANGS.forEach(l => { o.nameRaw[l] = r['name_' + l] || ''; o.descRaw[l] = r['desc_' + l] || ''; });
    o.visible = !!r.visible; o.deleted = !!r.deleted; o.sort = r.sort;
    o.updated_at = r.updated_at; o.created_at = r.created_at; o.source = r.source;
  }
  return o;
}
function safeJson(s, dflt) {
  try { const v = JSON.parse(s); return v == null ? dflt : v; } catch (e) { return dflt; }
}

function normalizeProduct(body) {
  const n = body.name || {}, d = body.desc || {};
  const pick = (obj, l) => (obj[l] == null ? '' : String(obj[l])).trim();
  return {
    id: String(body.id || '').trim(),
    name_ko: body.name_ko != null ? String(body.name_ko).trim() : pick(n, 'ko'),
    name_en: pick(n, 'en'), name_es: pick(n, 'es'), name_zh: pick(n, 'zh'), name_ru: pick(n, 'ru'), name_vi: pick(n, 'vi'),
    desc_ko: body.desc_ko != null ? String(body.desc_ko).trim() : pick(d, 'ko'),
    desc_en: pick(d, 'en'), desc_es: pick(d, 'es'), desc_zh: pick(d, 'zh'), desc_ru: pick(d, 'ru'), desc_vi: pick(d, 'vi'),
    cat: String(body.cat || 'skincare').trim(),
    concerns: JSON.stringify(Array.isArray(body.concerns) ? body.concerns : []),
    price: Math.max(0, Math.round(Number(body.price) || 0)),
    was: Math.max(0, Math.round(Number(body.was) || 0)),
    stock: Math.max(0, Math.round(Number(body.stock) || 0)),
    visible: body.visible === false || body.visible === 0 || body.visible === '0' ? 0 : 1,
    best: body.best ? 1 : 0,
    deal: body.deal ? 1 : 0,
    size: String(body.size || '').trim(),
    img: String(body.img || '').trim(),
    rat: Number(body.rat) > 0 ? Number(body.rat) : 5,
    rev: Math.max(0, Math.round(Number(body.rev) || 0)),
    sort: Math.round(Number(body.sort) || 0)
  };
}

/* 한국어만 입력된 상품의 빈 외국어 칸을 병렬로 채운다 */
async function fillTranslations(env, np) {
  const nameSrc = np.name_en || np.name_ko;
  const nameFrom = np.name_en ? 'en' : 'ko';
  const jobs = [];
  if (nameSrc) {
    for (const l of LANGS) {
      if (!np['name_' + l]) jobs.push((async () => { np['name_' + l] = await translateOne(env, nameSrc, nameFrom, l); })());
    }
  }
  const descSrc = np.desc_en || np.desc_ko;
  const descFrom = np.desc_en ? 'en' : 'ko';
  if (descSrc) {
    for (const l of LANGS) {
      if (!np['desc_' + l]) jobs.push((async () => { np['desc_' + l] = await translateOne(env, descSrc, descFrom, l); })());
    }
  }
  await Promise.all(jobs);
  return np;
}

async function upsertProduct(env, p, source) {
  const now = nowIso();
  await env.DB.prepare(
    `INSERT INTO products
      (id,name_ko,name_en,name_es,name_zh,name_ru,name_vi,desc_ko,desc_en,desc_es,desc_zh,desc_ru,desc_vi,
       cat,concerns,price,was,stock,visible,best,deal,size,img,rat,rev,sort,deleted,source,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?,?)
     ON CONFLICT(id) DO UPDATE SET
       name_ko=excluded.name_ko, name_en=excluded.name_en, name_es=excluded.name_es, name_zh=excluded.name_zh,
       name_ru=excluded.name_ru, name_vi=excluded.name_vi,
       desc_ko=excluded.desc_ko, desc_en=excluded.desc_en, desc_es=excluded.desc_es, desc_zh=excluded.desc_zh,
       desc_ru=excluded.desc_ru, desc_vi=excluded.desc_vi,
       cat=excluded.cat, concerns=excluded.concerns, price=excluded.price, was=excluded.was,
       stock=excluded.stock, visible=excluded.visible, best=excluded.best, deal=excluded.deal,
       size=excluded.size, img=excluded.img, rat=excluded.rat, rev=excluded.rev, sort=excluded.sort,
       deleted=0, updated_at=excluded.updated_at`
  ).bind(
    p.id, p.name_ko, p.name_en, p.name_es, p.name_zh, p.name_ru, p.name_vi,
    p.desc_ko, p.desc_en, p.desc_es, p.desc_zh, p.desc_ru, p.desc_vi,
    p.cat, p.concerns, p.price, p.was, p.stock, p.visible, p.best, p.deal,
    p.size, p.img, p.rat, p.rev, p.sort, source || 'admin', now, now
  ).run();
}

/* ---------------- translation (free, no key) ---------------- */
const LANG_LABEL = {
  ko: 'Korean', en: 'English', es: 'Spanish', zh: 'Simplified Chinese', ru: 'Russian', vi: 'Vietnamese'
};

async function translateOne(env, text, from, to) {
  const q = String(text || '').trim();
  if (!q || q.length > 1200) return '';
  const t = to === 'zh' ? 'zh-CN' : to;
  // 1) Workers AI LLM — 상품명·설명 번역 품질이 가장 좋음 (무료 티어)
  if (env && env.AI) {
    try {
      const r = await env.AI.run('@cf/mistralai/mistral-small-3.1-24b-instruct', {
        messages: [
          {
            role: 'system',
            content: 'You are a professional e-commerce translator for a Korean beauty and lifestyle shop. ' +
              'Translate the user\'s text into ' + (LANG_LABEL[to] || to) + '. ' +
              'Keep brand names, product codes and units as they are. Use natural shopping-mall wording. ' +
              'Reply with the translation only, without quotes, notes or explanations.'
          },
          { role: 'user', content: q }
        ],
        max_tokens: 700,
        temperature: 0.1
      });
      let out = r && (r.response || r.result || r.translated_text);
      out = out ? String(out).trim().replace(/^["'\u201c\u201d]+|["'\u201c\u201d]+$/g, '') : '';
      if (out && !/^I (cannot|can't|am unable)/i.test(out)) return out;
    } catch (e) { /* 다음 경로 */ }
  }
  // 2) MyMemory
  try {
    const r2 = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) +
      '&langpair=' + encodeURIComponent(from === 'zh' ? 'zh-CN' : from) + '|' + encodeURIComponent(to),
      { headers: { 'user-agent': 'Mozilla/5.0 (compatible; K-CELEB-Admin/1.0)', accept: 'application/json' } });
    if (r2.ok) {
      const j = await r2.json();
      const out = j && j.responseData && j.responseData.translatedText;
      if (out && !/^MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(out)) return out;
    }
  } catch (e) { /* 다음 경로 */ }
  // 3) 다국어 전용 번역 모델
  if (env && env.AI) {
    try {
      const r = await env.AI.run('@cf/meta/m2m100-1.2b', { text: q.slice(0, 480), source_lang: from, target_lang: to });
      const out = r && (r.translated_text || r.response || r.result);
      if (out && String(out).trim()) return String(out).trim();
    } catch (e) { /* 다음 경로 */ }
  }
  // 4) Google 웹 번역 엔드포인트
  try {
    const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=' +
      encodeURIComponent(from) + '&tl=' + encodeURIComponent(t) + '&dt=t&q=' + encodeURIComponent(q),
      { headers: { 'user-agent': 'Mozilla/5.0 K-CELEB-Admin' } });
    if (r.ok) {
      const ct = r.headers.get('content-type') || '';
      if (ct.indexOf('json') >= 0) {
        const j = await r.json();
        if (Array.isArray(j) && Array.isArray(j[0])) {
          const out = j[0].map(x => (x && x[0]) || '').join('');
          if (out) return out;
        }
      }
    }
  } catch (e) { /* 무시 */ }
  return '';
}
async function translateMany(env, texts, from, to) {
  const out = [];
  for (const t of texts) out.push(await translateOne(env, t, from, to));
  return out;
}

/* ---------------- CSV ---------------- */
function parseDelimited(text) {
  const s = String(text || '').replace(/^\uFEFF/, '');
  const firstLine = s.split(/\r?\n/)[0] || '';
  const delim = firstLine.split('\t').length > firstLine.split(',').length ? '\t' : ',';
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') {
        if (s[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c === '\r') { /* skip */ }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}
function normHeader(h) {
  return String(h || '').toLowerCase().replace(/\s+/g, '').replace(/[()_\-\[\]]/g, '').replace(/원화|krw/g, '');
}
const HEADER_MAP = {
  id: ['id', '상품코드', '코드', 'sku'],
  name_ko: ['nameko', '상품명', '상품명ko', '이름', '상품명한국어', '한국어상품명'],
  name_en: ['nameen', '상품명en', '영어상품명', 'englishname'],
  name_es: ['namees', '상품명es', '스페인어상품명'],
  name_zh: ['namezh', '상품명zh', '중국어상품명'],
  name_ru: ['nameru', '상품명ru', '러시아어상품명'],
  name_vi: ['namevi', '상품명vi', '베트남어상품명'],
  desc_ko: ['descko', '설명', '상품설명', '설명ko'],
  desc_en: ['descen', '설명en'],
  desc_es: ['desces', '설명es'],
  desc_zh: ['desczh', '설명zh'],
  desc_ru: ['descru', '설명ru'],
  desc_vi: ['descvi', '설명vi'],
  cat: ['cat', '카테고리', '분류', 'category'],
  price: ['price', '가격', '판매가'],
  was: ['was', '정가', '원가', '할인전가격', '소비자가'],
  stock: ['stock', '재고', '재고수량'],
  visible: ['visible', '노출', '노출여부', '판매여부'],
  best: ['best', '베스트'],
  deal: ['deal', '타임딜', '할인'],
  size: ['size', '용량', '사이즈'],
  img: ['img', '이미지', '이미지url', 'image', 'imageurl'],
  concerns: ['concerns', '피부고민', '태그'],
  rat: ['rat', '별점', '평점'],
  rev: ['rev', '리뷰수']
};
function mapHeaders(headerRow) {
  const map = {};
  headerRow.forEach((h, i) => {
    const n = normHeader(h);
    for (const key of Object.keys(HEADER_MAP)) {
      if (HEADER_MAP[key].some(a => normHeader(a) === n)) { map[key] = i; return; }
    }
  });
  return map;
}
function truthy(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  if (!s) return null;
  if (['y', 'yes', 'true', '1', '노출', 'o', '예', '판매', 'best', 'on'].indexOf(s) >= 0) return true;
  if (['n', 'no', 'false', '0', '미노출', 'x', '아니오', '품절', 'off'].indexOf(s) >= 0) return false;
  return null;
}
function slugId(name, i) {
  const ascii = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 18);
  if (ascii) return ascii + '-' + String(Date.now()).slice(-5) + (i ? String(i) : '');
  return 'p' + String(Date.now()).slice(-7) + (i ? String(i) : '');
}

const CAT_ALIAS = {
  skincare: ['skincare', '스킨케어', '护肤', 'スキン'], makeup: ['makeup', '메이크업', '彩妆'],
  hairbody: ['hairbody', '헤어바디', '헤어', '바디'], kfood: ['kfood', 'k-food', '식품', '푸드', '한국식품'],
  lifestyle: ['lifestyle', '생활', '리빙', '라이프'], goods: ['goods', 'kgoods', 'k-goods', '굿즈', '주변']
};
function normCat(v) {
  const s = String(v || '').toLowerCase().replace(/[\s_&-]/g, '');
  for (const k of Object.keys(CAT_ALIAS)) if (CAT_ALIAS[k].some(a => a.replace(/[\s_&-]/g, '') === s)) return k;
  return 'skincare';
}

/* ---------------- admin session ---------------- */
async function requireAdmin(request, env) {
  const h = request.headers.get('authorization') || '';
  const token = h.replace(/^Bearer\s+/i, '').trim();
  return checkToken(env, token);
}

const LOGIN_FAILS = new Map();
function loginBlocked(ip) {
  const r = LOGIN_FAILS.get(ip);
  if (!r) return false;
  if (Date.now() > r.until) { LOGIN_FAILS.delete(ip); return false; }
  return r.count >= 8;
}
function loginFail(ip) {
  const r = LOGIN_FAILS.get(ip) || { count: 0, until: 0 };
  r.count++;
  r.until = Date.now() + 10 * 60 * 1000;
  LOGIN_FAILS.set(ip, r);
}

/* ---------------- API ---------------- */
async function api(request, env, url) {
  const p = url.pathname.replace(/\/+$/, '');
  const m = request.method;
  const cors = {
    'access-control-allow-origin': url.origin,
    'access-control-allow-headers': 'authorization,content-type,x-api-key',
    'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'access-control-max-age': '86400'
  };
  if (m === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  await ready(env);

  /* --- health --- */
  if (p === '/api/health') {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM products WHERE deleted=0').first();
    return json({ ok: true, products: Number(n.n), ts: nowIso() });
  }
  if (p === '/api/debug') return json({ ok: false }, 404);

  /* --- public products --- */
  if (p === '/api/products' && (m === 'GET')) {
    const rs = await env.DB.prepare(
      'SELECT * FROM products WHERE deleted=0 AND visible=1 ORDER BY sort ASC, created_at ASC'
    ).all();
    const list = (rs.results || []).map(r => rowToProduct(r, false));
    return new Response(JSON.stringify({ ok: true, count: list.length, products: list, updatedAt: nowIso() }), {
      headers: { ...JSON_H, 'cache-control': 'public, max-age=30, stale-while-revalidate=120' }
    });
  }

  /* --- public order create --- */
  if (p === '/api/orders' && m === 'POST') {
    const body = await request.json().catch(() => null);
    if (!body || !Array.isArray(body.items) || !body.items.length) return json({ ok: false, error: 'items required' }, 400);
    const rows = await env.DB.prepare('SELECT id, price, name_en, name_ko FROM products WHERE deleted=0').all();
    const priceById = {};
    (rows.results || []).forEach(r => { priceById[r.id] = r; });
    let subtotal = 0;
    const items = [];
    for (const it of body.items) {
      const pr = priceById[it.id];
      if (!pr) continue;
      const q = Math.max(1, Math.min(99, Math.round(Number(it.q) || 1)));
      subtotal += pr.price * q;
      items.push({ id: it.id, q, price: pr.price, name: pr.name_en || pr.name_ko || it.id });
    }
    if (!items.length) return json({ ok: false, error: 'no valid items' }, 400);
    const shipping = Math.max(0, Math.round(Number(body.shipping) || 0));
    const no = 'KC-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 8999);
    const c = body.customer || {};
    await env.DB.prepare(
      `INSERT INTO orders (no,created_at,status,lang,country,pay,customer,address,items,subtotal,shipping,total,email,phone,note,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(
      no, nowIso(), 'new', String(body.lang || 'en'), String(body.country || c.country || ''),
      String(body.pay || ''), JSON.stringify(c),
      String(c.addr || c.address || ''), JSON.stringify(items),
      subtotal, shipping, subtotal + shipping,
      String(c.email || ''), String(c.phone || ''), String(body.note || ''), nowIso()
    ).run();
    return json({ ok: true, no, subtotal, shipping, total: subtotal + shipping });
  }

  /* ---------- login ---------- */
  if (p === '/api/admin/login' && m === 'POST') {
    const ip = request.headers.get('cf-connecting-ip') || 'x';
    if (loginBlocked(ip)) return json({ ok: false, error: '너무 많은 시도가 있었습니다. 10분 뒤 다시 시도해 주세요.' }, 429);
    const body = await request.json().catch(() => ({}));
    const pw = String(body.password || '');
    const record = await getSetting(env, 'admin_hash');
    let ok = false;
    if (record) ok = await verifyPasswordRecord(pw, record);
    else ok = !!env.ADMIN_PASSWORD && safeEqual(pw, String(env.ADMIN_PASSWORD));
    if (!ok) { loginFail(ip); return json({ ok: false, error: '비밀번호가 맞지 않습니다.' }, 401); }
    LOGIN_FAILS.delete(ip);
    await setSetting(env, 'last_login', nowIso());
    return json({ ok: true, token: await makeToken(env), expiresInHours: SESSION_HOURS });
  }

  /* ---------- authenticated admin API ---------- */
  const authed = p.startsWith('/api/admin/');
  if (authed && !(await requireAdmin(request, env))) {
    return json({ ok: false, error: '로그인이 필요합니다.' }, 401);
  }

  if (p === '/api/admin/me') return json({ ok: true, lastLogin: await getSetting(env, 'last_login') });

  if (p === '/api/admin/products' && m === 'GET') {
    const rs = await env.DB.prepare('SELECT * FROM products ORDER BY deleted ASC, sort ASC, created_at ASC').all();
    return json({ ok: true, products: (rs.results || []).map(r => rowToProduct(r, true)) });
  }
  if (p === '/api/admin/products' && m === 'POST') {
    const body = await request.json().catch(() => null);
    if (!body) return json({ ok: false, error: 'invalid body' }, 400);
    const np = normalizeProduct(body);
    if (!np.name_ko && !np.name_en && !np.name_es && !np.name_zh && !np.name_ru && !np.name_vi) {
      return json({ ok: false, error: '상품명이 필요합니다.' }, 400);
    }
    if (!np.id) np.id = slugId(np.name_en || np.name_ko);
    if (np.price <= 0) return json({ ok: false, error: '가격을 입력해 주세요.' }, 400);
    const missingLang = LANGS.some(l => !np['name_' + l]);
    if (missingLang && body.autoTranslate !== false) await fillTranslations(env, np);
    await upsertProduct(env, np, 'admin');
    const row = await env.DB.prepare('SELECT * FROM products WHERE id=?').bind(np.id).first();
    return json({ ok: true, product: rowToProduct(row, true) });
  }
  const prodMatch = p.match(/^\/api\/admin\/products\/([^/]+)(\/restore)?$/);
  if (prodMatch) {
    const id = decodeURIComponent(prodMatch[1]);
    if (m === 'DELETE') {
      const hard = url.searchParams.get('hard') === '1';
      if (hard) await env.DB.prepare('DELETE FROM products WHERE id=?').bind(id).run();
      else await env.DB.prepare('UPDATE products SET deleted=1, updated_at=? WHERE id=?').bind(nowIso(), id).run();
      return json({ ok: true, deleted: id, hard });
    }
    if (prodMatch[2] && m === 'POST') {
      await env.DB.prepare('UPDATE products SET deleted=0, updated_at=? WHERE id=?').bind(nowIso(), id).run();
      return json({ ok: true, restored: id });
    }
    if (m === 'GET') {
      const row = await env.DB.prepare('SELECT * FROM products WHERE id=?').bind(id).first();
      if (!row) return json({ ok: false, error: 'not found' }, 404);
      return json({ ok: true, product: rowToProduct(row, true) });
    }
    if (m === 'PUT' || m === 'PATCH') {
      const body = await request.json().catch(() => null);
      if (!body) return json({ ok: false, error: 'invalid body' }, 400);
      body.id = id;
      const np = normalizeProduct(body);
      if (LANGS.some(l => !np['name_' + l]) && body.autoTranslate !== false) await fillTranslations(env, np);
      await upsertProduct(env, np, 'admin');
      const row = await env.DB.prepare('SELECT * FROM products WHERE id=?').bind(id).first();
      return json({ ok: true, product: rowToProduct(row, true) });
    }
  }

  /* ---------- orders (admin) ---------- */
  if (p === '/api/admin/orders' && m === 'GET') {
    const st = url.searchParams.get('status') || '';
    const q = st
      ? env.DB.prepare('SELECT * FROM orders WHERE status=? ORDER BY created_at DESC LIMIT 300').bind(st)
      : env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 300');
    const rs = await q.all();
    const orders = (rs.results || []).map(r => ({
      no: r.no, created_at: r.created_at, status: r.status, statusKo: ORDER_STATUS_KO[r.status] || r.status,
      lang: r.lang, country: r.country, pay: r.pay, customer: safeJson(r.customer, {}),
      address: r.address, items: safeJson(r.items, []), subtotal: r.subtotal, shipping: r.shipping,
      total: r.total, email: r.email, phone: r.phone, note: r.note
    }));
    const counts = {};
    for (const s of ORDER_STATUS) counts[s] = 0;
    const cc = await env.DB.prepare('SELECT status, COUNT(*) AS n FROM orders GROUP BY status').all();
    (cc.results || []).forEach(r => { counts[r.status] = Number(r.n); });
    return json({ ok: true, orders, counts, statuses: ORDER_STATUS.map(s => ({ id: s, label: ORDER_STATUS_KO[s] })) });
  }
  const orderMatch = p.match(/^\/api\/admin\/orders\/([^/]+)$/);
  if (orderMatch && (m === 'PATCH' || m === 'PUT')) {
    const no = decodeURIComponent(orderMatch[1]);
    const body = await request.json().catch(() => ({}));
    const st = String(body.status || '');
    if (ORDER_STATUS.indexOf(st) < 0) return json({ ok: false, error: 'unknown status' }, 400);
    await env.DB.prepare('UPDATE orders SET status=?, updated_at=? WHERE no=?').bind(st, nowIso(), no).run();
    return json({ ok: true, no, status: st });
  }
  if (orderMatch && m === 'DELETE') {
    const no = decodeURIComponent(orderMatch[1]);
    await env.DB.prepare('DELETE FROM orders WHERE no=?').bind(no).run();
    return json({ ok: true, deleted: no });
  }

  /* ---------- settings / sheet sync ---------- */
  if (p === '/api/admin/settings' && m === 'GET') {
    return json({
      ok: true,
      sheetUrl: await getSetting(env, 'sheet_url') || '',
      lastSync: await getSetting(env, 'last_sync') || '',
      lastSyncResult: safeJson(await getSetting(env, 'last_sync_result'), null),
      aiKey: await getSetting(env, 'ai_key') || '',
      sheetId: await getSetting(env, 'sheet_id') || ''
    });
  }
  if (p === '/api/admin/settings' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    if (b.sheetUrl != null) await setSetting(env, 'sheet_url', String(b.sheetUrl).trim());
    if (b.sheetId != null) await setSetting(env, 'sheet_id', String(b.sheetId).trim());
    if (b.rotateAiKey) await setSetting(env, 'ai_key', randomKey('aikey'));
    return json({ ok: true, aiKey: await getSetting(env, 'ai_key') || '' });
  }
  if (p === '/api/admin/password' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const cur = String(b.current || ''), next = String(b.next || '');
    const record = await getSetting(env, 'admin_hash');
    const okNow = record ? await verifyPasswordRecord(cur, record)
      : (!!env.ADMIN_PASSWORD && safeEqual(cur, String(env.ADMIN_PASSWORD)));
    if (!okNow) return json({ ok: false, error: '현재 비밀번호가 맞지 않습니다.' }, 401);
    if (next.length < 8) return json({ ok: false, error: '새 비밀번호는 8자 이상이어야 합니다.' }, 400);
    await setSetting(env, 'admin_hash', await makePasswordRecord(next));
    return json({ ok: true, token: await makeToken(env) });
  }

  if (p === '/api/admin/sync-sheet' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    let sheetUrl = String(b.url || '').trim() || await getSetting(env, 'sheet_url') || '';
    if (!sheetUrl) return json({ ok: false, error: '구글 시트 CSV 주소가 설정되어 있지 않습니다.' }, 400);
    const csvUrl = toCsvUrl(sheetUrl);
    const res = await fetch(csvUrl, { headers: { 'user-agent': 'K-CELEB-Admin/1.0' }, redirect: 'follow' });
    if (!res.ok) {
      return json({
        ok: false,
        error: '시트를 불러오지 못했습니다 (HTTP ' + res.status + '). 시트 공유가 "링크가 있는 모든 사용자 · 뷰어"인지 확인해 주세요.',
        tried: csvUrl
      }, 400);
    }
    const text = await res.text();
    if (/<html/i.test(text.slice(0, 200))) {
      return json({ ok: false, error: '시트가 아니라 로그인/오류 페이지가 돌아왔습니다. 공유 설정을 확인해 주세요.' }, 400);
    }
    const result = await importCsv(env, text, { translate: b.translate !== false, source: 'sheet' });
    await setSetting(env, 'last_sync', nowIso());
    await setSetting(env, 'last_sync_result', JSON.stringify(result));
    if (b.url) await setSetting(env, 'sheet_url', sheetUrl);
    return json({ ok: true, ...result });
  }

  if (p === '/api/admin/import-csv' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    if (!b.csv) return json({ ok: false, error: 'CSV 내용이 없습니다.' }, 400);
    const result = await importCsv(env, b.csv, { translate: b.translate !== false, source: 'csv' });
    return json({ ok: true, ...result });
  }

  if (p === '/api/admin/export-csv' && m === 'GET') {
    const rs = await env.DB.prepare('SELECT * FROM products WHERE deleted=0 ORDER BY sort ASC, created_at ASC').all();
    const rows = rs.results || [];
    const head = ['id', 'name_ko', 'category', 'price', 'was', 'stock', 'visible', 'best', 'deal', 'size', 'img',
      'desc_ko', 'name_en', 'name_es', 'name_zh', 'name_ru', 'name_vi',
      'desc_en', 'desc_es', 'desc_zh', 'desc_ru', 'desc_vi', 'concerns'];
    const esc = v => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [head.join(',')];
    rows.forEach(r => lines.push(head.map(h => esc(h === 'concerns' ? safeJson(r.concerns, []).join('|') : r[h])).join(',')));
    return new Response('\uFEFF' + lines.join('\n'), {
      headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="kceleb-products.csv"' }
    });
  }

  if (p === '/api/admin/translate' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const text = String(b.text || '');
    const targets = Array.isArray(b.to) ? b.to : LANGS;
    if (!text) return json({ ok: false, error: 'text required' }, 400);
    const out = {};
    for (const l of targets) out[l] = await translateOne(env, text, b.from || 'ko', l);
    return json({ ok: true, from: b.from || 'ko', translations: out });
  }

  /* ---------- AI assistant registration ---------- */
  if (p === '/api/ai/products' && m === 'POST') {
    const key = (request.headers.get('x-api-key') || '').trim();
    const real = await getSetting(env, 'ai_key');
    if (!key || !real || !safeEqual(key, real)) return json({ ok: false, error: 'invalid api key' }, 401);
    const b = await request.json().catch(() => null);
    if (!b) return json({ ok: false, error: 'invalid body' }, 400);
    const list = Array.isArray(b.products) ? b.products : [b];
    const saved = [];
    for (const item of list) {
      const p1 = normalizeProduct(item);
      if (!p1.name_ko && !p1.name_en) continue;
      if (item.translate !== false) await fillTranslations(env, p1);
      if (!p1.id) p1.id = slugId(p1.name_en || p1.name_ko);
      await upsertProduct(env, p1, 'ai');
      const row = await env.DB.prepare('SELECT * FROM products WHERE id=?').bind(p1.id).first();
      saved.push(rowToProduct(row, true));
    }
    return json({ ok: true, count: saved.length, products: saved });
  }
  if (p === '/api/ai/products' && m === 'GET') {
    const key = (request.headers.get('x-api-key') || '').trim();
    const real = await getSetting(env, 'ai_key');
    if (!key || !real || !safeEqual(key, real)) return json({ ok: false, error: 'invalid api key' }, 401);
    const rs = await env.DB.prepare('SELECT id,name_ko,name_en,cat,price,was,stock,visible,img FROM products WHERE deleted=0 ORDER BY sort ASC').all();
    return json({ ok: true, products: rs.results || [] });
  }

  return json({ ok: false, error: 'not found: ' + p }, 404);
}

function toCsvUrl(u) {
  const s = String(u).trim();
  const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!m) return s;
  const gidM = s.match(/[#&?]gid=(\d+)/);
  return 'https://docs.google.com/spreadsheets/d/' + m[1] + '/export?format=csv' + (gidM ? '&gid=' + gidM[1] : '');
}

async function importCsv(env, text, opts) {
  const rows = parseDelimited(text);
  if (rows.length < 2) return { inserted: 0, updated: 0, skipped: rows.length ? rows.length - 1 : 0, errors: ['행이 없습니다.'] };
  const map = mapHeaders(rows[0]);
  if (map.name_ko == null && map.name_en == null && map.name_es == null) {
    return { inserted: 0, updated: 0, skipped: 0, errors: ['상품명 열을 찾지 못했습니다. 첫 줄에 "상품명" 또는 name_ko 열이 필요합니다.'] };
  }
  const existing = await env.DB.prepare('SELECT * FROM products').all();
  const byId = {};
  (existing.results || []).forEach(r => { byId[r.id] = r; });
  let inserted = 0, updated = 0, skipped = 0, translatedFields = 0;
  const errors = [];
  const has = (k) => map[k] != null;
  const cell = (row, key) => (map[key] == null ? '' : String(row[map[key]] == null ? '' : row[map[key]]).trim());

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    try {
      const id = cell(row, 'id');
      const old = id ? byId[id] : null;
      const item = {
        id: id,
        name_ko: has('name_ko') ? cell(row, 'name_ko') : (old ? old.name_ko : ''),
        name: {}, desc: {},
        desc_ko: has('desc_ko') ? cell(row, 'desc_ko') : (old ? old.desc_ko : ''),
        cat: has('cat') ? normCat(cell(row, 'cat')) : (old ? old.cat : 'skincare'),
        price: has('price') ? (Number(String(cell(row, 'price')).replace(/[^\d.]/g, '')) || 0) : (old ? old.price : 0),
        was: has('was') ? (Number(String(cell(row, 'was')).replace(/[^\d.]/g, '')) || 0) : (old ? old.was : 0),
        stock: has('stock') ? (Number(String(cell(row, 'stock')).replace(/[^\d.]/g, '')) || 0) : (old ? old.stock : 50),
        size: has('size') ? cell(row, 'size') : (old ? old.size : ''),
        img: has('img') ? cell(row, 'img') : (old ? old.img : ''),
        concerns: has('concerns')
          ? (cell(row, 'concerns') ? cell(row, 'concerns').split(/[|,;/]/).map(s => s.trim()).filter(Boolean) : [])
          : (old ? safeJson(old.concerns, []) : []),
        rat: has('rat') ? (Number(cell(row, 'rat')) || 5) : (old ? old.rat : 5),
        rev: has('rev') ? (Number(cell(row, 'rev')) || 0) : (old ? old.rev : 0)
      };
      for (const l of LANGS) {
        item.name[l] = has('name_' + l) ? cell(row, 'name_' + l) : (old ? (old['name_' + l] || '') : '');
        item.desc[l] = has('desc_' + l) ? cell(row, 'desc_' + l) : (old ? (old['desc_' + l] || '') : '');
      }
      const vis = has('visible') ? truthy(cell(row, 'visible')) : null;
      item.visible = vis == null ? (old ? !!old.visible : true) : vis;
      item.best = has('best') ? truthy(cell(row, 'best')) === true : (old ? !!old.best : false);
      item.deal = has('deal') ? truthy(cell(row, 'deal')) === true : (old ? !!old.deal : false);

      if (!item.name_ko && !LANGS.some(l => item.name[l])) { skipped++; continue; }
      if (!item.price) { skipped++; errors.push((i + 1) + '행: 가격이 없어 건너뛰었습니다.'); continue; }

      if (opts.translate) {
        const srcName = item.name_ko || item.name.en;
        const srcLang = item.name_ko ? 'ko' : 'en';
        for (const l of LANGS) {
          if (!item.name[l] && srcName && translatedFields < 40) {
            item.name[l] = await translateOne(env, srcName, srcLang, l);
            if (item.name[l]) translatedFields++;
          }
        }
        const srcDesc = item.desc_ko || item.desc.en;
        if (srcDesc && srcDesc.length <= 600) {
          const dLang = item.desc_ko ? 'ko' : 'en';
          for (const l of LANGS) {
            if (!item.desc[l] && translatedFields < 50) {
              item.desc[l] = await translateOne(env, srcDesc, dLang, l);
              if (item.desc[l]) translatedFields++;
            }
          }
        }
      }
      const np = normalizeProduct(item);
      if (!np.id) np.id = slugId(np.name_en || np.name_ko, i);
      const isNew = !byId[np.id];
      await upsertProduct(env, np, opts.source || 'sheet');
      byId[np.id] = true;
      if (isNew) inserted++; else updated++;
    } catch (e) {
      skipped++;
      errors.push((i + 1) + '행: ' + (e && e.message ? e.message : 'error'));
    }
  }
  return { inserted, updated, skipped, errors: errors.slice(0, 8), translatedFields };
}

/* ---------------- entry ---------------- */
/* 보안 헤더·www 통일 — Pages advanced mode(_worker.js)에서는 _headers/_redirects 가
   적용되지 않으므로 여기서 직접 붙입니다(2026-12-07 기술 SEO 수정). */
const APEX_HOST = 'kceleb.kr';

function withSecurityHeaders(res, url) {
  let out = res;
  try {
    const h = new Headers(res.headers);
    h.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
    if (!h.has('x-content-type-options')) h.set('x-content-type-options', 'nosniff');
    if (!h.has('x-frame-options')) h.set('x-frame-options', 'SAMEORIGIN');
    if (!h.has('referrer-policy')) h.set('referrer-policy', 'strict-origin-when-cross-origin');
    h.set('permissions-policy', 'geolocation=(), microphone=(), camera=()');
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) {
      h.set('x-robots-tag', 'noindex, nofollow');
    }
    out = new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  } catch (e) { /* 헤더를 붙이지 못해도 응답은 그대로 보냅니다 */ }
  return out;
}

/* 없는 주소 → 진짜 404 (+ 404.html 본문). SPA 폴백으로 index.html 이 200 으로 나가던 문제를 막습니다. */
async function notFound(env, request, url) {
  try {
    const res = await env.ASSETS.fetch(new Request(new URL('/404.html', url.origin).toString(), { headers: request.headers }));
    if (res.status === 200) {
      const h = new Headers(res.headers);
      h.set('content-type', 'text/html; charset=utf-8');
      h.set('x-robots-tag', 'noindex, follow');
      return new Response(res.body, { status: 404, statusText: 'Not Found', headers: h });
    }
  } catch (e) { /* 아래 기본 응답으로 */ }
  return new Response('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Page not found — K-CELEB</title><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><h1>Page not found</h1><p><a href="/">Back to K-CELEB</a></p></body></html>', {
    status: 404, headers: { 'content-type': 'text/html; charset=utf-8' }
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      /* www.kceleb.kr → https://kceleb.kr (301) — 대표 주소 하나로 통일 */
      if (url.hostname === 'www.' + APEX_HOST) {
        return Response.redirect('https://' + APEX_HOST + url.pathname + url.search, 301);
      }
      if (url.pathname.startsWith('/api/')) return await api(request, env, url);

      /* 이 사이트에 실제로 있는 주소인지 먼저 확인 — 없으면 404 */
      let key = url.pathname;
      try { key = decodeURIComponent(key); } catch (e) { /* 그대로 사용 */ }
      key = key.replace(/\/+$/, '') || '/';
      if (key === '/') key = '/index.html';
      else if (!/\.[a-z0-9]{1,6}$/i.test(key)) key = key + '.html';
      if (!ASSET_SET.has(key)) return withSecurityHeaders(await notFound(env, request, url), url);

      const res = await env.ASSETS.fetch(request);
      return withSecurityHeaders(res, url);
    } catch (e) {
      const msg = e && e.message ? e.message : String(e);
      if (url.pathname.startsWith('/api/')) {
        return json({ ok: false, error: 'server error: ' + msg }, 500);
      }
      return new Response('K-CELEB — ' + msg, { status: 500 });
    }
  }
};
