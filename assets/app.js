(()=>{
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const W=220,H=104;let ver,G,on={},wt={},flags={feedback_loop_enabled:true},sel=null,running=null,tf={x:10,y:10,k:1};
const node=id=>G.nodes.find(n=>n.id===id);
function load(v){ver=v;G=JSON.parse(JSON.stringify(GRAPHS[v]));on={};wt={};G.nodes.forEach(n=>{on[n.id]=n.defaultEnabled;wt[n.id]=n.defaultWeight});sel=null;render()}
/* weight allocator: locked / auto, largest remainder */
function allocate(){
  const ids=G.policies.stage_order.filter(i=>on[i]);if(!ids.length)return{w:{}};
  const lk=ids.filter(i=>wt[i]!=null),au=ids.filter(i=>wt[i]==null),sum=lk.reduce((a,i)=>a+wt[i],0);
  if(sum>100)return{err:"Total locked "+sum+" > 100"};
  if(!au.length&&sum!==100)return{err:"Tanpa stage auto, total harus 100 (sekarang "+sum+")"};
  const rest=100-sum,base=au.length?Math.floor(rest/au.length):0;let rem=au.length?rest-base*au.length:0;const w={};
  lk.forEach(i=>w[i]=wt[i]);au.forEach(i=>{w[i]=base+(rem-->0?1:0)});return{w};
}
function nstat(id){if(running===id)return"running";if(!on[id])return"off";return node(id).dependsOn.some(d=>!on[d])?"blocked":"on"}
function estat(e){if(e.condition.type==="if_flag"&&!flags[e.condition.flag])return"flag";const a=on[e.from],b=on[e.to];return a&&b?"flow":(!a&&b?"blocked":"off")}
const LBL={on:"● ON",off:"○ OFF",blocked:"⚠ BLOCKED",running:"⚡ RUNNING"};
function toast(m,err){const t=document.createElement("div");t.className="toast"+(err?" err":"");t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),3200)}
function toggle(id){
  const n=node(id);
  if(!on[id]){const miss=n.dependsOn.filter(d=>!on[d]);if(miss.length)return toast("Ditolak: "+n.label+" butuh "+miss.map(d=>node(d).label).join(", ")+" ON.",true);on[id]=true}
  else{on[id]=false;const d=G.nodes.filter(x=>on[x.id]&&x.dependsOn.includes(id));if(d.length)toast(n.label+" OFF → "+d.map(x=>x.label).join(", ")+" jadi BLOCKED.")}
  const a=allocate();if(a.err){toast(a.err,true)}render();
}
/* geometri edge */
function anchor(n,side){const p=n.position;return{top:[p.x+W/2,p.y,0,-1],bottom:[p.x+W/2,p.y+H,0,1],left:[p.x,p.y+H/2,-1,0],right:[p.x+W,p.y+H/2,1,0]}[side]}
function path(e){
  const a=node(e.from),b=node(e.to);let sa,sb;
  if(e.direction==="back"){sa="left";sb="bottom"}
  else{const dx=b.position.x-a.position.x,dy=b.position.y-a.position.y;
    if(Math.abs(dx)>Math.abs(dy)){sa=dx>0?"right":"left";sb=dx>0?"left":"right"}else{sa=dy>0?"bottom":"top";sb=dy>0?"top":"bottom"}}
  const p=anchor(a,sa),q=anchor(b,sb),k=70,c1=[p[0]+p[2]*k,p[1]+p[3]*k],c2=[q[0]+q[2]*k,q[1]+q[3]*k];
  const m=[(p[0]+3*c1[0]+3*c2[0]+q[0])/8,(p[1]+3*c1[1]+3*c2[1]+q[1])/8];
  return{d:`M${p[0]} ${p[1]}C${c1} ${c2} ${q[0]} ${q[1]}`,m};
}
function render(){
  const al=allocate();
  $("#vsel").innerHTML=Object.keys(GRAPHS).map(v=>`<option ${v===ver?"selected":""}>${v}</option>`).join("");
  $("#st").innerHTML='<svg id="ed"><defs>'+["flow:#2ea043","off:#8b949e","blocked:#f85149","flag:#d29922"].map(s=>{const[a,c]=s.split(":");return`<marker id="ar-${a}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`}).join("")+"</defs>"+
  G.edges.map(e=>{const s=estat(e),p=path(e),on_=sel&&sel.t==="e"&&sel.id===e.id;
    return`<g><path class="ep ${s}${on_?" sel":""}" d="${p.d}" marker-end="url(#ar-${s})"/><path class="hit" data-e="${esc(e.id)}" d="${p.d}"/><text class="el" x="${p.m[0]}" y="${p.m[1]-6}">${esc(e.contract.name)}${s==="flag"?" (flag off)":""}</text></g>`}).join("")+"</svg>"+
  G.nodes.map(n=>{const s=nstat(n.id),w=al.w&&al.w[n.id];
    return`<div class="nd ${s}${sel&&sel.t==="n"&&sel.id===n.id?" sel":""}" data-n="${n.id}" style="left:${n.position.x}px;top:${n.position.y}px"><div class="nh"><span>${n.icon} ${esc(n.label.toUpperCase())}</span><span class="st">${LBL[s]}</span></div><div><div class="nm">${w!=null?"Bobot "+w+"%"+(wt[n.id]!=null?" 🔒":" auto"):"—"}</div><div class="bar"><i style="width:${w||0}%"></i></div></div><div class="nm">${n.subNodes.filter(x=>x.ai).length} AI · ${n.subNodes.filter(x=>!x.ai).length} non-AI · v${n.version}</div></div>`}).join("");
  $("#st").querySelectorAll("[data-n]").forEach(el=>el.onclick=ev=>{ev.stopPropagation();sel={t:"n",id:el.dataset.n};render()});
  $("#st").querySelectorAll("[data-e]").forEach(el=>el.onclick=ev=>{ev.stopPropagation();sel={t:"e",id:el.dataset.e};render()});
  $("#st").style.transform=`translate(${tf.x}px,${tf.y}px) scale(${tf.k})`;
  inspect(al);
}
function inspect(al){
  const el=$("#ins");if(!sel){el.innerHTML='<h2>Inspector</h2><p class="mu">Klik node atau edge. Topologi terkunci — ubah lewat PR versi baru.</p><p class="mu" style="margin-top:8px">Edge: hijau = mengalir · abu putus = salah satu OFF · merah putus = blocked · kuning = dimatikan flag.</p>';return}
  if(sel.t==="e"){const e=G.edges.find(x=>x.id===sel.id);el.innerHTML=`<h2>${esc(e.id)}</h2><p>Status: <b>${estat(e)}</b></p><h3>Kontrak</h3><p>${esc(e.contract.name)}<br><span class="mu">${esc(e.contract.schema_ref)}</span></p><h3>Kondisi</h3><p>${esc(e.condition.type)}${e.condition.flag?" · "+esc(e.condition.flag)+" = "+flags[e.condition.flag]:""}</p>`+
    (e.condition.flag?`<div class="row"><button id="fl">${flags[e.condition.flag]?"Disable":"Enable"} loop</button></div>`:"")+`<div class="row"><button id="up">Aktifkan downstream</button><button id="ck">Uji kontrak</button></div>`;
    const f=$("#fl");if(f)f.onclick=()=>{flags[e.condition.flag]=!flags[e.condition.flag];render()};$("#up").onclick=()=>toggleOn(e.to);$("#ck").onclick=()=>showContract(e);return}
  const n=node(sel.id),s=nstat(n.id);
  el.innerHTML=`<h2>${n.icon} ${esc(n.label)} <small class="mu">v${n.version}</small></h2><p>Status: <b>${LBL[s]}</b></p><div class="row"><button class="pri" id="tg">${on[n.id]?"Matikan":"Nyalakan"}</button><button id="rn">▶ Run (dry)</button><button id="cg">Codegen</button>${Api.cfg.token?'<button id="rr">⚡ Run di n8n</button>':""}</div>
  <h3>Bobot</h3><p>${wt[n.id]==null?"auto":"locked "+wt[n.id]} → ${al.w&&al.w[n.id]!=null?al.w[n.id]+"%":"—"} <input type="number" id="wi" min="0" max="100" value="${wt[n.id]??""}" placeholder="auto"> <button id="wa">auto</button></p>
  <h3>Sub-node</h3><ul>${n.subNodes.map(x=>`<li>${x.icon} ${esc(x.label)} <span class="${x.ai?"ai":"no"}">${x.ai?"AI":"non-AI"}</span>${x.slot?`<br><select data-s="${x.id}" aria-label="Provider ${esc(x.label)}">${provOpts(x)}</select>`:""}</li>`).join("")}</ul>
  <h3>Depends on</h3><p>${n.dependsOn.map(d=>esc(node(d).label)).join(", ")||"—"}</p>
  <h3>Requirements</h3><p class="mu">env: ${esc(n.requirements.env.join(", ")||"—")}<br>model: ${esc(n.requirements.models.map(m=>m.role+"="+m.name).join(", ")||"—")}</p>
  <h3>Guardrails</h3><p class="mu">timeout ${n.guardrails.timeout_s}s · retry ${n.guardrails.retry.max}×</p>`;
  el.querySelectorAll("[data-s]").forEach(s=>s.onchange=()=>{const x=n.subNodes.find(y=>y.id===s.dataset.s),err=Providers.check(x.slot,s.value);
    if(err){toast(err,true);return render()}x.provider=s.value;toast(x.label+" → "+s.value+". Perubahan provider = patch bump; ekspor graf untuk PR.");render()});
  $("#tg").onclick=()=>toggle(n.id);$("#rn").onclick=()=>dry([n.id]);$("#cg").onclick=()=>showCode(n.id);if($("#rr"))$("#rr").onclick=()=>showRun(n.id);
  $("#wi").onchange=ev=>{const v=ev.target.value;wt[n.id]=v===""?null:Math.max(0,Math.min(100,+v));const a=allocate();if(a.err){toast(a.err,true);wt[n.id]=n.defaultWeight}render()};
  $("#wa").onclick=()=>{wt[n.id]=null;render()};
}
function toggleOn(id){if(!on[id])toggle(id)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function dry(ids){
  const list=ids.filter(i=>on[i]&&nstat(i)!=="blocked");
  if(!list.length)return toast("Dry-run dibatalkan: stage OFF/BLOCKED.",true);
  for(const i of list){running=i;render();await sleep(600)}running=null;render();toast("Dry-run selesai ("+list.length+" stage) — n8n tidak dipanggil.");
}
function modal(title,html){$("#mt").textContent=title;$("#mb").innerHTML=html;$("#md").classList.add("on")}
function showDiff(){
  const ks=Object.keys(GRAPHS).sort(),i=ks.indexOf(ver),pair=i>0?[ks[i-1],ks[i]]:[ks[i],ks[i+1]];
  if(!pair[1])return toast("Hanya satu versi.",true);
  modal("Diff versi",GraphDiff.render(GraphDiff.diff(GRAPHS[pair[0]],GRAPHS[pair[1]])));
}
function showCode(id){
  const ws=id?[Codegen.stage(G,node(id))]:Codegen.all(G),bad=ws.reduce((a,w)=>a+Codegen.violations(w),0);
  modal("Codegen n8n — v"+ver,`<p>${ws.length} workflow · pelanggaran aturan non-AI: <b class="${bad?"warn":"add"}">${bad}</b></p><ul>${ws.map(w=>`<li>${esc(w.name)} <span class="mu">${w.nodes.length} node</span></li>`).join("")}</ul><div class="row"><button class="pri" id="dl">Download JSON</button></div>${id?"<pre>"+esc(JSON.stringify(ws[0],null,2))+"</pre>":""}`);
  $("#dl").onclick=()=>Codegen.download(id?`graph-v${ver}-${id}.json`:`graph-v${ver}-all.json`,id?ws[0]:ws);
}
async function showBP(){
  const h=await Blueprint.sha256(G),h0=await Blueprint.sha256(GRAPHS[ver]),ks=Object.keys(GRAPHS).sort(),i=ks.indexOf(ver),prev=i>0?GRAPHS[ks[i-1]]:null;
  const pl=x=>x?`<p>${esc(x.from)} → ${esc(x.to)} · saran bump: <b class="${x.breaking?"warn":"add"}">${x.suggested_bump}</b></p><ul>${x.steps.map(s=>`<li class="${s.breaking?"warn":""}">${esc(s.type)} <small>${esc(JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k])=>k!=="type"&&k!=="breaking"))))}</small></li>`).join("")||"<li>tidak ada langkah</li>"}</ul>`:'<p class="muted">Versi pertama.</p>';
  modal("Blueprint v"+ver,`<h4>Hash SHA-256</h4><pre>${h}</pre><p class="${h===h0?"add":"warn"}">${h===h0?"Sama dengan versi tersimpan (immutable).":"Draft: berbeda dari v"+ver+" tersimpan — butuh versi baru."}</p>
  <h4>Migration plan</h4>${pl(prev&&Blueprint.plan(prev,GRAPHS[ver]))}<h4>Rollback plan</h4>${pl(prev&&Blueprint.rollback(prev,GRAPHS[ver]))}
  <h4>Drift checker</h4><p class="muted">Pilih JSON ekspor workflow n8n (satu atau array) untuk dibandingkan dengan codegen v${ver}.</p><input type="file" id="bf" accept=".json"><div id="bo"></div>`);
  $("#bf").onchange=async e=>{try{const t=JSON.parse(await e.target.files[0].text()),r=await Blueprint.drift(G,Array.isArray(t)?t:[t]);
    $("#bo").innerHTML="<ul>"+r.map(x=>`<li class="${x.status==="match"?"add":"warn"}">${x.status==="match"?"✓":"⚠"} ${esc(x.name)} — ${x.status}</li>`).join("")+"</ul>"}catch(err){toast("File tidak valid: "+err.message,true)}};
}
$("#bbp").onclick=showBP;
async function showSrv(){
  Api.load();const c=Api.cfg;
  modal("Server control plane",`<p class="muted">Sesi disimpan di sessionStorage dan hilang saat tab ditutup.</p>
  <div class="row"><input id="sb" placeholder="http://localhost:8080" value="${esc(c.base)}" style="flex:1"></div>
  <div class="row"><input id="su" placeholder="email" value="${esc(c.email||"")}" style="flex:1"><input id="sw" type="password" placeholder="password" autocomplete="current-password" style="flex:1"></div>
  <div class="row"><button class="pri" id="sc">Masuk</button>${c.token?`<span class="muted"> masuk: ${esc(c.email)} (${esc(c.roles.join(", "))})</span><button id="so">Keluar</button>`:""}</div>
  <h4>Kirim graf saat ini sebagai draft</h4><div class="row"><input id="sn" placeholder="semver baru, mis. 1.3.0" size="14"><input id="sg" placeholder="changelog" style="flex:1"><button id="sp">Kirim</button></div><div id="sl"></div>`);
  const cfg=()=>{c.base=$("#sb").value.trim();c.email=$("#su").value.trim();Api.save()};
  const ACT={approve:id=>Api.approve(id,"approve"),reject:id=>Api.approve(id,"reject"),activate:Api.activate,rollback:Api.rollback};
  const refresh=async()=>{cfg();try{const l=await Api.list();
    $("#sl").innerHTML="<h4>Versi di server</h4><ul>"+l.map(v=>`<li><b>${esc(v.semver)}</b> <span class="${v.status==="active"?"add":"muted"}">${esc(v.status)}</span> <small class="muted">${esc(v.graph_hash.slice(0,8))}</small><br>
      <button data-a="load" data-id="${v.id}">Muat</button>${v.status==="draft"?`<button data-a="approve" data-id="${v.id}">Approve</button><button data-a="reject" data-id="${v.id}">Reject</button><button data-a="activate" data-id="${v.id}">Activate</button>`:""}${v.status==="deprecated"?`<button data-a="rollback" data-id="${v.id}">Rollback</button>`:""}</li>`).join("")+"</ul>";
    $("#sl").querySelectorAll("[data-a]").forEach(b=>b.onclick=async()=>{try{
      if(b.dataset.a==="load"){const v=await Api.get(b.dataset.id);if(!v.hash_ok)toast("Peringatan: hash tidak cocok!",true);GRAPHS[v.semver]=v.graph_json;load(v.semver);$("#md").classList.remove("on");return toast("Memuat v"+v.semver+" dari server.")}
      await ACT[b.dataset.a](b.dataset.id);toast("Berhasil: "+b.dataset.a);refresh()}catch(e){toast(e.message,true)}})}
    catch(e){$("#sl").innerHTML=`<p class="warn">${esc(e.message)}</p>`}};
  $("#sc").onclick=async()=>{cfg();try{await Api.login(c.email,$("#sw").value);toast("Masuk sebagai "+c.email+" ("+c.roles.join(", ")+")")}catch(e){return toast(e.message,true)}showSrv()};
  if($("#so"))$("#so").onclick=()=>{Api.logout();showSrv()};
  $("#sp").onclick=async()=>{cfg();try{const g=JSON.parse(JSON.stringify(G));g.graph_version=$("#sn").value.trim();g.changelog=$("#sg").value.trim()||"(tanpa changelog)";g.status="draft";
    const r=await Api.create(g);toast("Draft "+r.semver+" dibuat (saran bump: "+(r.suggested_bump||"—")+").");refresh()}catch(e){toast(e.message,true)}};
  if(c.base&&c.token)refresh();
}
$("#bsrv").onclick=showSrv;
function showRun(id){
  modal("Run di n8n — "+node(id).label,`<p class="muted">Dikirim lewat control plane ke n8n (versi aktif di server), bukan langsung dari browser. Input = payload kontrak stage ini.</p><textarea id="ri" rows="4" style="width:100%;background:var(--bg);color:var(--tx);border:1px solid var(--bd);border-radius:6px;padding:6px">{}</textarea><div class="row"><button class="pri" id="rs">Kirim run</button><button id="rf">Segarkan</button></div><div id="rl"></div>`);
  const list=async()=>{try{const r=await Api.runs(id);$("#rl").innerHTML="<h4>Run terakhir</h4><ul>"+(r.map(x=>`<li class="${x.status==="succeeded"?"add":x.status==="failed"?"warn":""}">${esc(x.status)} <small class="muted">v${esc(x.graph_version)} · ${esc(new Date(x.created_at).toLocaleString())}${x.error?" · "+esc(x.error):""}</small></li>`).join("")||"<li>belum ada</li>")+"</ul>"}catch(e){$("#rl").innerHTML=`<p class="warn">${esc(e.message)}</p>`}};
  $("#rs").onclick=async()=>{let inp;try{inp=JSON.parse($("#ri").value||"{}")}catch(e){return toast("Input bukan JSON valid",true)}try{await Api.run(id,inp);toast("Run dikirim.");list()}catch(e){toast(e.message,true)}};
  $("#rf").onclick=list;list();
}
function showContract(e){
  const s=SCHEMAS[e.contract.schema_ref];if(!s)return toast("Schema tidak ada di schemas/embedded.js",true);
  modal("Kontrak "+e.contract.name,`<p class="muted">${esc(e.contract.schema_ref)}</p><p>Wajib: ${esc((s.required||[]).join(", "))}</p><textarea id="ct" rows="6" style="width:100%;background:var(--bg);color:var(--tx);border:1px solid var(--bd);border-radius:6px;padding:6px;font:12px ui-monospace,Menlo,monospace">{}</textarea><div class="row"><button class="pri" id="cv2">Validasi</button></div><div id="co"></div>`);
  $("#cv2").onclick=()=>{let v;try{v=JSON.parse($("#ct").value)}catch(x){return toast("Bukan JSON valid",true)}const er=Contracts.schema(s,v);
    $("#co").innerHTML=er.length?"<ul>"+er.map(x=>`<li class="warn">${esc(x)}</li>`).join("")+"</ul>":'<p class="add">✓ Sesuai kontrak</p>'};
}
async function showInsight(){
  modal("Insight & feedback loop",'<p class="muted">Memuat…</p>');
  try{const [b,sm,mm]=await Promise.all([Api.brief(),Api.summary(),Api.memory("proposed")]);
    flags.feedback_loop_enabled=b.enabled;render();const pc=x=>(x*100).toFixed(2)+"%",pl=Object.keys(sm.platforms);
    $("#mb").innerHTML=`<p>Loop feedback: <b class="${b.enabled?"add":"warn"}">${b.enabled?"AKTIF":"MATI"}</b> <button id="fl2">${b.enabled?"Matikan":"Aktifkan"}</button></p>
    <h4>Metrik ${sm.days} hari terakhir</h4>${pl.length?"<ul>"+pl.map(k=>`<li>${esc(k)}: ${sm.platforms[k].posts} post · ${sm.platforms[k].impressions} impresi · ER ${pc(sm.platforms[k].er)}</li>`).join("")+"</ul>":'<p class="muted">Belum ada metrik.</p>'}
    ${sm.outliers.length?"<h4>Outlier</h4><ul>"+sm.outliers.map(o=>`<li class="${o.kind==="high"?"add":"warn"}">${esc(o.post_id)} (${esc(o.platform)}) ${o.kind} · ${pc(o.rate)}</li>`).join("")+"</ul>":""}
    <h4>Hipotesis menunggu keputusan</h4>${mm.length?"<ul>"+mm.map(h=>`<li>${esc(h.statement)} <small class="muted">conf ${h.confidence}</small><br><button data-a="promote" data-id="${h.id}">Promote</button><button data-a="reject" data-id="${h.id}">Reject</button></li>`).join("")+"</ul>":'<p class="muted">Tidak ada.</p>'}
    ${b.brief?"<h4>Feedback brief aktif</h4><pre>"+esc(JSON.stringify(b.brief,null,2))+"</pre>":""}`;
    $("#fl2").onclick=async()=>{try{await Api.flag(!b.enabled);showInsight()}catch(e){toast(e.message,true)}};
    $("#mb").querySelectorAll("[data-a]").forEach(x=>x.onclick=async()=>{try{await Api.decide(x.dataset.id,x.dataset.a);toast("Berhasil: "+x.dataset.a);showInsight()}catch(e){toast(e.message,true)}});
  }catch(e){$("#mb").innerHTML=`<p class="warn">${esc(e.message)}</p>`}
}
$("#bins").onclick=()=>Api.cfg.token?showInsight():toast("Masuk dulu lewat ☁ Server",true);
function provOpts(x){return Providers.forSlot(x.slot).map(p=>{const ok=p.status==="approved";return`<option value="${p.id}" ${p.id===x.provider?"selected":""} ${ok?"":"disabled"}>${esc(p.label)}${p.open_source?" ⌂":""}${ok?"":" (menunggu review)"}</option>`}).join("")}
function showProv(){
  modal("Provider custom",`<p class="muted">Provider HTTP/webhook yang mematuhi kontrak slot. Statusnya menunggu review — baru bisa dipilih setelah di-merge lewat PR.</p>
  <div class="row"><input id="pi" placeholder="id, mis. my-tts"><input id="pl" placeholder="Label"></div>
  <div class="row"><select id="ps">${Object.keys(SLOTS).map(k=>`<option value="${k}">${esc(SLOTS[k].label)} (${SLOTS[k].ai?"AI":"non-AI"})</option>`).join("")}</select><input id="pe" placeholder="ENV_URL_ENDPOINT"></div>
  <div class="row"><textarea id="psm" rows="3" style="width:100%;background:var(--bg);color:var(--tx);border:1px solid var(--bd);border-radius:6px;padding:6px" placeholder='Contoh respons JSON untuk uji kontrak, mis. {"audio_url":"https://…","duration_s":3.2}'></textarea></div>
  <div class="row"><label><input type="checkbox" id="po"> open source</label></div>
  <div class="row"><button class="pri" id="pg">Daftarkan</button></div>`);
  $("#pg").onclick=()=>{const m={id:$("#pi").value.trim(),label:$("#pl").value,slot:$("#ps").value,env:$("#pe").value.trim(),oss:$("#po").checked,sample:$("#psm").value},err=Providers.register(m);
    if(err)return toast(err,true);Codegen.download("provider-"+m.id+".json",Providers.get(m.id));$("#md").classList.remove("on");toast("Terdaftar (menunggu review). Manifest diunduh — taruh di providers/ lewat PR.");render()};
}
$("#bprov").onclick=showProv;$("#bexp").onclick=()=>Codegen.download("graph-v"+ver+"-draft.json",G);
/* pan & zoom */
const cv=$("#cv");let pan=null;
cv.addEventListener("pointerdown",e=>{if(e.target.closest(".nd,.hit"))return;pan={x:e.clientX-tf.x,y:e.clientY-tf.y};cv.setPointerCapture(e.pointerId)});
cv.addEventListener("pointermove",e=>{if(!pan)return;tf.x=e.clientX-pan.x;tf.y=e.clientY-pan.y;$("#st").style.transform=`translate(${tf.x}px,${tf.y}px) scale(${tf.k})`});
cv.addEventListener("pointerup",()=>pan=null);
cv.addEventListener("click",e=>{if(!e.target.closest(".nd,.hit")){sel=null;render()}});
cv.addEventListener("wheel",e=>{e.preventDefault();const r=cv.getBoundingClientRect(),k=Math.max(.3,Math.min(2,tf.k*(e.deltaY<0?1.1:.9))),mx=e.clientX-r.left,my=e.clientY-r.top;tf.x=mx-(mx-tf.x)*k/tf.k;tf.y=my-(my-tf.y)*k/tf.k;tf.k=k;$("#st").style.transform=`translate(${tf.x}px,${tf.y}px) scale(${tf.k})`},{passive:false});
function fit(){const r=cv.getBoundingClientRect();tf.k=Math.min(1,(r.width-20)/1080,(r.height-20)/360);tf.x=10;tf.y=10}
$("#vsel").onchange=e=>load(e.target.value);
$("#bdiff").onclick=showDiff;$("#bcode").onclick=()=>showCode(null);$("#brun").onclick=()=>dry(G.policies.stage_order);
$("#bfit").onclick=()=>{fit();render()};$("#mx").onclick=()=>$("#md").classList.remove("on");
$("#md").onclick=e=>{if(e.target.id==="md")$("#md").classList.remove("on")};
addEventListener("keydown",e=>{if(e.key==="Escape")$("#md").classList.remove("on")});
Api.load();const ks=Object.keys(GRAPHS).sort();fit();load(ks[ks.length-1]);
})();
