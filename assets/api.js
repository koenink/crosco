/* Klien API control plane. Token sesi di sessionStorage (hilang saat tab ditutup). */
(function(){
const cfg={base:"",email:"",token:"",roles:[]};
const load=()=>{try{Object.assign(cfg,JSON.parse(localStorage.getItem("cf_api")||"{}"));Object.assign(cfg,JSON.parse(sessionStorage.getItem("cf_tok")||"{}"))}catch(e){}};
const save=()=>{try{localStorage.setItem("cf_api",JSON.stringify({base:cfg.base,email:cfg.email}));sessionStorage.setItem("cf_tok",JSON.stringify({token:cfg.token,roles:cfg.roles}))}catch(e){}};
async function call(m,p,b){
  if(!cfg.base)throw new Error("URL API belum diisi");
  const h={"content-type":"application/json"};if(cfg.token)h.authorization="Bearer "+cfg.token;
  const r=await fetch(cfg.base.replace(/\/+$/,"")+p,{method:m,headers:h,body:b?JSON.stringify(b):undefined});
  const j=await r.json().catch(()=>({}));
  if(r.status===401&&cfg.token){cfg.token="";cfg.roles=[];save()}
  if(!r.ok)throw new Error(j.error||("HTTP "+r.status));return j;
}
async function login(email,password){const j=await call("POST","/auth/login",{email,password});cfg.token=j.token;cfg.roles=j.roles;cfg.email=j.email;save();return j}
const logout=()=>{cfg.token="";cfg.roles=[];save()};
window.Api={cfg,load,save,login,logout,
  list:()=>call("GET","/versions"),get:id=>call("GET","/versions/"+id),create:g=>call("POST","/versions",{graph:g}),
  approve:(id,d)=>call("POST","/versions/"+id+"/approve",{decision:d}),activate:id=>call("POST","/versions/"+id+"/activate",{}),rollback:id=>call("POST","/versions/"+id+"/rollback",{}),
  run:(stage,input)=>call("POST","/runs",{stage,input}),runs:stage=>call("GET","/runs?stage="+encodeURIComponent(stage)),
  brief:()=>call("GET","/feedback/brief"),summary:()=>call("GET","/metrics/summary"),memory:s=>call("GET","/memory?status="+s),
  decide:(id,d)=>call("POST","/memory/"+id+"/decide",{decision:d}),flag:v=>call("PUT","/flags/feedback_loop_enabled",{value:v})};
})();
