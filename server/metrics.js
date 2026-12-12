/* Agregasi metrik & utilitas memori — kode murni (non-AI). */
const interactions=m=>(m.likes||0)+(m.comments||0)+(m.shares||0);
const rate=m=>m.impressions>0?interactions(m)/m.impressions:0;
function latestPerPost(rows){const m={};rows.forEach(r=>{const o=m[r.post_id];if(!o||Date.parse(r.collected_at)>Date.parse(o.collected_at))m[r.post_id]=r});return Object.values(m)}
function quantile(a,q){const s=[...a].sort((x,y)=>x-y),p=(s.length-1)*q,lo=Math.floor(p),hi=Math.ceil(p);return s[lo]+(s[hi]-s[lo])*(p-lo)}
function aggregate(rows){
  const by={},platforms={},outliers=[];
  latestPerPost(rows).forEach(r=>{(by[r.platform]=by[r.platform]||[]).push(r)});
  Object.keys(by).forEach(pl=>{const l=by[pl],imp=l.reduce((a,r)=>a+r.metrics.impressions,0),it=l.reduce((a,r)=>a+interactions(r.metrics),0);
    platforms[pl]={posts:l.length,impressions:imp,interactions:it,er:imp?it/imp:0};
    if(l.length>=4){const rs=l.map(r=>rate(r.metrics)),q1=quantile(rs,.25),q3=quantile(rs,.75),i=q3-q1;
      l.forEach(r=>{const x=rate(r.metrics);if(x>q3+1.5*i)outliers.push({post_id:r.post_id,platform:pl,rate:x,kind:"high"});else if(x<q1-1.5*i)outliers.push({post_id:r.post_id,platform:pl,rate:x,kind:"low"})})}});
  return{platforms,outliers};
}
const toVector=a=>"["+a.join(",")+"]";
function validateMemory(b){
  const e=[],str=(v,min,max)=>typeof v==="string"&&v.length>=min&&v.length<=max;
  if(!b||typeof b!=="object")return["body harus objek"];
  if(!str(b.statement,1,500))e.push("statement 1–500 karakter");
  if(b.evidence!==undefined&&!str(b.evidence,0,2000))e.push("evidence maksimal 2000 karakter");
  if(typeof b.confidence!=="number"||b.confidence<0||b.confidence>1)e.push("confidence angka 0–1");
  if(b.post_ids!==undefined&&(!Array.isArray(b.post_ids)||b.post_ids.length>50||b.post_ids.some(x=>!str(x,1,100))))e.push("post_ids: array maks 50 string");
  if(b.embedding!==undefined){
    if(!Array.isArray(b.embedding)||b.embedding.length<2||b.embedding.length>4096||b.embedding.some(x=>typeof x!=="number"||!isFinite(x)))e.push("embedding: array 2–4096 angka");
    if(!/^[\w.:-]{1,60}$/.test(b.embedding_model||""))e.push("embedding_model wajib bila ada embedding");}
  return e;
}
module.exports={rate,latestPerPost,aggregate,toVector,validateMemory};
