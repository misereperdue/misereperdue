// Inspect actual WebGL silhouettes from the real Shop product routes; there are no checkout writes.
const assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright'), fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'), host='https://misereperdue.com', mode=process.env.MP_ENGINE||'chromium';
const files={
 'mask3d':['n.render(p, d),','n.domElement','d'],
 'vip3d':['r.render(l, d),','r.domElement','d'],
 'stars3d':['renderer.render(scene, camera);','renderer.domElement','camera']
};
(async()=>{const b=mode==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const theme of (process.env.THEMES||'light,dark').split(',')){
const w=+(process.env.WIDTH||390);
const c=await b.newContext({...w<600?devices['iPhone 13']:{},viewport:{width:w,height:w<600?844:900},deviceScaleFactor:1,colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
await c.addInitScript(theme=>{
 localStorage.setItem('mp_theme',theme);sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');
 window.frameSamples={};window.snapMode='initial';window.takeMeasure=(name,src,camera)=>{
  const stage=src.parentElement;
  const key=name+(stage.dataset.pack?'-'+stage.dataset.pack.replace(/[^0-9]/g,''):'')+'-'+snapMode;
  if(frameSamples[key])return;
  const w=src.width,h=src.height, cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(src,0,0);
  const rgba=ctx.getImageData(0,0,w,h).data;let [x0,y0,x1,y1,count]=[w,h,0,0,0];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(rgba[(y*w+x)*4+3]<120)continue;count++;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
  if(count>180)frameSamples[key]={key,size:[w,h],ink:[x0,y0,x1,y1],span:[x1-x0+1,y1-y0+1],camera:camera.position.toArray(),paint:count};
 };
},theme);
await c.routeWebSocket(/api\.misereperdue\.com/,()=>{});
await c.route('**/*',async r=>{
 const u=new URL(r.request().url());
 if(u.origin!==host)return r.fulfill({json:{ok:true,user:null,messages:[]},headers:{'access-control-allow-origin':'*'}});
 const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpeg':'image/jpeg','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.woff2':'font/woff2'};
 const mod=u.pathname.match(/^\/js\/(mask3d|vip3d|stars3d)\.js$/)?.[1];
 if(mod){
   const [at,canvas,cam]=files[mod];let s=fs.readFileSync(path.join(root,'src/js',mod+'.js'),'utf8');
   const tail=at.at(-1),hook='window.takeMeasure&&window.takeMeasure('+JSON.stringify(mod)+','+canvas+','+cam+')'+tail;
   return r.fulfill({body:s.replace(at,at+' '+hook),contentType:'application/javascript'});
 }
 const f=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
 if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:types[path.extname(f)]||'application/octet-stream'});
 return r.fulfill({status:404,body:''});
});
const p=await c.newPage();p.on('pageerror',e=>console.log('page error',e.message));
for(const [handle,mod] of [['misery-v_v-sleeping-mask','mask3d'],['membership','vip3d'],['stars','stars3d']]){
 await p.goto(host+'/#shop');const tile=p.locator('[data-product]').filter({has:p.locator('.tile-wrap.is-'+{mask3d:'mask',vip3d:'vip',stars3d:'stars'}[mod])}).first();await tile.waitFor();if(w<600)await tile.tap();else await tile.click();
 const stage=p.locator('#product.on .vip-3d-stage');
 await stage.waitFor();await p.waitForFunction(mod=>Object.keys(frameSamples).some(k=>k.startsWith(mod+'-')),mod,{timeout:35000});
 if(process.env.SHOTS)await stage.screenshot({path:'/tmp/mp-render-shots/'+process.env.SHOTS+'-'+mode+'-'+w+'-'+theme+'-'+mod+'.png',timeout:30000});
 if(mod==='stars3d'){
   for(const n of ['500','1100','2400','6500']){
    const label=Number(n).toLocaleString('en-US');
    const opt=p.locator('#product.on .stars-packs [data-size="'+label+'"]');
    assert.equal(await opt.count(),1,'public pack option '+n);
    await opt.evaluate(e=>e.click());
    await p.waitForFunction(n=>Object.keys(frameSamples).some(k=>k==='stars3d-'+n+'-initial'),n,{timeout:20000});
   }
 }
 const data=await p.evaluate(()=>Object.values(frameSamples));
 if(mod==='stars3d'){
   const mask=data.find(d=>d.key==='mask3d-initial');
   assert.equal(data.length,6,'Mask, VIP and all four sellable Stars packs were rendered');
   for(const {key,size,span,ink} of data){
     assert.deepEqual(size,mask.size,key+' uses exactly the Mask frame size');
     const relative=Math.max(...span)/Math.max(...mask.span);
     assert.ok(relative>=.92&&relative<=1.08,key+' matches Mask silhouette scale: '+relative.toFixed(3));
     assert.ok(ink[0]>4&&ink[1]>4&&ink[2]<size[0]-5&&ink[3]<size[1]-5,key+' is not clipped');
   }
   console.log(theme,w,data.map(({key,size,span})=>[key,size.join('×'),span.join('×')]));
 }

}
await c.close();
}}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
