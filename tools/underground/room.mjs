import {spawn,step,phrases} from '../../underground/sim.mjs';
const origin='https://codex-underground-alpha.misereperdue.pages.dev';
export default {fetch(req,env){
 const url=new URL(req.url);
 if(url.pathname!='/room'||req.headers.get('Origin')!==origin||req.headers.get('Upgrade')!=='websocket')return new Response('Preview only',{status:403});
 return env.CLUB.get(env.CLUB.idFromName('club-v1')).fetch(req);
}};
export class Club{
 constructor(ctx){this.ctx=ctx;this.players=new Map();this.recent=new Map();this.seq=0;this.pending=0}
 fetch(){
   if(this.players.size+this.pending>=24)return new Response('Full',{status:503});
   const [client,ws]=Object.values(new WebSocketPair());ws.accept();this.pending++;
   let lastSeen=Date.now(),joined=false,attempt=false,closed=false,t=0,count=0,seq=-1,lastChat=0;
   const timeout=setTimeout(()=>ws.close(4001,'Login required'),7000);
   const leave=()=>{
     if(closed)return;closed=true;clearTimeout(timeout);
     if(!joined)this.pending--;
     const prev=this.players.get(ws);
     if(prev){
       if(this.recent.size>=64)this.recent.delete(this.recent.keys().next().value);
       this.recent.set(prev.key,{name:prev.name,body:prev.body,expires:Date.now()+90000});
     }
     this.players.delete(ws);
     if(!this.players.size){clearInterval(this.timer);this.timer=null}
   };
   ws.addEventListener('close',leave);ws.addEventListener('error',leave);
   ws.addEventListener('message',async({data})=>{
    try{
     if(typeof data!=='string'||data.length>2048)throw Error();
     const now=lastSeen=Date.now();if(now-t>1000){t=now;count=0}if(++count>36)throw Error();
     const m=JSON.parse(data);
     if(!joined){
       if(attempt||m.op!=='join')throw Error();attempt=true;
       let key,name,guest=false;
       if(m.token){
         if(typeof m.token!=='string')throw Error();
         const res=await fetch('https://api.misereperdue.com/api/me',{headers:{Authorization:'Bearer '+m.token},redirect:'manual'});
         if(!res.ok)throw Error();
         const {user}=await res.json();
         if(!Number.isSafeInteger(user?.numId)||!user.username)throw Error();
         key='user:'+user.numId;name='@'+user.username;
       }else if(m.guest===true&&m.token===undefined){guest=true;
         key=typeof m.resume==='string'&&!m.resume.startsWith('user:')&&this.recent.get(m.resume)?.expires>now?m.resume:crypto.randomUUID();
         name='Guest '+key.slice(0,4)}
       else throw Error();
       const saved=guest?null:await this.ctx.storage.get(key);
       if(closed)return;
       for(const [other,p] of this.players)if(p.key===key){other.close(4002,'Other session');this.players.delete(other)}
       const id=crypto.randomUUID().slice(0,12);
       const prev=this.recent.get(key);this.recent.delete(key);
       const body={...spawn(),...saved};
       if(prev?.expires>now)Object.assign(body,prev.body);
       else {
        for(let i=0;i<24;i++){
         const x=[0,1,-1,2,-2,3,-3,4][i%8]*.88,y=-2.6-Math.floor(i/8)*1.16;
         if(![...this.players.values()].some(q=>Math.hypot(q.body.x-x,q.body.y-y)<.78)){
          body.x=x;body.y=y;break;
         }
        }
       }
       const player={alive:()=>Date.now()-lastSeen<45000,id,key,name,guest,body,ax:0,ay:0,at:0};
       this.players.set(ws,player);joined=true;this.pending--;clearTimeout(timeout);
       ws.send(JSON.stringify({op:'welcome',id,guest,resume:guest?key:undefined,at:Date.now()}));
       if(!this.timer){this.last=Date.now();this.timer=setInterval(()=>this.tick(),67)}
       return;
     }
     const p=this.players.get(ws);
     if(!p||!Number.isSafeInteger(m.seq)||m.seq<=seq)return;seq=m.seq;
     if(m.op==='move'&&Number.isFinite(m.x)&&Number.isFinite(m.y)&&Math.abs(m.x)<=1&&Math.abs(m.y)<=1){
       p.ax=m.x;p.ay=m.y;p.at=now;if(m.x||m.y)p.body.dance=false;
     }else if(m.op==='dance')p.body.dance=!p.body.dance;
     else if(m.op==='wear'&&Number.isInteger(m.slot)&&m.slot>=0&&m.slot<4&&now-(p.change||0)>240){
       p.body.wear^=1<<m.slot;p.change=now;
       if(!p.guest)await this.ctx.storage.put(p.key,{wear:p.body.wear});
     }else if(m.op==='say'&&Number.isInteger(m.i)&&phrases[m.i]&&now-lastChat>1600){
       lastChat=now;this.send({op:'say',id:p.id,i:m.i},p.guest);
     }
    }catch{leave();ws.close(4001,'Invalid session or input')}
   });
   return new Response(null,{status:101,webSocket:client});
 }
 send(m,guest){
   const data=JSON.stringify(m);
   for(const [s,p] of this.players)if(p.guest===guest)try{s.send(data)}catch{s.close()}
 }
 tick(){
   const now=Date.now(),dt=Math.min(.12,(now-this.last)/1000);this.last=now;this.seq++;
   const rooms=[[],[]];
   for(const [socket,p] of this.players){
     if(!p.alive()){socket.close(4003,"Idle");this.players.delete(socket);continue}
     if(now-p.at<310)step(p.body,p.ax,p.ay,dt);
     rooms[+p.guest].push({id:p.id,name:p.name,...p.body});
   }
   if(!this.players.size){clearInterval(this.timer);this.timer=null}
   rooms.forEach((people,i)=>{if(people.length)this.send({op:'state',seq:this.seq,people},!!i)});
 }
}
