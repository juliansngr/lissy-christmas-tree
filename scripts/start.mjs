import './build.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {dispatch,appOrigin} from '../server/router.mjs';
import {store} from '../server/store.mjs';
import {cleanup} from '../server/events.mjs';
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf','.otf':'font/otf'};
const config=JSON.parse(await readFile('vercel.json','utf8'));
const origin=appOrigin();
const port=Number(process.env.PORT||new URL(origin).port||3000);
const root=resolve('public');
const server=createServer(async (req,res)=>{
  try{
    for(const h of config.headers[0].headers)res.setHeader(h.key,h.value);
    const url=new URL(req.url,origin);
    const route=url.pathname;
    if(route.startsWith('/api/')){
      const chunks=[];
      let size=0;
      for await(const buf of req){
        size+=buf.length;
        if(size>262144){res.writeHead(413);res.end();return;}
        chunks.push(buf);
      }
      const result=await dispatch(new Request(url,{method:req.method,headers:req.headers,body:size?Buffer.concat(chunks):undefined}),route.slice(5));
      res.writeHead(result.status,Object.fromEntries(result.headers));
      res.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    const name=route==='/'?'index.html':route.slice(1)+(extname(route)?'':'.html');
    const file=resolve(root,name);
    if(!file.startsWith(root+sep)||!types[extname(name)])throw Error('Missing');
    const content=await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(name)],'Cache-Control':'no-cache'});
    res.end(content);
  }catch(error){
    if(!res.headersSent)res.writeHead(error.code==='ENOENT'?404:400);
    res.end();
  }
});
await store.write(cleanup);
setInterval(()=>store.write(cleanup).catch(()=>console.error('Bereinigung fehlgeschlagen')),3600000).unref();
server.listen(port,'127.0.0.1',()=>console.log('Lokaler FAM-Baum auf http://localhost:'+port));
