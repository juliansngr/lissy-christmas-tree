import {writeFileSync} from 'node:fs';
import {passwordHash,random} from '../server/security.mjs';
import {createInterface} from 'node:readline';
import {Writable} from 'node:stream';

let mute=false;
const output = new Writable({write(data,_,cb){if(!mute) process.stdout.write(data);cb();}});
const lines=createInterface({input:process.stdin,output,terminal:Boolean(process.stdin.isTTY)});
if(process.stdin.isTTY)output.write('Admin-Name: ');
let name, password;
for await(const s of lines){
  if(name===undefined){
    name=s.trim();
    if(process.stdin.isTTY) output.write('Passwort (verborgen): ');
    mute=true;
  } else {password=s;break;}
}
lines.close();
if(!name||!/^[a-zA-Z0-9_-]{2,64}$/.test(name)||!password||password.length<12||password.length>256)throw Error('Name und Passwort mit 12 bis 256 Zeichen benötigt.');
const prod=process.argv.includes('--production');
const file=prod?'.env.production.local':'.env.local';
writeFileSync(file,[
  'ADMIN_USER='+name,'ADMIN_HASH='+await passwordHash(password),
  'APP_KEY='+random(),'CRON_SECRET='+random(),...(prod?[]:['APP_URL=http://localhost:3417']),''
].join('\n'),{flag:'wx',mode:0o600});
console.log(prod?'Produktionswerte in .env.production.local erstellt. APP_URL und DATABASE_URL in Vercel ergänzen.':'Lokaler Zugang eingerichtet.');
