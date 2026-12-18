import {createHmac} from 'node:crypto';
import {check, digest, equal, open, Problem, random, seal, secret} from './security.mjs';

const authURL='https://id.twitch.tv/oauth2/';
const helix='https://api.twitch.tv/helix/eventsub/subscriptions';
const pending='webhook_callback_verification_pending';
const active=status=>status==='enabled'||status===pending;
const ttl=10*60*1000;
const conflict='Die Verbindung wurde inzwischen geändert. Bitte noch einmal versuchen.';

export function twitchInfo({twitch:t},origin){
  const url=new URL(origin);
  const clientId=t.clientId||process.env.TWITCH_CLIENT_ID||'';
  return {
    configured:Boolean(clientId&&(t.clientId?t.secretEnc:process.env.TWITCH_CLIENT_SECRET)),
    login:t.login||null,status:t.status||'disconnected',clientId,
    redirect:origin+'/api/twitch',callback:origin+'/api/eventsub',
    canConnect:url.protocol==='https:'&&!url.port&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname)
  };
}

function credentials(s,origin){
  const info=twitchInfo(s,origin);
  check(info.configured,400,'Bitte zuerst die Twitch Client-ID und das Client Secret speichern.');
  check(info.canConnect,400,'Twitch benötigt eine öffentlich erreichbare HTTPS-Domain auf Port 443.');
  return {client_id:info.clientId,client_secret:s.twitch.clientId?open(s.twitch.secretEnc):process.env.TWITCH_CLIENT_SECRET};
}

async function twitchRequest(ctx,url,options={},except=[]){
  try{
    const res=await (ctx.fetch||fetch)(url,{...options,signal:AbortSignal.timeout(6000),redirect:'error',cache:'no-store'});
    if(except.includes(res.status))return null;
    check(res.ok,502,res.status===429?'Twitch-Limit erreicht. Bitte kurz warten.':
      res.status===403?'Twitch verweigert den Zugriff. Als Kanalinhaber erneut mit bits:read verbinden.':
      'Twitch hat die Anfrage abgelehnt ('+res.status+'). App-Zugang, Redirect-URL und Kanal prüfen.');
    return res.status===204?null:await res.json();
  }catch(error){
    if(error instanceof Problem)throw error;
    throw new Problem(502,'Twitch ist gerade nicht erreichbar. Bitte erneut versuchen.');
  }
}

async function token(ctx,app,params){
  const result=await twitchRequest(ctx,authURL+'token',{method:'POST',body:new URLSearchParams({...app,...params})});
  check(result?.access_token,502,'Twitch lieferte keinen Zugriffstoken.');
  return result.access_token;
}

// Only an app token may create or manage webhook subscriptions.
async function eventAPI(ctx,app){
  const bearer=await token(ctx,app,{grant_type:'client_credentials'});
  const headers={'Client-Id':app.client_id,Authorization:'Bearer '+bearer,'Content-Type':'application/json'};
  return (method,params={},body,except)=>twitchRequest(ctx,helix+(Object.keys(params).length?'?'+new URLSearchParams(params):''),
    {method,headers,body:JSON.stringify(body)},except);
}

function matches(sub,t){
  return Boolean(sub?.id&&sub.type==='channel.cheer'&&sub.version==='1'&&t.broadcasterId&&
    sub.condition?.broadcaster_user_id===t.broadcasterId&&sub.transport?.method==='webhook'&&
    sub.transport.callback===t.callback);
}

async function findSubscription(api,t){
  // Filter by the known ID. Only a lost creation response or a 409 requires looking up by user.
  const filter=t.subId?{subscription_id:t.subId}:{user_id:t.broadcasterId};
  do{
    const page=await api('GET',filter);
    check(Array.isArray(page?.data),502,'Ungültige Abo-Antwort von Twitch.');
    const sub=page.data.find(x=>matches(x,t)&&(t.subId?x.id===t.subId:active(x.status)));
    if(sub)return sub;
    filter.after=page.pagination?.cursor;
  }while(filter.after);
  return null;
}

async function anonymize(s,query){
  await query('UPDATE fam_events SET sender=NULL');
  s.revision=(s.revision||0)+1;
  s.names=false;
}

function stateHash(s,origin,state){
  return digest(JSON.stringify([origin,state,s.twitch.link,twitchInfo(s,origin).clientId]));
}

export async function twitchAction(action,body,ctx){
  const {store,origin,session}=ctx;
  if(action==='twitchSave'){
    const id=body.clientId?.trim?.(), key=body.clientSecret?.trim?.();
    check(id&&key&&/^[a-zA-Z0-9_-]{1,128}$/.test(id)&&/^\S{1,256}$/.test(key),400,'Client-ID und Client Secret eingeben.');
    await store.write(s=>{
      check(!s.twitch.login,409,'Bitte zuerst die bisherige Twitch-Verbindung trennen.');
      s.twitch={clientId:id,secretEnc:seal(key),link:random()};
    });
  }else if(action==='twitchConnect'){
    const state=random();
    const params=await store.write(async(s,query)=>{
      const {client_id}=credentials(s,origin);
      const rows=await query('UPDATE fam_access SET oauth=$1,deadline=$2 WHERE token=$3 AND expires>$4 RETURNING token',
        [stateHash(s,origin,state),Date.now()+ttl,session,Date.now()]);
      check(rows.length,401,'Sitzung abgelaufen. Bitte erneut anmelden.');
      return new URLSearchParams({client_id,redirect_uri:twitchInfo(s,origin).redirect,
        response_type:'code',scope:'bits:read',state,force_verify:'true'});
    });
    return {url:authURL+'authorize?'+params};
  }else{
    check(action==='twitchCheck'||action==='twitchDisconnect');
    const snapshot=await store.read();
    const t=snapshot.twitch;
    check(t.login,409,'Noch kein Kanal verbunden.');
    check(t.callback===twitchInfo(snapshot,origin).callback,409,'Verbindung unter der ursprünglichen Domain verwalten.');
    const api=await eventAPI(ctx,credentials(snapshot,origin));
    const sub=await findSubscription(api,t);
    if(action==='twitchDisconnect'&&sub)await api('DELETE',{id:sub.id},undefined,[404]);
    await store.write(async(s,query)=>{
      check(s.twitch.link===t.link,409,conflict);
      if(action==='twitchDisconnect'){
        const {clientId,secretEnc}=s.twitch;
        s.twitch={clientId,secretEnc,link:random()};
        await anonymize(s,query);
      }else{
        check(t.status===s.twitch.status||s.twitch.status===sub?.status,409,conflict);
        s.twitch.status=sub?.status||'missing';
        if(sub)s.twitch.subId=sub.id;
        if(!active(s.twitch.status))await anonymize(s,query);
      }
    });
  }
  return {ok:true};
}

async function finishOAuth(request,ctx){
  const {store,origin,session}=ctx;
  const params=new URL(request.url).searchParams;
  const state=params.get('state'), code=params.get('code');
  const invalid='Anmeldung abgelaufen oder ungültig. Bitte Twitch erneut verbinden.';
  check(/^[0-9a-f]{64}$/.test(state||''),400,invalid);
  // Consume the state even on cancellation or token exchange failure.
  const snapshot=await store.write(async(s,query)=>{
    const rows=await query('UPDATE fam_access SET oauth=NULL,deadline=NULL WHERE token=$1 AND oauth=$2 AND expires>$3 AND deadline>$3 RETURNING token',
      [session,stateHash(s,origin,state),Date.now()]);
    check(rows.length,400,invalid);
    return s;
  });
  check(code&&!params.has('error'),400,'Twitch-Anmeldung abgebrochen.');
  const app=credentials(snapshot,origin);
  const info=twitchInfo(snapshot,origin);
  const userToken=await token(ctx,app,{code,grant_type:'authorization_code',redirect_uri:info.redirect});
  const user=await twitchRequest(ctx,authURL+'validate',{headers:{Authorization:'OAuth '+userToken}});
  check(user?.user_id&&user.login&&user.client_id===app.client_id&&Array.isArray(user.scopes)&&user.scopes.includes('bits:read'),
    403,'Dem Kanal fehlt die Freigabe für bits:read. Bitte erneut verbinden.');
  const old=snapshot.twitch;
  check(!old.login||(old.broadcasterId===user.user_id&&old.callback===info.callback),409,
    'Bitte erst den bisherigen Kanal trennen.');
  const api=await eventAPI(ctx,app);
  const link=random();
  const current={login:user.login,broadcasterId:user.user_id,callback:info.callback,status:pending,link};
  // Twitch may challenge the callback before returning 202. Commit the channel first.
  await store.write(s=>{
    check(s.twitch.link===old.link,409,conflict);
    const {clientId,secretEnc}=s.twitch;
    s.twitch={clientId,secretEnc,...current};
  });
  let sub;
  try{
    const result=await api('POST',{},{
      type:'channel.cheer',version:'1',condition:{broadcaster_user_id:user.user_id},
      transport:{method:'webhook',callback:current.callback,secret:secret('twitch:eventsub:'+origin)}
    },[409]);
    sub=result===null?await findSubscription(api,current):result?.data?.[0];
    check(matches(sub,current)&&active(sub.status),502,'Kein passendes Twitch-Abo gefunden. Bitte erneut verbinden.');
  }catch(err){
    await store.write(s=>{
      if(s.twitch.link===link&&!s.twitch.subId)s.twitch=old;
    });
    throw err;
  }
  await store.write(s=>{
    const t=s.twitch;
    check(t.link===link&&(!t.subId||t.subId===sub.id),409,conflict);
    t.subId=sub.id;
    if(t.status===pending)t.status=sub.status;
  });
}

export async function callback(request,ctx){
  const target=new URL('/admin',ctx.origin);
  try{
    await finishOAuth(request,ctx);
    target.searchParams.set('twitch','ok');
  }catch(error){
    target.searchParams.set('twitch','error');
    target.searchParams.set('reason',error instanceof Problem?error.message:'Twitch-Verbindung fehlgeschlagen. Bitte erneut versuchen.');
  }
  return new Response(null,{status:303,headers:{Location:target.href,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}

async function verify(request,origin){
  const header=name=>request.headers.get('Twitch-Eventsub-'+name)||'';
  const id=header('Message-Id'),date=header('Message-Timestamp'),stamp=Date.parse(date);
  check(id&&id.length<=256&&Math.abs(Date.now()-stamp)<=ttl,403,'Ungültige Twitch-Benachrichtigung.');
  check(Number(request.headers.get('Content-Length')||0)<=65536,413);
  const raw=Buffer.from(await request.arrayBuffer());
  check(raw.length<=65536,413);
  const mac=createHmac('sha256',secret('twitch:eventsub:'+origin)).update(id).update(date).update(raw).digest('hex');
  check(equal('sha256='+mac,header('Message-Signature')),403,'Ungültige Twitch-Signatur.');
  let body;
  try{body=JSON.parse(raw.toString('utf8'));}catch{throw new Problem(400,'Ungültige Twitch-Nachricht.');}
  check(body?.subscription&&(!header('Subscription-Type')||header('Subscription-Type')==='channel.cheer')
    &&(!header('Subscription-Version')||header('Subscription-Version')==='1'),400);
  return {id,stamp,body,kind:header('Message-Type')};
}

export async function webhook(request,ctx){
  const {id,stamp,body,kind}=await verify(request,ctx.origin);
  const {event,subscription:sub,challenge}=body;
  return ctx.store.write(async(s,query)=>{
    const t=s.twitch;
    check(matches(sub,t)&&t.callback===ctx.origin+'/api/eventsub'&&
      (t.subId===sub.id||(!t.subId&&t.status===pending)),403,'Unerwartetes Twitch-Abo.');
    t.subId=sub.id;
    if(kind==='webhook_callback_verification'){
      check(active(t.status)&&sub.status===pending&&typeof challenge==='string'&&challenge.length,400);
      t.status='enabled';
      return new Response(challenge,{headers:{'Content-Type':'text/plain','Content-Length':String(Buffer.byteLength(challenge))}});
    }
    if(kind==='revocation'){
      check(sub.status&&!active(sub.status)&&!event&&!challenge,400);
      t.status=sub.status;
      await anonymize(s,query);
    }else{
      check(kind==='notification'&&sub.status==='enabled'&&active(t.status)&&
        event?.broadcaster_user_id===t.broadcasterId&&Number.isSafeInteger(event.bits)&&event.bits>0,400);
      t.status='enabled';
      const name=event.is_anonymous===false&&typeof event.user_name==='string'?event.user_name:null;
      await ctx.addEvent(s,query,{id,stamp,name,bits:event.bits});
    }
    return new Response(null,{status:204});
  });
}
