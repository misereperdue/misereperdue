// Blender floor coordinates, in metres. Camera yaw is local only.
export const slots=['wind','tech','warm','force'];
export const phrases=['Meet me at the bar','On my way','Run it back','Nice fit','Upstairs?','Let’s dance','What’s good?','See you later'];
export const staff=[
 ['DJ',0,4.97,.46],['Bartender',-6.54,.6,0],['Host',-2.65,-5.9,0],
 ['Security',3.92,-1.33,0],['Guest',-1.77,1.16,0],['Guest',1.58,.98,0],
 ['Guest',-2.15,-1.43,0],['Guest',1.95,-1.53,0],['Concierge',3.42,5.37,2.79]
];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function floor(x,y){
 if(x>4.95&&x<6.84&&y>=-.63&&y<4.37)return Math.ceil((y+.63)/.33)*.186;
 if(y>=4.37 || (x<-4.63&&y>-.32))return 2.79;
 if(Math.abs(x)<3.46&&y>2.92)return Math.min(.46,.16*(1+Math.floor((y-2.92)/.24)));
 return 0;
}
function fits(p,x,y){
 const h=floor(x,y);
 if(Math.abs(x)>7.28||y< -7||y>6.74||Math.abs(h-p.h)>.24)return false;
 if(h>=2.78){
   if(y>5.99||y>4.68&&y<5.85&&[-5.6,-2.1,1.5,5.1].some(a=>Math.abs(x-a)<.86))return false;
   if(x<-5.78&&y<2.04)return false;
 }else{
   if(Math.abs(x)>4.11&&y< -2.61||x< -4.02&&y> -2.15||Math.abs(x)<3.43&&y>3.27)return false;
   if(y>-.65&&y<4.37&&x>4.6&&x<7.15&&(x<5.29||x>6.49))return false;
 }
 return !staff.some(([,a,b,z])=>Math.abs(h-z)<.5&&(x-a)**2+(y-b)**2<.35);
}
export function step(p,x,y,dt){
 const d=Math.hypot(x,y); if(!d)return;
 const n=Math.max(1,Math.ceil(dt*42)),k=dt*3.32/(n*Math.max(1,d));
 p.yaw=Math.atan2(x,-y);
 for(let i=0;i<n;i++){
   if(fits(p,p.x+x*k,p.y)){p.x+=x*k;p.h=floor(p.x,p.y)}
   if(fits(p,p.x,p.y+y*k)){p.y+=y*k;p.h=floor(p.x,p.y)}
 }
}
export function spawn(){return {x:0,y:-2.6,h:0,yaw:0,wear:15,dance:false}}
