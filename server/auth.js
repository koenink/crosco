/* Auth tanpa dependensi: password scrypt, token HS256, RBAC, rate limit login. Kode murni, tanpa AI.
   Titik tukar: bila Better Auth/OIDC dipasang, ganti verify()+lookup user di index.js; can() tetap dipakai. */
const crypto=require("crypto");
const b64=v=>Buffer.from(v).toString("base64url");
const nowS=()=>Math.floor(Date.now()/1e3);
function sign(payload,secret,ttl=3600,now=nowS()){
  const h=b64(JSON.stringify({alg:"HS256",typ:"JWT"})),p=b64(JSON.stringify({...payload,iat:now,exp:now+ttl}));
  return h+"."+p+"."+crypto.createHmac("sha256",secret).update(h+"."+p).digest("base64url");
}
function verify(tok,secret,now=nowS()){
  const t=String(tok||"").split(".");if(t.length!==3)return null;
  let h,p;try{h=JSON.parse(Buffer.from(t[0],"base64url"));p=JSON.parse(Buffer.from(t[1],"base64url"))}catch(e){return null}
  if(h.alg!=="HS256")return null;                      /* tolak alg:none dan algoritma lain */
  const e=crypto.createHmac("sha256",secret).update(t[0]+"."+t[1]).digest(),g=Buffer.from(t[2],"base64url");
  if(e.length!==g.length||!crypto.timingSafeEqual(e,g))return null;
  return p.exp&&p.exp>now?p:null;
}
function hashPassword(pw){const s=crypto.randomBytes(16).toString("hex");return"scrypt$"+s+"$"+crypto.scryptSync(pw,s,64).toString("hex")}
function verifyPassword(pw,stored){
  const [k,s,h]=String(stored).split("$");if(k!=="scrypt"||!s||!h)return false;
  const a=crypto.scryptSync(pw,s,64),b=Buffer.from(h,"hex");return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
const PERMS={read:["author","reviewer","operator","admin"],create:["author","admin"],approve:["reviewer","admin"],activate:["admin"],rollback:["admin"],run:["operator","admin"],manage_users:["admin"],ingest_metrics:["operator","admin"],memory_write:["operator","admin"],promote:["reviewer","admin"],flags:["admin"]};
const ROLES=["author","reviewer","operator","admin"];
const can=(roles,a)=>!!PERMS[a]&&(roles||[]).some(r=>PERMS[a].includes(r));
function limiter(max,win){const m=new Map();return{hit(k,now=Date.now()){const a=(m.get(k)||[]).filter(t=>now-t<win);if(a.length>=max){m.set(k,a);return false}a.push(now);m.set(k,a);return true}}}
module.exports={sign,verify,hashPassword,verifyPassword,can,PERMS,ROLES,limiter,DUMMY:hashPassword("dummy-password")};
