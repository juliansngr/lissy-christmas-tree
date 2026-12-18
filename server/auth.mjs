import {check,digest,equal,passwordHash,random,secret} from './security.mjs';

function cookieName(origin){return origin.startsWith('https:')?'__Host-fam':'fam-local';}
function cookie(origin,token,seconds){
  const secure=origin.startsWith('https:')?'; Secure':'';
  return cookieName(origin)+'='+token+'; Path=/; Max-Age='+seconds+'; HttpOnly; SameSite=Lax'+secure;
}
function sessionToken(value){
  return 's:'+digest(secret('sessions')+process.env.ADMIN_HASH+value);
}

export async function login(request,{username,password},store,origin){
  const expected=process.env.ADMIN_HASH;
  check(process.env.ADMIN_USER&&/^[a-f0-9]{64}\.[a-f0-9]{128}$/.test(expected||''),503,'Admin-Konfiguration fehlt.');
  check(typeof username==='string'&&typeof password==='string'&&username.length<=100&&password.length<=256);
  const ip=process.env.VERCEL?request.headers.get('x-vercel-forwarded-for')||request.headers.get('x-forwarded-for'):'local';
  const key='limit:'+digest(secret('attempts')+ip);
  const now=Date.now();
  const tries=await store.write(async (_,q)=>{
    await q('DELETE FROM fam_access WHERE expires<=$1',[now]);
    const [row]=await q('INSERT INTO fam_access(token,expires,attempts) VALUES($1,$2,1) ON CONFLICT(token) DO UPDATE SET attempts=fam_access.attempts+1 RETURNING attempts',[key,now+600000]);
    return row.attempts;
  });
  check(tries<=8,429,'Zu viele Anmeldungen. Nach zehn Minuten erneut versuchen.');
  const actual=await passwordHash(password,expected.split('.')[0]);
  check(equal(actual,expected)&&equal(username,process.env.ADMIN_USER),401,'Zugangsdaten stimmen nicht.');
  const token=random();
  await store.write(async (_,q)=>{
    await q('DELETE FROM fam_access WHERE token=$1',[key]);
    await q('INSERT INTO fam_access(token,expires) VALUES($1,$2)',[sessionToken(token),now+12*3600000]);
  });
  return Response.json({ok:true},{headers:{'Set-Cookie':cookie(origin,token,43200)}});
}

export async function identify(request,store,origin){
  const prefix=cookieName(origin)+'=';
  const raw=request.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(prefix))?.slice(prefix.length);
  check(/^[0-9a-f]{64}$/.test(raw||''),401,'Bitte anmelden.');
  const token=sessionToken(raw);
  const rows=await store.read((_,q)=>q('SELECT expires FROM fam_access WHERE token=$1 AND expires>$2',[token,Date.now()]));
  check(rows.length===1,401,'Sitzung abgelaufen. Bitte erneut anmelden.');
  return token;
}

export async function logout(store,token,origin){
  await store.write((_,q)=>q('DELETE FROM fam_access WHERE token=$1',[token]));
  return Response.json({ok:true},{headers:{'Set-Cookie':cookie(origin,'',0)}});
}
