const { chromium }=require('playwright');const fs=require('fs');const J=JSON.parse(fs.readFileSync('jsjobs.json'));
const OUT={};const H={};for(const j of J){const h=new URL(j.u).host.replace('www.','');(H[h]=H[h]||[]).push(j)}
const GET=`(()=>{const tr=[...document.querySelectorAll('tr')].map(r=>[...r.children].map(c=>(c.innerText||c.textContent||'').replace(/\\s+/g,' ').trim()).join(' | ')).filter(x=>/\\d/.test(x)&&x.length<400);
 return {h:document.documentElement.outerHTML.slice(0,4e6),t:(document.body?.innerText||'').slice(0,60000),tr:tr.slice(0,200),a:[...document.querySelectorAll('a[href]')].map(a=>[a.href.split('#')[0],(a.innerText||'').trim().slice(0,60)]).slice(0,300)}})()`;
const BAD=/\.(pdf|jpe?g|png|webp|zip|mp4)(\?|$)|datenschutz|impressum|agb|privacy|login|\/en\/|\/fr\/|mailto:|tel:/i,GOOD=/wohnung|angebot|preis|verf(ü|ue)g|miet|einheit|apartment|objekt|units|kaufen/i;
(async()=>{const b=await chromium.launch();let n=0;const Q=Object.values(H);
 async function read(p,u){await p.goto(u,{waitUntil:'domcontentloaded',timeout:25000});await p.waitForLoadState('networkidle',{timeout:6000}).catch(()=>{});await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)).catch(()=>{});await p.waitForTimeout(900);
  const fr=[];for(const f of p.frames()){try{const x=await Promise.race([f.evaluate(GET),new Promise((_,r)=>setTimeout(r,4000,new Error('t')))]);if(x.t.length>20||x.tr.length){const k=require('crypto').createHash('md5').update(f.url()+x.t).digest('hex');fs.writeFileSync('jh/'+k+'.html',x.h);delete x.h;fr.push({u:f.url().slice(0,200),k,...x})}}catch(e){}}return fr}
 async function w(){while(Q.length){const js=Q.shift();const c=await b.newContext({locale:'de-CH',viewport:{width:1400,height:1000}});await c.route('**/*',r=>['image','media','font'].includes(r.request().resourceType())?r.abort():r.continue());
  for(const j of js){const o=OUT[j.id]=OUT[j.id]||{pages:[]};const p=await c.newPage();try{const f=await read(p,j.u);o.pages.push({u:j.u,f});
    if(js.length===1&&f[0]){const host=new URL(p.url()).host,seen=new Set([p.url().replace(/\/$/,''),j.u.replace(/\/$/,'')]);const L=[];for(const[h,t]of f[0].a){const k=h.replace(/\/$/,'');if(seen.has(k)||BAD.test(h)||!GOOD.test(h+' '+t))continue;try{if(new URL(h).host!==host)continue}catch(e){continue}seen.add(k);L.push(h)}
     for(const u of L.slice(0,3)){try{o.pages.push({u,f:await read(p,u)})}catch(e){}}}
   }catch(e){o.err=e.message.slice(0,120)}await p.close().catch(()=>{});n++;if(n%20==0){fs.writeFileSync('js.json',JSON.stringify(OUT));console.log(n)}}
  await c.close().catch(()=>{})}}
 await Promise.all(Array.from({length:10},w));fs.writeFileSync('js.json',JSON.stringify(OUT));console.log('ENDE',n);await b.close()})();
