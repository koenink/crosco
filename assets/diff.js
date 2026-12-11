/* Diff struktural graf — kode murni, zero-AI. */
(function(){
const j=v=>JSON.stringify(v),major=v=>+String(v||"0").split(".")[0];
function byId(a){const m={};(a||[]).forEach(x=>m[x.id]=x);return m}
function fields(a,b){const k=new Set([...Object.keys(a),...Object.keys(b)]);return [...k].filter(f=>j(a[f])!==j(b[f]))}
function list(A,B,isBreak){
  const a=byId(A),b=byId(B),r={added:[],removed:[],modified:[]};
  Object.keys(b).forEach(id=>{if(!a[id])r.added.push(id);else{const f=fields(a[id],b[id]);if(f.length)r.modified.push({id,fields:f,breaking:isBreak(a[id],b[id],f)})}});
  Object.keys(a).forEach(id=>{if(!b[id])r.removed.push(id)});
  return r;
}
function diff(a,b){
  const nodes=list(a.nodes,b.nodes,(x,y,f)=>f.includes("dependsOn")||major(x.version)!==major(y.version));
  const edges=list(a.edges,b.edges,(x,y)=>x.contract.schema_ref!==y.contract.schema_ref);
  const pol=[];const pa=a.policies||{},pb=b.policies||{};
  fields(pa,pb).forEach(k=>pol.push({key:k,from:pa[k],to:pb[k]}));
  const breaking=nodes.removed.length>0||edges.removed.length>0||nodes.modified.some(m=>m.breaking)||edges.modified.some(m=>m.breaking);
  const n=(l)=>l.added.length+l.removed.length+l.modified.length;
  return{from:a.graph_version,to:b.graph_version,breaking,nodes,edges,policies:pol,
    summary:{added:nodes.added.length+edges.added.length,removed:nodes.removed.length+edges.removed.length,modified:nodes.modified.length+edges.modified.length+pol.length,total:n(nodes)+n(edges)+pol.length}};
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function render(d){
  let h='<p><b>'+esc(d.from)+'</b> ⇄ <b>'+esc(d.to)+'</b> &nbsp; <span class="add">+'+d.summary.added+'</span> <span class="rem">−'+d.summary.removed+'</span> <span class="mod">~'+d.summary.modified+'</span></p>';
  if(d.breaking)h+='<p class="warn">⚠ Breaking change — butuh version bump major + migration plan.</p>';
  if(!d.summary.total)return h+'<p class="muted">Tidak ada perbedaan struktural.</p>';
  [["Node",d.nodes],["Edge",d.edges]].forEach(([t,l])=>{
    if(l.added.length+l.removed.length+l.modified.length)h+='<h4>'+t+'</h4><ul>'+
      l.added.map(x=>'<li class="add">+ '+esc(x)+'</li>').join('')+l.removed.map(x=>'<li class="rem">− '+esc(x)+'</li>').join('')+
      l.modified.map(m=>'<li class="mod">~ '+esc(m.id)+' <small>('+m.fields.map(esc).join(', ')+')</small>'+(m.breaking?' <b class="warn">breaking</b>':'')+'</li>').join('')+'</ul>';});
  if(d.policies.length)h+='<h4>Policies</h4><ul>'+d.policies.map(p=>'<li class="mod">~ '+esc(p.key)+': '+esc(j(p.from))+' → '+esc(j(p.to))+'</li>').join('')+'</ul>';
  return h;
}
window.GraphDiff={diff,render};
})();
