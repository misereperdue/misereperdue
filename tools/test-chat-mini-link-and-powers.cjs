// Real chat and owner Manage sheet, with synthetic messages and no external preview fetches.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://misereperdue.com',api='https://api.misereperdue.com';
const out=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-link-and-powers';
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json'};
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
const owner={username:'tester',numId:42,owner:true,hasRecovery:true,hasPassword:true};
const peer={username:'friend',numId:43,member:true,hasAvatarImg:true,avatarV:1,badges:['every'],activeBadge:'every',shownBadges:['every'],powers:['glow','ink','bubble','echo','glitch','melt','aura','halo','rgb','sphere','heart'],powersOn:['glow','glitch']};
const catalog=[['glow','Glow',1],['ink','Ink',1],['bubble','Bubble',1],['echo','Echo'],['glitch','Glitch'],['melt','Melt'],['aura','Aura',1],['halo','Halo',1],['rgb','RGB'],['sphere','Sphere'],['heart','Dark Ruby']];
const hatSettings={type:'choice',key:'style',label:'Hat',def:'beanie',options:[
 {v:'beanie',label:'Beanie'},{v:'chanel',label:'Chanel',requires:'couture'},{v:'louis',label:'Louis',requires:'louis'}]};
const thread={id:'preview-dm',kind:'dm',members:[owner,peer],lastTs:0};
const instagram='https://www.instagram.com/reel/fixture/?tracking=abc';
const example='https://example.com/story?test=1';
const make=(id,user,text,extra)=>({id,user,text,threadId:thread.id,ts:Date.now()-60e3+Number(id.slice(1))*1000,...extra});
const messages=[
 make('m1','tester','Hold up'),
 make('m2','friend',instagram),
 make('m3','tester','Worth a look '+example+' https://example.net/more'),
 make('m4','friend','https://example.org/guide',{embed:{url:'https://example.org/guide',title:'A compact guide',thumb:'https://tracking.invalid/image.png'}}),
 make('m5','tester','https://example.edu/notes',{embed:{url:'https://not-the-link.invalid',title:'Unrelated title'}}),
 make('m6','friend','Note https://misereperdue.com/t/t42 and www.example.net/path',{pw:{bubble:'#ed73ae'}}),
 make('m7','tester','https://www.youtube.com/watch?v=ABCDEFGHIJK',{embed:{url:'https://www.youtube.com/watch?v=ABCDEFGHIJK',title:'A rich fixture video',desc:'A short preview description',thumb:origin+'/img/icon-192.png'}}),
 make('m8','friend','Should polls remain?',{poll:{o:['Yes','No'],v:{}}})
];
const engine=process.env.MP_BROWSER||'chromium';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{});
 try{
  for(const [theme,width] of [['dark',375],['light',320]]){
   const c=await b.newContext({...pw.devices['iPhone 13'],viewport:{width,height:width===375?812:667},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
   let socket;
   const requests=[], uploads=[];
   let ownPowers=false;
   const powerOwned=['ink','bubble','hat','couture','louis','charm','diamond','emerald','ruby','heart'];
   let powerOn=['ink','hat'];
   const powerSettings={ink:{color:'#993322'},bubble:{color:'ice'},hat:{style:'chanel'}};
   await c.addInitScript(theme=>{
    localStorage.setItem('chat_token','fixture-only');localStorage.setItem('mp_theme',theme);
    sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,...args){return String(k).startsWith('webgl')?null:get.call(this,k,...args);};
   },theme);
   await c.routeWebSocket(/api\.misereperdue\.com/,ws=>{socket=ws;setTimeout(()=>ws.send(JSON.stringify({t:'hello',you:owner,messages:[],caps:{poll:true}})),50);});
   await c.route(/^https?:/,async r=>{
    const u=new URL(r.request().url());requests.push(u);
    if(u.origin===origin){
     const f=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
     return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:mime[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''});
    }
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
    let d={ok:true,user:owner,ticket:'fixture',users:[],messages:[],posts:[]};
    if(u.origin===api){
     if(u.pathname==='/api/media'&&r.request().method()==='POST'){
      uploads.push(r.request().postDataJSON());d={ok:true,id:'fixture'+uploads.length,kind:'image',width:192,height:192};
     }
     else if(u.pathname==='/api/dms')d={ok:true,threads:[thread]};
     else if(u.pathname==='/api/dms/preview-dm/messages')d={ok:true,thread,messages};
     else if(u.pathname==='/api/forum/thread/t42')d={ok:true,thread:{id:'t42',title:'Fixture Globe post',author:'friend',content:'Test post'}};
     else if(u.pathname==='/api/user/friend')d={ok:true,user:peer};
     else if(u.pathname.startsWith('/api/avatarimg/'))return r.fulfill({path:path.join(root,'img/icon-192.png'),contentType:'image/png',headers});
     else if(u.pathname==='/api/powers'){
      const colors=[{type:'color',key:'color',label:'Color',def:'ice',options:[{v:'ice',label:'Ice',color:'#a9d7f5'}],custom:true}];
      const entries=(ownPowers?catalog.filter(([id])=>id!=='heart'):catalog).map(([id,name,color])=>({id,name,settings:color?colors:[]}));
      if(ownPowers)entries.push({id:'hat',name:'Hat',settings:[hatSettings]},{id:'couture',name:'Chanel',kind:'hatstyle'},{id:'louis',name:'Louis',kind:'hatstyle'},{id:'charm',name:'Charms'},{id:'diamond',name:'Diamond',kind:'charm'},{id:'emerald',name:'Emerald',kind:'charm'},{id:'ruby',name:'Ruby',kind:'charm'},{id:'heart',name:'Dark Ruby',kind:'charm'});
      d={ok:true,catalog:entries,owned:powerOwned,on:powerOn,settings:powerSettings,stars:25};
     }else if(u.pathname==='/api/powers/set'&&r.request().method()==='POST'){
      const {id,on}=r.request().postDataJSON();
      powerOn=on?[...new Set([...powerOn,id])]:powerOn.filter(x=>x!==id);d={ok:true,owned:powerOwned,on:powerOn};
     }else if(u.pathname==='/api/powers/settings'&&r.request().method()==='POST'){
      const {id,settings}=r.request().postDataJSON();
      powerSettings[id]={...powerSettings[id],...settings};d={ok:true,settings:powerSettings[id]};
     }
    }
    return r.fulfill({json:d,headers});
   });
   const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(origin+'/#journal');
   await p.waitForFunction(()=>MPChat.getMe()?.username==='tester');
   const dockLabel=p.locator('#mp-dock .nv-st');
   for(const [st,label] of [['online','Online'],['idle','Idle'],['dnd','Do Not Disturb'],['invisible','Invisible']]){
     assert.equal(await p.evaluate(st=>MPStatus.set(st),st),true);
     assert.equal(await dockLabel.getAttribute('data-status'),st);
     assert.equal(await dockLabel.textContent(),label);
     const rgb=await dockLabel.evaluate(e=>getComputedStyle(e).color);
     const palette=theme==='light'?['rgb(23, 107, 55)','rgb(120, 90, 0)','rgb(170, 40, 52)','rgb(85, 88, 101)']:['rgb(101, 233, 140)','rgb(255, 206, 96)','rgb(255, 119, 114)','rgb(184, 187, 198)'];
     assert.equal(rgb,palette[['online','idle','dnd','invisible'].indexOf(st)]);
   }
   await p.locator('[data-open="preview-dm"]').click();
   const row=id=>p.locator('[data-id="'+id+'"]');
   const cards=id=>row(id).locator('a.chat-embed');
   const card=id=>cards(id).first();
   await card('m2').waitFor();
   assert.equal(await card('m2').getAttribute('href'),instagram);
   assert.equal(await card('m2').locator('strong').textContent(),'Instagram Reel');
   await p.waitForFunction(()=>window.MPSocialLogos?.instagram);
   assert.equal(await card('m2').locator('.chat-embed-icon').getAttribute('data-link-brand'),'instagram');
   assert.equal(await card('m2').locator('.chat-embed-icon svg path').getAttribute('d'),await p.evaluate(()=>{const e=document.createElement('div');e.innerHTML=MPSocialLogos.instagram;return e.querySelector('path').getAttribute('d');}));
   assert.match(await card('m2').getAttribute('rel'),/noreferrer/);
   assert.equal(await row('m2').locator('.chat-text').count(),0);
   assert.equal(await row('m3').locator('.chat-text').textContent(),'Worth a look');
   assert.equal(await cards('m3').count(),2);
   assert.equal(await cards('m3').nth(1).getAttribute('href'),'https://example.net/more');
   assert.equal(await card('m3').getAttribute('href'),example);
   assert.equal(await card('m4').locator('strong').textContent(),'A compact guide');
   assert.equal(await card('m4').locator('img').count(),0);
   assert.equal(await card('m5').locator('strong').textContent(),'example.edu');
   assert.equal(await card('m5').getAttribute('href'),'https://example.edu/notes');
   assert.equal(await card('m6').getAttribute('href'),'https://www.example.net/path');
   const tinted=row('m6').locator('.chat-bubble');
   const swatch=el=>{
     const style=getComputedStyle(el),c=document.createElement('canvas').getContext('2d');
     c.fillStyle=style.backgroundColor;c.fillRect(0,0,1,1);
     return {tint:el.closest('.chat-msg').style.getPropertyValue('--pw-bubble'),image:style.backgroundImage,color:style.color,textInk:getComputedStyle(el.querySelector('.chat-text')).color,shadow:style.boxShadow,rgba:Array.from(c.getImageData(0,0,1,1).data)};
   };
   const initial=await tinted.evaluate(swatch);
   assert.equal(initial.tint,'#ed73ae');
   assert.deepEqual(initial.rgba,[237,115,174,255]);
   assert.equal(initial.image,'none');
   assert.equal(initial.color,'rgb(0, 0, 0)');
   assert.match(initial.shadow,/inset/);
   const base=await row('m1').locator('.chat-bubble').evaluate(swatch);
   assert.equal(base.tint,'','unpowered outgoing bubble keeps its existing palette');
   assert.match(base.image,/^linear-gradient/);
   // Whispers have their own important background and foreground; only
   // an equipped Bubble overrides them, keeping their existing dashed edge.
   socket.send(JSON.stringify({t:'pw',user:'friend',pw:null}));
   await p.waitForFunction(()=>!document.querySelector('[data-id="m8"]').classList.contains('pw-bubble'));
   await row('m8').evaluate(el=>el.classList.add('chat-private'));
   const whisperBase=await row('m8').locator('.chat-bubble').evaluate(swatch);
   assert.match(whisperBase.image,/^linear-gradient/);
   for(const [hex, expected, ink] of [
     ['#0f2340',[15,35,64,255],'rgb(255, 255, 255)'],
     ['#ed73ae',[237,115,174,255],'rgb(0, 0, 0)'],
     ['#fafafa',[250,250,250,255],'rgb(0, 0, 0)'],
     ['#757575',[117,117,117,255],'rgb(255, 255, 255)'],
     ['#767676',[118,118,118,255],'rgb(0, 0, 0)']
   ]){
     for(const user of ['tester','friend'])socket.send(JSON.stringify({t:'pw',user,pw:{bubble:hex,aura:'#32ddac'}}));
     await p.waitForFunction(hex=>['m1','m8'].every(id=>document.querySelector('[data-id="'+id+'"]').style.getPropertyValue('--pw-bubble')===hex),hex);
     const actual=await Promise.all(['m1','m8'].map(id=>row(id).locator('.chat-bubble').evaluate(swatch)));
     for(const item of actual){
       assert.deepEqual(item.rgba,expected,'the rendered base matches the hex in each direction and theme');
       assert.equal(item.image,'none','the center is not covered by a gradient');
       assert.equal(item.color,ink,'the text stays readable against that exact shade');
       assert.equal(item.textInk,ink,'whisper text uses the contrast color too');
       assert.match(item.shadow,/inset/);
       assert.match(item.shadow,/22px 3px/,'Aura still renders outside the bubble');
     }
     assert.deepEqual(actual[0],actual[1],'incoming and outgoing powered bubbles look identical');
     if(hex==='#ed73ae')await row('m1').locator('.chat-bubble').screenshot({path:path.join(out,engine+'-bubble-power-'+theme+'.png')});
   }
   socket.send(JSON.stringify({t:'pw',user:'tester',pw:null}));
   socket.send(JSON.stringify({t:'pw',user:'friend',pw:null}));
   await p.waitForFunction(()=>!document.querySelector('[data-id="m8"]').classList.contains('pw-bubble'));
   assert.deepEqual(await row('m8').locator('.chat-bubble').evaluate(swatch),whisperBase,'turning Bubble off restores whisper styling');
   await row('m8').evaluate(el=>el.classList.remove('chat-private'));
   socket.send(JSON.stringify({t:'pw',user:'friend',pw:{bubble:'#ed73ae'}}));
   await p.waitForFunction(()=>!document.querySelector('[data-id="m1"]').classList.contains('pw-bubble'));
   assert.deepEqual(await row('m1').locator('.chat-bubble').evaluate(swatch),base,'turning Bubble off restores the original appearance');

   assert.equal(await row('m6').locator('.chat-ge').getAttribute('href'),'/#globe/t42');
   assert.match(await row('m6').locator('.chat-text').textContent(),/^Note\s+and$/);
   assert.equal(await card('m7').locator('.chat-embed-desc').textContent(),'A short preview description');
   assert.equal(await card('m7').locator('.chat-embed-thumb').getAttribute('src'),origin+'/img/icon-192.png');
   assert.equal(await row('m8').locator('.chat-text').textContent(),'Should polls remain?');
   assert.equal(await row('m8').locator('.chat-poll').count(),0);
   await p.locator('#chat .chat-plus').click();
   await p.locator('.chat-plus-menu').getByText('Music',{exact:true}).waitFor();
   assert.equal(await p.locator('.chat-plus-menu [data-act^="poll"]').count(),0);
   for(const [row,glyph] of [['[data-act="media"]','camera'],['[data-act="music"]','music-note-2'],['[data-act="gif"]','emoji-laugh']]){
     assert.equal(await p.locator('.chat-plus-menu '+row+' use').first().getAttribute('href'),'#mp-ui-'+glyph);
   }
   const fm=p.locator('.chat-plus-menu .chat-misery-fm');
   await fm.locator('.chat-misery-fm-logo').waitFor();
   assert.equal(await fm.locator('svg').count(),0);
   assert.equal(await p.locator('#chat .chat-photo-quick').count(),0);
   const stops=id=>p.locator(id+' stop').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).stopColor));
   assert.deepEqual(await stops('#jigg-camera-glass-g0'),await stops('#jigg-music-note-2-glass-g0'));
   for(const action of ['media','music']){
     const finish=await p.locator('.chat-plus-menu [data-act="'+action+'"] svg').evaluate(e=>{
       const s=getComputedStyle(e);return [s.getPropertyValue('--mp-jigg-face').trim(),s.backgroundColor,s.filter];
     });
     assert.equal(finish[0],theme==='light'?'#b5c9df':'#ebf5ff');
     assert.equal(finish[1],'rgba(0, 0, 0, 0)');
     assert.match(finish[2],/brightness/);
   }
   const plusIcons=await p.locator('.chat-plus-menu .chat-plus-jig').evaluateAll(icons=>icons.map(el=>{
     const css=getComputedStyle(el), inner=el.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
     return {inner,target:el.closest('button').getBoundingClientRect().height};
   }));
   assert.equal(plusIcons.length,3);
   assert.ok(plusIcons.every(i=>i.inner===22&&i.target>=44),JSON.stringify(plusIcons));
   await p.locator('.chat-plus-menu').screenshot({path:path.join(out,engine+'-plus-'+theme+'.png')});
   if(theme==='dark'){
     const plus=p.locator('#chat .chat-plus');
     const menu=p.locator('.chat-plus-launch');
     assert.equal(await menu.evaluate(e=>e.getAnimations().length),0);
     await plus.evaluate(e=>e.click());
     await menu.waitFor({state:'detached'});
     await p.emulateMedia({reducedMotion:'no-preference'});
     const entry=await plus.evaluate(e=>{
       e.click();
       const menu=e.parentElement.querySelector('.chat-plus-launch');
       const anim=menu?.getAnimations()[0];
       const motion=anim?.effect.getKeyframes().map(k=>k.transform);
       return motion;
     });
     assert.match(entry?.[0]||'',/scale\(0\.28/);
     await plus.evaluate(e=>e.click());
     assert.equal(await plus.getAttribute('aria-expanded'),'false');
     await menu.waitFor({state:'detached'});
     await p.emulateMedia({reducedMotion:'reduce'});
     await plus.tap();
   }
   const pick=p.waitForEvent('filechooser',{timeout:6000});
   await p.getByRole('menuitem',{name:'Add media',exact:true}).tap({timeout:2500});
   const chooser=await pick;
   assert.equal(await chooser.element().getAttribute('accept'),'image/*,video/*');
   await chooser.setFiles({name:'fixture.png',mimeType:'image/png',buffer:fs.readFileSync(path.join(root,'img/icon-192.png'))});
   const tray=p.locator('#chat .chat-attach-card');
   await tray.filter({has:p.getByRole('button',{name:'Remove attachment'})}).waitFor();
   await p.waitForFunction(()=>!document.querySelector('#chat .chat-attach-card.is-loading'));
   assert.equal(uploads.length,1);
   await tray.getByRole('button',{name:'Remove attachment'}).click();
   const photo=Array.from(fs.readFileSync(path.join(root,'img/icon-192.png')));
   for(const mode of ['files','items','text']){
     const prevented=await p.locator('#chat textarea').evaluate((e,{photo,mode})=>{
       const f=new File([new Uint8Array(photo)],'copied.png',{type:'image/png'});
       const event=new Event('paste',{bubbles:true,cancelable:true});
       Object.defineProperty(event,'clipboardData',{value:mode==='files'?{files:[f]}:
         mode==='items'?{files:[],items:[{kind:'file',type:f.type,getAsFile:()=>f}]}:{files:[],items:[],getData:()=>'plain text'}});
       return !e.dispatchEvent(event);
     },{photo,mode});
     assert.equal(prevented,mode!=='text');
   }
   await p.waitForFunction(()=>document.querySelectorAll('#chat .chat-attach-card:not(.is-loading)').length===2);
   assert.equal(uploads.length,3);
   assert.ok(uploads.every(x=>x.kind==='image'&&x.dataUrl.startsWith('data:image/jpeg;')));
   assert.equal(await p.locator('#chat [data-id^="fixture"]').count(),0);
   await tray.first().getByRole('button',{name:'Remove attachment'}).click();
   await tray.first().getByRole('button',{name:'Remove attachment'}).click();
   assert.ok(!requests.some(x=>x.hostname==='tracking.invalid'||x.hostname==='www.google.com'&&x.pathname==='/s2/favicons'));
   await p.screenshot({path:path.join(out,engine+'-chat-'+theme+'.png')});
   socket.send(JSON.stringify({t:'embed',id:'m3',embed:{url:example,title:'Late article title'}}));
   await card('m3').getByText('Late article title').waitFor();
   socket.send(JSON.stringify({t:'embed',id:'m3',embed:{url:'https://example.net/more',title:'Second article title'}}));
   await cards('m3').nth(1).getByText('Second article title').waitFor();
   assert.equal(await cards('m3').count(),2);
   assert.match(await row('m3').locator('.chat-text').textContent(),/Worth a look/);
   await p.locator('.dmx-head-avatar[data-user=friend]').click();
   const profile=p.locator('#mp-profile-bar');
   const badge=profile.locator('.chat-badge-pill-every').first();
   await badge.waitFor();
   const avatar=profile.locator('.mp-pb-av');
   const ringGap=await avatar.evaluate(el=>{
     const ring=el.querySelector('.mp-pb-ring'),photo=el.querySelector('.chat-avatar-wrap img,.chat-avatar-wrap .chat-avatar');
     const a=photo.getBoundingClientRect(),r=ring.getBoundingClientRect(),c=getComputedStyle(ring);
     return [a.left-r.left-parseFloat(c.paddingLeft),r.right-a.right-parseFloat(c.paddingRight)];
   });
   assert.ok(ringGap.every(n=>Math.abs(n)<.55),JSON.stringify(ringGap));
   await avatar.screenshot({path:path.join(out,engine+'-avatar-ring-'+theme+'.png')});
   const field=badge.locator('.pill-ring');
   const styles=(selector)=>field.locator(selector).evaluateAll(nodes=>nodes.map(e=>{
     const s=getComputedStyle(e);return {name:s.animationName,duration:s.animationDuration,delay:s.animationDelay,opacity:Number(s.opacity)};
   }));
   const stars='.mp-every-star';
   await p.waitForTimeout(1800);
   assert.equal(await field.locator("svg.mp-every-stars").getAttribute("data-ph"),"skip");
   assert.equal(await field.locator(stars).count(),16,"legacy icon scans leave every star intact");
   assert.ok(await field.locator(".mp-every-stars").evaluate(e=>e.getBoundingClientRect().width>100 && e.getBoundingClientRect().height>=26),"the star field fills the pill");
   const still=await styles(stars);
   assert.ok(still.length>=12&&still.every(s=>s.name==='none'&&s.opacity<1),JSON.stringify(still));
   await p.emulateMedia({reducedMotion:'no-preference'});
   const drift=await styles('.mp-every-drift'), flickers=await styles(stars);
   assert.deepEqual(drift.map(s=>s.name),['mpEveryStarsFar','mpEveryStarsNear']);
   assert.ok(drift.every(s=>parseFloat(s.duration)<8));
   assert.ok(flickers.every(s=>s.name==='mpEveryTwinkle'));
   assert.ok(new Set(flickers.map(s=>s.delay)).size>=10,'individual star phases '+JSON.stringify(flickers));
   assert.ok(new Set(flickers.map(s=>s.opacity)).size>=3,'stars not pulsing in sync');
   await p.waitForTimeout(250);
   const next=(await styles(stars)).map(s=>s.opacity);
   assert.notDeepEqual(next,flickers.map(s=>s.opacity));
   await p.emulateMedia({reducedMotion:'reduce'});
   await badge.screenshot({path:path.join(out,engine+'-everypower-'+theme+'.png')});
   const effect=await badge.evaluate(e=>({
     outer:getComputedStyle(e).boxShadow.split(/, (?![^()]*\))/).every(v=>v.includes('inset')),
     streak:getComputedStyle(e,'::after').content
   }));
   assert.equal(effect.outer,true);assert.equal(effect.streak,'none');
   await profile.getByRole('button',{name:'Manage',exact:true}).click();
   const powers=p.locator('#mp-profile-bar .mp-own-row');
   await powers.first().waitFor();
   assert.equal(await powers.count(),catalog.length);
   assert.equal(await powers.first().locator('.mp-own-col').count(),1);
   assert.equal(await powers.first().getByRole('button',{name:'On',exact:true}).getAttribute('aria-pressed'),'true');
   assert.equal(await powers.first().getByRole('button',{name:'Remove',exact:true}).count(),1);
   assert.ok(await powers.evaluateAll(rows=>rows.every(e=>{
     const s=getComputedStyle(e),box=e.getBoundingClientRect(),right=e.lastElementChild.getBoundingClientRect().right;
     return parseFloat(s.borderTopWidth)===0 && s.borderImageSource==='none' && parseFloat(s.borderTopLeftRadius)>20 && right<=box.right+1 && e.offsetHeight>=44;
   })));
   const bubbleName=powers.filter({has:p.getByText('Bubble',{exact:true})}).locator('b');
   assert.ok(await bubbleName.evaluate(e=>e.offsetHeight<parseFloat(getComputedStyle(e).fontSize)*1.65),'short power names stay on one line');
   await powers.first().evaluate(e=>e.scrollIntoView({block:'start'}));
   await p.locator('#mp-profile-bar').screenshot({path:path.join(out,engine+'-powers-'+theme+'.png')});
   ownPowers=true;
   await p.evaluate(()=>window.MPOpenPowers());
   const list=p.locator('.pow-page .pow-body').last();
   const hex=list.locator('.pw-row[data-id="ink"] .pw-sub');
   await hex.waitFor();
   assert.equal(await hex.locator('code').textContent(),'#993322');
   assert.equal(await hex.evaluate(e=>getComputedStyle(e).columnGap),'4px');
   assert.equal(await list.locator('.pw-row[data-id="hat"] .pw-sub').count(),0);
   assert.equal(await list.getByText(/One charm shows/).count(),0);
   assert.equal(await list.locator('.pw-list.is-charm-off .pw-row').count(),4);
   const group=list.locator('.pw-charms-list');
   const unlock=group.getByRole('button',{name:'Turn on Charms'});
   assert.equal(await unlock.count(),1);
   assert.equal(await unlock.locator('use').getAttribute('href'),'#mp-ui-lock-flat');
   assert.ok(await group.evaluate(e=>e.getBoundingClientRect().top-e.previousElementSibling.getBoundingClientRect().bottom>=15.5));
   const diamond=group.getByRole('switch',{name:'Diamond',exact:true});
   assert.equal(await diamond.isDisabled(),true);
   await group.screenshot({path:path.join(out,engine+'-charms-locked-'+theme+'.png')});
   await unlock.tap();
   await unlock.waitFor({state:'detached'});
   assert.equal(await diamond.isEnabled(),true);
   await list.getByRole('switch',{name:'Charms',exact:true}).tap();
   await unlock.waitFor();
   assert.equal(await diamond.isDisabled(),true);

   assert.equal(await list.locator('.pw-row[data-id="bubble"] .pw-sub').innerText(),'Ice');
   assert.ok(await hex.evaluate(e=>{
     const d=e.querySelector('.pw-dot').getBoundingClientRect(),v=e.querySelector('code').getBoundingClientRect();
     return v.left>d.right&&Math.abs(v.top+v.height/2-d.top-d.height/2)<.55&&/SF Mono/.test(getComputedStyle(e.querySelector('code')).fontFamily);
   }));
   const hatRow=list.locator('.pw-row[data-id="hat"]');
   assert.equal(await hatRow.locator('.pw-ico img').count(),2);
   assert.match(await hatRow.locator('.pw-ico img').nth(1).getAttribute('src'),/couture\.svg/);
   await list.screenshot({path:path.join(out,engine+'-power-details-'+theme+'.png')});
   await hatRow.getByRole('button',{name:'Hat details'}).tap();
   const detail=list.locator('.pw-page[data-id="hat"]');
   await detail.waitFor();
   assert.match(await detail.locator('.pw-hero .pw-ico img').nth(1).getAttribute('src'),/couture\.svg/);
   await detail.getByRole('button',{name:'Louis',exact:true}).tap();
   await detail.locator('.pw-hero .pw-ico img[src*="louis.svg"]').waitFor();
   assert.equal(await detail.locator('.pw-hero .pw-ico img').count(),2);
   await detail.getByRole('button',{name:'Beanie',exact:true}).tap();
   await p.waitForFunction(()=>document.querySelectorAll('.pw-page[data-id="hat"] .pw-hero .pw-ico img').length===1);
   assert.deepEqual(errors,[]);
   console.log(engine,theme,width,'photo picker, clipboard, glass menu, star motion, mini previews and Powers pills pass');
   await c.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
