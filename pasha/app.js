'use strict';
// パシャ帳の画面と動き。土台（端末の中の控え・ログイン・ドライブ）は tsunagi.js、枠と切り抜きは kamera.js、字の決まりは yomu.js。
// もとは試し版（版 1798261112-d668）。Claude を通らずに、お店のグーグルだけで動く
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),yen=n=>(+n||0).toLocaleString('ja-JP')+'円';
const K=['仕入','外注工賃','消耗品費','車両費','荷造運賃','通信費','水道光熱費','旅費交通費','接待交際費','広告宣伝費','修繕費','損害保険料','租税公課','地代家賃','福利厚生費','雑費'];
const PAY=['現金','カード','ペイペイなど','口座振替','不明'];
// はじめから入っている標準の対応表。直した分だけ rules に残し、ドライブの「店と科目」の表にも入れる
const BASE={'郵便局':'通信費','コーナン':'消耗品費','ダイソー':'消耗品費','ダイキ':'消耗品費','四国電力':'水道光熱費','エネオス':'車両費','ENEOS':'車両費','ヤマト運輸':'荷造運賃','佐川急便':'荷造運賃','NTT':'通信費'};
const S={tab:'home',m:'',q:'',items:new Map(),rules:new Map(),open:null,pay:'',t0:0,local:new Map(),bl:new Map(),orig:new Map(),busy:new Set(),wait:{}};
const now=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
S.m=now().slice(0,7);
let db=null,ready;S.bads=new Map();
const say=t=>{$('note').textContent=t;$('note').hidden=!t};
const norm=s=>String(s||'').normalize('NFKC').toUpperCase().replace(/[\s・\-ー()（）株式会社有限]/g,'');
const rules=()=>{const o={...BASE};for(const r of S.rules.values())r.off?delete o[r.name]:o[r.name]=r.kamoku;return o};
S.cands=()=>new Set([...S.rules.values()].filter(r=>r.kamoku==='未定'&&!r.off).map(r=>r.name));
const find=s=>{const n=norm(s);if(!n)return null;let b=null;for(const [k,v] of Object.entries(rules()))if(norm(k)===n)return[k,v];for(const [k,v] of Object.entries(rules())){const x=norm(k);if(x&&(n.includes(x)||(n.length>2&&x.includes(n)))&&(!b||x.length>norm(b[0]).length))b=[k,v]}return b};

/* 音：まるいピロンの、もっと低い */
const SR=44100,mk=()=>{const n=Math.floor(SR*.8),o=new Float32Array(n),A=290.4*.67,B=435.1*.67;
  const tone=(at,f,dec,g,att=.014)=>{for(let i=Math.floor(at*SR);i<n;i++){const t=i/SR-at;o[i]+=g*Math.min(1,t/att)*Math.exp(-t/dec)*Math.sin(2*Math.PI*f*t)}};
  for(const [t,f] of [[0,A],[.12,B]]){tone(t,f,.17,.6);tone(t,f*2,.09,.2);tone(t,f*3,.05,.06)}
  let p=0;for(const v of o)p=Math.max(p,Math.abs(v));
  const b=new ArrayBuffer(44+n*2),d=new DataView(b),w=(q,t)=>[...t].forEach((c,i)=>d.setUint8(q+i,c.charCodeAt(0)));
  w(0,'RIFF');d.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,SR,true);d.setUint32(28,SR*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);w(36,'data');d.setUint32(40,n*2,true);
  for(let i=0;i<n;i++)d.setInt16(44+i*2,o[i]*.85/p*Math.min(1,(n-i)/(SR*.02))*32767,true);return new Blob([b],{type:'audio/wav'})};
const buzz=()=>{const n=SR*.5|0,b=new ArrayBuffer(44+n*2),d=new DataView(b),w=(q,t)=>[...t].forEach((c,i)=>d.setUint8(q+i,c.charCodeAt(0)));w(0,'RIFF');d.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,SR,true);d.setUint32(28,SR*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);w(36,'data');d.setUint32(40,n*2,true);for(let i=0;i<n;i++){const t=i/SR%.25,g=t<.17?Math.min(1,t/.01,(.17-t)/.02):0;d.setInt16(44+i*2,g*.5*32767*(Math.sin(2*Math.PI*170*t)+.4*Math.sin(2*Math.PI*510*t))/1.4,true)}return new Blob([b],{type:'audio/wav'})};
const au=new Audio(URL.createObjectURL(mk())),ng=new Audio(URL.createObjectURL(buzz()));let primed=false,sound=true;try{sound=localStorage.getItem('pasha-sound')!=='0'}catch{}
const drawSnd=()=>{$('snd').textContent=sound?'音あり':'音なし';$('snd').setAttribute('aria-pressed',sound)};drawSnd();
// iPhone は、指で押した時に一度鳴らしておかないと後から鳴らせない
addEventListener('click',()=>{if(primed)return;primed=true;ng.muted=true;ng.play().then(()=>{ng.pause();ng.currentTime=0;ng.muted=false}).catch(()=>{ng.muted=false});au.muted=true;au.play().then(()=>{au.pause();au.currentTime=0;au.muted=false}).catch(()=>{primed=false;au.muted=false})},true);
const boo=()=>{if(!sound)return;ng.muted=false;ng.currentTime=0;ng.play().catch(()=>{})};
const piron=()=>{if(!sound)return;au.muted=false;au.currentTime=0;au.play().catch(()=>{})};
// 選んだ色と名前の見本。最初の画面をそのまま写して、小さく見せる（押せない）
const prev=()=>{if($('more').hidden)return;const b=$('pv'),f=b.firstChild,c=$('v-home').cloneNode(true),w=innerWidth,h=Math.max(innerHeight,560);c.hidden=false;c.querySelectorAll('input').forEach(i=>i.remove());f.replaceChildren(c);f.style.width=w+'px';f.style.height=h+'px';
  const k=Math.min((b.clientHeight-8)/h,b.clientWidth/w);f.style.transform=`translate(${-w*k/2}px,4px) scale(${k})`};
const more=o=>{$('more').hidden=!o;if(o){drawAcc();$('see-t').textContent='';prev();$('more').scrollTop=0;$('more-x').focus({preventScroll:true})}};$('more-b').onclick=()=>more(true);$('more-x').onclick=()=>more(false);
$('snd').onclick=()=>{sound=!sound;try{localStorage.setItem('pasha-sound',sound?'1':'0')}catch{}drawSnd();if(sound)setTimeout(piron,150)};

/* 保存（1件ずつ順番に書く） */
const chain={};
const put=(id,p)=>{const it={...S.items.get(id),...p};S.items.set(id,it);draw();if(!db||S.busy.has(id))return Promise.resolve();S.wait[id]=(S.wait[id]||0)+1;return chain[id]=(chain[id]||Promise.resolve()).then(()=>S.items.has(id)&&db.doc('receipts/'+id).set(S.items.get(id))).catch(()=>say('保存できませんでした。電波を確かめて、もう一度押してください。')).finally(()=>{S.wait[id]--})};
// 店と科目の1行：name 店、kamoku 科目（決まっていなければ「未定」）、memo いつもの中身、nos 番号、off 消した、dirty まだ表に入れていない（all 全部・nos 番号だけ）
const ruleId=name=>{let h=5381;for(const c of name)h=(h*33^c.codePointAt(0))>>>0;return'r'+h.toString(36)+name.length};
const keepRule=async(id,r)=>{S.rules.set(id,r);if(!r.off&&r.kamoku!=='未定')for(const [i,x] of S.items)if(x.cand&&x.st==='done'&&find(x.store)?.[0]===r.name)put(i,{kamoku:r.kamoku,cand:false,...(!x.memo&&r.memo?{memo:r.memo}:{})});draw();if(db)await db.doc('rules/'+id).set(r)};
const putRule=(name,kamoku,off=false)=>{name=name.trim().slice(0,60);if(!name)return;const id=ruleId(name),r=S.rules.get(id)||{};keepRule(id,{name,kamoku:kamoku||r.kamoku||'未定',memo:r.memo||'',nos:r.nos||[],off,dirty:'all'}).catch(()=>say('対応表を保存できませんでした。'));kick()};
// 確定した店を覚える。初めての店は、似た店の科目か「未定」で入れておき、後で先生かLiSAが決める
const learn=(name,nos=[])=>{const id=ruleId(name.slice(0,60)),r=S.rules.get(id);if(r&&!r.off){const all=[...new Set([...(r.nos||[]),...nos])].slice(0,12);if(all.length===(r.nos||[]).length)return;keepRule(id,{...r,nos:all,dirty:r.dirty||'nos'}).catch(()=>{});return}
  keepRule(id,{name:name.slice(0,60),kamoku:find(name)?.[1]||'未定',memo:'',nos,off:false,dirty:'all'}).catch(()=>{})};
const src=id=>S.local.get(id)||'';
// 開いた1枚の写真を出す。この端末になければ、お店のドライブから取ってくる
const bring=async id=>{const x=S.items.get(id);if(!x||src(id))return;try{let b=await naka.photo(x.asset),o=await naka.photo(x.orig);
    if(!b&&x.dr?.p&&guguru.alive()){[b,o]=await Promise.all([dora.photo(x.dr.p),x.dr.o?dora.photo(x.dr.o).catch(()=>null):null])}
    if(!b)return;S.local.set(id,URL.createObjectURL(b));if(o)S.orig.set(id,URL.createObjectURL(o));if(!x.th)put(id,{th:await thumb(b)})}catch{}
  if(S.open===id&&src(id)){$('e-img').src=src(id);$('e-img').hidden=false;$('e-o').hidden=!osrc(id);if(S.items.get(id)?.st==='done')$('again')?.remove()}};

// toBlob は画面が忙しいと後回しにされて何秒も待つので、すぐ終わる toDataURL を使う
const jpg=async(c,q)=>{const s=atob(c.toDataURL('image/jpeg',q).split(',')[1]),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Blob([u],{type:'image/jpeg'})};
const thumb=async b=>small(await toCv(b,1200),200).toDataURL('image/jpeg',.6);
const small=(c,max)=>{const k=Math.min(1,max/Math.max(c.width,c.height));if(k===1)return c;const o=document.createElement('canvas');o.width=c.width*k;o.height=c.height*k;o.getContext('2d').drawImage(c,0,0,o.width,o.height);return o};
const toCv=async(f,max)=>{if(f.getContext)return f;const u=URL.createObjectURL(f);try{const im=new Image();im.src=u;await im.decode();const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=im.naturalWidth*k;c.height=im.naturalHeight*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c}finally{URL.revokeObjectURL(u)}};
let line=Promise.resolve(),tidying=0;
// 1枚を受け取る。すぐ返り、残りは裏で順番に進む。onScan はきれいにした絵ができた時
const take=(f,{demo=false,seen=null,onScan,shotMs=0,lq=[]}={})=>{const id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),t0=Date.now();S.items.set(id,{st:'save',at:t0,demo,lq});S.busy.add(id);draw();
  line=line.then(async()=>{let b,o=null,sq=[];tidying=1;
    try{const st=[],mk=()=>st.push(Date.now()-t0);mk();let cv=await toCv(f,2600);if(seen){if(Math.max(cv.width,cv.height)>Math.max(seen.width,seen.height)*1.05)cv=turnLike(cv,seen);else{f=cv=seen;seen=null}}mk();let sc=null;try{const p=seek(cv);mk();if(p){let from=cv;if(!f.getContext&&Math.max(p.w*cv.width,p.h*cv.height)<1500){let big=await toCv(f,4200);if(seen)big=turnLike(big,seen);if(big.width>cv.width*1.2)from=big}mk();sc=tidy(from,p);mk()}sq=sc?.quad||[]}catch{}o=await jpg(small(cv,1800),.8);b=sc?await jpg(sc,.85):o;mk();S.items.has(id)&&(Object.assign(S.items.get(id),{scanT:st,th:await thumb(b)}))}catch{S.items.delete(id);S.busy.delete(id);draw();say('この写真は開けませんでした。撮り直してください。');return}finally{tidying=0}
    if(!S.items.has(id))return;Object.assign(S.items.get(id),{q:sq,scanMs:Date.now()-t0});S.bl.set(id,[b,b===o?null:o]);S.local.set(id,URL.createObjectURL(b));if(b!==o)S.orig.set(id,URL.createObjectURL(o));onScan?.(S.local.get(id));S.items.get(id).st='read';draw();await new Promise(z=>setTimeout(z));
    save(id,b,o,t0,shotMs);read(id,b)});return id};
const save=async(id,b,o,t0,shotMs)=>{const w0=Date.now();await ready;const waitMs=Date.now()-w0;let asset='',orig='';
  if(db)try{[asset,orig]=await Promise.all([naka.keepPhoto(b),b===o?'':naka.keepPhoto(o)])}catch{S.busy.delete(id);await drop(id).catch(()=>{});boo();say('1枚、保存できませんでした。もう一度撮ってください。');if(live)guide('1枚、保存できませんでした。\nもう一度撮ってください');return}
  S.busy.delete(id);if(gone.has(id)){await report(id,{...gone.get(id),asset,orig,shotMs});gone.delete(id);return}if(!S.items.has(id)){for(const a of [asset,orig])if(a)naka.dropPhoto(a).catch(()=>{});return}
  await put(id,{asset,orig,shotMs,waitMs,saveMs:Date.now()-t0});if(S.items.get(id)?.bad)report(id,S.items.get(id))};
// 「うまく撮れてない」の控え。レシートを消しても、写真2枚と枠の形はここに残す（LiSAが週1回見る）
const gone=new Map(),report=async(id,x)=>{if(!db||x.demo)return;const r={at:Date.now(),asset:x.asset||'',orig:x.orig||'',q:x.q||[],lq:x.lq||[],shotMs:x.shotMs||0,ua:navigator.userAgent.slice(0,200),up:false};S.bads.set(id,r);await db.doc('bad/'+id).set(r).catch(()=>say('知らせを保存できませんでした。'));kick()};
const drop=async id=>{const x=S.items.get(id);if(x?.bad&&!x.asset)gone.set(id,x);S.items.delete(id);draw();await chain[id];if(db&&(x?.dr||dv.cur===id)){const t={id,y:x.dr?.y||(x.date||'').slice(0,4),total:x.total||0,at:Date.now()};await db.doc('drive/del_'+id).set(t);dv.del.set('del_'+id,t)}if(db)await db.doc('receipts/'+id).delete();kick();if(x?.bad&&!x.demo&&!S.bads.get(id)?.up)return;for(const a of [x?.asset,x?.orig])if(db&&a)await naka.dropPhoto(a)};
const add=async(files,demo)=>{let fs=[...files];if(fs.length>5){say('1回に入れられるのは5枚まで。最初の5枚を入れました。');fs=fs.slice(0,5)}else say('');fs.forEach(f=>take(f,{demo:!!demo}));if(fs.length)piron()};
/* 読む：グーグルの無料の読み取り＋決まり＋お店ごとの表。AIは使わない */
// 練習の1枚は、グーグルにつながなくても最後まで試せるように、読めた字を決めておく
const DEMO=()=>{const d=new Date();return`みほんホームセンター\n今治みほん店\n${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 10:24\n領 収 書\nパーツクリーナー 3本 ¥1,140\n軍手 10双 ¥598\nウエス 1kg ¥462\n合計 ¥2,200\n（内消費税等10% ¥200）\n現金 お預かり ¥5,000\nお釣り ¥2,800\nこれは練習用の見本です`};
// 店：番号が全部知っている物で、1つの店だけを指す時は確か。ほかは下書きにして、人に確かめてもらう
const shopOf=text=>{const R=[...S.rules.values()].filter(r=>!r.off),hit=new Set();let fresh=0;for(const n of numbers(text)){const h=R.filter(r=>r.nos?.includes(n));if(!h.length)fresh++;if(h.length===1)hit.add(h[0].name)}
  if(hit.size===1&&!fresh)return{store:[...hit][0],sure:true};
  const top=norm(text.split('\n').slice(0,12).join('')),named=R.filter(r=>norm(r.name).length>2&&top.includes(norm(r.name))).sort((a,b)=>norm(b.name).length-norm(a.name).length)[0];
  return named?{store:named.name,sure:true}:{store:shopLine(text)||(hit.size===1?[...hit][0]:''),sure:false}};
const read=async(id,b)=>{await ready;const t=Date.now(),x0=S.items.get(id);if(!x0)return;let text='';
  const ng=(err,again)=>{if(S.items.has(id))put(id,{st:'check',err,again})};
  if(x0.demo)text=DEMO();
  else{const w=guguru.busy();if(w)await w;if(!guguru.alive())return ng('グーグルにログインすると、自動で読みます。','login');
    try{b=b||S.bl.get(id)?.[0]||await naka.photo(S.items.get(id)?.asset);if(!b)return ng('写真を開けませんでした。手で入れてください。');
      const root=await place('root');text=await Promise.race([dora.read(b,root),new Promise((_,no)=>setTimeout(()=>no(stop('net')),45000))])}
    catch(e){return e?.code==='login'?ng('グーグルにログインすると、自動で読みます。','login'):ng(DE[e?.code]&&e.code!=='net'?DE[e.code]:'うまく読めませんでした。電波を確かめて「もう一度読む」か、手で入れてください。','read')}}
  if(!S.items.has(id))return;const j=judge(text),p=pick(text),s=shopOf(text);
  const miss=[!j.total&&'金額',!j.date&&'日付',!s.store&&'店'].filter(Boolean),note=j.why&&!j.hikae?`（${j.why}）`:'';
  const ask=miss.length?[`写真を見て、${miss.join('と')}を入れてください${note}。${j.loose?'日付も、合っているか見てください。':''}`]:j.loose?['日付が合っているか、写真と見比べてください。']:!s.sure?['店の名前が合っているか、確かめてください。']:[];
  put(id,{st:'check',err:'',again:'',total:j.total,date:j.date,pay:p.pay,store:s.store,total8:0,memo:'',kamoku:find(s.store)?.[1]||'',ask,hand:j.hand,hikae:j.hikae,charge:isCg(text),g:{total:j.read,put:j.total,date:j.date,store:s.store,pay:p.pay,n:p.n,by:j.by,why:j.why,nos:x0.demo?[]:numbers(text),text:text.slice(0,1500),ms:Date.now()-t},readMs:Date.now()-t})};
// 後から読み直す時、もう手で入れ始めている1枚には触らない
const reread=id=>{const x=S.items.get(id);if(x?.st!=='check'||!x.again)return;if(S.open===id){const c=cur();if(c.total||c.date||c.store)return}put(id,{st:'read',err:'',again:''});read(id)};

/* ドライブ：確定した後に裏で、写真を月のフォルダへ、中身を年の表へ1行。だめでもこの端末の中には残り、後で送り直せる */
const BOOK='UEsDBBQAAAAIAFWNml1Gx01IlwAAAM0AAAAQAAAAZG9jUHJvcHMvYXBwLnhtbE2PTQvCMBBE/0ro3aS16EFiQdSj6Ml7TDc2kGSXZIX476WCH7cZhvdg9CUjQWYPRdQYUtk2EzNtlCp2gmiKRIJUY3CYo+EiMd8VOuctHNA+IiRWy7ZdK6gMaYRxQV9hM+gdUfDWsMc0nLzNWNCxOFYLQewxkmF/CyCUOBMketYgetnJlVb/4Gy5Qi5z7mX3Hj9dq9+B4QVQSwMEFAAAAAgAVY2aXbwW8Bv2AAAAKwIAABEAAABkb2NQcm9wcy9jb3JlLnhtbM2SQWrDMBBFrxK0t0dWjCnC0aalqwQKDbR0J6RJImpZQppi5/bFbuK0tAfodubz/huY1kRpQsKnFCImcphXo+/6LE3csBNRlADZnNDrXIaI/ei7Q0heUy5DOkLU5l0fEQTnDXgkbTVpmIBFXIhMtdZIk1BTSBe8NQs+fqRuhlkD2KHHnjJUZQVMTY3xPHYt3AATjDD5/DVAuxDn6Z/YeQPskhyzW1LDMJTDes4Jzit43W2f53ML12fSvUG2GrOTdI64Ydfml/X9w/6RKcFFU1SiEM2eC8mFrOq3yfWH303YB+sO7t8Y38layFp8M74KqhZ+/YX6BFBLAwQUAAAACABVjZpdmVycIw8GAACcJwAAEwAAAHhsL3RoZW1lL3RoZW1lMS54bWztWl1zmzgUfc+v0Ghn9m1rMODYaUgn/mp3m7SZxNudPl5jGdQIiRFyEv/7HYHtIMDY7TqbdDd+CEHSOfeeqytdhH367iFm6I7IlAruY/uNhd+dHZ3CiYpITNBDzHh6Aj6OlEpOWq00iEgM6RuREP4Qs7mQMaj0jZBhaybhnvIwZq22ZXVaMVCOEYeY+PjzfE4DgiaaEp8dIbTmHzESE65S3Za1BkzeBJnlIhLn/dmI2a29vsvu02U6YBLdAfPxPeUzcT8hDwojBqkaMOljK/vg1oajZZCcwglTuygLdOPsY9IVCDIP2yadDKcbPnvs9o6HZW/ahjcN8NFoNBjZZetFOAQB4WVBRQp33LX7JQ9KoA1NgycDy7PcWpqqN852ml6/3/d6dTROhcbdTtO1Ou55u47GrdB4DbHpnw8GnToar0LT2U4zPu513FqaToEmYpTfbifRWVtONANyCidzwT40s3Qty+qWst9E6ZbNstssxLngasdKjOGbkGPBlWGdgaIcqWVC5hAQHw8gnkoKjx5kowgUhpT6gnR7n3YLpYGkifLxHwlwXBj76y8P43F7+Da7Os5blP9j6QbH6rur63F+HTj59Xz8tsnIB+BhyUi/N7Q1dnDsWpmR88EoM9L3bG8XWVoi8/rdvsa6Y8/ZhVUlbMfrZ3aPh7nITsca6WvvfOg2cp1LmBa5JjQmKfpE7tG1iIE3ukGm8gehkwioAYVIxOXMMBAjFRmIT0tgjYA+MWfri6R81oh4v/hm6LmJ5ELRJsTHKDYQl0KwvpDN2j9qN4raFzzc4ZdcFAHXAHeNbg1KuTVaJBGJKyvPxETEkHLFgCsICScK6T5xS0gT/iulxvxc0kCKVMwV+kpRH2hzICd0qurRH2gMDJaNvk8iMCJ6+QX1BWs0OCR3JgR4CKzRCGHGLLyHhYK4WRXErAi5ABU1CrlZysCYuFRJ4CFhAo1mJE0bwZ/l0pD0ERjdkVmXbBmbEKnobSPkAoQoQobidhBBnDTrojwqgn5Pb4VggK6EavZPmGtY3wtGge/OqC+UqB/cnP6kYVSfjLpnIc0SWql9uh5Svlc9ZHQqyype6+GLqofnkjbvC+UquBPwH619Q1jwK8Kj19L3WvpeS99LKn07d6TvLHhmccuPkesj4uOpMd51aJxTxm7UkpGL1KyTqWB0NqaMPbbm7Rnf5jybRAMmDVmtWuwpnIQSskYkhfqLqugmgoT42MYlC2Fq+LJpRYlIfWxhs2u7U+Vx+WsuylU+yDNfQ5l8oC7FLB/nWPUDM6FruyV3W9rfrRIcbfpQMpzj55Jh54wH0mF7e+rYMm/fpSNvKaWZfjikHAEPfWx32rk6lAbAyEynaSnJ1+n88nI8jWBGVklu7xdV2zl0dnT/eXIUdPSc59JxiCwvCnH3FVK/Hp46za1daZ5VmpqioWl5bSVhHN37uOe1PYwCSHw8Z6AwCuJk5uNUF1hgIfdxoGR5mdQWof2DXwr9loiWAm/VDdsa9i3lLqNNZKqGkEY5cTaqHF3Ga0LV9lw9JU8bq9ZTq3C69s+qIr+ryXAyn5NA1WZ5oatkOu+p2+/FQhF5E83u0ZQt5DXMfOzmy3FGU+Xj9vpG+thzVyvVrCz1O1P5e4uaDSz/5oQlEazqanf7fpPTVVfExv/yLNRIfmwuxeipYuf8i7Fr2KtfY/e8sVvtHYQTZ1YJRAAxkYD05uBjIVUkQglJRIOxFFzVSZRCIQZKBwAx/Q29jgy5KxXOtT85f8Uso2GkrmmIJA19rCJJyJVaxfv7rNrt2sf6bANbGanskNVY6AglNeGZkjvCJnoz7+hpwihaF6fqvmvgtyRsqdncW6fh+H97FnX3PYse4vBjSHAPeYZzm85whQex3nOpPfDDfHvPaWt7T/gwn4CKkP7j44DKgBFcka+f1yfimgQKbV58IOXj37qrrX3TOPWx3a2q0ra1iZ/lBPyYkjViaqfoZb4eKeTaloNtNdcOIeQJcs2rSbWa9b1fpum2unqRHU7jwltQ3VD5ZZt+App+I4EakjksmEpbq1byoCQM1r+9uUhV6+xow3B29DdQSwMEFAAAAAgAVY2aXW3C4U0FAwAA2QkAABgAAAB4bC93b3Jrc2hlZXRzL3NoZWV0MS54bWyNVttymzAQ/RWNPPVj0AVhEQMzuTRN2qTxxNP2mdiyzQQQFXKd9Os7ErLj2FD8gq7n7GrPrlC0keqlXgmhwWuRl3UMV1pX555Xz1aiSOszWYnytcgXUhWprs+kWnp1pUQ6t6Ai9whCgVekWQmTyM5NVBLJtc6zUkwUqNdFkaq3S5HLTQwx3E48ZcuVNhNeElXpUkyF/lFNlJdE3o5lnhWirDNZAiUWMbzA5492v93wMxObeq8PzEmepXwxg7t5DBE0zKUAb9Mqz6wtoGV1Lxb6SuR5DC8IBOlMZ3/EJC1FDJ+l1rIw6xDUOtUihgsl/4rS2hS5mGnjS3W0uSFxpOaIv52/cHcc49R+f+v5jY3rRIHntBZXMv+VzfUqhhyCuVik61w/yc2tcLFihm8m89p+wabZiwkEs3WtZeHAGIIiK5s2fXUx3gNQ1AEgDkAOAJgdA2r9lot3KHVQegilvVDfQf1DqN/hJnMAduq5AgcITrUwcoDRqQDuAPxUQOgA4QGABF1ioq2a6NAG74LsEuAwA0hXpPA2BfBhDnRDttLjI+07E3MrOT7UvFNCvBW9KQKvqQJbQtepTpNIyQ1QZn8SzUzH1qFNaR3DrDS30VQrmERZnUQ6GQ5IgDgbDwcEYe6PI08nkWfWvJljuOxl8AlmbcirPiQdURKOhwPKQ27agBHOzRgTPzBtMApNi4mPmVsP2yxd91nChDJumShnY/5pOCCUMWRssJCO2jg/956bhYiayDE8og03C9qYbnqZEMLUnpcR2sbwpTeSGFsVKfL9Vh9u+33gVgOK/LBVzbsTGJCLQ8jHJzB+7WUMaWD0J36IWjX61hsXhKzuBHf4cN/LwBjCezlIAuTjNqaH/hz0A98yMR+NP4yJi5sd71mkzOWsnf9QLS0efO/PWBzQRhFGGuYR21eMhQFvY378P/N9Nr14Z6GMWnaC+FFleUru/v/NhWUePQ+pWmZlDXKx0DFEZyMGgWp+9s1Ay8regc1rw3ZXIp0LZTYwCBZS6u3AXIu711zyD1BLAwQUAAAACABVjZpdWuB60asCAABXCwAADQAAAHhsL3N0eWxlcy54bWzdVl1vmzAU/SvIP2AkQUNhAqQOLdKkbarUPuzVBAOW/MFsU5H++uliQpLWt+om7WVBCfY9nHM/LZJbdxLsoWfMRZMUyhakd274FMf22DNJ7Qc9MDVJ0WojqbMftOliOxhGGwskKeLdZpPGknJFylyN8iCdjY56VK4gGxKXeavVxbIj3lDmikoWPVFRkIoKXhs+P0slFydv3oHhqIU2keuZZAXZgsU+e3jrdxDloiO50gaMsffgf+vl8Stgvtkyb7kQa2QJ8YYyH6hzzKgDF2LmzMZXULSsH08DK0hn6Gm7+0jeTbBa8AZcdtWcounqgmw2h8OX7G4/y1xRV9H5Zsu81qZhZo19S86mMhesdXGZG971cHd6iAF0Tsu4zBtOO63onNiZsSxsmR+ZEA8wED/bG+2pjXxnvzbQ1Ajqd15yIZall/Eb0L9W89pXsslfyUYDf9Lu8+icVvP+16gduzes5dO8n9rV/4168k/Vr2LfXtR3L9TpMIjTneCdksxX9t0Oy5yeeVGvDX/WysFUH5lyzM/81C4lX6s91/6mj6s1gtNXkB9wqMXFTVSPXDiull3Pm4apV+20Ze5oLdit/oZEDWvpKNzjChbksv7OGj7KbH3qHlJfnrqsv8HYbtP16Nsy56phE2uqZWu6+ubE+A8QXiKH+RNGMI7HwghgmB8sAozjWZif/ymfPZqPx7DY9kFkj3L2KMezQkg1X5ifMCfLsiycaZYlSZpiFa2qYAQVVrc0hW9YDYsNGJgf8PRntca7jU/I23OA9fStCcEyxScRyxSvNSDhugEjy8LdxvwAA+sCNjvgP+wHZirMSRLoKhYbdoJxJMswBGYxPKNpilQnhSvcH+yUJEmWhRHAwhEkCYbAacQRLAKIAUOSZH4Pvngfxef3VHz5K13+BlBLAwQUAAAACABVjZpdl4q7HMAAAAATAgAACwAAAF9yZWxzLy5yZWxzndJLagMxDIDhqwzed5Sm0EXIZNVNdqXkAqqteTC2JWSVurcPySaZ0BfZi59PQts3imgT5zJOUpqaYi6dG81kA1D8SAlLy0K5ptizJrTSsg4g6GccCNar1TPodcPtttfN5vAl9J8i9/3k6YX9R6Js34RvJlxzQB3IOlcjfLLO78xzW1N0zT50Tvfh0cGdlp+3g0SGAQ3Bs9KDKAupTVQunMD+VVnKeWIBWt8N+vs4VI1yoPA7CUUWoqeTCBY/sDsCUEsDBBQAAAAIAFWNml3OVRZ2QgEAACMCAAAPAAAAeGwvd29ya2Jvb2sueG1sjVFBSsRAEPzKMA/YyS664JLk4qIuiIor3juTjmmcmQ4zva76KsGLN18jfkOSEFzw4qmnqoeiqjrfc3ysmB/Vs3chFboV6VbGJNuihzTjDsOzdw1HD5JmHB9M6iJCnVpE8c4ssmxpPFDQZT5p3URzCFjQCnEwZd4T94T79LvvoXqiRBU5kpdCD2+HWnkK5OkV60JnWqWW9xcc6ZWDgNvayM4Vej4u7jEK2T/0tjd5B1UaGIHqFoS40Mss06qhmGT4MeiDFXrCO6hGtBM+IycY1yB4HnnXUXjoZUyZm4MYQw/THEtcxf/UyE1DFtdsdx6DjD1GdL3BkFrqklYBPBb66+P9++2zD4Qom3oMJyB4UFVcUV3ouKlHf5OpGhsKWF+Bx2TK3IKzN1H1Y9BZHB3PT7Rqds6dgrPX4ZKhnjJO9yl/AFBLAwQUAAAACABVjZpdJB6boqwAAAD4AQAAGgAAAHhsL19yZWxzL3dvcmtib29rLnhtbC5yZWxztZG9CoNAEIRf5bgHcNVAiqBWadIGX+DQ1RPvj9sN0bcP0UKFFGmslpnim2GneKJRPHhHeggkJmsclVIzhxsANRqtosQHdJM1nY9WMSU+9hBUM6oeIU/TK8Q9Q1bFninqOeA/RN91Q4N337wsOv4BhrePI2lElqJWsUcuJUxmswmWkyWTNVI82lLGR5tJOK0Q8WyQtjarPsTnJ8azRotb+iJX8/iCy7cDHIauPlBLAwQUAAAACABVjZpdZZB5khkBAADPAwAAEwAAAFtDb250ZW50X1R5cGVzXS54bWytk89OwzAMxl+lynVqPDhwQOsuwBV24AVC4q7RkjiKvdG9PWr3RwKNamhc4kPs72f7Sxbv+4xc9TEkblQnkh8B2HYYDWvKmPoYWirRCGsqa8jGbswa4X4+fwBLSTBJLYOGWi6esTXbINVLL5jYU2pUwcCqejokDqxGmZyDt0Y8Jdgl94NSHwm6YBhzuPOZZ30MCi4ShpvfAce6tx2W4h1WK1Pk1URsFPQBWPYBWU9LXOiR2tZbdGS3EZNozgWN4w5RYtAH0dk0WTqMeDjvbuaPMlNAR3ZVKDNYKvh33MmSobrOhTIW8dMjnokm55vnw8Fth+5Kdh/gk8pm9INhDLfv+LvHZ/0r+vgg2vz3ExuijsanEx/Gf7z8AlBLAQIUAxQAAAAIAFWNml1Gx01IlwAAAM0AAAAQAAAAAAAAAAAAAACAAQAAAABkb2NQcm9wcy9hcHAueG1sUEsBAhQDFAAAAAgAVY2aXbwW8Bv2AAAAKwIAABEAAAAAAAAAAAAAAIABxQAAAGRvY1Byb3BzL2NvcmUueG1sUEsBAhQDFAAAAAgAVY2aXZlcnCMPBgAAnCcAABMAAAAAAAAAAAAAAIAB6gEAAHhsL3RoZW1lL3RoZW1lMS54bWxQSwECFAMUAAAACABVjZpdbcLhTQUDAADZCQAAGAAAAAAAAAAAAAAAgIEqCAAAeGwvd29ya3NoZWV0cy9zaGVldDEueG1sUEsBAhQDFAAAAAgAVY2aXVrgetGrAgAAVwsAAA0AAAAAAAAAAAAAAIABZQsAAHhsL3N0eWxlcy54bWxQSwECFAMUAAAACABVjZpdl4q7HMAAAAATAgAACwAAAAAAAAAAAAAAgAE7DgAAX3JlbHMvLnJlbHNQSwECFAMUAAAACABVjZpdzlUWdkIBAAAjAgAADwAAAAAAAAAAAAAAgAEkDwAAeGwvd29ya2Jvb2sueG1sUEsBAhQDFAAAAAgAVY2aXSQem6KsAAAA+AEAABoAAAAAAAAAAAAAAIABkxAAAHhsL19yZWxzL3dvcmtib29rLnhtbC5yZWxzUEsBAhQDFAAAAAgAVY2aXWWQeZIZAQAAzwMAABMAAAAAAAAAAAAAAIABdxEAAFtDb250ZW50X1R5cGVzXS54bWxQSwUGAAAAAAkACQA+AgAAwRIAAAAA';
const dv={cfg:{ids:{},t:{}},del:new Map(),run:false,cur:'',err:'',okd:[],want:false,pt:0,big:0,force:false,fixd:[],odd:[],back:0};
const sgv=x=>[x.date||'',x.store||'',x.total||0,x.total8||0,x.pay||'',x.memo||'',x.kamoku||''];
const nmOf=v=>`${v[0]}_${v[1].replace(/[\\/:*?"<>|\n]/g,'・').slice(0,40)}_${v[2]}円`,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b||0);
const need=x=>{if(x.st!=='done'||x.demo)return false;const v=sgv(x);return !same(v,x.dr?.sig)||(!!x.dr.nm&&x.dr.nm!==nmOf(v))};
const nameOnly=x=>x.dr?.y===(x.date||'').slice(0,4)&&same(sgv(x),x.dr?.sig); // 写真の名前だけが残っている
const pend=()=>all().filter(([,x])=>need(x)).reverse(),bads=()=>[...S.bads].filter(([,x])=>!x.up),dirty=()=>[...S.rules].filter(([,r])=>r.dirty);
const cfgSet=()=>db?db.doc('drive/cfg').set(dv.cfg):Promise.resolve();
// フォルダと表の番号。開いてから初めて使う時に、ドライブにある物を印で調べて合わせる（ほかの端末で作った物も使い、消えた物は忘れる）
let seenAll=null;const seen1=()=>seenAll||=(async()=>{const f=await dora.places(),c=dv.cfg;for(const k of Object.keys(c.ids))if(!f[k]&&Date.now()-(c.t[k]||0)>600000)delete c.ids[k];Object.assign(c.ids,f);await cfgSet()})().catch(e=>{seenAll=null;throw e});
const making=new Map();
const place=key=>{if(making.has(key))return making.get(key);const p=(async()=>{await seen1();if(dv.cfg.ids[key])return dv.cfg.ids[key];
    const [k,a]=key.split(':'),name={root:'パシャ帳',f:a,o:'元の写真',bad:'うまく撮れてない',s:`パシャ帳_帳簿_${a}年`,rules:'パシャ帳_店と科目'}[k],up=k==='root'?null:await place(k==='o'?'f:'+a:'root');
    const meta={name,appProperties:{pasha:key},...(up&&{parents:[up]}),mimeType:k==='s'||k==='rules'?dora.BOOK:dora.FOLDER};
    const id=k==='s'?await dora.send(meta,new Blob([Uint8Array.from(atob(BOOK),c=>c.charCodeAt(0))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})):await dora.make(meta);
    dv.cfg.ids[key]=id;dv.cfg.t[key]=Date.now();await cfgSet();return id})().finally(()=>making.delete(key));making.set(key,p);return p};
// 列を動かされた表に書くと、ずれて入る。見出しが元の並びの時だけ読み書きする
const headOk=h=>['日付','店','金額','8%','支払','中身','科目','写真','元の写真','状態','番号'].every((k,i)=>String(h?.[i]||'').normalize('NFKC').includes(k));
const grab=async sid=>{const g=await dora.get(sid,'A:O'),v=g.values;if(!Array.isArray(v)||!v.length)throw stop('tool','表が読めない');if(!headOk(v[0]))throw stop('head');return{v,grid:+(String(g.range||'').match(/(\d+)$/)?.[1]||0)}};
// n：その番号の行（なければ0）、next：何も書いていない次の行、grid：表にある行の数
const rowsOf=async(sid,id)=>{const {v,grid}=await grab(sid);return{n:v.findIndex(r=>r?.[10]===id)+1,next:v.length+1,grid}},rowOf=async(s,id)=>(await rowsOf(s,id)).n;
const setRow=(sid,n,row)=>dora.set(sid,`A${n}:${String.fromCharCode(64+row.length)}${n}`,row);
// 頭に ' を付けて、店の名前などが日付や式に化けないようにする
const cell=(v,i)=>i&&typeof v!=='number'?(v?"'"+v:''):v;
const stamp=()=>{const d=new Date();return`${d.getMonth()+1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`};
const blobs=async id=>{const m=S.bl.get(id);if(m)return m;const x=S.items.get(id);return[await naka.photo(x.asset),await naka.photo(x.orig)]};
const sync1=async id=>{const x=S.items.get(id),v=sgv(x),t0=Date.now(),y=v[0].slice(0,4),mon=v[0].slice(0,7),again=!!x.dr?.t;let d={...(x.dr||{})};
  const up=p=>{if(!S.items.has(id))throw stop('gone');d={...d,...p,t:Date.now()};return put(id,{dr:d})};
  const nm=nmOf(v);await up({});
  // 前に途中で止まった1枚は、入れ終わっていないかを先に探す（写真を二重にしないため）
  const photo=async(b,key,name,where)=>(again&&await dora.find(key+id))||dora.send({name,parents:[await place(where)],appProperties:{pasha:key+id}},b);
  if(!d.p||(!d.o&&(x.orig||S.bl.get(id)?.[1]))){const [b,o]=await blobs(id);
    if(!d.p){if(!b)throw stop('photo');const p=await photo(b,'p:',nm+'.jpg','f:'+mon);await up({p,nm,mon})}
    if(!d.o&&o){const q=await photo(o,'q:',nm+'_元の写真.jpg','o:'+mon);await up({o:q})}}
  if(d.nm!==nm||d.mon!==mon){const ids=dv.cfg.ids,f=await place('f:'+mon);await dora.rename(d.p,nm+'.jpg',d.mon!==mon&&ids['f:'+d.mon],d.mon!==mon&&f);
    if(d.o)await dora.rename(d.o,nm+'_元の写真.jpg',d.mon!==mon&&ids['o:'+d.mon],d.mon!==mon&&await place('o:'+mon));await up({nm,mon})}
  if(d.y===y&&same(v,d.sig))return false; // 表の方で直した物は、写真の名前と月だけ合わせる
  const old=d.y&&d.y!==y&&dv.cfg.ids['s:'+d.y];if(old){const n=await rowOf(old,id);if(n)await setRow(old,n,[null,null,0,0,null,null,null,null,null,`'${stamp()} ${y}年の表へ移した`])}
  const sid=await place('s:'+y),{n,next,grid}=await rowsOf(sid,id),url=i=>i?`https://drive.google.com/file/d/${i}/view`:'';
  if(!S.items.has(id))throw stop('gone');
  const whole=[...v.map(cell),url(d.p),url(d.o),'',id,"'"+(x.g?(x.g.why||'自動'):'手で入れた'),x.g?.total||'',x.fixes??''];
  // 2回目からは、アプリで変えた欄だけを書く（表の方で直した所を消さないため）
  if(n)await setRow(sid,n,d.sig&&d.y===y?[...v.map((c,i)=>c===d.sig[i]?null:cell(c,i)),null,null,`'${stamp()} アプリで直した`]:whole);
  // 「足す」は、送り直されると2行になる。行を決めて「書く」なら、何回送られても1行のまま
  else if(next<=grid){await setRow(sid,next,whole);if(await rowOf(sid,id)!==next)throw stop('tool','書いた行が見つからない')}
  else await dora.add(sid,'A1:N1',whole);
  await up({sig:v,y,ms:Date.now()-t0});S.bl.delete(id);return true};
// 表が正本。表で直した欄を、アプリにも入れる。アプリの方でも変えた欄（まだ送っていない物）は、さわらない
const FN=['日付','店','金額','うち8%','支払い','中身','科目'],FK=['date','store','total','total8','pay','memo','kamoku'];
const rd=(c,i)=>{const t=String(c??'').normalize(i===1||i===5?'NFC':'NFKC').trim();
  if(!i){const m=t.match(/^(20\d\d)\s*[-\/.年]\s*(\d\d?)\s*[-\/.月]\s*(\d\d?)\s*日?$/);if(!m)return;const d=new Date(Date.UTC(+m[1],m[2]-1,+m[3]));return d.getUTCMonth()===m[2]-1&&d.getUTCDate()===+m[3]?d.toISOString().slice(0,10):undefined}
  if(i===2||i===3){const n=t.replace(/[¥\\円,\s]/g,'');return/^\d{1,8}$/.test(n)?+n:i===3&&!n?0:undefined}
  if(i===4)return PAY.includes(t)?t:undefined;
  if(i===1||i===6)return t?t.slice(0,60):undefined;return t.slice(0,200)};
const forget=async id=>{S.items.delete(id);if(db)await db.doc('receipts/'+id).delete()};
const pull=async()=>{dv.pt=Date.now();await seen1();const odd=[],ch=[],who=x=>`${x.store} ${yen(x.total)}`;let back=0;
  for(const [key,sid] of Object.entries(dv.cfg.ids).filter(([k])=>k.startsWith('s:')).sort()){const y=key.slice(2),{v}=await grab(sid),at=new Map();
    v.forEach((r,n)=>{const k=n&&r?.[10];if(k)at.set(k,[...(at.get(k)||[]),n])});
    for(const [id,x] of all()){if(x.st!=='done'||x.demo||!x.dr?.sig||x.dr.y!==y||S.open===id)continue;const ns=at.get(id)||[];
      if(ns.length!==1){odd.push(ns.length?`${who(x)}：同じ番号の行が、表に${ns.length}つあります。1つにしてください。`:`${who(x)}：表に行がありません。アプリには残っています。`);continue}
      const r=v[ns[0]],a=sgv(x),sig=[...x.dr.sig],p={},t=[];
      if(/アプリで削除|年の表へ移した/.test(r[9]||'')){await forget(id);continue} // ほかの端末で消した・別の年へ移した
      sig.forEach((o,i)=>{if(String(r[i]??'').trim()===String(o).trim())return;const n=rd(r[i],i);
        if(n===undefined){if(i<6||pro)odd.push(`表の${ns[0]+1}行目：${FN[i]}「${String(r[i]??'').slice(0,20)}」が読めないので、アプリは${i===2||i===3?yen(o):o||'空'}のままです。`);return}
        if(n===o||a[i]!==o)return;p[FK[i]]=n;sig[i]=n;if(i<6||pro)t.push(`${FN[i]} ${i===2||i===3?yen(o)+' → '+yen(n):(o||'空')+' → '+(n||'空')}`)});
      if(Object.keys(p).length)ch.push([id,p,sig,t.length?`${x.store}：${t.join('、')}`:'']);
      const T=p.total??x.total,E=p.total8??x.total8??0;if(E>T)odd.push(`表の${ns[0]+1}行目：うち8%（${yen(E)}）が、金額（${yen(T)}）より多いです。`)}
    // この端末にない行は、表から戻す（機種変更・ほかの端末で撮った分）
    for(const [id,ns] of at){const r=v[ns[0]],f=u=>String(u||'').match(/\/d\/([\w-]+)/)?.[1]||'';
      if(S.items.has(id)||ns.length>1||!/^p\w+$/.test(id)||dv.del.has('del_'+id)||/アプリで削除|年の表へ移した/.test(r[9]||''))continue;
      const s=FK.map((_,i)=>rd(r[i],i));if(!s[0]||!s[1]||!s[2]||s[0].slice(0,4)!==y)continue;s[3]??=0;s[4]??='不明';s[5]??='';s[6]??='未定';
      await put(id,{st:'done',at:Date.parse(s[0])+ns[0]*1000,...Object.fromEntries(FK.map((k,i)=>[k,s[i]])),cand:s[6]==='未定',dr:{p:f(r[7]),o:f(r[8]),y,mon:s[0].slice(0,7),sig:s}});back++}}
  dv.back=back;
  // 1列だけ並べ替えたような間違いで、全部がずれるのを防ぐ。科目だけが変わった物は数えない（先生やLiSAがまとめて入れるため）
  dv.odd=odd;dv.big=0;const many=ch.filter(([,p])=>Object.keys(p).some(k=>k!=='kamoku'&&k!=='memo')).length;if(many>=5&&!dv.force){dv.big=many;return}dv.force=false;
  for(const [id,p,sig,t] of ch){const x=S.items.get(id);if(!x?.dr||S.open===id||Object.keys(p).some(k=>String(x[k]??'')!==String(x.dr.sig[FK.indexOf(k)])))continue;
    await put(id,{...p,...(p.kamoku?{cand:p.kamoku==='未定'}:{}),dr:{...x.dr,sig}});if(t)dv.fixd.unshift(t)}};
// 店と科目の表：先生やLiSAが入れた科目・いつもの中身をアプリへ、アプリで覚えた店と番号を表へ
const RH=['店','科目','いつもの中身','番号（電話・登録）','状態'];
const ruleSync=async()=>{await seen1();if(!dv.cfg.ids.rules&&!dirty().length)return;const sid=await place('rules'),g=await dora.get(sid,'A:E'),v=g.values||[];
  if(!v.length){await dora.set(sid,'A1:E1',RH);v.push(RH)}else if(!['店','科目','中身','番号','状態'].every((k,i)=>String(v[0][i]||'').includes(k)))throw stop('head');
  const at=new Map(),grid=+(String(g.range||'').match(/(\d+)$/)?.[1]||0);
  for(let n=1;n<v.length;n++){const name=String(v[n][0]||'').trim().slice(0,60);if(!name||at.has(name))continue;at.set(name,n+1);const id=ruleId(name),r=S.rules.get(id);if(r?.dirty==='all')continue;
    const q={name,kamoku:String(v[n][1]||'').trim().slice(0,30)||'未定',memo:String(v[n][2]||'').trim().slice(0,60),nos:[...new Set([...String(v[n][3]||'').split(/[^\dT]+/).filter(Boolean),...(r?.dirty?r.nos||[]:[])])],off:/消/.test(v[n][4]||''),dirty:r?.dirty||''};
    if(!same(q,r&&{name:r.name,kamoku:r.kamoku,memo:r.memo||'',nos:r.nos||[],off:!!r.off,dirty:r.dirty||''}))await keepRule(id,q)}
  for(const [id,r] of dirty()){let n=at.get(r.name);const row=[cell(r.name,1),cell(r.kamoku,1),cell(r.memo||'',1),cell((r.nos||[]).join(' / '),1),r.off?'消した':''];
    if(n)await setRow(sid,n,row);else if((n=v.length+1)<=grid){await setRow(sid,n,row);v.push(row)}else await dora.add(sid,'A1:E1',row);
    if(S.rules.get(id)===r)await keepRule(id,{...r,dirty:''})}};
// 「うまく撮れてない」：写真2枚と枠の形を、LiSAが週1回見るフォルダへ
const badSync=async(id,x)=>{const d=new Date(x.at),nm=`${d.getMonth()+1}-${d.getDate()}_${id}`,des=JSON.stringify({q:x.q,lq:x.lq,shotMs:x.shotMs,ua:x.ua});
  for(const [k,a,t] of [['b:',x.asset,''],['c:',x.orig,'_元の写真']]){const b=await naka.photo(a);if(b&&!await dora.find(k+id))await dora.send({name:nm+t+'.jpg',description:des,parents:[await place('bad')],appProperties:{pasha:k+id}},b)}
  const y={...x,up:true};S.bads.set(id,y);await db.doc('bad/'+id).set(y);if(!S.items.has(id))for(const a of [x.asset,x.orig])if(a)await naka.dropPhoto(a)};
const DE={login:'グーグルにログインすると入ります。「入れる」を押してください。',net:'電波か、グーグルの調子が悪いようです。後でもう一度押してください。',head:'表の列の並びか見出しが変わっています。元の並び（日付・店・金額…番号）に戻してください。',photo:'写真を開けませんでした。',full:'グーグルのドライブがいっぱいです。要らない物を消してください。',none:'ドライブのフォルダか表が見つかりません。もう一度「入れる」を押してください。',tool:'グーグルに入れられませんでした。後でもう一度押してください。'};
const kick=async w=>{if(w===true)dv.want=true;if(dv.run||!db||!guguru.alive()||!(pend().length||dv.del.size||bads().length||dirty().length||dv.want))return;dv.run=true;dv.err='';if(pend().length)dv.okd=[];const skip=new Set();let e1=null;draw();
  const go=async()=>{try{await ready;
    if(dv.want){dv.want=false;try{await pull()}catch(e){if(e?.code==='login')throw e;dv.odd=[e?.code==='head'?DE.head:'表を読めませんでした。電波を確かめて、開き直してください。']}draw()}
    try{await ruleSync()}catch(e){if(e?.code==='login')throw e;if(e?.code==='head')dv.odd=['「店と科目」の表の列の並びか見出しが変わっています。元に戻してください。'];else e1=e}
    for(;;){const nx=pend().find(([i])=>!skip.has(i));
      if(nx){dv.cur=nx[0];try{if(await sync1(nx[0]))dv.okd.push(nx[1].date.slice(0,7))}catch(e){if(e?.code!=='gone'){skip.add(nx[0]);e1=e;if(e?.code==='none'){dv.cfg.t={};seenAll=null}if(!['tool','head','photo','none'].includes(e?.code))throw e}}finally{dv.cur=''}continue}
      const dl=[...dv.del].find(([k])=>!skip.has(k));if(dl){const [k,t]=dl,sid=dv.cfg.ids['s:'+t.y];skip.add(k);
        if(sid){const n=await rowOf(sid,t.id);if(n)await setRow(sid,n,[null,null,0,0,null,null,null,null,null,`'${stamp()} アプリで削除（もとは ${yen(t.total)}）`])}
        await db.doc('drive/'+k).delete();dv.del.delete(k);continue}
      const bd=bads().find(([k])=>!skip.has(k));if(!bd)break;skip.add(bd[0]);await badSync(...bd)}}
    catch(e){e1=e}};
  // 同じ端末で2つ開いていても、入れるのは1つずつ
  try{await(navigator.locks?navigator.locks.request('pasha-drive',go):go())}finally{dv.run=false;dv.cur='';
    if(e1){dv.cfg.err={code:String(e1.code||''),msg:String(e1.message||'').slice(0,300),at:Date.now()};cfgSet().catch(()=>{});dv.err=DE[e1.code]||DE.tool;if(S.tab!=='book'&&!live&&(pend().length||dv.del.size))say('ドライブに入っていない物があります。帳簿から入れ直せます。')}
    draw();if(!e1&&(dv.want||pend().length))setTimeout(kick)}};
// 帳簿を開いた時と、表を見て戻ってきた時に、表の直しを取りに行く
const peek=ms=>{if(S.tab==='book'&&Date.now()-dv.pt>ms)kick(true)};document.addEventListener('visibilitychange',()=>{if(document.hidden)return;peek(5000);if(S.tab==='home')drawHin()});
const mons=a=>[...new Set(a)].sort().map(m=>(m.slice(0,4)===now().slice(0,4)?'':m.slice(0,4)+'年')+ +m.slice(5)+'月').join('・');
const drawDrv=()=>{const p=pend().filter(([,x])=>!nameOnly(x)),n=p.length,g=dv.del.size,L=(u,t)=>`<a href="https://${u}" target="_blank" rel="noopener">${t}</a>`,f=dv.cfg.ids['f:'+S.m],s=dv.cfg.ids['s:'+S.m.slice(0,4)],on=guguru.alive();
  $('drv').innerHTML=!db?'':(dv.run?(n||g?`<span>ドライブに入れています…${n?`（残り ${n}枚）`:''}</span>`:'<span>表を見ています…</span>'):n||g?`<span>${n?`まだドライブに入っていません<br>${n}枚（${mons(p.map(([,x])=>x.date.slice(0,7)))}の分）`:'削除が、まだドライブの表に入っていません'}</span><button type="button" id="drv-go">入れる</button>`:dv.okd.length?`<span>ドライブに入れました<br>${dv.okd.length}枚（${mons(dv.okd)}の分）</span>`:all().some(([,x])=>x.st==='done'&&!x.demo)?'<span>ドライブ保存ずみ</span>':on?'':'<span>前に入れた分は、ログインすると出ます</span>')
    +(!on&&!dv.run&&!(n||g)?'<button type="button" id="drv-go">ログイン</button>':'')
    +(dv.err&&!dv.run&&(n||g||!on)?`<p>${esc(dv.err)}</p>`:'')+(f?L('drive.google.com/drive/folders/'+encodeURIComponent(f),'写真を見る'):'')+(s?L(`docs.google.com/spreadsheets/d/${encodeURIComponent(s)}/edit`,'表を見る'):'');
  $('drvm').innerHTML=!db?'':(dv.big&&!dv.run?`<p>表の中身が${dv.big}枚分変わっています。まちがいなければ「表に合わせる」を押してください。</p><button type="button" id="drv-all">表に合わせる</button>`:'')
    +(dv.back?`<p>ドライブの表から ${dv.back}枚 を戻しました</p>`:'')
    +(dv.fixd.length?`<p>表で直した分を、アプリに入れました<br>${dv.fixd.slice(0,3).map(esc).join('<br>')}${dv.fixd.length>3?`<br>ほか${dv.fixd.length-3}枚`:''}</p>`:'')
    +(dv.odd.length?`<p>${dv.odd.slice(0,3).map(esc).join('<br>')}${dv.odd.length>3?`<br>ほか${dv.odd.length-3}件`:''}</p>`:'')};
// 最初の画面の案内。ログインが要る時だけ出す（帳簿を開かなくても気づけるように）
let hinNg='';const drawHin=()=>{const o=!!db&&!guguru.alive()&&!dv.run&&!guguru.busy();$('hin').hidden=!o;if(!o)return;const n=pend().filter(([,x])=>!nameOnly(x)).length+dv.del.size,r=all().filter(([,x])=>x.st==='check'&&x.again==='login').length;
  $('hin-t').textContent=hinNg||(n?`まだドライブに入っていない物が${n}つあります`:r?`ログインすると、待っている${r}枚を読みます`:guguru.mail()?'ログインすると、帳簿が新しくなります':'はじめに、グーグルにログインします')};
$('hin-go').onclick=async()=>{hinNg='';const p=signIn(t=>{hinNg=t});await p;drawHin()};
// ログインの窓は、指で押した時にすぐ開く。うまくいったら whenIn が続きをする
const signIn=async tell=>{const r=await guguru.login();if(!r.ok&&r.code!=='again')tell?.(loginText(r.code));return r.ok};
$('drv').onclick=$('drvm').onclick=e=>{if(e.target.id==='drv-go')guguru.alive()?kick():signIn(t=>{dv.err=t;drawDrv()});if(e.target.id==='drv-all'){dv.force=true;guguru.alive()?kick(true):signIn(t=>{dv.err=t;drawDrv()})}};


/* 画面 */
const row=(id,x)=>{const s={save:'保存しています',read:'読んでいます…',check:x.again==='login'?'ログインすると読みます':x.err?'手で入れる':'確かめる'}[x.st],im=x.th||src(id);
  return `<button class="item" data-id="${id}">${im?`<img src="${esc(im)}" alt="">`:'<i></i>'}<span><b>${esc(x.store||(x.st==='check'?'店の名前なし':'新しいレシート'))}</b><span class="sub">${s||esc((x.date||'').slice(5).replace('-','/')+' '+(pro?x.kamoku+(x.cand&&x.kamoku!=='未定'?'（候補）':'')+'・':'')+x.pay)}${x.demo?'・練習':''}</span></span><span class="num">${x.total?yen(x.total):''}</span></button>`};
const all=()=>[...S.items].sort((a,b)=>(b[1].at||0)-(a[1].at||0));
const done=m=>all().filter(([,x])=>x.st==='done'&&!x.demo&&(x.date||'').startsWith(m)).sort((a,b)=>b[1].date.localeCompare(a[1].date));
const sums=l=>{const o={};for(const [,x] of l)o[x.kamoku]=(o[x.kamoku]||0)+x.total;return Object.entries(o).sort((a,b)=>b[1]-a[1])};
const lines=(l,n)=>sums(l).slice(0,n).map(([k,v])=>`<div class="r"><span>${esc(k)}</span><b class="num">${yen(v)}</b></div>`).join('');
const tot=l=>l.reduce((a,[,x])=>a+x.total,0),jm=m=>+m.slice(0,4)+'年'+ +m.slice(5)+'月';
let pro=false;try{pro=localStorage.getItem('pasha-pro')==='1'}catch{}
$('pro').onclick=()=>{pro=!pro;try{localStorage.setItem('pasha-pro',pro?'1':'0')}catch{}draw();prev()};
const CO=[['yellow','黄','#ffd23f'],['red','赤','#bf262b'],['blue','青','#16469a'],['navy','紺','linear-gradient(160deg,#0f2f54,#3a78ae 50%,#0f2f54)'],['green','緑','#22663f'],['black','黒','#1d1c1e'],['silver','銀','#e4e3df']];
S.shop={name:'',color:'yellow'};
const paint=()=>{const {name,color}=S.shop;document.documentElement.dataset.c=CO.some(c=>c[0]===color)?color:'yellow';document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();const t=$('tag'),len=[...name].reduce((a,c)=>a+(/[ -~｡-ﾟ]/.test(c)?.6:1),0),w=innerWidth,cw=Math.min(172,Math.max(138,w*.4)),z=Math.min(16,(w/2-cw/2-20)/(len*1.06||1)),up=z<11;
  t.textContent=name;t.hidden=!name;t.classList.toggle('up',up);t.style.fontSize=up?'':z.toFixed(1)+'px';document.documentElement.style.setProperty('--cw',cw+'px');(up?$('v-home'):$('band')).append(t);
  if(document.activeElement!==$('sn'))$('sn').value=name;$('sc').innerHTML=CO.map(([k,t,h])=>`<button type="button" data-k="${k}" aria-pressed="${k===color}"><i style="background:${h}"></i>${t}</button>`).join('');prev()};
let shT;const saveShop=()=>{paint();clearTimeout(shT);shT=setTimeout(()=>db?.doc('settings/shop').set({...S.shop}).catch(()=>say('お店の名前と色を保存できませんでした。')),500)};
$('sn').oninput=e=>{S.shop.name=e.target.value.trim().slice(0,16);saveShop()};
$('sc').onclick=e=>{const b=e.target.closest('button');if(b){S.shop.color=b.dataset.k;saveShop()}};paint();addEventListener('resize',paint);
const tray=o=>{$('tray').classList.toggle('open',o);$('shade').classList.toggle('on',o);$('tray-h').setAttribute('aria-expanded',o);$('wait').inert=!o};
{ // 帯は、指で引っ張る・押すのどちらでも開け閉めできる
  let y0=0,base=0,mv=0,on=false;const T=$('tray'),H=$('tray-h'),max=()=>T.offsetHeight-H.offsetHeight;
  H.onpointerdown=e=>{on=true;mv=0;y0=e.clientY;base=T.classList.contains('open')?0:max();H.setPointerCapture(e.pointerId)};
  H.onpointermove=e=>{if(!on)return;mv=e.clientY-y0;if(Math.abs(mv)<6)return;T.classList.add('drag');T.style.transform=`translateY(${Math.min(max(),Math.max(0,base+mv))}px)`};
  const end=()=>{if(!on)return;on=false;T.classList.remove('drag');T.style.transform='';if(Math.abs(mv)>=30)tray(mv<0)};H.onpointerup=end;H.onpointercancel=end;
  H.onclick=()=>{if(Math.abs(mv)<6)tray(!T.classList.contains('open'));mv=0};$('shade').onclick=()=>tray(false)}
$('sum').onclick=$('to-b').onclick=()=>go('book');$('demo2').onclick=()=>$('demo').click();
const optK=k=>(K.includes(k)?K:[k,...K]).map(x=>`<option${x===k?' selected':''}>${esc(x)}</option>`).join('');
function draw(){
  if(!pro&&S.tab==='rule')S.tab='home';document.querySelector('[data-t=rule]').hidden=!pro;$('pro-b').hidden=!pro;$('pro').textContent=pro?'店の人の画面にもどす':'科目を見る（先生用）';$('q').placeholder=pro?'店・科目・金額で探す':'店・金額・中身で探す';
  for(const t of ['home','book','rule'])$('v-'+t).hidden=S.tab!==t;
  document.querySelectorAll('nav button').forEach(b=>b.dataset.t===S.tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  document.body.dataset.tab=S.tab;const w=all().filter(([,x])=>x.st!=='done');
  $('tray').hidden=S.tab!=='home'||!w.length;document.body.classList.toggle('has',!$('tray').hidden);if($('tray').hidden)tray(false);
  $('tray-n').textContent=w.length+'枚';$('wait').innerHTML=w.map(e=>row(...e)).join('');
  document.querySelector('[data-t=home]').textContent=w.length?`撮る（待ち${w.length}）`:'撮る';
  if(S.tab==='home'){const m=now().slice(0,7),l=done(m);$('hm').textContent=+m.slice(5)+'月';$('ht').textContent=yen(tot(l));$('demo2').hidden=S.items.size>0}
  if(S.tab==='book'){const l=done(S.m),q=norm(S.q),pr=all().filter(([,x])=>x.st==='done'&&x.demo);$('ml').textContent=jm(S.m);$('bt').textContent=yen(tot(l));$('bk').innerHTML=pro?lines(l,20):'';
    const f=l.filter(([,x])=>!q||norm([x.store,x.kamoku,x.total,x.memo].join(' ')).includes(q));
    $('list').innerHTML=(f.map(e=>row(...e)).join('')||`<p class="sub" style="margin-bottom:12px">${l.length?'見つかりませんでした。':'この月の経費はまだありません。'}</p>`)+(pr.length&&!q?'<h2>練習の分（合計に入りません）</h2>'+pr.map(e=>row(...e)).join(''):'');
    $('csv').disabled=!l.length;$('csv').style.opacity=l.length?1:.45;
    const a=all().filter(([,x])=>x.st==='done'&&x.fixMs),av=k=>a.reduce((s,[,x])=>s+(x[k]||0),0)/a.length;
    $('stat').innerHTML=a.length?[['確かめる時間',Math.round(av('fixMs')/1000)+'秒'],['手直し',av('fixes').toFixed(1)+'か所'],['表で決まった',Math.round(a.filter(([,x])=>x.by==='table').length/a.length*100)+'%']].map(([k,v])=>`<div><b class="num">${v}</b>${k}</div>`).join(''):'<div style="grid-column:1/-1">確定すると、1枚あたりの手間がここに出ます。</div>'}
  if(S.tab==='book')drawDrv();if(S.tab==='home')drawHin();
  if(S.tab==='book'&&pro){showTimes();const a=all().filter(([,x])=>x.st==='done'&&!x.demo&&x.g&&x.doneAt).map(e=>e[1]),n=a.length,T=[['金額','put','total'],['日付','date','date'],['店','store','store'],['支払い','pay','pay']];
    $('cmp').innerHTML=n?`<table><tr><th>${n}枚</th><th>自動で合った</th><th>直した</th><th>空いていた</th></tr>${T.map(([t,g,k])=>{const no=a.filter(x=>!x.g[g]||x.g[g]==='不明').length,ok=a.filter(x=>x.g[g]&&x.g[g]!=='不明'&&String(x.g[g])===String(x[k])).length;return`<tr><td>${t}</td><td class="num">${ok}</td><td class="num">${n-no-ok}</td><td class="num">${no}</td></tr>`}).join('')}</table><p>確定した時の中身を正しい答えとして数えています。</p>`:'レシートを確定すると、自動で合った数が、ここに出ます。'}
  const cs=S.cands(),tb=document.querySelector('[data-t=rule]');tb.textContent=cs.size?`店と科目 ${cs.size}`:'店と科目';
  if(S.tab==='rule'){$('cands').innerHTML=cs.size?`<h2>科目が決まっていない店　${cs.size}件</h2>`+[...cs].map(n=>`<div class="rule c"><b>${esc(n)}</b><select data-n="${esc(n)}" aria-label="${esc(n)}の科目">${optK(rules()[n])}</select></div>`).join(''):'';$('rules').innerHTML=Object.entries(rules()).filter(([n])=>!cs.has(n)).sort((a,b)=>a[0].localeCompare(b[0],'ja')).map(([n,k])=>`<div class="rule"><b>${esc(n)}</b><select data-n="${esc(n)}" aria-label="${esc(n)}の科目">${optK(k)}</select><button data-n="${esc(n)}" aria-label="${esc(n)}を消す">消す</button></div>`).join('')}
  if(S.open){const x=S.items.get(S.open);if(!x)shut();else if(S.shown!==x.st)fill()}
}
const go=t=>{S.tab=t;more(false);say('');draw();scrollTo(0,0);peek(60000)};
document.querySelector('nav').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.t)};
for(const q of ['main','#wait'])document.querySelector(q).addEventListener('click',e=>{const b=e.target.closest('.item');if(b)openE(b.dataset.id)});

const dup=(id,x)=>x.total?all().find(([i,y])=>i!==id&&!y.demo&&!x.demo&&y.total===x.total&&y.date===x.date&&norm(y.store)===norm(x.store)):null;
// 知らせは1行。長い時は押すと、下の欄の上に重ねて開く（画面は伸ばさない）
const why=(t,dup)=>{const w=$('why'),p=w.firstChild;p.textContent=t;w.hidden=!t;w.className=dup?'dup':'';w.setAttribute('aria-expanded','false');w.lastChild.textContent=!dup&&t&&(t.includes('\n')||p.scrollWidth>p.clientWidth)?'全部見る':''};
$('why').onclick=()=>{const w=$('why');if(!w.lastChild.textContent)return;const o=w.classList.toggle('open');w.setAttribute('aria-expanded',o);w.lastChild.textContent=o?'閉じる':'全部見る'};
const memo=o=>{$('e-m').hidden=!o;$('e-mb').textContent=o?'買った物を閉じる':'買った物を見る';$('e-mb').setAttribute('aria-expanded',o)};$('e-mb').onclick=()=>memo($('e-m').hidden);
const CG='カードへの入金（チャージ）のようです。このカードで買った物も帳簿に入れると、二重になります。';
const isCg=t=>/(カード|電子マネー|WAON|nanaco|ナナコ|Suica|スイカ|ICOCA|イコカ|Edy|PayPay)[ 　]*(への?)?[ 　]*(入金(?!日)|チャージ)|(現金|残高)チャージ|チャージ(金額|額)/i.test(t||'');
const HK='お店が出した領収証の「控え」のようです。受け取ったお金なら、経費ではないので、下の「このレシートを削除」を押してください。';
const drawBad=x=>{$('e-bad').setAttribute('aria-pressed',!!x.bad);$('e-bad').textContent=x.bad?'知らせました':'うまく撮れてない'};
$('e-bad').onclick=()=>{const id=S.open,x=S.items.get(id);if(!x)return;const bad=!x.bad;put(id,{bad});drawBad({bad});if(bad){if(x.asset)report(id,x);why('撮り直す時は、下で削除してください。')}else{if(db&&!S.bads.get(id)?.up){S.bads.delete(id);db.doc('bad/'+id).delete().catch(()=>{})}why('')}};
function fill(d){const id=S.open,x=S.items.get(id);drawBad(x);S.shown=x.st;delete $('e-ok').dataset.dup;const v=d||x,busy=x.st==='save'||x.st==='read';
  if(src(id))$('e-img').src=src(id);$('e-img').hidden=!src(id);$('e-o').hidden=!osrc(id);$('e-o').textContent='元の写真を見る';$('e-o').setAttribute('aria-pressed','false');$('e-total').value=v.total?(+String(v.total).replace(/\D/g,'')).toLocaleString('ja-JP'):'';$('e-store').value=v.store||'';$('e-date').value=v.date||'';if(v.kamoku&&v.kamoku!=='未定'&&![...$('e-kamoku').options].some(o=>o.value===v.kamoku))$('e-kamoku').add(new Option(v.kamoku,v.kamoku));$('e-kamoku').value=v.kamoku||'';$('e-memo').value=v.memo||'';$('e-mem').checked=d?d.mem:x.by!=='table'&&x.st!=='done'&&!x.demo;S.pay=v.pay||'不明';drawPay();$('k-r').hidden=!pro||x.st!=='done';kOpen(!!d?.k||!$('e-kamoku').value);if(!pro||x.st!=='done')$('mem').hidden=true;
  const n=all().filter(([,y])=>y.st==='check').length;$('e-n').textContent=x.st==='done'?'確定ずみ':n>1?'残り '+n+'枚':'確かめる';
  const w=[x.hikae&&x.st==='check'?HK:'',x.charge&&x.st==='check'?CG:'',x.st==='save'?'写真をきれいにしています。':busy?'いま中身を読んでいます。':x.err||''];
  if(dup(id,x))w.push('同じ日・店・金額の物が、もうあります。重なりかもしれません。');if(!busy&&!x.date&&!x.err&&!x.ask?.some(t=>t.includes('日付')))w.push('日付が読めませんでした。');
  if(!busy&&!x.err&&x.st==='check'){if(x.ask?.length)w.push(x.ask[x.ask.length-1]);else if(!x.total)w.push('金額が0円か、読めませんでした。支払いのない書類なら、下の「このレシートを削除」で消してください。');if(x.unsure?.length&&!x.ask?.length&&(!x.total||!x.store||!x.date))w.push('読みにくかった所：'+x.unsure.join('、'));if(x.to)w.push('宛名：'+x.to)}
  why(w.filter(Boolean).join('\n'));
  $('e-ok').disabled=busy;$('e-ok').textContent=busy?'読んでいます…':x.st==='done'?'直して確定':'これで確定';$('e-ok').style.opacity=busy?.5:1;$('e-del').textContent='このレシートを削除';
  let r=$('again');if(r)r.remove();const far=x.st==='done'&&!src(id)&&!x.asset&&x.dr?.p&&!guguru.alive(),lg=far||x.again==='login';if(far||x.again&&!busy){r=document.createElement('button');r.type='button';r.id='again';r.className='pill';r.textContent=far?'ログインして写真を見る':lg?'グーグルにログインする':'もう一度読む';r.onclick=()=>lg&&!guguru.alive()?signIn(t=>why(t,true)):reread(id);$('why-b').after(r)}
  if(!busy&&!S.t0)S.t0=Date.now()}
const zoom=o=>{$('ph').classList.toggle('z',o);$('ph').lastChild.textContent=o?'もどる':'大きく見る';$('ph').scrollTop=0;if(!o&&$('e-o').getAttribute('aria-pressed')==='true')$('e-o').click()};
const openE=(id,d)=>{S.open=id;S.t0=0;$('ed').hidden=false;$('ed').scrollTop=0;zoom(false);memo(false);document.body.style.overflow='hidden';fill(d);bring(id);$('e-x').focus({preventScroll:true})};
const shut=()=>{S.open=null;S.shown=null;$('ed').hidden=true;document.body.style.overflow=''};
const kOpen=o=>{$('e-kamoku').hidden=!o;$('mem').hidden=!o;$('k-l').hidden=o;$('k-l').firstChild.textContent=$('e-kamoku').value||'読んでいます'};
$('e-kamoku').onchange=()=>{$('e-mem').checked=true};
$('k-l').onclick=()=>{kOpen(true);$('e-kamoku').focus()};
const drawPay=()=>$('pay').innerHTML=PAY.map(p=>`<button type="button" aria-pressed="${p===S.pay}">${p}</button>`).join('');
$('pay').onclick=e=>{const b=e.target.closest('button');if(b){S.pay=b.textContent;drawPay()}};
$('e-x').onclick=shut;$('ph').onclick=()=>zoom(!$('ph').classList.contains('z'));
const osrc=id=>S.orig.get(id)||'';
$('e-o').onclick=()=>{const b=$('e-o'),on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);b.textContent=on?'きれいな方を見る':'元の写真を見る';$('e-img').src=on?osrc(S.open):src(S.open)};
addEventListener('keydown',e=>{if(e.key==='Escape')live?endLive():!$('more').hidden?more(false):$('ph').classList.contains('z')?zoom(false):S.open?shut():tray(false)});
$('e-total').onblur=()=>{const n=+$('e-total').value.normalize('NFKC').replace(/\D/g,'');$('e-total').value=n?n.toLocaleString('ja-JP'):''};
const cur=()=>({total:+$('e-total').value.normalize('NFKC').replace(/\D/g,'')||0,store:$('e-store').value.trim(),date:$('e-date').value,kamoku:$('e-kamoku').value,memo:$('e-memo').value.trim(),pay:S.pay});
$('ef').onsubmit=e=>{e.preventDefault();const id=S.open,x=S.items.get(id),v=cur();if(!x||x.st==='read'||x.st==='save')return;
  if(x.st==='check'&&(x.hikae||x.charge)&&!$('e-ok').dataset.dup){$('e-ok').dataset.dup='1';$('e-ok').textContent=x.hikae?'払ったお金なので、帳簿に入れる':'払ったので、帳簿に入れる';why(x.hikae?HK:CG,true);return}
  const miss=[[v.total,'金額'],[v.store,'店'],[v.date,'日付']].filter(a=>!a[0]).map(a=>a[1]);
  if(miss.length){why(miss.join('・')+'を入れてください。',true);$('ed').scrollTop=0;return}
  // 重なりは一度止める。もう一度押した時だけ入れる
  if(x.st==='check'&&$('e-ok').dataset.dup!=='2'&&dup(id,{...x,...v})){$('e-ok').dataset.dup='2';$('e-ok').textContent='別の物なので、帳簿に入れる';why('同じ日・店・金額のレシートが、もうあります。同じ物なら、下の「このレシートを削除」を押してください。',true);$('ed').scrollTop=0;return}
  const p={...v,st:'done',err:''};if(x.st==='check'){p.fixMs=Math.min(Date.now()-S.t0,600000);p.fixes=Object.keys(v).filter(k=>String(v[k])!==String(x[k]??'')).length;p.doneAt=Date.now()}
  if(x.st==='check'){if(!x.demo)learn(v.store,x.g?.nos);const h=find(v.store);p.kamoku=h?h[1]:'未定';p.by=h?'table':'';p.again='';if(!v.memo)p.memo=S.rules.get(ruleId(v.store))?.memo||''}
  else{p.kamoku=v.kamoku||'未定';if($('e-mem').checked&&v.kamoku&&v.kamoku!=='未定')putRule(v.store,v.kamoku)}p.cand=p.kamoku==='未定';
  // ログインが切れていたら、確定を押したこの時に取り直す（窓は、指で押した時しか開けない）
  if(!x.demo&&!guguru.alive()&&!guguru.busy())signIn(t=>{dv.err=t;draw()});
  put(id,p);if(!x.demo){S.m=v.date.slice(0,7);kick()}
  const nx=x.st==='check'&&all().reverse().find(([i,y])=>i!==id&&y.st==='check');nx?openE(nx[0]):shut();if(!nx&&x.st==='check'){go('book');say(x.demo?'練習の1枚が終わりました。下の「練習の分」にあります。合計には入れていません。':`${jm(S.m)}の帳簿に入れました。下の一覧から写真も見られます。`)}};
$('e-del').onclick=async()=>{const b=$('e-del');if(!b.textContent.startsWith('もう')){b.textContent='もう一度押すと削除';return}
  const id=S.open;shut();say('レシートを削除しました。');
  try{await drop(id)}catch{say('消しきれませんでした。開き直して確かめてください。')}};

/* カメラ：どの端末も画面の中のカメラ。開けない時だけ本体のカメラ。必ず「ログイン → 窓が閉じる → カメラ」の順（同時に開くと、iPadではカメラの返事が来なくなった） */
let live=null,shots=0,ids=[],turnNo=0,own=false;const zz=ms=>new Promise(z=>setTimeout(z,ms));
const guide=(t,ok)=>{$('l-m').textContent=t;$('l-m').className=ok?'ok':'';$('l-x').textContent=shots?`終わって\n確かめる`:'やめる';$('l-x').className=shots?'on':''};
const FIRST='レシート全体を画面に入れて\n赤いボタンを押す',showOwn=o=>{$('l-own').hidden=!o};
const endLive=()=>{turnNo++;const n=ids.length;live?.getTracks().forEach(t=>t.stop());live=null;$('l-v').srcObject=null;$('live').hidden=true;$('l-f').style.display='none';
  if(n){go('home');const f=ids.find(i=>S.items.has(i));ids=[];shots=0;if(f)openE(f)}};
const seeCv=document.createElement('canvas'),seeCx=seeCv.getContext('2d',{willReadFrequently:true});let miss=0,lastQ=null,liveQ=[],shooting=false;
const look=()=>{const v=$('l-v'),f=$('l-f');if(!live||!v.videoWidth||$('l-go').disabled)return;const k=300/Math.max(v.videoWidth,v.videoHeight),w=seeCv.width=Math.round(v.videoWidth*k),h=seeCv.height=Math.round(v.videoHeight*k);seeCx.drawImage(v,0,0,w,h);
  due=performance.now()+1200;const p=paper(seeCx.getImageData(0,0,w,h).data,w,h);if(!p)lastQ=null;if(!p){if(++miss>3){f.style.display='none';liveQ=[];if(!shots)guide(Date.now()-messy<900?'紙の端が見つかりません\n1枚だけを机に置いてください':FIRST)}return}
  // 続けて2回、ほぼ同じ場所に見つかった時だけ枠を出す（開いた直後や動いている間の、一瞬のずれを見せない）
  const same=lastQ&&p.q.every(([x,y],i)=>Math.hypot(x-lastQ[i][0],y-lastQ[i][1])<.07);lastQ=p.q;if(!same){if(++miss>1){f.style.display='none';liveQ=[]}return}liveQ=p.q.flat().map(v=>+v.toFixed(3));
  miss=0;const b=$('l-box'),z=Math.min(b.clientWidth/v.videoWidth,b.clientHeight/v.videoHeight),W=v.videoWidth*z,H=v.videoHeight*z,ox=(b.clientWidth-W)/2,oy=(b.clientHeight-H)/2;
  f.firstChild.setAttribute('points',p.q.map(([x,y])=>`${ox+x*W},${oy+y*H}`).join(' '));f.style.display='';if(!shots)guide(Math.max(p.w,p.h)<.4?'もう少し近づけてください\n字がきれいに写ります':'レシートを見つけました\n赤いボタンを押す')};
const looks=()=>{const t=performance.now();if(!tidying)try{look()}catch{}setTimeout(looks,Math.max(220,(performance.now()-t)*1.3))};looks();
const camOk=()=>{const t=live?.getVideoTracks()[0];return !!t&&t.readyState==='live'&&!t.muted};
const openCam=async()=>{if(camOk())return;const mine=++turnNo,late=setTimeout(()=>{if(mine!==turnNo||camOk()||$('live').hidden)return;guide('カメラが開かない時は「やめる」を押して\nもう一度か、「本体のカメラ」を押してください');showOwn(true)},8000);
  live?.getTracks().forEach(t=>t.stop());live=null;$('l-go').disabled=true;
  try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1440}}});
    if(mine!==turnNo||$('live').hidden)s.getTracks().forEach(t=>t.stop()); // 待つ間に「やめる」を押した
    else{live=s;$('l-v').srcObject=s;showOwn(false);guide(shots?`${shots}枚撮れました\n続けて撮れます`:FIRST,!!shots);$('l-v').play().catch(()=>{})}}
  catch{if(mine===turnNo&&!$('live').hidden){guide('カメラを開けませんでした。\n「本体のカメラ」を押してください');showOwn(true)}}
  clearTimeout(late)};
$('l-v').onplaying=()=>{$('l-go').disabled=shooting||shots>=5};
$('f-cam').addEventListener('click',async e=>{if(own){own=false;return}e.preventDefault();if(!$('live').hidden)return;say('');
  // 残りが10分より多ければ、ログインは省く。要る時は、押した時にすぐ始める
  const sign=guguru.left()>600000?null:guguru.login();
  shots=0;ids=[];miss=0;lastQ=null;liveQ=[];$('l-t').hidden=true;$('l-s').hidden=true;$('l-f').style.display='none';$('l-go').disabled=true;showOwn(false);$('live').hidden=false;
  if(sign){guide('グーグルにログインしています…');const mine=turnNo,stuck=setTimeout(()=>{if(mine===turnNo&&!$('live').hidden){guide('ログインの窓が出ない時は「やめる」を押して\nもう一度押してください');showOwn(true)}},8000);
    const r=await sign;clearTimeout(stuck);if(mine!==turnNo||$('live').hidden)return;
    if(['other','no-check'].includes(r.code)){endLive();return say(loginText(r.code))}
    for(let i=0;i<30&&(document.hidden||!document.hasFocus());i++)await zz(100); // 窓が閉じきって、この画面が前に戻ってから
    await zz(200);if(mine!==turnNo||$('live').hidden)return;showOwn(false)}
  guide('カメラを開いています…');if(!navigator.mediaDevices?.getUserMedia){guide('この画面ではカメラを開けません。\n「本体のカメラ」を押してください');return showOwn(true)}
  await openCam()});
$('l-own').onclick=()=>{endLive();own=true;$('f-cam').click()};
$('l-x').onclick=$('l-t').onclick=endLive;
document.addEventListener('visibilitychange',()=>{if($('live').hidden)return;if(document.hidden){if(!guguru.busy())endLive()}
  else setTimeout(()=>{if(guguru.busy()||!live||$('live').hidden)return;camOk()?$('l-v').play().catch(()=>{}):openCam()},400)});
// 静止画が、画面で見えていた向きと違う端末がある（iPadの横向き）。4つの向きのうち、画面の写しにいちばん似た向きへ回す
const turnLike=(photo,seen)=>{const N=128,sm=(from,turn)=>{const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d',{willReadFrequently:true});g.translate(N/2,N/2);g.rotate(turn*Math.PI/2);g.drawImage(from,-N/2,-N/2,N,N);
    const d=g.getImageData(0,0,N,N).data,o=[];for(let i=0;i<d.length;i+=4)o.push(d[i]*.3+d[i+1]*.6+d[i+2]*.1);const m=o.reduce((a,b)=>a+b)/o.length,z=Math.hypot(...o.map(v=>v-m))||1;return o.map(v=>(v-m)/z)};
  const base=sm(seen,0),across=(photo.width>photo.height)!==(seen.width>seen.height),sc=t=>sm(photo,t).reduce((a,v,i)=>a+v*base[i],0),turn=across?(sc(1)>=sc(3)?1:3):sc(2)>sc(0)+.02?2:0;if(!turn)return photo;
  const o=document.createElement('canvas');o.width=turn%2?photo.height:photo.width;o.height=turn%2?photo.width:photo.height;const g=o.getContext('2d',{willReadFrequently:true});g.translate(o.width/2,o.height/2);g.rotate(turn*Math.PI/2);g.drawImage(photo,-photo.width/2,-photo.height/2);return o};
// 静止画で撮れる端末ではそれも渡す（画面の写しより細かい時だけ、take が使う）
const snap=async()=>{const v=$('l-v'),c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);
  if(window.ImageCapture)try{const b=await Promise.race([new ImageCapture(live.getVideoTracks()[0]).takePhoto(),new Promise((_,x)=>setTimeout(x,1500))]);if(b?.size)return[b,c]}catch{}return[c,null]};
$('l-go').onclick=async()=>{if(!live||!$('l-v').videoWidth||shots>=5||shooting)return;shooting=true;$('l-go').disabled=true;$('l-x').disabled=true;guide('そのまま動かさないで…');const lq=liveQ,t=Date.now(),v0=$('l-v'),tc=document.createElement('canvas'),tk=640/Math.max(v0.videoWidth,v0.videoHeight);tc.width=v0.videoWidth*tk;tc.height=v0.videoHeight*tk;tc.getContext('2d').drawImage(v0,0,0,tc.width,tc.height);const thumb=tc.toDataURL('image/jpeg',.7),[b,seen]=await snap();shooting=false;$('l-x').disabled=false;if(!live)return;piron();
  shots++;const no=shots,T=$('l-t'),z=$('l-s');T.hidden=false;T.querySelector('img').src=thumb;T.querySelector('b').textContent=no;
  // 撮れたら待たせない。その場の絵をすぐ左下へ飛ばし、きれいにした絵ができたら左下で差し替える
  z.src=thumb;z.hidden=false;const R=z.getBoundingClientRect(),Q=T.getBoundingClientRect();z.animate([{transform:'none',opacity:1},{transform:`translate(${Q.left+Q.width/2-R.left-R.width/2}px,${Q.top+Q.height/2-R.top-R.height/2}px) scale(.12)`,opacity:.7}],{duration:240,easing:'ease-in'}).onfinish=()=>{z.hidden=true};
  ids.push(take(b,{seen,lq,shotMs:Date.now()-t,onScan:u=>{if(live&&no===shots)T.querySelector('img').src=u}}));
  guide(shots<5?`${shots}枚撮れました\n続けて撮れます`:'5枚撮れました\n下のボタンで確かめに進んでください',true);if(shots<5)$('l-go').disabled=false};


for(const i of ['f-cam','f-pick'])$(i).onchange=e=>{const f=[...e.target.files];e.target.value='';if(f.length)add(f)};
$('demo').onclick=()=>{go('home');const c=document.createElement('canvas');c.width=620;c.height=900;const g=c.getContext('2d');g.fillStyle='#fbfaf5';g.fillRect(0,0,620,900);g.fillStyle='#222';
  const T=(t,x,y,s,a='left')=>{g.font=`500 ${s}px sans-serif`;g.textAlign=a;g.fillText(t,x,y)};const d=new Date();
  T('みほんホームセンター',310,90,42,'center');T('今治みほん店',310,140,28,'center');T(`${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 10:24`,310,200,26,'center');T('領 収 書',310,265,36,'center');
  [['パーツクリーナー 3本','1,140'],['軍手 10双','598'],['ウエス 1kg','462']].forEach(([a,b],i)=>{T(a,50,345+i*55,28);T('¥'+b,570,345+i*55,28,'right')});
  g.fillRect(50,490,520,3);T('合計',50,555,44);T('¥2,200',570,555,44,'right');T('（内消費税等10%　¥200）',570,600,24,'right');T('現金　お預かり',50,670,28);T('¥5,000',570,670,28,'right');T('お釣り',50,715,28);T('¥2,800',570,715,28,'right');T('これは練習用の見本です',310,830,24,'center');
  c.toBlob(b=>add([b],true),'image/jpeg',.9)};

const step=n=>{let [y,m]=S.m.split('-').map(Number);m+=n;if(m<1){m=12;y--}if(m>12){m=1;y++}S.m=y+'-'+String(m).padStart(2,'0');$('csvbox').hidden=true;$('scr').scrollTop=0;draw()};
$('pm').onclick=()=>step(-1);$('nm').onclick=()=>step(1);$('q').oninput=e=>{S.q=e.target.value;draw()};
$('csv').onclick=async()=>{const l=done(S.m).reverse();if(!l.length)return;
  // 先頭が = + - @ の字は、表計算ソフトで式として動かないよう ' を付ける
  const c=v=>{v=String(v??'');if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
  const t=[['日付','店','科目','金額（税込み）','うち8%対象','支払い','中身'],...l.map(([,x])=>[x.date,x.store,x.kamoku,x.total,x.total8||0,x.pay,x.memo])].map(r=>r.map(c).join(',')).join('\r\n');
  const show=m=>{$('csvbox').hidden=false;$('csvbox').value=t;$('scr').scrollTop=0;$('csvmsg').textContent=m};
  try{const f=new File(['\ufeff'+t],`パシャ帳_${S.m}.csv`,{type:'text/csv'});if(/iPhone|iPad|Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1&&navigator.canShare?.({files:[f]}))await navigator.share({files:[f]});else{const a=document.createElement('a'),u=URL.createObjectURL(f);a.href=u;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}$('csvmsg').textContent='書き出しました。'}catch(e){if(e?.name==='AbortError')return;show('ファイルにできませんでした。下の文字を長押しでコピーしてください。')}};
const opts=K.map(k=>`<option>${k}</option>`).join('');$('e-kamoku').innerHTML='<option value="">選ぶ</option>'+opts;$('rk').innerHTML=opts;
$('addr').onsubmit=e=>{e.preventDefault();if(!$('rn').value.trim())return $('rn').focus();putRule($('rn').value,$('rk').value);$('rn').value=''};
$('rules').onchange=e=>{if(e.target.dataset.n)putRule(e.target.dataset.n,e.target.value)};
$('cands').onchange=e=>{if(e.target.dataset.n)putRule(e.target.dataset.n,e.target.value)};
$('rules').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.textContent==='消す'){b.textContent='本当に';return}putRule(b.dataset.n,'',true)};

// グーグル：どのアカウントに入れているか。変える時は、この端末の中身を消してから（お店のドライブの物は消えない）
const drawAcc=()=>{const m=guguru.mail();$('acc-t').textContent=m?'保存先：'+m:'グーグルにまだつないでいません';$('acc').textContent=m?(guguru.alive()?'別のグーグルにする':'ログイン'):'ログイン';$('acc').dataset.ok=''};
$('acc').onclick=async()=>{const b=$('acc');if(b.textContent==='ログイン')return void(await signIn(t=>{$('acc-t').textContent=t})&&drawAcc());
  const n=pend().length+all().filter(([,x])=>x.st!=='done'&&!x.demo).length;if(n||dv.del.size)return void($('acc-t').textContent=`まだ終わっていない物が${n||dv.del.size}つあります。先に確定して、ドライブに入れてください。`);
  if(!b.dataset.ok){b.dataset.ok='1';b.textContent='もう一度押すと変える';$('acc-t').textContent='この端末の中の帳簿を消します。ドライブの物は残ります。';return}
  guguru.out();for(const k of ['account','token'])memo1.set(longBox,k,null);await naka.clear();location.reload()};
$('see').onclick=async()=>{const m=$('see-m');if(!m.value.trim()||!m.checkValidity())return m.focus();const t=x=>{$('see-t').textContent=x};if(!guguru.alive()&&!await signIn(t))return;try{await dora.share(await place('root'),m.value.trim());memo1.set(longBox,'lisa',m.value.trim());t('「パシャ帳」のフォルダだけを見せました')}catch(e){t(DE[e?.code]||DE.tool)}};
$('see-m').value=memo1.get(longBox,'lisa')||'';

// ログインできた時に、待っていた物を進める
guguru.whenIn(()=>{dv.err=hinNg='';if(!$('more').hidden)drawAcc();draw();for(const [id,x] of S.items)if(x.st==='check'&&x.again==='login')reread(id);if(S.open)bring(S.open);kick(true)});
setInterval(()=>{if(S.tab==='book')drawDrv();if(S.tab==='home')drawHin()},30000);

// 開いた時の時間（ミリ秒）
const tm={js:Math.round(performance.now())},times=[];
const showTimes=()=>{const a=times,f=v=>((v||0)/1000).toFixed(1)+'秒',md=k=>{const v=a.map(x=>x[k]||0).sort((x,y)=>x-y);return f(v[v.length>>1])};
  $('tms').innerHTML=a.length?`<table><tr><th>開いた時</th><th>画面が出る</th><th>全部そろう</th></tr><tr><td>真ん中（${a.length}回）</td><td class="num">${md('paint')}</td><td class="num">${md('all')}</td></tr></table>`:'次に開いた時から、ここに出ます。'};
draw();
const hear={receipts:l=>{const seen=new Set();for(const {id,data} of l){seen.add(id);if(!S.wait[id]&&!S.busy.has(id))S.items.set(id,data)}for(const id of [...S.items.keys()])if(!seen.has(id)&&!S.local.has(id)&&!S.busy.has(id)&&!S.wait[id])S.items.delete(id)},
  rules:l=>{for(const {id,data} of l)S.rules.set(id,data)},bad:l=>{S.bads.clear();for(const {id,data} of l)S.bads.set(id,data)},
  settings:l=>{const x=l.find(d=>d.id==='shop')?.data;if(x&&!shT){S.shop={name:String(x.name||'').slice(0,16),color:x.color};paint()}},
  drive:l=>{dv.del.clear();for(const {id,data} of l)if(id==='cfg'){dv.cfg={...data,ids:{...data.ids,...dv.cfg.ids},t:{...data.t,...dv.cfg.t}}}else dv.del.set(id,data)}};
ready=(async()=>{try{for(const k in hear){hear[k](await naka.list(k));naka.listen(k,l=>{hear[k](l);draw()})}
    db={doc:p=>({set:v=>naka.set(p,v),delete:()=>naka.del(p)})}}
  catch{say('この画面では保存できません。ふつうの画面（シークレットでない）で開いてください。');return}
  for(const {data} of await naka.list('times').catch(()=>[]))times.push(data);
  for(const [id,x] of S.items){if(x.st==='read')put(id,{st:'check',err:'読み取りが途中で止まりました。もう一度読むか、手で入れてください。',again:guguru.alive()?'read':'login'})}
  draw();
  // ドライブに入れ終わって60日たった写真は、この端末からは消す（見る時は、お店のドライブから取ってくる）
  for(const [id,x] of S.items)if(x.st==='done'&&!x.demo&&x.asset&&x.dr?.p&&(!x.orig||x.dr.o)&&!need(x)&&(!S.bads.has(id)||S.bads.get(id).up)&&Date.now()-(x.doneAt||x.at)>60*864e5){for(const a of [x.asset,x.orig])if(a)await naka.dropPhoto(a).catch(()=>{});put(id,{asset:'',orig:''})}
  tm.all=Math.round(performance.now());tm.paint=Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0);
  const keep=times.sort((a,b)=>b.at-a.at);db.doc('times/t'+Date.now().toString(36)).set({at:Date.now(),...tm}).catch(()=>{});if(keep.length>60)for(const {id} of (await naka.list('times')).slice(0,-60))naka.del('times/'+id);
  navigator.storage?.persist?.().catch(()=>{});kick(true)})();

// 端末が古いページを覚えていることがある（10分ほど）。開いた時に今の版を見に行き、違えば開き直す。
// 直す時は index.html の「ban」と、4つの「?v=」を同じ番号に上げること
(async()=>{try{const mine=document.querySelector('meta[name=ban]').content,page=await(await fetch(HERE+'?look='+Date.now(),{cache:'no-store'})).text(),v=/name="ban" content="([\w-]+)"/.exec(page)?.[1];
  if(!v||v===mine||memo1.get(shortBox,'moved')===v)return;await ready;
  if(guguru.busy()||!$('live').hidden||S.open||S.busy.size||dv.run||all().some(([,x])=>x.st==='read'))return; // もう使い始めていたら、次に開いた時にする
  memo1.set(shortBox,'moved',v);location.replace(HERE+'?v='+v)}catch{/* 電波がなければ、今の版のまま使う */}})();
}

