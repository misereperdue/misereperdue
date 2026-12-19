const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const root=path.resolve(__dirname,'..'), origin='https://misereperdue.com';
const engine=process.env.MP_ENGINE||'chromium', bake=process.env.BAKE_MASK_POSTER==='1';
const assets={'light':'/img/mask-stage-overhead-light.webp','dark':'/img/mask-stage-overhead-dark.webp'};
const artifacts=process.env.MP_TEST_ARTIFACTS;
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.woff2':'font/woff2'};

(async()=>{
  const browser=engine==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    for(const theme of ['dark','light']){
      const context=await browser.newContext(bake?{viewport:{width:750,height:500},deviceScaleFactor:1}:{...devices['iPhone 13'],
        viewport:{width:390,height:844},deviceScaleFactor:1,colorScheme:theme,serviceWorkers:'block'});
      try{
        let releaseTextures;
        const textureGate=new Promise(resolve=>{releaseTextures=resolve;});
        if(bake)releaseTextures();
        await context.addInitScript(theme=>{
          localStorage.setItem('mp_theme',theme); sessionStorage.setItem('mp-splash-shown','1'); sessionStorage.setItem('rc_later','1');
          window.maskFrame=(canvas,pose)=>{
            if(!window.maskFirst)window.maskFirst={png:canvas.toDataURL(),webp:canvas.toDataURL('image/webp',0.92),pose:[pose.x,pose.y,pose.z]};
            window.maskPose=[pose.x,pose.y,pose.z];
          };
        },theme);
        await context.routeWebSocket(/api\.misereperdue\.com/,()=>{});
        await context.route('**/*',async route=>{
          const u=new URL(route.request().url());
          if(u.origin!==origin)return route.fulfill({json:{ok:true,user:null,messages:[]},headers:{'access-control-allow-origin':'*'}});
          if(u.pathname==='/__bake_mask')return route.fulfill({contentType:'text/html',body:
            '<html data-theme="'+theme+'"><body style="margin:0"><div id="stage" style="width:750px;height:500px"></div><script src="/js/mask3d.js"></script><script>MPMask3D.mount(document.getElementById("stage"));</script></body></html>'});
          if(u.pathname==='/js/mask3d.js'){
            const source=fs.readFileSync(path.join(root,'src/js/mask3d.js'),'utf8');
            assert.ok(source.includes('n.render(p, d),'));
            return route.fulfill({body:source.replace('n.render(p, d),','n.render(p, d), window.maskFrame(n.domElement,R.rotation),'),contentType:'application/javascript'});
          }
          const file=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
          if(/^\/img\/mask-3d-.+\.jpg$/.test(u.pathname))await textureGate;
          return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file,contentType:types[path.extname(file)]||'application/octet-stream'}):route.fulfill({status:404,body:''});
        });
        const p=await context.newPage();
        if(bake){
          await p.goto(origin+'/__bake_mask',{waitUntil:'domcontentloaded'});
          await p.waitForFunction(()=>window.maskFirst?.webp?.startsWith('data:image/webp;'),null,{timeout:40000});
          const webp=await p.evaluate(()=>maskFirst.webp);
          fs.writeFileSync(path.join(root,assets[theme]),Buffer.from(webp.split(',')[1],'base64'));
          console.log('Baked',assets[theme]);
          continue;
        }
        await p.goto(origin+'/#shop');
        const tile=p.locator('[data-product]').filter({has:p.locator('.tile-wrap.is-mask')}).first();
        await tile.tap();
        const stage=p.locator('#product.on .mask-3d .vip-3d-stage'), still=stage.locator('[data-mask-still]');
        await still.waitFor();
        const posterSrc=await still.evaluate(async image=>{await image.decode();return image.src;});
        if(artifacts)await stage.screenshot({path:path.join(artifacts,engine+'-'+theme+'-first.png')});
        // Wait beyond the 2.6s idle-spin delay: texture loading must not
        // consume the time where the static and first live poses match.
        await p.waitForTimeout(2750);
        assert.equal(await p.evaluate(()=>!!window.maskFirst),false,'no canvas render before textures complete');
        assert.equal(await stage.locator('canvas:visible').count(),0,'no half-rendered canvas in front of the poster');
        releaseTextures();
        await p.waitForFunction(()=>!!window.maskFirst,null,{timeout:40000});
        const diff=await p.evaluate(async posterSrc=>{
          async function pixels(src,w,h){
            const image=new Image();image.src=src;await image.decode();
            const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
            const g=canvas.getContext('2d',{willReadFrequently:true}), factor=Math.min(w/image.naturalWidth,h/image.naturalHeight);
            const iw=image.naturalWidth*factor, ih=image.naturalHeight*factor;
            g.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih);
            return g.getImageData(0,0,w,h).data;
          }
          const rendered=new Image();rendered.src=maskFirst.png;await rendered.decode();
          const w=rendered.naturalWidth,h=rendered.naturalHeight;
          const [a,b]=await Promise.all([pixels(posterSrc,w,h),pixels(maskFirst.png,w,h)]);
          let rgb=0, alpha=0, ink=0, union=0;
          for(let i=0;i<a.length;i+=4){
            if(a[i+3]>120||b[i+3]>120)union++;
            if(a[i+3]>120&&b[i+3]>120){
              ink++;
              for(let j=0;j<3;j++)rgb+=Math.abs(a[i+j]-b[i+j]);
            }
            alpha+=Math.abs(a[i+3]-b[i+3]);
          }
          return {ink, rgb:rgb/(ink*3), alpha:alpha/(union*255), firstPose:maskFirst.pose};
        },posterSrc);
        console.log(engine,theme,diff);
        assert.ok(diff.ink>1800,'actual Mask is rendered');
        assert.ok(diff.rgb<8&&diff.alpha<.08,'static poster must match first rendered lighting and pose');
        assert.equal(new URL(posterSrc).pathname,assets[theme],'fresh poster URL matches active site theme');
        assert.ok(Math.abs(diff.firstPose[1]+.35)<.0001,'first live pose remains at the poster angle');
        assert.equal(await still.count(),0,'poster removed only when canvas has rendered');
        const canvas=stage.locator('canvas'); await canvas.waitFor();
        if(artifacts)await stage.screenshot({path:path.join(artifacts,engine+'-'+theme+'-live.png')});
        const box=await canvas.boundingBox(), x=box.x+box.width/2, y=box.y+box.height/2;
        const before=await p.evaluate(()=>maskPose[1]);
        await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+28,y,{steps:3});await p.mouse.up();
        await p.waitForFunction(before=>Math.abs(maskPose[1]-before)>.13,before);
      }finally{await context.close();}
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
