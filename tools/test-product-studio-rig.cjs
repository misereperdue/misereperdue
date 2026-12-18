const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { chromium } = require(process.env.MP_PLAYWRIGHT || "playwright");
const root = path.resolve(__dirname, "..");
const dir = process.env.MP_STUDIO_SHOTS;
const origin = "https://preview.test";
const types = {".html":"text/html",".js":"text/javascript",".css":"text/css",".jpg":"image/jpeg",".webp":"image/webp",".avif":"image/avif",".glb":"model/gltf-binary",".svg":"image/svg+xml",".woff2":"font/woff2",".json":"application/json"};
const mode = process.env.MP_STUDIO_BASELINE ? "baseline" : "studio";
const sizes = [100,500,1100,2400,6500];
const scripts=["vip","mask","stars"];
const body = '<main id="stage" style="margin:auto;position:relative;width:360px;height:348px"></main>';
async function run() {
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try {
 for(const theme of ["dark","light"]){
  const c=await b.newContext({viewport:{width:390,height:520},isMobile:true,hasTouch:true,colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});
  const p=await c.newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));const served=[];
  await c.route("**/*",r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin)return r.abort();
   if(u.pathname==="/__studio-test")return r.fulfill({contentType:"text/html",body:'<!doctype html><html data-theme="'+theme+'"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="background:'+(theme==="light"?"#f5f6fb":"#080f26")+'">'+body+scripts.map(x=>'<script src="/js/'+x+'3d.js"></script>').join("")});
   if(u.pathname==="/js/product-studio.js")served.push(u.pathname);
   const file=path.join(root,u.pathname);
   return fs.existsSync(file)&&fs.statSync(file).isFile()?r.fulfill({path:file,contentType:types[path.extname(file)]}):r.fulfill({status:404,body:""});
  });
  for(const [kind,pack,mini] of [["vip",0],["mask",0],...sizes.map(n=>["stars",n]),["vip",0,true],["mask",0,true],["stars",500,true]].map((a,i)=>[...a.slice(0,2),i>=7])){
   await p.goto(origin+"/__studio-test");
   const name={vip:"MPVip3D",mask:"MPMask3D",stars:"MPStars3D"}[kind];
   await p.evaluate(({kind,name,pack,mini})=>{const s=document.querySelector("#stage");if(pack)s.dataset.pack=pack;
     if(mini)s.setAttribute("data-checkout-model","");
     window[name].mount(s,kind==="vip"?{handle:()=>"studio",id:()=>248}:undefined);
   },{kind,name,pack,mini});
   const canvas=p.locator("#stage canvas");await canvas.waitFor({state:"visible",timeout:18000});
   await p.waitForFunction(()=>{const s=document.querySelector("#stage");return s.querySelector("canvas") && !s.querySelector("img[data-vip-still],img[data-mask-still],img[data-stars-still]");});
   assert.equal(await canvas.count(),1);if(mini)await p.locator("#stage[data-checkout-model-ready]").waitFor();
   if(dir){const snap=await p.locator("#stage").screenshot({path:path.join(dir,mode+"-"+theme+"-"+kind+pack+(mini?"-mini":"")+".png")});assert.ok(snap.length>1500);}
  }
  assert.ok(process.env.MP_STUDIO_BASELINE ? !served.length : served.length>0,"first-party studio reflection rig is loaded");
  assert.deepEqual(errors,[]);await c.close();console.log(theme+" device: VIP, Mask, and Stars layouts mounted");
 }
 }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exit(1);});
