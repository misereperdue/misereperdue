(() => {
    const dock = window.MPDock?.el;
    if (!dock || dock.classList.contains("shelves")) return;
    const style = document.createElement('style');
    style.textContent = `
    html.mp-bnav #mp-dock.shelves:not(.is-profile-bar) {
      --ledge:#fafafa; --rim:#e8e9ec; --line:#dadde3; --dot:#132341;
      --right:clamp(100px,28vw,118px); --back:0px;
      width:min(calc(100% - 24px),430px)!important;
      bottom:calc(max(4px,env(safe-area-inset-bottom,0px) - 19px) - var(--mpd-rest-edge-adjust,0px))!important;
      height:55px!important; overflow:visible;
    }
    html.mp-bnav[data-theme=dark] #mp-dock.shelves:not(.is-profile-bar){
      --ledge:#26385d; --rim:#152344; --line:#35476a; --dot:#aedcff
    }
    html.mp-bnav #mp-dock.shelves:not(.is-profile-bar):not(.is-signed-in){--right:56px}
    #mp-dock.shelves:not(.is-profile-bar):has(.nv-back:not([hidden])){--back:45px}
    #mp-dock.shelves:not(.is-profile-bar) :is(.nv-fm,.nv-home,.nv-lens,.nv-tx){display:none!important}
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
    #mp-dock.shelves:not(.is-profile-bar) :is(.nv-tabs,.nv-rg)::after{
      content:"";display:block!important;position:absolute;pointer-events:none;inset:39px 0 auto 0;height:16px;
      background:linear-gradient(var(--ledge) 0 44%,var(--line) 44% 50%,var(--rim) 50% 94%,var(--line) 94%);
      clip-path:polygon(5px 0,calc(100% - 5px) 0,100% 44%,100% 100%,0 100%,0 44%);
      opacity:1!important;z-index:-1;border-radius:1px;transform:none!important
    }
    #mp-dock.shelves:not(.is-profile-bar) :is(.nv-tabs,.nv-rg)::before{
      content:"";display:block!important;position:absolute;inset:49px 5px auto;height:5px;border-radius:0;
      background:transparent;box-shadow:0 4px 9px #030b2540;pointer-events:none;z-index:-2
    }
    #mp-dock.shelves:not(.is-profile-bar) :is(.nv-tabs,.nv-rg){isolation:isolate}
    #mp-dock.shelves:not(.is-profile-bar) .nv-tab{height:46px;padding:0!important}
    #mp-dock.shelves:not(.is-profile-bar) .nv-tab.on::after{
      content:"";position:absolute;inset:49px auto auto 50%;margin-left:-2px;width:4px;height:4px;
      border-radius:50%;background:var(--dot);display:block;opacity:1
    }
    #mp-dock.shelves:not(.is-profile-bar) .mp-nav-art{
      width:min(43px,100%)!important;height:43px!important;filter:drop-shadow(0 1px 1px #0002)
    }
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
    #mp-dock.shelves:not(.is-profile-bar) .mp-stack-peek .mp-nav-art{width:36px!important;height:36px!important;opacity:.83}
    #mp-dock.shelves:not(.is-profile-bar) .mp-stack-face{inset:5px 0 0 6px}
    #mp-dock.shelves:not(.is-profile-bar) .mp-stack-face .mp-nav-art{width:39px!important;height:39px!important}
    #mp-dock.shelves:not(.is-profile-bar) .nv-sbtn:not(:focus-visible){clip-path:inset(50%);pointer-events:none}
    #mp-dock.shelves:not(.is-profile-bar) .nv-sbtn:focus-visible{pointer-events:auto;opacity:1;top:-15px}
    #mp-dock.shelves .shelf-login{display:none}
    #mp-dock.shelves:not(.is-profile-bar):not(.is-signed-in) .shelf-login{
      display:grid;place-items:center;position:absolute;right:0;top:0;width:56px;height:46px;
      border:none;background:none;color:var(--ink);padding:0
    }
    #mp-dock.shelves .shelf-login svg{width:34px;height:34px}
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
  })();
