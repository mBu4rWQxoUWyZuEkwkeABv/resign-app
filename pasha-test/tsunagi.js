'use strict';
// お店のグーグルへ、サーバーなしで直接つながるかを確かめるための試し。本物のパシャ帳ではない。
// 下の番号は公開してよい物（秘密の鍵ではない）。グーグルの登録の後に入れる。
const CLIENT_ID = '513558553436-e7f7uhr9rnb4tv32nkmu145pqnf1qetu.apps.googleusercontent.com';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const HERE = location.origin + location.pathname.replace(/index\.html$/, '');
const FOLDER = 'パシャ帳_つなぎの試し', SHEET = 'パシャ帳_つなぎの試し_表';
const HEAD = ['日時', '端末', '開き方', 'ログインの方法', '写真', '読めた文字（始めの200字）', '入れる秒', '読む秒', '表の秒', '番号', 'LiSAの記入'];
const $ = id => document.getElementById(id);

const store = {
  get(box, key) { try { return JSON.parse(box().getItem('pasha-test-' + key)); } catch (e) { return null; } },
  set(box, key, value) { try { box().setItem('pasha-test-' + key, JSON.stringify(value)); } catch (e) { /* 残せなくても試しは続ける */ } }
};
const longBox = () => localStorage, shortBox = () => sessionStorage;

const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const device = (/iPhone|iPad/.exec(navigator.userAgent) || /Android/.exec(navigator.userAgent) || ['パソコンなど'])[0];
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
function drawState() {
  $('who').textContent = device + '・' + (app ? 'ホーム画面から' : 'ブラウザ') + '・' +
    (alive() ? 'ログイン中（あと' + Math.floor((token.until - Date.now()) / 60000) + '分）' : 'ログインしていません');
  $('shot').disabled = $('sample').disabled = $('share').disabled = busy || !alive();
  $('inA').disabled = $('inB').disabled = busy || !CLIENT_ID;
}
function keep(answer, how) {
  if (!String(answer.scope || '').split(' ').includes(SCOPE)) {
    log('ドライブの許可のチェックが入っていません。もう一度ログインして、チェックを入れてください。', 'ng');
    return;
  }
  token = { value: answer.access_token, until: Date.now() + Number(answer.expires_in) * 1000, how };
  store.set(shortBox, 'token', token);
  log('ログインできた（' + how + '、' + Math.round(answer.expires_in / 60) + '分もつ）', 'ok');
  drawState();
}

// やり方A：グーグルの部品で、小さい窓を出す
let helper = null;
function loadHelper() {
  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  script.onload = () => {
    helper = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: SCOPE, prompt: '',
      callback: answer => answer.error ? log('小さい窓：' + answer.error, 'ng') : keep(answer, '小さい窓'),
      error_callback: error => log('小さい窓が使えない：' + (error.type || error.message), 'ng')
    });
  };
  script.onerror = () => log('グーグルの部品を読めませんでした。「画面ごと」を試してください。', 'ng');
  document.head.append(script);
}
$('inA').onclick = () => {
  if (!helper) { log('まだ準備中です。少し待って、もう一度押してください。', 'ng'); return; }
  log('小さい窓を開く');
  helper.requestAccessToken();
};
// やり方B：この画面ごとグーグルへ移り、同じ住所へ戻る
$('inB').onclick = () => {
  const state = crypto.randomUUID();
  store.set(longBox, 'state', { state, at: Date.now() });
  log('画面ごとグーグルへ移る');
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: CLIENT_ID, redirect_uri: HERE, response_type: 'token', scope: SCOPE, state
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
  const top = await (await call('表の見出し', cell(sheet.id) + 'A1:K1')).json();
  if (!top.values) await call('表の見出し', cell(sheet.id) + 'A1:K1?valueInputOption=RAW', send({ values: [HEAD] }, 'PUT'));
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
async function shrink(file) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, stop) => canvas.toBlob(blob => blob ? done(blob) : stop(new Error('写真を開けませんでした')), 'image/jpeg', .88));
}
function sampleReceipt() {
  const canvas = document.createElement('canvas');
  canvas.width = 900; canvas.height = 1200;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, 900, 1200);
  pen.fillStyle = '#111'; pen.font = '48px sans-serif';
  ['見本商店（練習）', '領収書', '2026年12月26日', '部品　　　¥1,000', '消費税10%　¥100', '合計　¥1,100', 'お預り　¥1,100', 'お釣り　¥0']
    .forEach((text, i) => pen.fillText(text, 80, 140 + i * 120));
  return new Promise(done => canvas.toBlob(done, 'image/jpeg', .9));
}
async function work(name, job) {
  if (busy) return;
  busy = true; drawState();
  try { await job(); } catch (error) { log(name + '：' + error.message, 'ng'); }
  busy = false; drawState();
}
async function putIn(blob, practice) {
  const seconds = from => Number(((performance.now() - from) / 1000).toFixed(1));
  const at = new Date(), id = crypto.randomUUID().slice(0, 8);
  const { folder, sheet } = await places();
  let from = performance.now();
  const name = at.toLocaleString('sv-SE').replace(/:/g, '-') + (practice ? '_見本' : '') + '.jpg';
  const photo = await upload('写真を入れる所', { name, parents: [folder] }, blob);
  const putS = seconds(from);
  log('写真をドライブに入れた（' + putS + '秒）', 'ok');

  // 文字の読み取り：一時的にグーグルドキュメントへ変えて読み、すぐ消す
  from = performance.now();
  let text = '', readS = '失敗';
  try {
    const doc = await upload('読み取りの所', { name: '読み取り中_自動で消えます', parents: [folder], mimeType: 'application/vnd.google-apps.document' }, blob, { ocrLanguage: 'ja' });
    try {
      text = (await (await call('読み取りの所', DRIVE + '/' + doc + '/export?mimeType=text%2Fplain')).text()).replace(/^[\s_\uFEFF]+/, '').trim();
    } finally {
      await call('一時の物を消す所', DRIVE + '/' + doc, { method: 'DELETE' });
    }
    readS = seconds(from);
    log(text ? '字を読めた（' + readS + '秒）：' + text.replace(/\s+/g, ' ').slice(0, 60) : '読み取りは動いたが、字は0（' + readS + '秒）', text ? 'ok' : 'ng');
  } catch (error) { log(error.message, 'ng'); }

  // 番号で同じ行を探せるよう、最後に番号を付ける。何回送られても同じ行に書く
  from = performance.now();
  const used = await (await call('表の所', cell(sheet) + 'A:A')).json();
  const row = (used.values || [[]]).length + 1;
  const line = [at.toLocaleString('sv-SE'), device, app ? 'ホーム画面' : 'ブラウザ', token.how, 'https://drive.google.com/file/d/' + photo + '/view', text.slice(0, 200), putS, readS, '', id];
  const range = 'A' + row + ':J' + row;
  await call('表の所', cell(sheet) + range + '?valueInputOption=RAW', send({ values: [line] }, 'PUT'));
  const check = await (await call('表の所', cell(sheet) + 'J' + row)).json();
  if ((check.values || [[]])[0][0] !== id) throw new Error('表に書いた行が見つかりません');
  const rowS = seconds(from);
  await call('表の所', cell(sheet) + 'I' + row + '?valueInputOption=RAW', send({ values: [[rowS]] }, 'PUT'));
  log('表の' + row + '行目に書いた（' + rowS + '秒）', 'ok');
}
$('shot').onclick = () => $('file').click();
$('file').onchange = () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (file) work('撮って入れる', async () => putIn(await shrink(file), false));
};
$('sample').onclick = () => work('見本', async () => putIn(await sampleReceipt(), true));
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
$('clear').onclick = () => { lines = []; store.set(longBox, 'log', lines); drawLog(); };

$('mail').value = store.get(longBox, 'mail') || '';
drawLog();
log('開いた（' + device + '・' + (app ? 'ホーム画面から' : 'ブラウザ') + '）' + (alive() ? '：ログインは残っていた' : '：ログインが要る'));
comeBack();
if (CLIENT_ID) loadHelper(); else log('グーグルの登録がまだです。登録が済むと、ログインを押せます。');
drawState();
setInterval(drawState, 20000);
