const http=require("http"),assert=require("assert"),core=require("./core"),sim=require("../scripts/n8n-sim");
const listen=s=>new Promise(r=>s.listen(0,"127.0.0.1",()=>r(s.address().port))),sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const got=[];const api=http.createServer((q,s)=>{let d="";q.on("data",c=>d+=c);q.on("end",()=>{got.push({tok:q.headers["x-run-token"],body:JSON.parse(d)});s.writeHead(200);s.end("{}")})});
  const ap=await listen(api);
  const post=(port,stage,secret,body)=>fetch("http://127.0.0.1:"+port+"/webhook/cf/"+stage,{method:"POST",headers:{"content-type":"application/json","x-cf-secret":secret},body:JSON.stringify({run_id:"r1",stage,callback_url:"http://127.0.0.1:"+ap+"/runs/r1/callback",run_token:"tok",...body})});
  const ok=sim.build({secret:"s",delay:10}),op=await listen(ok);
  assert.strictEqual((await post(op,"planner","salah")).status,403);
  assert.strictEqual((await post(op,"planner","s",{stage:"qc"})).status,400);
  assert.strictEqual((await post(op,"planner","s")).status,200);await sleep(150);
  assert.strictEqual(got[0].tok,"tok");assert.strictEqual(got[0].body.status,"succeeded");
  assert.deepStrictEqual(core.validateAgainst("schemas/production_plan.v1.json",got[0].body.output),[]);
  const bad=sim.build({secret:"s",delay:10,bad:["planner"]}),bp=await listen(bad);await post(bp,"planner","s");await sleep(150);
  assert(core.validateAgainst("schemas/production_plan.v1.json",got[1].body.output).length>0);          // output melanggar kontrak
  const fl=sim.build({secret:"s",delay:10,fail:["planner"]}),fp=await listen(fl);await post(fp,"planner","s");await sleep(150);
  assert.strictEqual(got[2].body.status,"failed");
  for(const s of [api,ok,bad,fl])s.close();console.log("tes sim lolos");
})().catch(e=>{console.error(e);process.exit(1)});
