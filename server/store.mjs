import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import pg from 'pg';
import model from '../demo/modell.js';
import {random} from './security.mjs';

export const initial = () => ({
  version:1, epoch:random().slice(0,12), started:0, since:0, live:false,
  visible:true, names:false, effects:true, finale:0,
  layout:'',totalBits:0, prices:model.tiers.map(t=>t.bits), twitch:{}
});

// Vor der Einführung des Regenbogenherzens lag Waschi noch auf Platz 17.
// Bereits aufgehängte Kugeln bleiben am Ast, auch wenn ihre Stufe jetzt günstiger ist.
export function upgradeTree(s){
  if(s.prices.length!==20)return s;
  const old=s.prices;
  const middle=Math.floor((old[7]+old[8])/2);
  s.prices=[...old.slice(0,8),middle,...old.slice(8)];
  for(let i=1;i<s.prices.length;i++)s.prices[i]=Math.max(s.prices[i],s.prices[i-1]+1);
  const position=[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,17,9,19,20];
  s.layout=Array.from(s.layout,c=>{
    const code=c.charCodeAt(0)-36;
    return model.encode(model.tiers[position[Math.floor(code/4)]],code%4);
  }).join('');
  return s;
}

const schema=[
  'CREATE TABLE IF NOT EXISTS fam_state (id INTEGER PRIMARY KEY, body TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS fam_events (seq INTEGER PRIMARY KEY, msg TEXT UNIQUE NOT NULL, stamp BIGINT NOT NULL, amount INTEGER NOT NULL, sender TEXT)',
  'CREATE TABLE IF NOT EXISTS fam_access (token TEXT PRIMARY KEY, expires BIGINT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, oauth TEXT, deadline BIGINT)'
];

export function createStore(url,dir='.fam'){
  let ready, pool, db, tail=Promise.resolve();
  const postgres=Boolean(url);
  async function connect(){
    let client;
    if(postgres){
      if(!pool){
        pool=new pg.Pool({connectionString:url,max:4,idleTimeoutMillis:10000,connectionTimeoutMillis:5000,allowExitOnIdle:true});
        pool.on('error',err=>console.error('PostgreSQL-Verbindung unterbrochen',err.code));
      }
      client=await pool.connect();
    }else{
      if(process.env.VERCEL)throw Error('DATABASE_URL fehlt');
      if(!db){
        const {DatabaseSync}=await import('node:sqlite');
        mkdirSync(dir,{recursive:true});
        db=new DatabaseSync(resolve(dir,'baum.sqlite'));
        db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000');
      }
    }
    const query=async (sql,params=[])=>{
      if(client)return (await client.query(sql,params)).rows;
      const stmt=db.prepare(sql);
      return params.length ? stmt.all(Object.fromEntries(params.map((v,i)=>['$'+(i+1),v]))) : stmt.all();
    };
    return {query,release:()=>client?.release()};
  }
  async function initialize(){
    const {query,release}=await connect();
    try{
      if(postgres){
        await query('BEGIN');
        // Gleichzeitig startende Vercel-Funktionen legen das Schema nur einmal an.
        await query('SELECT pg_advisory_xact_lock(19692026)');
      }
      for(const sql of schema)await query(sql);
      await query('INSERT INTO fam_state(id,body) VALUES(1,$1) ON CONFLICT(id) DO NOTHING',[JSON.stringify(initial())]);
      if(postgres)await query('COMMIT');
    }catch(error){
      if(postgres)await query('ROLLBACK').catch(()=>{});
      throw error;
    }finally{release();}
  }
  async function run(fn,write){
    await (ready??=initialize().catch(e=>{ready=null;throw e;}));
    const {query,release}=await connect();
    const tx=write||(postgres&&fn.length>1);
    try{
      if(write) await query(postgres?'BEGIN':'BEGIN IMMEDIATE');
      else if(tx)await query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const [row]=await query('SELECT body FROM fam_state WHERE id=1'+(write&&postgres?' FOR UPDATE':''));
      const s=upgradeTree(JSON.parse(row.body));
      const result=await fn(s,query);
      if(write){
        if(row.body!==JSON.stringify(s)){
          s.version++;
          await query('UPDATE fam_state SET body=$1 WHERE id=1',[JSON.stringify(s)]);
        }
      }
      if(tx)await query('COMMIT');
      return result;
    }catch(error){
      if(tx)await query('ROLLBACK').catch(()=>{});
      throw error;
    }finally{release();}
  }
  function task(fn,write){
    if(postgres)return run(fn,write);
    const next=tail.then(()=>run(fn,write));
    tail=next.catch(()=>{});
    return next;
  }
  return {
    read:(fn=s=>s)=>task(fn,false),
    write:fn=>task(fn,true),
    close:async()=>{await tail;db?.close();await pool?.end();}
  };
}
export const store=createStore(process.env.DATABASE_URL||process.env.POSTGRES_URL);
