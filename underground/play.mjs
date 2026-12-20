import {start} from './scene.mjs';
import {spawn,step,staff,slots,phrases} from './sim.mjs';
const $=s=>document.querySelector(s),canvas=$('#view'),sheet=$('aside'),body=$('article');
const icons={music:'M9 17V5l12-3v13M9 17a3 3 0 1 1-3-3h3m12 1a3 3 0 1 1-3-3h3M9 9l12-3',chat:'M6 19L3 21l1-6a9 9 0 1 1 4 5Z',bag:'M4 8h16l1 13H3ZM8 10V7a4 4 0 1 1 8 0v3',people:'M15 20a6 6 0 0 0-12 0M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 5a3 3 0 0 1 0 6m1 3q5 1 5 6',more:'M4 7h16M4 12h16M4 17h16',close:'M6 6l12 12M18 6L6 18',dance:'M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M3 4l5 6h7l6-7M12 10l-2 5-6 6M10 15l6 1 3 5',hand:'M8 13V5a1.5 1.5 0 0 1 3 0v7-9a1.5 1.5 0 0 1 3 0v9-7a1.5 1.5 0 0 1 3 0v8-4a1.5 1.5 0 0 1 3 0v6q0 7-7 7h-1q-3 0-5-3l-4-6q0-3 3-1l2 2'};
for(const b of document.querySelectorAll('[data-icon]'))b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[b.dataset.icon]+'"/></svg>');
let timer;
function toast(msg){const out=$('output');out.textContent=msg;out.className='show';clearTimeout(timer);timer=setTimeout(()=>out.className='',3000)}
const world=await start(canvas).catch(err=>{$('#loading').textContent='3D unavailable · tap to retry';canvas.onclick=()=>location.reload();throw err});
$('#loading').remove();
let resume,self='local',me={...spawn(),id:self,name:'You'},people=[me],socket,seq=0,online=false,retry,attempt=0,seqIn=-1,stick=[0,0],previous='',lastSent=0,offset=0;
const muted=new Set(),keys=new Set();
function send(op,fields={}){if(online&&socket.readyState===1)socket.send(JSON.stringify({op,seq:++seq,...fields}))}
function token(){try{return localStorage.getItem('chat_token')||''}catch{return ''}}
function connect(){
 if(document.hidden||location.hostname!=='codex-underground-alpha.misereperdue.pages.dev'&&!['localhost','127.0.0.1'].includes(location.hostname))return;
 clearTimeout(retry);
 const s=socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/underground/room');
 s.onopen=()=>{const auth=location.protocol==='https:'?token():'';s.send(JSON.stringify(auth?{op:'join',token:auth}:{op:'join',guest:true,resume}))};
 s.onmessage=e=>{
  if(socket!==s)return;
  const m=JSON.parse(e.data);
  if(m.op==='welcome'){self=m.id;resume=m.resume;seqIn=-1;attempt=0;offset=m.at-Date.now();$('#room').className='live';toast(m.guest?'Guest floor · preview only':'Misery session verified')}
  if(m.op==='state'&&m.seq>seqIn){
    seqIn=m.seq;const mine=m.people.find(p=>p.id===self);if(!mine)return;
    if(online&&Math.hypot(mine.x-me.x,mine.y-me.y)<.84){
     mine.x+=(me.x-mine.x)*.64;mine.y+=(me.y-mine.y)*.64;
    }
    me=mine;people=m.people;online=true;
    $('#online').textContent=people.length+' LIVE';
    $('#dance').classList.toggle('on',me.dance);
    if(!sheet.hidden&&$('h2').textContent==='Closet')refreshWear();
  }
  if(m.op==='say'&&!muted.has(m.id))toast((people.find(p=>p.id===m.id)?.name||'Guest')+' · '+phrases[m.i]);
 };
 s.onclose=e=>{
  if(socket!==s)return;
  online=false;people=[me];$('#room').className='';$('#online').textContent='LOCAL';
  if([4001,4002].includes(e.code)){toast('Session ended · sign in again from Misery');return}
  if(!document.hidden)retry=setTimeout(connect,Math.min(30000,1500*2**attempt++));
 };
}
connect();
window.addEventListener('storage',e=>{if(!e.key||e.key==='chat_token')location.reload()});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();toast('Graphics paused · restoring')});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
let finger=null;
const pad=$('#pad');
function stop(){stick=[0,0];finger=null;pad.firstElementChild.style.transform='';keys.clear();send('move',{x:0,y:0})}
function drag(e){
 if(e.pointerId!==finger)return;
 const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.width/2,k=Math.max(r.width*.31,Math.hypot(x,y));
 stick=[x/k,y/k];pad.firstElementChild.style.transform='translate('+stick[0]*r.width*.29+'px,'+stick[1]*r.width*.29+'px)';
}
pad.onpointerdown=e=>{if(finger!==null)return;finger=e.pointerId;pad.setPointerCapture(finger);drag(e)};
pad.onpointermove=drag;pad.onlostpointercapture=e=>{if(e.pointerId===finger)stop()};
const touches=new Map();
canvas.onpointerdown=e=>{
 world.grab();sheet.hidden=true;canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e);
};
canvas.onpointermove=e=>{
 const old=touches.get(e.pointerId);if(!old)return;
 const other=[...touches.values()].find(t=>t!==old);
 if(other){const d=t=>Math.max(18,Math.hypot(t.clientX-other.clientX,t.clientY-other.clientY));world.zoom(d(old)/d(e))}
 else world.orbit(e.clientX-old.clientX,e.clientY-old.clientY);
 touches.set(e.pointerId,e);
};
function lift(e){
 if(touches.delete(e.pointerId)&&!touches.size)world.release(.042);
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=lift;
canvas.onwheel=e=>{e.preventDefault();world.zoom(Math.exp(.001*e.deltaY));if(!touches.size)world.release(.15)};
$('#home').onclick=world.reset;
onkeydown=e=>{keys.add(e.key.toLowerCase());if(e.key==='Escape')sheet.hidden=true};
onkeyup=e=>keys.delete(e.key.toLowerCase());
onblur=()=>{stop();touches.clear();world.reset()};
document.onvisibilitychange=()=>{stop();if(document.hidden){clearTimeout(retry);socket?.close();audio?.suspend()}else{if(!socket||socket.readyState>=2)connect();if($('#audio').classList.contains('on'))audio?.resume()}};
const labels=new Map();
function labelPlayers(){
 for(const [id,b] of labels)if(!people.some(a=>a.id===id)){b.remove();labels.delete(id)}
 for(const a of people){
   if(a.id===self)continue;
   const pos=world.position(a.id);if(!pos)continue;
   let b=labels.get(a.id);
   if(!b){
     b=document.createElement('small');b.className='tag';b.textContent=a.name;
     $('#stage').append(b);labels.set(a.id,b);
   }
   b.style.transform='translate('+pos[0]+'px,'+pos[1]+'px) translate(-50%,-100%)';
 }
}
let last=performance.now();
function tick(now){
 const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(.08,elapsed);last=now;
 const down=(a,b)=>+(keys.has(a)||keys.has(b));
 const [vx,vy]=world.direction(stick[0]+down('d','arrowright')-down('a','arrowleft'),stick[1]+down('s','arrowdown')-down('w','arrowup'));
 const len=Math.max(1,Math.hypot(vx,vy)),x=Math.round(vx/len*100)/100,y=Math.round(vy/len*100)/100;
 step(me,x,y,dt);
 const input=x+','+y;
 if(now-lastSent>58&&(input!==previous||now-lastSent>(x||y?120:5000))){send('move',{x,y});lastSent=now;previous=input}
 world.render(people,self,dt,(Date.now()%600000+offset)/1000,elapsed);if(people.length>1||labels.size)labelPlayers();requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
function open(title){stop();$('h2').textContent=title;body.replaceChildren();sheet.hidden=false}
function row(text,action){
 const node=document.createElement(action?'button':'p');node.textContent=text;if(action)node.onclick=action;body.append(node);return node;
}
$('#close').onclick=()=>sheet.hidden=true;
$('#dance').onclick=()=>{if(online)send('dance');else me.dance=!me.dance;$('#dance').classList.toggle('on',me.dance)};
$('#act').onclick=()=>{
 const d=([,x,y,h])=>Math.hypot(me.x-x,me.y-y,me.h-h),near=staff.slice().sort((a,b)=>d(a)-d(b))[0];
 if(me.x< -3&&me.h<1&&me.y> -2)return toast('Bar · house service coming soon');
 toast(d(near)<2?near[0]+' · '+({Host:'Find the stairs on the right',DJ:'Tonight’s set · Midnight Signal',Security:'This floor is a safe zone',Concierge:'Private suites are closed'}[near[0]]||'Enjoy the night'):'44 Toronto · '+(me.h>2.7?'Mezzanine':'Main floor'));
};
$('#chat').onclick=()=>{open('Quick chat');for(const [i,text] of phrases.entries())row(text,()=>{if(online)send('say',{i});else toast('Chat requires a live room');sheet.hidden=true})};
function refreshWear(){[...body.querySelectorAll('button')].forEach((b,i)=>{const on=!!(me.wear&1<<i);b.classList.toggle('on',on);b.querySelector('span').textContent=on?'On':'Off'})}
$('#bag').onclick=()=>{
 open('Closet');
 ['Tech Fleece Windrunner','Tech Fleece joggers','Pro Hyperwarm Hood','Air Force 1 ’07'].forEach((text,i)=>{
   const b=row(text,()=>{if(online)send('wear',{slot:i});else{me.wear^=1<<i;refreshWear()}});
   const img=new Image();img.src='./'+slots[i]+'.png';img.alt='';b.prepend(img);b.append(document.createElement('span'));
 });refreshWear();row('Starter set · Free forever');
};
$('#room').onclick=$('#players').onclick=()=>{
 open('On the floor');
 for(const p of people){
   if(p.id===self)row(p.name+' · You');
   else row(p.name+(muted.has(p.id)?' · Unmute':' · Mute'),()=>{if(muted.has(p.id))muted.delete(p.id);else muted.add(p.id);$('#players').click()});
 }
 row(online?'Guest rooms and verified rooms are separate.':'Local rehearsal · No live connection');
};
$('#settings').onclick=()=>{
 open('UNDERGROUND · Alpha');
 row('Drag to orbit, pinch to zoom. Release to return to your view. Use the stick or WASD to move.');
 row('Open tonight · Main floor, DJ stage, west bar, booths and mezzanine.');
 row('In development · East bars, Exchange, suites, lounge, Vault, tunnels, backstage, combat, trading, crews and progression.');
 row('44 Toronto inspired · Layout is fictional. No Stars or purchases.');
 const stats=world.stats();row(stats.fps+' FPS · '+stats.draws+' draws · '+Math.round(stats.triangles/1000)+'k triangles');
 row('Leave club',()=>{socket?.close();location.href='/'});
};
let audio;
$('#audio').onclick=async()=>{
 if(!audio){
  audio=new AudioContext();
  const bus=audio.createGain();bus.connect(audio.destination);
  let prior=-1;
  setInterval(()=>{
   if(audio.state!=='running')return;
   const beat=Math.floor((Date.now()+offset)/125);if(prior===beat)return;prior=beat;
   const i=beat%32,now=audio.currentTime;
   bus.gain.value=.18/(1+Math.hypot(me.x,me.y-4)*.15);
   const hit=(hz,dur,vol,wave,drop)=>{
    const osc=audio.createOscillator(),g=audio.createGain();osc.type=wave;osc.frequency.value=hz;
    if(drop)osc.frequency.exponentialRampToValueAtTime(drop,now+dur);
    g.gain.setValueAtTime(vol,now);g.gain.exponentialRampToValueAtTime(.0001,now+dur);
    osc.connect(g);g.connect(bus);osc.start(now);osc.stop(now+dur);
   };
   if(i%4===0)hit(140,.22,.93,'sine',36);
   if(i%4===2)hit(7100,.036,.044,'triangle',3200);
   if([0,3,6,10,14].includes(i%16))hit([55,49,41.2,46.25][Math.floor(i/8)],.47,.54,'triangle');
   if(i%8===3||i===13)hit([330,392,494,293][Math.floor(i/8)],.61,.18,'sine');
  },30);
 }
 const on=$('#audio').classList.toggle('on');if(on)await audio.resume();else await audio.suspend();
};
