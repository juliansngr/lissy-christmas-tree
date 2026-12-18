import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {mkdtemp, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createStore} from '../server/store.mjs';
import {addEvent,details} from '../server/events.mjs';
import {random} from '../server/security.mjs';
import {callback,twitchAction,twitchInfo,webhook} from '../server/twitch.mjs';

process.env.APP_KEY=random();
const origin='https://baum.example.org';
const pending='webhook_callback_verification_pending';
const clientId='test-client',clientSecret=random(), appToken=random(), userToken=random();
const snapshot=s=>twitchInfo(s,origin);
const params=response=>new URL(response.headers.get('Location')).searchParams;

async function setup(t){
  const dir=await mkdtemp(join(tmpdir(),'fam-test-'));
  const store=createStore(null,dir);
  t.after(async()=>{await store.close();await rm(dir,{recursive:true});});
  const session='s:'+random();
  await store.write(async(s,q)=>{
    s.live=s.names=true;
    await q('INSERT INTO fam_access(token,expires) VALUES($1,$2)',[session,Date.now()+3600000]);
  });
  const ctx={store,origin,session,addEvent};
  const api={
    user:{client_id:clientId,user_id:'5544',login:'testkanal',scopes:['bits:read']},
    deleted:[],subscriptions:[],exchanges:0
  };
  // Only this function receives outbound API calls. Assertions that fail here
  // produce a failed OAuth callback and are never forwarded to the browser.
  ctx.fetch=async (input,opts)=>{
    const url=new URL(input);
    if(url.href==='https://id.twitch.tv/oauth2/token'){
      const grant=Object.fromEntries(opts.body);
      assert.equal(grant.client_id,clientId);
      assert.equal(grant.client_secret,clientSecret);
      if(grant.grant_type==='authorization_code'){
        assert.equal(grant.redirect_uri,origin+'/api/twitch');
        assert.equal(grant.code,'valid');
        api.exchanges++;
        return Response.json({access_token:userToken,refresh_token:random()});
      }
      assert.equal(grant.grant_type,'client_credentials');
      return Response.json({access_token:appToken});
    }
    if(url.href==='https://id.twitch.tv/oauth2/validate'){
      assert.equal(opts.headers.Authorization,'OAuth '+userToken);
      return Response.json(api.user);
    }
    assert.equal(url.origin+url.pathname,'https://api.twitch.tv/helix/eventsub/subscriptions');
    assert.equal(opts.headers.Authorization,'Bearer '+appToken);
    assert.equal(opts.headers['Client-Id'],clientId);
    if(opts.method==='POST'){
      const sub=JSON.parse(opts.body);
      assert.equal(sub.type,'channel.cheer');
      assert.equal(sub.version,'1');
      assert.equal(sub.condition.broadcaster_user_id,'5544');
      assert.equal(sub.transport.method,'webhook');
      assert.equal(sub.transport.callback,origin+'/api/eventsub');
      if(api.subscriptions.some(x=>x.id==='our-id'))return new Response(null,{status:409});
      api.secret=sub.transport.secret;
      delete sub.transport.secret;
      api.sub={...sub,status:pending,id:'our-id'};
      api.subscriptions.push(api.sub);
      if(api.onCreate)await api.onCreate();
      return Response.json({data:[api.sub]},{status:202});
    }
    if(opts.method==='GET'){
      const filter=url.searchParams;
      assert.ok(filter.has('subscription_id')||filter.has('user_id'));
      return Response.json({data:api.subscriptions});
    }
    assert.equal(opts.method,'DELETE');
    api.deleted.push(url.searchParams.get('id'));
    return new Response(null,{status:204});
  };
  const action=(a,body={})=>twitchAction(a,body,ctx);
  await action('twitchSave',{clientId,clientSecret});
  const authorize=async()=>new URL((await action('twitchConnect')).url).searchParams;
  const finish=async (state,sessionId=session)=>callback(new Request(origin+'/api/twitch?code=valid&state='+state),
    {...ctx,session:sessionId});
  async function connect(){
    const result=await finish((await authorize()).get('state'));
    assert.equal(result.status,303);
    assert.equal(params(result).get('twitch'),'ok',params(result).get('reason'));
  }
  function send({id=random(),date=new Date().toISOString(),kind='notification',signature,sub={},event={},challenge}={}){
    const subscription={...api.sub,status:'enabled',...sub};
    const data={subscription};
    if(challenge)data.challenge=challenge;
    if(kind==='notification')data.event={is_anonymous:false,user_name:'Füchslein',bits:150,
      broadcaster_user_id:'5544',message:'Nicht dauerhaft speichern',...event};
    const raw=JSON.stringify(data,null,1)+'\n';
    const mac=createHmac('sha256',api.secret).update(id+date+raw).digest('hex');
    return webhook(new Request(origin+'/api/eventsub',{method:'POST',headers:{
      'Twitch-Eventsub-Message-Timestamp':date,'Twitch-Eventsub-Message-Id':id,
      'Twitch-Eventsub-Message-Type':kind,'Twitch-Eventsub-Message-Signature':signature??'sha256='+mac,
      'Twitch-Eventsub-Subscription-Type':'channel.cheer','Twitch-Eventsub-Subscription-Version':'1'
    },body:raw}),ctx);
  }
  return {ctx,store,api,action,authorize,finish,connect,send};
}

test('OAuth-Status ist einmalig, zeitbegrenzt und an die Admin-Sitzung gebunden', async t=>{
  const {ctx,store,authorize,finish,api}=await setup(t);
  await assert.rejects(twitchAction('twitchConnect',{},{...ctx,origin:'http://localhost:3000'}),{status:400});
  const auth=await authorize();
  assert.equal(auth.get('redirect_uri'),origin+'/api/twitch');
  assert.equal(auth.get('scope'),'bits:read');
  assert.equal(auth.get('response_type'),'code');
  assert.equal(auth.has('client_secret'),false);
  const state=auth.get('state');
  assert.equal(params(await finish(state,random())).get('twitch'),'error');
  assert.equal(params(await finish(state)).get('twitch'),'ok');
  assert.equal(params(await finish(state)).get('twitch'),'error');
  const stale=(await authorize()).get('state');
  await store.write((s,q)=>q('UPDATE fam_access SET deadline=0'));
  assert.equal(params(await finish(stale)).get('twitch'),'error');
  assert.equal(api.exchanges,1);
  for(const key of [userToken,appToken,clientSecret,api.secret]){
    assert.ok(!JSON.stringify(await store.read()).includes(key));
    assert.ok(!JSON.stringify(await store.read(snapshot)).includes(key));
  }
});

test('Fehlende Berechtigung und falsche OAuth-App verhindern die Verknüpfung',async t=>{
  const {authorize,finish,api}=await setup(t);
  api.user.scopes=[];
  assert.equal(params(await finish((await authorize()).get('state'))).get('twitch'),'error');
  api.user.scopes=['bits:read'];
  api.user.client_id='unbekannt';
  assert.equal(params(await finish((await authorize()).get('state'))).get('twitch'),'error');
  assert.equal(api.subscriptions.length,0);
});

test('Challenge vor 202, gültige Signatur über rohe Bytes, Dubletten und anonyme Cheers',async t=>{
  const {store,api,connect,send}=await setup(t);
  api.onCreate=async()=>{
    const res=await send({kind:'webhook_callback_verification',challenge:'ABC-001',sub:{status:pending}});
    assert.equal(res.headers.get('content-type'),'text/plain');
    assert.equal(res.headers.get('content-length'),'7');
    assert.equal(await res.text(),'ABC-001');
  };
  await connect();
  assert.equal((await store.read(snapshot)).status,'enabled');
  const id=random();
  const date=new Date().toISOString().replace('Z','123456Z');
  const batch=await Promise.all([send({id,date}),send({id,date}),send({event:{is_anonymous:true}})]);
  assert.ok(batch.every(x=>x.status===204));
  assert.equal((await store.read()).totalBits,300);
  const {people}=await store.read(details);
  assert.deepEqual(people,[[1,'Füchslein',150,Date.parse(date)]]);
  const revocation={kind:'revocation',sub:{status:'authorization_revoked'}};
  assert.equal((await send(revocation)).status,204);
  assert.equal((await store.read(snapshot)).status,'authorization_revoked');
  assert.equal((await store.read()).names,false);
  const [row]=await store.read((s,q)=>q('SELECT COUNT(*) AS n FROM fam_events WHERE sender IS NOT NULL'));
  assert.equal(row.n,0);
  await assert.rejects(send(),{status:400});
});

test('Ungültige Signatur, Replay, falscher Kanal und andere Abos werden verworfen',async t=>{
  const {store,connect,send}=await setup(t);
  await connect();
  await assert.rejects(send({signature:'sha256=00'}),{status:403});
  await assert.rejects(send({date:new Date(Date.now()-610000).toISOString()}),{status:403});
  await assert.rejects(send({sub:{id:'other'}}),{status:403});
  await assert.rejects(send({sub:{condition:{broadcaster_user_id:'1'}}}),{status:403});
  await assert.rejects(send({sub:{type:'channel.bits.use'}}),{status:403});
  await assert.rejects(send({event:{broadcaster_user_id:'1'}}),{status:400});
  assert.equal((await store.read()).layout,'');
});

test('Statusprüfung, Reconnect bei 409 und Trennen betreffen nur das passende Abo',async t=>{
  const {store,api,action,connect}=await setup(t);
  await connect();
  assert.equal((await store.read(snapshot)).status,pending);
  api.sub.status='enabled';
  api.subscriptions.unshift({...api.sub,id:'other',transport:{method:'webhook',callback:'https://example.net/api/eventsub'}});
  await action('twitchCheck');
  assert.equal((await store.read(snapshot)).status,'enabled');
  await connect();
  assert.equal((await store.read(snapshot)).status,'enabled');
  assert.equal((await store.read()).twitch.subId,'our-id');
  await action('twitchDisconnect');
  assert.deepEqual(api.deleted,['our-id']);
  const result=await store.read(snapshot);
  assert.equal(result.status,'disconnected');
  assert.equal(result.configured,true);
  assert.equal(result.login,null);
});
