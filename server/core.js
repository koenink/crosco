/* Logika murni control plane (tanpa DB, tanpa AI). Memakai ulang modul UI agar satu sumber kebenaran. */
global.window=global;
require("../providers/registry.js");require("../assets/providers.js");require("../assets/diff.js");require("../assets/blueprint.js");
require("../assets/contracts.js");
const crypto=require("crypto"),fs=require("fs"),path=require("path");
const SCH=ref=>{try{return JSON.parse(fs.readFileSync(path.join(__dirname,"..",ref),"utf8"))}catch(e){return null}};
const hash=g=>crypto.createHash("sha256").update(Blueprint.canon(g)).digest("hex");
const SV=/^(\d+)\.(\d+)\.(\d+)$/,parse=v=>SV.exec(v).slice(1).map(Number);
function validateGraph(g){
  const e=[];if(!g||typeof g!=="object")return["graf harus objek"];
  ["graph_version","changelog","nodes","edges","policies"].forEach(k=>{if(!(k in g))e.push("field wajib: "+k)});
  if(e.length)return e;
  if(!SV.test(g.graph_version))e.push("graph_version bukan semver");
  const ids=g.nodes.map(n=>n.id),set=new Set(ids);
  if(set.size!==ids.length)e.push("id node duplikat");
  g.edges.forEach(x=>{if(!set.has(x.from)||!set.has(x.to))e.push("edge tak valid: "+x.id);else if(!SCH(x.contract.schema_ref))e.push("edge "+x.id+": schema tidak ditemukan/invalid: "+x.contract.schema_ref)});
  const so=g.policies.stage_order||[];if(so.length!==ids.length||so.some(i=>!set.has(i)))e.push("policies.stage_order tidak cocok dengan node");
  g.nodes.forEach(n=>{(n.dependsOn||[]).forEach(d=>{if(!set.has(d))e.push(n.id+": dependsOn tidak ada: "+d)});
    (n.subNodes||[]).forEach(s=>{if(!s.slot)return;const err=Providers.check(s.slot,s.provider);if(err)e.push(n.id+"."+s.id+": "+err);
      else if(Providers.get(s.provider).ai!==s.ai)e.push(n.id+"."+s.id+": flag ai sub-node tidak cocok dengan provider")})});
  return e;
}
const RANK={patch:1,minor:2,major:3};
function checkBump(oldV,newV,plan){
  const a=parse(oldV),b=parse(newV);
  const actual=b[0]>a[0]?"major":b[0]===a[0]&&b[1]>a[1]?"minor":b[0]===a[0]&&b[1]===a[1]&&b[2]>a[2]?"patch":null;
  if(!actual)return"versi baru harus lebih besar dari "+oldV;
  if(plan.suggested_bump==="none")return"tidak ada perubahan struktural dari "+oldV;
  if(RANK[actual]<RANK[plan.suggested_bump])return"perubahan butuh bump "+plan.suggested_bump+", bukan "+actual;
  return null;
}
function activationCheck(creator,approvals){
  if(approvals.some(a=>a.decision==="reject"))return"ada penolakan — buat versi baru";
  const ok=new Set(approvals.filter(a=>a.decision==="approve"&&a.user_id!==creator).map(a=>a.user_id));
  return ok.size>=2?null:"butuh 2 approval dari orang berbeda selain pembuat (ada "+ok.size+")";
}
function checkPayload(graph,stage,dir,val){
  const e=dir==="in"?graph.edges.find(x=>x.to===stage&&x.direction!=="back"):dir==="inback"?graph.edges.find(x=>x.to===stage&&x.direction==="back"):graph.edges.find(x=>x.from===stage);
  if(!e)return[];const s=SCH(e.contract.schema_ref);if(!s)return["schema tidak ditemukan: "+e.contract.schema_ref];
  return Contracts.schema(s,val).map(x=>e.contract.name+" "+x);
}
const validateAgainst=(ref,v)=>{const s=SCH(ref);return s?Contracts.schema(s,v):["schema tidak ditemukan: "+ref]};
function buildFeedbackBrief(rows){
  if(!rows.length)return{brief:null,errors:[]};
  const brief={hypotheses:rows.map(r=>({statement:r.statement,evidence:r.evidence||"",confidence:r.confidence})),based_on_posts:[...new Set(rows.flatMap(r=>r.post_ids||[]))]};
  return{brief,errors:validateAgainst("schemas/feedback_brief.v2.json",brief)};
}
function validateRun(graph,stage,input){
  const n=graph.nodes.find(x=>x.id===stage);if(!n)return{err:"stage tidak ada di graf aktif"};
  if(input===undefined)input={};
  if(typeof input!=="object"||input===null||Array.isArray(input))return{err:"input harus objek JSON"};
  if(JSON.stringify(input).length>262144)return{err:"input > 256 KB"};
  const inc=graph.edges.find(e=>e.to===stage&&e.direction!=="back");
  if(inc&&!Object.keys(input).length)return{err:"stage ini butuh input kontrak "+inc.contract.name};
  const back=graph.edges.find(e=>e.to===stage&&e.direction==="back");
  const er=inc?checkPayload(graph,stage,"in",input):(back&&Object.keys(input).length?checkPayload(graph,stage,"inback",input):[]);
  if(er.length)return{err:"input tidak sesuai kontrak: "+er.slice(0,3).join("; ")};
  return{node:n,deadline_s:((n.guardrails&&n.guardrails.timeout_s)||300)+30};
}
const sha=t=>crypto.createHash("sha256").update(String(t)).digest("hex");
const newToken=()=>{const t=crypto.randomBytes(24).toString("hex");return{token:t,hash:sha(t)}};
const tokenOk=(t,h)=>{if(!t||!h)return false;const a=Buffer.from(sha(t)),b=Buffer.from(h);return a.length===b.length&&crypto.timingSafeEqual(a,b)};
const buildDispatch=(run,graph,env)=>({url:env.n8n.replace(/\/+$/,"")+"/webhook/cf/"+run.stage,
  headers:{"content-type":"application/json","x-cf-secret":env.secret},
  body:JSON.stringify({run_id:run.id,stage:run.stage,graph_version:graph.graph_version,graph_hash:hash(graph),input:run.input,callback_url:env.pub.replace(/\/+$/,"")+"/runs/"+run.id+"/callback",run_token:run.token})});
module.exports={hash,validateGraph,checkBump,activationCheck,validateRun,validateAgainst,buildFeedbackBrief,checkPayload,newToken,tokenOk,buildDispatch};
