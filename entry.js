// 「直接」に変えると、入口からそのままアプリへ移る。
const opening = { uketsuke: '埋め込み', zaiko: '埋め込み' };
const kinkoUrl = 'https://script.google.com/a/macros/resign-co.com/s/AKfycbz6gqixfiY-SdmP3r40soFOjdtkroOuHBhCZyOSbm6K-XpvMQdCeYx-z5XJVEMGU4ug/exec';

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

  if (opening[app] === '直接') {
    location.replace(target.href);
    return;
  }
  // Google側のログイン画面は外から判定できないため、同じ行き先を直接開く道も残す。
  link.href = target.href;
  const frame = document.createElement('iframe');
  frame.title = document.title;
  frame.allow = 'camera; clipboard-write';
  frame.referrerPolicy = 'no-referrer';
  frame.src = target.href;
  document.body.prepend(frame);
  document.querySelector('button').onclick = () => { document.querySelector('details').hidden = true; };
  // 中が出ていれば邪魔なので、4秒で案内を隠す（出ない時はアプリを開き直すとまた出る）。
  setTimeout(() => { const d = document.querySelector('details'); if (d && !d.open) d.hidden = true; }, 4000);
}

start();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('../sw.js', { scope: './' }).catch(() => {});
}
