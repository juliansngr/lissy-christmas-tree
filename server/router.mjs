import {store as database} from './store.mjs';
import {Problem,check,secret,equal} from './security.mjs';
import {login,logout,identify} from './auth.mjs';
import {snapshot,control,recent,details,addEvent,cleanup} from './events.mjs';
import {callback,webhook,twitchAction,twitchInfo} from './twitch.mjs';
import {pngModule} from './png-module.mjs';

export function appOrigin(){
  const url=process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL:'');
  check(url,503,'APP_URL fehlt.');
  const parsed=new URL(url);
  check(parsed.protocol==='https:'||(!process.env.VERCEL&&['localhost','127.0.0.1'].includes(parsed.hostname)&&parsed.protocol==='http:'),503,'APP_URL muss HTTPS verwenden.');
  return parsed.origin;
}
async function readAdminBody(req,origin){
  check(req.headers.get('origin')===origin&&req.headers.get('x-fam')==='1',403,
    'Die Anmeldeadresse stimmt nicht. Öffne '+origin+'/admin und lade die Seite neu.');
  check(req.headers.get('content-type')?.split(';')[0]==='application/json',415);
  const bytes=await req.arrayBuffer();
  check(bytes.byteLength<=16384,413);
  let body;
  try{body=JSON.parse(new TextDecoder().decode(bytes));}catch{throw new Problem(400,'JSON ist ungültig.');}
  check(typeof body?.action==='string');
  return body;
}

async function route(req,which,store,origin){
  const method=req.method;
  check(Number(req.headers.get('content-length')||0)<=262144,413);
  if(which==='export'){
    check(method==='GET',405);
    await identify(req,store,origin);
    if(new URL(req.url).searchParams.has('module'))return pngModule();
    return Response.json(await store.read(({layout,names,epoch,revision=0})=>({layout,names,epoch,revision})));
  }
  if(which==='baum'||which==='obs'||which==='details'){
    check(method==='GET',405);
    if(which==='obs'&&!equal(req.headers.get('authorization')||'','Bearer '+secret('obs-v1')))await identify(req,store,origin);
    if(which==='details')return Response.json(await store.read((s,q)=>details(s,q,new URL(req.url).searchParams)));
    const data=await store.read(snapshot);
    for (const [field,fieldEnv] of [['privacyLink','PRIVACY_URL'],['imprintLink','IMPRINT_URL']]){
      const link=process.env[fieldEnv];
      if(link?.startsWith('https://')&&URL.canParse(link))data[field]=link;
    }
    return Response.json(data,{headers:which==='baum'?{
      'Vercel-CDN-Cache-Control':'public, s-maxage=2',
      'Cache-Control':'public, max-age=0, must-revalidate'
    }:{}});
  }
  if(which==='cleanup'){
    check(method==='GET'&&process.env.CRON_SECRET&&equal(req.headers.get('authorization')||'','Bearer '+process.env.CRON_SECRET),401);
    return Response.json(await store.write(cleanup));
  }
  const ctx={store,origin,addEvent};
  if(which==='eventsub'){
    check(method==='POST',405);
    return webhook(req,ctx);
  }
  check(which==='admin'||which==='twitch',404);
  check(['GET','POST'].includes(method),405);
  const body=method==='POST'?await readAdminBody(req,origin):null;
  if(which==='admin'&&body?.action==='login')return login(req,body,store,origin);
  ctx.session=await identify(req,store,origin);
  if(which==='twitch'){
    check(method==='GET',405);
    return callback(req,ctx);
  }
  if(!body){
    const data=await store.read(async (s,q)=>({
      epoch:s.epoch,live:s.live,started:s.started,since:s.since,visible:s.visible,effects:s.effects,names:s.names,finale:s.finale,
      count:s.layout.length,totalBits:s.totalBits,prices:s.prices,storage:process.env.DATABASE_URL||process.env.POSTGRES_URL?'PostgreSQL':'SQLite',
      overlayUrl:origin+'/overlay#'+secret('obs-v1'),publicUrl:origin+'/',twitch:twitchInfo(s,origin),recent:await recent(s,q,new URL(req.url).searchParams.get('search')||'')
    }));
    return Response.json(data);
  }
  if(body.action==='logout')return logout(store,ctx.session,origin);
  if(body.action.startsWith('twitch'))return Response.json(await twitchAction(body.action,body,ctx));
  return Response.json(await store.write((s,q)=>control(s,q,body)));
}

export async function dispatch(req,which,store=database){
  let res,origin;
  try{
    origin=appOrigin();
    res=await route(req,which,store,origin);
  }catch(e){
    if(!(e instanceof Problem))console.error('FAM /'+which, e instanceof Error ? e.name : 'Unbekannter Fehler',e.code??'');
    res=Response.json({error:e instanceof Problem?e.message:'Server nicht erreichbar. Konfiguration und Datenbank prüfen.'},{status:e instanceof Problem?e.status:500});
  }
  // Response.redirect liefert unveränderliche Header.
  const headers=new Headers(res.headers);
  // Schon beim ersten 401 muss die Oberfläche die Adresse für Sitzung und Twitch kennen.
  if(which==='admin'&&origin)headers.set('X-Fam-Admin-Origin',origin);
  if(!headers.has('Cache-Control'))headers.set('Cache-Control','private, no-store');
  headers.set('Referrer-Policy','no-referrer');
  headers.set('X-Content-Type-Options','nosniff');
  headers.set('X-Robots-Tag','noindex');
  return new Response(res.body,{status:res.status,headers});
}
