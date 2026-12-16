/* Activity and FM use the Globe menu's measured sliding glass selection.
   Existing Globe, dashboard and account sliders keep their own selection logic. */
(function () {
  'use strict';
  var selector = '.mp-activity-tabs,.fm-tabs,.dmx-pill,.dmx-inbox-filters', mounted = new Map();
  function mount(bar) {
    if (mounted.has(bar)) return;
    bar.querySelectorAll(":scope > .mp-menu-tab-ind").forEach(function(n){n.remove();});
    var thumb = document.createElement('span'), frame = 0, seated = false;
    thumb.className = 'mp-menu-tab-ind';
    thumb.setAttribute('aria-hidden', 'true');
    bar.classList.add('mp-sliding-tabs');
    bar.prepend(thumb);
    function place(instant) {
      var buttons = Array.from(bar.children).filter(function (b) { return b.tagName === 'BUTTON'; });
      var active = buttons.find(function (b) { return b.classList.contains('on') || b.classList.contains('is-on') || b.getAttribute('aria-selected') === 'true'; }) || buttons[0];
      if (!active || !active.offsetWidth) return;
      // offset* stays correct while the containing menu morphs or scales.
      if (instant) thumb.classList.remove('is-seated');
      thumb.style.width = active.offsetWidth + 'px';
      thumb.style.height = active.offsetHeight + 'px';
      thumb.style.transform = 'translateX(' + (active.offsetLeft - 3) + 'px)';
      if (!seated || instant) {
        void thumb.offsetWidth;
        thumb.classList.add('is-seated');
        seated = true;
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(function () { frame = 0; place(false); });
    }
    var changes = new MutationObserver(schedule);
    changes.observe(bar, {subtree:true, childList:true, attributes:true, attributeFilter:['class','aria-selected']});
    var resize = new ResizeObserver(function () { place(!seated); });
    resize.observe(bar);
    mounted.set(bar, function () { changes.disconnect(); resize.disconnect(); cancelAnimationFrame(frame); thumb.remove();bar.classList.remove("mp-sliding-tabs"); });
    place(true);
  }
  function scan(root) {
    if (window.MPGlassSliders) window.MPGlassSliders(root);
    if (root.matches && root.matches(selector)) mount(root);
    if (root.querySelectorAll) root.querySelectorAll(selector).forEach(mount);
  }
  new MutationObserver(function (records) {
    mounted.forEach(function (dispose, bar) { if (!bar.isConnected) { dispose(); mounted.delete(bar); } });
    records.forEach(function (record) { record.addedNodes.forEach(function (node) { if (node.nodeType === 1) scan(node); }); });
  }).observe(document.body, {childList:true, subtree:true});
  scan(document);
})();

/* Dismiss toward the originating edge, once the inner scroller cannot consume
   that direction. Capture keeps native scrolling and page gestures separate. */
(function(){
  'use strict';
  var drag=null, skip='input,textarea,select,[contenteditable], [data-noswipe],.no-swipe,[role=slider],.fm-reacts,video,canvas';
  function field(){var a=document.activeElement;return a&&a.matches('input:not([type=range]):not([type=file]),textarea,[contenteditable=true]')?a:null;}
  function surface(){return document.querySelector('.mp-profile-bar,.chat-sheet-backdrop,.dmx-scrim,.dmx-head.open,.chat-plus-menu:not(.is-out),.nv-smenu.is-open');}
  document.addEventListener('touchstart',function(e){
    drag=null;if(e.touches.length!==1||e.target.closest(skip))return;
    var menu=surface(),keyboard=field();if(!menu&&!keyboard)return;
    var chatComposer=keyboard?.matches('#chat .chat-inputbar textarea');
    if(chatComposer&&e.target.closest('.chat-react-layer'))return;
    var chatMessage=!menu&&chatComposer&&!!e.target.closest('#chat .chat-msg .chat-bubble');
    // Don't dismiss a surface by scrolling unrelated page content behind it.
    if(menu&&!menu.contains(e.target))return;
    var sign=menu?.dataset.dismissDirection==='up'?-1:1;
    var n=e.target;while(n&&n!==document.body){var cs=getComputedStyle(n),max=n.scrollHeight-n.clientHeight;if(/auto|scroll/.test(cs.overflowY)&&max>2&&(sign<0?max-n.scrollTop>1:n.scrollTop>1))return;if(menu&&n===menu)break;n=n.parentElement;}
    drag={x:e.touches[0].clientX,y:e.touches[0].clientY,menu:menu,keyboard:keyboard,dy:0,sign:sign,locked:false,chatMessage:chatMessage};
    // A potential keyboard-dismiss drag must not swallow the stationary chat hold.
    if(!chatMessage)e.stopPropagation();
  },{capture:true,passive:true});
  document.addEventListener('touchmove',function(e){
    if(!drag)return;if(drag.chatMessage&&document.querySelector('.chat-react-picker')){drag=null;return;}if(e.touches.length!==1){drag=null;return;}
    var dx=e.touches[0].clientX-drag.x,dy=(e.touches[0].clientY-drag.y)*drag.sign;
    if(!drag.locked){if(Math.abs(dx)<10&&Math.abs(dy)<10)return;if(dy<=0||Math.abs(dx)>dy*.7){drag=null;return;}drag.locked=true;}
    drag.dy=dy;if(e.cancelable)e.preventDefault();e.stopPropagation();
    if(drag.menu&&!matchMedia('(prefers-reduced-motion: reduce)').matches)drag.menu.style.setProperty('--dismiss-offset',drag.sign*Math.max(0,Math.min(24,dy*.18))+'px');
  },{capture:true,passive:false});
  function end(e){
    if(!drag)return;var g=drag;drag=null;if(g.menu)g.menu.style.removeProperty('--dismiss-offset');
    if(e.type==='touchcancel'||!g.locked||g.dy<64)return;
    if(g.keyboard)g.keyboard.blur();
    if(g.menu){if(typeof g.menu._dismiss==='function')g.menu._dismiss();else if(typeof g.menu._close==='function')g.menu._close();else if(g.menu.matches('.dmx-head'))document.dispatchEvent(new CustomEvent('mp-dismiss-menu'));else if(g.menu.matches('.nv-smenu')){var status=document.querySelector('.nv-sbtn[aria-expanded="true"]');if(status)status.click();}else {var close=g.menu.querySelector('[aria-label=Close],[data-act=cancel],.chat-sheet-x');if(close)close.click();}}
    e.stopPropagation();
  }
  document.addEventListener('touchend',end,{capture:true,passive:true});
  document.addEventListener('touchcancel',end,{capture:true,passive:true});
})();
