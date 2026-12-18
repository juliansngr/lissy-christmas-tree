import {mkdir,readFile,writeFile,cp,readdir} from 'node:fs/promises';
import sharp from 'sharp';

export async function build(){
  await mkdir('public/assets',{recursive:true});
  await cp('demo/fonts','public/fonts',{recursive:true});
  const widths={tanne:1024,winternacht:1900,bier:256,elfenbein:320,emote:256,'lissy-gold':480,lissy:540,badge:144,charms:1100,flirt:112,pfeffi:112,samma:112,kacke:112};
  for(const [name,width] of Object.entries(widths)){
    const source='demo/assets/'+name+'.png';
    const target='public/assets/'+name+'.webp';
    await sharp(source).resize({width,withoutEnlargement:true}).webp({quality:89}).toFile(target);
  }
  await cp('demo/assets/hund.svg','public/assets/hund.svg');
  const monogram=sharp('demo/assets/lissy-monogramm.png');
  await monogram.clone().resize(224,224).webp({lossless:true}).toFile('public/assets/lissy-monogramm.webp');
  await monogram.resize(64,64).png().toFile('public/favicon-lissy.png');
  // Animation und erstes Einzelbild für die Einstellung „Bewegung reduzieren“.
  await sharp('demo/assets/heartz.gif',{animated:true}).webp({lossless:true}).toFile('public/assets/heartz.webp');
  await cp('demo/assets/heartz-still.webp','public/assets/heartz-still.webp');
  async function asset(file,name){
    const src=await readFile(file,'utf8');
    const data=src.replaceAll('overlay.html','probe-overlay').replace(/assets\/([\w-]+)\.(?:png|gif)/g,'assets/$1.webp');
    await writeFile('public/'+name,data);
  }
  for(const name of await readdir('site'))await asset('site/'+name,name);
  for (const name of ['baum.js','baum.css','fonts.css','modell.js','schmuck.js','stil.css','statistik.css','statistik.js','statistik-dialog.js','vorschau.js'])await asset('demo/'+name,name);
  await asset('demo/index.html','probe.html');
  await asset('demo/overlay.html','probe-overlay.html');
  console.log('FAM-Baum erstellt.');
}
await build();
