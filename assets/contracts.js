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
/* Subset JSON Schema: type, enum, required, properties, additionalProperties, items, minLength, minItems, minimum, maximum. */
function chk(s,v,p,e){
  const ty=s.type;
  if(ty){const ok=ty==="integer"?Number.isInteger(v):ty==="array"?Array.isArray(v):ty==="object"?!!v&&typeof v==="object"&&!Array.isArray(v):ty==="null"?v===null:typeof v===ty;if(!ok){e.push(p+": harus "+ty);return}}
  if(s.enum&&!s.enum.includes(v))e.push(p+": harus salah satu dari "+s.enum.join("|"));
  if(typeof v==="string"&&s.minLength&&v.length<s.minLength)e.push(p+": minimal "+s.minLength+" karakter");
  if(typeof v==="number"){if(s.minimum!==undefined&&v<s.minimum)e.push(p+": minimal "+s.minimum);if(s.maximum!==undefined&&v>s.maximum)e.push(p+": maksimal "+s.maximum)}
  if(Array.isArray(v)){if(s.minItems&&v.length<s.minItems)e.push(p+": minimal "+s.minItems+" item");if(s.items)v.forEach((x,i)=>chk(s.items,x,p+"["+i+"]",e))}
  else if(ty==="object"){(s.required||[]).forEach(k=>{if(!(k in v))e.push(p+": wajib ada "+k)});const pr=s.properties||{};
    Object.keys(v).forEach(k=>{if(pr[k])chk(pr[k],v[k],p+"."+k,e);else if(s.additionalProperties===false)e.push(p+": properti tak dikenal "+k)})}
}
const schema=(s,v)=>{const e=[];chk(s,v,"$",e);return e};
/* Breaking = data valid skema lama tak lagi valid, atau properti yang dibaca konsumen hilang. */
function compat(o,n,p="$"){
  const r=[];if(o.type!==n.type){r.push(p+": tipe berubah "+o.type+"→"+n.type);return r}
  if(o.enum&&n.enum)o.enum.filter(x=>!n.enum.includes(x)).forEach(x=>r.push(p+": nilai enum dihapus "+x));else if(!o.enum&&n.enum)r.push(p+": enum baru membatasi nilai");
  if(o.type==="object"){const op=o.properties||{},np=n.properties||{},or=o.required||[];
    (n.required||[]).filter(k=>!or.includes(k)).forEach(k=>r.push(p+": wajib baru "+k));
    Object.keys(op).forEach(k=>{if(!np[k])r.push(p+": properti dihapus "+k);else r.push(...compat(op[k],np[k],p+"."+k))});
    if(o.additionalProperties!==false&&n.additionalProperties===false)r.push(p+": additionalProperties jadi false")}
  if(o.type==="array"&&o.items&&n.items)r.push(...compat(o.items,n.items,p+"[]"));
  return r;
}
window.Contracts={validate,io,schema,compat};
})();
