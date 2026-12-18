'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');
const {tiers, tierFor, slots, encode, decode, place, examples} = require('../demo/modell.js');

const cheer = (id, bits=100) => ({id, bits});
const entries = s => s.branches.flat().concat(s.crown);

test('Alle 21 Motive behalten ihre Position im gespeicherten Layout und die Standardgrenzen', () => {
  const motifs = [
    [50,'snow'],[100,'bauble'],[150,'heart'],[200,'music'],[250,'star'],[300,'samma'],
    [350,'pfeffi'],[400,'bolt'],[450,'cane'],[500,'dog'],[600,'flirt'],[750,'beer'],[1000,'royal'],
    [1500,'badge'],[2000,'emote'],[2500,'snowman'],[3500,'lissy'],[5000,'bell'],
    [7500,'heartz'],[10000,'kacke'],[20000,'top']
  ];
  assert.deepEqual(tiers.map(t=>[t.bits,t.icon]),motifs);
  for (const [i,t] of tiers.entries()) {
    assert.equal(t.index,i);
    assert.equal(tierFor(t.bits),t);
    assert.equal(tierFor(t.bits-1),tiers[i-1]);
  }
  assert.equal(tierFor(50000).icon,'top');
  assert.equal(tierFor(1500).name,'Lissy-Badge');
  assert.equal(tierFor(500).name,'Waschi');
  assert.equal(tierFor(7500).name,'Regenbogenherz');
  assert.equal(tierFor(10000).name,'Kack-Haufen');
});

test('Regenbogenherz behält die 25 Animationsbilder bei 20 fps', async () => {
  const {pages, delay, loop, pageHeight} = await sharp(path.resolve(__dirname,'../demo/assets/heartz.gif'), {animated:true}).metadata();
  assert.equal(pages,25);
  assert.equal(pageHeight,112);
  assert.equal(loop,0);
  assert.deepEqual(delay,Array(25).fill(50));
});

test('Änderungen an den Schwellen beeinflussen nur neu eingestufte Cheers', () => {
  const prices = tiers.map(t=>t.icon==='dog'?550:t.bits);
  assert.equal(tierFor(549,prices).icon,'cane');
  assert.equal(tierFor(550,prices).icon,'dog');
  const stored = encode(tierFor(500),3);
  const old = decode(stored,0);
  const fresh = {...cheer(2,500),tier:tierFor(500,prices)};
  const state = place([old,fresh]);
  assert.deepEqual(state.branches.map(stack=>stack[0].tier.icon),['dog','cane']);
});

test('Ein Zeichen pro Motiv und Variante, auch nach der Übertragung als JSON', () => {
  const variants = tiers.flatMap(tier=>[0,1,2,3].map(color=>({tier,color})));
  const layout = variants.map(({tier,color})=>encode(tier,color)).join('');
  assert.equal(layout.length,84);
  assert.equal(new Set(layout).size,84);
  const decoded = Array.from(JSON.parse(JSON.stringify(layout)),decode);
  for(const [i,piece] of decoded.entries()){
    assert.equal(layout.charCodeAt(i),36+i);
    assert.deepEqual(piece,{...variants[i],id:i+1});
  }
});

test('Alle 180 Plätze liegen auf der Tanne und haben mindestens 53 Pixel Abstand', async () => {
  const file=path.resolve(__dirname,'../demo/assets/tanne.png');
  const {data,info}=await sharp(file).extractChannel(3).raw().toBuffer({resolveWithObject:true});
  assert.equal(slots.length,180);
  for (const [i,[x,y]] of slots.entries()) {
    assert.ok(x>=0 && x<info.width && y>=0 && y<info.height);
    assert.ok(data[y*info.width+x]>=200,'Platz '+i+' liegt außerhalb der Tanne');
    for (const [a,b] of slots.slice(i+1)) assert.ok(Math.hypot(x-a,y-b)>=53);
  }
});

test('Die goldene Spitze hat einen eigenen Verlauf, Wiederholungen belegen keinen Platz', () => {
  const events=[cheer('a',20000),cheer('a',100),cheer('b',21000),cheer('c'),cheer('c'),cheer('d',49)];
  const s=place(events);
  assert.deepEqual(s.crown.map(e=>e.id),['a','b']);
  assert.equal(s.count,3);
  assert.equal(s.branches.length,1);
  assert.equal(s.branches[0][0].id,'c');
  assert.equal(s.last,0);
  assert.equal(place(events.slice(0,3)).last,'top');
});

test('Nach dem letzten freien Platz beginnt die nächste Lage am ersten Ast', () => {
  const events=Array.from({length:541},(_,i)=>cheer(i+1));
  for (const n of [180,360,540]) {
    const s=place(events.slice(0,n));
    assert.equal(s.last,179);
    assert.ok(s.branches.every(b=>b.length===n/180));
    assert.equal(place(events.slice(0,n+1)).last,0);
  }
  const first=place(events).branches[0];
  assert.deepEqual(first.map(e=>e.id),[1,181,361,541]);
  assert.deepEqual(first.slice(-3).map(e=>e.id),[181,361,541]);
});

test('2.000 direkt aufeinanderfolgende Cheers ohne Spitze ergeben 20 Zwölfer- und 160 Elferstapel', () => {
  const s=place(Array.from({length:2000},(_,i)=>cheer(i+1)));
  assert.equal(s.branches.filter(b=>b.length===12).length,20);
  assert.equal(s.branches.filter(b=>b.length===11).length,160);
  assert.equal(new Set(entries(s).map(e=>e.id)).size,2000);
  for (const [i,b] of s.branches.entries()) b.forEach((e,j)=>assert.equal(e.seq,i+1+j*180));
});

test('Alle drei Demo-Szenarien behalten jeden Beitrag, auch nach neugeneriertem Layout', () => {
  for (const [n,heads,depth] of [[100,0,1],[500,1,3],[2000,2,12]]) {
    const events=examples(n);
    const s=place(events);
    assert.equal(s.count,n);
    assert.equal(s.branches.length,Math.min(n,180));
    assert.equal(s.crown.length,heads);
    assert.equal(Math.max(...s.branches.map(b=>b.length)),depth);
    assert.deepEqual(entries(s).map(e=>e.id).sort(),events.map(e=>e.id).sort());
    assert.deepEqual(s,place(examples(n)));
    const half=place(events.slice(0,n/2));
    half.branches.forEach((b,i)=>assert.deepEqual(s.branches[i].slice(0,b.length),b));
  }
});
