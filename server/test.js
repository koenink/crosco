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
