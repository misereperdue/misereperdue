/* Scope: existing live dock, Globe/Chats filter tabs, conversation header, bubbles, composer and badge pills.
   All event/state ownership remains in the app. Glass HQ owns the optical renderer. */
import React,{useLayoutEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {GlassTabBar,GlassTab,GlassProvider} from '@glass-hq/liquid-glass/react';
import {glass,glassDrawn,setGlassBackdrop} from '@glass-hq/liquid-glass';
import '@glass-hq/liquid-glass/styles.css';
import {plateKind,plateKey,plateEvictions,plateUsesThemeBackdrop,plateRecaptureOnSettle} from './hq-plate-cache.mjs';
/* Nav icons are filled (dc, Dec 24). Vadivam Solid (MIT, https://vadivam.praveenjuge.com). */
const ShoppingBag=[["path",{"fill":"currentColor","fillRule":"evenodd","d":"M9.25 7.001h.103L9.8 7h4.4l.447.001h.103V6c0-.571-.181-1.138-.514-1.602C12.687 2.237 9.25 3.341 9.25 6zm8 .076c.576.062 1.149.165 1.683.4a5.1 5.1 0 0 1 1.612 1.146c1.323 1.383 1.422 2.844 1.449 4.655.012.791.007 1.582.006 2.373-.002 1.256.058 2.773-.353 3.964-.138.401-.34.777-.582 1.125-.614.887-1.525 1.617-2.56 1.944-1.252.394-2.985.316-4.305.316H9.8c-1.32 0-3.053.078-4.305-.316-1.035-.327-1.946-1.057-2.56-1.944a4.6 4.6 0 0 1-.582-1.125c-.411-1.191-.351-2.708-.353-3.963-.001-.791-.006-1.583.006-2.374.027-1.811.126-3.272 1.449-4.655a5.1 5.1 0 0 1 1.612-1.146c.534-.235 1.107-.338 1.683-.4V6c0-.742.159-1.477.462-2.154a5.27 5.27 0 0 1 1.711-2.1C12.379-.759 17.25 1.733 17.25 6zM16 11c.551 0 .992.455 1 1 .039 2.743-2.285 5-5 5s-5.039-2.257-5-5c.012-.882 1.076-1.338 1.707-.707.326.326.266.623.31 1.036q.035.325.14.634a3.03 3.03 0 0 0 2.732 2.035 3.03 3.03 0 0 0 2.876-1.831q.15-.351.204-.73c.03-.206.008-.421.049-.624A1.01 1.01 0 0 1 16 11"}]];
const Globe=[["path",{"fill":"currentColor","fillRule":"evenodd","d":"m8.306 2.822-.008-.023-.371-1.017.024-.01Q9.902 1 12 1t4.049.772q2.118.839 3.729 2.45t2.45 3.729Q23 9.902 23 12q0 .877-.138 1.734l-1.445.202-.022.003q-.629.102-1.339.031-.447-.045-1.312-.222-.608-.124-.915-.171-.546-.083-.995-.077-1.189.016-2.18.662-.949.619-1.398 1.626-.392.878-.377 2.01.025 1.752 1.04 4.164l.002.005.33.796q-1.101.232-2.247.237-1.22-.005-2.387-.266l.107-1.199q.234-2.326-.318-3.9-.227-.648-.613-1.252-.219-.343-.66-.905-.259-.331-.373-.491-.17-.241-.276-.449-.249-.486-.286-1.098-.022-.365.057-.562.044-.108.142-.182.136-.104.415-.197.218-.074.747-.199.63-.149.956-.256.608-.2 1.048-.494 1.197-.801 1.427-2.409.206-1.443-.45-2.506-.257-.416-.681-.826-.23-.223-.72-.63-.378-.314-.56-.48-.289-.263-.5-.509-.514-.602-.773-1.368m-4.084 1.4q.879-.879 1.909-1.528l.285.78q.382 1.124 1.143 2.015.291.341.673.689.216.197.63.54.43.357.605.527.245.237.371.441.129.209.174.45.058.306-.002.723-.06.42-.222.683-.124.203-.336.345-.214.142-.563.257-.244.081-.791.21-.618.146-.924.249-.589.198-.986.499-1.085.824-.986 2.458.062 1.031.501 1.889.172.335.425.693.141.201.431.57.382.486.548.747.261.408.412.838.405 1.156.214 3.043l-.001.013-.066.748q-1.94-.831-3.441-2.32-1.544-1.557-2.38-3.575T1 12.004v-.005q0-2.098.772-4.048.839-2.118 2.45-3.729m17.482 11.693.6-.084q-.071.188-.148.376-.845 2.038-2.378 3.571-1.554 1.541-3.572 2.377l-.036.015-.403-.974-.002-.005q-.867-2.057-.886-3.42-.009-.692.203-1.168.209-.469.664-.765.505-.33 1.115-.338.284-.004.669.055.256.038.812.152.966.198 1.516.253.963.096 1.846-.045"}]];
const Chat=[["path",{"fill":"currentColor","fillRule":"evenodd","d":"M8.78 5.112q.469-.906 1.16-1.657.719-.78 1.623-1.334t1.925-.84q.983-.275 2.004-.281 1.43-.008 2.818.578 1.339.565 2.401 1.581 1.09 1.042 1.685 2.367.638 1.422.602 2.946-.014.602-.057.986-.055.501-.184.933-.135.449-.381.929-.212.415-.562.958-.037.093-.009.269.045.279.24.659.235.457.312.89.111.624-.139 1.063-.191.334-.52.544-.259.165-.585.239-.459.104-1.032.023-.443-.062-.877-.219-.456-.165-.733-.374-.079-.062-.16-.073a1 1 0 0 1-.312-.096q-.024-1.764-.721-3.406v-.001q-.719-1.694-2.046-3.008-1.315-1.302-3.019-2.025-1.657-.704-3.447-.758a1 1 0 0 1 .014-.893m6.657 7.465q.59 1.39.562 2.89v.001q-.027 1.387-.618 2.721-.572 1.293-1.581 2.328-1.029 1.057-2.343 1.67-1.397.651-2.92.708-.502.019-1.069-.118-.302-.073-.839-.258-.595-.204-.809-.222-.099-.008-.163.008-.061.016-.128.067-.277.209-.733.374-.434.157-.877.219-.573.081-1.032-.023-.326-.074-.585-.239-.329-.21-.52-.544-.25-.439-.139-1.063.077-.433.312-.89.195-.38.24-.659.028-.176-.009-.269-.35-.543-.562-.958-.246-.48-.381-.929-.129-.432-.184-.933-.043-.384-.057-.986-.036-1.524.602-2.946.595-1.325 1.685-2.367Q4.351 9.143 5.69 8.578 7.078 7.992 8.508 8q1.522.008 2.923.604 1.351.573 2.394 1.606 1.047 1.036 1.612 2.367"}]];
const Bag=[["path",{"fill":"currentColor","fillRule":"evenodd","d":"M2 1h1q.763 0 1.472.281.771.305 1.356.891.586.585.891 1.356Q7 4.237 7 5v10.127q.239.061.472.154.771.305 1.356.891.586.585.891 1.356.093.233.154.472H22a1 1 0 0 1 0 2H9.873q-.061.239-.154.472-.305.771-.891 1.356-.585.586-1.356.891Q6.763 23 6 23t-1.472-.281q-.771-.305-1.356-.891-.586-.585-.891-1.356Q2 19.763 2 19t.281-1.472q.305-.771.891-1.356.585-.586 1.356-.891.233-.093.472-.154V5q0-.381-.14-.736-.153-.385-.446-.678t-.678-.446Q3.381 3 3 3H2a1 1 0 0 1 0-2m10.75 4H15v4a1 1 0 0 0 2 0V5h2.25q.715 0 1.38.263.722.286 1.272.835.549.55.835 1.272.263.665.263 1.38v3.5q0 .715-.263 1.38-.286.722-.835 1.272-.55.549-1.272.835-.665.263-1.38.263h-6.5q-.715 0-1.38-.263-.722-.286-1.272-.835-.549-.55-.835-1.272Q9 12.965 9 12.25v-3.5q0-.715.263-1.38.286-.722.835-1.272.55-.549 1.272-.835Q12.035 5 12.75 5"}]];
const Back=[["path",{"stroke":"currentColor","strokeWidth":"1.8","strokeLinecap":"round","strokeLinejoin":"round","d":"M15.5 19a18 18 0 0 0-7-7 18 18 0 0 0 7-7"}]];
const Person=[["path",{"fill":"currentColor","fillRule":"evenodd","d":"M6.5 6.5q0-1.049.386-2.025.419-1.059 1.225-1.864.805-.806 1.864-1.225Q10.951 1 12 1t2.025.386q1.059.419 1.864 1.225.806.805 1.225 1.864.386.976.386 2.025t-.386 2.025q-.419 1.059-1.225 1.864-.805.806-1.864 1.225Q13.049 12 12 12t-2.025-.386q-1.059-.419-1.864-1.225-.806-.805-1.225-1.864Q6.5 7.549 6.5 6.5M4.212 22.754Q4.832 23 5.5 23h13q.668 0 1.288-.246.674-.267 1.187-.779.512-.513.779-1.187.246-.62.246-1.288 0-1.557-.986-2.815-.856-1.092-2.382-1.849-1.361-.676-3.133-1.028-1.678-.333-3.499-.333t-3.499.333q-1.772.352-3.133 1.028-1.526.757-2.382 1.849Q2 17.943 2 19.5q0 .668.246 1.288.267.674.779 1.187.513.512 1.187.779"}]];
const More=[["path",{"stroke":"currentColor","strokeWidth":"1.8","strokeLinecap":"round","strokeLinejoin":"round","d":"M5 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0m8 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0m8 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0"}]];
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
const placement='.dmx-inbox-filters>.mp-menu-tab-ind,#chat .chat-inputrow>.chat-inputbar,#chat .chat-inputrow>.chat-plus,#chat .chat-reply-tray:not([hidden]),.dmx-head.open:not(.is-profile-bar),#mp-dock.shelves:not(.is-profile-bar) .nv-rg,#mp-dock.shelves:not(.is-profile-bar) .nv-back';
const bubbleSelector='#chat .chat-msgs .chat-bubble:not(.chat-photo-only):not(.chat-np-bubble)';
const badgeSelector='.chat-badge-pill';
const categorySelector='.mp-ep-cats>button[data-category]';
const headControlSelector='.dmx-head:not(.is-profile-bar) .dmx-head-row > .dmx-ib:is([data-act="back"],.dmx-room-back),.dmx-head:not(.is-profile-bar) .dmx-head-row > .dmx-ib.dmx-notify,.dmx-head:not(.is-profile-bar) .dmx-head-row .dmx-name-pill';
const controlSelector='#mp-profile-bar .mp-profile-control,#mp-profile-bar .mp-pb-tool.mp-pb-pill:not(.mp-social-follow),#mp-profile-bar .mp-pb-bio,#mp-profile-bar .mp-pb-pow-pill,#mp-profile-bar .mp-pb-act,#mp-profile-bar .mp-profile-manage-link,#mp-profile-bar .chat-logout,#product .shop-product-head .shop-back,'+headControlSelector;
const actionSelector='.chat-message-actions:not(.is-closing) .chat-action-face';
const menuSelector=['.mp-ep-panel','.chat-plus-menu','.mp-ctx-menu','.chat-mention-menu','.chat-me-menu','.online-dropdown','.avatar-options-menu','.forum-mention-dropdown','.forum-notif-panel','.nv-smenu','.fd-menu','.fd-pick','.dmx-sheet:not(.dmx-inline-sheet .dmx-sheet)','.msg-popup-inner:not(.is-embedded *)','.chat-react-picker','.mp-notice-picker','.fm-sheet','.fm-cf','.mp-dialog','.forum-copy-dialog','.rc-card','.chat-sheet-anim','#mp-dock.is-profile-bar','.dmx-head.is-profile-bar','.chat-head.is-profile-bar','.nav.is-profile-bar','.chat-pbig-gif'].join(',');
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
 const signout=e.matches('.mp-profile-signout,.chat-logout');
 const signoutArmed=signout&&e.classList.contains('is-confirm');
 const headGlass=e.matches('.dmx-name-pill,.dmx-head-row>.dmx-ib');
 const headTint=headGlass?(theme()==='dark'?'rgba(11,20,42,.42)':'rgba(255,255,255,.52)'):null;
 const tint=action? actionTint : category?(e.getAttribute('aria-pressed')==='true'?'rgba(169,215,245,.36)':null):signout?(signoutArmed?'rgba(255,90,95,.82)':'rgba(255,90,95,.14)'):headTint||colour||badge||menuTint||(incoming&&theme()==='light'?'rgba(236,240,247,.78)':null);
 let radius='capsule';
 if(bubble){
   const cont=row?.classList.contains('is-cont'),next=row?.classList.contains('has-next');
   radius=mine?[19,cont?6:19,6,19]:[cont?6:19,19,19,6];
 }else if(e.matches('.dmx-head')&&!menu)radius=e.matches('.open')?28:24;
 else if(e.matches('.chat-inputbar,.chat-reply-tray'))radius=22;
 else if(e.matches('.is-profile-bar'))radius=28;
  else if(menu||e.matches(rowSelector)||e.matches('.mp-pb-bio')){const r=parseFloat(getComputedStyle(e).borderTopLeftRadius);radius=Number.isFinite(r)&&r>0?Math.min(r,36):e.matches('.mp-pb-bio')?18:22}
 const ink=power?row.style.getPropertyValue('--pw-bubble-ink').trim():null;
 // Match the existing Power contrast calculation. A pale tint uses the light
 // optical recipe even on a dark page, while deep tints use dark glass.
 const appearance=colour?(ink==='#fff'?'dark':'light'):badge?(badge==='#f5b82e'||badge==='#ff7fb8'||badge==='#7fb8d6'||badge==='#a3abc4'?'light':'dark'):actionTint?'light':signoutArmed?'dark':theme();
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
 const gNav=$('#forum.on .gl-nav');if(gNav){const on=(window.scrollY||document.scrollingElement?.scrollTop||0)>12;if(gNav.classList.contains('is-globe-scrolled')!==on)gNav.classList.toggle('is-globe-scrolled',on);}
 const controls=$$(controlSelector).filter(present).filter(e=>!e.closest('.is-profile-entering'));
 const targets=new Set([...$$(placement).filter(present),...eligible,...badges,...menus,...actions,...rows,...posts,...categories,...controls]);
 // Keep the 3 floating chat header glass controls mounted across keyboard transitions so they never flicker.
 for(const [e,h] of handles)if(!targets.has(e)&&(!e.isConnected||!h.layer))drop(e);
 const added=[];
 let spawned=0,deferred=false;
 ignoreDecor();
 for(const e of targets){
 // A chat header becomes a menu without being replaced. Refresh the
 // menu marker on every sync, not only when allocating its first surface.
 e.classList.toggle('mp-hq-menu',e.matches(menuSelector));
 const o=shape(e),plate=mobileGlass()?plateKind(e.matches(bubbleSelector),e.matches(badgeSelector),e.matches(rowSelector),e.matches(postSelector),e.matches(placement)||e.matches(categorySelector)||e.matches(actionSelector)||e.matches(menuSelector)||e.matches(controlSelector)):null;
 const key=plate?plateKey(mode,o,e.offsetWidth,e.offsetHeight):JSON.stringify(o);
 let old=handles.get(e);
 if(old?.plate&&old.key!==key&&old.layer&&e.matches('.is-profile-entering,.is-profile-leaving')){/* keep the retained plate stretched through the profile open/close morph; recapture once it settles */old.heldMorph=true}
 else if(old?.plate&&old.key!==key){drop(e);old=null}
 if(old&&!e.classList.contains('mp-hq-rendered')&&drawn)markDrawn(e,old);
 if(old?.plate&&old.state==='warming'&&drawn)cacheFrame(e,old);
 if(old?.layer){old.lastUsed=++plateClock;continue}
 if(!old){
   const immediateProfile=!!e.closest?.('#mp-profile-bar,.dmx-head-row');
   if(plate&&mobileGlass()&&!immediateProfile&&spawned>=mobileSpawnLimit){deferred=true;continue}
   // The editable composer gets an independent optical host, so Glass HQ's
   // hold does not block native caret placement, text selection or typing.
   let host=e;
   if(e.matches('.chat-inputbar,'+bubbleSelector+','+badgeSelector+','+actionSelector+','+rowSelector+','+postSelector+','+categorySelector+','+controlSelector)){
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
   if(plate&&mobileGlass()&&!immediateProfile)spawned++;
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
 for(const [sel,ico] of [['.nv-back',Back]]){
 const b=$(sel,dock);if(b&&!b.querySelector('.mp-hq-icon'))b.insertBefore(makeIcon(ico),b.firstChild);
 }

 for(const e of $$('.dmx-head-row > .dmx-ib[data-act="back"],.dmx-room-back'))if(!e.querySelector('.mp-hq-icon'))e.insertBefore(makeIcon(Back),e.firstChild);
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
  if(record.type==='attributes'){if(record.target===rootEl||record.target.id==='mp-dock'||record.target.matches?.('.nv-tab,.nv-bell,.dmx-head,.dmx-notify,.dmx-name-pill,.panel,.chat-msg,.chat-reply-tray,.mp-profile-signout,.chat-logout,'+menuSelector+','+categorySelector))changed=true;continue;}
  for(const node of record.addedNodes){if(node.nodeType!==1||node.matches('canvas,[data-lg-ignore],[data-lg-layer],.mp-hq-icon,.mp-hq-optical-shell'))continue;changed=true;if(node.matches('.dmx-head,.dmx-head-row,.nv-tab,.shelf-login')||node.querySelector('.dmx-head-row,.nv-tab,.shelf-login'))hasIcons=true;if(canRender)scanBubble(node)}
  for(const node of record.removedNodes)if(node.nodeType===1&&!node.matches('canvas,[data-lg-ignore],[data-lg-layer],.mp-hq-icon,.mp-hq-optical-shell')){changed=true;break;}
 }
 if(changed&&!mutationFrame)mutationFrame=requestAnimationFrame(()=>{mutationFrame=0;syncIcons();ignoreDecor();if(canRender){updateToolbar();prune();if(!paused)schedule()}});
});
observer.observe(document.body,{childList:true,subtree:true});
// Profile open/close toggles is-profile-entering/-leaving on the bar that hosts #mp-profile-bar.
// Deferred child glass plates mount once that class clears, so those class flips must resync.
const watchProfileBar=n=>{if(n.nodeType!==1)return;for(const e of (n.matches('.mp-profile-bar,.is-profile-bar,.dmx-head,.mp-profile-signout,.chat-logout')?[n,...n.querySelectorAll('.mp-profile-bar,.is-profile-bar,.dmx-head,.mp-profile-signout,.chat-logout')]:n.querySelectorAll('.mp-profile-bar,.is-profile-bar,.dmx-head,.mp-profile-signout,.chat-logout')))if(!profileBars.has(e)){profileBars.add(e);observer.observe(e,{attributes:true,attributeFilter:['class']});}};
const profileBars=new WeakSet;
new MutationObserver(rs=>{for(const r of rs)for(const n of r.addedNodes)watchProfileBar(n)}).observe(document.body,{childList:true,subtree:true});
watchProfileBar(document.body);
if(canRender)scanBubble(document.body);
const replyTray=$('#chat .chat-reply-tray');if(replyTray)observer.observe(replyTray,{attributes:true,attributeFilter:['hidden','class']});
observer.observe(rootEl,{attributes:true,attributeFilter:['data-theme','class']});
const dock=$('#mp-dock');if(dock){observer.observe(dock,{attributes:true,attributeFilter:['class','hidden','data-state','data-notice-mode'],subtree:true});for(const b of (navOriginal||$$('.nv-tab',dock)))observer.observe(b,{attributes:true,attributeFilter:['class','hidden','aria-selected']})}
// The indicator is pointer-transparent so buttons keep their original native
// click/drag semantics. Forward the press only, never a click or touchmove.
let forwardingPointer=false;
document.addEventListener('pointerdown',ev=>{
 if(forwardingPointer||!canRender||!drawn||ev.button!==0||!(ev.target instanceof Element))return;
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
 forwardingPointer=true;
 try{h.host.dispatchEvent(new PointerEvent('pointerdown',{pointerId:ev.pointerId,pointerType:ev.pointerType,button:0,buttons:ev.buttons,clientX:ev.clientX,clientY:ev.clientY,isPrimary:ev.isPrimary,bubbles:false}));}finally{forwardingPointer=false;}
},{capture:true,passive:true});
document.addEventListener('pointerup',releaseBadges,{capture:true,passive:true});document.addEventListener('pointercancel',releaseBadges,{capture:true,passive:true});
if(matchMedia('(hover: hover) and (pointer: fine)').matches){
 let lastHoverEl=null,hoverRaf=0,hoverEv=null;
 const hoverSel='.mp-hq-shell-owner,.mp-hq-menu,.mp-hq-rendered,[data-lg-tabbar],.gl-nav .fd-tabs,.gl-nav .gl-search,#mp-dock .nv-rg,#mp-dock .nv-back';
 const paintHover=()=>{
  hoverRaf=0;const ev=hoverEv;if(!ev)return;
  const el=ev.target instanceof Element?ev.target.closest(hoverSel):null;
  if(lastHoverEl&&lastHoverEl!==el){lastHoverEl.classList.remove('is-lg-hover');lastHoverEl.style.removeProperty('--lg-hx');lastHoverEl.style.removeProperty('--lg-hy');}
  lastHoverEl=el;
  if(!el)return;
  const r=el.getBoundingClientRect();if(r.width<=0||r.height<=0)return;
  el.style.setProperty('--lg-hx',Math.max(0,Math.min(100,((ev.clientX-r.left)/r.width)*100)).toFixed(1)+'%');
  el.style.setProperty('--lg-hy',Math.max(0,Math.min(100,((ev.clientY-r.top)/r.height)*100)).toFixed(1)+'%');
  el.classList.add('is-lg-hover');
 };
 document.addEventListener('pointermove',ev=>{if(ev.pointerType==='touch')return;hoverEv=ev;if(!hoverRaf)hoverRaf=requestAnimationFrame(paintHover);},{capture:true,passive:true});
 document.addEventListener('pointerleave',()=>{if(lastHoverEl){lastHoverEl.classList.remove('is-lg-hover');lastHoverEl.style.removeProperty('--lg-hx');lastHoverEl.style.removeProperty('--lg-hy');lastHoverEl=null;}},{passive:true});
}
document.addEventListener('focusin',schedule);document.addEventListener('focusout',schedule);
document.addEventListener('mp-chat-view-change',()=>{syncIcons();if(canRender){scanBubble($('#chat')||document.body);requestAnimationFrame(()=>requestAnimationFrame(schedule))}});
document.addEventListener('scroll',e=>{
 const sc=e.target===document?document.scrollingElement:e.target;
 if(sc&&(sc===document.scrollingElement||sc===document.documentElement||sc===document.body)){
   const nav=document.querySelector('#forum.on .gl-nav');
   if(nav){const on=(window.scrollY||sc.scrollTop||0)>12;if(nav.classList.contains('is-globe-scrolled')!==on){nav.classList.toggle('is-globe-scrolled',on);schedule()}}
 }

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

window.addEventListener('hashchange',()=>{const nav=document.querySelector('#forum.on .gl-nav');if(nav){const on=(document.scrollingElement?.scrollTop||window.scrollY||0)>12;nav.classList.toggle('is-globe-scrolled',on);schedule();}},{passive:true});
