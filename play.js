'use strict';
const $ = id=>document.getElementById(id);
const canvas=$('canvas'), home=$('home'), pad=$('pad');
const touch=matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints>0;
const places=[
 ['Leinad Drive','Houston, Texas','houston','Hit the streets, rescue Nacho and outsmart the patrol.'],
 ['Jackson State','Jackson, Mississippi','jackson','Explore Gibbs-Green Plaza and follow the campus clues.'],
 ['Georgia Tech','Atlanta, Georgia','atlanta','Drive the Wreck and play football at Bobby Dodd.'],
 ['Summerwood','Houston, Texas','summerwood','Race the lakeside route and become Neighbor of the Year.']
];
let selected=0, running=false, started=false, state='', mode='', loc=0;
window.streetMenu=false;
window.streetTouch=touch;
window.streetSteering=null;
window.streetStart=0;
const nav=document.querySelector('nav');
const coreBytes=downloads['game.wasm'][1]+downloads['game.pck'][1];
function packLabel(i){return places[i]?.[0]||'map'}
function districtName(i){return (places[i]?.[2]||'atlas')+'.pck'}
function districtBytes(i){return downloads[districtName(i)]?.[1]||0}
places.forEach(([name],i)=>{
 const b=document.createElement('button');
 b.innerHTML='<span>0'+(i+1)+'</span>'+name;
 b.onclick=()=>choose(i);
 nav.append(b);
});
function choose(i){
 if(started)return;
 const size=Math.ceil((coreBytes+districtBytes(i))/1e6);
 $('tip').textContent=size+' MB first play  ·  '+(touch?'Best in landscape':'WASD or arrows  ·  Shift to walk  ·  U for map');
 selected=i;const [,city,cover,desc]=places[i];
 home.style.backgroundImage='url('+cover+'.webp)';
 $('city').textContent=city;
 $('blurb').textContent=homeLink&&i===3?'Start on Hampton Green Lane, then explore Summerwood.':desc;
 document.querySelector('header span').textContent='0'+(i+1)+' — 04';
 Array.from(nav.children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
}
const homeLink=location.hash==='#hampton-green';
choose(homeLink?3:Math.max(0,places.findIndex(x=>x[2]===location.hash.slice(1))));

window.addEventListener('keydown',e=>{
 if(started)return;
 if(e.key==='Enter' && document.activeElement===document.body)start();
 if(/^[1-4]$/.test(e.key))choose(Number(e.key)-1);
});
function fail(text){
 home.hidden=false; pad.hidden=true; running=false;
 $('status').textContent=text;
 document.querySelector('progress').hidden=true;
 $('play').textContent='Reload';$('play').hidden=false;$('play').onclick=()=>location.reload();
 $('tip').textContent='Use a current browser with WebGL 2 enabled.';
}
// These file names contain a digest of their contents, so a cached copy
// remains valid until the launcher points at a different build.
let engine;
const files=new Map();
window.streetPacks=true;
window.streetFile=0;
function district(i){
 if(files.has(i))return files.get(i);
 const file=districtName(i);
 const task=(async()=>{
  const response=await loadGameFile(file);
  const reader=response.body.getReader();
  const bytes=new Uint8Array(settings.fileSizes[file]);
  let offset=0;
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes.set(value,offset);offset+=value.byteLength;
   const percent=Math.min(99,Math.floor(100*offset/bytes.length));
   if(running)$('journey').textContent='Loading '+packLabel(i)+' · '+percent+'%';

  }
  if(offset!==bytes.length)throw Error('Incomplete scene '+file);
  return bytes.buffer;
 })();
 files.set(i,task);
 task.catch(()=>files.delete(i));
 return task;
}
window.streetMapError=()=>{
 const label=$('journey');
 const message='Map unavailable. Tap Map to retry.';
 requestAnimationFrame(()=>{
  label.textContent=message;label.hidden=false;
  setTimeout(()=>{if(label.textContent===message)label.hidden=true},4000);
 });
};
window.streetFetch=async index=>{
 window.streetFile=0;
 const name=packLabel(index);
 const label=running?$('journey'):$('status');
 label.hidden=false;
 label.textContent='Loading '+name+'…';
 try{
  const buffer=await district(index);
  engine.copyToFS('/'+districtName(index),buffer);
  files.delete(index);
  label.textContent=index===4?'Opening map…':'Entering '+name+'…';
  // Show the transition before synchronous 3D preparation begins.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  window.streetFile=1;
 }catch(err){
  files.delete(index);
  console.error(err);
  window.streetFile=-1;
 }
};
// Cache only our immutable, content-addressed files. Some mobile browsers
// evict responses this large from their ordinary HTTP cache between plays.
const cacheName='leinad-atlas-assets-v1';
const storage=(async()=>{
 try{
  const cache=await caches.open(cacheName);
  const keep=new Set(Object.values(downloads).map(([url])=>new URL(url,location.href).href));
  for(const request of await cache.keys())if(!keep.has(request.url))await cache.delete(request);
  return cache;
 }catch{return null} // Storage is optional, including in private browsing.
})();
const warming=new Map();
const received=new Map();
// Give the runtime a head start on short routes. With about 1.5 MB
// left to download in the scene, the engine can boot in parallel.
// Big scenes need the entire transfer window. Cached files stay local.
let queued=false;
function scheduleScene(engineBytes){
 if(queued||!started||running)return;
 const remaining=downloads['game.wasm'][1]-engineBytes;
 if(remaining>Math.max(0,districtBytes(selected)-1500000))return;
 queued=true;
 district(selected);
}
function progress(file,count){
 received.set(file,count);
 if(!started||running)return;
 if(file==='game.wasm')scheduleScene(count);
 const names=['game.wasm','game.pck',districtName(selected)];
 const total=coreBytes+districtBytes(selected);
 const loaded=names.reduce((n,k)=>n+(received.get(k)||0),0);
 const percent=Math.min(100,Math.floor(loaded*100/total));
 const bar=$('loader').querySelector('progress');
 if(bar.value===percent/100)return;
 bar.value=percent/100;
 $('status').textContent=percent===100?'Opening '+places[selected][0]+'…':'Loading game  ·  '+percent+'%';
}
async function assetResponse(file){
 const [url,expected]=downloads[file];
 const cache=await storage;
 if(cache){
  const hit=await cache.match(url).catch(()=>null);
  if(hit)return hit;
 }
 const options={cache:'force-cache'};
 if(typeof AbortSignal.timeout==='function')options.signal=AbortSignal.timeout(180000);
 const response=await fetch(url,options);
 if(!response.ok||!response.body)throw Error('Could not load '+file);
 // Store the compressed copy in parallel with the streaming decoder.
 // A failed or incomplete download must never become a saved entry.
 if(cache){
  let size=0;
  const checked=response.clone().body.pipeThrough(new TransformStream({
   transform(chunk,out){size+=chunk.byteLength;out.enqueue(chunk)},
   flush(){if(size!==expected)throw Error('Incomplete download')}
  }));
  cache.put(url,new Response(checked)).catch(()=>{});
 }
 return response;
}
// The engine is losslessly compressed. Decode in bounded blocks so that
// WebAssembly can compile incoming bytes while the rest is in flight.
async function engineDecoder(){
 try{return new DecompressionStream('brotli')}catch{}
 const br=await import('./brotli-2.3.2/brotli_dec_wasm.js');
 await br.default();
 const stream=new br.DecompressStream();
 const {NeedsMoreInput,NeedsMoreOutput,ResultSuccess}=br.BrotliStreamResultCode;
 let status=NeedsMoreInput;
 return new TransformStream({
  transform(chunk,out){
   let offset=0;
   if(status===ResultSuccess)throw Error('Trailing engine data');
   do{
    const part=stream.decompress(chunk.subarray(offset),131072);
    try{
     offset+=part.input_offset;
     status=part.code;
     const bytes=part.buf;
     if(bytes.length)out.enqueue(bytes);
    }finally{part.free()}
   }while(status===NeedsMoreOutput);
   if(offset!==chunk.length||![NeedsMoreInput,ResultSuccess].includes(status))throw Error('Invalid engine data');
  },
  flush(){
   stream.free();
   if(status!==ResultSuccess)throw Error('Incomplete engine');
  }
 });
}
async function loadGameFile(file){
 if(!downloads[file])return fetch(file);
 const pending=warming.get(file);
 warming.delete(file);
 const [response,decoder]=await Promise.all([
  pending||assetResponse(file),
  file==='game.wasm'?engineDecoder():new DecompressionStream('gzip')
 ]);
 let count=0;
 const body=response.body.pipeThrough(new TransformStream({
  transform(chunk,out){count+=chunk.byteLength;progress(file,count);out.enqueue(chunk)}
 })).pipeThrough(decoder);
 return new Response(body,{
  headers:{'Content-Type':file.endsWith('.wasm')?'application/wasm':'application/octet-stream'}
 });
}
// Overlap the shared download with the location picker. Never fetch an
// unselected destination or prefetch on data saver or a slow mobile link.
function warmStart(){
 const net=navigator.connection;
 if(started||document.hidden||net?.saveData||['slow-2g','2g','3g'].includes(net?.effectiveType))return;
 for(const name of ['game.wasm','game.pck']){
  const request=assetResponse(name);
  warming.set(name,request);
  request.catch(()=>warming.delete(name));
 }
}
requestAnimationFrame(warmStart);

function reportDestination(index,ready){
 const slug=places[index]?.[2];
 if(slug)window.dispatchEvent(new CustomEvent('arcade-destination',{detail:{slug,ready}}));
}
function start(){
 if(started)return;
 started=true;
 window.streetStart=selected;
 reportDestination(selected,false);
 $('play').hidden=true;$('loader').hidden=false;
 $('tip').textContent=touch?'Tilt sideways to turn  ·  Hold Walk to slow down':'Hold ← / → to turn  ·  Shift to walk  ·  U to travel  ·  L for jobs';
 nav.querySelectorAll('button').forEach(b=>b.disabled=true);
 if(!window.DecompressionStream||!window.TransformStream||!Engine.isWebGLAvailable(2))return fail('This browser needs WebGL 2 and gzip streaming.');
 if(touch){canvas.width=960;canvas.height=540}
 if(touch && innerWidth>innerHeight && document.fullscreenEnabled)document.documentElement.requestFullscreen().catch(()=>{});
 scheduleScene(0);
 engine=new Engine({...settings,canvas,canvasResizePolicy:0,ensureCrossOriginIsolationHeaders:false,
  onExit:()=>fail('The game closed. You can restart here.')
 });
 engine.startGame().catch(e=>{console.error(e);fail('The game could not start. Check your connection and reload.')});
}
$('play').onclick=start;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('webglcontextlost',()=>fail('The graphics session was interrupted.'));
function frame(){
 if(window.streetLaunchError)return fail('Could not open '+places[selected][0]+'. Check your connection and reload.');
 const next=window.streetState;
 if(next && started && next!==state){
  const previousLoc=loc, previousMode=mode;
  state=next;
  const [index,screen]=next.split(':');loc=Number(index);mode=screen;
  if(!running || previousLoc!==loc || (previousMode==='loading')!==(mode==='loading')){
   if(mode!=='loading' || running)reportDestination(loc,mode!=='loading');
  }
  if(mode!=='loading'&&!$('journey').textContent.startsWith('Map unavailable'))$('journey').hidden=true;
  if(!running && mode!=='loading'){
   running=true;home.hidden=true;canvas.focus();pad.hidden=!touch;
   if(homeLink && loc===3 && mode==='walk')tap('5');
  }
  if(touch)controls();
 }
 if(touch && running && lastBrief!==window.streetBrief)renderBrief();
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
const held=new Map();
function send(key,press){
 const code=/^[A-Z]$/.test(key)?'Key'+key:/^\d$/.test(key)?'Digit'+key:key==='Shift'?'ShiftLeft':key;
 const val=key==='Space'?' ':key.length===1?key.toLowerCase():key;
 const keyCode=({Space:32,Enter:13,Escape:27,Tab:9,Shift:16,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40})[key]||key.charCodeAt(0);
 canvas.dispatchEvent(new KeyboardEvent(press?'keydown':'keyup',{key:val,code,keyCode,which:keyCode,bubbles:true,cancelable:true}));
}
function up(id){
 const item=held.get(id);
 if(!item)return;
 held.delete(id);item.b?.classList.remove('held');
 if(!Array.from(held.values()).some(h=>h.key===item.key))send(item.key,false);
}
function down(id,key,b){
 if(held.get(id)?.key===key)return;
 up(id);
 if(!key)return;
 held.set(id,{key,b});b?.classList.add('held');send(key,true);
}
function tap(key){send(key,true);send(key,false)}
let stickId=null,lookId=null,lx,ly;
function reset(){
 for(const id of [...held.keys()])up(id);
 window.streetSteering=null;stickId=lookId=null;$('stick').firstElementChild.style.transform='';
}
window.addEventListener('blur',reset);
document.addEventListener('visibilitychange',reset);
window.addEventListener('resize',reset);
function bind(el,start,move,end){
 el.onpointerdown=e=>{
  e.preventDefault();el.setPointerCapture(e.pointerId);start(e);
 };
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))move(e)};
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=end;
}
function steer(e){
 if(e.pointerId!==stickId)return;
 const r=$('stick').getBoundingClientRect(),radius=r.width*.34;
 const x=e.clientX-r.left-r.width*.5,y=e.clientY-r.top-r.height*.5;
 const m=Math.max(1,Math.hypot(x,y)/radius);
 $('stick').firstElementChild.style.transform='translate('+x/m+'px,'+y/m+'px)';
 if(mode==='walk'){
  const tilt=x/(m*radius);
  window.streetSteering=Math.sign(tilt)*Math.max(0,(Math.abs(tilt)-.16)/.84);
 }else down('x',Math.abs(x/m)<radius*.34?'':x>0?'D':'A');
 down('y',Math.abs(y/m)<radius*.34?'':y>0?'S':'W');
}
bind($('stick'),e=>{if(stickId===null){stickId=e.pointerId;steer(e)}},steer,e=>{
 if(e.pointerId!==stickId)return;
 stickId=null;window.streetSteering=null;up('x');up('y');$('stick').firstElementChild.style.transform='';
});
bind($('look'),e=>{lookId=e.pointerId;lx=e.clientX;ly=e.clientY},e=>{
 if(lookId!==e.pointerId)return;
 const scale=1250/canvas.clientWidth;
 window.streetLook?.((e.clientX-lx)*scale,(e.clientY-ly)*scale);
 lx=e.clientX;ly=e.clientY;
},e=>{if(lookId===e.pointerId)lookId=null});
function buttons(id,items){
 const row=$(id);
 for(const [key,title,primary] of items){
  const b=document.createElement('button');
  b.textContent=title;b.dataset.key=typeof key==='string'?key:'menu';
  if(primary)b.className='primary';
  if(typeof key==='function')b.onclick=key;
  else if(id==='options')b.onclick=()=>{closeDrawer();tap(key)};
  else bind(b,e=>down(e.pointerId,key,b),()=>{},e=>up(e.pointerId));
  row.append(b);
 }
}
// Touch text stays at phone resolution even when the game canvas is scaled down.
let lastBrief,stepId,swipe;
const brief=$('brief'), instruction=$('instruction');
function renderBrief(){
 lastBrief=window.streetBrief;
 const [id,expanded,label,title,lines]=JSON.parse(lastBrief||'[]');
 if(id!==stepId){swipe=null;instruction.style.transform=''}
 stepId=id;
 brief.hidden=!id;
 if(!id)return;
 instruction.hidden=!expanded;
 $('showBrief').hidden=expanded;
 if(!expanded)return;
 $('step').textContent=label;
 if($('objective').textContent!==title)$('objective').textContent=title;
 const details=lines.join('\n');
 if($('directions').textContent!==details)$('directions').textContent=details;
}
function toggleBrief(){window.streetToggleBrief?.(stepId);canvas.focus({preventScroll:true})}
$('hideBrief').onclick=toggleBrief;
$('showBrief').onclick=toggleBrief;
instruction.onpointerdown=e=>{
 if(swipe||e.target.closest('button'))return;
 instruction.setPointerCapture(e.pointerId);
 swipe={pointer:e.pointerId,x:e.clientX,y:e.clientY};
};
instruction.onpointermove=e=>{
 if(e.pointerId!==swipe?.pointer)return;
 instruction.style.transform='translate('+(e.clientX-swipe.x)*.55+'px,'+(e.clientY-swipe.y)*.55+'px)';
};
instruction.onpointerup=instruction.onpointercancel=instruction.onlostpointercapture=e=>{
 if(e.pointerId!==swipe?.pointer)return;
 if(e.type==='pointerup' && Math.hypot(e.clientX-swipe.x,e.clientY-swipe.y)>42)toggleBrief();
 swipe=null;instruction.style.transform='';
};
const exit=['Escape','Back'],use=['F','Action',1],walk=['Shift','Walk'],brake=['Space','Brake'],jobs=['L','Jobs',1],map=['U','Map'];
const digits=n=>Array.from({length:n},(_,i)=>[String(i+1),String(i+1)]);
function closeDrawer(){window.streetMenu=false;$('drawer').hidden=true}
$('resume').onclick=closeDrawer;
function menu(){
 reset();window.streetMenu=true;$('drawer').hidden=false;
 $('options').replaceChildren();
 let extra=loc===0?[['G','Garage'],['C','Cat rescue'],['P','Soccer'],['V','Portrait'],['M','Sound']]:
  [['6','Scooter'],['7','Board'],['C','Camera'],['P','Portrait']];
 if(loc===2)extra.push(['8','Drive Wreck'],['9','Stadium'],['0','Jumps']);
 if(loc){
  const names=[[],['Gateway','Alexander','Student Center','Garden','Lobby'],['Campanile','Tower','Clough','Green','Studio'],['Entrance','Lake Anne','Car wash','Manuel’s','14507 Hampton Green Ln']][loc];
  extra.push(...names.map((title,i)=>[String(i+1),title]));
 }
 buttons('options',[map,jobs,['B','Drone'],['R','Reset'],['H','Help'],...extra]);
 if(document.fullscreenEnabled)buttons('options',[[()=>{closeDrawer();if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})},'Full screen']]);
}
function controls(){
 reset();closeDrawer();
 for(const id of ['top','actions','bar'])$(id).replaceChildren();
 const sets={
  loading:[], atlas:[exit,['ArrowLeft','‹'],['1','Leinad'],['2','JSU'],['3','Tech'],['4','Summerwood'],['ArrowRight','›'],['Enter','Visit',1]],
  jobs:[exit,...digits(5),['0','Free roam']],
  board:[exit,['ArrowUp','↑'],['ArrowDown','↓'],['X','Leave job'],...(loc===1?[['R','Route']]:[]),['Enter','Start',1]],
  win:[['F','Free roam'],jobs],finish:[['F','Free roam'],jobs],
  dial:[exit,['ArrowLeft','−'],['ArrowRight','+'],['F','Confirm',1]],
  talk:[['F','Next',1]],reading:[['F','Continue',1]],quiz:[exit,...digits(3)],
  fish:[exit,['F','Catch',1]],tacos:[exit,['1','Fajita'],['2','Chicken'],['3','Breakfast']],
  garage:[exit,['1','Repair'],['2','Speed'],['3','Armor']],
  help:[exit],search:[exit],portrait:loc?[exit,['Q','↶'],['E','↷']]:[exit,['A','↶'],['D','↷'],['W','+'],['S','−']]
 };
 pad.dataset.screen=mode;
 const modal=sets[mode];
 $('stick').hidden=!!modal;$('look').hidden=!!modal;
 if(modal){buttons('bar',modal);return}
 let top=[map,jobs,['B','Drone'],[menu,'•••']];
 let actions=loc?[walk,['C','View'],[menu,'Rides'],use]:[walk,['E','Car'],['K','Kick'],use];
 if(mode==='walk'&&loc===3)actions[2]=[menu,'Places'];
 if(mode==='walk'&&!loc)actions.unshift(['J','Punch'],['G','Garage']);
 if(mode==='drive'||mode==='ride')actions=[brake,['R','Reset'],[menu,'More'],loc?['F','Off',1]:['E','Exit',1]];
 if(mode==='drone'||mode==='ship'){
  top=[map,['R','Home'],['V','View'],['Escape','Land']];
  actions=[['E','Rise'],['Q','Lower'],['Shift','Fast'],['F','Scan',1]];
 }
 if(mode==='ship'){top=[map,['Escape','Land']];actions=[['E','Rise'],['Q','Lower'],['Shift','Fast'],['F','Rescue',1]]}
 if(mode==='football'){
  top=[exit,['H','Help'],['Tab','Switch'],['Enter','Replay']];
  actions=[['Q','Pass L'],['E','Pass R'],walk,['Space','Play',1]];
 }
 if(mode==='soccer'){top=[exit];actions=[walk,['Space','Kick',1]]}
 buttons('top',top);buttons('actions',actions);
}
