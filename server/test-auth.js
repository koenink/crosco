const a=require("./auth"),assert=require("assert"),S="rahasia-uji-minimal-32-karakter-xxxxx";
const t=a.sign({sub:"u1"},S);assert.strictEqual(a.verify(t,S).sub,"u1");
assert.strictEqual(a.verify(t,S+"x"),null);                                   // secret salah
const [h,p,g]=t.split(".");assert.strictEqual(a.verify(h+"."+Buffer.from('{"sub":"admin","exp":9999999999}').toString("base64url")+"."+g,S),null); // payload dirusak
const none=Buffer.from('{"alg":"none"}').toString("base64url")+"."+p+".";assert.strictEqual(a.verify(none,S),null);       // alg none
assert.strictEqual(a.verify(a.sign({sub:"u1"},S,-10),S),null);                // kedaluwarsa
assert.strictEqual(a.verify("sampah",S),null);assert.strictEqual(a.verify(undefined,S),null);
const hp=a.hashPassword("kata-sandi-panjang");assert(a.verifyPassword("kata-sandi-panjang",hp));assert(!a.verifyPassword("salah",hp));assert(!a.verifyPassword("x","bukan-format"));
assert(a.can(["author"],"create")&&!a.can(["author"],"activate")&&!a.can(["author"],"approve"));
assert(a.can(["reviewer"],"approve")&&!a.can(["reviewer"],"run")&&a.can(["operator"],"run")&&a.can(["admin"],"manage_users")&&!a.can([],"read")&&!a.can(["admin"],"tidak-ada"));
const L=a.limiter(3,1000);assert(L.hit("k",0)&&L.hit("k",1)&&L.hit("k",2)&&!L.hit("k",3)&&L.hit("k",2000)&&L.hit("lain",3));
console.log("tes auth lolos");
