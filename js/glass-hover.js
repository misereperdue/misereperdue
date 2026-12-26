// One optical highlight for both touch and pointer devices. Never scale the hit area.
(()=>{
 const selector=[
  '.mp-hq-shell-owner','.mp-hq-rendered','.mp-hq-menu','[data-lg-tabbar]',
  '[data-lg-surface]','[data-lg-tab]','.nv-tabs','.nv-rg','.nv-back','.gl-search',
  '.chat-reply-tray','.forum-glass-pill','.glassbar','.nv-glass','.dmx-row',
  '.dmx-name-pill','.dmx-ib','.dmx-new','.shop-back','.fd-thb','.fd-thmid',
  '.fd-compose','.mp-ntf','.mp-stack-face','.dmx-inbox-filters','.chat-tabs',
  '.fm-tabs','.mp-activity-tabs','.dz-segc','.fd-tabs','.fd-acts','.chat-inputbar',
  '.chat-bubble:not(.chat-photo-only)','.chat-badge-pill','.chat-action-face',
  '.mp-ep-cats>button','.mp-pb-pill','.mp-pb-act','.mp-profile-control',
  'button','[role=button]','[role=tab]','[role=menuitem]','[role=switch]'
 ].join(',');
 const target=window.mpGlassTarget=node=>node instanceof Element?node.closest(selector):null;
 const rim=document.createElement('span');
 rim.className='mp-glass-rim';
 rim.setAttribute('aria-hidden','true');
 rim.setAttribute('data-lg-ignore','');
 document.body.append(rim);
 let current,point,frame=0,timer,held=null,rect;
 function clear(){
   cancelAnimationFrame(frame);frame=0;
   clearTimeout(timer);
   current=point=rect=null;held=null;
   rim.classList.remove('lit');
 }
 function draw(){
   frame=0;
   if(!current?.isConnected)return clear();
   if(!rect){
     rect=current.getBoundingClientRect();
     if(!rect.width||!rect.height)return clear();
     const radius=getComputedStyle(current).borderRadius;
     Object.assign(rim.style,{width:rect.width+'px',height:rect.height+'px',
       transform:'translate3d('+rect.left+'px,'+rect.top+'px,0)',
       borderRadius:radius==='0px'?Math.min(rect.height/2,14)+'px':radius});
   }
   const pc=x=>Math.max(0,Math.min(100,x*100)).toFixed(1)+'%';
   rim.style.setProperty('--hx',pc((point.clientX-rect.left)/rect.width));
   rim.style.setProperty('--hy',pc((point.clientY-rect.top)/rect.height));
   rim.classList.add('lit');
 }
 function light(e){
   if(!e.isPrimary||e.type==='pointerdown'&&e.button!==0)return;
   const down=e.type==='pointerdown';
   if(!down&&e.pointerType==='touch'&&held!==e.pointerId)return;
   if(held!==null&&held!==e.pointerId)return;
   const next=target(e.target);
   if(!next||next.closest(':disabled,[inert],[aria-disabled=true]'))return clear();
   if(next!==current||down){
     clearTimeout(timer);rect=null;current=next;
   }
   if(down)held=e.pointerId;
   point=e;
   if(!frame)frame=requestAnimationFrame(draw);
 }
 function release(e){
   if(e.pointerId!==held)return;
   held=null;
   if(e.pointerType!=='mouse')timer=setTimeout(clear,100);
   else if(!current?.matches(':hover'))clear();
 }
 const opts={capture:true,passive:true};
 for(const type of ['pointerover','pointermove','pointerdown'])document.addEventListener(type,light,opts);
 document.addEventListener('pointerup',release,opts);
 document.addEventListener('pointerout',e=>{
   if(e.pointerType!=='touch'&&held===null&&current&&!current.contains(e.relatedTarget))clear();
 },opts);
 for(const type of ['scroll','pointercancel','visibilitychange'])document.addEventListener(type,clear,opts);
 for(const type of ['resize','blur','hashchange','pagehide'])window.addEventListener(type,clear);
})();
