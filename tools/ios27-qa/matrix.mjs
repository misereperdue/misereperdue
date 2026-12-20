import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out=process.argv[2]||'simulator-results';
const qaURL='http://127.0.0.1:8791/';
const appium='http://127.0.0.1:4723';
const installed=process.env.QA_INSTALLED==='1';
const sleep=(n)=>new Promise(r=>setTimeout(r,n));
const EL='element-6066-11e4-a52e-4f735466cecf';
const report=[];
await mkdir(out,{recursive:true});
async function request(route,method='GET',data,timeout=35000){
  const r=await fetch(appium+route,{
    method, signal:AbortSignal.timeout(timeout),
    ...(data===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  });
  const j=await r.json();
  if(!r.ok||j.value?.error)throw Error(`${method} ${route}: ${j.value?.message||r.status}`);
  return j.value;
}
async function until(f, label, limit=12000){
  let error;
  const end=Date.now()+limit;
  do{try{const v=await f();if(v)return v;}catch(e){error=e;}await sleep(260);}while(Date.now()<end);
  throw Error(label+(error?': '+error.message.split('\n')[0]:''));
}
const record=(name,data)=>{report.push({name,...data});console.log(JSON.stringify(report.at(-1)));};
let sid;
try{
  assert.ok(process.env.QA_WDA_DATA,'Expected the separately built native driver');
  assert.match(process.env.QA_UDID||'',/^[0-9A-F-]{36}$/i);
  console.log('Starting native Safari automation on the booted simulator.');
  const s=await request('/session','POST',{capabilities:{alwaysMatch:{
    platformName:'iOS',browserName:'Safari','appium:automationName':'XCUITest',
    'appium:udid':process.env.QA_UDID,'appium:noReset':true,'appium:isHeadless':true,'appium:simulatorStartupTimeout':300000,'appium:platformVersion':process.env.QA_VERSION,
    'appium:connectHardwareKeyboard':false,'appium:forceSimulatorSoftwareKeyboardPresence':true,
    'appium:nativeWebTap':true,'appium:includeSafariInWebviews':true,'appium:additionalWebviewBundleIds':['*'],'appium:newCommandTimeout':120,
    'appium:usePrebuiltWDA':true,'appium:derivedDataPath':process.env.QA_WDA_DATA,
    'appium:wdaStartupRetries':1,'appium:wdaLaunchTimeout':300000,'appium:showXcodeLog':true,
    'appium:safariGarbageCollect':false
  }}},600000);
  sid=s.sessionId;
  console.log('Native Safari automation session started.');
  assert.ok(sid);
  const api=(route,method,data)=>request('/session/'+sid+route,method,data);
  const runJS=(script,...args)=>api('/execute/sync','POST',{script,args});
  const visible=(sel)=>runJS('const e=document.querySelector(arguments[0]);return !!(e&&e.getClientRects().length&&!e.hidden)',sel);
  const press=async sel=>{
    const e=await until(()=>api('/element','POST',{using:'css selector',value:sel}), 'Missing '+sel);
    await api('/element/'+e[EL]+'/click','POST',{});
  };
  const shot=async name=>writeFile(out+'/'+name+'.png',Buffer.from(await api('/screenshot'),'base64'));
  const state=()=>runJS(`
    const v=window.visualViewport,a=document.querySelector('.chat-inputrow textarea'),p=a?.getBoundingClientRect(),l=document.querySelector('#chat>.chat-msgs'),box=l?.getBoundingClientRect(),root=document.scrollingElement;
    return {focused:document.activeElement===a, parked:a?.hasAttribute('data-reply-focus-parked'),
      vh:v.height, vv:v.offsetTop, input:p?{top:p.top,bottom:p.bottom,left:p.left}:null,
      rows:l?.querySelectorAll('.chat-msg').length||0, inner:l?.scrollTop||0, y:root.scrollTop,
      end:l?l.scrollHeight-l.clientHeight-l.scrollTop:null, box:box?{top:box.top,bottom:box.bottom}:null,
      draft:a?.value||'', thread:document.querySelector('#chat')?.classList.contains('dmx-thread')||false};
  `);
  const nativeFind=async (names)=>{
    for(const name of names){
      try {const e=await api('/element','POST',{using:'accessibility id',value:name});if(e?.[EL])return e[EL];} catch {}
    }
    return null;
  };
  const nativeTap=async(names,label)=>{
    const id=await until(()=>nativeFind(names),label,8500);
    await api('/element/'+id+'/click','POST',{});
  };
  const native=async(script,arg)=>runJS('mobile: '+script,...(arg?[arg]:[]));
  const switchContext=name=>api('/context','POST',{name});
  const instal=async()=>{
    await api('/url','POST',{url:qaURL});
    await until(()=>runJS("return location.origin==='http://127.0.0.1:8791'&&!!window.fetch"),'Local Misery did not load in Safari before installation');
    await switchContext('NATIVE_APP');
    try {
      const menu=await nativeFind(['Page Menu','More','Page Settings','Tab Menu']);
      const share=await nativeFind(['Share','Share Page']);
      if(share)await api('/element/'+share+'/click','POST',{});
      else {
        if(!menu)throw Error('Safari Page Menu or Share button not found');
        await api('/element/'+menu+'/click','POST',{});
        await nativeTap(['Share','Share Page'],'Safari Page Menu did not expose Share');
      }
      let add=await nativeFind(['Add to Home Screen']);
      if(!add){
        await native('swipe',{direction:'up'});
        add=await until(()=>nativeFind(['Add to Home Screen']),'Share sheet did not reveal Add to Home Screen',7000);
      }
      await api('/element/'+add+'/click','POST',{});
      const open=await until(()=>nativeFind(['Open as Web App']),'Open as Web App toggle did not appear',8000);
      const value=await api('/element/'+open+'/attribute/value');
      if(value==='0'||value==='false')await api('/element/'+open+'/click','POST',{});
      assert.ok(['1','true'].includes(String(await api('/element/'+open+'/attribute/value'))),'Open as Web App is not confirmed on');
      await shot('install-open-as-web-app');
      await nativeTap(['Add'],'Add button did not appear');
      await native('pressButton',{name:'home'});
      await nativeTap(['Misery QA','Misery','Misère Perdue'],'Home Screen web-app icon not found');
      await shot('launched-from-home-screen');
      const standalone=await until(async()=>{
        const contexts=await api('/contexts');
        for(const context of contexts){
          if(context==='NATIVE_APP')continue;
          try{
            await switchContext(context);
            const seen=await runJS('return {url:location.href,standalone:navigator.standalone===true||matchMedia("(display-mode: standalone)").matches}');
            if(seen.standalone&&seen.url.startsWith(qaURL))return seen;
          }catch {}
          await switchContext('NATIVE_APP').catch(()=>{});
        }
        return null;
      },'No inspectable standalone Home Screen context (Safari tab does not count)',18000);
      record('installed-mode',standalone);
    }catch(e){
      await switchContext('NATIVE_APP').catch(()=>{});
      await shot('install-diagnostic').catch(()=>{});
      await writeFile(out+'/install-ui.xml',String(await api('/source').catch(()=>'')));
      throw e;
    }
  };
  const goFixture=async theme=>{
    const url=qaURL+'?qaTheme='+theme+'#chat';
    if(installed){
      await runJS('location.href=arguments[0]; return true;',url).catch(()=>{});
      await until(()=>runJS('return location.href===arguments[0] && (navigator.standalone===true || matchMedia("(display-mode: standalone)").matches)',url),'Not in installed mode after navigation');
    }else await api('/url','POST',{url});
  };
  await api('/url','POST',{url:'https://misereperdue.com/'});
  const browser=await until(()=>runJS('return location.hostname==="misereperdue.com"&&/iPhone.*Safari/.test(navigator.userAgent)&&{ua:navigator.userAgent,title:document.title}'),'Public Misery did not load in actual iPhone Safari');
  record('public-site',browser);await shot('production-safari');
  if(installed)await instal();
  for(const theme of ['light','dark']){
    await goFixture(theme);
    for(const lane of ['short','long','group']){
      const name=theme+'-'+lane;
      try{
        await press('[data-open="'+lane+'"]');
        const newest=lane+'-'+({short:5,long:139,group:89}[lane]);
        await until(()=>visible('[data-id="'+newest+'"]'),'Newest message did not render');
        await sleep(450);
        const closed=await state();
        assert.ok(closed.thread&&closed.input&&closed.rows>0,'Expected thread with a visible composer');
        await press('.chat-inputrow textarea');
        const open=await until(async()=>{const s=await state();return s.focused&&s.vh<closed.vh-100&&!s.parked&&s;},'iOS keyboard did not open and release the composer');
        assert.ok(open.input.top>=open.vv-2&&open.input.bottom<=open.vv+open.vh+5,'Composer outside visible keyboard viewport');
        await shot(name+'-keyboard');
        if(lane!=='short'){
          const before=await state();
          const scrolled=await runJS(`
            const l=document.querySelector('#chat>.chat-msgs');const y=l.scrollTop;
            l.scrollBy(0,-190);
            return Math.abs(y-l.scrollTop);
          `);
          assert.ok(scrolled>10,'Older messages did not scroll with keyboard open');
          await sleep(180);
          const older=await state();
          assert.ok(older.focused&&Math.abs(older.vh-before.vh)<6,'Scrolling displaced the keyboard');
          assert.ok(Math.abs(older.input.bottom-before.input.bottom)<8,'Composer moved while history scrolled');
          await runJS("document.querySelector('#chat>.chat-msgs').scrollBy(0,130)");
          const down=await state();
          assert.ok(down.inner>older.inner,'Downward history scroll did not move toward newest');
        }
        await runJS('document.activeElement.blur()');
        const settled=await until(async()=>{const s=await state();return !s.focused&&Math.abs(s.vh-closed.vh)<35&&!s.parked&&s;},'Keyboard did not close cleanly');
        assert.ok(settled.input.bottom<=settled.vv+settled.vh+10,'Composer left viewport after keyboard dismissal');
        await press('.dmx-head [data-act="back"]');
        await until(()=>visible('[data-open="'+lane+'"]'),'Back did not restore inbox');
        record(name,{pass:true,closed,open,settled});
      }catch(e){
        record(name,{pass:false,error:e.message.split('\n')[0],last:await state().catch(()=>null)});
        await shot(name+'-failure').catch(()=>{});
        await goFixture(theme);
      }
    }
  }
}finally{
  await writeFile(out+'/chat-matrix.json',JSON.stringify(report,null,2));
  if(sid)await request('/session/'+sid,'DELETE').catch(()=>{});
}
if(report.filter(r=>r.pass===true).length!==6)process.exitCode=1;
