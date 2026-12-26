// 「直接」に変えると、入口からそのままアプリへ移る。
const opening = { uketsuke: '埋め込み', zaiko: '埋め込み', hanei: '直接', kinko: '埋め込み' };  // 反映係は直接開く。金庫は12/26から埋め込み（上の帯を消すため）
const kinkoUrl = 'https://script.google.com/a/macros/resign-co.com/s/AKfycbz6gqixfiY-SdmP3r40soFOjdtkroOuHBhCZyOSbm6K-XpvMQdCeYx-z5XJVEMGU4ug/exec';

// iPhone・iPad では埋め込むと真っ白になる（12/26 iPhoneで確認。中でGoogleのログインが効かないためと見ている）。受付と金庫は「直接」にする。
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
if (iphone) opening.uketsuke = opening.kinko = '直接';

function start() {
  const app = document.body.dataset.app;
  const query = new URLSearchParams(location.search);
  const link = document.querySelector('a');
  const target = new URL(link.href);
  if (app === 'uketsuke') {
    const go = query.get('go');
    if (go === 'kinko') {
      location.replace(kinkoUrl);
      return;
    }
    if (go) target.searchParams.set('go', go);
  } else {
    const id = query.get('u');
    if (/^[a-f0-9]{10}$/.test(id)) target.searchParams.set('u', id);
    if (query.get('b') === '1') target.searchParams.set('b', '1');
    // 伝票・注文書のQR（合言葉）。複数アカウントのChromeでも開けるよう、入口を通して埋め込む。
    const t = query.get('t');
    if (/^[a-f0-9]{40}$/.test(t)) target.searchParams.set('t', t);
  }

  // 第36弾その91：スタッフ用だけ、押された時刻を tap で渡す（白い画面の秒数を測るため）。お客様の入口には付けない。
  // 「直接開く」の道には付けない（後で押されると、待った時間まで数えてしまうため）。
  const open = new URL(target.href);
  if (app === 'uketsuke') open.searchParams.set('tap', String(Date.now()));
  if (opening[app] === '直接') {
    // ホーム画面のアイコンから開いた時だけ移る。Chromeのタブで開いた時は、ここに留まってホーム画面に追加できるようにする。
    const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (installed) {
      location.replace(open.href);
      return;
    }
    link.href = target.href;
    const panel = document.querySelector('details');
    panel.open = true;
    panel.querySelector('summary').textContent = iphone ? 'Safariの「共有」→「ホーム画面に追加」→「追加」' : '右上の「︙」→「ホーム画面に追加」→「インストール」';
    document.querySelector('button').onclick = () => { panel.hidden = true; };
    return;
  }
  // Google側のログイン画面は外から判定できないため、同じ行き先を直接開く道も残す。
  link.href = target.href;
  const frame = document.createElement('iframe');
  frame.title = document.title;
  frame.allow = 'camera; clipboard-write; web-share';
  frame.referrerPolicy = 'no-referrer';
  frame.src = open.href;
  document.body.prepend(frame);
  document.querySelector('button').onclick = () => { document.querySelector('details').hidden = true; };
  const panel = document.querySelector('details');
  if (app === 'uketsuke' || app === 'kinko') {
    // 中が出ていれば邪魔なので、4秒で案内を隠す（出ない時はアプリを開き直すとまた出る）。
    setTimeout(() => { if (panel && !panel.open) panel.hidden = true; }, 4000);
  } else {
    // お客様の入口：ふだんは何も出さない。8秒たっても中が読み込めない時だけ「うまく表示されない時」を出す。
    let loaded = false;
    frame.addEventListener('load', () => { loaded = true; });
    setTimeout(() => { if (panel && !loaded) panel.hidden = false; }, 8000);
  }
}

start();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('../sw.js', { scope: './' }).catch(() => {});
}
