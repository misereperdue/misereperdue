(() => {
    const dock = window.MPDock?.el;
    if (!dock || dock.classList.contains("shelves")) return;
    const style = document.createElement('style');
    style.textContent = `
    html.mp-bnav #mp-dock.shelves:not(.is-profile-bar) {

      --right:clamp(96px,27vw,114px); --back:0px;
      width:min(calc(100% - 2 * clamp(16px, 50vw - 144px, 26px)),410px)!important;
      bottom:calc(max(10px,env(safe-area-inset-bottom,0px) - 13px) - var(--mpd-rest-edge-adjust,0px))!important;
      height:55px!important; overflow:visible;
    }
    html.mp-bnav #mp-dock.shelves:not(.is-profile-bar):not(.is-signed-in){--right:56px}
    #mp-dock.shelves:not(.is-profile-bar):has(.nv-back:not([hidden])){--back:45px}
    #mp-dock.shelves:not(.is-profile-bar) :is(.nv-fm,.nv-home,.nv-tx){display:none!important}
    #mp-dock.shelves:not(.is-profile-bar) :is(.nv-tabs,.nv-rg,.nv-me,.nv-back,.nv-tab,.nv-mini,.mp-stack-face,.mp-stack-peek){
      background:none!important;border:0!important;box-shadow:none!important;filter:none!important;
      -webkit-backdrop-filter:none!important;backdrop-filter:none!important;overflow:visible!important
    }
    #mp-dock.shelves:not(.is-profile-bar) :is(.nv-tabs,.nv-rg,.nv-me,.nv-back){
      top:0!important;transform:none!important;border-radius:0!important;height:46px!important;transition:none!important
    }
    #mp-dock.shelves:not(.is-profile-bar) .nv-tabs{
      left:var(--back)!important;width:calc(100% - var(--right) - 13px - var(--back))!important;padding:0!important
    }
    #mp-dock.shelves:not(.is-profile-bar) .nv-rg{left:auto!important;right:0;width:var(--right)!important;pointer-events:none}
    #mp-dock.shelves:not(.is-profile-bar) :is(.nv-tabs,.nv-rg){isolation:isolate}
    #mp-dock.shelves:not(.is-profile-bar) .nv-tab{height:46px;padding:0!important}
    #mp-dock.shelves:not(.is-profile-bar) .nv-me{
      left:auto!important;right:3px;width:calc(var(--right)/2 - 3px)!important;z-index:4;cursor:pointer
    }
    #mp-dock.shelves:not(.is-profile-bar) .nv-me .mpd-av{
      inset:4px auto auto 50%!important;transform:translateX(-50%)!important;width:38px!important;height:38px!important
    }
    #mp-dock.shelves:not(.is-profile-bar) .nv-marks{left:50%;margin-left:-20px;top:3px}
    #mp-dock.shelves:not(.is-profile-bar) #mp-dock-bell:not([hidden]){
      top:0!important;right:100%!important;margin:0!important;width:calc(var(--right)/2);
      height:46px;opacity:1!important;transform:none!important;pointer-events:auto!important;touch-action:none
    }
    #mp-dock.shelves:not(.is-profile-bar) .mp-stack-peek{inset:1px 5px 9px 0;animation:none;transform:translate(-4px,-4px) rotate(-9deg) scale(.9)}
    #mp-dock.shelves:not(.is-profile-bar) .mp-stack-face{inset:5px 0 0 6px}
    #mp-dock.shelves:not(.is-profile-bar) .nv-sbtn:not(:focus-visible){clip-path:inset(50%);pointer-events:none}
    #mp-dock.shelves:not(.is-profile-bar) .nv-sbtn:focus-visible{pointer-events:auto;opacity:1;top:-15px}
    #mp-dock.shelves .shelf-login{display:none}
    #mp-dock.shelves:not(.is-profile-bar):not(.is-signed-in) .shelf-login{
      display:grid;place-items:center;position:absolute;right:0;top:0;width:56px;height:46px;
      border:none;background:none;color:var(--ink);padding:0
    }
    #mp-dock.shelves .shelf-login svg{width:34px;height:34px}
    /* One unread marker below the swipeable Activity/Notifications slot. */
    #mp-dock.shelves #mp-dock-bell[data-notice-unread] > .mp-stack-face::before,
    #mp-dock.shelves #mp-dock-bell[data-notice-unread]::before {
      content:none!important; animation:none!important; background:none!important;
    }
    #mp-dock.shelves #mp-dock-bell[data-notice-unread]:not([data-notice-unread="0"])::after {
      content:""; position:absolute; top:49px; left:50%; margin-left:-7px;
      width:14px; height:2px; background:#ff3b30; border-radius:2px;
      pointer-events:none; box-shadow:0 0 4px #ff524baf,0 0 7px #ff3b3075; z-index:5;
    }
    html.mp-bnav:has(#mp-dock.shelves.is-profile-leaving) #mpd-scrim { opacity:0; transition-duration:420ms }
    html.mp-bnav #mp-dock.shelves:not(.is-profile-bar),html.mp-bnav #forum .gl-nav {
      /* A short fade/slide avoids sweeping the complete dock through the safe area. */
      transition:translate 330ms cubic-bezier(.24,.7,.26,1),opacity 305ms cubic-bezier(.2,.55,.3,1),transform 128ms ease;
    }
    html.mp-bnav.shelf-reading #forum.on .gl-nav:not(.searching),
    html.mp-bnav.shelf-reading #mp-dock.shelves:not(.is-profile-bar):not(.mpd-away) {
      opacity:0; translate:0 20px;
      transition-duration:240ms,220ms,128ms;
    }
    html.mp-bnav.shelf-reading #forum.on .gl-nav:not(.searching) {
      translate:0 -20px;
    }
    html.shelf-reading #forum.on .gl-nav:not(.searching),
    html.shelf-reading #forum.on .gl-nav:not(.searching) *,
    html.shelf-reading #mp-dock.shelves:not(.is-profile-bar),
    html.shelf-reading #mp-dock.shelves:not(.is-profile-bar) * {pointer-events:none!important}
    @media(prefers-reduced-motion:reduce) {
      html.mp-bnav #mp-dock.shelves:not(.is-profile-bar),html.mp-bnav #forum .gl-nav {transition:none}
    }
    `;
    document.head.append(style);
    const me = dock.querySelector('.nv-me'), status = me.querySelector('.nv-sbtn');
    const login = document.createElement('button');
    login.type = 'button';
    login.className = 'shelf-login';
    login.setAttribute('aria-label','Sign in');
    login.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="currentColor" opacity=".1"/><circle cx="18" cy="13" r="5" fill="currentColor"/><path d="M8 28c0-12 20-12 20 0Z" fill="currentColor"/></svg>';
    login.onclick = () => dock.querySelector('[data-view="journal"]').click();
    dock.append(login);
    // A saved FM/profile expansion must not replace the tabs after sign-in.
    function resetMode() {
      if (!dock.classList.contains('is-profile-bar') && MPDock.state() !== 'tabs') MPDock.expand();
    }
    resetMode();
    new MutationObserver(resetMode).observe(dock,{attributes:true,attributeFilter:['data-state']});
    dock.classList.add('shelves');
    me.tabIndex = 0;
    new MutationObserver(() => { if (dock.classList.contains("is-signed-in") && me.tabIndex !== 0) me.tabIndex = 0; }).observe(me,{attributes:true,attributeFilter:["tabindex"]});
    me.title = 'Profile · Hold to change status';
    let hold, ignoreUntil = 0;
    const cancel = () => clearTimeout(hold);
    me.addEventListener('pointerdown', e => {
      if (e.target.closest('.nv-mini') || !e.isPrimary || e.button) return;
      cancel();
      hold = setTimeout(() => {ignoreUntil = Date.now()+800; status.click()},550);
    });
    for (const event of ['pointerup','pointercancel','pointerleave']) me.addEventListener(event,cancel);
    me.addEventListener('click', e => {
      if (e.target.closest('.nv-mini') || !dock.classList.contains('is-signed-in')) return;
      if (Date.now()<ignoreUntil) {e.stopImmediatePropagation(); return}
      const user = window.MPChat?.getMe?.() || window.MPAuthUser;
      if (!user?.username || !window.MPProfiles?.morphFrom || !window.MPChat?.openUserSheet) return;
      e.stopImmediatePropagation();
      MPProfiles.morphFrom({phase:'full',back:()=>MPProfiles.closeBar()});
      MPChat.openUserSheet(user.username,me);
    },true);

    // Follow the page, not scroll events in overlays, folders or message lists.
    const root = document.documentElement;
    let lastY = Math.max(0,window.scrollY), travel = 0, tucked = false, frame = 0, holdOpenUntil = 0;
    function seatOpen(y) {
      lastY = y;
      travel = 0;
      if (tucked) {
        root.classList.remove('shelf-reading');
        // Allow the upward reveal to finish before a small elastic rebound
        // can change directions and hide the shelf again.
        holdOpenUntil = performance.now() + 175;
      }
      tucked = false;
    }
    function reveal() { seatOpen(Math.max(0,window.scrollY)); }
    function trackPage() {
      frame = 0;
      const page = document.scrollingElement || root;
      const limit = Math.max(0,page.scrollHeight - page.clientHeight);
      const raw = window.scrollY, y = Math.max(0,Math.min(raw,limit));
      if (y <= 4 || limit < 40 || dock.matches('.is-profile-bar,.mpd-away') ||
          root.matches('.mp-kb,.nv-menu-open') || document.querySelector('#forum.on .gl-nav.searching') ||
          window.visualViewport?.scale > 1) return seatOpen(y);
      // Safari can report offsets beyond the page during rubber-banding.
      // They are not gestures: discard them instead of reversing the dock.
      if(raw < 0 || raw > limit + 1){
        lastY = y;
        travel = 0;
        return;
      }
      const delta = y - lastY;
      lastY = y;
      if (Math.abs(delta)<.5) return;
      if (delta * travel < 0) travel = 0;
      travel += delta;
      if (tucked && travel <= -14) return seatOpen(y);
      if (!tucked && y > 46 && travel >= 24 && performance.now() >= holdOpenUntil) {
        root.classList.add('shelf-reading');
        tucked = true;
        travel = 0;
      }
    }
    window.addEventListener('scroll', () => {
      if (!frame) frame = requestAnimationFrame(trackPage);
    }, {passive:true});
    for (const event of ['pageshow','hashchange','popstate','orientationchange']) {
      window.addEventListener(event,reveal);
    }
    document.addEventListener('focusin',reveal,true);
    document.addEventListener('keydown',e=>{if(e.key==='Tab') reveal()},true);
    new MutationObserver(reveal).observe(root,{attributes:true,attributeFilter:['data-mpd-view']});
    new MutationObserver(()=>{if(dock.classList.contains('is-profile-bar')) reveal()})
      .observe(dock,{attributes:true,attributeFilter:['class']});
  })();
