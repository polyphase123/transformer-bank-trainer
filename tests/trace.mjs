import { chromium } from 'playwright-core'; import { createServer } from 'node:http'; import { readFile, writeFile } from 'node:fs/promises'; import { extname } from 'node:path';
// Writes the end points of every drawn wire to trace.json for solve.py. Needs playwright-core and Chrome.
const root=new URL('..',import.meta.url).pathname.replace(/\/$/,''), T={'.html':'text/html','.js':'text/javascript'};
const srv=createServer(async(q,r)=>{try{r.setHeader('content-type',T[extname(q.url)]||'text/plain');r.end(q.url==='/t.html'?'<div style="width:300px;height:300px"><canvas id=c></canvas></div><div id=t></div>':await readFile(root+q.url))}catch{r.statusCode=404;r.end()}}).listen(8130);
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});const p=await b.newPage();
await p.goto('http://localhost:8130/t.html');
const out=await p.evaluate(async()=>{const S=await import('/MERALCO/js/scene.js'),D=await import('/MERALCO/js/data.js');const s=S.createScene(document.getElementById('c'),document.getElementById('t'),()=>{});s.setFlow(false);const o=[];
const W=await import('/MERALCO/js/wiring.js');
for(const cfg of D.CONFIGS)for(const pri of D.PRIMARIES)if(W.fits(cfg,pri))for(const kva of [25,100,167])for(const fault of [null,...W.faults(cfg,pri).map(f=>f.id)]){const x={cfg,pri,mount:'pole',kva,fault};s.build(x);const b=W.bank(x);o.push({id:cfg.id,line:pri.id,kva,fault,page:b.page,pol:b.pol,four:b.four,two:b.two,...s.trace()})}return o});
await writeFile('trace.json',JSON.stringify(out));await b.close();srv.close();console.log(out.length,'banks traced');
