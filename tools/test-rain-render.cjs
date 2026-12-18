// Exercise the same renderer used by the worker and main-thread fallback.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/js/rain.js'),'utf8');
class Canvas{
 constructor(w=1,h=1){this.width=w;this.height=h;this.strokes=[];this.cloudY=[];this.blends=[];}
 getContext(){
  const c=this, gradient=()=>({addColorStop(){}});
  return {
   set globalCompositeOperation(value){c.blends.push(value);},
   createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},
   drawImage(image,x,y){if(image.width===192)c.cloudY.push(y);},
   stroke(){c.strokes.push({width:this.lineWidth,cap:this.lineCap});},
   createLinearGradient:gradient,createRadialGradient:gradient,
   beginPath(){},moveTo(){},lineTo(){},arc(){},fill(){},fillRect(){},
   putImageData(){},setTransform(){},save(){},restore(){},translate(){},scale(){}
  };
 }
}
function run(theme,reduced=false){
 const cv=new Canvas(),q=[];
 const self={postMessage(){},requestAnimationFrame(fn){return q.push(fn);}};
 const env=vm.createContext({self,OffscreenCanvas:Canvas,performance:{now:()=>0}});
 vm.runInContext('Math.random=()=>0.2;\n'+source,env);
 self.onmessage({data:{type:'init',canvas:cv,state:{w:390,h:176,ext:16,dpr:3,coarse:true,visible:true,theme,reduced}}});
 function step(ms){const fn=q.shift();assert.ok(fn);fn(ms);}
 return {cv,q,self,step};
}
for(const theme of ['dark','light']){
 const {cv,step,self}=run(theme);
 assert.equal(cv.width,585,'mobile backing canvas remains capped at 1.5x');
 cv.strokes.length=0;cv.cloudY.length=0;step(1000);
 const cloudY=cv.cloudY.slice(),rain=cv.strokes;
 assert.ok(rain.length>=3&&rain.length<=6,'rain stays within six batched paths');
 assert.ok(rain.every(s=>s.width<=1&&s.cap==='butt'),'rain should not be drawn as thick rounded dashes: '+JSON.stringify(rain));
 cv.blends.length=0;cv.cloudY.length=0;
 self.onmessage({data:{type:'flash'}});step(1034);
 assert.ok(!cv.blends.includes('lighter'),'lightning must not add a bright wash over the whole header');
 assert.deepEqual([...new Set(cv.cloudY)],[...new Set(cloudY)],'the sky stays anchored during lightning');
 const quiet=run(theme,true);
 quiet.self.onmessage({data:{type:'flash'}});
 assert.equal(quiet.q.length,0,'reduced motion never schedules lightning');
}
console.log('Rain layers and bounded lightning checked in both themes.');
