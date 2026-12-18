import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {createStore} from '../server/store.mjs';
import {addEvent, cleanup, control, details, recent, snapshot} from '../server/events.mjs';
import model from '../demo/modell.js';

const db=process.env.FAM_TEST_PG_URL;
test('PostgreSQL: parallele Zustellung über zwei Pools, Dubletten und Rollback', {
  skip:db?false:'FAM_TEST_PG_URL für eine eigene Testdatenbank setzen'
}, async()=>{
  // Isolate every run. Do not use the normal application connection variables.
  const schema='fam_test_'+randomUUID().replaceAll('-','');
  const url=new URL(db);
  url.searchParams.set('options','-c search_path='+schema);
  const client=new pg.Client({connectionString:url.href,connectionTimeoutMillis:5000});
  await client.connect();
  const stores=[createStore(url.href),createStore(url.href)];
  let created=false;
  try{
    await client.query('CREATE SCHEMA '+schema);
    created=true;
    const schemaOf=async q=>(await q('SELECT current_schema() AS name'))[0].name;
    assert.equal(await schemaOf(async sql=>(await client.query(sql)).rows),schema);
    const [a,b]=stores;
    const first=await Promise.all([a.read(snapshot),b.read(snapshot)]);
    assert.deepEqual(first[0],first[1]);
    await a.write(async(s,q)=>{
      assert.equal(await schemaOf(q),schema);
      await control(s,q,{action:'start'});
      await control(s,q,{action:'settings',names:true});
    });
    const before=await b.read(snapshot);
    const stamp=Date.now();
    const events=Array.from({length:200},(_,i)=>({
      id:'pg-'+i,name:'Test-'+i,bits:model.tiers[i%model.tiers.length].bits,stamp
    }));
    const apply=(store,event)=>store.write((s,q)=>addEvent(s,q,event));
    const results=await Promise.all(events.flatMap((e,i)=>[
      apply(stores[i%2],e),apply(stores[1-i%2],e)
    ]));
    assert.equal(results.filter(Boolean).length,events.length);
    const state=await a.read();
    assert.equal(state.version,before.version+events.length);
    assert.equal(state.totalBits,events.reduce((sum,e)=>sum+e.bits,0));
    assert.equal(state.layout.length,events.length);
    const {people}=await b.read(details);
    assert.equal(people.length,events.length);
    assert.deepEqual(new Set(people.map(row=>row[1])),new Set(events.map(e=>e.name)));
    people.forEach(([seq,,bits,time],i)=>{
      assert.equal(seq,i+1);
      assert.equal(time,stamp);
      assert.equal(model.decode(state.layout[i],i).tier.bits,bits);
    });
    const extra={...events[0],id:'rollback'};
    await assert.rejects(a.write(async(s,q)=>{
      assert.equal(await addEvent(s,q,extra),true);
      throw new Error('Testabbruch');
    }),/Testabbruch/);
    assert.deepEqual(await b.read(),state);
    assert.equal(await apply(b,extra),true);
    assert.equal((await a.read(details)).people.length,events.length+1);
    const oldStamp=stamp-365*86400000;
    await a.write(async(s,q)=>{
      await q('UPDATE fam_events SET stamp=$1',[oldStamp]);
      await q('UPDATE fam_events SET sender=$1 WHERE seq=1',['ErsterTag']);
    });
    await b.write(cleanup);
    const retained=await a.read(details);
    assert.equal(retained.people.length,201);
    assert.equal(retained.people[0][3],oldStamp);
    assert.equal((await b.read(recent)).length,100);
    const matches=await a.read((s,q)=>recent(s,q,'ersterTag'));
    assert.ok(matches.some(r=>r.seq===1 && r.stamp===oldStamp));
  }finally{
    try{
      await Promise.all(stores.map(s=>s.close()));
      if(created)await client.query('DROP SCHEMA '+schema+' CASCADE');
    }finally{await client.end();}
  }
});
