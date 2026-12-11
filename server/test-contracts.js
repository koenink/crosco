const fs=require("fs"),path=require("path"),assert=require("assert"),core=require("./core");
require("../graph/embedded.js");
const rd=f=>JSON.parse(fs.readFileSync(path.join(__dirname,"..",f))),C=Contracts;
/* validator */
const S={type:"object",required:["a"],properties:{a:{type:"integer",minimum:1},b:{type:"string",enum:["x","y"]}},additionalProperties:false};
assert.deepStrictEqual(C.schema(S,{a:1}),[]);assert(C.schema(S,{a:0}).length&&C.schema(S,{a:1.5}).length&&C.schema(S,{a:1,b:"z"}).length&&C.schema(S,{a:1,c:1}).length&&C.schema(S,[]).length&&C.schema(S,null).length);
/* fixture tiap kontrak di graf aktif */
const g=GRAPHS["1.2.0"],refs=[...new Set(g.edges.map(e=>e.contract.schema_ref))];
for(const ref of refs){const n=path.basename(ref,".json"),s=rd(ref),f=rd("schemas/fixtures/"+n+".json");
  assert.deepStrictEqual(C.schema(s,f.valid),[],n+" valid harus lolos");
  f.invalid.forEach(i=>{const e=C.schema(s,i.value);assert(e.some(x=>x.includes(i.expect)),n+" invalid harus gagal dengan: "+i.expect+" (dapat "+JSON.stringify(e)+")")});
  assert.deepStrictEqual(C.compat(s,s),[],n+" kompatibel dengan dirinya")}
/* embedded.js sinkron dengan file skema */
global.window=global;require("../schemas/embedded.js");
refs.forEach(r=>assert.deepStrictEqual(SCHEMAS[r],rd(r),r+" embedded.js usang — jalankan npm run embed"));
/* compat */
const o=rd("schemas/production_plan.v1.json"),cp=()=>JSON.parse(JSON.stringify(o));
let n=cp();n.required.push("owner");n.properties.owner={type:"string"};assert(C.compat(o,n).some(x=>x.includes("wajib baru")));
n=cp();delete n.properties.angle;assert(C.compat(o,n).some(x=>x.includes("properti dihapus")));
n=cp();n.properties.angle.type="number";assert(C.compat(o,n).some(x=>x.includes("tipe berubah")));
n=cp();n.properties.items.items.properties.platform.enum=["x"];assert(C.compat(o,n).some(x=>x.includes("enum dihapus")));
n=cp();n.properties.catatan={type:"string"};assert.deepStrictEqual(C.compat(o,n),[]);   // tambah opsional = aditif
/* payload di edge */
assert.deepStrictEqual(core.checkPayload(g,"planner","out",rd("schemas/fixtures/production_plan.v1.json").valid),[]);
assert(core.checkPayload(g,"planner","out",{id:"x"}).length);
assert(core.checkPayload(g,"research","inback",{hypotheses:[]}).length);
assert.deepStrictEqual(core.validateGraph(g),[]);
const bad=JSON.parse(JSON.stringify(g));bad.edges[0].contract.schema_ref="schemas/tidak_ada.v1.json";assert(core.validateGraph(bad).length);
console.log("tes kontrak lolos ("+refs.length+" skema)");
