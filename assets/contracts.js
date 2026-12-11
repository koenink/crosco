/* Validator kontrak slot (subset skema: tipe + field wajib/opsional). Zero-AI. */
(function(){
const T=(v,t)=>t==="array"?Array.isArray(v):t==="number"?typeof v==="number":t==="string"?typeof v==="string":typeof v===t;
function validate(spec,obj){
  if(!obj||typeof obj!=="object"||Array.isArray(obj))return["Respons harus objek JSON"];
  const e=[];
  Object.keys(spec).forEach(k=>{const opt=k[0]==="?",f=opt?k.slice(1):k;
    if(!(f in obj)){if(!opt)e.push("Field wajib hilang: "+f);return}
    if(!T(obj[f],spec[k]))e.push("Field "+f+" harus "+spec[k]);});
  return e;
}
const io=(slot,dir,obj)=>validate(SLOTS[slot].io[dir],obj);
window.Contracts={validate,io};
})();
