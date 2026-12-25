/* Scope: existing live dock, Globe/Chats filter tabs, conversation header, bubbles, composer and badge pills.
   All event/state ownership remains in the app. Glass HQ owns the optical renderer. */
import React,{useLayoutEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {GlassTabBar,GlassTab,GlassProvider} from '@glass-hq/liquid-glass/react';
import {glass,glassDrawn,setGlassBackdrop} from '@glass-hq/liquid-glass';
import '@glass-hq/liquid-glass/styles.css';
import {plateKind,plateKey,plateEvictions,plateUsesThemeBackdrop,plateRecaptureOnSettle} from './hq-plate-cache.mjs';
/* Nav icons are filled (dc, Dec 24). Same Hugeicons Stroke Rounded silhouettes, drawn as solid shapes with cut-out details. */
const ShoppingBag=[["path",{d:"M3.32352 13.0113C3.6739 10.009 4.18586 7.75784 4.66063 6.15851C5.04994 4.84711 5.24459 4.19141 6.04283 3.5957C6.84107 3 7.65697 3 9.28876 3H14.7113C16.3431 3 17.159 3 17.9572 3.5957C18.7554 4.19141 18.9501 4.84711 19.3394 6.15851C19.8142 7.75784 20.3261 10.009 20.6765 13.0113C21.0895 16.5497 21.2959 18.3189 20.1027 19.6594C18.9095 21 16.9758 21 13.1084 21H10.8916C7.02422 21 5.09052 21 3.89731 19.6594C2.70411 18.3189 2.91058 16.5497 3.32352 13.0113ZM8.2 6.9A.8.8 0 0 1 9.8 6.9A2.2 2.2 0 0 0 14.2 6.9A.8.8 0 0 1 15.8 6.9A3.8 3.8 0 0 1 8.2 6.9Z",fill:"currentColor",fillRule:"evenodd"}]];
const Globe=[["defs",{},[["mask",{id:"mp-nav-globe-cut",maskUnits:"userSpaceOnUse",x:"0",y:"0",width:"24",height:"24"},[["rect",{width:"24",height:"24",fill:"#fff"}],["g",{fill:"none",stroke:"#000",strokeWidth:"1.3"},[["path",{d:"M8.2 12C8.2 17.6 12 21.6 12 21.6C12 21.6 15.8 17.6 15.8 12C15.8 6.4 12 2.4 12 2.4C12 2.4 8.2 6.4 8.2 12Z"}],["path",{d:"M1.5 9H22.5M1.5 15H22.5"}]]]]]]],["circle",{cx:"12",cy:"12",r:"10",fill:"currentColor",mask:"url(#mp-nav-globe-cut)"}]];
const Chat=[["path",{d:"M21.4961 12C21.4961 17.2467 17.2428 21.5 11.9961 21.5C10.368 21.5 8.83549 21.0904 7.49609 20.3687C5.62786 19.362 4.37071 20.2979 3.26202 20.4658C3.09383 20.4913 2.92634 20.4302 2.80606 20.31C2.6235 20.1274 2.58875 19.8451 2.6896 19.6074C3.12475 18.5818 3.5243 16.6382 2.9795 15C2.6659 14.057 2.49609 13.0483 2.49609 12C2.49609 6.75329 6.74939 2.5 11.9961 2.5C17.2428 2.5 21.4961 6.75329 21.4961 12ZM6.75 12a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0-2.5 0ZM10.75 12a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0-2.5 0ZM14.75 12a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0-2.5 0Z",fill:"currentColor",fillRule:"evenodd"}]];
const Bag=[["path",{d:"M2 2.2a.9.9 0 0 0 0 1.8h.2c1.2 0 1.5.1 1.7.3c.2.2.3.6.4 1.9l.25 3.5c.14 2 .22 3.1.58 4.05a6.3 6.3 0 0 0 4.55 4.02c.95.27 2.05.27 4.03.27c2.1 0 3.25 0 4.2-.3a6.1 6.1 0 0 0 4.05-4.05c.3-.98.3-2.1.3-4.2c0-.75 0-1.2-.12-1.6a2.6 2.6 0 0 0-1.75-1.75c-.4-.12-.85-.12-1.6-.12H6.05l-.02-.3c-.08-1.1-.2-2.3-1.1-3.1C4.1 2.1 3.1 2.2 2 2.2Z",fill:"currentColor"}],["circle",{cx:"9.75",cy:"20.25",r:"1.55",fill:"currentColor"}],["circle",{cx:"18.25",cy:"20.25",r:"1.55",fill:"currentColor"}]];
import Back from '@hugeicons/core-free-icons/dist/esm/ArrowLeft01Icon';
const Person=[["circle",{cx:"12",cy:"7.4",r:"4.4",fill:"currentColor"}],["path",{d:"M12 13.6c-4.3 0-7.6 2.9-7.9 6.9c-.05.7.5 1.25 1.2 1.25h13.4c.7 0 1.25-.55 1.2-1.25c-.3-4-3.6-6.9-7.9-6.9Z",fill:"currentColor"}]];
import More from '@hugeicons/core-free-icons/dist/esm/MoreHorizontalIcon';
const rootEl=document.documentElement;
const $=(s,p=document)=>p.querySelector(s);
const $$=(s,p=document)=>Array.from(p.querySelectorAll(s));
const makeIcon=(data)=>{
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  Object.entries({viewBox:'0 0 24 24',fill:'none','aria-hidden':'true',focusable:'false',class:'mp-hq-icon'}).forEach(([k,v])=>svg.setAttribute(k,v));
  const names={strokeLinecap:'stroke-linecap',strokeLinejoin:'stroke-linejoin',strokeWidth:'stroke-width',fillRule:'fill-rule',clipRule:'clip-rule'};
  const add=(parent,list)=>{for(const [tag,attrs,kids] of list){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))if(k!=='key')n.setAttribute(names[k]||k,v);if(kids)add(n,kids);parent.append(n)}};
  add(svg,data);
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
 plateResize.observe(e);
}
function ignoreDecor(){
 if(!mobileGlass())return;
 for(const c of $$('canvas.hero-rain,canvas.forum-card-globe,canvas.chat-ge-globe,dotted-chats canvas,dotted-globe canvas,.vip-3d-stage canvas,.stars-3d canvas,.mp-wflag,.mp-ep-grid'))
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
 if((h.plate!=='badge'&&h.plate!=='row')||h.state!=='cached')return;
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
 const nextMode=theme();if(mode!==nextMode){for(const [e,h] of handles)if(h.plate)drop(e);mode=nextMode;setGlassBackdrop(mode==='dark'?'#070f29':'#fff')}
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
 for(const [e,h] of handles)if(!targets.has(e)&&(!e.isConnected||!h.layer))drop(e);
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
   if(plate&&mobileGlass()&&spawned>=mobileSpawnLimit){deferred=true;continue}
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
   if(plate&&mobileGlass())spawned++;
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
const reactNodes=data=>data.map(([tag,attrs,kids],i)=>React.createElement(tag,{...attrs,key:i},kids?reactNodes(kids):undefined));
function ReactIcon({data}){return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="mp-hq-icon">{reactNodes(data)}</svg>}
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
 if(!e)e=ev.target.closest(rowSelector);
 // Shell holds forward pointer-only, preserving the real swipe/scroll route.
 if(e&&e.matches(menuSelector))return;
 const h=e&&handles.get(e);
 if(!h)return;
 if(h.state==='held')clearTimeout(h.releaseTimer);
 if(h.state==='cached'&&(h.plate==='badge'||h.plate==='row'))activateBadge(e,h);
 if(!h.surface)return;
 h.host.dispatchEvent(new PointerEvent('pointerdown',{pointerId:ev.pointerId,pointerType:ev.pointerType,button:0,buttons:ev.buttons,clientX:ev.clientX,clientY:ev.clientY,isPrimary:ev.isPrimary,bubbles:false}));
},{capture:true,passive:true});
document.addEventListener('pointerup',releaseBadges,{capture:true,passive:true});document.addEventListener('pointercancel',releaseBadges,{capture:true,passive:true});
document.addEventListener('focusin',schedule);document.addEventListener('focusout',schedule);
document.addEventListener('mp-chat-view-change',()=>{syncIcons();if(canRender){scanBubble($('#chat')||document.body);requestAnimationFrame(()=>requestAnimationFrame(schedule))}});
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
 },180)
},{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const e of [...handles.keys()])drop(e)}else schedule()});
window.addEventListener('resize',schedule,{passive:true});
window.MPGlassHQ={releaseMenu:e=>{if(handles.has(e)){drop(e);schedule()}},renderer:'@glass-hq/liquid-glass@0.1.2',stats:()=>({gpu:rootEl.dataset.hqGpu,surfaces:[...handles.values()].filter(h=>h.surface).length,cachedPlates:[...handles.values()].filter(h=>h.layer).length,cachedPlatePixels:[...handles.values()].reduce((n,h)=>n+(h.pixels||0),0),bubbles:[...handles.keys()].filter(e=>e.matches(bubbleSelector)).length,badges:[...handles.keys()].filter(e=>e.matches(badgeSelector)).length,composer:[...handles.keys()].filter(e=>e.matches('.chat-inputbar,.chat-plus')).length,menus:[...handles.keys()].filter(e=>e.matches(menuSelector)).length,actions:[...handles.keys()].filter(e=>e.matches(actionSelector)).length,inboxRows:[...handles.keys()].filter(e=>e.matches(rowSelector)).length,postBars:[...handles.keys()].filter(e=>e.matches(postSelector)).length,emojiCategories:[...handles.keys()].filter(e=>e.matches(categorySelector)).length,toolbar:!!navRoot})};
