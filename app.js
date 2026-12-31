'use strict';
const providers=[
['openai','OpenAI','US','O','#cfd6dc','#263541','https://openai.com/news/'],
['anthropic','Anthropic','US','A','#ffc0a3','#49312c','https://www.anthropic.com/news'],
['google','Google DeepMind','US','G','#9dc4ff','#293957','https://blog.google/technology/google-deepmind/'],
['x-ai','xAI','US','X','#eee','#33343e','https://x.ai/news'],
['meta','Meta','US','M','#8fc6ff','#25394f','https://ai.meta.com/blog/'],
['deepseek','DeepSeek','CN','DS','#a2b7ff','#2b345d','https://api-docs.deepseek.com/'],
['qwen','Qwen','CN','Q','#c6b2ff','#393050','https://qwenlm.github.io/blog/'],
['moonshotai','Moonshot · Kimi','CN','K','#e2ddff','#3b3553','https://www.kimi.com/'],
['z-ai','Z.ai · GLM','CN','Z','#82d9ef','#23404c','https://docs.z.ai/'],
['minimax','MiniMax','CN','MM','#ff9eae','#4b293a','https://www.minimax.io/news'],
['tencent','Tencent · Hunyuan','CN','T','#acd6ff','#253c53','https://hunyuan.tencent.com/'],
['bytedance-seed','ByteDance · Seed','CN','S','#c2d4ff','#2a3e56','https://seed.bytedance.com/en/'],
['baidu','Baidu · ERNIE','CN','B','#abc6ff','#2a3658','https://ernie.baidu.com/'],
['stepfun','StepFun','CN','ST','#95d6ca','#27413f','https://www.stepfun.com/'],
['xiaomi','Xiaomi','CN','Mi','#ffbf88','#4a3227','https://mimo.xiaomi.com/'],
['inclusionai','Ant Group · InclusionAI','CN','I','#93c4ff','#2a3c59','https://github.com/inclusionAI'],
['openbmb','OpenBMB · MiniCPM','CN','CP','#d3e9bc','#2a4236','https://github.com/OpenBMB/MiniCPM-o'],
['microsoft','Microsoft','US','MS','#b0c9ff','#2e3d5a','https://www.microsoft.com/en-us/research/blog/'],
['amazon','Amazon','US','AZ','#ffd2a4','#473a2b','https://aws.amazon.com/blogs/machine-learning/'],
['nvidia','NVIDIA','US','N','#c9e698','#35462b','https://blogs.nvidia.com/']
].map(([key,name,region,initial,color,bg,url])=>({key,name,region,initial,color,bg,url}));
const aliases={'meta-llama':'meta','bytedance':'bytedance-seed','alibaba':'qwen','zhipuai':'z-ai','xai':'x-ai'};
const providerMap=Object.fromEntries(providers.map(p=>[p.key,p]));
const getProvider=m=>providerMap[aliases[m.id.split('/')[0]]||m.id.split('/')[0]];
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(key,def)=>{try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
const storageKey='radar-snapshot-v1';
let data=[],routerData=[],canonical={},releaseAliases={},fallbackDates={},officialDates={},manualModels={},newsNotes={},releaseAt=null,routerAt=null,releaseLive=false,routerLive=false,fetchedAt=null,tab='latest',region='all',provider='all',page=1,loading=false,status='正在读取数据',saved=new Set(read('radar-saved',[])),compared=new Set(read('radar-compare',[])),changes=[],isLive=false;
const size=12;
const fmtDate=(d)=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(d).replaceAll('/','-');
const fmtTime=(d)=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(d);
const canonicalKey=id=>String(id||'').toLowerCase().replace(/^alibaba\//,'qwen/').replace(/^zhipuai\//,'z-ai/').replace(/^xai\//,'x-ai/').replace(/^meta-llama\//,'meta/').replace(/^bytedance\//,'bytedance-seed/').replace(/\./g,'-');
const plainId=id=>id.replace(/:(?:free|batch|tee)$/,'');
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&d<=fmtDate(new Date());
const releaseTime=m=>validDate(m.releaseDate)?Date.parse(m.releaseDate+'T00:00:00+08:00')/1000:0;
const age=m=>releaseTime(m)>0?Date.parse(fmtDate(new Date())+'T00:00:00+08:00')/1000-releaseTime(m):Infinity;
const dateDisplay=m=>m.releaseDate?esc(m.releaseDate):'待核实';
const dateHTML=m=>m.releaseDate?'<a class="release-date" href="'+esc(m.releaseSource)+'" target="_blank" rel="noopener noreferrer" title="'+esc(m.releaseLabel)+'">'+dateDisplay(m)+'</a><small class="date-source">'+esc(m.releaseLabel)+'</small>':'<span class="unknown-date">待核实</span>';

const variant=m=>m.id.includes(':');
const numPrice=(m,k)=>m.pricing?.[k]!=null&&m.pricing[k]!==''&&Number.isFinite(Number(m.pricing[k]))&&Number(m.pricing[k])>=0?Number(m.pricing[k])*1e6:Infinity;
const price=(m,k)=>{const n=numPrice(m,k);return !Number.isFinite(n)?'—':n===0?'免费':'$'+n.toLocaleString('en-US',{maximumFractionDigits:5})};
const ctx=m=>Number(m.context_length)>0?(m.context_length>=1e6?(m.context_length/1e6).toFixed(1).replace(/\.0$/,'')+'M':Math.round(m.context_length/1000)+'K'):'—';
const mark=p=>'<span class="mark" style="--mark:'+p.color+';--markbg:'+p.bg+'">'+esc(p.initial)+'</span>';
const modelName=m=>String(m.name||m.id).replace(/^[^:]+:\s*/,'');
const modelUrl=m=>m.sourceOnly?(m.releaseSource||'https://models.dev/'):'https://openrouter.ai/'+m.id.split('/').map(encodeURIComponent).join('/');
const flags=p=>p.region==='CN'?'🇨🇳':'🇺🇸';
function tags(m){const sp=m.supported_parameters||[], input=m.architecture?.input_modalities||[];return [sp.includes('reasoning')||sp.includes('include_reasoning')?'推理':null,sp.includes('tools')?'工具':null,input.includes('image')?'视觉':null,input.includes('audio')?'音频':null].filter(Boolean)}
function norm(items){return items.filter(m=>m&&typeof m.id==='string'&&getProvider(m)).map(m=>({id:m.id,name:m.name,context_length:m.context_length,pricing:m.pricing,architecture:m.architecture,supported_parameters:m.supported_parameters,description:m.description}));}
function rebuildData(){
 const canonByKey=new Map(Object.entries(canonical).map(([k,v])=>[canonicalKey(k),{id:k,...v}]));
 for(const [id,m] of Object.entries(manualModels)){const key=canonicalKey(id);if(!canonByKey.has(key))canonByKey.set(key,{id,...m});}
 const officialByKey=new Map(Object.entries(officialDates).map(([k,v])=>[canonicalKey(k),v]));
 const noteByKey=new Map(Object.entries(newsNotes).map(([k,v])=>[canonicalKey(k),v]));
 const officialFor=id=>officialDates[id]||officialByKey.get(canonicalKey(id));
 const addNews=(id,description)=>[description,noteByKey.get(canonicalKey(id))].filter(Boolean).join('\n\n');
 const matched=new Set();
 data=routerData.map(m=>{
  const plain=plainId(m.id), alias=releaseAliases[m.id]||releaseAliases[plain]||plain;
  const cm=canonical[alias]||canonByKey.get(canonicalKey(alias)); 
  if(cm)matched.add(canonicalKey(cm.id||alias));
  const override=officialFor(m.id)||officialFor(plain)||officialFor(alias);
  const date=override?.[0]||cm?.release_date||fallbackDates[m.id]||fallbackDates[plain];
  return {...m,description:addNews(plain,m.description||cm?.description),releaseDate:validDate(date)?date:null,releaseSource:override?.[1]||'https://models.dev/',releaseLabel:override?'官方发布':'Models.dev'};
 });
 const ids=new Set(data.map(m=>m.id));
 for(const [key,m] of canonByKey){
  const id=m.id, override=officialFor(id), date=override?.[0]||m.release_date;
  if(!getProvider({id})||matched.has(key)||ids.has(id)||!validDate(date))continue;
  data.push({id,name:m.name,sourceOnly:true,releaseDate:date,releaseSource:override?.[1]||'https://models.dev/',releaseLabel:override?'官方发布':'Models.dev',context_length:m.limit?.context,pricing:null,architecture:{input_modalities:m.modalities?.input||[]},supported_parameters:[...(m.reasoning?['reasoning']:[]),...(m.tool_call?['tools']:[])],description:addNews(id,m.description||'')});
 }
 fetchedAt=releaseAt||routerAt;isLive=releaseLive&&routerLive;render();
}
function updateStatus(message,warning=false){status=message;$('connection').textContent=status;$('connection').classList.toggle('warn',warning);}
async function fetchJSON(url){const response=await fetch(url,{signal:AbortSignal.timeout(20000),cache:'no-cache'});if(!response.ok)throw Error('HTTP '+response.status);return response.json();}
async function refresh(){
 if(loading)return;loading=true;$('refresh').disabled=true;updateStatus('正在同步…');
 const old=new Map(data.map(m=>[m.id,m]));
 const results=await Promise.allSettled([fetchJSON('https://openrouter.ai/api/v1/models'),fetchJSON('https://models.dev/models.json?type=all')]);
 const [r,c]=results;
 routerLive=false;releaseLive=false;
 if(r.status==='fulfilled'&&Array.isArray(r.value.data)){const items=norm(r.value.data);if(items.length){routerData=items;routerAt=new Date();routerLive=true;write(storageKey,{data:items,fetchedAt:routerAt.toISOString()})}}
 if(c.status==='fulfilled'&&c.value&&typeof c.value==='object'&&Object.keys(c.value).length>100){canonical=c.value;releaseAt=new Date();releaseLive=true;write('radar-releases-v2',{data:canonical,fetchedAt:releaseAt.toISOString()})}
 rebuildData();
 if(old.size){const newlyDated=data.filter(m=>!variant(m)&&m.releaseDate&&age(m)<=7*86400&&(!old.has(m.id)||old.get(m.id).releaseDate!==m.releaseDate));const notes=[];if(newlyDated.length)notes.push('近期发布日期更新：'+newlyDated.slice(0,4).map(m=>modelName(m)+' '+m.releaseDate).join('、'));if(notes.length)changes=notes;}
 updateStatus(isLive?'● 已同步':releaseLive?'● 发布日期已同步 · 价格快照':routerLive?'● 价格已同步 · 发布日期快照':'● 同步失败 · 快照',!isLive);render();loading=false;$('refresh').disabled=false;
}
function renderProviders(){const by={};data.filter(m=>!variant(m)).forEach(m=>{const k=getProvider(m).key;by[k]=(by[k]||0)+1;});$('providerNav').innerHTML=providers.slice(0,11).map(p=>'<button class="provider-btn '+(provider===p.key?'active':'')+'" data-provider="'+p.key+'">'+mark(p)+esc(p.name)+'<span class="count">'+(by[p.key]||0)+'</span></button>').join('');}
function render(){
 const base=data.filter(m=>!variant(m));$('total').textContent=base.length||'—';$('week').textContent=data.length?base.filter(m=>age(m)>=0&&age(m)<7*86400).length:'—';$('cn').textContent=data.length?base.filter(m=>getProvider(m).region==='CN').length:'—';$('us').textContent=data.length?base.filter(m=>getProvider(m).region==='US').length:'—';
 $('updated').textContent=fetchedAt&&!isNaN(fetchedAt)?(releaseLive?'发布日期同步于 ':'发布日期快照于 ')+fmtTime(fetchedAt)+' (UTC+8)':'尚未同步';
 $('savedCount').textContent=saved.size||'';$('compareCount').textContent=compared.size||'';
 renderProviders();
 const alert=$('alerts');alert.hidden=!changes.length&&isLive;alert.innerHTML=(!isLive?'<div class="alert warning">部分实时数据暂未更新，显示最近可用快照。请尝试立即刷新。</div>':'')+changes.map(c=>'<div class="alert">'+esc(c)+'</div>').join('');
 if(!['sources','compare'].includes(tab))renderList();if(tab==='compare')renderCompare();
}
function renderList(){
 const q=$('search').value.trim().toLowerCase(), days=$('timeFilter').value, showVariants=$('variants').checked;
 let list=data.filter(m=>{const p=getProvider(m);return (showVariants||!variant(m)||tab==='saved')&&(tab!=='saved'||saved.has(m.id))&&(region==='all'||p.region===region)&&(provider==='all'||p.key===provider)&&(days==='all'||(age(m)>=0&&age(m)<Number(days)*86400))&&(!q||[m.id,m.name,p.name].some(s=>String(s).toLowerCase().includes(q)))});
 const sort=$('sort').value;list.sort(sort==='price'?(a,b)=>numPrice(a,'prompt')-numPrice(b,'prompt'):sort==='context'?(a,b)=>(b.context_length||0)-(a.context_length||0):(a,b)=>releaseTime(b)-releaseTime(a)||modelName(a).localeCompare(modelName(b)));
 const pages=Math.max(1,Math.ceil(list.length/size));page=Math.max(1,Math.min(page,pages));const items=list.slice((page-1)*size,page*size);
 $('results').textContent='共 '+list.length+' 个模型'+(tab==='saved'?' · 已关注':'')+(days!=='all'?' · 未知发布日期不计入':'');
 $('models').innerHTML=items.map(m=>{const p=getProvider(m), t=tags(m);return '<tr><td><div class="model">'+mark(p)+'<div class="model-info"><button class="model-name" data-action="detail" data-id="'+esc(m.id)+'">'+esc(modelName(m))+(age(m)>=0&&age(m)<2*86400?'<span class="new-label">NEW</span>':'')+'</button><small>'+flags(p)+' '+esc(p.name)+(m.sourceOnly?' · 仅发布资料':'')+'</small></div></div></td><td class="date">'+dateHTML(m)+'</td><td>'+ctx(m)+'</td><td class="price">'+price(m,'prompt')+'</td><td class="price">'+price(m,'completion')+'</td><td><div class="tags">'+(t.length?t.map(s=>'<span class="tag">'+s+'</span>').join(''):'—')+'</div></td><td><div class="row-actions"><button class="icon-btn '+(saved.has(m.id)?'on':'')+'" data-action="save" data-id="'+esc(m.id)+'" title="关注模型" aria-label="关注模型" aria-pressed="'+saved.has(m.id)+'">'+(saved.has(m.id)?'★':'☆')+'</button><button class="icon-btn '+(compared.has(m.id)?'on':'')+'" data-action="compare" data-id="'+esc(m.id)+'" title="加入对比" aria-label="加入对比" aria-pressed="'+compared.has(m.id)+'">'+(compared.has(m.id)?'✓':'＋')+'</button></div></td></tr>'}).join('');
 $('empty').hidden=!!items.length;$('empty').textContent=data.length?(tab==='saved'?'暂无符合筛选条件的关注模型。可在模型目录点击星标。':'没有符合筛选条件的模型。请更换筛选条件。'):'暂时没有模型数据，请刷新。';
 $('pageInfo').textContent='第 '+page+' / '+pages+' 页';$('prev').disabled=page===1;$('next').disabled=page===pages;
}
function renderSources(){$('sourceGrid').innerHTML=providers.map(p=>'<article class="source-card"><div class="title">'+mark(p)+esc(p.name)+'</div><p>'+flags(p)+' '+(p.region==='CN'?'中国':'美国')+' · 厂商发布渠道</p><a target="_blank" rel="noopener noreferrer" href="'+p.url+'">访问官方来源</a></article>').join('');}
function renderCompare(){const selected=[...compared].map(id=>data.find(m=>m.id===id)).filter(Boolean);
 $('compareGrid').innerHTML=selected.length?'<div class="compare-cards">'+selected.map(m=>{const p=getProvider(m);return '<article class="compare-card"><div class="dialog-head">'+mark(p)+'<button class="icon-btn" data-id="'+esc(m.id)+'" data-action="compare" aria-label="移除">×</button></div><h3>'+esc(modelName(m))+'</h3><small>'+flags(p)+' '+esc(p.name)+'</small><dl><dt>发布日期</dt><dd>'+dateHTML(m)+'</dd><dt>上下文</dt><dd>'+ctx(m)+'</dd><dt>输入 / 百万 tokens</dt><dd>'+price(m,'prompt')+'</dd><dt>输出 / 百万 tokens</dt><dd>'+price(m,'completion')+'</dd><dt>支持能力</dt><dd>'+esc(tags(m).join(' · ')||'未提供')+'</dd></dl><p><a target="_blank" rel="noopener noreferrer" href="'+modelUrl(m)+'">查看模型详情</a></p></article>'}).join('')+'</div>':'<div class="table-wrap empty">还没有选择模型。<br><br><button class="outline" id="goCatalog">浏览模型目录</button></div>'; $('goCatalog')?.addEventListener('click',()=>switchTab('all'));
}
function switchTab(next,chosenProvider='all'){
 tab=next;provider=chosenProvider;region='all';page=1;$('providerFilter').value=provider;$('search').value='';$('timeFilter').value=tab==='latest'?'30':'all';$('sort').value='newest';document.querySelectorAll('#region button').forEach(el=>el.classList.toggle('selected',el.dataset.region===region));document.querySelectorAll('#nav button').forEach(el=>el.classList.toggle('active',el.dataset.tab===tab));$('sidebar')?.classList.remove('open');document.querySelector('.sidebar').classList.remove('open');
 const names={latest:'最新动态',all:'模型目录',saved:'我的关注',compare:'模型对比',sources:'官方来源'};
 $('crumb').textContent=names[tab];$('listTitle').textContent=tab==='latest'?'最新发布':tab==='saved'?'关注的模型':provider==='all'?'模型目录':providerMap[provider].name+' 模型';$('mainView').hidden=['compare','sources'].includes(tab);$('sourceView').hidden=tab!=='sources';$('compareView').hidden=tab!=='compare';if(tab==='sources')renderSources();render();scrollTo({top:0,behavior:'smooth'});
}
function showDetail(m){const p=getProvider(m);$('detailTitle').innerHTML='<h2>'+esc(modelName(m))+'</h2><small>'+esc(m.id)+' · '+flags(p)+' '+esc(p.name)+'</small>';$('detailBody').innerHTML='<p>模型发布日期：<b>'+dateHTML(m)+'</b></p><p class="detail-content">'+esc(m.description||'目录未提供模型说明。')+'</p><div class="tags">'+tags(m).map(s=>'<span class="tag">'+s+'</span>').join('')+'</div><p>上下文：<b>'+ctx(m)+'</b> · 输入 <b>'+price(m,'prompt')+'</b> · 输出 <b>'+price(m,'completion')+'</b> / M tokens</p><div class="detail-links"><a href="'+modelUrl(m)+'" target="_blank" rel="noopener noreferrer">'+ (m.sourceOnly?(m.releaseLabel==='官方发布'?'官方发布资料':'Models.dev 发布资料'):'OpenRouter 模型详情')+'</a><a href="'+p.url+'" target="_blank" rel="noopener noreferrer">厂商官方来源</a></div>';$('detail').showModal();}
$('providerFilter').innerHTML+=[...providers].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>'<option value="'+p.key+'">'+flags(p)+' '+esc(p.name)+'</option>').join('');
$('refresh').addEventListener('click',refresh);$('mobileMenu').onclick=()=>document.querySelector('.sidebar').classList.toggle('open');$('nav').onclick=e=>{const b=e.target.closest('[data-tab]');if(b)switchTab(b.dataset.tab);};$('providerNav').onclick=e=>{const b=e.target.closest('[data-provider]');if(b)switchTab('all',b.dataset.provider);};
$('region').onclick=e=>{const b=e.target.closest('[data-region]');if(!b)return;region=b.dataset.region;document.querySelectorAll('#region button').forEach(el=>el.classList.toggle('selected',el===b));page=1;renderList();};
$('providerFilter').onchange=e=>{provider=e.target.value;page=1;render();};for(const id of ['search','timeFilter','sort','variants'])$(id).addEventListener(id==='search'?'input':'change',()=>{page=1;renderList()});
$('prev').onclick=()=>{page--;renderList()};$('next').onclick=()=>{page++;renderList()};
$('closeDetail').onclick=()=>$('detail').close();$('detail').addEventListener('click',e=>{if(e.target===$('detail'))$('detail').close()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const id=b.dataset.id;if(b.dataset.action==='detail'){const m=data.find(m=>m.id===id);if(m)showDetail(m)}else if(b.dataset.action==='save'){saved.has(id)?saved.delete(id):saved.add(id);write('radar-saved',[...saved]);render()}else if(b.dataset.action==='compare'){if(compared.has(id))compared.delete(id);else if(compared.size<4)compared.add(id);else{alert('最多同时对比 4 个模型，请先移除一个。');return;}write('radar-compare',[...compared]);render()}});
$('clearCompare').onclick=()=>{compared.clear();write('radar-compare',[]);render()};
async function init(){
 try{const meta=await fetchJSON('releases.json');canonical=meta.canonical||{};releaseAliases=meta.aliases||{};fallbackDates=meta.dates||{};officialDates=meta.official||{};manualModels=meta.manual||{};newsNotes=meta.newsNotes||{};}catch{}
 const dateCache=read('radar-releases-v2',null);if(dateCache?.data){canonical=dateCache.data;releaseAt=new Date(dateCache.fetchedAt);}
 const local=read(storageKey,null);if(local?.data?.length){routerData=norm(local.data);routerAt=new Date(local.fetchedAt)}else{try{const snap=await fetchJSON('snapshot.json');routerData=norm(snap.data);routerAt=new Date(snap.fetchedAt)}catch{}}
 if(!releaseAt)releaseAt=routerAt;rebuildData();await refresh();setInterval(()=>{if(document.visibilityState==='visible')refresh()},180000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&(!fetchedAt||Date.now()-fetchedAt.getTime()>180000))refresh()})
}
init();
