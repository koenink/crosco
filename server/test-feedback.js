const mx=require("./metrics"),auth=require("./auth"),core=require("./core"),assert=require("assert");
const row=(id,pl,imp,l,c,t)=>({post_id:id,platform:pl,collected_at:t||"2026-12-01T00:00:00Z",metrics:{impressions:imp,likes:l,comments:c}});
assert.strictEqual(mx.rate({impressions:100,likes:5,comments:3,shares:2}),0.1);assert.strictEqual(mx.rate({impressions:0,likes:5,comments:0}),0);
const lp=mx.latestPerPost([row("a","x",100,1,0,"2026-12-01T00:00:00Z"),row("a","x",200,9,0,"2026-12-03T00:00:00Z"),row("b","x",50,1,0)]);
assert.strictEqual(lp.length,2);assert.strictEqual(lp.find(r=>r.post_id==="a").metrics.impressions,200);
const rows=[row("p1","x",1000,50,0),row("p2","x",1000,52,0),row("p3","x",1000,48,0),row("p4","x",1000,51,0),row("p5","x",1000,400,0),row("t1","tiktok",100,5,0)];
const ag=mx.aggregate(rows);assert.strictEqual(ag.platforms.x.posts,5);assert.strictEqual(ag.platforms.tiktok.er,0.05);
assert.deepStrictEqual(ag.outliers.map(o=>[o.post_id,o.kind]),[["p5","high"]]);assert(!ag.outliers.some(o=>o.platform==="tiktok"));   // <4 post: tanpa outlier
assert.strictEqual(mx.toVector([1,2.5,-3]),"[1,2.5,-3]");
const ok={statement:"Hook pertanyaan unggul",confidence:0.7,post_ids:["a"]};
assert.deepStrictEqual(mx.validateMemory(ok),[]);
assert(mx.validateMemory({...ok,confidence:2}).length&&mx.validateMemory({...ok,statement:""}).length&&mx.validateMemory({...ok,embedding:[1,2]}).length&&mx.validateMemory({...ok,embedding:[1,NaN],embedding_model:"m"}).length);
assert.deepStrictEqual(mx.validateMemory({...ok,embedding:[0.1,0.2],embedding_model:"bge-m3"}),[]);
const fb=core.buildFeedbackBrief([{statement:"H1",evidence:"e",confidence:0.6,post_ids:["a","b"]},{statement:"H2",evidence:"",confidence:0.9,post_ids:["b"]}]);
assert.deepStrictEqual(fb.errors,[]);assert.deepStrictEqual(fb.brief.based_on_posts,["a","b"]);assert.strictEqual(core.buildFeedbackBrief([]).brief,null);
assert(core.buildFeedbackBrief([{statement:"H",confidence:5,post_ids:[]}]).errors.length);
assert(core.validateAgainst("schemas/post_metrics.v1.json",{post_id:"x"}).length);
assert(auth.can(["operator"],"ingest_metrics")&&!auth.can(["author"],"ingest_metrics")&&auth.can(["reviewer"],"promote")&&!auth.can(["operator"],"promote")&&auth.can(["admin"],"flags")&&!auth.can(["reviewer"],"flags"));
console.log("tes feedback lolos");
