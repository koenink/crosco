/* Registry provider — slot + manifest. Provider baru = entri baru via PR (status approved setelah review). */
(function(){
const H="n8n-nodes-base.httpRequest",C="n8n-nodes-base.code",L="@n8n/n8n-nodes-langchain.chainLlm",EM="@n8n/n8n-nodes-langchain.embeddingsOpenAi";
const P=(id,slot,label,ai,type,params,env,oss)=>({id,slot,label,ai,open_source:!!oss,custom:false,status:"approved",n8n:{type,params:params||{}},requires:{env:env||[]}});
window.SLOTS={
ingest:{ai:false,label:"Ingest",io:{in:{url:"string"},out:{items:"array"}}},
embedding:{ai:true,label:"Embedding",io:{in:{texts:"array"},out:{vectors:"array"}}},
llm:{ai:true,label:"LLM teks",io:{in:{prompt:"string","?system":"string"},out:{text:"string"}}},
tts:{ai:true,label:"Text-to-speech",io:{in:{text:"string","?voice":"string"},out:{audio_url:"string",duration_s:"number"}}},
render:{ai:false,label:"Rendering",io:{in:{assets:"array"},out:{video_url:"string"}}}};
window.PROVIDERS=[
P("http-fetch","ingest","HTTP fetch",false,H,{url:"={{$env.SOURCES_URL}}"},["SOURCES_URL"],true),
P("rss-reader","ingest","RSS reader",false,"n8n-nodes-base.rssFeedRead",{},[],true),
P("openai-embed","embedding","OpenAI embedding",true,EM,{model:"text-embedding-3-small"},["OPENAI_API_KEY"]),
P("bge-m3","embedding","BGE-M3 (lokal)",true,H,{url:"={{$env.EMBED_URL}}"},["EMBED_URL"],true),
P("claude","llm","Claude",true,L,{model:"claude-sonnet-4.5"},["ANTHROPIC_API_KEY"]),
P("ollama","llm","Ollama (lokal)",true,L,{model:"llama3.1"},["OLLAMA_URL"],true),
P("elevenlabs","tts","ElevenLabs",true,H,{url:"={{$env.ELEVENLABS_URL}}"},["ELEVENLABS_API_KEY"]),
P("piper","tts","Piper (lokal)",true,H,{url:"={{$env.PIPER_URL}}"},["PIPER_URL"],true),
P("coqui-xtts","tts","Coqui XTTS (lokal)",true,H,{url:"={{$env.XTTS_URL}}"},["XTTS_URL"],true),
P("ffmpeg","render","FFmpeg",false,"n8n-nodes-base.executeCommand",{command:"ffmpeg"},[],true),
P("code-render","render","Code node",false,C,{},[],true)];
})();
