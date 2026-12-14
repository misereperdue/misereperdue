// Real Shop → product opening: honest artwork, zero-delay motion, Reduce Motion.
const { strict: assert } = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const pw = require('playwright');
const ROOT = path.resolve(__dirname,'..'), ORIGIN = 'https://misereperdue.com';
const MIME = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
const engine=process.env.MP_ENGINE || 'webkit', out=process.env.MP_SHOTS;
const catalog=[
  {id:'p-vip',handle:'membership',name:'Membership',image:'img/vip-card-light.jpg',images:['img/vip-card-light.jpg']},
  {id:'p-gallery',handle:'fixture-gallery',name:'Gallery fixture',image:'img/vip-card-front.png',images:['img/vip-card-front.png','img/vip-card-back.png']}
].map(p=>({...p,price:10,currency:'CAD',available:true,sizes:['one']}));
(async()=>{
  const b=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-angle=swiftshader']}: {});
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
      for(const [handle,id] of [['membership','p-vip'],['fixture-gallery','p-gallery']]){
        await p.goto(ORIGIN+'/#shop');
        const tile = p.locator('[data-product="'+handle+'"],[data-product="'+id+'"]').first();
        await tile.waitFor();
        await tile.tap();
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
          const art=p.locator('.vip-3d-stage > :is(canvas,img)');
          await art.waitFor();
          const style=await art.evaluate(e=>{
            const cs=getComputedStyle(e);
            const a=e.getAnimations().find(a=>a.animationName?.includes('mp-product'));
            return {tag:e.tagName,duration:parseFloat(cs.animationDuration),delay:parseFloat(cs.animationDelay),
              first:a?.effect.getKeyframes()[0].transform ?? null,src:e.getAttribute('src')};
          });
          assert.equal(style.duration,reduce?0:style.tag==='CANVAS'?.34:.28);
          assert.equal(style.delay,0);
          if(noGL)assert.equal(style.tag,'IMG');
          if(style.tag==='IMG'){assert(!style.src.includes('vip-card-light.jpg'),'no baked grid backdrop');assert.equal(style.first,null,'fallback fades without translation');}
          if(out)await p.screenshot({path:path.join(out,engine+'-'+theme+'-'+(reduce?'reduce':'normal')+'-product.png')});
        }
      }
      console.log(engine,theme,reduce?'reduced':'normal','product entry passed');
      await c.close();
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
