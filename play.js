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
window.streetStart=0;
const nav=document.querySelector('nav');
const size=Math.ceil(Object.values(downloads).reduce((a,b)=>a+b[1],0)/1e6);
places.forEach(([name],i)=>{
 const b=document.createElement('button');
 b.innerHTML='<span>0'+(i+1)+'</span>'+name;
 b.onclick=()=>choose(i);
 nav.append(b);
});
function choose(i){
 if(started)return;
 selected=i;const [,city,cover,desc]=places[i];
 home.style.backgroundImage='url('+cover+'.png)';
 $('city').textContent=city;
 $('blurb').textContent=homeLink&&i===3?'Start on Hampton Green Lane, then explore Summerwood.':desc;
 document.querySelector('header span').textContent='0'+(i+1)+' — 04';
 Array.from(nav.children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
}
const homeLink=location.hash==='#hampton-green';
choose(homeLink?3:Math.max(0,places.findIndex(x=>x[2]===location.hash.slice(1))));
$('tip').textContent=size+' MB first play  ·  '+(touch?'Best in landscape':'WASD to move  ·  U for map  ·  L for missions');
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
// Supply only the two large engine files as gzip streams, even on static hosts.
async function loadGameFile(file){
 const asset=downloads[file];
 if(!asset)return fetch(file);
 const response=await fetch(asset[0]);
 if(!response.ok)throw Error('Could not load '+file);
 return new Response(response.body.pipeThrough(new DecompressionStream('gzip')),{
  headers:{'Content-Type':file.endsWith('.wasm')?'application/wasm':'application/octet-stream'}
 });
}
function start(){
 if(started)return;
 started=true;
 window.streetStart=selected;
 $('play').hidden=true;$('loader').hidden=false;
 $('tip').textContent=touch?'Move with the stick  ·  Drag to look  ·  Tap Map to travel':'WASD to move  ·  Right drag to look  ·  U to travel  ·  L for jobs';
 nav.querySelectorAll('button').forEach(b=>b.disabled=true);
 if(!window.DecompressionStream||!Engine.isWebGLAvailable(2))return fail('This browser needs WebGL 2 and gzip streaming.');
 if(touch){canvas.width=960;canvas.height=540}
 if(touch && innerWidth>innerHeight && document.fullscreenEnabled)document.documentElement.requestFullscreen().catch(()=>{});
 const engine=new Engine({...settings,canvas,canvasResizePolicy:0,ensureCrossOriginIsolationHeaders:false,
  onProgress:(done,total)=>{
   if(total<=0)return;
   const n=Math.min(1,done/total);
   document.querySelector('progress').value=n;
   $('status').textContent=n<.999?'Loading all four locations  ·  '+Math.floor(100*n)+'%':'Opening '+places[selected][0]+'…';
  },
  onExit:()=>fail('The game closed. You can restart here.')
 });
 engine.startGame().catch(e=>{console.error(e);fail('The game could not start. Check your connection and reload.')});
}
$('play').onclick=start;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('webglcontextlost',()=>fail('The graphics session was interrupted.'));
function frame(){
 const next=window.streetState;
 if(next && started && next!==state){
  state=next;
  const [index,screen]=next.split(':');loc=Number(index);mode=screen;
  if(!running && mode!=='loading'){
   running=true;home.hidden=true;canvas.focus();pad.hidden=!touch;
   if(homeLink && loc===3 && mode==='walk')tap('5');
  }
  if(touch)controls();
 }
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
 stickId=lookId=null;$('stick').firstElementChild.style.transform='';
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
 down('x',Math.abs(x/m)<radius*.34?'':x>0?'D':'A');
 down('y',Math.abs(y/m)<radius*.34?'':y>0?'S':'W');
}
bind($('stick'),e=>{if(stickId===null){stickId=e.pointerId;steer(e)}},steer,e=>{
 if(e.pointerId!==stickId)return;
 stickId=null;up('x');up('y');$('stick').firstElementChild.style.transform='';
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
const exit=['Escape','Back'],use=['F','Action',1],sprint=['Shift','Run'],brake=['Space','Brake'],jobs=['L','Jobs'],map=['U','Map'];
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
 let actions=loc?[sprint,['C','View'],[menu,'Rides'],use]:[sprint,['E','Car'],['K','Kick'],use];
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
  actions=[['Q','Pass L'],['E','Pass R'],sprint,['Space','Play',1]];
 }
 if(mode==='soccer'){top=[exit];actions=[sprint,['Space','Kick',1]]}
 buttons('top',top);buttons('actions',actions);
}
