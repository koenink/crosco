/* Logika murni control plane (tanpa DB, tanpa AI). Memakai ulang modul UI agar satu sumber kebenaran. */
global.window=global;
require("../providers/registry.js");require("../assets/providers.js");require("../assets/diff.js");require("../assets/blueprint.js");
const crypto=require("crypto");
const hash=g=>crypto.createHash("sha256").update(Blueprint.canon(g)).digest("hex");
const SV=/^(\d+)\.(\d+)\.(\d+)$/,parse=v=>SV.exec(v).slice(1).map(Number);
function validateGraph(g){
  const e=[];if(!g||typeof g!=="object")return["graf harus objek"];
  ["graph_version","changelog","nodes","edges","policies"].forEach(k=>{if(!(k in g))e.push("field wajib: "+k)});
  if(e.length)return e;
  if(!SV.test(g.graph_version))e.push("graph_version bukan semver");
  const ids=g.nodes.map(n=>n.id),set=new Set(ids);
  if(set.size!==ids.length)e.push("id node duplikat");
  g.edges.forEach(x=>{if(!set.has(x.from)||!set.has(x.to))e.push("edge tak valid: "+x.id)});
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
module.exports={hash,validateGraph,checkBump,activationCheck};
