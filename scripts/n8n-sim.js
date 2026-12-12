/* Simulator n8n untuk dev/e2e: meniru protokol webhook + callback (BUKAN pengganti n8n nyata).
   Env: N8N_SHARED_SECRET, PORT, SIM_DELAY_MS, SIM_FAIL=stage,..  SIM_BAD=stage,.. (output sengaja melanggar kontrak) */
global.window=global;
const http=require("http"),fs=require("fs"),path=require("path");
require("../graph/embedded.js");
const R=f=>JSON.parse(fs.readFileSync(path.join(__dirname,"..",f),"utf8"));
const ks=Object.keys(GRAPHS).sort(),G=GRAPHS[ks[ks.length-1]];
function outputFor(stage,bad){const e=G.edges.find(x=>x.from===stage);if(!e)return{};const f=R("schemas/fixtures/"+path.basename(e.contract.schema_ref));return bad?f.invalid[0].value:f.valid}
function build(o={}){
  const secret=o.secret??process.env.N8N_SHARED_SECRET??"",delay=o.delay??+(process.env.SIM_DELAY_MS||300),list=v=>String(v||"").split(",").filter(Boolean),fail=o.fail||list(process.env.SIM_FAIL),bad=o.bad||list(process.env.SIM_BAD);
  return http.createServer((q,s)=>{
    const m=/^\/webhook\/cf\/([a-z]+)$/.exec(q.url||"");
    if(q.method!=="POST"||!m){s.writeHead(404);return s.end()}
    if(!secret||q.headers["x-cf-secret"]!==secret){s.writeHead(403);return s.end("secret salah")}
    let d="";q.on("data",c=>d+=c);q.on("end",()=>{
      let b;try{b=JSON.parse(d)}catch(e){s.writeHead(400);return s.end()}
      if(b.stage!==m[1]){s.writeHead(400);return s.end("stage tidak cocok")}
      s.writeHead(200,{"content-type":"application/json"});s.end(JSON.stringify({accepted:true}));
      setTimeout(()=>{const pl=fail.includes(b.stage)?{status:"failed",error:"simulasi gagal"}:{status:"succeeded",output:outputFor(b.stage,bad.includes(b.stage))};
        fetch(b.callback_url,{method:"POST",headers:{"content-type":"application/json","x-run-token":b.run_token},body:JSON.stringify(pl)}).catch(e=>console.error("callback gagal:",e.message))},delay);
    });
  });
}
module.exports={build,outputFor};
if(require.main===module){const p=process.env.PORT||5678;build().listen(p,()=>console.log("n8n-sim :"+p))}
