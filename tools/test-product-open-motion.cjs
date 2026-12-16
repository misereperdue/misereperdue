// Real Shop entry, including VIP holding its front artwork until the first textured 3D frame.
const { strict: assert } = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const pw = require('playwright');
const ROOT = path.resolve(__dirname,'..'), ORIGIN = 'https://misereperdue.com';
const MIME = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.avif':'image/avif'};
const engine=process.env.MP_ENGINE || 'webkit', out=process.env.MP_SHOTS, gate=!!process.env.MP_GATE_ONLY;
const catalog=[
  {id:'p-vip',handle:'membership',name:'Membership',image:'img/vip-card-light.jpg',images:['img/vip-card-light.jpg']},
  {id:'p-gallery',handle:'fixture-gallery',name:'Gallery fixture',image:'img/vip-card-front.png',images:['img/vip-card-front.png','img/vip-card-back.png']}
].map(p=>({...p,price:10,currency:'CAD',available:true,sizes:['one']}));
(async()=>{
  const b=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {});
  try {
    for (const [theme,reduce,noGL] of [['dark',false,false],['light',false,true],['dark',true,true]]) {
      const c=await b.newContext({...pw.devices['iPhone 13'],viewport:{width:390,height:844},colorScheme:theme,reducedMotion:reduce?'reduce':'no-preference', serviceWorkers:'block'});
      await c.addInitScript(({catalog,theme,noGL})=>{
        localStorage.setItem('mp_products_cache_v4',JSON.stringify(catalog));
        localStorage.setItem('mp_theme',theme);
        sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
        if(noGL){const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:native.call(this,type,...args);};}
      },{catalog,theme,noGL});
      await c.routeWebSocket(/api\.misereperdue\.com/,()=>{});
      await c.route('**/*',async route=>{
        const u=new URL(route.request().url());
        if(u.origin===ORIGIN){
          if(u.pathname==='/data/catalog.json')return route.fulfill({status:404,body:''});
          const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
          return fs.existsSync(f)&&fs.statSync(f).isFile() ? route.fulfill({path:f,contentType:MIME[path.extname(f)]||'application/octet-stream'}) : route.fulfill({status:404,body:''});
        }
        return route.fulfill({json:{ok:true,user:null,messages:[],data:{products:{edges:[]}}},headers:{'access-control-allow-origin':'*'}});
      });
      const p=await c.newPage();
      let release;
      const held=new Promise(resolve=>release=resolve);
      if(!noGL) await c.route('**/img/vip-member-pass-preview.glb*',async r=>{
        await held;
        return r.fulfill({path:path.join(ROOT,'img/vip-member-pass-preview.glb'),contentType:'model/gltf-binary'});
      });
      for(const [handle,id] of [['membership','p-vip'],['fixture-gallery','p-gallery']]){
        await p.goto(ORIGIN+'/#shop');
        const tile = p.locator('[data-product="'+handle+'"],[data-product="'+id+'"]').first();
        await tile.waitFor();
        if(handle==='membership') await p.evaluate(()=>{
          // Record whether real renderer insertion overlaps the foreground animation.
          window.__vipMountTimes=[];
          const orig=Element.prototype.appendChild;
          Element.prototype.appendChild=function(el){
            if(this.matches?.('.vip-pass-stage .vip-3d-stage') && el.nodeName==='CANVAS')
              window.__vipMountTimes.push(document.querySelector('#product-view')?.getAnimations({subtree:true}).some(a=>a.id==='shop-product-detail' && a.playState==='running'));
            return orig.call(this,el);
          };
        });
        if(gate && handle==='membership') await p.evaluate(()=>{
          window.__vipInit=[];
          window.MPVip3D={mount(stage){
            const anim=document.querySelector('#product-view')?.getAnimations({subtree:true}).some(a=>a.id==='shop-product-detail' && a.playState==='running');
            window.__vipInit.push({on:!!stage.closest('#product.on'),anim});
            return ()=>{};
          }};
        });
        await tile.tap();
        await p.locator('#product.on #product-view .shop-product-head').waitFor({state:'attached',timeout:8000});
        const result=await p.evaluate(()=>{
            const panel=document.querySelector('#product.on'), view=panel?.querySelector('#product-view');
            const read=id=>{
              const anim=view?.getAnimations({subtree:true}).find(a=>a.id===id), effect=anim?.effect;
              if(!effect)return null;
              return {duration:effect.getTiming().duration,delay:effect.getTiming().delay,opacity:Number(effect.getKeyframes()[0].opacity)};
            };
            return {panel:!!panel,detail:read('shop-product-detail'),gallery:read('shop-product-lift'),
              stage:!!view?.querySelector('.mp-product-stage-enter'),clone:!!document.querySelector('.mp-product-hero')};
        });
        assert.deepEqual(result,{panel:true,detail:reduce?null:{duration:330,delay:0,opacity:.28},gallery:reduce||handle==='membership'?null:{duration:390,delay:0,opacity:.58},stage:!reduce&&handle==='membership',clone:false});
        if(handle==='membership'){
          const still=p.locator('.vip-3d-stage > img'), canvas=p.locator('.vip-3d-stage > canvas');
          await still.waitFor({state:'visible'});
          assert.equal(await still.getAttribute('src'),'/img/vip-pass-stage-studio.webp');
          assert.equal(await still.evaluate(e=>getComputedStyle(e).animationDuration),reduce?'0s':'0.28s');
          await p.waitForFunction(()=>document.querySelector('.vip-3d-stage img[data-vip-still]')?.naturalWidth>0);
          if(out)await p.screenshot({path:path.join(out,engine+'-'+theme+'-'+(reduce?'reduce':'normal')+'-vip-still.png')});
          if(gate){
            await p.waitForFunction(()=>window.__vipInit.length===1);
            // Cached renderer still runs only once the page is current and done
            // moving. Under Reduce Motion there is no entrance to wait for.
            assert.deepEqual(await p.evaluate(()=>window.__vipInit),[{on:true,anim:false}]);
          }else if(!noGL){
            assert.equal(await canvas.isVisible(),false,'no black silhouette while the model is loading');
            release();
            await canvas.waitFor({state:'visible'});
            assert.ok((await p.evaluate(()=>window.__vipMountTimes)).every(busy=>!busy),'3D canvas did not initialize during the movement');
            await still.waitFor({state:'detached'});
            assert.equal(await canvas.evaluate(e=>getComputedStyle(e).animationName),'none','no second entrance at the textured handoff');
          }else{
            await p.waitForFunction(()=>!!window.MPVip3D);
            assert.equal(await canvas.count(),0,'still remains with no WebGL');
          }
          if(out)await p.screenshot({path:path.join(out,engine+'-'+theme+'-'+(reduce?'reduce':'normal')+'-product.png')});
        }
      }
      console.log(engine,theme,reduce?'reduced':'normal','product entry passed');
      await c.close();
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
