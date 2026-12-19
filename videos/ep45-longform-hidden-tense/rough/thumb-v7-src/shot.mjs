import {createRequire} from 'module';import {pathToFileURL} from 'url';
const {chromium}=createRequire('C:/Users/yunyo/Downloads/project/package.json')('playwright-core');
const b=await chromium.launch({channel:'chrome',headless:true});
for(const a of process.argv.slice(2)){const [f,o,w,h]=a.split(',');const p=await b.newPage({viewport:{width:+w,height:+h}});await p.goto(pathToFileURL(f).href);await p.evaluate(()=>document.fonts.ready);
 const bad=await p.evaluate(async()=>{const u=[...document.querySelectorAll('*')].map(e=>getComputedStyle(e).backgroundImage.match(/url\("?([^")]+)/)?.[1]).filter(Boolean);const r=await Promise.all(u.map(s=>new Promise(k=>{const i=new Image();i.onload=()=>k(0);i.onerror=()=>k(1);i.src=s})));return r.reduce((x,y)=>x+y,0)+' / 배경 '+u.length});
 const over=await p.evaluate(()=>[...document.querySelectorAll('.abs,.w')].filter(e=>!(e instanceof SVGElement)).map(e=>{const r=e.getBoundingClientRect();return [e.textContent.slice(0,12),Math.round(r.right),Math.round(r.bottom)]}).filter(x=>x[0]));
 await p.screenshot({path:o,...(o.endsWith('.png')?{type:'png'}:{type:'jpeg',quality:92}),fullPage:h==='0'});console.log(o,'깨진 그림',bad,JSON.stringify(over).slice(0,400));await p.close()}
await b.close();
