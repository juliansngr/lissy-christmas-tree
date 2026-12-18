import model from '../demo/modell.js';
import {initial} from './store.mjs';
import {digest,random,check} from './security.mjs';

export const DAY=24*3600*1000;

export async function addEvent(s,query,{id,stamp,name,bits},manual=false){
  if(!manual&&(!s.live || stamp<s.since))return false;
  if(!Number.isSafeInteger(bits)||bits<1||bits>2147483647||!Number.isSafeInteger(stamp)||!id)return false;
  const tier=model.tierFor(bits,s.prices);
  if(!tier)return false;
  const seq=s.layout.length+1;
  const hash=digest(id);
  const label=s.names&&typeof name==='string' ? name.trim().slice(0,32)||null : null;
  const result=await query('INSERT INTO fam_events (seq,msg,stamp,amount,sender) VALUES($1,$2,$3,$4,$5) ON CONFLICT(msg) DO NOTHING RETURNING seq',
    [seq,(manual?'manual:':'twitch:')+hash,stamp,bits,label]);
  if(!result.length)return false;
  s.layout+=model.encode(tier,parseInt(hash.slice(-2),16)%4);
  s.totalBits+=bits;
  return true;
}

export const snapshot=s=>({
  version:s.version,epoch:s.epoch,live:s.live,started:s.started,revision:s.revision||0,
  visible:s.visible,names:s.names,prices:s.prices,layout:s.layout,effects:s.effects,finale:s.finale,
  channel:s.twitch.status==='enabled'?s.twitch.login:null
});

export async function details(s,q,params=new URLSearchParams()){
  // Nur freigegebene, weiterhin sichtbare Einträge. Keine internen Twitch-IDs.
  const revision=s.revision||0;
  const after=params.get('epoch')===s.epoch&&params.get('revision')===String(revision)?Number(params.get('after')):0;
  const start=Number.isSafeInteger(after)&&after>0&&after<=s.layout.length?after:0;
  if(!s.names)return {epoch:s.epoch,revision,start:0,people:[]};
  const rows=await q('SELECT seq,sender,amount,stamp FROM fam_events WHERE sender IS NOT NULL AND stamp>$1 AND seq>$2 ORDER BY seq',[Date.now()-DAY,start]);
  return {epoch:s.epoch,revision,start,people:rows.map(r=>[r.seq,r.sender,r.amount,Number(r.stamp)])};
}

export async function recent(s,q,filter=''){
  const search=filter.trim().toLowerCase().slice(0,32);
  if(search&&!s.names)return [];
  const rows=search
    ? await q("SELECT seq,sender,amount,stamp,msg FROM fam_events WHERE stamp>$1 AND LOWER(sender) LIKE $2 ESCAPE '!' ORDER BY seq DESC LIMIT 100",[Date.now()-DAY,'%'+search.replace(/[!%_]/g,'!$&')+'%'])
    : await q('SELECT seq,sender,amount,stamp,msg FROM fam_events WHERE stamp>$1 ORDER BY seq DESC LIMIT 100',[Date.now()-DAY]);
  return rows.map(({seq,sender,amount,stamp,msg})=>({
    seq, name:s.names&&Number(stamp)>Date.now()-DAY?sender:null, bits:amount, stamp:Number(stamp),manual:msg.startsWith('manual:')
  }));
}

export async function control(s,q,body){
  const {action}=body;
  switch(action){
    case 'start':
      if(!s.live){
        s.since=Date.now();
        s.started ||= s.since;
        s.live=true;
      }
      break;
    case 'stop':
      s.live=false;
      break;
    case 'settings':
      if(body.prices!==undefined){
        check(Array.isArray(body.prices)&&body.prices.length===model.tiers.length&&
          body.prices.every((n,i)=>Number.isInteger(n)&&n>=1&&n<=1000000&&(!i||n>body.prices[i-1])),400,'Die Bits müssen je Stufe ansteigen (1 bis 1.000.000).');
        s.prices=body.prices;
      }
      for(const field of ['visible','effects','names']){
        if(body[field]===undefined)continue;
        check(typeof body[field]==='boolean');
        if(field==='names'&&!body.names){
          await q('UPDATE fam_events SET sender=NULL');
          s.revision=(s.revision||0)+1;
        }
        s[field]=body[field];
      }
      break;
    case 'finale':s.finale=Date.now();break;
    case 'add':
      check(Number.isSafeInteger(body.bits)&&body.bits>=s.prices[0]&&body.bits<=1000000,400,'Betrag liegt außerhalb der aktiven Stufen.');
      check(body.name==null||typeof body.name==='string'&&body.name.length<=32);
      await addEvent(s,q,{id:random(),stamp:Date.now(),bits:body.bits,name:body.name},true);
      break;
    case 'redact':
      check(body.epoch===s.epoch,409,'Der Baum wurde bereits zurückgesetzt.');
      check(Number.isSafeInteger(body.seq)&&body.seq>0);
      await q('UPDATE fam_events SET sender=NULL WHERE seq=$1',[body.seq]);
      s.revision=(s.revision||0)+1;
      break;
    case 'reset': {
      check(body.confirm==='RESET',400,'Bitte das Leeren bestätigen.');
      check(!s.live,409,'Bitte zuerst die Aktion pausieren.');
      const {epoch,started,since,layout,totalBits,finale}=initial();
      Object.assign(s,{epoch,started,since,layout,totalBits,finale,names:false});
      await q('DELETE FROM fam_events');
      break;
    }
    default:check(false,400,'Unbekannte Aktion.');
  }
  return {ok:true};
}
export async function cleanup(s,q){
  const now=Date.now();
  await q('DELETE FROM fam_access WHERE expires<=$1',[now]);
  const rows=await q('DELETE FROM fam_events WHERE stamp<=$1 RETURNING seq',[now-DAY]);
  if(rows.length)s.revision=(s.revision||0)+1;
  return {ok:true};
}
