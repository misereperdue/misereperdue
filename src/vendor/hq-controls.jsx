/* Scope: existing live dock, Globe/Chats filter tabs, conversation header, bubbles, composer and badge pills.
   All event/state ownership remains in the app. Glass HQ owns the optical renderer. */
import React,{useLayoutEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {GlassTabBar,GlassTab,GlassProvider} from '@glass-hq/liquid-glass/react';
import {glass,glassDrawn,setGlassBackdrop} from '@glass-hq/liquid-glass';
import '@glass-hq/liquid-glass/styles.css';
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
let navRoot=null,navOriginal=null,navHost=null,navSig='',navFallback=null,task=0,scrollTimer=0,paused=false,failed=false,drawn=false,started=false,mode='dark';
const placement='.fd-tab-ink,.dmx-inbox-filters>.mp-menu-tab-ind,#chat .chat-inputrow>.chat-inputbar,#chat .chat-inputrow>.chat-plus,.dmx-head:not(.is-profile-bar),#mp-dock.shelves:not(.is-profile-bar) .nv-rg,#mp-dock.shelves:not(.is-profile-bar) .nv-back';
const bubbleSelector='#chat .chat-msgs .chat-bubble:not(.chat-photo-only):not(.chat-np-bubble)';
const badgeSelector='.chat-badge-pill';
const categorySelector='.mp-ep-cats>button[data-category]';
const actionSelector='.chat-message-actions:not(.is-closing) .chat-action-face';
const menuSelector=['.mp-ep-panel','.chat-plus-menu','.mp-ctx-menu','.chat-mention-menu','.chat-me-menu','.online-dropdown','.avatar-options-menu','.forum-mention-dropdown','.forum-notif-panel','.nv-smenu','.fd-menu','.fd-pick','.gl-results','.dmx-sheet:not(.dmx-inline-sheet .dmx-sheet)','.msg-popup-inner:not(.is-embedded *)','.chat-react-picker','.mp-notice-picker','.fm-sheet','.fm-cf','.mp-dialog','.forum-copy-dialog','.rc-card','.chat-sheet-anim','#mp-dock.is-profile-bar','.dmx-head.is-profile-bar','.chat-head.is-profile-bar','.nav.is-profile-bar','.chat-pbig-gif','.dmx-actions-tray'].join(',');
const rowSelector='.dmx-inbox .dmx-row:not(.dmx-pinned-tile)';
const postSelector='.fd .fd-acts';
const dynamicSelector=[bubbleSelector,badgeSelector,rowSelector,postSelector,categorySelector].join(',');
const badgeTints={'vip':'#f5b82e','07':'#34457a','kitty':'#ff7fb8','mask':'#485d91','bot':'#7fb8d6','every':'#465b9a'};
const theme=()=>rootEl.dataset.theme==='light'?'light':'dark';
function isTextBubble(e){return !e.closest('.chat-private:not(.pw-bubble)')&&!/chat-poll-/.test(e.className)&&!e.querySelector('video,iframe,.chat-media,.chat-photo-card,.chat-embed,.chat-np-card')}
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
 const tint=action? actionTint : category?(e.getAttribute('aria-pressed')==='true'?'rgba(169,215,245,.36)':null):colour||badge||menuTint;
 let radius='capsule';
 if(bubble){
   const cont=row?.classList.contains('is-cont'),next=row?.classList.contains('has-next');
   radius=mine?[19,cont?6:19,6,19]:[cont?6:19,19,19,6];
 }else if(e.matches('.dmx-head')&&!menu)radius=e.matches('.open')?28:24;
 else if(e.matches('.chat-inputbar'))radius=22;
 else if(menu||e.matches(rowSelector)){const r=parseFloat(getComputedStyle(e).borderTopLeftRadius);radius=Number.isFinite(r)&&r>0?Math.min(r,36):22}
 const ink=power?row.style.getPropertyValue('--pw-bubble-ink').trim():null;
 // Match the existing Power contrast calculation. A pale tint uses the light
 // optical recipe even on a dark page, while deep tints use dark glass.
 const appearance=colour?(ink==='#fff'?'dark':'light'):badge?(badge==='#f5b82e'||badge==='#ff7fb8'||badge==='#7fb8d6'||badge==='#a3abc4'?'light':'dark'):actionTint?'light':theme();
 return {appearance,material:bubble&&!tint?'clear':'regular',radius,...(tint?{tint}:{}),interactive:!menu&&!bubble};
}
function drop(e){const h=handles.get(e);if(!h)return;h.surface.remove();h.host.removeAttribute('data-lg-pressed');if(h.host!==e||!e.matches(menuSelector)){h.host.style.scale=h.scale;h.host.style.translate=h.translate;}if(h.host!==e)h.host.remove();handles.delete(e);e.classList.remove('mp-hq-rendered','mp-hq-shell-owner','mp-hq-badge','mp-hq-menu','mp-hq-static-host')}
function stop(){failed=true;canRender=false;rootEl.dataset.hqGpu='unavailable';[...handles.keys()].forEach(drop);restoreToolbar();schedule()}
function present(e){const r=e.getBoundingClientRect();return e.isConnected&&r.width>0&&r.height>0&&!e.closest('[hidden]')&&(!e.closest('[inert]')||e.matches(actionSelector))&&getComputedStyle(e).visibility!=='hidden'}
function sync(){
 task=0; if(!canRender||failed||document.hidden)return;
 try{
 const nextMode=theme();if(mode!==nextMode){mode=nextMode;setGlassBackdrop(mode==='dark'?'#070f29':'#fff')}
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
 for(const e of [...handles.keys()])if(!targets.has(e))drop(e);
 const added=[];
 for(const e of targets){
 // A chat header becomes a menu without being replaced. Refresh the
 // menu marker on every sync, not only when allocating its first surface.
 e.classList.toggle('mp-hq-menu',e.matches(menuSelector));
 const o=shape(e),key=JSON.stringify(o),old=handles.get(e);
 if(!old){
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

   const scale=host.style.scale,translate=host.style.translate,surface=glass(host,o);
   handles.set(e,{surface,key,host,scale,translate});added.push(e)
 }
 else if(old.key!==key){old.surface.update(o);old.key=key}
 }
 if(drawn&&added.length)glassDrawn().then(()=>{if(failed)return;for(const e of added)if(handles.has(e))e.classList.add('mp-hq-rendered')}).catch(stop);
 if(!started){started=true;let timer=setTimeout(()=>{if(!drawn)stop()},3500);glassDrawn().then(()=>{clearTimeout(timer);if(failed)return;drawn=true;rootEl.dataset.hqGpu='ready';for(const e of handles.keys())e.classList.add('mp-hq-rendered');schedule()}).catch(()=>{clearTimeout(timer);stop()})}
 }catch(err){console.warn('Misere Glass HQ: keeping readable controls',err);stop()}
}
function schedule(){if(!task)task=requestAnimationFrame(sync)}
const io=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){if(isIntersecting)visibleBubbles.add(target);else visibleBubbles.delete(target)}
 if(!paused)schedule();
},{root:null,rootMargin:'120px 0px',threshold:.01});
function scanBubble(n){if(n.nodeType!==1)return;
 for(const e of (n.matches(menuSelector)?[n,...$$(menuSelector,n)]:$$(menuSelector,n)))observer.observe(e,{attributes:true,attributeFilter:['class','hidden','open']});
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
syncIcons();
if(canRender){mountToolbar();schedule()}
let mutationFrame=0;
const observer=new MutationObserver(records=>{
 let changed=false,hasIcons=false;
 for(const record of records){
  if(record.type==='attributes'){if(record.target===rootEl||record.target.id==='mp-dock'||record.target.matches?.('.nv-tab,.nv-bell,.dmx-head,.panel,.chat-msg,'+menuSelector+','+categorySelector))changed=true;continue;}
  for(const node of record.addedNodes){if(node.nodeType!==1||node.matches('canvas,[data-lg-ignore],[data-lg-layer],.mp-hq-icon,.mp-hq-optical-shell'))continue;changed=true;if(node.matches('.dmx-head,.dmx-head-row,.nv-tab,.shelf-login')||node.querySelector('.dmx-head-row,.nv-tab,.shelf-login'))hasIcons=true;if(canRender)scanBubble(node)}
  for(const node of record.removedNodes)if(node.nodeType===1&&!node.matches('canvas,[data-lg-ignore],[data-lg-layer],.mp-hq-icon,.mp-hq-optical-shell')){changed=true;break;}
 }
 if(changed&&!mutationFrame)mutationFrame=requestAnimationFrame(()=>{mutationFrame=0;syncIcons();if(canRender){updateToolbar();prune();schedule()}});
});
observer.observe(document.body,{childList:true,subtree:true});
if(canRender)scanBubble(document.body);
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
 if(!e)e=ev.target.closest(rowSelector+','+postSelector+','+categorySelector);
 // Shell holds forward pointer-only, preserving the real swipe/scroll route.
 if(e&&e.matches(menuSelector))return;
 const h=e&&handles.get(e);
 if(!h)return;
 h.host.dispatchEvent(new PointerEvent('pointerdown',{pointerId:ev.pointerId,pointerType:ev.pointerType,button:0,buttons:ev.buttons,clientX:ev.clientX,clientY:ev.clientY,isPrimary:ev.isPrimary,bubbles:false}));
},{capture:true,passive:true});
document.addEventListener('focusin',schedule);document.addEventListener('focusout',schedule);
document.addEventListener('mp-chat-view-change',()=>{syncIcons();if(canRender){scanBubble(document.body);schedule()}});
document.addEventListener('scroll',e=>{
 const target=e.target;if(canRender&&target instanceof HTMLElement&&target.matches(menuSelector)&&handles.has(target)){
   const layer=target.querySelector(':scope>[data-lg-layer]');if(layer)layer.style.transform='translate('+target.scrollLeft+'px,'+target.scrollTop+'px)';
 }
 if(!canRender||!target?.closest?.('.chat-msgs'))return;
 paused=true;clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{paused=false;schedule()},160)
},{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const e of [...handles.keys()])drop(e)}else schedule()});
window.addEventListener('resize',schedule,{passive:true});
window.MPGlassHQ={renderer:'@glass-hq/liquid-glass@0.1.2',stats:()=>({gpu:rootEl.dataset.hqGpu,surfaces:handles.size,bubbles:[...handles.keys()].filter(e=>e.matches(bubbleSelector)).length,badges:[...handles.keys()].filter(e=>e.matches(badgeSelector)).length,composer:[...handles.keys()].filter(e=>e.matches('.chat-inputbar,.chat-plus')).length,menus:[...handles.keys()].filter(e=>e.matches(menuSelector)).length,actions:[...handles.keys()].filter(e=>e.matches(actionSelector)).length,inboxRows:[...handles.keys()].filter(e=>e.matches(rowSelector)).length,postBars:[...handles.keys()].filter(e=>e.matches(postSelector)).length,emojiCategories:[...handles.keys()].filter(e=>e.matches(categorySelector)).length,toolbar:!!navRoot})};
