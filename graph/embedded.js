/* Data graf runtime (offline). Tiap versi immutable; versi baru = entri baru. */
(function(){
const S=(id,label,icon,ai)=>({id,label,icon,ai});
const N=(id,label,icon,x,y,w,dep,subs,req,gr)=>({id,type:"stage",label,icon,version:"1.0.0",position:{x,y},defaultEnabled:true,defaultWeight:w,dependsOn:dep,requirements:req,guardrails:gr,subNodes:subs});
const R=(env,models,integrations)=>({env,models:models||[],integrations:integrations||[]});
const G=t=>({timeout_s:t,retry:{max:3,wait_ms:2000}});
const E=(a,b,name,schema,dir,cond)=>({id:a+"→"+b,from:a,to:b,direction:dir||"forward",contract:{name,schema_ref:"schemas/"+schema},condition:cond||{type:"always"}});
const v1={graph_version:"1.0.0",status:"deprecated",changelog:"Rilis awal: 7 stage, 7 edge.",
nodes:[
N("research","Research","🔬",40,40,60,[],[S("ingest","Ingest","🌐",false),S("dedup","Dedup semantik","🧬",true),S("synth","Sintesis brief","✍️",true),S("cite","Citation check","✓",false)],R(["SOURCES_API"],[{role:"embedding",name:"text-embedding-3-small"},{role:"synthesis",name:"claude-sonnet-4.5"}],["http"]),G(180)),
N("planner","Planner","🧭",300,40,null,["research"],[S("angle","Angle & struktur","✍️",true),S("plan","Production plan","✍️",true),S("schema","Validasi skema","✓",false)],R([],[{role:"planner",name:"claude-sonnet-4.5"}]),G(120)),
N("production","Production","🏭",560,40,null,["planner"],[S("router","Router deliverable","🔀",false),S("text","Teks","✍️",true),S("tts","TTS","🔊",true),S("render","Rendering FFmpeg","⚙",false)],R(["TTS_API_KEY","S3_BUCKET"],[{role:"text",name:"claude-sonnet-4.5"}],["s3","tts"]),G(300)),
N("qc","QC Gate","🛡",820,40,null,["production"],[S("rules","Rule check","📏",false),S("review","LLM review","✍️",true),S("decide","Keputusan skor","✓",false)],R([],[{role:"review",name:"claude-sonnet-4.5"}]),G(90)),
N("human","Human Gate","🙋",820,230,null,["qc"],[S("wait","Menunggu sign-off","⏸",false)],R([]),G(86400)),
N("publish","Publish","📤",560,230,null,["qc"],[S("fmt","Format per platform","⚙",false),S("post","Kirim ke Postiz","📤",false)],R(["POSTIZ_URL","POSTIZ_TOKEN"],[],["postiz"]),G(60)),
N("feedback","Feedback","🔁",300,230,null,["publish"],[S("agg","Agregasi metrik","📊",false),S("pattern","Analisis pola","✍️",true),S("brief","Feedback brief","✍️",true)],R(["PG_URL"],[{role:"analysis",name:"claude-sonnet-4.5"}],["postgres"]),G(240))],
edges:[E("research","planner","brief.json","research_brief.v2.json"),E("planner","production","production_plan.json","production_plan.v1.json"),E("production","qc","draft_bundle.json","draft_bundle.v1.json"),E("qc","human","approved_bundle.json","approved_bundle.v1.json"),E("human","publish","approved_bundle.json","approved_bundle.v1.json"),E("publish","feedback","post_metrics.json","post_metrics.v1.json"),E("feedback","research","feedback_brief.json","feedback_brief.v2.json","back")],
policies:{stage_order:["research","planner","production","qc","human","publish","feedback"],total_weight:100}};
const v2=JSON.parse(JSON.stringify(v1));
v2.graph_version="1.1.0";v2.status="active";v2.changelog="Feedback loop bisa di-disable via flag; sub-node compositing; timeout production naik.";
const prod=v2.nodes[2];prod.version="1.1.0";prod.subNodes.push(S("compose","Asset compositing","⚙",false));prod.guardrails.timeout_s=420;
v2.nodes[0].version="1.1.0";v2.nodes[0].requirements.env.push("FEEDBACK_BRIEF_ENABLED");
v2.edges[6].condition={type:"if_flag",flag:"feedback_loop_enabled"};
const v3=JSON.parse(JSON.stringify(v2));v2.status="deprecated";
v3.graph_version="1.2.0";v3.status="active";v3.changelog="Slot provider: sub-node AI/IO bisa diganti (OSS/lokal/custom) tanpa ubah topologi.";
const SL={ingest:["ingest","http-fetch"],dedup:["embedding","openai-embed"],synth:["llm","claude"],text:["llm","claude"],tts:["tts","elevenlabs"],render:["render","ffmpeg"],angle:["llm","claude"],plan:["llm","claude"],review:["llm","claude"],pattern:["llm","claude"],brief:["llm","claude"]};
v3.nodes.forEach(n=>{let c=0;n.subNodes.forEach(s=>{const m=SL[s.id];if(m){s.slot=m[0];s.provider=m[1];c=1}});if(c)n.version="1.2.0"});
window.GRAPHS={"1.0.0":v1,"1.1.0":v2,"1.2.0":v3};
})();
