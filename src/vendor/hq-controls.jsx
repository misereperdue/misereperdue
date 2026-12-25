/* Scope: existing live dock, Globe/Chats filter tabs, conversation header, bubbles, composer and badge pills.
   All event/state ownership remains in the app. Glass HQ owns the optical renderer. */
import React,{useLayoutEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {GlassTabBar,GlassTab,GlassProvider} from '@glass-hq/liquid-glass/react';
import {glass,glassDrawn,setGlassBackdrop} from '@glass-hq/liquid-glass';
import '@glass-hq/liquid-glass/styles.css';
import {plateKind,plateKey,plateEvictions,plateUsesThemeBackdrop,plateRecaptureOnSettle} from './hq-plate-cache.mjs';
import ShoppingBag from '@hugeicons/core-free-icons/dist/esm/ShoppingBag01Icon';
import Globe from '@hugeicons/core-free-icons/dist/esm/Globe02Icon';
import Chat from '@hugeicons/core-free-icons/dist/esm/MessageCircleMoreIcon';
import Bag from '@hugeicons/core-free-icons/dist/esm/ShoppingCart01Icon';
import Back from '@hugeicons/core-free-icons/dist/esm/ArrowLeft01Icon';
import Person from '@hugeicons/core-free-icons/dist/esm/UserIcon';
import Bell from '@hugeicons/core-free-icons/dist/esm/Notification01Icon';
import Activity from '@hugeicons/core-free-icons/dist/esm/Activity01Icon';
import More from '@hugeicons/core-free-icons/dist/esm/MoreHorizontalIcon';
const rootEl=document.documentElement;
const $=(s,p=document)=>p.querySelector(s);
const $$=(s,p=document)=>Array.from(p.querySelectorAll(s));
const makeIcon=(data)=>{
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  Object.entries({viewBox:'0 0 24 24',fill:'none','aria-hidden':'true',focusable:'false',class:'mp-hq-icon'}).forEach(([k,v])=>svg.setAttribute(k,v));
  const names={strokeLinecap:'stroke-linecap',strokeLinejoin:'stroke-linejoin',strokeWidth:'stroke-width',fillRule:'fill-rule',clipRule:'clip-rule'};
  for(const [tag,attrs] of data){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))if(k!=='key')n.setAttribute(names[k]||k,v);svg.append(n)}
  return svg;
};
let canRender=false;
try{const canvas=document.createElement('canvas'),context=canvas.getContext('webgl2',{failIfMajorPerformanceCaveat:true});canRender=!!context;context?.getExtension('WEBGL_lose_context')?.loseContext()}catch{}
const reduced=matchMedia('(prefers-reduced-transparency: reduce)');
canRender=canRender&&!reduced.matches;
const handles=new Map(),visibleBubbles=new Set(),observed=new Set();
const mobileGlass=()=>matchMedia('(pointer: coarse)').matches||(navigator.maxTouchPoints>0&&innerWidth<=1024);
// Observe cached plate dimensions, not the entire transcript.
const plateResize=new ResizeObserver(()=>schedule());
let plateClock=0;
const plateBank=new Map();
const mobileSpawnLimit=3;
let navRoot=null,navOriginal=null,navHost=null,navSig='',navFallback=null,task=0,scrollTimer=0,paused=false,failed=false,drawn=false,started=false,mode='dark';
const placement='.fd-tab-ink,.dmx-inbox-filters>.mp-menu-tab-ind,#chat .chat-inputrow>.chat-inputbar,#chat .chat-inputrow>.chat-plus,#chat .chat-reply-tray:not([hidden]),.dmx-head:not(.is-profile-bar),#mp-dock.shelves:not(.is-profile-bar) .nv-rg,#mp-dock.shelves:not(.is-profile-bar) .nv-back';
const bubbleSelector='#chat .chat-msgs .chat-bubble:not(.chat-photo-only):not(.chat-np-bubble)';
const badgeSelector='.chat-badge-pill';
const categorySelector='.mp-ep-cats>button[data-category]';
const actionSelector='.chat-message-actions:not(.is-closing) .chat-action-face';
const menuSelector=['.mp-ep-panel','.chat-plus-menu','.mp-ctx-menu','.chat-mention-menu','.chat-me-menu','.online-dropdown','.avatar-options-menu','.forum-mention-dropdown','.forum-notif-panel','.nv-smenu','.fd-menu','.fd-pick','.gl-results','.dmx-sheet:not(.dmx-inline-sheet .dmx-sheet)','.msg-popup-inner:not(.is-embedded *)','.chat-react-picker','.mp-notice-picker','.fm-sheet','.fm-cf','.mp-dialog','.forum-copy-dialog','.rc-card','.chat-sheet-anim','#mp-dock.is-profile-bar','.dmx-head.is-profile-bar','.chat-head.is-profile-bar','.nav.is-profile-bar','.chat-pbig-gif'].join(',');
const rowSelector='.dmx-inbox .dmx-row:not(.dmx-pinned-tile)';
const postSelector='.fd .fd-acts';
const dynamicSelector=[bubbleSelector,badgeSelector,rowSelector,postSelector,categorySelector].join(',');
const badgeTints={'vip':'#f5b82e','07':'#34457a','kitty':'#ff7fb8','mask':'#485d91','bot':'#7fb8d6','every':'#465b9a'};
const theme=()=>rootEl.dataset.theme==='light'?'light':'dark';
function isTextBubble(e){return !e.closest('.chat-private:not(.pw-bubble)')&&!/chat-poll-/.test(e.className)&&!e.querySelector('video,iframe,.chat-media,.chat-photo-card,.chat-np-card')}
function shape(e){
 const bubble=e.classList.contains('chat-bubble'),row=bubble?e.closest('.chat-msg'):null,mine=!!row?.classList.contains('mine');
 const power=row?.classList.contains('pw-bubble');
 const colour=power?(row.style.getPropertyValue('--pw-bubble').trim()||'#a9d7f5'):mine?'#a9d7f5':null;
 let badge=null;
 if(e.matches(badgeSelector)){const key=Object.keys(badgeTints).find(k=>e.classList.contains('chat-badge-pill-'+k));badge=badgeTints[key]||'#a3abc4'}
 const action=e.matches(actionSelector)?e.closest('button')?.getAttribute('aria-label'):null;
 const actionTint=action==='Delete message'?'#ef445b':null;
 const menu=e.matches(menuSelector),category=e.matches(categorySelector);
 // Only actual message bubbles inherit the outgoing/Power tint. A
 // glass action inside an outgoing row is an independent surface.
 const menuTint=menu?(theme()==='dark'?'rgba(11,20,42,.50)':'rgba(247,250,255,.52)'):null;
 const incoming=bubble&&!colour;
 const tint=action? actionTint : category?(e.getAttribute('aria-pressed')==='true'?'rgba(169,215,245,.36)':null):colour||badge||menuTint||(incoming&&theme()==='light'?'rgba(236,240,247,.78)':null);
 let radius='capsule';
 if(bubble){
   const cont=row?.classList.contains('is-cont'),next=row?.classList.contains('has-next');
   radius=mine?[19,cont?6:19,6,19]:[cont?6:19,19,19,6];
 }else if(e.matches('.dmx-head')&&!menu)radius=e.matches('.open')?28:24;
 else if(e.matches('.chat-inputbar,.chat-reply-tray'))radius=22;
 else if(menu||e.matches(rowSelector)){const r=parseFloat(getComputedStyle(e).borderTopLeftRadius);radius=Number.isFinite(r)&&r>0?Math.min(r,36):22}
 const ink=power?row.style.getPropertyValue('--pw-bubble-ink').trim():null;
 // Match the existing Power contrast calculation. A pale tint uses the light
 // optical recipe even on a dark page, while deep tints use dark glass.
 const appearance=colour?(ink==='#fff'?'dark':'light'):badge?(badge==='#f5b82e'||badge==='#ff7fb8'||badge==='#7fb8d6'||badge==='#a3abc4'?'light':'dark'):actionTint?'light':theme();
 return {appearance,material:bubble&&!tint?'clear':'regular',radius,...(tint?{tint}:{}),interactive:!menu&&!bubble&&!e.matches(rowSelector)&&!e.matches(postSelector)};
}
function drop(e){const h=handles.get(e);if(!h)return;
 clearTimeout(h.releaseTimer);plateResize.unobserve(e);h.surface?.remove();h.layer?.remove();
 h.host.removeAttribute('data-lg-pressed');delete h.host.dataset.mpHqPlate;
 if(h.host!==e||!e.matches(menuSelector)){h.host.style.scale=h.scale;h.host.style.translate=h.translate;}
 if(h.host!==e)h.host.remove();handles.delete(e);e.classList.remove('mp-hq-rendered','mp-hq-shell-owner','mp-hq-badge','mp-hq-menu','mp-hq-static-host')
}
// Retain the exact neutral shader canvas, then unregister its WebGL surface.
// No actual page backdrop is in these pixels; nothing is persisted or shared.
function cacheFrame(e,h){
 if(!h.plate||h.state!=='warming'||!h.surface)return;
 const layer=h.host.querySelector(':scope>[data-lg-layer]'),canvas=layer?.querySelector('canvas');
 if(!canvas||canvas.hidden||!canvas.style.width||!canvas.width||!canvas.height)return;
 const pixels=canvas.width*canvas.height;
 const entries=[...handles].filter(([,v])=>v.layer).map(([id,v])=>({id,pixels:v.pixels,visible:visibleBubbles.has(id)||present(id),lastUsed:v.lastUsed}));
 entries.push({id:e,pixels,visible:true,lastUsed:++plateClock});
 const evictions=plateEvictions(entries);
 // In the rare case visible plates alone exceed the budget, this new
 // surface stays live. Never evict/recreate a visible bubble in a loop.
 if(evictions.some(id=>id===e||visibleBubbles.has(id))){h.state='uncached';return}
 for(const id of evictions)drop(id);
 h.surface.remove();h.surface=null;h.host.prepend(layer);
 h.layer=layer;h.pixels=pixels;h.lastUsed=plateClock;h.state='cached';
 rememberPlate(h.key,canvas);
 plateResize.observe(e);
}
function rememberPlate(key,canvas){
 if(!key||!canvas||!canvas.width||!canvas.height)return;
 const snap=document.createElement('canvas');
 snap.width=canvas.width;snap.height=canvas.height;
 snap.style.width=canvas.style.width;snap.style.height=canvas.style.height;
 snap.getContext('2d')?.drawImage(canvas,0,0);
 plateBank.set(key,snap);
 if(plateBank.size>48)plateBank.delete(plateBank.keys().next().value);
}
function sharePlate(e,host,key){
 const src=plateBank.get(key);if(!src)return null;
 const layer=document.createElement('span');
 layer.setAttribute('data-lg-layer','');layer.setAttribute('data-lg-ignore','');
 const canvas=document.createElement('canvas');
 canvas.width=src.width;canvas.height=src.height;
 canvas.style.width=src.style.width||e.offsetWidth+'px';
 canvas.style.height=src.style.height||e.offsetHeight+'px';
 canvas.getContext('2d')?.drawImage(src,0,0);
 layer.append(canvas);host.prepend(layer);
 return layer;
}
function ignoreDecor(){
 if(!mobileGlass())return;
 for(const c of $$('canvas.hero-rain,canvas.forum-card-globe,canvas.chat-ge-globe,dotted-chats canvas,dotted-globe canvas,.vip-3d-stage canvas,.stars-3d canvas,.mp-wflag'))
  c.setAttribute('data-lg-ignore','');
}
function markDrawn(e,h){
 if(handles.get(e)!==h)return;
 const canvas=h.host.querySelector(':scope>[data-lg-layer] canvas');
 if(!canvas||canvas.hidden||!canvas.style.width||!canvas.width||!canvas.height)return;
 e.classList.add('mp-hq-rendered');
 cacheFrame(e,h);
}
function activateBadge(e,h){
 if(h.plate!=='badge'||h.state!=='cached')return;
 clearTimeout(h.releaseTimer);h.state='held';
 delete h.host.dataset.mpHqPlate;
 // Hold uses the native library and real backdrop, not a canned animation.
 // Retain the cached plate until a full optical frame is ready.
 h.surface=glass(h.host,shape(e));
 glassDrawn().then(()=>{if(handles.get(e)===h&&h.state==='held')h.layer?.remove()}).catch(stop);
}
function releaseBadges(){
 for(const [e,h] of handles){
  if(h.state!=='held')continue;
  clearTimeout(h.releaseTimer);
  h.releaseTimer=setTimeout(()=>{
   if(handles.get(e)!==h||h.state!=='held')return;
   h.surface?.remove();h.surface=null;h.host.style.scale=h.scale;h.host.style.translate=h.translate;
   h.host.removeAttribute('data-lg-pressed');h.host.dataset.mpHqPlate=theme();h.host.prepend(h.layer);
   h.state='cached';
  },550);
 }
}
function stop(){failed=true;canRender=false;rootEl.dataset.hqGpu='unavailable';[...handles.keys()].forEach(drop);restoreToolbar();schedule()}
function present(e){const r=e.getBoundingClientRect();return e.isConnected&&r.width>0&&r.height>0&&!e.closest('[hidden]')&&(!e.closest('[inert]')||e.matches(actionSelector))&&getComputedStyle(e).visibility!=='hidden'}
function sync(){
 task=0; if(!canRender||failed||document.hidden)return;
 if(paused&&mobileGlass())return;
 try{
 const nextMode=theme();if(mode!==nextMode){for(const [e,h] of handles)if(h.plate)drop(e);plateBank.clear();mode=nextMode;setGlassBackdrop(mode==='dark'?'#070f29':'#fff')}
 // Only the visible plain text bubbles allocate surfaces. Media and specialised animations retain their existing render path.
 const bubblePool=[...visibleBubbles].filter(e=>e.matches(bubbleSelector)&&present(e)&&isTextBubble(e));
 const closeToView=e=>{const r=e.getBoundingClientRect();return r.bottom>=-64&&r.top<=innerHeight+64};
 const eligible=bubblePool.filter(closeToView).slice(-12);
 // Keep the existing glass surfaces through active scroll and keyboard
 // repositioning; reconcile only once the scroll settles.
 if(paused)for(const e of handles.keys())if(e.matches(bubbleSelector)&&e.isConnected&&!eligible.includes(e)&&eligible.length<14)eligible.push(e);
 const rows=[...visibleBubbles].filter(e=>e.matches(rowSelector)&&present(e)&&closeToView(e)).slice(0,7);
 const categories=[...visibleBubbles].filter(e=>e.matches(categorySelector)&&present(e)).slice(0,9);
 const posts=[...visibleBubbles].filter(e=>e.matches(postSelector)&&present(e)&&closeToView(e)).slice(0,4);
 const badges=[...visibleBubbles].filter(e=>e.matches(badgeSelector)&&present(e)).slice(0,8);
 const menuCandidates=$$(menuSelector).filter(present).filter(e=>!e.closest('.mp-hq-optical-shell')&&!(e.matches('.chat-sheet-anim')&&e.closest('.mp-profile-bar')));
 const menus=menuCandidates.filter(e=>!menuCandidates.some(parent=>parent!==e&&parent.contains(e)&&!e.matches('.mp-ctx-menu,.fd-menu,.chat-mention-menu,.forum-mention-dropdown'))).slice(-4);
 const actions=$$(actionSelector).filter(present).slice(-3);
 const targets=new Set([...$$(placement).filter(present),...eligible,...badges,...menus,...actions,...rows,...posts,...categories]);
 if(rootEl.matches('.mp-kb,.mp-chat-keyboard-transit'))for(const e of [...targets])if(e.matches('.dmx-head:not(.is-profile-bar)'))targets.delete(e);
 for(const [e,h] of handles)if(!targets.has(e)&&(!h.layer||!e.isConnected||e.closest('[hidden]')))drop(e);
 const added=[];
 let spawned=0,deferred=false;
 ignoreDecor();
 for(const e of targets){
 // A chat header becomes a menu without being replaced. Refresh the
 // menu marker on every sync, not only when allocating its first surface.
 e.classList.toggle('mp-hq-menu',e.matches(menuSelector));
 const o=shape(e),plate=mobileGlass()?plateKind(e.matches(bubbleSelector),e.matches(badgeSelector),e.matches(rowSelector),e.matches(postSelector),e.matches(placement)||e.matches(categorySelector)||e.matches(actionSelector)||e.matches(menuSelector)):null;
 const key=plate?plateKey(mode,o,e.offsetWidth,e.offsetHeight):JSON.stringify(o);
 let old=handles.get(e);
 if(old?.plate&&old.key!==key){drop(e);old=null}
 if(old&&!e.classList.contains('mp-hq-rendered')&&drawn)markDrawn(e,old);
 if(old?.plate&&old.state==='warming'&&drawn)cacheFrame(e,old);
 if(old?.layer){old.lastUsed=++plateClock;continue}
 if(!old){
   if(plate&&mobileGlass()&&!plateBank.has(key)&&spawned>=mobileSpawnLimit){deferred=true;continue}
   // The editable composer gets an independent optical host, so Glass HQ's
   // hold does not block native caret placement, text selection or typing.
   let host=e;
   if(e.matches('.chat-inputbar,'+bubbleSelector+','+badgeSelector+','+actionSelector+','+rowSelector+','+postSelector+','+categorySelector)){
     if(getComputedStyle(e).position==='static')e.classList.add('mp-hq-static-host');
     host=document.createElement('span');host.className='mp-hq-optical-shell';host.setAttribute('aria-hidden','true');
     // All legacy foreground children (including badge glyphs) retain their
     // layout; the optical host never participates in flex or grid sizing.
     e.prepend(host);
     e.classList.add('mp-hq-shell-owner');
     if(e.matches(badgeSelector))e.classList.add('mp-hq-badge');
     if(e.matches(categorySelector))host.classList.add('mp-hq-category-glass');
   }
   // A single native Glass HQ surface per actual menu outer host. Do not
   // add a nested shell into scrollable/flex menu contents.
   if(e.matches(menuSelector)){e.classList.add('mp-hq-menu');if(getComputedStyle(e).position==='static')e.classList.add('mp-hq-static-host')}

   const scale=host.style.scale,translate=host.style.translate;
   if(plateUsesThemeBackdrop(plate))host.dataset.mpHqPlate=mode;
   if(plate&&mobileGlass()){
     const shared=sharePlate(e,host,key);
     if(shared){
       const h={surface:null,key,host,scale,translate,plate,state:'cached',layer:shared,pixels:(shared.querySelector('canvas')?.width||0)*(shared.querySelector('canvas')?.height||0),lastUsed:++plateClock};
       handles.set(e,h);e.classList.add('mp-hq-rendered');plateResize.observe(e);continue;
     }
     spawned++;
   }
   const surface=glass(host,plate?{...o,interactive:false}:o);
   const h={surface,key,host,scale,translate,plate,state:plate?'warming':'live'};
   handles.set(e,h);added.push([e,h])
 }
 else if(old.key!==key){old.surface.update(o);old.key=key}
 }
 if(deferred)schedule();
 if(drawn&&added.length)glassDrawn().then(()=>{if(failed)return;for(const [e,h] of added)markDrawn(e,h)}).catch(stop);
 if(!started){started=true;let timer=setTimeout(()=>{if(!drawn)stop()},3500);glassDrawn().then(()=>{clearTimeout(timer);if(failed)return;drawn=true;rootEl.dataset.hqGpu='ready';for(const [e,h] of handles)markDrawn(e,h);schedule()}).catch(()=>{clearTimeout(timer);stop()})}
 }catch(err){console.warn('Misere Glass HQ: keeping readable controls',err);stop()}
}
function schedule(){if(!task)task=requestAnimationFrame(sync)}
const io=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){if(isIntersecting)visibleBubbles.add(target);else visibleBubbles.delete(target)}
 if(!paused)schedule();
},{root:null,rootMargin:'120px 0px',threshold:.01});
function scanBubble(n){if(n.nodeType!==1)return;
 for(const e of (n.matches(menuSelector)?[n,...$$(menuSelector,n)]:$$(menuSelector,n)))observer.observe(e,{attributes:true,attributeFilter:['class','hidden','open']});
 for(const e of (n.matches('.chat-reply-tray')?[n]:$$('.chat-reply-tray',n)))observer.observe(e,{attributes:true,attributeFilter:['hidden','class']});
 const list=n.matches(dynamicSelector)?[n,...$$(dynamicSelector,n)]:$$(dynamicSelector,n);for(const e of list)if(!observed.has(e)){observed.add(e);io.observe(e);if(e.matches(categorySelector))observer.observe(e,{attributes:true,attributeFilter:['aria-pressed']});if(e.matches(bubbleSelector)){const row=e.closest('.chat-msg');if(row)observer.observe(row,{attributes:true,attributeFilter:['class','style']})}}}
function prune(){for(const e of observed)if(!e.isConnected){io.unobserve(e);observed.delete(e);visibleBubbles.delete(e);drop(e)}}
function syncIcons(){
 const dock=$('#mp-dock');if(!dock)return;
 const config={shop:ShoppingBag,forum:Globe,journal:Chat,cart:Bag};
 for(const b of $$('.nv-tabs .nv-tab',dock)){
   const data=config[b.dataset.view];if(!data)continue;
   if(!b.querySelector('.mp-hq-icon'))b.insertBefore(makeIcon(data),b.firstChild);
   const pressed=String(b.classList.contains('on'));if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);
 }
 for(const [sel,ico] of [['.nv-back',Back],['.shelf-login',Person]]){
 const b=$(sel,dock);if(b&&!b.querySelector('.mp-hq-icon'))b.insertBefore(makeIcon(ico),b.firstChild);
 }

 for(const e of $$('.dmx-head-row > .dmx-ib[data-act="back"],.dmx-room-back,.dmx-head-row>.dmx-more'))if(!e.querySelector('.mp-hq-icon'))e.insertBefore(makeIcon(e.matches('.dmx-more')?More:Back),e.firstChild);
}
function restoreToolbar(){
 if(!navRoot)return;
 const bar=$('#mp-dock .nv-tabs');
 if(bar&&navFallback)bar.prepend(navFallback);navFallback=null;
 try{navRoot.unmount()}catch{}
 navHost?.remove();navRoot=null;navHost=null;navOriginal=null;navSig='';
 if(bar)bar.classList.remove('mp-hq-toolbar-mounted');
}
const navIcons={shop:ShoppingBag,forum:Globe,journal:Chat,cart:Bag};
function ReactIcon({data}){return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="mp-hq-icon">{data.map(([tag,attrs],i)=>React.createElement(tag,{...attrs,key:i}))}</svg>}
class Boundary extends React.Component{state={failed:false};static getDerivedStateFromError(){return {failed:true}}componentDidCatch(){setTimeout(stop,0)}render(){return this.state.failed?null:this.props.children}}
function updateToolbar(){
 if(!navRoot||!navOriginal)return;
 const tabs=navOriginal.filter(b=>!b.hidden),selected=tabs.find(b=>b.classList.contains('on'))?.dataset.view||tabs[0]?.dataset.view;
 const signature=theme()+'|'+selected+'|'+tabs.map(b=>b.dataset.view+':'+b.getAttribute('aria-label')).join(',');
 if(signature===navSig)return;navSig=signature;
 const choose=value=>{const target=navOriginal.find(b=>b.dataset.view===value&&!b.hidden);if(target)target.click()};
 navRoot.render(<Boundary><GlassProvider appearance={theme()} material="regular"><GlassTabBar value={selected} onValueChange={choose} onReselect={choose} className="mp-hq-tabbar" aria-label="Pages" material="regular" radius="capsule">{tabs.map(b=><GlassTab key={b.dataset.view} value={b.dataset.view} data-view={b.dataset.view} aria-label={b.getAttribute('aria-label')||b.dataset.view} icon={<ReactIcon data={navIcons[b.dataset.view]||ShoppingBag}/>}/>)}</GlassTabBar></GlassProvider></Boundary>);
}
function mountToolbar(){
 if(!canRender||failed||navRoot)return;
 const parent=$('#mp-dock .nv-tabs');if(!parent)return;
 navOriginal=$$('.nv-tab',parent);navHost=document.createElement('div');navHost.className='mp-hq-toolbar-host';parent.append(navHost);
 try{
 navRoot=createRoot(navHost);flushSync(updateToolbar);
 if(!navHost.querySelector('[data-lg-tabbar]'))throw Error('Glass HQ tab bar did not mount');
 // Only one visible/DOM navigation at a time. The detached fallback
 // nodes keep the existing routing/cache listeners and can be restored if
 // WebGL becomes unavailable; they never paint behind native GlassTabBar.
 navFallback=document.createDocumentFragment();
 for(const e of [...parent.children])if(e!==navHost)navFallback.append(e);

 parent.classList.add('mp-hq-toolbar-mounted');
 }catch(err){console.warn('Misere Glass HQ TabBar:',err);stop()}
}
rootEl.classList.add('mp-hq-ui');rootEl.dataset.hqGpu=canRender?'warming':'unavailable';
// Rain repaints every frame. On touch devices that invalidates every live
// glass surface and keeps the renderer awake. The rain stays visible; glass
// samples the page without chasing each rain frame.
 if(mobileGlass())ignoreDecor();
syncIcons();
if(canRender){mountToolbar();schedule()}
let mutationFrame=0;
const observer=new MutationObserver(records=>{
 let changed=false,hasIcons=false;
 for(const record of records){
  if(record.type==='attributes'){if(record.target===rootEl||record.target.id==='mp-dock'||record.target.matches?.('.nv-tab,.nv-bell,.dmx-head,.panel,.chat-msg,.chat-reply-tray,'+menuSelector+','+categorySelector))changed=true;continue;}
  for(const node of record.addedNodes){if(node.nodeType!==1||node.matches('canvas,[data-lg-ignore],[data-lg-layer],.mp-hq-icon,.mp-hq-optical-shell'))continue;changed=true;if(node.matches('.dmx-head,.dmx-head-row,.nv-tab,.shelf-login')||node.querySelector('.dmx-head-row,.nv-tab,.shelf-login'))hasIcons=true;if(canRender)scanBubble(node)}
  for(const node of record.removedNodes)if(node.nodeType===1&&!node.matches('canvas,[data-lg-ignore],[data-lg-layer],.mp-hq-icon,.mp-hq-optical-shell')){changed=true;break;}
 }
 if(changed&&!mutationFrame)mutationFrame=requestAnimationFrame(()=>{mutationFrame=0;syncIcons();ignoreDecor();if(canRender){updateToolbar();prune();if(!paused)schedule()}});
});
observer.observe(document.body,{childList:true,subtree:true});
if(canRender)scanBubble(document.body);
const replyTray=$('#chat .chat-reply-tray');if(replyTray)observer.observe(replyTray,{attributes:true,attributeFilter:['hidden','class']});
observer.observe(rootEl,{attributes:true,attributeFilter:['data-theme','class']});
const dock=$('#mp-dock');if(dock){observer.observe(dock,{attributes:true,attributeFilter:['class','hidden','data-state','data-notice-mode'],subtree:true});for(const b of (navOriginal||$$('.nv-tab',dock)))observer.observe(b,{attributes:true,attributeFilter:['class','hidden','aria-selected']})}
// The indicator is pointer-transparent so buttons keep their original native
// click/drag semantics. Forward the press only, never a click or touchmove.
document.addEventListener('pointerdown',ev=>{
 if(!canRender||!drawn||ev.button!==0||!(ev.target instanceof Element))return;
 const button=ev.target.closest('.fd-tabs>button.on,.dmx-inbox-filters>button.on');
 const composer=ev.target.closest('.chat-inputbar');
 let e=button?.parentElement.querySelector('.fd-tab-ink,.mp-menu-tab-ind');
 if(!e&&composer&&!ev.target.closest('textarea,input,button,[contenteditable]'))e=composer;
 if(!e)e=ev.target.closest('.chat-message-actions>button')?.querySelector('.chat-action-face');
 if(!e&&!ev.target.closest('textarea,input,button,a,video,[contenteditable]'))e=ev.target.closest(badgeSelector);
 if(!e)e=ev.target.closest(postSelector+','+categorySelector);
 // Shell holds forward pointer-only, preserving the real swipe/scroll route.
 if(e&&e.matches(menuSelector))return;
 const h=e&&handles.get(e);
 if(!h)return;
 if(h.state==='held')clearTimeout(h.releaseTimer);
 if(h.state==='cached'&&h.plate==='badge')activateBadge(e,h);
 if(!h.surface)return;
 h.host.dispatchEvent(new PointerEvent('pointerdown',{pointerId:ev.pointerId,pointerType:ev.pointerType,button:0,buttons:ev.buttons,clientX:ev.clientX,clientY:ev.clientY,isPrimary:ev.isPrimary,bubbles:false}));
},{capture:true,passive:true});
document.addEventListener('pointerup',releaseBadges,{capture:true,passive:true});document.addEventListener('pointercancel',releaseBadges,{capture:true,passive:true});
document.addEventListener('focusin',schedule);document.addEventListener('focusout',schedule);
document.addEventListener('mp-chat-view-change',()=>{syncIcons();if(canRender){scanBubble($('#chat')||document.body);schedule()}});
document.addEventListener('scroll',e=>{
 const target=e.target;if(canRender&&target instanceof HTMLElement&&target.matches(menuSelector)&&handles.has(target)){
   const layer=target.querySelector(':scope>[data-lg-layer]');if(layer)layer.style.transform='translate('+target.scrollLeft+'px,'+target.scrollTop+'px)';
 }
 if(!canRender||!target?.closest?.('.chat-msgs,.dmx-inbox,#forum,.fd'))return;
 paused=true;clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{
   paused=false;
   ignoreDecor();
   schedule();
   // Keep retained plates through the gesture. Recapture one settled surface
   // per frame so the resting glass updates without a single long hitch.
   const stale=[...handles].filter(([,h])=>plateRecaptureOnSettle(h.plate)).map(([e])=>e);
   const step=()=>{const e=stale.shift();if(!e)return;drop(e);schedule();if(stale.length)requestAnimationFrame(step)};
   step();
 },160)
},{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const e of [...handles.keys()])drop(e)}else schedule()});
window.addEventListener('resize',schedule,{passive:true});
window.MPGlassHQ={releaseMenu:e=>{if(handles.has(e)){drop(e);schedule()}},renderer:'@glass-hq/liquid-glass@0.1.2',stats:()=>({gpu:rootEl.dataset.hqGpu,surfaces:[...handles.values()].filter(h=>h.surface).length,cachedPlates:[...handles.values()].filter(h=>h.layer).length,cachedPlatePixels:[...handles.values()].reduce((n,h)=>n+(h.pixels||0),0),bubbles:[...handles.keys()].filter(e=>e.matches(bubbleSelector)).length,badges:[...handles.keys()].filter(e=>e.matches(badgeSelector)).length,composer:[...handles.keys()].filter(e=>e.matches('.chat-inputbar,.chat-plus')).length,menus:[...handles.keys()].filter(e=>e.matches(menuSelector)).length,actions:[...handles.keys()].filter(e=>e.matches(actionSelector)).length,inboxRows:[...handles.keys()].filter(e=>e.matches(rowSelector)).length,postBars:[...handles.keys()].filter(e=>e.matches(postSelector)).length,emojiCategories:[...handles.keys()].filter(e=>e.matches(categorySelector)).length,toolbar:!!navRoot})};
