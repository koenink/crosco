/* Seed sekali: memuat graph/v*.json ke DB (versi terakhir = active). Menolak bila DB sudah berisi. */
const {Pool}=require("pg"),core=require("./core"),fs=require("fs"),path=require("path");
const rd=f=>JSON.parse(fs.readFileSync(path.join(__dirname,"..",f)));
(async()=>{
  const pool=new Pool({connectionString:process.env.DATABASE_URL}),SYS="00000000-0000-0000-0000-000000000001",vs=rd("graph/versions.json").map(v=>v.semver),c=await pool.connect();
  try{await c.query("begin");
    if((await c.query("select 1 from graph_versions limit 1")).rowCount)throw new Error("DB sudah berisi versi — seed dibatalkan");
    let prev=null,pg=null;
    for(const [i,v] of vs.entries()){const g=rd("graph/v"+v+".json"),last=i===vs.length-1;
      const id=(await c.query("insert into graph_versions(semver,status,graph_json,graph_hash,parent_id,changelog,created_by,activated_at) values($1,$2,$3,$4,$5,$6,$7,now()) returning id",[v,last?"active":"deprecated",g,core.hash(g),prev,g.changelog,SYS])).rows[0].id;
      if(prev){const d=GraphDiff.diff(pg,g),p=Blueprint.plan(pg,g);
        await c.query("insert into graph_diffs(from_version,to_version,diff_json,breaking) values($1,$2,$3,$4)",[prev,id,d,d.breaking]);
        await c.query("insert into graph_migrations(from_version,to_version,steps,applied_at) values($1,$2,$3,now())",[prev,id,JSON.stringify(p.steps)])}
      prev=id;pg=g}
    await c.query("insert into audit_log(actor,action,detail) values($1,'seed',$2)",[SYS,{versions:vs}]);await c.query("commit");console.log("seed OK:",vs.join(", "));
  }catch(e){await c.query("rollback");console.error(e.message);process.exitCode=1}finally{c.release();await pool.end()}
})();
