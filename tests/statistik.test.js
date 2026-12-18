'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {tiers, tierFor} = require('../demo/modell.js');
const {summarize,groupItems,description} = require('../demo/statistik.js');

test('Text für Anhängerlis folgt dem Baumstand und zählt gleiche Varianten nur einmal', () => {
  const entries = Array.from({length:50},(_,i)=>({tier:tiers[i%18]}));
  assert.match(description(summarize([],tiers)),/noch kein Anhänger/);
  assert.match(description(summarize(entries.slice(0,1),tiers)),/hängt der erste Anhänger!/);
  assert.equal(description(summarize(entries,tiers)),
    'Es hängen insgesamt schon 50 Anhänger an unserem Bäumchen! Von den 21 verschiedenen Kugelvarianten habt ihr bereits 18 aufgehängt!');
  assert.match(description(summarize([...entries,{tier:tiers[18]}],tiers.slice(0,20))),
    /51 Anhänger .*Von den 20 verschiedenen Kugelvarianten habt ihr bereits 19 aufgehängt!/);
});

test('Erst die letzte fehlende Variante löst den Glückwunsch aus und die Gesamtzahl zählt weiter', () => {
  const entries = tiers.slice(0,-1).map(tier=>({tier}));
  entries.push({tier:tiers[0]});
  assert.match(description(summarize(entries,tiers)),/bereits 20 aufgehängt/);
  entries.push({tier:tiers.at(-1)});
  assert.equal(description(summarize(entries,tiers)),
    'Ihr habt’s geschafft! Alle 21 Kugelvarianten hängen an unserem Bäumchen! Insgesamt sind es schon 22 Anhänger.');
  entries.push({tier:tiers[0]});
  assert.match(description(summarize(entries,tiers)),/Alle 21 Kugelvarianten .*schon 23 Anhänger/);
});

test('Alle 21 Stufen stehen auch ohne Cheers in der vorgegebenen Reihenfolge', () => {
  const order = [...tiers].reverse();
  assert.equal(order.length,21);
  assert.deepEqual(summarize([], order), {
    users:[], types:order.map(tier=>({tier,count:0})), total:0, unnamed:0
  });
});

test('Gruppiert unabhängig von der Schreibweise und erhält Originaleinträge in Eingangsreihenfolge', () => {
  const first = Object.freeze({id:9,tier:tierFor(150),color:1,name:'Lissy',bits:188,time:'16:03'});
  const last = Object.freeze({id:1,tier:tierFor(100),color:2,name:'LISSY',bits:115,time:'16:05'});
  const other = {id:3,tier:tierFor(300),name:'Stern',bits:303};
  const events = Object.freeze([first,other,last]);
  const {users} = summarize(events,tiers);
  assert.deepEqual(users,[
    {name:'Lissy',bits:303,items:[first,last]},
    {name:'Stern',bits:303,items:[other]}
  ]);
  assert.equal(users[0].items[0],first);
  assert.equal(users[0].items[1],last);
});

test('Sortiert zuerst nach Bits, dann nach Anzahl und bei gleichem Rang nach Name', () => {
  const events = ['Zora','Ben','Chris','Anna','Ben'].map((name,id)=>{
    const bits = name==='Ben'?100:name==='Zora'?250:200;
    return {id:id+1,name,bits,tier:tierFor(bits)};
  });
  assert.deepEqual(summarize(events,tiers).users.map(u=>u.name),['Zora','Ben','Anna','Chris']);
});

test('Nur benannte Cheers mit positiven Bits gehen in die persönlichen Summen ein', () => {
  const partial = [
    {name:null,bits:120},{name:'  ',bits:130},{bits:120},{name:'Stern'},
    {name:'Stern',bits:0},{name:'Stern',bits:-110},{name:'Stern',bits:NaN}
  ];
  const events = [...partial,{name:'Stern',bits:137}].map((e,i)=>({id:i+1,tier:tierFor(100),...e}));
  const s = summarize(events,tiers);
  assert.equal(s.total,events.length);
  assert.equal(s.unnamed,partial.length);
  assert.equal(s.types.find(t=>t.tier.icon==='bauble').count,events.length);
  assert.deepEqual(s.users,[{name:'Stern',bits:137,items:[events.at(-1)]}]);
});

test('Alle 2.000 Anhänger zählen, auch gestapelte Kugeln in vier Farben und beide Goldspitzen', () => {
  const events = Array.from({length:2000},(_,i)=>({
    id:i+1, tier:tierFor(i>=1998?20000:100), color:i%4
  }));
  const s = summarize(events,tiers);
  assert.equal(s.total,2000);
  assert.equal(s.unnamed,2000);
  assert.equal(s.users.length,0);
  assert.equal(s.types.find(t=>t.tier.icon==='bauble').count,1998);
  assert.equal(s.types.find(t=>t.tier.icon==='top').count,2);
  assert.equal(s.types.reduce((sum,t)=>sum+t.count,0),s.total);
});

test('Gleiche Anhänger pro Name bündeln, echte Bits addieren und Kugelfarben unterscheiden', () => {
  const events = [['A',500,0],['B',500,0],['A',555,2],['A',100,1],['A',130,0],['A',104,1]]
    .map(([name,bits,color])=>({name,bits,color,tier:tierFor(bits)}));
  const {users,types} = summarize(events,tiers);
  assert.deepEqual(groupItems(users[0].items),[
    {tier:tierFor(500),color:0,count:2,bits:1055},
    {tier:tierFor(100),color:1,count:2,bits:204},
    {tier:tierFor(100),color:0,count:1,bits:130}
  ]);
  assert.equal(users[0].bits,1389);
  assert.equal(types.find(t=>t.tier.icon==='bauble').count,3);
  assert.equal(types.find(t=>t.tier.icon==='dog').count,3);
});
