/* Codegen graf → workflow n8n. Pemetaan tabel deterministik, zero-AI. */
(function(){
const T={"🌐":"n8n-nodes-base.httpRequest","🧬":"@n8n/n8n-nodes-langchain.embeddingsOpenAi","✍️":"@n8n/n8n-nodes-langchain.chainLlm","✓":"n8n-nodes-base.code","🔀":"n8n-nodes-base.switch","🔊":"n8n-nodes-base.httpRequest","⚙":"n8n-nodes-base.code","📏":"n8n-nodes-base.code","⏸":"n8n-nodes-base.wait","📊":"n8n-nodes-base.code","📤":"n8n-nodes-base.httpRequest"};
const AI=/langchain/;
function prov(s){return s.provider&&window.Providers?Providers.get(s.provider):null}
function typeFor(s){const pv=prov(s);let t=pv?pv.n8n.type:(T[s.icon]||"n8n-nodes-base.code");if(!s.ai&&AI.test(t))t="n8n-nodes-base.code";return t} /* aturan keras */
function stage(g,n){
  const nodes=[{name:"Trigger",type:"n8n-nodes-base.webhook",typeVersion:2,position:[0,0],parameters:{path:"cf/"+n.id,httpMethod:"POST",authentication:"headerAuth"}}];
  const conn={};let prev="Trigger";
  n.subNodes.forEach((s,i)=>{
    const type=typeFor(s),pv=prov(s),p={};
    if(type.endsWith("httpRequest"))p.url="={{$env."+(n.requirements.integrations[0]||"TARGET").toUpperCase()+"_URL}}";
    if(type.includes("chainLlm")){const m=n.requirements.models[0];if(m)p.model=m.name}
    if(pv&&(!s.ai?!AI.test(pv.n8n.type):true))Object.assign(p,pv.n8n.params);
    nodes.push({name:s.label,type,typeVersion:1,position:[220*(i+1),0],parameters:p,retryOnFail:true,maxTries:n.guardrails.retry.max,waitBetweenTries:n.guardrails.retry.wait_ms,notes:"ai="+s.ai+(s.provider?" provider="+s.provider:"")});
    conn[prev]={main:[[{node:s.label,type:"main",index:0}]]};prev=s.label;
  });
  const rp="Report to control plane";
  nodes.push({name:rp,type:"n8n-nodes-base.httpRequest",typeVersion:4,position:[220*(n.subNodes.length+1),0],notes:"ai=false report",
    parameters:{method:"POST",url:"={{$('Trigger').first().json.body.callback_url}}",sendHeaders:true,headerParameters:{parameters:[{name:"x-run-token",value:"={{$('Trigger').first().json.body.run_token}}"}]},sendBody:true,specifyBody:"json",jsonBody:"={{ JSON.stringify({status:'succeeded',output:$json}) }}"}});
  conn[prev]={main:[[{node:rp,type:"main",index:0}]]};
  return{name:"["+"v"+g.graph_version+"] "+n.label,nodes,connections:conn,settings:{executionTimeout:n.guardrails.timeout_s},meta:{graph_version:g.graph_version,stage:n.id,generated:"codegen (zero-AI)"}};
}
function all(g){return g.nodes.map(n=>stage(g,n))}
function violations(w){return w.nodes.filter(n=>/langchain/.test(n.type)&&/^ai=false/.test(n.notes)).length}
function download(name,obj){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:"application/json"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3)}
window.Codegen={stage,all,violations,download};
})();
