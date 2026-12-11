/* Validasi provider — kode murni, zero-AI. */
(function(){
const get=id=>PROVIDERS.find(p=>p.id===id);
const forSlot=s=>PROVIDERS.filter(p=>p.slot===s&&p.ai===SLOTS[s].ai);
function check(slot,pid){const p=get(pid),s=SLOTS[slot];
  if(!s)return"Slot tidak dikenal";if(!p)return"Provider tidak ada";
  if(p.slot!==slot)return"Provider ini untuk slot "+p.slot;
  if(p.ai!==s.ai)return"Slot non-AI menolak provider AI";
  return null}
function register(m){
  if(!/^[a-z0-9-]{2,30}$/.test(m.id||""))return"ID: huruf kecil, angka, tanda minus (2–30)";
  if(get(m.id))return"ID sudah dipakai";
  if(!SLOTS[m.slot])return"Pilih slot";
  if(!/^[A-Z][A-Z0-9_]*$/.test(m.env||""))return"Nama env: HURUF_BESAR_UNDERSCORE";
  if(!(m.label||"").trim())return"Label wajib diisi";
  let smp;try{smp=JSON.parse(m.sample||"")}catch(e){return"Contoh respons bukan JSON valid"}
  const ce=Contracts.io(m.slot,"out",smp);if(ce.length)return"Uji kontrak gagal: "+ce[0];
  const p={contract_test:"passed",id:m.id,slot:m.slot,label:m.label.trim(),ai:SLOTS[m.slot].ai,open_source:!!m.oss,custom:true,status:"pending-review",n8n:{type:"n8n-nodes-base.httpRequest",params:{url:"={{$env."+m.env+"}}"}},requires:{env:[m.env]}};
  PROVIDERS.push(p);return null}
window.Providers={get,forSlot,check,register};
})();
