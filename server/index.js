/* API tipis control plane. Auth: Bearer token (server/auth.js); AUTH_STUB=1 hanya untuk dev. Tidak memanggil LLM/platform API. */
const http=require("http"),{Pool}=require("pg"),core=require("./core");
const mx=require("./metrics"),auth=require("./auth"),LIM=auth.limiter(5,900000);
const pool=new Pool({connectionString:process.env.DATABASE_URL}),U=/^[0-9a-f-]{36}$/i;
const CORS={"access-control-allow-origin":process.env.ALLOW_ORIGIN||"*","access-control-allow-headers":"content-type,x-user-id,x-role","access-control-allow-methods":"GET,POST,PUT,OPTIONS"};
const send=(r,c,o)=>{r.writeHead(c,{"content-type":"application/json",...CORS});r.end(JSON.stringify(o))};
const read=q=>new Promise((ok,no)=>{let d="";q.on("data",c=>{d+=c;if(d.length>1048576)q.destroy()});q.on("end",()=>{try{ok(d?JSON.parse(d):{})}catch(e){no(e)}})});
const fail=(c,m)=>Object.assign(new Error(m),{code_:c});
const aud=(c,u,a,v,d)=>c.query("insert into audit_log(actor,action,version_id,detail) values($1,$2,$3,$4)",[u,a,v,d||{}]);
async function tx(f){const c=await pool.connect();try{await c.query("begin");const r=await f(c);await c.query("commit");return r}catch(e){await c.query("rollback");throw e}finally{c.release()}}
async function handle(q,s){
  const url=new URL(q.url,"http://x"),p=url.pathname.split("/").filter(Boolean),m=q.method;let u,roles=[];
  const bt=(q.headers.authorization||"").replace(/^Bearer /i,"");
  if(bt){const pl=auth.verify(bt,process.env.JWT_SECRET||"");if(pl&&U.test(pl.sub||"")){const r=(await pool.query("select id,roles,active from users where id=$1",[pl.sub])).rows[0];if(r&&r.active){u=r.id;roles=r.roles}}}
  else if(process.env.AUTH_STUB==="1"&&U.test(q.headers["x-user-id"]||"")){u=q.headers["x-user-id"];roles=[q.headers["x-role"]]}   /* hanya dev */
  const need=a=>{if(!u)throw fail(401,"belum login / token tidak valid");if(!auth.can(roles,a))throw fail(403,"peran tidak boleh "+a)};
  if(m==="GET"&&p[0]==="versions"&&!p[1]){need("read");const r=await pool.query("select id,semver,status,graph_hash,changelog,created_at,activated_at from graph_versions order by created_at");return send(s,200,r.rows)}
  if(m==="GET"&&p[0]==="active"){need("read");const r=await pool.query("select * from graph_versions where status='active'");return r.rows[0]?send(s,200,r.rows[0]):send(s,404,{error:"belum ada versi aktif"})}
  if(m==="GET"&&p[0]==="versions"){need("read");const r=await pool.query("select * from graph_versions where id=$1",[p[1]]);if(!r.rows[0])throw fail(404,"tidak ada");
    const v=r.rows[0];return send(s,200,{...v,hash_ok:core.hash(v.graph_json)===v.graph_hash})}
  if(m==="POST"&&p[0]==="versions"&&!p[1]){need("create");const g=(await read(q)).graph,errs=core.validateGraph(g);if(errs.length)throw fail(422,errs.join("; "));
    return send(s,201,await tx(async c=>{
      const par=(await c.query("select * from graph_versions where status='active'")).rows[0];let plan=null,diff=null;
      if(par){plan=Blueprint.plan(par.graph_json,g);const e=core.checkBump(par.semver,g.graph_version,plan);if(e)throw fail(422,e);diff=GraphDiff.diff(par.graph_json,g)}
      const v=(await c.query("insert into graph_versions(semver,graph_json,graph_hash,parent_id,changelog,created_by) values($1,$2,$3,$4,$5,$6) returning id,semver,status,graph_hash",[g.graph_version,g,core.hash(g),par&&par.id,g.changelog,u])).rows[0];
      if(par){await c.query("insert into graph_diffs(from_version,to_version,diff_json,breaking) values($1,$2,$3,$4)",[par.id,v.id,diff,diff.breaking]);
        await c.query("insert into graph_migrations(from_version,to_version,steps) values($1,$2,$3)",[par.id,v.id,JSON.stringify(plan.steps)])}
      await aud(c,u,"create",v.id,{semver:v.semver});return{...v,suggested_bump:plan&&plan.suggested_bump}}))}
  if(m==="POST"&&p[2]==="approve"){need("approve");const d=(await read(q)).decision||"approve";if(!["approve","reject"].includes(d))throw fail(422,"decision tidak valid");
    return send(s,200,await tx(async c=>{const v=(await c.query("select * from graph_versions where id=$1",[p[1]])).rows[0];if(!v||v.status!=="draft")throw fail(409,"hanya draft yang bisa di-approve");
      if(v.created_by===u)throw fail(403,"pembuat tidak boleh meng-approve versinya sendiri");
      await c.query("insert into approvals(version_id,user_id,decision) values($1,$2,$3) on conflict (version_id,user_id) do update set decision=$3",[v.id,u,d]);await aud(c,u,d,v.id);return{ok:true}}))}
  if(m==="POST"&&(p[2]==="activate"||p[2]==="rollback")){const rb=p[2]==="rollback";need(p[2]);
    return send(s,200,await tx(async c=>{const v=(await c.query("select * from graph_versions where id=$1 for update",[p[1]])).rows[0];if(!v)throw fail(404,"tidak ada");
      if(core.hash(v.graph_json)!==v.graph_hash)throw fail(500,"hash tidak cocok — data korup");
      if(rb){if(v.status!=="deprecated")throw fail(409,"rollback hanya ke versi deprecated")}
      else{if(v.status!=="draft")throw fail(409,"hanya draft yang bisa diaktifkan");const ap=(await c.query("select user_id,decision from approvals where version_id=$1",[v.id])).rows,e=core.activationCheck(v.created_by,ap);if(e)throw fail(403,e)}
      await c.query("update graph_versions set status='deprecated' where status='active'");
      await c.query("update graph_versions set status='active',activated_at=now() where id=$1",[v.id]);
      await c.query("update graph_migrations set applied_at=now() where to_version=$1",[v.id]);await aud(c,u,rb?"rollback":"activate",v.id,{semver:v.semver});
      return{ok:true,active:v.semver,note:"jalankan codegen + drift check untuk versi ini"}}))}
  if(m==="POST"&&p[0]==="auth"&&p[1]==="login"){const b=await read(q),em=String(b.email||"").trim().toLowerCase();
    if(!LIM.hit((q.socket.remoteAddress||"")+"|"+em))throw fail(429,"terlalu banyak percobaan, coba lagi nanti");
    const r=(await pool.query("select id,password_hash,roles,active from users where email=$1",[em])).rows[0],ok=auth.verifyPassword(String(b.password||""),r?r.password_hash:auth.DUMMY);
    if(!r||!r.active||!ok)throw fail(401,"email atau password salah");
    await aud(pool,r.id,"login",null,{});return send(s,200,{token:auth.sign({sub:r.id},process.env.JWT_SECRET,28800),roles:r.roles,email:em,expires_in:28800})}
  if(m==="GET"&&p[0]==="auth"&&p[1]==="me"){need("read");return send(s,200,{id:u,roles})}
  if(m==="POST"&&p[0]==="users"){need("manage_users");const b=await read(q),em=String(b.email||"").trim().toLowerCase(),rl=b.roles;
    if(!/^[^@\s]+@[^@\s]+$/.test(em)||String(b.password||"").length<12||!Array.isArray(rl)||!rl.length||rl.some(r=>!auth.ROLES.includes(r)))throw fail(422,"email valid, password min 12 karakter, roles dari "+auth.ROLES.join("/"));
    const r=await pool.query("insert into users(email,password_hash,roles) values($1,$2,$3) returning id",[em,auth.hashPassword(b.password),rl]);await aud(pool,u,"user_create",null,{user:r.rows[0].id,roles:rl});return send(s,201,{id:r.rows[0].id,email:em,roles:rl})}
  if(m==="POST"&&p[0]==="metrics"&&!p[1]){need("ingest_metrics");const b=await read(q),er=core.validateAgainst("schemas/post_metrics.v1.json",b);
    if(er.length)throw fail(422,"kontrak post_metrics.v1: "+er.slice(0,3).join("; "));if(isNaN(Date.parse(b.collected_at)))throw fail(422,"collected_at bukan tanggal ISO");
    const r=await pool.query("insert into post_metrics(post_id,platform,collected_at,metrics) values($1,$2,$3,$4) on conflict do nothing returning id",[b.post_id,b.platform,b.collected_at,b.metrics]);return send(s,r.rowCount?201:200,{stored:!!r.rowCount})}
  if(m==="GET"&&p[0]==="metrics"&&p[1]==="summary"){need("read");const d=Math.max(1,Math.min(365,+url.searchParams.get("days")||30));
    const r=await pool.query("select distinct on (post_id) post_id,platform,metrics,collected_at from post_metrics where collected_at>now()-($1||' days')::interval order by post_id,collected_at desc",[String(d)]);return send(s,200,{days:d,...mx.aggregate(r.rows)})}
  if(m==="POST"&&p[0]==="memory"&&!p[1]){need("memory_write");const b=await read(q),er=mx.validateMemory(b);if(er.length)throw fail(422,er.join("; "));
    const r=await pool.query("insert into memory_store(statement,evidence,confidence,post_ids,embedding,embedding_model,created_by) values($1,$2,$3,$4,$5::vector,$6,$7) returning id",[b.statement,b.evidence||"",b.confidence,b.post_ids||[],b.embedding?mx.toVector(b.embedding):null,b.embedding?b.embedding_model:null,u]);
    await aud(pool,u,"memory_add",null,{memory:r.rows[0].id});return send(s,201,{id:r.rows[0].id,status:"proposed"})}
  if(m==="GET"&&p[0]==="memory"&&!p[1]){need("read");const st=url.searchParams.get("status");if(st&&!["proposed","promoted","rejected"].includes(st))throw fail(422,"status tidak valid");
    return send(s,200,(await pool.query("select id,statement,evidence,confidence,post_ids,status,embedding_model,created_at from memory_store "+(st?"where status=$1 ":"")+"order by created_at desc limit 50",st?[st]:[])).rows)}
  if(m==="POST"&&p[0]==="memory"&&p[1]==="search"){need("read");const b=await read(q),er=mx.validateMemory({statement:"x",confidence:0,embedding:b.embedding,embedding_model:b.embedding_model});if(er.length||!b.embedding)throw fail(422,er.join("; ")||"embedding wajib");
    const k=Math.max(1,Math.min(20,+b.k||5));try{return send(s,200,(await pool.query("select id,statement,evidence,confidence,status,embedding<=>$1::vector as distance from memory_store where embedding_model=$2 and embedding is not null order by distance limit $3",[mx.toVector(b.embedding),b.embedding_model,k])).rows)}
    catch(e){if(/different vector dimensions/.test(e.message))throw fail(422,"dimensi embedding tidak sama dengan yang tersimpan untuk model ini");throw e}}
  if(m==="POST"&&p[0]==="memory"&&p[2]==="decide"){need("promote");const d=(await read(q)).decision;if(!["promote","reject"].includes(d))throw fail(422,"decision: promote|reject");
    return send(s,200,await tx(async c=>{const r=(await c.query("select * from memory_store where id=$1 for update",[p[1]])).rows[0];if(!r)throw fail(404,"tidak ada");if(r.status!=="proposed")throw fail(409,"sudah "+r.status);
      if(r.created_by===u)throw fail(403,"pembuat tidak boleh memutuskan hipotesisnya sendiri");
      await c.query("update memory_store set status=$2,decided_by=$3,decided_at=now() where id=$1",[r.id,d==="promote"?"promoted":"rejected",u]);await aud(c,u,"memory_"+d,null,{memory:r.id});return{ok:true}}))}
  if(m==="GET"&&p[0]==="feedback"&&p[1]==="brief"){need("read");const en=(await pool.query("select value from flags where key='feedback_loop_enabled'")).rows[0];
    if(!en||!en.value)return send(s,200,{enabled:false,brief:null});
    const r=await pool.query("select statement,evidence,confidence,post_ids from memory_store where status='promoted' order by decided_at desc limit 10"),f=core.buildFeedbackBrief(r.rows);
    if(f.errors.length)throw fail(500,"brief tidak sesuai kontrak: "+f.errors[0]);return send(s,200,{enabled:true,brief:f.brief})}
  if(m==="PUT"&&p[0]==="flags"){need("flags");if(p[1]!=="feedback_loop_enabled")throw fail(404,"flag tidak dikenal");const v=(await read(q)).value;if(typeof v!=="boolean")throw fail(422,"value harus boolean");
    await pool.query("update flags set value=$2,updated_by=$3,updated_at=now() where key=$1",[p[1],v,u]);await aud(pool,u,"flag_set",null,{key:p[1],value:v});return send(s,200,{key:p[1],value:v})}
  if(p[0]==="runs"&&p[1]&&!U.test(p[1]))throw fail(404,"run tidak ada");
  if(m==="POST"&&p[0]==="runs"&&p[2]==="callback"){const b=await read(q),r=(await pool.query("select * from runs where id=$1",[p[1]])).rows[0];
    if(!r||!core.tokenOk(q.headers["x-run-token"],r.token_hash))throw fail(403,"token run tidak valid");
    if(r.status!=="running")throw fail(409,"run sudah "+r.status);
    if(!["succeeded","failed"].includes(b.status))throw fail(422,"status harus succeeded|failed");
    if(b.status==="succeeded"){const gv=(await pool.query("select graph_json from graph_versions where semver=$1",[r.graph_version])).rows[0],er=gv?core.checkPayload(gv.graph_json,r.stage,"out",b.output):["versi graf run tidak ditemukan"];
      if(er.length){b.status="failed";b.error="kontrak output tidak valid: "+er.slice(0,3).join("; ")}}
    return send(s,200,await tx(async c=>{await c.query("update runs set status=$2,output=$3,error=$4,finished_at=now() where id=$1",[r.id,b.status,b.output||null,b.error||null]);await aud(c,r.requested_by,"run_"+b.status,null,{run:r.id,stage:r.stage});return{ok:true}}))}
  if(m==="GET"&&p[0]==="runs"){need("read");await pool.query("update runs set status='failed',error='timeout',finished_at=now() where status='running' and deadline<now()");
    const st=url.searchParams.get("stage"),r=await pool.query("select id,stage,graph_version,status,error,created_at,finished_at,output from runs "+(st?"where stage=$1 ":"")+"order by created_at desc limit 30",st?[st]:[]);return send(s,200,r.rows)}
  if(m==="POST"&&p[0]==="runs"&&!p[1]){need("run");const E=process.env;
    if(!E.N8N_BASE_URL||!E.N8N_SHARED_SECRET||!E.PUBLIC_API_URL)throw fail(503,"n8n belum dikonfigurasi (N8N_BASE_URL, N8N_SHARED_SECRET, PUBLIC_API_URL)");
    const b=await read(q),a=(await pool.query("select graph_json from graph_versions where status='active'")).rows[0];if(!a)throw fail(409,"belum ada versi aktif");
    const v=core.validateRun(a.graph_json,b.stage,b.input);if(v.err)throw fail(422,v.err);
    const t=core.newToken(),r=(await pool.query("insert into runs(stage,graph_version,input,requested_by,token_hash,deadline) values($1,$2,$3,$4,$5,now()+($6||' seconds')::interval) returning id,stage,input",[b.stage,a.graph_json.graph_version,b.input||{},u,t.hash,String(v.deadline_s)])).rows[0];
    await aud(pool,u,"run",null,{run:r.id,stage:r.stage});
    const d=core.buildDispatch({...r,token:t.token},a.graph_json,{n8n:E.N8N_BASE_URL,secret:E.N8N_SHARED_SECRET,pub:E.PUBLIC_API_URL});
    try{const x=await fetch(d.url,{method:"POST",headers:d.headers,body:d.body,signal:AbortSignal.timeout(10000)});if(!x.ok)throw new Error("n8n HTTP "+x.status)}
    catch(e){await pool.query("update runs set status='failed',error=$2,finished_at=now() where id=$1 and status='running'",[r.id,e.message]);await aud(pool,u,"run_dispatch_failed",null,{run:r.id});throw fail(502,"gagal memanggil n8n: "+e.message)}
    return send(s,202,{id:r.id,status:"running"})}
  throw fail(404,"rute tidak ada");
}
if(require.main===module&&process.env.AUTH_STUB!=="1"&&(process.env.JWT_SECRET||"").length<32){console.error("JWT_SECRET (min 32 karakter) wajib diisi.");process.exit(1)}
if(require.main===module)http.createServer((q,s)=>q.method==="OPTIONS"?(s.writeHead(204,CORS),s.end()):handle(q,s).catch(e=>send(s,e.code_||(e.code==="23505"?409:500),{error:e.message}))).listen(process.env.PORT||8080,()=>console.log("control-plane API :"+(process.env.PORT||8080)));
