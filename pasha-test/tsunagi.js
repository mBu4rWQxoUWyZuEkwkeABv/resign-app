'use strict';
// お店のグーグルへ、サーバーなしで直接つながるかを確かめるための試し。本物のパシャ帳ではない。
// 下の番号は公開してよい物（秘密の鍵ではない）。グーグルの登録の後に入れる。
const CLIENT_ID = '513558553436-e7f7uhr9rnb4tv32nkmu145pqnf1qetu.apps.googleusercontent.com';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const HERE = location.origin + location.pathname.replace(/index\.html$/, '');
const FOLDER = 'パシャ帳_つなぎの試し', SHEET = 'パシャ帳_つなぎの試し_表';
const HEAD = ['日時', '端末', '開き方', 'ログインの方法', '写真', '読めた文字（始めの200字）', '入れる秒', '読む秒', '表の秒', '番号', 'LiSAの記入',
  '金額（人が確かめた）', '日付（人が確かめた）', 'グーグルが読んだ金額', '根拠', '空けた理由', '枠', '写真の大きさ', 'カメラが映るまでの秒', 'ログインの秒', '切り抜きの秒'];
const LAST = String.fromCharCode(64 + HEAD.length);
const $ = id => document.getElementById(id);

const store = {
  get(box, key) { try { return JSON.parse(box().getItem('pasha-test-' + key)); } catch (e) { return null; } },
  set(box, key, value) { try { box().setItem('pasha-test-' + key, JSON.stringify(value)); } catch (e) { /* 残せなくても試しは続ける */ } }
};
const longBox = () => localStorage, shortBox = () => sessionStorage;

const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// ホーム画面から開いたiPadは、自分をMacと名乗る。指で触れる数で見分ける
const device = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 ? 'iPad'
  : (/iPhone|iPad/.exec(navigator.userAgent) || /Android/.exec(navigator.userAgent) || ['パソコンなど'])[0];
let token = store.get(shortBox, 'token');
let lines = store.get(longBox, 'log') || [];
let busy = false;

function drawLog() {
  $('log').replaceChildren(...lines.map(line => {
    const li = document.createElement('li');
    li.className = line.k; li.textContent = line.t;
    return li;
  }));
  $('log').scrollTop = $('log').scrollHeight;
}
function log(text, kind = '') {
  lines.push({ t: new Date().toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) + '　' + text, k: kind });
  lines = lines.slice(-150);
  store.set(longBox, 'log', lines);
  drawLog();
}
const alive = () => !!token && token.until > Date.now() + 30000;
const secondsFrom = from => Number(((performance.now() - from) / 1000).toFixed(1));
function drawState() {
  $('who').textContent = device + '・' + (app ? 'ホーム画面から' : 'ブラウザ') + '・' +
    (alive() ? 'ログイン中（あと' + Math.floor((token.until - Date.now()) / 60000) + '分）' : 'ログインしていません');
  $('shot').disabled = $('sample').disabled = busy || !!job || !CLIENT_ID;
  $('share').disabled = busy || !alive();
  $('inA').disabled = $('inB').disabled = busy || !CLIENT_ID;
}
function keep(answer, how) {
  if (!String(answer.scope || '').split(' ').includes(SCOPE)) {
    log('ドライブの許可のチェックが入っていません。もう一度ログインして、チェックを入れてください。', 'ng');
    return false;
  }
  token = { value: answer.access_token, until: Date.now() + Number(answer.expires_in) * 1000, how };
  store.set(shortBox, 'token', token);
  log('ログインできた（' + how + '、' + Math.round(answer.expires_in / 60) + '分もつ）', 'ok');
  drawState();
  // 次から選ばずに済むよう、使ったメールをこの端末だけに覚える
  call('メールを覚える所', 'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)').then(r => r.json())
    .then(a => { if (a.user?.emailAddress) store.set(longBox, 'account', a.user.emailAddress); }).catch(() => {});
  return true;
}

// やり方A：グーグルの部品で、小さい窓を出す
let helper = null, login = null; // login：開いている途中のログイン
function loginEnd(ok, text) {
  const now = login; login = null;
  if (text) log(text, 'ng');
  if (now) { lastLogin = secondsFrom(now.from); log('ログインの窓が閉じるまで ' + lastLogin + '秒'); now.done(ok); }
  drawCheck();
}
let lastLogin = '';
function loadHelper() {
  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  script.onload = () => {
    helper = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: SCOPE, prompt: '',
      callback: answer => answer.error ? loginEnd(false, '小さい窓：' + answer.error) : loginEnd(keep(answer, '小さい窓')),
      error_callback: error => loginEnd(false, '小さい窓が使えない：' + (error.type || error.message))
    });
  };
  script.onerror = () => log('グーグルの部品を読めませんでした。「画面ごと」を試してください。', 'ng');
  document.head.append(script);
}
// 指で押した時に、待たずに呼ぶこと（間があくと、窓が止められる）
function openLogin() {
  if (!helper) { log('ログインの準備中です。少し待って、もう一度押してください。', 'ng'); return Promise.resolve(false); }
  login?.done(false);
  const mail = store.get(longBox, 'account');
  log('ログインの窓を開く' + (mail ? '（前と同じメールで）' : ''));
  return new Promise(done => {
    login = { from: performance.now(), done };
    login.wait = new Promise(ok => { login.done = value => { ok(value); done(value); }; });
    helper.requestAccessToken(mail ? { login_hint: mail } : {});
  });
}
$('inA').onclick = () => openLogin();
// やり方B：この画面ごとグーグルへ移り、同じ住所へ戻る
$('inB').onclick = () => {
  const state = crypto.randomUUID();
  store.set(longBox, 'state', { state, at: Date.now() });
  log('画面ごとグーグルへ移る');
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: CLIENT_ID, redirect_uri: HERE, response_type: 'token', scope: SCOPE, state,
    ...(store.get(longBox, 'account') ? { login_hint: store.get(longBox, 'account') } : {})
  });
};
function comeBack() {
  const answer = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  if (!answer.state) return;
  history.replaceState(null, '', HERE);
  const saved = store.get(longBox, 'state');
  store.set(longBox, 'state', null);
  if (!saved || saved.state !== answer.state || Date.now() - saved.at > 600000) {
    log('戻ってきた印が合いません。ホーム画面とブラウザが別々に動いているかもしれません。', 'ng');
  } else if (answer.error) log('画面ごと：' + answer.error, 'ng');
  else keep(answer, '画面ごと');
}

async function call(what, url, options = {}) {
  const response = await fetch(url, { ...options, headers: { Authorization: 'Bearer ' + token.value, ...options.headers }, signal: AbortSignal.timeout(60000) });
  if (!response.ok) {
    const body = await response.text();
    let why = body;
    try { why = JSON.parse(body).error.message; } catch (e) { /* そのまま出す */ }
    if (response.status === 401) { token = null; store.set(shortBox, 'token', null); }
    throw new Error(what + 'で止まりました（' + response.status + '）' + why.slice(0, 200));
  }
  return response;
}
const DRIVE = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
const send = (body, method = 'POST') => ({ method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });

// 印（appProperties）で探すので、別の端末や、ブラウザとホーム画面で中身が分かれていても同じ物を使う
async function findOrMake(kind, body) {
  const q = "appProperties has { key='pashaTest' and value='" + kind + "' } and trashed=false";
  const found = await (await call('探す所', DRIVE + '?' + new URLSearchParams({ q, fields: 'files(id)', orderBy: 'createdTime' }))).json();
  if (found.files.length) return { id: found.files[0].id, made: false };
  const made = await (await call('作る所', DRIVE + '?fields=id', send({ ...body, appProperties: { pashaTest: kind } }))).json();
  return { id: made.id, made: true };
}
const cell = id => 'https://sheets.googleapis.com/v4/spreadsheets/' + id + '/values/';
async function places() {
  const folder = await findOrMake('folder', { name: FOLDER, mimeType: 'application/vnd.google-apps.folder' });
  const sheet = await findOrMake('sheet', { name: SHEET, mimeType: 'application/vnd.google-apps.spreadsheet', parents: [folder.id] });
  const top = await (await call('表の見出し', cell(sheet.id) + 'A1:' + LAST + '1')).json();
  if ((top.values?.[0] || []).length < HEAD.length) await call('表の見出し', cell(sheet.id) + 'A1:' + LAST + '1?valueInputOption=RAW', send({ values: [HEAD] }, 'PUT'));
  if (folder.made) log('ドライブに「' + FOLDER + '」を作った', 'ok');
  return { folder: folder.id, sheet: sheet.id };
}
async function upload(what, meta, blob, query) {
  const mark = 'pasha' + crypto.randomUUID();
  const body = new Blob(['--' + mark + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
    '\r\n--' + mark + '\r\nContent-Type: image/jpeg\r\n\r\n', blob, '\r\n--' + mark + '--']);
  const response = await call(what, UP + '?' + new URLSearchParams({ uploadType: 'multipart', fields: 'id', ...query }),
    { method: 'POST', body, headers: { 'Content-Type': 'multipart/related; boundary=' + mark } });
  return (await response.json()).id;
}
// 写真か画面の写しを、長い方が max 点までの絵にする
async function toCanvas(from, max) {
  const image = from.getContext ? from : await createImageBitmap(from, { imageOrientation: 'from-image' });
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close?.();
  return canvas;
}
// 待たされない書き出し（toBlob は、画面が忙しいと1秒ほど遅れることがあった）
const jpeg = (canvas, quality) => {
  const data = atob(canvas.toDataURL('image/jpeg', quality).split(',')[1]);
  return new Blob([Uint8Array.from(data, c => c.charCodeAt(0))], { type: 'image/jpeg' });
};
function sampleReceipt() {
  const canvas = document.createElement('canvas');
  canvas.width = 900; canvas.height = 1200;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, 900, 1200);
  pen.fillStyle = '#111'; pen.font = '48px sans-serif';
  ['見本商店（練習）', '領収書', '2026年12月26日', '部品　　　¥1,000', '消費税10%　¥100', '合計　¥1,100', 'お預り　¥1,100', 'お釣り　¥0']
    .forEach((text, i) => pen.fillText(text, 80, 140 + i * 120));
  return canvas;
}
async function work(name, doing) {
  if (busy) return;
  busy = true; drawState();
  try { await doing(); } catch (error) { log(name + '：' + error.message, 'ng'); }
  busy = false; drawState();
}
// 文字の読み取り：一時的にグーグルドキュメントへ変えて読み、すぐ消す
async function readText(blob, folder) {
  const doc = await upload('読み取りの所', { name: '読み取り中_自動で消えます', parents: [folder], mimeType: 'application/vnd.google-apps.document' }, blob, { ocrLanguage: 'ja' });
  try {
    return (await (await call('読み取りの所', DRIVE + '/' + doc + '/export?mimeType=text%2Fplain')).text()).replace(/^[\s_\uFEFF]+/, '').trim();
  } finally {
    await call('一時の物を消す所', DRIVE + '/' + doc, { method: 'DELETE' }).catch(error => log(error.message, 'ng'));
  }
}

// ---- 1枚の流れ：撮る → 切り抜く → 読む → 人が確かめる → 入れる ----
let job = null; // 今の1枚。入れ終わるか「入れない」を押すまで残る（画面を閉じると消える）
const digits = text => Number(String(text).normalize('NFKC').replace(/\D/g, '')) || 0;
const wait = ms => new Promise(done => setTimeout(done, ms));

async function startJob(from, extra = {}) {
  const now = job = { id: crypto.randomUUID().slice(0, 8), at: new Date(), state: 'cut', cameraS: '', ...extra };
  $('c-total').value = $('c-date').value = '';
  $('c-img').removeAttribute('src');
  $('check').hidden = false; drawCheck(); drawState();
  await wait(30); // 先に画面を出してから、重い切り抜きをする
  try {
    const t = performance.now(), whole = await toCanvas(from, 2600);
    let clean = null;
    try { clean = tidy(whole); } catch (error) { log('切り抜きに失敗：' + error.message, 'ng'); }
    now.frame = clean ? 'あり' : 'なし';
    now.size = whole.width + '×' + whole.height;
    now.original = jpeg(await toCanvas(whole, 1800), .8);
    now.photo = clean ? jpeg(clean, .85) : now.original;
    now.cutS = secondsFrom(t);
  } catch (error) {
    if (job === now) { log('写真を開けませんでした：' + error.message, 'ng'); endJob(); }
    return;
  }
  if (job !== now) return;
  $('c-img').src = now.url = URL.createObjectURL(now.photo);
  log('枠' + now.frame + '・写真 ' + now.size + '・切り抜き ' + now.cutS + '秒', now.frame === 'あり' ? 'ok' : 'ng');
  now.state = 'login'; drawCheck();
  if (login) { const t = setTimeout(drawCheck, 8100); await login.wait; clearTimeout(t); drawCheck(); }
  if (alive()) readJob();
}
async function readJob() {
  const now = job;
  if (!now || now.state !== 'login') return;
  now.state = 'read'; drawCheck();
  let text = '';
  try {
    const { folder } = await places();
    const t = performance.now();
    text = await readText(now.photo, folder);
    now.readS = secondsFrom(t);
  } catch (error) {
    log(error.message, 'ng'); now.readS = '失敗';
    if (!alive() && job === now) { now.state = 'login'; drawCheck(); return; }
  }
  if (job !== now) return;
  now.text = text; now.g = judge(text); now.state = 'check';
  if (now.g.total && !$('c-total').value) $('c-total').value = now.g.total.toLocaleString('ja-JP');
  if (now.g.date && !$('c-date').value) $('c-date').value = now.g.date;
  log('読んだ（' + now.readS + '秒）：金額 ' + (now.g.read || 'なし') + (now.g.why ? ' → 空けた（' + now.g.why + '）' : ' → 入れた（' + now.g.by + '）'), 'ok');
  drawCheck();
}
function drawDay() {
  const d = $('c-date').value;
  $('c-show').textContent = d ? d.replaceAll('-', '/') : '押して日付を選ぶ';
  $('c-show').className = d ? '' : 'none';
}
// 写真を大きく見る。紙の細い辺が画面の幅の1.6倍になる大きさで出し、指で動かして見る
let zoomUrl = '';
function drawZoom(original) {
  if (zoomUrl) URL.revokeObjectURL(zoomUrl);
  zoomUrl = URL.createObjectURL(original ? job.original : job.photo);
  const img = $('z-img'), box = $('z-box');
  img.onload = () => {
    const wide = img.naturalWidth > img.naturalHeight, w = wide ? box.clientHeight * .6 * img.naturalWidth / img.naturalHeight : box.clientWidth * 1.3;
    img.style.width = Math.max(box.clientWidth, Math.min(w, img.naturalWidth * 1.5)) + 'px';
  };
  img.src = zoomUrl;
  $('z-orig').textContent = original ? 'きれいにした写真を見る' : '元の写真を見る';
  $('z-orig').dataset.on = original ? '1' : '';
}
$('c-pic').onclick = () => { if (!job?.photo) return; $('zoom').hidden = false; drawZoom(false); };
$('c-pic').onkeydown = event => { if (event.key === 'Enter') $('c-pic').click(); };
$('z-orig').onclick = () => drawZoom(!$('z-orig').dataset.on);
$('z-x').onclick = () => { $('zoom').hidden = true; $('z-img').removeAttribute('src'); };
$('c-date').onclick = () => { try { $('c-date').showPicker?.(); } catch (error) { /* 端末が自分で開く */ } };
function drawCheck() {
  if (!job) return;
  drawDay();
  $('c-hint').hidden = !job.photo;
  const s = job.state, need = !alive() && (!login || performance.now() - login.from > 8000) && (s === 'login' || s === 'check');
  const text = need ? 'ログインが要ります。「ログインする」を押してください。'
    : s === 'cut' ? '写真をきれいにしています…' : s === 'login' ? 'ログインを待っています…' : s === 'read' ? '字を読んでいます…' : s === 'save' ? 'ドライブに入れています…'
    : job.error ? job.error : job.g.hikae ? 'お店が出した領収証の「控え」のようです。経費でなければ「入れない」を押してください。'
    : job.g.why ? job.g.why + '。写真を見て、金額と日付を確かめてください。' : '金額と日付を確かめてください。';
  $('c-m').textContent = text;
  $('c-m').className = need || (s === 'check' && (job.error || job.g.why)) ? 'ng' : '';
  $('c-in').hidden = !need;
  $('c-ok').hidden = need;
  $('c-ok').disabled = s !== 'check';
  $('c-del').disabled = s === 'save';
  $('c-total').disabled = $('c-date').disabled = s === 'save';
}
function endJob() {
  if (job?.url) URL.revokeObjectURL(job.url);
  job = null; $('check').hidden = true; drawState();
}
$('c-in').onclick = async () => {
  const opening = openLogin(); drawCheck();
  if (await opening) { drawCheck(); readJob(); }
};
$('c-del').onclick = () => { log('入れずに閉じた'); endJob(); };
// 入れ始めたら、「入れてください」の赤い字を消す
$('c-total').oninput = $('c-date').oninput = $('c-date').onchange = () => { if (job?.error) job.error = ''; drawCheck(); };
$('c-total').onblur = () => { const n = digits($('c-total').value); $('c-total').value = n ? n.toLocaleString('ja-JP') : ''; };
$('c-ok').onclick = async () => {
  const now = job, total = digits($('c-total').value), date = $('c-date').value;
  if (!now || now.state !== 'check') return;
  now.error = !total ? '金額を入れてください。' : !date ? '日付を入れてください。' : '';
  if (now.error) { drawCheck(); $(total ? 'c-date' : 'c-total').focus(); return; }
  now.state = 'save'; drawCheck();
  try { await saveJob(now, total, date); endJob(); }
  catch (error) { log(error.message, 'ng'); now.state = 'check'; now.error = '入りませんでした。もう一度「これで確定」を押してください。'; drawCheck(); }
};
// 途中で止まっても、同じ1枚の写真と行を二重に作らない
async function saveJob(now, total, date) {
  const { folder, sheet } = await places();
  let from = performance.now();
  const name = date + '_' + total + '円_' + now.id + (now.practice ? '_見本' : '');
  now.photoId ||= await upload('写真を入れる所', { name: name + '.jpg', parents: [folder] }, now.photo);
  if (now.photo !== now.original) now.originalId ||= await upload('元の写真を入れる所', { name: name + '_元の写真.jpg', parents: [folder] }, now.original);
  now.putS ??= secondsFrom(from);
  from = performance.now();
  const used = (await (await call('表の所', cell(sheet) + 'A:J')).json()).values || [[]];
  const mine = used.findIndex(line => line[9] === now.id), row = mine < 0 ? used.length + 1 : mine + 1;
  const write = (range, values) => call('表の所', cell(sheet) + range + '?valueInputOption=RAW', send({ values: [values] }, 'PUT'));
  await write('A' + row + ':J' + row, [now.at.toLocaleString('sv-SE'), device, app ? 'ホーム画面' : 'ブラウザ', token.how,
    'https://drive.google.com/file/d/' + now.photoId + '/view', now.text.slice(0, 200), now.putS, now.readS, '', now.id]);
  // K列はLiSAが書く所なので、とばす
  await write('L' + row + ':' + LAST + row, [total, date, now.g.read, now.g.by, now.g.why, now.frame, now.size, now.cameraS, lastLogin, now.cutS]);
  const check = await (await call('表の所', cell(sheet) + 'J' + row)).json();
  if ((check.values || [[]])[0][0] !== now.id) throw new Error('表に書いた行が見つかりません');
  await write('I' + row, [secondsFrom(from)]);
  log('ドライブに入れて、表の' + row + '行目に書いた（写真 ' + now.putS + '秒・表 ' + secondsFrom(from) + '秒）', 'ok');
}

// ---- 画面の中のカメラ ----
let live = null, shooting = false, tapAt = 0, cameraS = '', miss = 0, lastQ = null;
const guide = text => { $('l-m').textContent = text; };
const FIRST = 'レシート全体を画面に入れて\n赤いボタンを押す';
const eyes = document.createElement('canvas'), eyesPen = eyes.getContext('2d', { willReadFrequently: true });
const cameraOk = () => { const t = live?.getVideoTracks()[0]; return !!t && t.readyState === 'live' && !t.muted; };
// 返事が来ないまま止まることがあるので、開くたびに番号を付け、古い番号の返事は捨てる
let turnNo = 0;
async function openCamera() {
  if (cameraOk()) return;
  const mine = ++turnNo, late = setTimeout(() => {
    if (mine !== turnNo || cameraOk() || $('live').hidden) return;
    log('カメラの返事が8秒ない', 'ng');
    guide('カメラが開かない時は、「やめる」を押して\nもう一度か、「本体のカメラ」を押してください'); showOwn(true);
  }, 8000);
  live?.getTracks().forEach(t => t.stop()); live = null;
  try {
    const got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } } });
    if (mine !== turnNo || $('live').hidden) got.getTracks().forEach(t => t.stop()); // 待つ間に「やめる」を押した
    else {
      live = got; $('l-v').srcObject = live;
      showOwn(false);
      guide(FIRST);
      $('l-v').play().catch(() => {});
    }
  } catch (error) {
    log('画面の中のカメラを開けない：' + error.name, 'ng');
    if (mine === turnNo) { guide('カメラを開けませんでした。\n「本体のカメラ」を押してください'); showOwn(true); }
  }
  clearTimeout(late);
}
const showOwn = on => { $('l-own').hidden = !on; $('l-sp').hidden = on; };
$('l-v').onplaying = () => {
  if (cameraS === '' && tapAt) { cameraS = secondsFrom(tapAt); log('カメラが映った（押してから ' + cameraS + '秒、' + $('l-v').videoWidth + '×' + $('l-v').videoHeight + '）', 'ok'); }
  $('l-go').disabled = shooting;
};
function closeCamera() {
  turnNo++;
  live?.getTracks().forEach(t => t.stop()); live = null;
  $('l-v').srcObject = null; $('live').hidden = true; $('l-f').style.display = 'none';
}
$('shot').onclick = async () => {
  tapAt = performance.now(); cameraS = ''; lastLogin = ''; miss = 0; lastQ = null;
  $('l-f').style.display = 'none'; $('l-go').disabled = true; showOwn(false);
  // 残りが10分より多ければ、そのまま使う。ログインは、押した時にすぐ始めないと窓が止められる
  const signing = token && token.until > Date.now() + 600000 ? null : openLogin();
  $('live').hidden = false;
  // ログインの窓とカメラを同時に開くと、iPadではカメラの返事が来なくなった（12/26）。必ず順番に開く
  if (signing) {
    guide('グーグルにログインしています…');
    const stuck = setTimeout(() => { if (login && !$('live').hidden) { guide('ログインの窓が出ない時は、「やめる」を押して\nもう一度押してください'); showOwn(true); } }, 8000);
    await signing; clearTimeout(stuck);
    // 窓が閉じきって、この画面が前に戻ってから頼む（長くても3秒で進む）
    for (let i = 0; i < 30 && (document.hidden || !document.hasFocus()); i++) await wait(100);
    await wait(200);
    if ($('live').hidden) return;
    showOwn(false);
  }
  guide('カメラを開いています…');
  if (!navigator.mediaDevices?.getUserMedia) { guide('この画面ではカメラを開けません。\n「本体のカメラ」を押してください'); showOwn(true); return; }
  await openCamera();
};
// 窓が重なってカメラが止まった時は、戻ってきた時に開き直す。ログインと関係なく離れた時は閉じる
document.addEventListener('visibilitychange', () => {
  if ($('live').hidden) return;
  if (document.hidden) { if (!login) closeCamera(); }
  else setTimeout(() => { if (login || !live) return; if (!$('live').hidden && !cameraOk()) { log('カメラを開き直す'); openCamera(); } else $('l-v').play().catch(() => {}); }, 400);
});
function look() {
  const v = $('l-v'), f = $('l-f'), b = $('l-box');
  if (!live || !v.videoWidth || shooting) return;
  const k = 300 / Math.max(v.videoWidth, v.videoHeight), w = eyes.width = Math.round(v.videoWidth * k), h = eyes.height = Math.round(v.videoHeight * k);
  eyesPen.drawImage(v, 0, 0, w, h);
  due = performance.now() + 1200;
  const p = paper(eyesPen.getImageData(0, 0, w, h).data, w, h);
  if (!p) {
    lastQ = null;
    if (++miss > 3) { f.style.display = 'none'; guide(Date.now() - messy < 900 ? '紙の端が見つかりません\n1枚だけを机に置いてください' : FIRST); }
    return;
  }
  // 続けて2回、ほぼ同じ場所に見つかった時だけ枠を出す
  const same = lastQ && p.q.every(([x, y], i) => Math.hypot(x - lastQ[i][0], y - lastQ[i][1]) < .07);
  lastQ = p.q;
  if (!same) { if (++miss > 1) f.style.display = 'none'; return; }
  miss = 0;
  const z = Math.min(b.clientWidth / v.videoWidth, b.clientHeight / v.videoHeight), W = v.videoWidth * z, H = v.videoHeight * z;
  f.firstChild.setAttribute('points', p.q.map(([x, y]) => ((b.clientWidth - W) / 2 + x * W) + ',' + ((b.clientHeight - H) / 2 + y * H)).join(' '));
  f.style.display = '';
  guide(Math.max(p.w, p.h) < .4 ? 'もう少し近づけてください\n字がきれいに写ります' : 'レシートを見つけました\n赤いボタンを押す');
}
(function looks() {
  const t = performance.now();
  try { look(); } catch (error) { /* 枠が出なくても撮れる */ }
  setTimeout(looks, Math.max(220, (performance.now() - t) * 1.3));
})();
// 静止画が、画面で見えていた向きと違う端末がある（iPadの横向きで、横倒しの写真が返った）。
// 4つの向きのうち、画面の写しにいちばん似た向きへ回す
function turnLike(photo, seen) {
  const N = 128, small = (from, turn) => {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const pen = c.getContext('2d', { willReadFrequently: true });
    pen.translate(N / 2, N / 2); pen.rotate(turn * Math.PI / 2); pen.drawImage(from, -N / 2, -N / 2, N, N);
    const d = pen.getImageData(0, 0, N, N).data, g = [];
    for (let i = 0; i < d.length; i += 4) g.push(d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1);
    const mean = g.reduce((a, b) => a + b) / g.length, size = Math.hypot(...g.map(v => v - mean)) || 1;
    return g.map(v => (v - mean) / size);
  };
  const base = small(seen, 0), across = (photo.width > photo.height) !== (seen.width > seen.height);
  const score = turn => small(photo, turn).reduce((a, v, i) => a + v * base[i], 0);
  // 縦と横が違えば90度か270度。同じなら、逆さの方が似ている時だけ回す
  const turn = across ? (score(1) >= score(3) ? 1 : 3) : score(2) > score(0) + .02 ? 2 : 0;
  if (!turn) return photo;
  const out = document.createElement('canvas');
  out.width = turn % 2 ? photo.height : photo.width; out.height = turn % 2 ? photo.width : photo.height;
  const pen = out.getContext('2d', { willReadFrequently: true });
  pen.translate(out.width / 2, out.height / 2); pen.rotate(turn * Math.PI / 2); pen.drawImage(photo, -photo.width / 2, -photo.height / 2);
  log('写真の向きを直した（' + turn * 90 + '度）');
  return out;
}
// 静止画の方が細かい端末ではそちらを使う。同じ大きさなら、向きが確かな画面の写しを使う
async function snap() {
  const v = $('l-v'), copy = document.createElement('canvas');
  copy.width = v.videoWidth; copy.height = v.videoHeight;
  copy.getContext('2d').drawImage(v, 0, 0);
  if (window.ImageCapture) {
    try {
      const photo = await Promise.race([new ImageCapture(live.getVideoTracks()[0]).takePhoto(), new Promise((_, stop) => setTimeout(stop, 1500))]);
      if (photo?.size) {
        const whole = await toCanvas(photo, 2600);
        if (Math.max(whole.width, whole.height) > Math.max(copy.width, copy.height) * 1.05) return turnLike(whole, copy);
      }
    } catch (error) { /* 画面の写しを使う */ }
  }
  return copy;
}
$('l-go').onclick = async () => {
  if (!live || !$('l-v').videoWidth || shooting) return;
  shooting = true; $('l-go').disabled = $('l-x').disabled = true; guide('そのまま動かさないで…');
  const photo = await snap();
  shooting = false; $('l-x').disabled = false;
  closeCamera();
  startJob(photo, { cameraS });
};
$('l-x').onclick = closeCamera;
$('l-own').onclick = () => $('file').click();
$('file').onchange = () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (file) { closeCamera(); startJob(file, { cameraS: '本体' }); }
};
$('sample').onclick = () => {
  lastLogin = '';
  if (!alive()) openLogin();
  startJob(sampleReceipt(), { practice: true });
};
$('share').onclick = () => work('LiSAに見せる', async () => {
  const mail = $('mail').value.trim();
  if (!$('mail').checkValidity() || !mail) throw new Error('メールを入れてください');
  store.set(longBox, 'mail', mail);
  const { folder } = await places();
  await call('共有の所', DRIVE + '/' + folder + '/permissions?sendNotificationEmail=false', send({ type: 'user', role: 'writer', emailAddress: mail }));
  log('「' + FOLDER + '」だけを共有した', 'ok');
});
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(lines.map(line => line.t).join('\n')); log('記録を写しました'); }
  catch (error) { log('写せませんでした。画面の写真を撮ってください。', 'ng'); }
};
$('clear').onclick = () => { lines = []; store.set(longBox, 'account', null); log('記録と、覚えたメールを消した'); };

$('mail').value = store.get(longBox, 'mail') || '';
drawLog();
log('開いた（2の6・' + device + '・' + (app ? 'ホーム画面から' : 'ブラウザ') + '）' + (alive() ? '：ログインは残っていた' : '：ログインが要る'));
comeBack();
if (CLIENT_ID) loadHelper(); else log('グーグルの登録がまだです。登録が済むと、ログインを押せます。');
drawState();
setInterval(drawState, 20000);

// 端末が古いページを覚えていることがある（10分ほど）。開いた時に今の版を見に行き、違えば開き直す。
// 直す時は index.html の「ban」と、3つの「?v=」を同じ番号に上げること
(async () => {
  try {
    const mine = document.querySelector('meta[name=ban]').content;
    const page = await (await fetch(HERE + '?look=' + Date.now(), { cache: 'no-store' })).text();
    const now = /name="ban" content="([\w-]+)"/.exec(page)?.[1];
    if (!now || now === mine || store.get(shortBox, 'moved') === now) return;
    if (login || job || !$('live').hidden) return; // もう使い始めていたら、次に開いた時にする
    store.set(shortBox, 'moved', now);
    location.replace(HERE + '?v=' + now);
  } catch (error) { /* 電波がなければ、今の版のまま使う */ }
})();
