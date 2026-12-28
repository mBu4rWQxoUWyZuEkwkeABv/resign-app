'use strict';
// レシートの枠を探す所と、切り抜いて白くする所。もとはパシャ帳の試し版（版 1798261112-d668）。1の6から、ここだけで直している（試し版とは中身が違う）。
let messy = 0, due = 0; // due：枠探しを打ち切る時刻
// 白い紙を探す。{x,y,w,h,q:四隅}（0〜1）か null。明るさだけで見つからない時は、紙と色合いの違う所（机の照り返し・指）を暗くして、もう一度探す
const find=(px,w,h)=>{const n=w*h,g=new Uint8Array(n),hs=new Uint32Array(256);let nc=0;for(let i=0;i<n;i++){const a=px[i*4],b=px[i*4+1],c=px[i*4+2],M=Math.max(a,b,c),v=Math.max(0,M-1.3*(M-Math.min(a,b,c)))|0;g[i]=v}
  const m0=messy,r=core(g,w,h);if(performance.now()>due)return r;
  for(let y=h*.25|0;y<h*.75;y++)for(let x=w*.2|0;x<w*.8;x++){hs[g[y*w+x]]++;nc++}let t=255,m=0;while(t>0&&(m+=hs[t])<nc*.05)t--;if(t<70)return r;t*=.75;
  const A=[],B=[],lg=(p,q)=>Math.log((p+8)/(q+8)),md=a=>a.sort((x,y)=>x-y)[a.length>>1]||0;for(let y=h*.25|0;y<h*.75;y+=2)for(let x=w*.2|0;x<w*.8;x+=2){const i=y*w+x;if(g[i]>t){const k=i*4;A.push(lg(px[k+2],px[k]));B.push(lg(px[k+1],px[k]))}}
  const g0=g.slice(),a0=md(A),b0=md(B);for(let i=0;i<n;i++){const k=i*4,d=Math.abs(lg(px[k+2],px[k])-a0)+Math.abs(lg(px[k+1],px[k])-b0);g[i]=g[i]*Math.max(0,1-Math.max(0,d-0.08)*6)}
  const r2=core(g,w,h);if(r2)messy=m0;if(!r||!r2)return r||r2;
  // 両方見つかって、色で見た方が少しだけ内側なら、その差は照り返しなので、内側を使う
  const ar=q=>{let A=0;for(let i=0;i<4;i++){const u=q[i],v=q[(i+1)%4];A+=u[0]*v[1]-v[0]*u[1]}return A/2},k=ar(r2.q)/ar(r.q),ins=r2.q.every(([x,y])=>r.q.every((a,i)=>{const b=r.q[(i+1)%4],X=(b[0]-a[0])*w,Y=(b[1]-a[1])*h,l=Math.hypot(X,Y)||1;return((x-a[0])*w*Y-(y-a[1])*h*X)/l<=Math.max(w,h)*.015}));
  const flip=!ins&&k>1.02&&k<1.4&&r.q.every(([x,y])=>r2.q.every((a,i)=>{const b=r2.q[(i+1)%4],X=(b[0]-a[0])*w,Y=(b[1]-a[1])*h,l=Math.hypot(X,Y)||1;return((x-a[0])*w*Y-(y-a[1])*h*X)/l<=Math.max(w,h)*.015}));
  if(!flip&&(!ins||k<.12||k>.97))return r;
  // ただし、差の所に紙と同じ色の明るい所が残るなら紙の一部（黒い帯の上のロゴなど）なので、切らない
  const inq=(q,x,y,m)=>q.every((a,i)=>{const b=q[(i+1)%4],X=(b[0]-a[0])*w,Y=(b[1]-a[1])*h,l=Math.hypot(X,Y)||1;return((x-a[0]*w)*Y-(y-a[1]*h)*X)/l<=m});let c=0,same=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(flip?inq(r2.q,x,y,-2)&&!inq(r.q,x,y,2):inq(r.q,x,y,-2)&&!inq(r2.q,x,y,2)){c++;const i=y*w+x;if(g0[i]>t*.9&&g[i]>g0[i]*.7)same++}
  // 色の方が少し広く、その差がほとんど紙の色なら、明るさの方が紙を切っているので広い方。色の方がずっと小さい時は、照り返しの紙でない色がはっきりしていて、枠の確かさも負けない時だけ
  if(flip)return same>c*.6?r2:r;
  return same<c*.15&&(k>=.72||r2.s>r.s*.9)?r2:r};
const core=(g,w,h)=>{
  const n=w*h,hs=new Uint32Array(256);for(let i=0;i<n;i++)hs[g[i]]++;
  let sum=0,sb=0,wb=0,best=0,lo=0,gap=0;for(let i=0;i<256;i++)sum+=i*hs[i];for(let i=0;i<256;i++){wb+=hs[i];if(!wb||wb===n)continue;sb+=i*hs[i];const l=sb/wb,u=(sum-sb)/(n-wb),q=wb*(n-wb)*(l-u)**2;if(q>best){best=q;lo=l;gap=u-l}}
  if(gap<30)return null;let mx=255,m=0;while(mx>0&&(m+=hs[mx])<n*.01)mx--;
  // 辺の内と外の明るさの差。机の反射は差が小さいので、ここで落ちる
  const at=(x,y)=>g[Math.min(h-1,Math.max(0,Math.round(y)))*w+Math.min(w-1,Math.max(0,Math.round(x)))],edge=q=>{const e=q.map((a,i)=>{const b=q[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l,o=[];for(let k=1;k<16;k++){const x=a[0]+(b[0]-a[0])*k/16,y=a[1]+(b[1]-a[1])*k/16;let i1=0,o1=255;for(const d of [2,3,4,5])i1=Math.max(i1,at(x-nx*d,y-ny*d));for(const d of [2,3,4])o1=Math.min(o1,at(x+nx*d,y+ny*d));o.push(i1-o1)}o.sort((p,q)=>p-q);return Math.min(1,Math.max(0,o[7]/((mx-lo)*.5||1)))}).sort((p,q)=>p-q);return(e[0]*2+e[1]+e[2]+e[3])/5};
  const square=q=>{const L=q.map((a,i)=>{const b=q[(i+1)%4];return[b[0]-a[0],b[1]-a[1],Math.hypot(b[0]-a[0],b[1]-a[1])||1]});let r=1;for(let i=0;i<4;i++){const u=L[i],v=L[(i+1)%4];r=Math.min(r,1-Math.abs((u[0]*v[0]+u[1]*v[1])/u[2]/v[2]))}return r*Math.min(L[0][2],L[2][2])/Math.max(L[0][2],L[2][2])*Math.min(L[1][2],L[3][2])/Math.max(L[1][2],L[3][2])};
  // 各辺を、紙の点がほぼ全部入る所まで外へ広げる（端の字を切らないため）
  const wide=({q,x0,x1,y0,y1,lab,id})=>{const L=q.map((a,i)=>{const b=q[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l,o=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(lab[y*w+x]===id){const d=(x+.5-a[0])*nx+(y+.5-a[1])*ny;if(d>0)o.push(d)}
      o.sort((m,n)=>n-m);const d=Math.min((o[Math.floor(l*.12)]||0)+.5,Math.max(w,h)*.03);return[nx,ny,nx*a[0]+ny*a[1]+d]});
    return L.map((m,i)=>{const p=L[(i+3)%4],D=p[0]*m[1]-p[1]*m[0];return Math.abs(D)<.2?q[i]:[Math.min(w,Math.max(0,(p[2]*m[1]-p[1]*m[2])/D)),Math.min(h,Math.max(0,(p[0]*m[2]-p[2]*m[0])/D))]})};
  // 明るさの境目をいくつも変えて試し、いちばん「四角くて、縁がはっきりした物」を選ぶ
  let top=null;const top2=[],blobs=[],step=(mx-lo)/11;for(const z of [5,4,6,3,7,2,8,9]){if(performance.now()>due)break;const th=lo+step*z,lab=new Int32Array(n),st=[];let id=0;
    for(let s0=0;s0<n;s0++){if(lab[s0]||g[s0]<=th)continue;lab[s0]=++id;st.push(s0);const t={id,lab,c:0,g:0,x0:w,x1:0,y0:h,y1:0,k:[1e9,-1e9,-1e9,1e9],q:[]};
      while(st.length){const p=st.pop(),x=p%w,y=p/w|0,a=x+y,b=x-y;t.c++;t.g+=g[p];if(x<t.x0)t.x0=x;if(x>t.x1)t.x1=x;if(y<t.y0)t.y0=y;if(y>t.y1)t.y1=y;
        if(a<t.k[0]){t.k[0]=a;t.q[0]=[x,y]}if(b>t.k[1]){t.k[1]=b;t.q[1]=[x+1,y]}if(a>t.k[2]){t.k[2]=a;t.q[2]=[x+1,y+1]}if(b<t.k[3]){t.k[3]=b;t.q[3]=[x,y+1]}
        const go=j=>{if(!lab[j]&&g[j]>th){lab[j]=id;st.push(j)}};if(x>0)go(p-1);if(x<w-1)go(p+1);if(y>0)go(p-w);if(y<h-1)go(p+w)}
      const bw=t.x1-t.x0+1,bh=t.y1-t.y0+1;if(t.c<n*.012||t.g/t.c<85||bw*bh>n*.93||(t.x0<2)+(t.y0<2)+(t.x1>w-3)+(t.y1>h-3)>2)continue;
      let a=0;for(let i=0;i<4;i++){const u=t.q[i],v=t.q[(i+1)%4];a+=u[0]*v[1]-v[0]*u[1]}t.A=Math.abs(a)/2;const f=t.c/(t.A||1);t.quad=f>.7&&f<1.12;
      if(!t.quad){if(t.c<bw*bh*.6)continue;t.q=[[t.x0,t.y0],[t.x1+1,t.y0],[t.x1+1,t.y1+1],[t.x0,t.y1+1]]}
      if(square(t.q)<.3||edge(t.q)<.15)continue;t.Q=t.quad?wide(t):t.q;const e=edge(t.Q),r=square(t.Q);if(e<.3||r<.3)continue;
      t.s=Math.sqrt(t.c)*r*e*e*(t.quad?1:.6)*(1.3-Math.hypot((t.x0+t.x1)/2/w-.5,(t.y0+t.y1)/2/h-.5));blobs.push(t)}}
  // 反射が紙とくっついている時のため、紙のまっすぐな4本の縁からも探す
  const gm=(mx-lo)*.5||1,frac=q=>{let m=1;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l,K=Math.max(12,Math.min(40,l/2|0));let c=0;for(let k=1;k<=K;k++){const t=k/(K+1),x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;let I=0,O=255;for(const d of [1.5,2.5,3.5])I=Math.max(I,at(x-nx*d,y-ny*d));for(const d of [1,2,3])O=Math.min(O,at(x+nx*d,y+ny*d));if(I-O>gm*.3)c++}m=Math.min(m,c/K)}return m};
  {const NA=120,D=Math.ceil(Math.hypot(w,h)),NR=2*D+1,ac=new Float32Array(NA*NR),cs=[],sn=[];for(let i=0;i<NA;i++){cs[i]=Math.cos(i*Math.PI*2/NA);sn[i]=Math.sin(i*Math.PI*2/NA)}
    for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const i=y*w+x,gx=g[i+1-w]+2*g[i+1]+g[i+1+w]-g[i-1-w]-2*g[i-1]-g[i-1+w],gy=g[i+w-1]+2*g[i+w]+g[i+w+1]-g[i-w-1]-2*g[i-w]-g[i-w+1],m=Math.hypot(gx,gy);if(m<gm*1.1)continue;const v=Math.min(m,gm*3),a0=Math.round(Math.atan2(gy,gx)/(Math.PI*2)*NA)+NA;for(let d=-3;d<4;d++){const a=(a0+d)%NA;ac[a*NR+Math.round(x*cs[a]+y*sn[a])+D]+=v}}
    const L=[];for(let k=0;k<34;k++){let b=0,bi=-1;for(let i=0;i<ac.length;i++)if(ac[i]>b){b=ac[i];bi=i}if(b<gm*20)break;const a=bi/NR|0,r=bi%NR-D;L.push([a,r,b]);for(let d=-3;d<4;d++)for(let e=-3;e<4;e++){const j=((a+d+NA)%NA)*NR+r+e+D;if(j>=0&&j<ac.length)ac[j]=0}}
    const df=(a,b)=>{const d=((a-b)%NA+NA)%NA;return d>NA/2?d-NA:d},X=(p,q)=>{const d=cs[p[0]]*sn[q[0]]-sn[p[0]]*cs[q[0]];return[(p[1]*sn[q[0]]-sn[p[0]]*q[1])/d,(cs[p[0]]*q[1]-p[1]*cs[q[0]])/d]},Mn=Math.min(w,h)*.1;
    for(const a of L){if(Math.abs(df(a[0],0))>15)continue;for(const c of L){if(performance.now()>due)break;if(Math.abs(Math.abs(df(c[0],a[0]))-60)>5||-c[1]-a[1]<Mn)continue;for(const t of L){if(Math.abs(df(t[0],a[0])-30)>7)continue;for(const b of L){if(Math.abs(df(b[0],a[0])+30)>7||-b[1]-t[1]<Mn)continue;
      const q=[X(a,t),X(t,c),X(c,b),X(b,a)];if(q.some(([x,y])=>x<-2||y<-2||x>w+2||y>h+2))continue;let A=0;for(let i=0;i<4;i++){const u=q[i],v=q[(i+1)%4];A+=u[0]*v[1]-v[0]*u[1]}A/=2;if(A<n*.012||A>n*.93)continue;const R=square(q);if(R<.55)continue;const fr=frac(q);if(fr<.6)continue;const e=edge(q);if(e<.3)continue;
      let G=0,U=0,K=0;for(let u=1;u<8;u++)for(let v=1;v<8;v++){const f=u/8,k=v/8,x=(q[0][0]*(1-f)+q[1][0]*f)*(1-k)+(q[3][0]*(1-f)+q[2][0]*f)*k,y=(q[0][1]*(1-f)+q[1][1]*f)*(1-k)+(q[3][1]*(1-f)+q[2][1]*f)*k;const z=at(x,y);G+=z;K++;if(z>lo+(mx-lo)*.35)U++}if(G/K<85||U/K<.7)continue;
      const cx=(q[0][0]+q[2][0])/2/w-.5,cy=(q[0][1]+q[2][1])/2/h-.5,sc=Math.sqrt(A)*R*e*e*fr*(1.3-Math.hypot(cx,cy));const xs=q.map(p=>p[0]),ys=q.map(p=>p[1]);(top2.push({s:sc,Q:q,x0:Math.min(...xs),x1:Math.max(...xs)-1,y0:Math.min(...ys),y1:Math.max(...ys)-1}))}}}}}
  // 画面の端に乗る物・ゆがんだ物（指や、ほかの紙まで拾った物）しか無い時は、枠を出さない。きちんとした四角が負けずにあれば、そちらを使う
  const bd=([x,y])=>[x<w*.012,x>w*.988,y<h*.012,y>h*.988],off=Q=>{const c=[0,0,0,0];for(const p of Q)bd(p).forEach((v,i)=>{if(v)c[i]++});return c.some(v=>v>1)||square(Q)<.6};
  let blob=null,ng=0;for(const t of blobs){t.s*=frac(t.Q);if(off(t.Q))ng=Math.max(ng,t.s);else if(!blob||t.s>blob.s)blob=t}top=blob;for(const t of top2)if(off(t.Q))ng=Math.max(ng,t.s);else if(!top||t.s>top.s)top=t;
  if(ng&&(!top||top.s<ng*1)){messy=Date.now();return null}
  // 黒い帯などを端と間違えて、紙の一部だけを囲んでいないか。外側にも同じ明るさの紙が続く大きい枠があれば、そちらにする
  if(top){const all2=blob&&blob!==top?[...top2,blob]:top2,ins=(q,x,y,m)=>q.every((a,i)=>{const b=q[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return(x-a[0])*(b[1]-a[1])/l-(y-a[1])*(b[0]-a[0])/l<=m}),ar=q=>{let A=0;for(let i=0;i<4;i++){const u=q[i],v=q[(i+1)%4];A+=u[0]*v[1]-v[0]*u[1]}return A/2},mid=t=>{const o=[];for(let y=t.y0;y<=t.y1;y+=2)for(let x=t.x0;x<=t.x1;x+=2)if(ins(t.Q,x,y,-2))o.push(at(x,y));o.sort((a,b)=>a-b);return o[o.length>>1]||0};
    for(let k=0;k<3;k++){const A=ar(top.Q),B=mid(top)*.8;let nx=null;for(const t of all2){const T=ar(t.Q);if(T<A*1.04||T>A*2.2||nx&&t.s<=nx.s||t.s<top.s*.45||!top.Q.every(([x,y])=>ins(t.Q,x,y,Math.max(w,h)*.02)))continue;let c=0,n1=0;for(let y=t.y0;y<=t.y1;y+=2)for(let x=t.x0;x<=t.x1;x+=2)if(ins(t.Q,x,y,-2)&&!ins(top.Q,x,y,2)){n1++;if(at(x,y)>B)c++}if(n1>8&&c/n1>.6)nx=t}if(!nx)break;top=nx}}
  if(!top)return null;let {x0,x1,y0,y1,Q}=top;
  // 縁から探した時は、1辺ずつ両端を少し動かして、いちばん明暗のはっきりした所に合わせる（端の字を切らないため）
  if(top2.includes(top)){const bl=(x,y)=>{x=Math.min(w-1.01,Math.max(0,x));y=Math.min(h-1.01,Math.max(0,y));const a=x|0,b=y|0,f=x-a,k=y-b,i=b*w+a;return(g[i]*(1-f)+g[i+1]*f)*(1-k)+(g[i+w]*(1-f)+g[i+w+1]*f)*k},Z=Math.max(w,h)/220,
      E=Q.map((a,i)=>{const b=Q[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l;let bs=-1,B=[0,0];for(let u=-2;u<=6;u++)for(let v=-2;v<=6;v++){const du=u*.6*Z,dv=v*.6*Z;let c=0;for(let k=1;k<24;k++){const t=k/24,d=du+(dv-du)*t,x=a[0]+(b[0]-a[0])*t+nx*d,y=a[1]+(b[1]-a[1])*t+ny*d;c+=Math.min(gm*1.2,Math.max(0,bl(x-nx*Z,y-ny*Z)-bl(x+nx*Z,y+ny*Z)))}if(c>bs){bs=c;B=[du,dv]}}const o=.5*Z;return[[a[0]+nx*(B[0]+o),a[1]+ny*(B[0]+o)],[b[0]+nx*(B[1]+o),b[1]+ny*(B[1]+o)]]});
    const cr=([a,b],[c,d])=>{const p=b[0]-a[0],q=b[1]-a[1],r=d[0]-c[0],s=d[1]-c[1],D=p*s-q*r;const t=((c[0]-a[0])*s-(c[1]-a[1])*r)/D;return[Math.min(w,Math.max(0,a[0]+p*t)),Math.min(h,Math.max(0,a[1]+q*t))]};
    Q=[cr(E[3],E[0]),cr(E[0],E[1]),cr(E[1],E[2]),cr(E[2],E[3])];const xs=Q.map(p=>p[0]),ys=Q.map(p=>p[1]);x0=Math.min(...xs);x1=Math.max(...xs)-1;y0=Math.min(...ys);y1=Math.max(...ys)-1}
  // 辺が画面の端に乗っている・ゆがみが大きい枠は、ほかの紙や台紙まで拾っている。間違った枠は出さず、切り抜きもしない
  if(off(Q)){messy=Date.now();return null}
  return{s:top.s,x:x0/w,y:y0/h,w:(x1-x0+1)/w,h:(y1-y0+1)/h,q:Q.map(([x,y])=>[x/w,y/h])}};
// 見つけた枠を、紙の色の境目に寄せる。机の照り返しが紙とつながって、枠が机の方へ広がる時のため。寄せた方が縁がはっきりする辺だけ動かす
const fit=(px,w,h,q0)=>{const Q=q0.map(([x,y])=>[x*w,y*h]),n=w*h,L=new Uint8Array(n),B=new Uint8Array(n*3);
  // 字を消すため、まわり3×3のいちばん明るい点を使う
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let b=-1,k=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=w||Y>=h)continue;const z=(Y*w+X)*4,v=Math.max(px[z],px[z+1],px[z+2]);if(v>b){b=v;k=z}}const i=y*w+x;L[i]=b;B[i*3]=px[k];B[i*3+1]=px[k+1];B[i*3+2]=px[k+2]}
  const lg=(p,r)=>Math.log((p+8)/(r+8)),md=a=>a.sort((x,y)=>x-y)[a.length>>1]||0,at=(x,y)=>Math.min(h-1,Math.max(0,y|0))*w+Math.min(w-1,Math.max(0,x|0)),mix=(u,v)=>[0,1].map(c=>(Q[0][c]*(1-u)+Q[1][c]*u)*(1-v)+(Q[3][c]*(1-u)+Q[2][c]*u)*v);
  const A=[],C=[],V=[];for(let u=.3;u<.95;u+=.05)for(let v=.15;v<.9;v+=.05){const i=at(...mix(u,v));A.push(lg(B[i*3+2],B[i*3]));C.push(lg(B[i*3+1],B[i*3]));V.push(L[i])}
  const a0=md(A),c0=md(C),v0=md(V),isP=i=>L[i]>v0*.6&&Math.abs(lg(B[i*3+2],B[i*3])-a0)+Math.abs(lg(B[i*3+1],B[i*3])-c0)<.13;
  // 辺の内と外の色の差（0〜1）
  const step=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l;let s=0;for(let k=1;k<30;k++){const x=a[0]+(b[0]-a[0])*k/30,y=a[1]+(b[1]-a[1])*k/30;s+=(isP(at(x-nx*2.5,y-ny*2.5))?1:0)-(isP(at(x+nx*2.5,y+ny*2.5))?1:0)}return s/29};
  const E=Q.map((a,i)=>[a,Q[(i+1)%4]]);let moved=false;
  for(let i=0;i<4;i++){const [a,b]=E[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,o=E[(i+2)%4],D=Math.min(...[0,1].map(k=>Math.abs((o[k][0]-a[0])*nx+(o[k][1]-a[1])*ny))),pts=[];
    for(let k=1;k<26;k++){const t=k/26,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,lo=-D*.05;let c=0,top=0,d0=lo;for(let d=lo;d<D*.4;d+=.5){c+=isP(at(x+nx*d,y+ny*d))?-1:1;if(c>top){top=c;d0=d+.5}}pts.push([t,d0])}
    // 外れた点に引っぱられない直線
    const sl=[];for(let p=0;p<pts.length;p++)for(let r=p+5;r<pts.length;r++)sl.push((pts[r][1]-pts[p][1])/(pts[r][0]-pts[p][0]));const m=md(sl),c=md(pts.map(([t,d])=>d-m*t)),hit=pts.filter(([t,d])=>Math.abs(d-m*t-c)<1.8).length;
    if(hit<16||Math.max(Math.abs(c),Math.abs(c+m))<2)continue;const e=[[a[0]+nx*c,a[1]+ny*c],[b[0]+nx*(c+m),b[1]+ny*(c+m)]];if(step(...e)<Math.max(.6,step(a,b)+.12))continue;E[i]=e;moved=true}
  if(!moved)return null;
  const X=([a,b],[c,d])=>{const p=b[0]-a[0],q=b[1]-a[1],r=d[0]-c[0],s=d[1]-c[1],t=((c[0]-a[0])*s-(c[1]-a[1])*r)/(p*s-q*r);return[a[0]+p*t,a[1]+q*t]},R=[0,1,2,3].map(i=>X(E[(i+3)%4],E[i]));
  return R.every(([x,y])=>x>-2&&y>-2&&x<w+2&&y<h+2)?R.map(([x,y])=>[Math.min(1,Math.max(0,x/w)),Math.min(1,Math.max(0,y/h))]):null};
// 机の照り返しは、紙と違って縁がぼんやりしている。四辺のうち、はっきりした縁が足りない物は紙ではない
const real=(px,w,h,q0)=>{const Q=q0.map(([x,y])=>[x*w,y*h]),v=(x,y)=>{x=Math.min(w-2,Math.max(1,Math.round(x)));y=Math.min(h-2,Math.max(1,Math.round(y)));let s=0;for(const [i,j,k] of [[0,0,4],[1,0,1],[-1,0,1],[0,1,1],[0,-1,1]]){const z=((y+j)*w+x+i)*4;s+=k*Math.max(px[z],px[z+1],px[z+2])}return s/8},md=a=>a.sort((x,y)=>x-y)[a.length>>1];
  const C=[],K=[];for(let i=0;i<4;i++){const a=Q[i],b=Q[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l,c=[],s=[];
    for(let k=0;k<25;k++){const t=.08+.84*k/24,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,g=(f,...ds)=>f(...ds.map(d=>v(x+nx*d,y+ny*d))),I=g(Math.max,-1.5,-2.5,-3.5,-4.5),O=g(Math.min,1.5,2.5,3.5),I8=g(Math.max,-6,-8,-10,-12),O8=g(Math.min,6,8,10);c.push((I-O)/(I+8));s.push((I-O)/Math.max(8,Math.max(I,I8)-Math.min(O,O8)))}C.push(md(c));K.push(md(s))}
  let A=0;for(let i=0;i<4;i++){const a=q0[i],b=q0[(i+1)%4];A+=(a[0]*b[1]-b[0]*a[1])/2}
  // 白っぽい机の上の紙も差が小さいので、差が小さい時は縁のはっきりさで見る。小さい枠は間違いが多いので厳しく
  C.sort((x,y)=>x-y);K.sort((x,y)=>x-y);return!(C[3]<.24&&K[1]+K[2]<(A<.08?1.38:1.05)||C[3]>=.24&&C[2]<.2&&K[2]<.7)};
const paper=(px,w,h)=>{const r=find(px,w,h);if(!r)return r;const q=fit(px,w,h,r.q);if(q){const xs=q.map(p=>p[0]),ys=q.map(p=>p[1]);r.q=q;r.x=Math.min(...xs);r.y=Math.min(...ys);r.w=Math.max(...xs)-r.x;r.h=Math.max(...ys)-r.y}return real(px,w,h,r.q)?r:null};
// 切り抜いて、まっすぐにして、紙を白くする。紙が見つからなければ null
const seek=cv=>{due=performance.now()+1800;const k=360/Math.max(cv.width,cv.height),s=document.createElement('canvas'),sw=s.width=Math.round(cv.width*k),sh=s.height=Math.round(cv.height*k),sx=s.getContext('2d',{willReadFrequently:true});sx.drawImage(cv,0,0,sw,sh);return paper(sx.getImageData(0,0,sw,sh).data,sw,sh)};
const tidy=(cv,p=seek(cv))=>{const W=cv.width,H=cv.height;if(!p)return null;
  let q=p.q.map(([x,y])=>[x*W,y*H]);const mx=(q[0][0]+q[1][0]+q[2][0]+q[3][0])/4,my=(q[0][1]+q[1][1]+q[2][1]+q[3][1])/4;q=q.map(([x,y])=>[mx+(x-mx)*1.004,my+(y-my)*1.004]);
  const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);let w=Math.max(D(q[0],q[1]),D(q[3],q[2])),h=Math.max(D(q[0],q[3]),D(q[1],q[2]));const z=Math.min(1,1700/Math.max(w,h));w=Math.round(w*z);h=Math.round(h*z);if(w<60||h<60)return null;
  const [[ax,ay],[bx,by],[cx,cy],[dx,dy]]=q,e1=bx-cx,e2=dx-cx,e3=ax-bx+cx-dx,f1=by-cy,f2=dy-cy,f3=ay-by+cy-dy,den=e1*f2-e2*f1,G=(e3*f2-e2*f3)/den,K2=(e1*f3-e3*f1)/den,a=bx-ax+G*bx,b=dx-ax+K2*dx,d=by-ay+G*by,e=dy-ay+K2*dy;
  const src=cv.getContext('2d').getImageData(0,0,W,H).data,o=document.createElement('canvas');o.width=w;o.height=h;const ox=o.getContext('2d'),im=ox.createImageData(w,h),t=im.data;
  for(let y=0,i=0;y<h;y++){const v=(y+.5)/h;for(let x=0;x<w;x++,i+=4){const u=(x+.5)/w,m=G*u+K2*v+1,X=Math.min(W-1.01,Math.max(0,(a*u+b*v+ax)/m-.5)),Y=Math.min(H-1.01,Math.max(0,(d*u+e*v+ay)/m-.5)),xi=X|0,yi=Y|0,fx=X-xi,fy=Y-yi,j=(yi*W+xi)*4,l=j+W*4;for(let c=0;c<3;c++)t[i+c]=(src[j+c]*(1-fx)+src[j+4+c]*fx)*(1-fy)+(src[l+c]*(1-fx)+src[l+4+c]*fx)*fy;t[i+3]=255}}
  // 場所ごとの紙の明るさで割って、影と照明の色を消す
  const B=28,gw=Math.ceil(w/B)+1,gh=Math.ceil(h/B)+1,bg=[0,1,2].map(()=>new Float32Array(gw*gh));
  for(let gy=0;gy<gh;gy++)for(let gx=0;gx<gw;gx++)for(let c=0;c<3;c++){const vs=[];for(let y=Math.max(0,gy*B-B);y<Math.min(h,gy*B+B);y+=5)for(let x=Math.max(0,gx*B-B);x<Math.min(w,gx*B+B);x+=5)vs.push(t[(y*w+x)*4+c]);vs.sort((m,n)=>m-n);bg[c][gy*gw+gx]=Math.max(70,vs[vs.length*.8|0]||255)}
  // 光の色や影は、その場所の色のまま割って消す。表の灰色のマスのように暗い所だけ、まわりの紙の色を使う
  const lum=bg[0].map((v,i)=>v*.3+bg[1][i]*.6+bg[2][i]*.1),own=lum.map((v,i)=>{let M=0;const x=i%gw,y=i/gw|0;for(let j=-3;j<4;j++)for(let k=-3;k<4;k++)if(y+j>=0&&y+j<gh&&x+k>=0&&x+k<gw)M=Math.max(M,lum[(y+j)*gw+x+k]);return v>M*.66?1:0});
  for(let c=0;c<3;c++){const a=bg[c],m=new Float32Array(a.length);for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const q=y*gw+x;let v=a[q];if(!own[q]){let S=0,K=0,Mx=0;for(let R=1;R<9&&!K;R++)for(let j=-R;j<=R;j++)for(let k=-R;k<=R;k++){const z=(y+j)*gw+x+k;if(y+j>=0&&y+j<gh&&x+k>=0&&x+k<gw&&own[z]){S+=a[z];K++}}if(K)v=Math.max(v,S/K)}m[q]=v}for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let v=0,k=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(y+j>=0&&y+j<gh&&x+i>=0&&x+i<gw){v+=m[(y+j)*gw+x+i];k++}a[y*gw+x]=v/k}}
  const gl=bg.map(a=>[...a].sort((x,y)=>x-y)[a.length>>1]),bx1=Math.round(w*.05),by1=Math.round(h*.04),seen=new Uint8Array(w*h),qs=[];
  const desk=i=>{const a=t[i*4]/gl[0],b=t[i*4+1]/gl[1],c=t[i*4+2]/gl[2],M=Math.max(a,b,c);return M-Math.min(a,b,c)>.22*M};
  const push=(x,y)=>{if(x<0||y<0||x>=w||y>=h||(x>=bx1&&x<w-bx1&&y>=by1&&y<h-by1))return;const i=y*w+x;if(!seen[i]&&desk(i)){seen[i]=1;qs.push(i)}};
  for(let x=0;x<w;x++){push(x,0);push(x,h-1)}for(let y=0;y<h;y++){push(0,y);push(w-1,y)}
  while(qs.length){const i=qs.pop(),x=i%w,y=i/w|0;push(x-1,y);push(x+1,y);push(x,y-1);push(x,y+1)}
  const near=(x,y)=>{if(x>bx1+3&&x<w-bx1-3&&y>by1+3&&y<h-by1-3)return 0;const i=y*w+x;return seen[i]||(x>2&&seen[i-3])||(x<w-3&&seen[i+3])||(y>2&&seen[i-3*w])||(y<h-3&&seen[i+3*w])};
  // 紙の端は少し曲がっているので、四角く切っても机が細く残る。端から7%までの間で、紙と机の境目をなめらかな線でたどり、外側を白くする
  const cut=[0,1,2,3].map(sd=>{const side=sd<2,far=sd%2,N=side?h:w,M=side?w:h,D=Math.round(M*.07),n=Math.ceil(N/3),m=Math.ceil(D/2),gi=Math.min((side?gw:gh)-1,Math.ceil(M*.09/B)),cost=new Float32Array(n*(m+1));
    // 机らしさ：色が違う・暗い ＝ 外（−）、紙の色 ＝ 内（＋）
    const e=new Float32Array(n*m);for(let r=0;r<n;r++){const a=Math.min(N-1,r*3),ga=Math.min((side?gh:gw)-1,Math.round(a/B)),gx=far?(side?gw:gh)-1-gi:gi,G=side?ga*gw+gx:gx*gw+ga,R=bg[0][G],K=bg[1][G],U=bg[2][G];
      for(let k=0;k<m;k++){const d=far?M-1-k*2:k*2,j=((side?a*w+d:d*w+a))*4,x=t[j]/R,y=t[j+1]/K,z=t[j+2]/U,V=Math.max(x,y,z);e[r*m+k]=Math.min(1,Math.max(-1.3,1-Math.max((V-Math.min(x,y,z))/V/.1,(1-V)/.22)))}}
    // 字も紙の色と違うが、辺に沿って途切れる。机は途切れずに続くので、前後が続いている所だけを机とみなす（端ぎりぎりの数字を消さないため）
    const T=Math.max(12,Math.round(n*.035));for(let k=0;k<m;k++){const u=new Int32Array(n+1);for(let r=0;r<n;r++)u[r+1]=u[r]+(e[r*m+k]<0?1:0);
      for(let r=0;r<n;r++){const a=Math.max(0,r-T),b=Math.min(n,r+T+1),v=e[r*m+k];cost[r*(m+1)+k+1]=v<0&&u[b]-u[a]<(b-a)*.8?.3:v}}
    for(let r=0;r<n;r++)for(let k=0;k<m;k++)cost[r*(m+1)+k+1]+=cost[r*(m+1)+k];
    const S=m+1,f=new Float32Array(n*S),from=new Int8Array(n*S);for(let r=0;r<n;r++)for(let k=0;k<S;k++){let b=0,bi=0;if(r){b=1e9;for(let e=-2;e<3;e++){const p=k+e;if(p<0||p>=S)continue;const v=f[(r-1)*S+p]+Math.abs(e)*1.5;if(v<b){b=v;bi=e}}}f[r*S+k]=b+cost[r*S+k];from[r*S+k]=bi}
    let k=0;for(let i=1;i<S;i++)if(f[(n-1)*S+i]<f[(n-1)*S+k])k=i;const o=new Float32Array(n);for(let r=n-1;r>=0;r--){o[r]=k?k*2+2:0;k+=from[r*S+k]}return o});
  const out=(x,y)=>{const a=y/3|0,b=x/3|0;return x<cut[0][a]||w-1-x<cut[1][a]||y<cut[2][b]||h-1-y<cut[3][b]};
  // 薄い印刷（年・月・日など）が消えないように、白でない所は少し濃くする
  for(let y=0,i=0;y<h;y++){const Y=y/B,yi=Y|0,fy=Y-yi;for(let x=0;x<w;x++,i+=4){const X=x/B,xi=X|0,fx=X-xi,j=yi*gw+xi,off=out(x,y)||near(x,y);for(let c=0;c<3;c++){const g=bg[c],m=(g[j]*(1-fx)+g[j+1]*fx)*(1-fy)+(g[j+gw]*(1-fx)+g[j+gw+1]*fx)*fy,v=t[i+c]/m;t[i+c]=off||v>.93?255:255*Math.pow(Math.max(0,(v-.12)/.81),1.7)}}}
  ox.putImageData(im,0,0);o.quad=p.q.flat().map(v=>+v.toFixed(3));return o};
