const fs=require('fs'); const { chromium } = require('playwright');
const nm=process.cwd()+'/node_modules/@fontsource/';
const ff=(f,p,w,st='normal')=>`@font-face{font-family:'${f}';src:url('file://${nm}${p}.woff2');font-weight:${w};font-style:${st}}`;
const fonts=[300,400,500].map(w=>ff('Jost',`jost/files/jost-latin-${w}-normal`,w)).join('')+ff('AD','architects-daughter/files/architects-daughter-latin-400-normal',400);
const img=n=>'data:image/png;base64,'+fs.readFileSync('as/'+n+'.png').toString('base64');
const K='#17191C',R='#D8432B'; const o=[]; const P=s=>o.push(s);
let sd=7; const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
const L=(x1,y1,x2,y2,w=.7,c=K,e='')=>P(`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${w}" ${e}/>`);
const rc=(x,y,w,h,s=.7,f='none',c=K,e='')=>P(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="${c}" stroke-width="${s}" ${e}/>`);
const ci=(x,y,r,s=.7,f='none',c=K,e='')=>P(`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${c}" stroke-width="${s}" ${e}/>`);
const pa=(d,s=.7,f='none',c=K,e='')=>P(`<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${s}" ${e}/>`);
const tx=(x,y,t,z=10,e='')=>P(`<text x="${x}" y="${y}" font-family="Jost" font-size="${z}" fill="${K}" ${e}>${t}</text>`);
const wall=(d)=>P(`<path d="${d}" fill="url(#ha)" stroke="${K}" stroke-width="1.3" stroke-linejoin="miter"/>`);
const W=(x,y,w,h)=>wall(`M${x} ${y}h${w}v${h}h${-w}z`);
const door=(x,y,r,q)=>{const s={a:[r,0,0,-r],b:[-r,0,0,-r],c:[r,0,0,r],d:[-r,0,0,r]}[q];L(x,y,x+s[2],y+s[3],1.5);pa(`M${x+s[2]} ${y+s[3]}A${r} ${r} 0 0 ${q==='a'||q==='d'?1:0} ${x+s[0]} ${y+s[1]}`,.5)};
const win=(x,y,w,h)=>{rc(x,y,w,h,1,'#fff'); w>h?L(x,y+h/2,x+w,y+h/2,.6):L(x+w/2,y,x+w/2,y+h,.6)};
const shadow=(d)=>P(`<path d="${d}" fill="${K}" opacity=".09"/>`);
const tree=(x,y,r)=>{P(`<circle cx="${x+r*.42}" cy="${y+r*.5}" r="${r}" fill="${K}" opacity=".08"/>`);ci(x,y,r,.6,'#fff');let d='';for(let i=0;i<26;i++){const a=i/26*6.283+rnd()*.12,k=r*(.86+rnd()*.14);d+=`M${x} ${y}L${(x+Math.cos(a)*k).toFixed(1)} ${(y+Math.sin(a)*k).toFixed(1)}`;for(let j=.45;j<.95;j+=.22){const q=r*j,b=a+.24;d+=`M${(x+Math.cos(a)*q).toFixed(1)} ${(y+Math.sin(a)*q).toFixed(1)}L${(x+Math.cos(b)*q*1.2).toFixed(1)} ${(y+Math.sin(b)*q*1.2).toFixed(1)}`}}pa(d,.35);ci(x,y,1.4,0,K)};
const dimH=(x1,x2,y,t)=>{L(x1,y,x2,y,.45);for(const x of [x1,x2]){L(x,y-5,x,y+5,.45);L(x-3,y+3,x+3,y-3,1)}P(`<rect x="${(x1+x2)/2-t.length*2.6-4}" y="${y-5}" width="${t.length*5.2+8}" height="10" fill="#fff"/>`);tx((x1+x2)/2,y+3.5,t,10,'text-anchor="middle"')};
const chair=(x,y,a)=>P(`<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-6" y="-6" width="12" height="11" rx="2.5" fill="#fff" stroke="${K}" stroke-width=".7"/><path d="M-6.5 -7.5h13" stroke="${K}" stroke-width="1.6"/></g>`);
const table=(x,y,r,n)=>{for(let i=0;i<n;i++){const a=i/n*360+(n===2?0:45);chair(x+Math.sin(a*Math.PI/180)*(r+7),y-Math.cos(a*Math.PI/180)*(r+7),a)}shadow(`M${x-r+4} ${y+5}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`);ci(x,y,r,.9,'#fff');for(let i=0;i<n;i++){const a=(i/n*360+(n===2?0:45))*Math.PI/180;ci(x+Math.sin(a)*r*.56,y-Math.cos(a)*r*.56,r*.26,.45);}ci(x,y,1.6,.5)};
/* --- Aussenwand --- */
const a=20,b=370;
/* Bodenraster Shopping */
P('<g opacity=".32">'); for(let x=29;x<=361;x+=16.6)L(x,199,x,399,.4); for(let y=199;y<=400;y+=16.7)L(29,y,361,y,.4); P('</g>');
/* Holzboden Restaurant */
P('<g opacity=".3">'); for(let x=29;x<196;x+=6){L(x,409,x,778,.4);for(let k=0;k<4;k++){const y=409+rnd()*360;L(x,y,x+6,y,.4)}} P('</g>');
W(a,190,b-a,9); W(a,190,9,597); W(b-9,190,9,597); W(a,778,b-a,9); W(29,400,332,9); W(196,409,8,369); W(204,592,157,8);
P(`<g fill="#fff"><rect x="60" y="399" width="34" height="11"/><rect x="196" y="640" width="8" height="28" /><rect x="195" y="430" width="10" height="28"/><rect x="288" y="591" width="26" height="10"/><rect x="250" y="777" width="0" height="0"/></g>`);
door(60,409,34,'c'); door(204,458,28,'a'); door(196,640,28,'d'); door(314,600,26,'d');
win(70,190,90,9); win(214,190,110,9); win(20,470,9,90); win(20,630,9,90); win(361,440,9,70); win(361,235,9,120);
/* Podeste Shopping mit Schlagschatten */
for(const [x,y,w,h,c] of [[42,318,56,56,1],[107,330,44,44,0],[163,300,76,76,0],[251,316,60,60,0],[318,322,38,38,1]]){ if(c){shadow(`M${x+9} ${y+w/2+9}a${w/2} ${w/2} 0 1 0 ${w} 0a${w/2} ${w/2} 0 1 0 ${-w} 0`);ci(x+w/2,y+h/2,w/2,.9,'#fff');ci(x+w/2,y+h/2,w/2-3.5,.4)}else{shadow(`M${x} ${y+h}l12 12h${w}v${-h}l-12 -12v${h}z`);rc(x,y,w,h,.9,'#fff');rc(x+3.5,y+3.5,w-7,h-7,.4)} }
/* Restaurant */
table(66,540,15,4); table(143,533,18,6); table(70,612,17,4); table(150,611,15,4); table(108,672,20,6);
rc(36,716,150,16,.9,'#fff');shadow('M36 732l7 7h150v-16h-7v9z');for(let i=0;i<6;i++)ci(50+i*24.5,724,i%2?4.2:5.4,.5);rc(36,762,150,15,.7,'#fff');for(let i=1;i<6;i++)L(36+i*25,762,36+i*25,777,.5);for(let i=0;i<4;i++)ci(66+(i%2)*8,766+(i>>1)*7,2.6,.5);rc(116,765,16,9,.5);
/* Bar */
pa('M262 480h72a12 12 0 0 1 12 12v66h-15v-54a8 8 0 0 0 -8 -8h-61z',1,'#fff');shadow('M262 496l8 8h47v-1a8 8 0 0 1 6 8v55l8 8h15v-15h-15v-54a8 8 0 0 0 -8 -8z');
for(let i=0;i<4;i++){ci(272+i*16,512,5.4,.8,'#fff');ci(272+i*16,512,2,.4)}for(let i=0;i<3;i++){ci(317,526+i*15,5.4,.8,'#fff');ci(317,526+i*15,2,.4)}
for(let i=0;i<11;i++)ci(266+i*7.4,474.5,2.3,.5);L(262,470,346,470,.6);
table(240,560,13,4);
/* Weinkeller mit Kreuzgewölbe */
for(let i=0;i<3;i++){const x=210+i*49;rc(x,684,46,58,.4,'none',K,'stroke-dasharray="4 3"');L(x,684,x+46,742,.4,K,'stroke-dasharray="4 3"');L(x+46,684,x,742,.4,K,'stroke-dasharray="4 3"')}
rc(208,746,150,31,.8,'#fff');for(let r=0;r<2;r++)for(let i=0;i<13;i++){ci(214+i*11.4,754+r*14,4.6,.6);ci(214+i*11.4,754+r*14,1.5,.4)}
for(let i=0;i<5;i++){const y=690+i*11;pa(`M346 ${y}h9v7h-9z`,.5,'#fff')}
/* Terrasse, Pool, See */
let c=''; for(let k=0;k<9;k++){let d='';for(let x=0;x<=390;x+=10){const y=986+k*9.5+Math.sin(x/58+k*.32)*13+Math.sin(x/23+k*.8)*3.2+k*k*.12;d+=(x?'L':'M')+x+' '+y.toFixed(1)}pa(d,k?.5:1.2)}
P('<g opacity=".3">');for(let x=29;x<361;x+=22)L(x,812,x,962,.4);for(let y=812;y<964;y+=22)L(29,y,361,y,.4);P('</g>');
rc(29,806,332,158,.9);L(29,787,29,806,.9);L(361,787,361,806,.9);
shadow('M206 846l8 8h128v84h8v-92z');rc(206,846,136,84,1,'#fff');rc(211,851,126,74,.5);for(let i=0;i<11;i++){const y=858+i*6;pa(`M${216+rnd()*66} ${y}q6 -3 12 0t12 0t12 0t12 0`,.45)}for(let i=0;i<4;i++)L(211,851+i*5,240-i*4,851+i*5,.45);
for(let i=0;i<9;i++)L(100+i*8,964,100+i*8,990,.6);L(100,990,164,990,.6);pa('M108 977h48m-5 -3.5l6 3.5l-6 3.5',.7,'none',R);
for(const x of [222,252]){P(`<g transform="translate(${x} 936)"><rect width="22" height="9" rx="1.5" fill="#fff" stroke="${K}" stroke-width=".7"/><path d="M6 0v9M9 0v9" stroke="${K}" stroke-width=".5"/></g>`)}
tree(52,834,20);tree(372,968,22);tree(18,946,24);tree(376,816,17);
/* Arbeitszimmer Einkaufszettel */
W(a,1118,350,8);W(a,1118,8,130);W(b-8,1118,8,130);W(a,1240,350,8);P('<rect x="300" y="1117" width="34" height="10" fill="#fff"/>');door(300,1126,34,'c');win(20,1160,8,52);
P('<g opacity=".28">');for(let y=1130;y<1240;y+=6)L(28,y,362,y,.4);P('</g>');
shadow('M42 1226l8 8h150v-80h-8v72z');rc(42,1146,150,80,.9,'#fff');chair(210,1186,90);
/* Nordpfeil, Massketten, Schnittlinie */
P(`<g transform="translate(350 1052)">`);ci(0,0,15,.8,'#fff');P(`<path d="M0 -21L6 8L0 4z" fill="${K}"/><path d="M0 -21L-6 8L0 4z" fill="#fff" stroke="${K}" stroke-width=".7"/></g>`);

P(`<path d="M0 446H390" stroke="${R}" stroke-width=".8" stroke-dasharray="14 4 2 4" opacity="0"/>`);
/* Weg in Koralle durchs Haus */
pa('M77 434C77 410 77 396 77 380',0);
const items=[['p1',70,341,90],['ps',130,352,102],['sh',201,341,108],['p2',281,349,100],['wa',337,343,92]];
const lab=(x,y,t,n,dk)=>`<div class="lb" style="left:${x}px;top:${y}px"><b>${t}</b><span>${n}</span></div>`;
const html=`<!doctype html><meta charset=utf-8><style>${fonts}*{box-sizing:border-box;margin:0}body{width:390px;height:1290px;position:relative;background:#fff;color:${K};font-family:Jost;overflow-x:hidden}
.st{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;padding:15px 26px;font:500 15px Jost}
h1{position:absolute;left:20px;top:66px;font:300 60px/1 Jost;letter-spacing:-.02em}
.ic{position:absolute;top:75px;width:46px;height:46px;border:1px solid ${K};border-radius:50%;display:grid;place-items:center;background:#fff}
.lb{position:absolute;background:#fff;padding:2px 8px 4px 6px}.lb b{display:block;font:500 20px/1.1 Jost;letter-spacing:-.005em}.lb span{display:block;font:400 13.5px/1.25 Jost}
.it{position:absolute;filter:drop-shadow(1px 2px 1px rgba(0,0,0,.35)) drop-shadow(9px 9px 5px rgba(0,0,0,.2))}
.nt{position:absolute;left:58px;top:1150px;font:400 17px/23px AD;color:#22304e}</style>
<div class="st"><b style="font-weight:500">14:47</b><svg width="54" height="12" viewBox="0 0 54 12" fill="${K}"><rect y="8" width="3" height="4"/><rect x="5" y="5" width="3" height="7"/><rect x="10" y="2.5" width="3" height="9.5"/><rect x="15" width="3" height="12" opacity=".3"/><rect x="28.5" y=".5" width="23" height="11" rx="3" fill="none" stroke="${K}"/><rect x="30.5" y="2.5" width="14" height="7" rx="1"/></svg></div>
<svg width="390" height="1290" style="position:absolute;left:0;top:0" fill="none" stroke-linecap="square"><defs><pattern id="ha" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.2" height="3.2" fill="#fff"/><path d="M0 0V3.2" stroke="${K}" stroke-width="1.5"/></pattern></defs>${o.join('')}</svg>
<h1>Daily Life</h1><span class="ic" style="right:74px"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="${K}" stroke-width="1.5"><path d="M12 15V4M8 7.5 12 3.5l4 4M6 11H5v9h14v-9h-1"/></svg></span><span class="ic" style="right:20px;background:${R};border-color:${R}"><svg viewBox="0 0 24 24" width="24" height="24" stroke="#fff" stroke-width="1.6"><path d="M12 5v14M5 12h14"/></svg></span>
${items.map(([n,x,y,h])=>`<img class="it" src="${img(n)}" style="height:${h}px;left:${x}px;top:${y-h+14}px;transform:translateX(-50%)">`).join('')}
${lab(38,207,'Shopping','26 Artikel')}${lab(38,452,'Restaurants','121 Orte, 13 Küchen')}${lab(238,414,'Bars','80')}${lab(212,618,'Weine','10 Flaschen')}${lab(84,824,'Reisen','Como in 21 Tagen')}${lab(228,1168,'Einkaufszettel','2 offen')}
<div class="nt">Milch<br>Tomaten<br><s style="text-decoration-color:${R}">Brot</s></div>`;
(async()=>{fs.writeFileSync('plan.html',html);const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:1290},deviceScaleFactor:2});await p.goto('file://'+process.cwd()+'/plan.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(150);await p.screenshot({path:'plan.png'});await b.close()})();
