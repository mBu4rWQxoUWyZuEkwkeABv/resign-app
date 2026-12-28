'use strict';
// 字の並びから、AIなしの決まりだけで金額・日付・支払い・店を拾う。元は試し版（版 1798261112-d668）とつなぎの試し2の6
// グーグルの文字読み取り（AIなし）。文字の並びから、決まりだけで金額・日付・支払いを拾う
const pick=raw=>{const s=String(raw).normalize('NFC').replace(/￥/g,'¥').replace(/(\d)([,.]) (\d{3})/g,'$1$2$3'),near=(x,t)=>Math.abs(x*10/110-t)<=1.01||Math.abs(x*8/108-t)<=1.01;
  const c=new Map();for(const m of s.matchAll(/(?:[¥$]|\\#)\s*(\d{1,3}(?:[,.]\s?\d{3})+|\d+)|(?<![\d,.-])(\d{1,3}(?:,\d{3})+)(?!\d)|(?<![\d,.])(\d+)円/g)){const v=+(m[1]||m[2]||m[3]).replace(/\D/g,'');if(v<1e8)c.set(v,(c.get(v)||0)+1)}
  // 手書きの「¥」は7と読まれやすい。頭の7を取ると消費税と計算が合う数字があれば、それを候補に足す（印のない数字も、合う時だけ）
  const seven=new Set(),T0=[...c.keys()].filter(t=>t>=5);for(const m of s.matchAll(/(?<![\d,.\-〒T])(\d{1,3}(?:[,.]\d{3})+|\d{3,7})(?![\d\-])/g)){const t=m[1].replace(/\D/g,''),v=+t;for(const [x,cut] of [[v,0],[t[0]==='7'&&t.length>3&&t[1]!=='0'?+t.slice(1):0,1]]){if(x<50||!T0.some(k=>k!==x&&k<x/5&&near(x,k)))continue;if(cut&&T0.some(k=>k!==v&&k<v/5&&near(v,k)))continue;if(cut)seven.add(x);else if(c.has(x))continue;c.set(x,(c.get(x)||0)+1)}}
  const ks=[...c.keys()],dep=/預/.test(s)&&/釣|つり/.test(s);let top=null;
  for(const x of ks){if(x<=0)continue;let e=[];if(c.get(x)>=2)e.push('くり返し');if(seven.has(x))e.push('¥を7と読んだ');if(ks.some(t=>t>0&&t!==x&&near(x,t)))e.push('消費税');
    if(dep&&ks.some(p=>p>x&&ks.some(q=>q>0&&p-q===x&&(q!==x||c.get(x)>=2))))e.push('おつり');
    if(new RegExp('合\\s*計\\s*(?:\\d\\s+)?[¥$]\\s*'+x.toLocaleString('en-US')+'(?!\\d)').test(s))e.push('合計の隣');
    if(ks.some(t=>t>x&&near(t,x)))e=[];
    const k=e.length?x:c.get(x);if(!top||e.length>top.e.length||(e.length===top.e.length&&(k>top.k||(k===top.k&&x>top.x))))top={x,k,e}}
  let total=top?.x||0;if(!top){const m=s.match(/金額\s*(\d{3,7})(?!\d)/);total=m?+m[1]:0}
  let date='';const ds=s.replace(/20\d\d年\d+月\d+日\s*\\?[~〜～]\s*20\d\d年\d+月\d+日/g,'');
  for(const p of [/取扱日時\s*:?\s*(20\d\d)年\s*(\d+)月\s*(\d+)日/,/(20\d\d)年\s*(\d+)月\s*(\d+)日/,/(20\d\d)[-\/](\d\d?)[-\/](\d\d?)/,/(?:令和|R)\s*(\d+)\s*年\s*(\d+)月\s*(\d+)日/,/(?<!\d)(\d)年\s*(\d+)月\s*(\d+)日/,/(?<!\d)(20\d\d) (\d\d)(\d\d) \d\d:\d\d/]){const m=ds.match(p);if(m&&+m[2]>=1&&+m[2]<=12&&+m[3]>=1&&+m[3]<=31){date=(+m[1]<100?+m[1]+2018:+m[1])+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');break}}
  const form=/手\s*形|小\s*切\s*手/.test(s),pay=form&&!/PayPay/i.test(s)?'不明':/PayPay|電子マネー|QR決済/i.test(s)?'ペイペイなど':/口座振替用/.test(s)?'口座振替':/クレジット/.test(s)?'カード':/預/.test(s)?'現金':'不明';
  const no=(s.match(/T\s?(\d{13})(?!\d)/)||s.match(/登.番号\s*:?\s*(\d{13})(?!\d)/)||[])[1]||(s.match(/(?<!\d)0\d{1,3}[-(（ ]{1,2}\d{1,4}[-)） ]{1,2}\d{4}(?!\d)/)||[''])[0].replace(/\D/g,'');
  return{total,n:top?.e.length||0,by:top?.e||[],date,pay,no}};

// 読んだ文字から、欄に入れてよい金額・日付だけを決める。自信のない金額は 0（空ける）にして、why に理由を入れる
const judge = raw => {
  const text = String(raw || ''), g = pick(text);
  // 手書きは「8年12／月／16／日」のように、数字と年月日が別の行に分かれて読まれる。日付を探す時だけ、つなげて見る
  const joined = text.replace(/(\d)\s+(?=[年月日])/g, '$1').replace(/([年月])\s+(?=\d)/g, '$1');
  let date = g.date || pick(joined).date;
  // 「令和8年」の令和が数字に化けて「248年」になることがある。最後の1字が、今年か去年の令和の年の時だけ使う
  if (!date) {
    const m = joined.match(/\d*(\d)年(\d{1,2})月(\d{1,2})日/), now = new Date().getFullYear();
    const year = m && [now, now - 1].find(y => (y - 2018) % 10 === +m[1]);
    if (year && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) date = year + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  }
  // 印刷の「年・月・日」が薄くて読まれず、「令和 8 12 16」と数字だけ残ったり、「今和8~12月16日」になることがある（2026-12-28 iPad）。
  // 「和」か「入金日」のすぐ後に3つ並び、年が今年か去年で、今日より先でない時だけ使う。確かめてもらうため loose を付ける
  let loose = false;
  if (!date) {
    const m = text.match(/(?:[令冷合今全]\s*和|入金日\S?)[\s・.]*(\d{1,2})[\s年月日・.\/,|~〜～ー-]{1,5}(\d{1,2})[\s年月日・.\/,|~〜～ー-]{1,5}(\d{1,2})(?![\d月,%])/), t = new Date();
    const year = m && [t.getFullYear(), t.getFullYear() - 1].find(y => y - 2018 === +m[1]), d = year && new Date(year, m[2] - 1, +m[3]);
    if (d && d.getMonth() === m[2] - 1 && d.getDate() === +m[3] && d <= t) { date = year + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0'); loose = true; }
  }
  const seven = g.by.includes('¥を7と読んだ');
  // 手書きの領収書によくある決まり文句があり、レジの印字（合計・お釣り・小計）がない物は、手書きとみなす
  const hand = /但|上記.{0,10}(正に|領収|領取|受)/.test(text) && !/合\s*計|小\s*計|釣|つり/.test(text);
  // 「領取証(控)」のような読み違いでも気づく。「お客様控え」は含めない
  const hikae = /[領頷].{0,3}[証證書][^\n]{0,3}[(（\[【]\s*控/.test(text) || /[領頷].{0,3}[証證書]\s*控/.test(text);
  let why = '';
  if (!text) why = '字を読めませんでした';
  else if (!g.total) why = '金額が見つかりません';
  else if (hand) why = '手書きのようです';
  else if (hikae) why = '控えのようです';
  else if (seven) why = '¥を7と読んだかもしれません';
  else if (g.n < 2) why = '金額に自信がありません';
  return { total: why ? 0 : g.total, date, read: g.total, by: g.by.join('・'), why, hikae, hand, loose };
};

// 店を決めるための番号。登録番号（T＋13桁）と電話番号を全部拾う
const numbers = raw => {
  const s = String(raw || '').normalize('NFKC').replace(/(\d)[‐‑–—−ー](?=\d)/g, '$1-'), out = new Set();
  for (const m of s.matchAll(/(?<!\d)0\d{1,3}[-( ]{1,2}\d{1,4}[-) ]{1,2}\d{3,4}(?!\d)/g)) { const n = m[0].replace(/\D/g, ''); if (n.length === 10 || n.length === 11) out.add(n); }
  for (const m of s.matchAll(/(?:T\s?|登.番号\s*:?\s*T?\s?)(\d{13})(?!\d)/g)) out.add('T' + m[1]);
  return [...out].slice(0, 6);
};
// 初めての店の名前の下書き。会社の名前らしい行だけを使い、自信のない物は空ける
const shopLine = raw => {
  // 「連絡先：今治国分郵便局」のように、店と書いてある物をいちばん先に使う
  const said = String(raw || '').normalize('NFKC').match(/(?:連絡先|取扱店|店舗名|店名|発行元|発行者|発行店)\s*:\s*(\S{3,24}?)(?=\s|TEL|電話|$)/i);
  if (said && !/TEL|電話|\d{3}|様/i.test(said[1])) return said[1];
  const lines = String(raw || '').split('\n').map(l => l.trim());
  for (const [i, line] of lines.slice(0, 25).entries()) {
    if (/^[様樣]/.test(lines[i + 1] || '')) continue; // 次の行が「様」なら、店ではなく宛名
    const t = line.normalize('NFKC').replace(/\s+/g, ' ').trim();
    if (t.length < 4 || t.length > 30 || /様|御中|殿|但|領収|登録|印紙|番号|\d{5}/.test(t)) continue;
    if (/株式会社|有限会社|合同会社|\(株\)|\(有\)|(店|商店|商会|モータース|サイクル|センター|郵便局|給油所|SS|工場)$/.test(t)) return t;
  }
  return '';
};
