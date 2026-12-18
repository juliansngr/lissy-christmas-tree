import {randomBytes, scrypt, timingSafeEqual, createHash, createHmac, createCipheriv, createDecipheriv} from 'node:crypto';
import {promisify} from 'node:util';

export const random = () => randomBytes(32).toString('hex');
export const digest = s => createHash('sha256').update(s).digest('hex');
export function equal(a,b) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length===y.length && timingSafeEqual(x,y);
}
export async function passwordHash(password,salt=random()){
  const data = await promisify(scrypt)(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024});
  return salt+'.'+data.toString('hex');
}
function key(label){
  const root=process.env.APP_KEY;
  if(!/^[a-f0-9]{64}$/.test(root||'')) throw Error('APP_KEY fehlt');
  return createHmac('sha256',Buffer.from(root,'hex')).update(label).digest();
}
export const secret = label=>key(label).toString('hex');
export function seal(text){
  const iv=randomBytes(12);
  const c=createCipheriv('aes-256-gcm',key('client-secret'),iv);
  const ciphertext=Buffer.concat([c.update(text,'utf8'),c.final()]);
  return Buffer.concat([iv,c.getAuthTag(),ciphertext]).toString('base64');
}
export function open(value){
  const bytes=Buffer.from(value,'base64');
  const c=createDecipheriv('aes-256-gcm',key('client-secret'),bytes.subarray(0,12));
  c.setAuthTag(bytes.subarray(12,28));
  return Buffer.concat([c.update(bytes.subarray(28)),c.final()]).toString('utf8');
}
export class Problem extends Error {
  constructor(status,message){super(message);this.status=status;}
}
export function check(condition,status=400,message='Eingabe prüfen.'){
  if(!condition) throw new Problem(status,message);
}
