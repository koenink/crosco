/* Hash graf, migration plan, rollback, drift checker — kode murni, zero-AI. */
(function(){
const canon=v=>Array.isArray(v)?"["+v.map(canon).join(",")+"]":v&&typeof v==="object"?"{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canon(v[k])).join(",")+"}":JSON.stringify(v);
async function sha256(v){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(canon(v)));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
const by=l=>{const m={};l.forEach(x=>m[x.id]=x);return m};
function plan(a,b){
  const d=GraphDiff.diff(a,b),A=by(a.nodes),B=by(b.nodes),EA=by(a.edges),EB=by(b.edges),s=[];
  d.nodes.added.forEach(id=>s.push({type:"add_node",id}));
  d.nodes.removed.forEach(id=>s.push({type:"remove_node",id,breaking:true}));
  d.nodes.modified.forEach(m=>{const x=A[m.id],y=B[m.id],ea=x.requirements.env,eb=y.requirements.env;
    eb.filter(k=>!ea.includes(k)).forEach(key=>s.push({type:"add_env",node:m.id,key}));
    ea.filter(k=>!eb.includes(k)).forEach(key=>s.push({type:"remove_env",node:m.id,key}));
    if(canon(x.guardrails)!==canon(y.guardrails))s.push({type:"set_guardrails",node:m.id,value:y.guardrails});
    if(canon(x.dependsOn)!==canon(y.dependsOn))s.push({type:"change_dependency",node:m.id,breaking:true});
    const sa=by(x.subNodes),sb=by(y.subNodes);
    y.subNodes.forEach(q=>{const o=sa[q.id];if(!o)s.push({type:"add_subnode",node:m.id,id:q.id});else if(q.slot&&!o.slot)s.push({type:"add_slot",node:m.id,id:q.id,to:q.provider});else if(o.provider!==q.provider)s.push({type:"change_provider",node:m.id,id:q.id,from:o.provider||null,to:q.provider||null})});
    x.subNodes.forEach(q=>{if(!sb[q.id])s.push({type:"remove_subnode",node:m.id,id:q.id,breaking:true})});});
  d.edges.added.forEach(id=>s.push({type:"add_edge",id}));
  d.edges.removed.forEach(id=>s.push({type:"remove_edge",id,breaking:true}));
  d.edges.modified.forEach(m=>{const x=EA[m.id],y=EB[m.id];
    if(x.contract.schema_ref!==y.contract.schema_ref)s.push({type:"migrate_contract",id:m.id,from:x.contract.schema_ref,to:y.contract.schema_ref,breaking:true});
    if(canon(x.condition)!==canon(y.condition))s.push({type:"set_condition",id:m.id,value:y.condition})});
  const T=t=>s.some(q=>t.includes(q.type));
  const bump=d.breaking||s.some(q=>q.breaking)?"major":T(["add_node","add_edge","add_subnode","add_slot"])?"minor":s.length?"patch":"none";
  return{from:a.graph_version,to:b.graph_version,breaking:bump==="major",suggested_bump:bump,steps:s};
}
const rollback=(a,b)=>plan(b,a);
const norm=w=>({name:w.name,nodes:(w.nodes||[]).map(n=>({name:n.name,type:n.type,parameters:n.parameters||{}})),timeout:(w.settings||{}).executionTimeout});
async function drift(g,rt){
  const by_={};rt.forEach(w=>by_[w.name]=w);const out=[];
  for(const w of Codegen.all(g)){const r=by_[w.name];
    if(!r){out.push({name:w.name,status:"missing"});continue}
    out.push({name:w.name,status:(await sha256(norm(w)))===(await sha256(norm(r)))?"match":"drift"});delete by_[w.name]}
  Object.keys(by_).forEach(n=>out.push({name:n,status:"extra"}));return out;
}
window.Blueprint={canon,sha256,plan,rollback,drift};
})();
