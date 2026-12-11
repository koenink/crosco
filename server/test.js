const core=require("./core"),assert=require("assert");
require("../graph/embedded.js");const G=GRAPHS,g=G["1.2.0"];
assert.deepStrictEqual(core.validateGraph(g),[]);
const bad=JSON.parse(JSON.stringify(g));bad.nodes[2].subNodes.find(x=>x.id==="tts").provider="claude";assert(core.validateGraph(bad).length);   // slot rule vs provider (llm vs tts)
const bad2=JSON.parse(JSON.stringify(g));bad2.edges[0].to="zzz";assert(core.validateGraph(bad2).length);
const pl=Blueprint.plan(G["1.1.0"],g);assert.strictEqual(pl.suggested_bump,"minor");
assert.strictEqual(core.checkBump("1.1.0","1.2.0",pl),null);assert(core.checkBump("1.1.0","1.1.1",pl));assert(core.checkBump("1.2.0","1.1.0",pl));
assert(core.checkBump("1.2.0","1.2.1",Blueprint.plan(g,g)));
const A="a",B="b",C="c",D="d";
assert(core.activationCheck(A,[{user_id:B,decision:"approve"}]));
assert(core.activationCheck(A,[{user_id:A,decision:"approve"},{user_id:B,decision:"approve"}]));
assert.strictEqual(core.activationCheck(A,[{user_id:B,decision:"approve"},{user_id:C,decision:"approve"}]),null);
assert(core.activationCheck(A,[{user_id:B,decision:"approve"},{user_id:C,decision:"reject"}]));
assert.strictEqual(core.hash(g),core.hash(JSON.parse(JSON.stringify(g))));
console.log("semua tes lolos");
require("../assets/codegen.js");
const ra=GRAPHS["1.2.0"];
assert(core.validateRun(ra,"zzz",{}).err);assert(core.validateRun(ra,"planner",{}).err);
assert(core.validateRun(ra,"planner",[1]).err);const fx=n=>JSON.parse(require("fs").readFileSync(__dirname+"/../schemas/fixtures/"+n+".json")).valid;
assert.ok(core.validateRun(ra,"planner",fx("research_brief.v2")).node);assert(core.validateRun(ra,"planner",{brief:{a:1}}).err);
assert.ok(core.validateRun(ra,"research",undefined).node);                    // research: input opsional (edge balik)
assert.strictEqual(core.validateRun(ra,"qc",fx("draft_bundle.v1")).deadline_s,120);
const tk=core.newToken();assert(core.tokenOk(tk.token,tk.hash));assert(!core.tokenOk("salah",tk.hash));assert(!core.tokenOk(null,tk.hash));
const d=core.buildDispatch({id:"r1",stage:"planner",input:{a:1},token:tk.token},ra,{n8n:"http://n8n:5678/",secret:"s",pub:"http://api/"});
assert.strictEqual(d.url,"http://n8n:5678/webhook/cf/planner");assert.strictEqual(JSON.parse(d.body).callback_url,"http://api/runs/r1/callback");
const wf=Codegen.stage(ra,ra.nodes[1]);assert.strictEqual(wf.nodes[0].parameters.authentication,"headerAuth");
assert.strictEqual(wf.nodes[wf.nodes.length-1].name,"Report to control plane");assert.strictEqual(Codegen.all(ra).reduce((a,w)=>a+Codegen.violations(w),0),0);
console.log("tes run lolos");
