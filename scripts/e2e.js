/* E2E terhadap stack nyata (API + Postgres + n8n atau n8n-sim). JANGAN di DB produksi: membuat user & versi.
   E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… [E2E_API=http://localhost:8080] npm run e2e */
const crypto=require("crypto"),fs=require("fs"),path=require("path");
const API=(process.env.E2E_API||"http://localhost:8080").replace(/\/+$/,""),AE=process.env.E2E_ADMIN_EMAIL,AP=process.env.E2E_ADMIN_PASSWORD;
if(!AE||!AP){console.error("set E2E_ADMIN_EMAIL dan E2E_ADMIN_PASSWORD (admin dari npm run create-user)");process.exit(1)}
const call=async(m,p,b,t)=>{const r=await fetch(API+p,{method:m,headers:{"content-type":"application/json",...(t?{authorization:"Bearer "+t}:{})},body:b?JSON.stringify(b):undefined});return{s:r.status,j:await r.json().catch(()=>({}))}};
let fails=0;const ok=(c,n,d)=>{console.log((c?"✓ ":"✗ ")+n+(c?"":"  → "+JSON.stringify(d)));if(!c)fails++};
const rd=f=>JSON.parse(fs.readFileSync(path.join(__dirname,"..",f),"utf8")),sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const tag=Date.now().toString(36),pw=crypto.randomBytes(12).toString("hex"),E=k=>k+"."+tag+"@e2e.test",tk={};
  const L=async(e,p)=>(await call("POST","/auth/login",{email:e,password:p})).j.token;
  const adm=await L(AE,AP);ok(!!adm,"login admin");if(!adm)process.exit(1);
  const roles={author:["author"],rev1:["reviewer"],rev2:["reviewer"],op:["operator"]};
  for(const k in roles){const r=await call("POST","/users",{email:E(k),password:pw,roles:roles[k]},adm);ok(r.s===201,"buat user "+k,r);tk[k]=await L(E(k),pw)}
  ok((await call("GET","/versions")).s===401,"tanpa token → 401");
  ok((await call("POST","/versions",{graph:{}},tk.op)).s===403,"operator tak boleh membuat versi");
  const act=(await call("GET","/active",null,adm)).j;ok(!!act.semver,"ada versi aktif: "+act.semver,act);
  const base=act.graph_json;let r=await call("POST","/versions",{graph:base},tk.author);ok(r.s===422,"graf identik ditolak (aturan bump)",r);
  const [a,b,c]=base.graph_version.split(".").map(Number),g=JSON.parse(JSON.stringify(base));
  g.graph_version=[a,b,c+1].join(".");g.changelog="e2e: patch guardrail";g.nodes.find(n=>n.id==="production").guardrails.timeout_s+=1;
  r=await call("POST","/versions",{graph:g},tk.author);ok(r.s===201&&r.j.suggested_bump==="patch","author membuat draft patch",r);const vid=r.j.id;
  ok((await call("POST","/versions/"+vid+"/approve",{},tk.author)).s===403,"pembuat tak boleh approve");
  ok((await call("POST","/versions/"+vid+"/activate",{},adm)).s===403,"aktivasi tanpa 2 approval ditolak");
  ok((await call("POST","/versions/"+vid+"/approve",{},tk.rev1)).s===200,"approval reviewer 1");
  ok((await call("POST","/versions/"+vid+"/approve",{},tk.rev2)).s===200,"approval reviewer 2");
  ok((await call("POST","/versions/"+vid+"/activate",{},adm)).s===200,"aktivasi oleh admin");
  ok((await call("GET","/active",null,adm)).j.semver===g.graph_version,"versi aktif = "+g.graph_version);
  ok((await call("POST","/versions/"+act.id+"/rollback",{},adm)).s===200,"rollback ke "+act.semver);
  r=await call("POST","/runs",{stage:"planner",input:{x:1}},tk.op);ok(r.s===422,"run dengan input melanggar kontrak ditolak",r);
  r=await call("POST","/runs",{stage:"planner",input:rd("schemas/fixtures/research_brief.v2.json").valid},tk.op);ok(r.s===202,"run planner dikirim ke n8n",r);
  let st;for(let i=0;i<20&&r.s===202;i++){await sleep(500);st=(await call("GET","/runs?stage=planner",null,tk.op)).j.find(x=>x.id===r.j.id);if(st&&st.status!=="running")break}
  ok(!!st&&st.status==="succeeded","run selesai succeeded",st);
  const pm=rd("schemas/fixtures/post_metrics.v1.json").valid;
  ok((await call("POST","/metrics",pm,tk.op)).s===201,"metrik valid tersimpan");ok((await call("POST","/metrics",{post_id:"z"},tk.op)).s===422,"metrik melanggar kontrak ditolak");
  r=await call("POST","/memory",{statement:"Hook pertanyaan unggul "+tag,evidence:"e2e",confidence:0.8,post_ids:[pm.post_id]},tk.op);ok(r.s===201,"hipotesis tersimpan",r);const mid=r.j.id;
  ok((await call("POST","/memory/"+mid+"/decide",{decision:"promote"},tk.op)).s===403,"pembuat tak boleh promote");
  ok((await call("POST","/memory/"+mid+"/decide",{decision:"promote"},tk.rev1)).s===200,"reviewer promote");
  await call("PUT","/flags/feedback_loop_enabled",{value:false},adm);ok((await call("GET","/feedback/brief",null,tk.op)).j.enabled===false,"loop OFF → brief kosong");
  await call("PUT","/flags/feedback_loop_enabled",{value:true},adm);r=await call("GET","/feedback/brief",null,tk.op);
  ok(r.j.enabled&&!!r.j.brief&&r.j.brief.hypotheses.some(h=>h.statement.includes(tag)),"loop ON → brief memuat hipotesis",r);
  await call("PUT","/flags/feedback_loop_enabled",{value:false},adm);
  console.log(fails?"\n"+fails+" GAGAL":"\nsemua lolos");process.exit(fails?1:0);
})().catch(e=>{console.error("e2e error:",e.message);process.exit(1)});
