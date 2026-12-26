(() => {
  const fine = matchMedia('(any-hover:hover) and (any-pointer:fine)');
  const glass = [
    '.mp-hq-shell-owner','.mp-hq-rendered','.mp-hq-menu','[data-lg-tabbar]',
    '[data-lg-surface]','[data-lg-tab]','.gl-nav .fd-tabs','.gl-search',
    '#mp-dock .nv-rg','#mp-dock .nv-back','.chat-inputrow>.chat-plus',
    '.chat-reply-tray','.dmx-head.open:not(.is-profile-bar)', '.forum-glass-pill',
    '.glassbar','.nv-glass','.dmx-row','.dmx-name-pill','.dmx-ib','.dmx-new',
    '.shop-back','.fd-thb','.fd-thmid','.fd-compose','.mp-ntf','.mp-stack-face',
    '.dmx-inbox-filters','.chat-tabs','.fm-tabs','.mp-activity-tabs','.dz-segc'
  ].join(',');
  const native = '.mp-hq-shell-owner,[data-lg-tabbar],.gl-nav .fd-tabs,.gl-nav .gl-search,#mp-dock .nv-rg,#mp-dock .nv-back,.chat-inputrow>.chat-plus,.chat-reply-tray,.dmx-head.open:not(.is-profile-bar)';
  let active, last, surface, frame, rim;
  function clear(){
    cancelAnimationFrame(frame);
    frame=0;
    if(active){
      active.classList.remove('is-lg-hover');
      active.style.removeProperty('--lg-hx');
      active.style.removeProperty('--lg-hy');
    }
    rim?.remove();
    active=last=surface=null;
  }
  function paint(){
    frame=0;
    if(!active?.isConnected) return clear();
    const rect=active.getBoundingClientRect();
    if(!rect.width || !rect.height) return clear();
    if(!surface){
      rim ||= document.createElement('div');
      rim.className='mp-glass-rim';
      rim.setAttribute('aria-hidden','true');
      rim.style.borderRadius=getComputedStyle(active).borderRadius;
      document.body.append(rim);
      surface=rim;
    }
    if(surface===rim) Object.assign(rim.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
    const percent=v=>Math.min(100,Math.max(0,100*v)).toFixed(1)+'%';
    surface.style.setProperty('--lg-hx',percent((last.clientX-rect.left)/rect.width));
    surface.style.setProperty('--lg-hy',percent((last.clientY-rect.top)/rect.height));
    active.classList.add('is-lg-hover');
  }
  function move(event){
    if(!fine.matches || event.pointerType==='touch') return;
    const el=event.target;
    if(!(el instanceof Element)) return clear();
    if(last?.target!==el){
      let next=el.closest(glass);
      if(!next){
        const button=el.closest('button,a,[role=button],[role=tab],[role=menuitem]');
        if(button && getComputedStyle(button).backdropFilter?.includes('blur(')) next=button;
      }
      if(next!==active){
        clear();
        if(!next || next.closest(':disabled,[inert],[aria-disabled=true]'))return;
        active=next;
        if(next.matches(native)&&document.documentElement.classList.contains('mp-hq-ui')) surface=next;
      }
    }
    last=event;
    if(active&&!frame) frame=requestAnimationFrame(paint);
  }
  for(const type of ['pointerover','pointermove']) document.addEventListener(type,move,{capture:true,passive:true});
  for(const type of ['pointerdown','pointercancel','scroll','visibilitychange']) document.addEventListener(type,clear,true);
  document.addEventListener("pointerout",e=>{if(active&&!active.contains(e.relatedTarget))clear()},true);
  document.addEventListener('pointerleave',clear);
  for(const type of ['blur','resize','hashchange','pagehide']) window.addEventListener(type,clear);
  fine.addEventListener('change',clear);
})();
