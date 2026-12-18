'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

const code = readFileSync(join(__dirname,'../server/png-download.js'),'utf8');
const state = {layout:'$$$$$$',names:true,epoch:'probe',revision:3};

// Die echte Exportlogik mit einem Zeichenprotokoll prüfen, ohne Bilddateien anzulegen.
function preview(people,overrides={}){
  const tree={width:1600,height:2000};
  const text=[];
  const ctx={
    measureText(label){
      const size=Number(this.font.match(/(\d+)px/)[1]);
      return {width:label.length*size*1.25};
    },
    fillText(label,x,y,w){ text.push({label,x,y,w}); },
    createLinearGradient(){return {addColorStop(){}};},
    drawImage(){},fillRect(){},beginPath(){},lineTo(){},closePath(){},fill(){}
  };
  const renderTreePng=async()=>tree;
  const document={fonts:{load:async()=>{}},createElement:()=>({getContext:()=>ctx})};
  const fetch=async (url,options)=>{
    assert.match(url,/^\/api\/details\?epoch=probe&revision=3&after=0$/);
    assert.equal(options.credentials,'omit');
    assert.equal(options.cache,'no-store');
    return {ok:true,json:async()=>({epoch:'probe',revision:3,start:0,people,...overrides})};
  };
  const render=vm.runInNewContext(code+'\ntreePng.poster',{document,renderTreePng,fetch,URLSearchParams,AbortSignal});
  return {render,tree,text};
}

test('PNG zeigt einmal je sichtbaren Namen nur den passenden Stand, alphabetisch und ohne Bits',async()=>{
  const now=Date.now();
  const {render,text}=preview([
    [1,'Zulu',100,now],[2,'Anna',777,now],[3,'ANNA',50,now],
    [4,null,100,now],[5,'Alt',200,now-86400001],[6,' ',50,now],[7,'Später',500,now]
  ]);
  const poster=await render(state,{names:true});
  assert.deepEqual(text.map(t=>t.label),['Danke, #Fam','Anna','Zulu']);
  assert.ok(poster.height>2000);
});

test('Baum ohne Namensliste und abgebrochener Export nach Anonymisierung oder Reset',async()=>{
  const {render,tree}=preview([]);
  assert.equal(await render(state),tree);
  assert.equal(await render(state,{names:true}),tree);
  await assert.rejects(render({...state,names:false},{names:true}),/ausgeblendet/);
  for(const changed of [{revision:4},{epoch:'neuer Baum'}]){
    await assert.rejects(preview([],changed).render(state,{names:true}),/geändert/);
  }
});

test('Auch 2.500 lange Namen passen vollständig in das Exportformat',async()=>{
  const now=Date.now();
  const people=Array.from({length:2500},(_,i)=>[i+1,('Fam'+i).padEnd(32,'W'),50,now]);
  const {render,text}=preview(people);
  const poster=await render({...state,layout:'$'.repeat(people.length)},{names:true});
  assert.ok(poster.height<=15500);
  assert.equal(new Set(text.map(t=>t.label)).size,people.length+1);
  for(const {x,y,w} of text.slice(1)){
    assert.ok(x-w/2>=75 && x+w/2<=poster.width-75);
    assert.ok(y>2000 && y<poster.height-60);
  }
});
