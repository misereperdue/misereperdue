// Log zoom makes pinching in and out symmetrical. The spring is solved in
// continuous time so its settling time is independent of display refresh.
export const home=Object.freeze([.64,.58,Math.log(13.1)]);
export function makeCamera(reduced=false){
 const pose=[...home],target=[...home],speed=[0,0,0];
 let returning=false,delay=0;
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 function grab(){
   if(returning){target.splice(0,3,...pose);speed.fill(0)}
   returning=false;delay=0;
 }
 function release(wait=0){
   delay=wait;
   if(wait)return;
   returning=true;
   const delta=pose[0]-home[0];
   pose[0]=home[0]+Math.atan2(Math.sin(delta),Math.cos(delta));
   speed.fill(0);target.splice(0,3,...home);
   if(reduced)pose.splice(0,3,...home);
 }
 function frame(dt){

   for(let i=0;i<3;i++){
     const d=pose[i]-target[i];
     if(!returning){
       pose[i]=reduced?target[i]:target[i]+d*Math.exp(-dt*62);
     }else{
       const decay=Math.exp(-dt*12),v=speed[i]+12*d;
       pose[i]=target[i]+(d+v*dt)*decay;
       speed[i]=(speed[i]-12*v*dt)*decay;
     }
     if(Math.abs(pose[i]-target[i])<.00015){pose[i]=target[i];speed[i]=0}
   }
   if(delay>0&&(delay-=dt)<=0)release();
   return [pose[0],pose[1],Math.exp(pose[2])];
 }
 return {grab,release,frame,
  orbit(dx,dy){grab();target[0]+=dx*.009;target[1]=clamp(target[1]+dy*.004,.35,1.14)},
  zoom(k){if(!(k>0))return;grab();target[2]=clamp(target[2]+Math.log(k),Math.log(5.6),Math.log(25))}
 };
}
