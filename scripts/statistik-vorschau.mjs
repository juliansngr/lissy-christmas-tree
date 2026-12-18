// Lokale Ansicht mit denselben öffentlichen Daten wie der Community-Baum.
// Nur die lokale Regie-Sitzung wird geprüft. Cookies gehen nie an die Live-Seite.
import './build.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {identify} from '../server/auth.mjs';
import {createStore} from '../server/store.mjs';
import {pngModule} from '../server/png-module.mjs';

const origin = 'http://localhost:3418';
const sessions = createStore(null); // Ausschließlich SQLite der lokalen Regie auf Port 3417.
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript',
  '.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf','.otf':'font/otf'};
const config = JSON.parse(await readFile('vercel.json','utf8'));
const files = /^\/(?:favicon-lissy\.png|(?:live|stil|fonts|baum|statistik)\.css|(?:live|modell|schmuck|baum|statistik|statistik-dialog)\.js|(?:fonts|assets)\/[\w-]+\.(?:webp|svg|ttf|otf))$/;

createServer(async (req,res)=>{
  const end = (status,body) => { res.writeHead(status); res.end(body); };
  res.setHeader('Cache-Control','no-store');
  for(const h of config.headers[0].headers) res.setHeader(h.key,h.value);
  if(!['localhost:3418','127.0.0.1:3418'].includes(req.headers.host))return end(403);
  if(req.method!=='GET')return end(405);
  try {
    const urlLocal = new URL(req.url,origin);
    const {pathname,searchParams} = urlLocal;
    if(['/export','/export-vorschau.js','/api/export'].includes(pathname)){
      try{
        await identify(new Request(urlLocal,{headers:{cookie:req.headers.cookie||''}}),sessions,origin);
      }catch(error){
        if(error.status!==401)throw error;
        if(pathname==='/export'){
          res.setHeader('Content-Type','text/html; charset=utf-8');
          return end(401,'<!doctype html><html lang="de"><meta charset="utf-8"><title>Regie-Anmeldung</title><body style="color-scheme:dark;background:#06182b;color:white;font:16px system-ui;text-align:center;padding:15vh 1rem"><h1>Nur für die Regie</h1><p>Bitte <a href="http://localhost:3417/admin" target="_blank" rel="noopener" style="color:#ffdc94">lokal anmelden</a> und danach diese Seite neu laden.</p></body></html>');
        }
        return end(401);
      }
      if(pathname==='/api/export'&&searchParams.has('module')){
        const module=await pngModule();
        for(const [key,value] of module.headers)res.setHeader(key,value);
        return end(200,await module.text());
      }
    }
    if(pathname==='/api/baum'||pathname==='/api/details'||pathname==='/api/export'){
      const url = new URL(pathname==='/api/export'?'/api/baum':pathname,'https://weihnachten.juliansngr.dev');
      if(pathname==='/api/details'){
        for(const key of ['epoch','revision','after']){
          if(!searchParams.has(key))return end(400);
          url.searchParams.set(key,searchParams.get(key));
        }
      }
      const data = await fetch(url,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(6500)});
      if(!data.ok||!data.headers.get('content-type')?.includes('application/json'))return end(502);
      res.setHeader('Content-Type','application/json');
      return end(200,Buffer.from(await data.arrayBuffer()));
    }
    const page = new Map([['/','public/index.html'],['/export','scripts/export-vorschau.html'],['/export-vorschau.js','scripts/export-vorschau.js']]);
    if(!page.has(pathname)&&!files.test(pathname))return end(404);
    const file = page.get(pathname)??'public'+pathname;
    res.setHeader('Content-Type',types[extname(file)]);
    end(200,await readFile(file));
  } catch(error) {
    end(error.code==='ENOENT'?404:502);
  }
}).listen(3418,'127.0.0.1',()=>console.log(origin+'/#statistik'));
