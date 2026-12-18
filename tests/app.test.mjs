import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {createHmac} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {passwordHash,random,secret} from '../server/security.mjs';
import {createStore,upgradeTree} from '../server/store.mjs';
import {dispatch} from '../server/router.mjs';
import model from '../demo/modell.js';

const origin='http://localhost:3417';
const user={username:'test-user',password:random()};
delete process.env.VERCEL;
Object.assign(process.env,{APP_URL:origin,APP_KEY:random(),CRON_SECRET:random(),
  ADMIN_USER:user.username,ADMIN_HASH:await passwordHash(user.password)});

async function setup(t){
  const dir=await mkdtemp(join(tmpdir(),'fam-app-'));
  let store=createStore(null,dir),cookie='';
  t.after(async()=>{await store.close();await rm(dir,{recursive:true,force:true});});
  function route(path,options={}){
    const req=new Request(origin+'/api/'+path,options);
    return dispatch(req,path.split('?')[0],store);
  }
  const read=(path,headers={cookie})=>route(path,{headers});
  const data=async path=>{
    const response=await read(path);
    assert.equal(response.status,200);
    return response.json();
  };
  const write=(action,args={},headers={})=>route('admin',{method:'POST',
    headers:{origin,cookie,'content-type':'application/json','x-fam':'1',...headers},
    body:JSON.stringify({action,...args})});
  async function login(){
    const res=await write('login',user);
    assert.equal(res.status,200);
    const header=res.headers.get('set-cookie');
    assert.match(header,/HttpOnly; SameSite=Lax/);
    cookie=header.split(';')[0];
  }
  async function reopen(){await store.close();store=createStore(null,dir);}
  return {store,route,read,data,write,login,reopen};
}

test('Regie nennt bei Alias-Aufrufen nur APP_URL und lehnt fremde Login-Adressen ab',async t=>{
  const {read,write,login}=await setup(t);
  const alias='https://baum.example.org';
  const start=await dispatch(new Request(alias+'/api/admin',{headers:{'x-forwarded-host':'example.net'}}),'admin');
  assert.equal(start.status,401);
  assert.equal(start.headers.get('x-fam-admin-origin'),origin);
  assert.match(start.headers.get('cache-control'),/no-store/);
  for(const from of [alias,'null','']){
    const denied=await write('login',user,{origin:from});
    assert.equal(denied.status,403);
    assert.equal(denied.headers.get('x-fam-admin-origin'),origin);
    assert.equal(denied.headers.has('set-cookie'),false);
  }
  await login();
  assert.equal((await read('admin')).headers.get('x-fam-admin-origin'),origin);
  assert.equal((await read('baum')).headers.has('x-fam-admin-origin'),false);
});

test('Regie, Herkunftsschutz, Passwort, Nur-Lese-Link und Sitzungsende',async t=>{
  const {read,data,write,login}=await setup(t);
  assert.equal((await read('admin')).status,401);
  assert.equal((await read('obs')).status,401);
  assert.equal((await write('login',user,{origin:'https://example.net'})).status,403);
  assert.equal((await write('login',{...user,password:'wrong'})).status,401);
  await login();
  assert.equal((await write('start',{}, {'x-fam':''})).status,403);
  const admin=await data('admin');
  assert.equal(admin.twitch.canConnect,false);
  const bearer={authorization:'Bearer '+new URL(admin.overlayUrl).hash.slice(1)};
  assert.equal((await read('admin',bearer)).status,401);
  assert.equal((await read('obs',bearer)).status,200);
  assert.equal((await write('settings',{visible:false})).status,200);
  const tree=await data('baum');
  assert.equal(tree.visible,false);
  assert.equal(tree.live,false);
  assert.deepEqual(await data('obs'),tree);
  assert.doesNotMatch(JSON.stringify(tree),/overlayUrl|clientId|secret|sender|totalBits|recent/);
  assert.ok((await read('baum')).headers.has('Vercel-CDN-Cache-Control'));
  assert.match((await read('details')).headers.get('cache-control'),/no-store/);
  assert.equal((await write('logout')).status,200);
  assert.equal((await read('admin')).status,401);
});

test('PNG-Daten und Exportmodul setzen eine aktive Regie-Sitzung voraus, auch mit OBS-Link',async t=>{
  const {read,data,write,login}=await setup(t);
  const paths=['export','export?module'];
  for(const path of paths)assert.equal((await read(path)).status,401);
  await login();
  const admin=await data('admin');
  const bearer={authorization:'Bearer '+new URL(admin.overlayUrl).hash.slice(1)};
  for(const path of paths){
    assert.equal((await read(path,bearer)).status,401);
    const response=await read(path);
    assert.equal(response.status,200);
    assert.match(response.headers.get('cache-control'),/no-store/);
  }
  const module=await read('export?module');
  assert.match(module.headers.get('content-type'),/javascript/);
  assert.match(await module.text(),/export default treePng/);
  await write('add',{bits:500,name:'Probe'});
  const {layout,names,epoch,revision}=await data('baum');
  assert.equal(layout.length,1);
  assert.deepEqual(await data('export'),{layout,names,epoch,revision});
  await write('logout');
  for(const path of paths)assert.equal((await read(path)).status,401);
});

test('Preiswechsel, Neustart, Suche, Detailabgleich, Moderation und sicherer Reset',async t=>{
  const {data,write,login,reopen}=await setup(t);
  await login();
  const prices=(await data('baum')).prices;
  assert.equal((await write('add',{bits:49})).status,400);
  await write('add',{bits:100,name:'Verdeckt'});
  await write('settings',{names:true});
  prices[1]=120;
  assert.equal((await write('settings',{prices:[50,49]})).status,400);
  assert.equal((await write('settings',{prices})).status,200);
  await write('add',{bits:100,name:'Herz_1'});
  const {epoch,revision}=await data('baum');
  const delta='details?epoch='+epoch+'&revision='+revision+'&after=2';
  await write('add',{bits:20000,name:'Herz21'});
  await reopen();
  const s=await data('baum');
  assert.deepEqual(Array.from(s.layout,model.decode).map(e=>e.tier.icon),['bauble','snow','top']);
  assert.deepEqual((await data('details')).people.map(r=>r[1]),['Herz_1','Herz21']);
  assert.deepEqual((await data(delta)).people.map(r=>r[1]),['Herz21']);
  assert.equal((await data('admin?search=herz_')).recent.length,1);
  assert.equal((await write('redact',{seq:2,epoch})).status,200);
  assert.equal((await data(delta)).start,0);
  assert.deepEqual((await data('details')).people.map(r=>r[1]),['Herz21']);
  await write('settings',{names:false});
  await write('settings',{names:true});
  assert.equal((await data('details')).people.length,0);
  await write('start');
  assert.equal((await write('reset',{confirm:'RESET'})).status,409);
  await write('stop');
  assert.equal((await write('reset')).status,400);
  assert.equal((await write('reset',{confirm:'RESET'})).status,200);
  assert.equal((await write('redact',{seq:1,epoch})).status,409);
  assert.equal((await data('baum')).layout,'');
  assert.equal((await data('admin')).totalBits,0);
});

test('Signierte Cheers, Pause, anonyme Cheers und Dubletten über mehrere Streamtage',async t=>{
  const {route,read,data,write,login,store}=await setup(t);
  await login();
  const callback=origin+'/api/eventsub';
  await store.write(s=>{s.twitch={broadcasterId:'42',callback,status:'enabled',login:'testkanal',subId:'abc'};});
  await write('settings',{names:true});
  function cheer(id,bits,anonymous=false){
    const body=JSON.stringify({
      subscription:{type:'channel.cheer',version:'1',id:'abc',status:'enabled',
        transport:{method:'webhook',callback},condition:{broadcaster_user_id:'42'}},
      event:{broadcaster_user_id:'42',is_anonymous:anonymous,user_name:'Winter',bits}});
    const date=new Date().toISOString();
    const mac=createHmac('sha256',secret('twitch:eventsub:'+origin)).update(id+date+body).digest('hex');
    return route('eventsub',{method:'POST',body,headers:{
      'Twitch-Eventsub-Message-Type':'notification','Twitch-Eventsub-Message-Id':id,
      'Twitch-Eventsub-Message-Timestamp':date,'Twitch-Eventsub-Message-Signature':'sha256='+mac}});
  }
  await cheer('vorher',20000);
  await write('start');
  const results=await Promise.all([cheer('doppelt',750),cheer('doppelt',750),cheer('anonym',2000,true),cheer('klein',49)]);
  assert.ok(results.every(r=>r.status===204));
  await write('stop');
  await cheer('pause',5000);
  assert.equal((await data('admin')).totalBits,2750);
  assert.equal((await data('baum')).layout.length,2);
  assert.deepEqual((await data('details')).people.map(r=>r.slice(1,3)),[['Winter',750]]);
  const firstDay=Date.now()-60*86400000;
  await store.write(async(s,q)=>{
    await q('UPDATE fam_events SET stamp=$1',[firstDay]);
    await q('INSERT INTO fam_access(token,expires) VALUES($1,$2)',['expired',firstDay]);
  });
  const before=await data('baum');
  assert.deepEqual((await data('details')).people,[[1,'Winter',750,firstDay]]);
  assert.equal((await read('cleanup')).status,401);
  assert.equal((await read('cleanup',{authorization:'Bearer '+process.env.CRON_SECRET})).status,200);
  assert.equal((await store.read((s,q)=>q("SELECT token FROM fam_access WHERE token='expired'"))).length,0);
  assert.deepEqual(await data('baum'),before);
  assert.deepEqual((await data('details')).people,[[1,'Winter',750,firstDay]]);
  assert.equal((await data('admin')).recent.length,2);
  assert.equal((await data('admin?search=winter')).recent[0].stamp,firstDay);
  await write('start');
  await cheer('doppelt',750);
  await cheer('neuer-tag',500);
  assert.equal((await data('admin')).totalBits,3250);
  assert.equal((await data('baum')).layout.length,3);
  assert.deepEqual((await data('details')).people.map(r=>r.slice(0,3)),[[1,'Winter',750],[3,'Winter',500]]);
  await write('redact',{seq:1,epoch:before.epoch});
  assert.deepEqual((await data('details')).people.map(r=>r[0]),[3]);
  await write('stop');
  await write('reset',{confirm:'RESET'});
  assert.equal((await store.read((s,q)=>q('SELECT seq FROM fam_events'))).length,0);
});

test('Umstellung auf 21 Stufen behält Waschi, Zuckerstange, Spitze und Farben am alten Baum',()=>{
  const prices=model.tiers.filter(t=>t.bits!==450).map(t=>t.bits);
  const layout=[8,17,18,19].map(i=>String.fromCharCode(36+4*i+2)).join('');
  const tree=upgradeTree({prices,layout});
  assert.deepEqual(tree.prices,model.tiers.map(t=>t.bits));
  const events=Array.from(tree.layout,model.decode);
  assert.deepEqual(events.map(e=>e.tier.icon),['cane','dog','kacke','top']);
  assert.ok(events.every(e=>e.color===2));
  assert.equal(upgradeTree(tree).layout,tree.layout);
});
