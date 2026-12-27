'use strict';
// パシャ帳の土台：①この端末の中の控え ②お店のグーグルへのログイン ③お店のドライブと表。
// リザインには写真も帳簿も届かない。画面と動きは app.js。
// 下の番号は公開してよい物（秘密の鍵ではない）。
const CLIENT_ID = '513558553436-e7f7uhr9rnb4tv32nkmu145pqnf1qetu.apps.googleusercontent.com';
const SCOPE = 'https://www.googleapis.com/auth/drive.file'; // パシャ帳が作った物だけに触れる許可
const HERE = location.origin + location.pathname.replace(/index\.html$/, '');

// ---- ① 端末の中の控え（IndexedDB） ----
const naka = (() => {
  const want = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
  let opened;
  const open = () => opened ||= (() => {
    const req = indexedDB.open('pasha', 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('docs'); req.result.createObjectStore('photos'); };
    return want(req);
  })().catch(error => { opened = null; throw error; });
  // 書いた物が端末に残ったのを確かめてから「できた」とする
  const run = async (box, mode, doing) => {
    const t = (await open()).transaction(box, mode), done = new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
    const value = await want(doing(t.objectStore(box)));
    if (mode === 'readwrite') await done;
    return value;
  };
  const range = kind => IDBKeyRange.bound(kind + '/', kind + '/\uffff');
  const list = async kind => {
    const [keys, values] = await Promise.all([run('docs', 'readonly', s => s.getAllKeys(range(kind))), run('docs', 'readonly', s => s.getAll(range(kind)))]);
    return keys.map((key, i) => ({ id: key.slice(kind.length + 1), data: values[i] }));
  };
  // 同じ端末で2つ開いている時は、もう片方にも知らせる
  const radio = 'BroadcastChannel' in window ? new BroadcastChannel('pasha') : null, ears = new Map();
  if (radio) radio.onmessage = async ({ data: kind }) => { const hear = ears.get(kind); if (hear) hear(await list(kind)); };
  const said = path => radio?.postMessage(path.split('/')[0]);
  return {
    open, list,
    set: async (path, value) => { await run('docs', 'readwrite', s => s.put(JSON.parse(JSON.stringify(value)), path)); said(path); },
    del: async path => { await run('docs', 'readwrite', s => s.delete(path)); said(path); },
    listen: (kind, hear) => ears.set(kind, hear),
    photo: async id => { const p = id && await run('photos', 'readonly', s => s.get(id)); return p ? new Blob([p.data], { type: p.type }) : null; },
    keepPhoto: async blob => { const id = crypto.randomUUID(), data = await blob.arrayBuffer(); await run('photos', 'readwrite', s => s.put({ data, type: blob.type }, id)); return id; },
    dropPhoto: id => run('photos', 'readwrite', s => s.delete(id)),
    clear: async () => { await run('docs', 'readwrite', s => s.clear()); await run('photos', 'readwrite', s => s.clear()); }
  };
})();
const memo1 = {
  get(box, key) { try { return JSON.parse(box().getItem('pasha-' + key)); } catch (e) { return null; } },
  set(box, key, value) { try { value == null ? box().removeItem('pasha-' + key) : box().setItem('pasha-' + key, JSON.stringify(value)); } catch (e) { /* 覚えられなくても続ける */ } }
};
const longBox = () => localStorage, shortBox = () => sessionStorage;

// ---- ② ログイン ----
const stop = (code, message = '') => Object.assign(new Error(message || code), { code });
const guguru = (() => {
  let token = memo1.get(shortBox, 'token'), helper = null, now = null, onIn = () => {}, lastS = '';
  const left = () => token ? token.until - Date.now() : 0;
  const alive = () => left() > 30000;
  const end = (ok, code = '') => { const mine = now; now = null; if (mine) { lastS = ((performance.now() - mine.from) / 1000).toFixed(1); mine.done({ ok, code }); } if (ok) onIn(); };
  const got = async answer => {
    if (answer.error) return end(false, answer.error);
    if (!String(answer.scope || '').split(' ').includes(SCOPE)) return end(false, 'no-check');
    // 別のグーグルに入れてしまうと帳簿が分かれるので、初めに使ったメールと同じ時だけ使う
    try {
      const r = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: 'Bearer ' + answer.access_token }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw 0;
      const mail = (await r.json()).user.emailAddress, mine = memo1.get(longBox, 'account');
      if (mine && mine !== mail) return end(false, 'other');
      memo1.set(longBox, 'account', mail);
    } catch (e) { return end(false, 'net'); }
    token = { value: answer.access_token, until: Date.now() + Number(answer.expires_in) * 1000 };
    memo1.set(shortBox, 'token', token);
    end(true);
  };
  const load = () => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => { helper = google.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPE, prompt: '', callback: got, error_callback: e => end(false, e.type || 'window') }); };
    s.onerror = () => { s.remove(); setTimeout(load, 15000); };
    document.head.append(s);
  };
  load();
  return {
    alive, left, mail: () => memo1.get(longBox, 'account') || '', seconds: () => lastS,
    busy: () => now?.wait || null,
    whenIn: f => { onIn = f; },
    // 指で押した時に、待たずに呼ぶこと（間があくと、窓が止められる）
    login() {
      if (!helper) return Promise.resolve({ ok: false, code: 'not-ready' });
      if (now) now.done({ ok: false, code: 'again' });
      const mail = memo1.get(longBox, 'account'), mine = now = { from: performance.now() };
      mine.wait = new Promise(done => { mine.done = done; });
      helper.requestAccessToken(mail ? { login_hint: mail } : {});
      return mine.wait;
    },
    header() { if (!alive()) throw stop('login'); return { Authorization: 'Bearer ' + token.value }; },
    out() { token = null; memo1.set(shortBox, 'token', null); }
  };
})();
const LOGIN_NG = {
  other: () => '前と違うグーグルです。' + guguru.mail() + ' でログインしてください。',
  'no-check': () => '許可のチェックが入っていません。もう一度ログインして、チェックを入れてください。',
  'not-ready': () => 'ログインの準備中です。少し待って、もう一度押してください。',
  net: () => '電波が弱いようです。もう一度ログインしてください。'
};
const loginText = code => (LOGIN_NG[code] || (() => 'ログインできていません。もう一度押してください。'))();

// ---- ③ お店のドライブと表 ----
const dora = (() => {
  const DRIVE = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', SHEET = 'https://sheets.googleapis.com/v4/spreadsheets/';
  const FOLDER = 'application/vnd.google-apps.folder', BOOK = 'application/vnd.google-apps.spreadsheet';
  async function call(what, url, options = {}) {
    let r;
    const headers = { ...guguru.header(), ...options.headers };
    try { r = await fetch(url, { ...options, headers, signal: AbortSignal.timeout(60000) }); } catch (e) { throw stop('net', what + '：' + e.name); }
    if (r.ok) return r;
    let why = await r.text().catch(() => '');
    try { why = JSON.parse(why).error.message; } catch (e) { /* そのまま */ }
    if (r.status === 401) { guguru.out(); throw stop('login'); }
    const full = r.status === 403 && /storage quota/i.test(why);
    throw stop(full ? 'full' : r.status === 404 ? 'none' : r.status === 429 || r.status >= 500 || /rate limit/i.test(why) ? 'net' : 'tool', what + '（' + r.status + '）' + why.slice(0, 160));
  }
  const body = (value, method = 'POST') => ({ method, body: JSON.stringify(value), headers: { 'Content-Type': 'application/json' } });
  async function send(meta, blob, query = {}) {
    const mark = 'pasha' + crypto.randomUUID();
    return (await (await call('入れる所', UP + '?' + new URLSearchParams({ uploadType: 'multipart', fields: 'id', ...query }), {
      method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + mark },
      body: new Blob(['--' + mark + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + mark + '\r\nContent-Type: ' + blob.type + '\r\n\r\n', blob, '\r\n--' + mark + '--'])
    })).json()).id;
  }
  const range = (id, r, more = '') => SHEET + id + '/values/' + encodeURIComponent(r) + more;
  return {
    FOLDER, BOOK, send,
    // 印（key）の付いた物を探す。別の端末や、ブラウザとホーム画面で控えが分かれていても、同じ物を使うため
    async find(key) {
      const q = "appProperties has { key='pasha' and value='" + key + "' } and trashed=false";
      return (await (await call('探す所', DRIVE + '?' + new URLSearchParams({ q, fields: 'files(id)', orderBy: 'createdTime' }))).json()).files[0]?.id || '';
    },
    // パシャ帳のフォルダと表を、全部まとめて調べる。{印: 番号}（同じ印が2つあれば、先に作った方）
    async places() {
      const out = {}; let pageToken = '';
      do {
        const p = await (await call('探す所', DRIVE + '?' + new URLSearchParams({ q: "(mimeType='" + FOLDER + "' or mimeType='" + BOOK + "') and trashed=false", fields: 'nextPageToken,files(id,appProperties)', orderBy: 'createdTime', pageSize: '1000', ...(pageToken && { pageToken }) }))).json();
        for (const f of p.files) if (f.appProperties?.pasha) out[f.appProperties.pasha] ||= f.id;
        pageToken = p.nextPageToken;
      } while (pageToken);
      return out;
    },
    make: async meta => (await (await call('作る所', DRIVE + '?fields=id', body(meta))).json()).id,
    rename: (id, name, from, to) => call('名前を直す所', DRIVE + '/' + id + '?' + new URLSearchParams({ fields: 'id', ...(to && to !== from ? { addParents: to, ...(from && { removeParents: from }) } : {}) }), body({ name }, 'PATCH')),
    photo: async id => (await call('写真を開く所', DRIVE + '/' + id + '?alt=media')).blob(),
    share: (id, emailAddress) => call('共有の所', DRIVE + '/' + id + '/permissions?sendNotificationEmail=false', body({ type: 'user', role: 'writer', emailAddress })),
    get: async (id, r) => (await call('表を読む所', range(id, r))).json(),
    set: (id, r, row) => call('表に書く所', range(id, r, '?valueInputOption=USER_ENTERED'), body({ values: [row] }, 'PUT')),
    add: (id, r, row) => call('表に書く所', range(id, r, ':append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS'), body({ values: [row] })),
    // 字の読み取り：一時的にグーグルドキュメントへ変えて読み、自分が作ったその1つだけを消す
    async read(blob, folder) {
      const id = await send({ name: 'パシャ帳_読み取り中_自動で消えます', parents: [folder], mimeType: 'application/vnd.google-apps.document' }, blob, { ocrLanguage: 'ja' });
      try { return (await (await call('字を読む所', DRIVE + '/' + id + '/export?mimeType=text%2Fplain')).text()).replace(/^[\s_\uFEFF]+/, '').trim(); }
      finally { call('片付ける所', DRIVE + '/' + id, { method: 'DELETE' }).catch(() => {}); }
    }
  };
})();
