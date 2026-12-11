/* Klien API control plane. Auth = stub header (dev). Tidak memanggil LLM/platform API. */
(function(){
const cfg={base:"",user:"",role:"author"};
const load=()=>{try{Object.assign(cfg,JSON.parse(localStorage.getItem("cf_api")||"{}"))}catch(e){}};
const save=()=>{try{localStorage.setItem("cf_api",JSON.stringify(cfg))}catch(e){}};
async function call(m,p,b){
  if(!cfg.base)throw new Error("URL API belum diisi");
  const r=await fetch(cfg.base.replace(/\/+$/,"")+p,{method:m,headers:{"content-type":"application/json","x-user-id":cfg.user,"x-role":cfg.role},body:b?JSON.stringify(b):undefined});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(j.error||("HTTP "+r.status));return j;
}
window.Api={cfg,load,save,
  list:()=>call("GET","/versions"),get:id=>call("GET","/versions/"+id),create:g=>call("POST","/versions",{graph:g}),
  approve:(id,d)=>call("POST","/versions/"+id+"/approve",{decision:d}),activate:id=>call("POST","/versions/"+id+"/activate",{}),rollback:id=>call("POST","/versions/"+id+"/rollback",{}),
  run:(stage,input)=>call("POST","/runs",{stage,input}),runs:stage=>call("GET","/runs?stage="+encodeURIComponent(stage))};
})();
