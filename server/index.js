/* API tipis control plane. Auth = STUB header (ganti Better Auth + RBAC). Tidak memanggil LLM/platform API. */
const http=require("http"),{Pool}=require("pg"),core=require("./core");
const pool=new Pool({connectionString:process.env.DATABASE_URL}),U=/^[0-9a-f-]{36}$/i;
const CORS={"access-control-allow-origin":process.env.ALLOW_ORIGIN||"*","access-control-allow-headers":"content-type,x-user-id,x-role","access-control-allow-methods":"GET,POST,OPTIONS"};
const send=(r,c,o)=>{r.writeHead(c,{"content-type":"application/json",...CORS});r.end(JSON.stringify(o))};
const read=q=>new Promise((ok,no)=>{let d="";q.on("data",c=>d+=c);q.on("end",()=>{try{ok(d?JSON.parse(d):{})}catch(e){no(e)}})});
const fail=(c,m)=>Object.assign(new Error(m),{code_:c});
const ROLES={create:["author","admin"],approve:["reviewer","admin"],activate:["admin"],rollback:["admin"]};
const aud=(c,u,a,v,d)=>c.query("insert into audit_log(actor,action,version_id,detail) values($1,$2,$3,$4)",[u,a,v,d||{}]);
async function tx(f){const c=await pool.connect();try{await c.query("begin");const r=await f(c);await c.query("commit");return r}catch(e){await c.query("rollback");throw e}finally{c.release()}}
async function handle(q,s){
  const url=new URL(q.url,"http://x"),p=url.pathname.split("/").filter(Boolean),m=q.method,u=q.headers["x-user-id"],role=q.headers["x-role"];
  const need=a=>{if(!U.test(u||"")||!ROLES[a].includes(role))throw fail(403,"peran "+role+" tidak boleh "+a)};
  if(m==="GET"&&p[0]==="versions"&&!p[1]){const r=await pool.query("select id,semver,status,graph_hash,changelog,created_at,activated_at from graph_versions order by created_at");return send(s,200,r.rows)}
  if(m==="GET"&&p[0]==="active"){const r=await pool.query("select * from graph_versions where status='active'");return r.rows[0]?send(s,200,r.rows[0]):send(s,404,{error:"belum ada versi aktif"})}
  if(m==="GET"&&p[0]==="versions"){const r=await pool.query("select * from graph_versions where id=$1",[p[1]]);if(!r.rows[0])throw fail(404,"tidak ada");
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
  throw fail(404,"rute tidak ada");
}
if(require.main===module)http.createServer((q,s)=>q.method==="OPTIONS"?(s.writeHead(204,CORS),s.end()):handle(q,s).catch(e=>send(s,e.code_||(e.code==="23505"?409:500),{error:e.message}))).listen(process.env.PORT||8080,()=>console.log("control-plane API :"+(process.env.PORT||8080)));
