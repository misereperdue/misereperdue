/* Status-bar profiles. Auth, avatar rendering and catalog access are injected by chat.js. */
  /* One curve for every morph and menu (per dc): iOS-style ease-out, no overshoot. */
  var MP_EASE='cubic-bezier(.32,.72,0,1)';window.MP_EASE=MP_EASE;
  /* Keep background effects from competing with finite UI motion, including
     direct-manipulation gestures that have no WAAPI animation until release. */
  (function(){
    var E=Element.prototype,orig=E.animate,n=0,H=document.documentElement,releaseFrame=0;
    function hold(){
      if(releaseFrame){cancelAnimationFrame(releaseFrame);releaseFrame=0;}
      if(++n===1)H.classList.add('mp-morphing');
      var released=false;
      return function(){
        if(released)return;
        released=true;
        if(--n===0)releaseFrame=requestAnimationFrame(function(){
          releaseFrame=0;
          if(!n)H.classList.remove('mp-morphing');
        });
      };
    }
    window.MPMotion={hold:hold,busy:function(){return n>0;}};
    if(!orig||orig._mp)return;
    E.animate=function(k,o){
      var a=orig.apply(this,arguments);
      var d=typeof o==='number'?o:o?.duration,it=typeof o==='object'?o?.iterations:1;
      if(d>=150&&it!==Infinity){
        var end=hold();
        a.finished.then(end,end);
      }
      return a;
    };
    E.animate._mp=1;
  })();
(function () {
  'use strict';
  var seq = 0;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function button(label, run, cls) { var b = el('button', cls || 'mp-profile-button', label); b.type = 'button'; b.addEventListener('click', run); return b; }
  function artUrl(value) { try { var u = new URL(value); return u.protocol === 'https:' && /(^|\.)(mzstatic\.com|dzcdn\.net|deezer\.com|scdn\.co|sndcdn\.com)$/.test(u.hostname) ? u.href : ''; } catch (_) { return ''; } }
  /* The site's star (per dc): the top bar's filled, rounded, accent-blue star, used in every menu. */
  window.MPStar=function(cls){return '<svg data-ph="1" class="mp-star'+(cls?' '+cls:'')+'" viewBox="2.3 2.3 19.4 18.5" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z" fill="currentColor" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>';};
  function songUrl(value) { try { var u = new URL(value); return u.protocol === 'https:' && ['music.apple.com','open.spotify.com','spotify.link','soundcloud.com','www.soundcloud.com','on.soundcloud.com'].indexOf(u.hostname)>=0&&!u.port&&!u.username&&!u.password ? u.href : ''; } catch (_) { return ''; } }
  function reduced() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function section(title) { var box = el('section', 'mp-profile-section'); box.appendChild(el('h3', '', title)); return box; }
  // Profile details contain listening only; pinned photos are retired.
  function details(user, options) {
    var out = el('div', 'mp-profile-details'), song = user.listening;
    if (song && song.title && song.artist) {
      /* Now Playing as the Ticker (per dc, Dec 3): live bars, title, explicit tag and artist on one line, preview play button */
      var music = el('section', 'mp-profile-section mp-profile-np'), card = el('div', 'mp-profile-song mp-tick'), art = artUrl(song.art);
      var bars = el('span', 'mp-tick-bars'); bars.setAttribute('aria-hidden', 'true'); bars.innerHTML = '<i></i><i></i><i></i>';
      /* the album cover sits at the start of Now Playing, with the playing bars over it (per dc, Dec 3) */
      if (art) { var cover = el('span', 'mp-tick-art'), ci = el('img'); ci.alt = ''; ci.decoding = 'async'; ci.src = art; ci.onerror = function () { cover.replaceWith(bars); card.classList.remove('has-cover'); }; cover.append(ci, bars); card.appendChild(cover); card.classList.add('has-cover'); } else card.appendChild(bars);
      var copy=el('span','mp-profile-song-copy mp-tick-line');copy.appendChild(el('strong','mp-tick-t',song.title));if(song.explicit===true){var explicit=el('span','mp-profile-explicit fm-e','E');explicit.setAttribute('aria-label','Explicit');explicit.setAttribute('role','img');copy.appendChild(explicit);}copy.appendChild(el('span','mp-tick-a',song.artist));card.appendChild(copy);
      var play = el('span', 'mp-tick-play'); card.appendChild(play);
      /* the Ticker takes its colours from the album cover (per dc) */
      if (art && window.mpNPGrad) window.mpNPGrad(art, function (g) { if (g) { card.style.setProperty('--tick-bg', g); card.classList.add('has-art'); } });
      window.MPPreview && MPPreview.attach(play, song);
      music.appendChild(card); out.appendChild(music);
      if(options.resolve&&song.url&&(song.artistArt===undefined||song.explicit===undefined||song.album===undefined)){cachedResolve(song.url,options.resolve).then(function(metadata){if(out.isConnected&&user.listening===song){Object.assign(song,metadata);options.enriched&&options.enriched();}}).catch(function(){});}
    }
    // Owner editing is available in the toolbar above the name.
    if (options.manage) {var manage=button('Manage',options.manage,'mp-profile-manage-link');manage.insertAdjacentHTML('afterbegin',svg('M12 7.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0ZM2.5 20c0-3.6 2.7-6 6-6c1.2 0 2.3.3 3.2.9M20.6 13.4a1.5 1.5 0 0 1 0 2.1L15.5 20.6l-3 .8l.8-3l5.1-5.1a1.5 1.5 0 0 1 2.1 0Z'));out.appendChild(manage);}
    if (options.me && options.signout) {var so=button('',function(){options.signout(so);},'mp-profile-manage-link mp-profile-signout');so.innerHTML=svg('M15 17.6c-.1 2-1.7 3.7-3.7 3.7c-.4 0-.9 0-1.4-.1c-3.3-.3-6-3.1-6.2-6.5c-.1-.9-.1-1.8-.1-2.7s0-1.8.1-2.7c.2-3.4 2.9-6.2 6.2-6.5c.5-.1 1-.1 1.4-.1c2 0 3.6 1.7 3.7 3.7M21 12H10M21 12c0-.7-1.9-2.1-2.5-2.7M21 12c0 .7-1.9 2.1-2.5 2.7')+'<span>Sign out</span>';out.appendChild(so);}
    [].forEach.call(out.children, function (c, i) { c.style.setProperty('--i', i); });
    return out;
  }
  var resolvedSongs=new Map();
  function cachedResolve(url,resolve){var hit=resolvedSongs.get(url);if(hit&&Date.now()-hit.t<300000)return hit.p;var p=resolve(url).then(function(value){return value.listening||value;}).catch(function(e){resolvedSongs.delete(url);throw e;});if(resolvedSongs.size>100)resolvedSongs.clear();resolvedSongs.set(url,{t:Date.now(),p:p});return p;}
  function synth(){return svg('M4 9v6M8 5v14M12 8v8M16 3v18M20 7v10');}
  function svg(path) {return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';}
  /* Settings badge picker (dc picked design 4, Dec 8): tap badges in order; the first is your main badge (on your avatar),
     the rest show after it on your profile. A live preview of your name sits on top; tapping a picked badge takes it out. */
  function orderPicker(user, options) {
    var root=section('Badges'),prev=el('div','mp-bo-prev'),hint=el('small','mp-bo-hint','Tap in order'),grid=el('div','mp-bo-grid'),status=el('p','mp-profile-edit-status'),t=0,busy=false,again=false;
    root.classList.add('mp-badge-picker','mp-bo');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    root.append(prev,grid,status);
    var labels={'100':'100',heart:'Heart',member:'VIP',kitty:'Hello Kitty',mask:'Sleep mask',verified:'Verified',robot:'Bot',every:'Everypower'};
    var star='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9Z"/></svg>';
    function held(){return (user.badges||[]).filter(function(id){return options.allowed(user.username,id)&&String(options.art(id)||'').trim();});}
    function current(){var h=held(),a=options.active(user),o=a&&h.indexOf(a)>=0?[a]:[];(user.shownBadges||[]).forEach(function(b){if(h.indexOf(b)>=0&&o.indexOf(b)<0&&o.length)o.push(b);});return o;}
    var order=current(),saved=order.join(',');
    function drawPrev(){prev.replaceChildren();prev.appendChild(el('b','',String(user.username||'').toLowerCase()));var row=el('span','mp-bo-prev-b');
      order.forEach(function(id,i){var s=el('span',i?'':'is-main');s.innerHTML=options.art(id);row.appendChild(s);});
      for(var k=order.length;k<3;k++){var e=el('span','mp-bo-slot'+(k?'':' is-main'));e.setAttribute('aria-hidden','true');row.appendChild(e);}prev.appendChild(row);prev.appendChild(hint);}
    function paint(){var h=held();grid.replaceChildren();grid.dataset.n=h.length;
      if(!h.length){hint.textContent='Earn badges to show them here';}
      h.forEach(function(id){var b=button('',function(){tap(id,b);},'mp-bo-t');b.dataset.badge=id;var m=el('span','mp-badge-mark');m.innerHTML=options.art(id);m.setAttribute('aria-hidden','true');b.appendChild(m);b.appendChild(el('i','mp-bo-num'));grid.appendChild(b);});
      mark();}
    function mark(){[].forEach.call(grid.children,function(b){var i=order.indexOf(b.dataset.badge),n=b.querySelector('.mp-bo-num');b.classList.toggle('is-on',i>=0);b.classList.toggle('is-main',i===0);
      n.innerHTML=i===0?star:i>0?String(i+1):'';b.setAttribute('aria-pressed',String(i>=0));b.setAttribute('aria-label',(labels[b.dataset.badge]||b.dataset.badge)+(i===0?', main badge':i>0?', shown '+(i+1):', not shown'));});drawPrev();}
    function tap(id,b){var i=order.indexOf(id);if(i>=0)order.splice(i,1);else order.push(id);mark();status.textContent='';
      if(!reduced()&&b.animate){var m=b.querySelector('.mp-badge-mark'),n=b.querySelector('.mp-bo-num');
        if(i<0){m.animate([{transform:'scale(.6) rotate(-12deg)'},{transform:'scale(1.22) rotate(5deg)',offset:.55},{transform:'none'}],{duration:480,easing:'cubic-bezier(.2,.8,.3,1)'});n.animate([{transform:'scale(0)'},{transform:'scale(1.3)',offset:.6},{transform:'none'}],{duration:380,easing:'ease-out'});
          var r=el('span','mp-badge-burst');b.appendChild(r);r.animate([{transform:'translate(-50%,-50%) scale(.3)',opacity:.55},{transform:'translate(-50%,-50%) scale(2.2)',opacity:0}],{duration:560,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=function(){r.remove();};}
        else m.animate([{transform:'scale(1.06)'},{transform:'scale(.86)',offset:.4},{transform:'none'}],{duration:300,easing:'ease-out'});
        var pb=prev.querySelector('.mp-bo-prev-b');pb&&pb.animate([{transform:'scale(.96)'},{transform:'none'}],{duration:260,easing:'ease-out'});}
      try{window.haptic&&window.haptic(8);}catch(e){}
      clearTimeout(t);t=setTimeout(save,550);}
    async function save(){if(order.join(',')===saved)return;if(busy){again=true;return;}busy=true;var want=order.slice();
      try{var r=await options.api('/api/badge',{method:'POST',body:{badges:want,badge:want[0]||null}});if(!r||!r.ok||!r.user)throw Error(r&&r.error||'Could not update badges.');user=r.user;saved=want.join(',');options.changed(user);}
      catch(e){order=saved?saved.split(','):[];mark();status.textContent=e.message||'Could not update badges.';if(!reduced()&&grid.animate)grid.animate([{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'none'}],{duration:300});}
      finally{busy=false;if(again){again=false;save();}}}
    paint();return root;
  }
  function badgePicker(user, options) {
    if(!options.grant)return orderPicker(user,options);
    var root=section(options.grant?'Badges':'Display badge'),grid=el('div','mp-badge-grid'),status=el('p','mp-profile-edit-status');
    root.classList.add('mp-badge-picker');root.dataset.mode=options.grant?'grant':'active';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    root.appendChild(grid);root.appendChild(status);
    var labels={'100':'100',heart:'Heart',member:'VIP',kitty:'Hello Kitty',mask:'Sleep mask',verified:'Verified',robot:'Bot',every:'Everypower'};
    // Manage (grant): VIP / <3 / mask toggle as granted badges; Everypower appears for holders and toggles as the shown badge.
    // Settings (active): every badge the user holds, plus "none" (per dc: all users choose their badge).
    /* a pick shows at once and pops (per dc, Dec 8): the grid is no longer rebuilt or greyed out while it saves,
       a later tap while one is saving just waits its turn, and a failed save puts the old pick back */
    var shown,flip={},busy=false,next=null,key='';
    function idsFor(){var held=user.badges||[],ids=options.grant?['member','kitty','mask'].concat(held.indexOf('every')>=0?['every']:[]):held.filter(function(id){return options.allowed(user.username,id);});
      if(!options.grant){var active=options.active(user);if(active&&ids.indexOf(active)<0&&options.allowed(user.username,active))ids.push(active);ids.unshift(null);}
      if(options.grant&&user.username.toLowerCase()==='grim')ids=['robot'];return ids;}
    function sel(id){var k=id||'none';if(options.grant){var on=id==='every'?options.active(user)==='every':(user.badges||[]).indexOf(id)>=0;return flip[k]?!on:on;}return (shown!==undefined?shown:options.active(user))===id;}
    function mark(){[].forEach.call(grid.children,function(b){var id=b.dataset.badge==='none'?null:b.dataset.badge,on=sel(id);b.classList.toggle('is-selected',on);b.setAttribute('aria-pressed',String(on));});}
    function paint(){var ids=idsFor(),k=ids.join(',');if(k===key&&grid.children.length){mark();return;}key=k;grid.replaceChildren();grid.dataset.n=ids.length;
      ids.forEach(function(id){var b=button('',function(){pick(id,b);},'mp-badge-choice');b.disabled=options.grant&&id==='robot';b.dataset.badge=id||'none';b.setAttribute('aria-label',(options.grant?(id==='every'?'Show ':'Toggle '):'Display ')+(labels[id]||'No badge'));
        var m=el('span','mp-badge-mark');m.innerHTML=id?options.art(id):svg('M6 6 18 18M18 6 6 18');m.setAttribute('aria-hidden','true');b.appendChild(m);grid.appendChild(b);});mark();}
    function pop(b,on){if(reduced()||!b.animate)return;var m=b.querySelector('.mp-badge-mark');
      b.animate([{transform:'scale(.94)'},{transform:'none'}],{duration:360,easing:'cubic-bezier(.2,.9,.25,1.3)'});
      if(!on){m.animate([{transform:'scale(1.08)'},{transform:'scale(.86)',offset:.4},{transform:'none'}],{duration:320,easing:'ease-out'});return;}
      m.animate([{transform:'scale(.5) rotate(-14deg)',opacity:.4},{transform:'scale(1.28) rotate(6deg)',opacity:1,offset:.5},{transform:'scale(.94) rotate(-2deg)',offset:.78},{transform:'none'}],{duration:560,easing:'cubic-bezier(.2,.8,.3,1)'});
      var r=el('span','mp-badge-burst');b.appendChild(r);r.animate([{transform:'translate(-50%,-50%) scale(.3)',opacity:.55},{transform:'translate(-50%,-50%) scale(2.4)',opacity:0}],{duration:620,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=function(){r.remove();};
      for(var i=0;i<6;i++){var sp=el('i','mp-badge-spark');b.appendChild(sp);var ang=(i/6)*Math.PI*2+.4,d=26+(i%2)*6;sp.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:'translate(calc(-50% + '+(Math.cos(ang)*d).toFixed(1)+'px),calc(-50% + '+(Math.sin(ang)*d).toFixed(1)+'px)) scale(0)',opacity:0}],{duration:520,delay:60,easing:'cubic-bezier(.2,.7,.3,1)',fill:'backwards'}).onfinish=(function(n){return function(){n.remove();};})(sp);}}
    function pick(id,b){var k=id||'none';
      if(options.grant)flip[k]=!flip[k];else{if(sel(id))return;shown=id;}
      status.textContent='';mark();pop(b,sel(id));if(navigator.vibrate)try{navigator.vibrate(8);}catch(e){}
      if(busy){next=true;return;}save();}
    async function save(){busy=true;next=null;
      var body=options.grant?null:{badge:shown},want=options.grant?Object.keys(flip).filter(function(k){return flip[k];}):null;
      try{
        if(options.grant){for(var i=0;i<want.length;i++){var r=await options.api('/api/badge',{method:'POST',body:{username:user.username,badge:want[i]==='none'?null:want[i]}});if(!r||!r.ok||!r.user)throw Error(r&&r.error||'Could not update badge.');user=r.user;flip[want[i]]=!flip[want[i]];}if(want.length)options.changed(user);}
        else{var r2=await options.api('/api/badge',{method:'POST',body:body});if(!r2||!r2.ok||!r2.user)throw Error(r2&&r2.error||'Could not update badge.');user=r2.user;if(shown===body.badge)shown=undefined;options.changed(user);}
      }catch(e){flip={};shown=undefined;next=null;status.textContent=e.message||'Could not update badge.';if(!reduced()&&grid.animate)grid.animate([{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(-3px)'},{transform:'none'}],{duration:320});}
      finally{busy=false;if(root.isConnected)paint();if(next&&root.isConnected&&(options.grant?Object.keys(flip).some(function(k){return flip[k];}):shown!==undefined))save();}}
    paint();return root;
  }
  function management(user, options) {
    var root=el('div','mp-profile-management'),identity=el('div','mp-manage-identity'),copy=el('div');identity.appendChild(options.avatar(user));copy.appendChild(el('strong','',user.username.toLowerCase()));copy.appendChild(el('small','',user.numId!=null?'#'+user.numId:'User'));identity.appendChild(copy);root.appendChild(identity);
    var changed=options.changed;root.appendChild(badgePicker(user,Object.assign({},options,{grant:true,changed:function(u){Object.assign(user,u);changed(user);}})));
    var access=section('Chat access'),status=el('p','mp-profile-edit-status'),ban=button('',async function(){ban.disabled=true;status.textContent='Updating…';try{var r=await options.api('/api/ban',{method:'POST',body:{username:user.username,banned:!user.banned}});if(!r||!r.ok||typeof r.banned!=='boolean')throw Error(r&&r.error||'Could not update access.');user.banned=r.banned;changed(user);status.textContent=user.banned?'User is banned from chat.':'Chat access restored.';}catch(e){status.textContent=e.message||'Could not update access.';}finally{ban.disabled=false;paint();}},'mp-manage-ban');
    function paint(){ban.textContent=user.banned?'Restore chat access':'Ban from chat';ban.classList.toggle('is-danger',!user.banned);ban.setAttribute('aria-pressed',String(!!user.banned));}
    status.setAttribute('role','status');access.appendChild(ban);access.appendChild(status);
    // per dc (t636u): the dashboard's member controls (shared MPDash.userActions) replace the lone ban toggle when available
    var extra=options.extra&&options.extra(user);if(extra){var ms=section('Member');ms.classList.add('mp-manage-dz');ms.appendChild(extra);root.appendChild(ms);}else root.appendChild(access);paint();return root;
  }
  // Group existing controls without recreating them or losing their save handlers.
  function settings(sheet) {
    var nodes=[].slice.call(sheet.children),groups={},current='Profile';
    var hints={Profile:'Photo, name, bio & badge',Listening:'Choose your song',Account:'Password & recovery',VIP:'Membership & renewal'};
    // Glass section glyphs reuse the site's existing Jiggicons sprite.
    var fsvg=function(d){return '<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="'+d+'"/></svg>';};
    var icons={Profile:fsvg('M12 12.2a4.6 4.6 0 1 0 0-9.2 4.6 4.6 0 0 0 0 9.2ZM3.8 20.3c0-4 3.7-6.6 8.2-6.6s8.2 2.6 8.2 6.6c0 .6-.5 1-1 1H4.8c-.6 0-1-.4-1-1Z'),Notifications:fsvg('M12 2.4a6.6 6.6 0 0 0-6.6 6.6v4L3.6 16a1.1 1.1 0 0 0 1 1.7h14.8a1.1 1.1 0 0 0 1-1.7L18.6 13V9A6.6 6.6 0 0 0 12 2.4ZM9.2 19.2h5.6a2.8 2.8 0 0 1-5.6 0Z'),Account:fsvg('M7.6 10V7.6a4.4 4.4 0 0 1 8.8 0V10h.6a2.2 2.2 0 0 1 2.2 2.2v7A2.2 2.2 0 0 1 17 21.4H7a2.2 2.2 0 0 1-2.2-2.2v-7A2.2 2.2 0 0 1 7 10Zm2.2 0h4.4V7.6a2.2 2.2 0 0 0-4.4 0Z'),VIP:fsvg('M2.8 8.3a.8.8 0 0 1 1.3-.7l3.8 3.2 3.4-6.2a.8.8 0 0 1 1.4 0l3.4 6.2 3.8-3.2a.8.8 0 0 1 1.3.7l-1.6 10.4a1.6 1.6 0 0 1-1.6 1.4H6a1.6 1.6 0 0 1-1.6-1.4Z'),Listening:fsvg('M19.6 3.4v12.1a3.1 3.1 0 1 1-2.1-2.9V7.6l-7 1.4v8.6a3.1 3.1 0 1 1-2.1-2.9V6.4a1 1 0 0 1 .8-1l9.2-1.9a1 1 0 0 1 1.2 1Z')};
    var glass={Profile:'person',Notifications:'bell',Account:'lock',VIP:'star',Listening:'music-note-2'};
    // Reveal the settings card itself so nearby rows travel with it, instead
    // of reserving its full height on tap and collapsing it on a later frame.
    function toggleSection(e,d,c){
      var instant=reduced()||!d.animate, active=d._motion;
      if(instant&&!active)return; // Native disclosure for Reduce Motion.
      e.preventDefault();
      var summary=d.querySelector('summary'), opening=!d.open||d.classList.contains('is-closing');
      var from=d.offsetHeight;
      if(active){clearTimeout(d._motionTimer);active.cancel();}
      if(!opening&&c.contains(document.activeElement))summary.focus({preventScroll:true});
      function finish(){
        clearTimeout(d._motionTimer);d._motion=null;d._motionTimer=0;
        d.open=opening;d.classList.remove('is-closing');c.inert=false;
      }
      if(instant){finish();return;}
      d.classList.toggle('is-closing',!opening);c.inert=!opening;
      if(opening)d.open=true;
      var to=opening?d.offsetHeight:summary.offsetHeight;
      if(Math.abs(to-from)<2){finish();return;}
      var duration=opening?Math.min(235,165+Math.abs(to-from)/5):Math.min(185,125+Math.abs(to-from)/6);
      var motion=d._motion=d.animate([{height:from+'px'},{height:to+'px'}],{
        duration:duration,easing:opening?'cubic-bezier(.22,.74,.28,1)':'cubic-bezier(.38,0,.42,1)',fill:'both'
      });
      function settle(){
        if(d._motion!==motion)return;
        finish();motion.cancel();
      }
      motion.onfinish=settle;
      // WebKit may defer finish delivery if the section leaves the viewport.
      d._motionTimer=setTimeout(settle,duration+48);
    }
    function group(name){if(groups[name])return groups[name];var d=el('details','mp-settings-group'),summary=el('summary'),text=el('span'),content=el('div','mp-settings-content');d.dataset.settings=name;d.open=name==='Profile';text.appendChild(el('strong','',name));if(hints[name])text.appendChild(el('small','',hints[name]));var ic=el('i','mp-set-ic');ic.setAttribute('aria-hidden','true');ic.innerHTML=window.MPGlassIcon?.(glass[name]||glass.Profile)||icons[name]||icons.Profile;summary.appendChild(ic);summary.appendChild(text);summary.insertAdjacentHTML('beforeend',svg('M7 10c2 0 4 4 5 4s3-4 5-4'));summary.addEventListener('click',function(e){toggleSection(e,d,content);});d.appendChild(summary);d.appendChild(content);sheet.appendChild(d);groups[name]=content;return content;}
    nodes.forEach(function(node){
      if(node.matches('.chat-sheet-x,.chat-sheet-share,.chat-sheet-points')){node.remove();return;}
      if(node.matches('.chat-err')){sheet.prepend(node);return;}
      if(node.matches('.chat-logout')){sheet.appendChild(node);return;}
      // Now Playing is set from the profile and the player; Settings no longer has its own song box (per dc, Dec 6)
      if(node.matches('.mp-profile-editor')){node.remove();return;}
      if(node.matches('.chat-pw-title')){var title=node.textContent.trim();if(['Notifications','Change password','VIP'].indexOf(title)>=0){current=title==='Change password'?'Account':title;node.remove();return;}}
      group(current).appendChild(node);
    });
    /* the photo row is just the avatar and its Change / remove chips (per dc, Dec 8) */
    var photo=sheet.querySelector('.chat-sheet-big');if(photo)photo.classList.add('mp-settings-photo');
  }
  /* Bottom dock (dock.js): when it is on, every top-bar menu grows out of it instead (upward). */
  function dock() {
    var d=document.documentElement.classList.contains('mp-bnav')&&document.getElementById('mp-dock');
    return d && d.getClientRects().length ? d : null;
  }
  function pillH(){var n=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mpd-h'));return n>0?Math.round(n):48;}
  function pillR(h){return Math.round((h||pillH())/2)+'px';}
  function chatInfoPill() {
    return document.querySelector('#journal.on #chat.dmx-thread .dmx-pane > .dmx-head, #journal.on #chat.dmx-room > .dmx-room-nav');
  }
  function topBar() {
    var pill=chatInfoPill();if(pill)return pill;
    var d=dock();if(d)return d;
    var bar=document.querySelector('.panel.on .chat-head');
    return bar && bar.getClientRects().length ? bar : document.querySelector('.nav');
  }

  function chatHead() {
    var d=dock();if(d)return d;
    var bar=document.querySelector('.panel.on .chat-head');
    return bar && bar.getClientRects().length ? bar : null;
  }
  /* Room a menu may grow into: down to the keyboard for a top bar, up to the status bar for the dock. */
  function room(bar) {
    /* iOS 26 can report a visible-area offset larger than the window allows (it shrinks the window for the keyboard); held to that */
    var r=bar.getBoundingClientRect(),vv=window.visualViewport,vt=vv?Math.max(0,Math.min(vv.offsetTop||0,innerHeight-vv.height)):0,bottom=vv?vt+vv.height:innerHeight;
    if(bar.id==='mp-dock'){/* with the keyboard up the nav rides on it (dock.js), so the room runs from the visible top to the keyboard, not from the nav's resting place */var off=vt,kb=vv?innerHeight-(off+vv.height):0,top=off+(window.MPDock&&MPDock.topInset?MPDock.topInset():0)+12,b=kb>80?off+vv.height-10:r.bottom;return Math.max(100,b-top);}
    return Math.max(100,bottom-r.top-16);
  }
  function commitPendingExit(bar) {
    if(bar&&bar._mpCommitExit)bar._mpCommitExit();
    else if(bar&&bar._profileExit){try{bar._profileExit.cancel()}catch(e){}bar._profileExit=null;}
  }
  // Take the resting icon's center before a dock sheet replaces the shelves.
  function shelfOrigin(bar,owner) {
    if(bar.id!=='mp-dock'||!bar.classList.contains('shelves')||reduced())return null;
    var target=bar.querySelector(owner==='profile'||owner==='status'
      ?'.nv-me .mpd-av':owner==='activity'||owner==='notifications'
      ?'#mp-dock-bell .mp-stack-face .mp-hq-icon':'.mp-hq-tabbar [data-lg-tabs]:not([data-lg-tabs="tinted"]) [data-selected] .mp-hq-icon,.nv-tab.on .mp-hq-icon');
    var r=target&&target.getBoundingClientRect();
    return r&&r.width&&r.height?{x:r.left+r.width/2,y:r.top+r.height/2}:null;
  }
  function dockRevealClip(rect,origin,size){
    var half=size/2,x=Math.max(half,Math.min(rect.width-half,origin.x-rect.left)),y=Math.max(half,Math.min(rect.height-half,origin.y-rect.top));
    function px(n){return Math.round(Math.max(0,n)*100)/100+'px';}
    return 'inset('+px(y-half)+' '+px(rect.width-x-half)+' '+px(rect.height-y-half)+' '+px(x-half)+' round '+px(half)+')';
  }
  function collapseToShelf(bar,root,origin,rect,startClip,restore,onFinish) {
    if(!origin||!bar.animate||!rect.width||!rect.height)return null;
    var surface=getComputedStyle(bar), card=el('div','is-profile-bar is-profile-expanded mp-dock-return-card');
    var x=origin.x-(rect.left+rect.width/2),y=origin.y-(rect.top+rect.height/2);
    function pose(travel,w,h){
      return 'translate3d('+(x*travel)+'px,'+(y*travel)+'px,0) scale('+w+','+h+')';
    }
    // Return the real shelf to its resting layout under a separate outgoing
    // surface. Fading the dock itself left both states blank at the handoff.
    card.inert=true;
    card.setAttribute('aria-hidden','true');card.setAttribute('data-lg-ignore','');
    Object.assign(card.style,{position:'fixed',zIndex:'60',boxSizing:'border-box',margin:'0',
      top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',height:rect.height+'px',
      overflow:'hidden',isolation:'isolate',pointerEvents:'none',borderRadius:surface.borderRadius,
      backgroundColor:surface.backgroundColor,boxShadow:surface.boxShadow,font:surface.font});
    // Carry the final optical frame during the reverse morph. No flash of
    // the legacy menu background and no fresh shader work on this snapshot.
    var optical=bar.querySelector(':scope>[data-lg-layer]'),source=optical?.querySelector('canvas');
    if(source&&source.width&&source.height&&!source.hidden&&source.style.width){
      try{
        var layer=optical.cloneNode(true),canvas=layer.querySelector('canvas');
        canvas.width=source.width;canvas.height=source.height;canvas.getContext('2d').drawImage(source,0,0);
        layer.setAttribute('data-lg-ignore','');layer.style.setProperty('visibility','visible','important');
        card.appendChild(layer);card.style.backgroundColor='transparent';
      }catch(e){card.style.backgroundColor='var(--hq-menu-seat,var(--bg))';}
    }else card.style.backgroundColor='var(--hq-menu-seat,var(--bg))';
    if(startClip&&startClip!=='none')card.style.clipPath=startClip;
    root.inert=true;
    root.style.pointerEvents='none';
    document.body.appendChild(card);
    card.appendChild(root);
    window.MPGlassHQ?.releaseMenu(bar);
    restore(true);

    var duration=420, targetSize=34;
    var controls=bar.animate([{opacity:0},{opacity:0,offset:.28},{opacity:1,offset:.84},{opacity:1}],
      {duration:duration,easing:'linear',fill:'both'});
    var content=root.animate([{opacity:1},{opacity:1,offset:.22},{opacity:0,offset:.76},{opacity:0}],
      {duration:duration,easing:'linear',fill:'both'});
    var flight=card.animate([
      {transform:pose(0,1,1),opacity:1,offset:0},
      {transform:pose(.68,.48,.48),opacity:1,offset:.65},
      {transform:pose(1,targetSize/rect.width,Math.min(1,targetSize/rect.height)),opacity:0,offset:1}
    ],{duration:duration,easing:MP_EASE,fill:'both'});
    var ended=false,timer=setTimeout(function(){finish(true);},duration+65);
    function cancel(){finish(false);}
    function finish(normal){
      if(ended)return;
      ended=true;clearTimeout(timer);
      if(bar._mpCommitExit===cancel)bar._mpCommitExit=null;
      document.removeEventListener('pointerdown',cancel,true);
      document.removeEventListener('mp-topbar-claim',cancel);
      window.removeEventListener('resize',cancel);
      window.removeEventListener('hashchange',cancel);
      controls.cancel();content.cancel();flight.cancel();card.remove();
      if(onFinish)onFinish(normal);
    }
    bar._mpCommitExit=cancel;
    flight.onfinish=function(){finish(true);};flight.oncancel=cancel;
    document.addEventListener('pointerdown',cancel,true);
    document.addEventListener('mp-topbar-claim',cancel);
    window.addEventListener('resize',cancel);
    window.addEventListener('hashchange',cancel);
    return cancel;
  }
  function closeBar(fast) {
    var root=document.querySelector('.mp-profile-bar');
    if(root&&root._close)root._close(!!fast);
    if(fast||!root)commitPendingExit(topBar());
  }
  /* Generic top-bar morph sheet (per dc): same machinery as the profile bar — the status bar
     keeps its glass (no transparent flash), height eases open, Back closes with a reverse morph.
     Only a visible Chat/Globe header; never the shop nav pill.
     Close keeps the sheet in the bar until the reverse morph finishes so the chrome is never
     left as a tall empty shell (WebKit especially); a later open/fast close commits immediately. */
  /* Morph hand-off between top-bar menus (per dc): the next menu to open grows/shrinks from the current
     menu's height instead of collapsing first, and can open straight into a phase ('full'). One-shot. */
  var MORPH=null;
  function morphFrom(h){MORPH=h?Object.assign({at:Date.now()},h):null;}
  function takeMorph(){var h=MORPH;MORPH=null;return h&&Date.now()-h.at<4000?h:null;}
  function openSheet(opts) {
    opts=opts||{};
    var bar=chatHead();
    if(!bar)return null;
    var hint=takeMorph(),pendingFrom=hint?bar.getBoundingClientRect().height:0;
    closeBar(true);
    if(bar._mpCommitExit)bar._mpCommitExit();
    window.MPFM && MPFM.yieldBar && MPFM.yieldBar();
    document.dispatchEvent(new CustomEvent('mp-topbar-claim',{detail:{owner:opts.owner||'sheet'}}));
    bar=chatHead();
    if(!bar)return null;
    if(bar._mpCommitExit)bar._mpCommitExit();
    if(bar._profileExit){try{bar._profileExit.cancel()}catch(e){}bar._profileExit=null;}
    var origin=shelfOrigin(bar,opts.owner);
    var style=bar.getAttribute('style'), barRect=bar.getBoundingClientRect(), baseHeight=barRect.height, animation=null, closed=false, committed=false, fades=[], entryTimer, exitVisual;
    var root=el('div','mp-profile-bar mp-ntf-morph'+(opts.compact?' is-compact':''));
    root.setAttribute('role','dialog');
    root.setAttribute('aria-label',opts.title||'Menu');
    root.tabIndex=-1;
    var backdrop=el('div','mp-profile-backdrop');backdrop.setAttribute('aria-hidden','true');
    var previous=Array.from(bar.children).filter(function(child){return !child.matches("[data-lg-layer],[data-lg-ignore],.mp-hq-optical-shell");}).map(function(child){var rect=child.getBoundingClientRect();var state={el:child,inert:child.inert,hidden:child.getAttribute('aria-hidden'),opacity:getComputedStyle(child).opacity,style:child.getAttribute('style'),rect:rect};child.inert=true;child.setAttribute('aria-hidden','true');return state;});
    bar.classList.add('is-profile-bar','is-profile-expanded','is-ntf-bar');
    if(!reduced())bar.classList.add('is-profile-entering');
    bar.style.height=baseHeight+'px';
    bar.appendChild(root);
    if(!reduced())previous.forEach(function(s){if(s.rect.width&&s.rect.height){Object.assign(s.el.style,{position:'absolute',left:(s.rect.left-barRect.left-bar.clientLeft)+'px',top:(s.rect.top-barRect.top-bar.clientTop)+'px',right:'auto',bottom:'auto',width:s.rect.width+'px',height:s.rect.height+'px',margin:'0',transform:'none'});}});
    function restoreStyles(){previous.forEach(function(s){if(s.style===null)s.el.removeAttribute('style');else s.el.setAttribute('style',s.style);});}
    function pinChrome(){
      var now=bar.getBoundingClientRect();
      previous.forEach(function(s){
        if(!(s.rect.width&&s.rect.height))return;
        Object.assign(s.el.style,{position:'absolute',left:(s.rect.left-now.left-bar.clientLeft)+'px',top:(s.rect.top-now.top-bar.clientTop)+'px',right:'auto',bottom:'auto',width:s.rect.width+'px',height:s.rect.height+'px',margin:'0',transform:'none'});
      });
    }
    function size(animate){
      if(closed||committed)return;
      var before=bar.getBoundingClientRect(), beforeH=pendingFrom||before.height;pendingFrom=0;
      var running=animation;
      var available=room(bar);
      var scroll=root.querySelector('.mp-profile-bar-scroll'),content=scroll&&scroll.firstElementChild,cs=scroll?getComputedStyle(scroll):null,ms=content?getComputedStyle(content):null,head=root.querySelector('.mp-profile-bar-head');
      /* Natural height = the sheet's own padding + header + the real header-to-list gap + the list. */
      var rs=getComputedStyle(root),rootPad=(parseFloat(rs.paddingTop)||0)+(parseFloat(rs.paddingBottom)||0);
      var gap=head&&scroll&&head.offsetHeight?Math.max(0,scroll.getBoundingClientRect().top-head.getBoundingClientRect().bottom):0;
      var natural=rootPad+(head?head.offsetHeight:0)+gap+(cs?(parseFloat(cs.paddingTop)||0)+(parseFloat(cs.paddingBottom)||0):0)+(content?content.offsetHeight+(ms?((parseFloat(ms.marginTop)||0)+(parseFloat(ms.marginBottom)||0)):0):0)+2;
      var cap=opts.maxHeight!=null?opts.maxHeight:480;
      var height=Math.min(available, cap, Math.max(baseHeight,natural||baseHeight));
      /* already on its way to this height: let it finish instead of restarting (the checkout sheet jumped, dc Dec 8) */
      if(running&&Math.abs((parseFloat(bar.style.height)||0)-height)<1)return;
      if(running){running.cancel();animation=null;}
      bar.style.height=height+'px';
      if(Math.abs(beforeH-height)<1)return;
      if(animate&&!reduced()&&bar.animate){animation=bar.animate([{height:beforeH+'px',borderRadius:beforeH<=baseHeight+1?pillR(baseHeight):'28px'},{height:height+'px',borderRadius:'28px'}],{duration:360,easing:MP_EASE});animation.onfinish=function(){animation=null;};}
    }
    function notifyClose(){if(opts.onClose)try{opts.onClose(true)}catch(e){}}
    function commitRestore(preserve){
      if(committed)return;
      committed=true;closed=true;
      if(bar._profileExit){try{bar._profileExit.cancel()}catch(e){}bar._profileExit=null;}
      bar._mpCommitExit=null;
      if(preserve!==true&&root.parentNode)root.remove();
      restoreStyles();
      bar.classList.remove('is-profile-bar','is-profile-expanded','is-profile-entering','is-profile-leaving','is-ntf-bar');
      if(style===null)bar.removeAttribute('style');else bar.setAttribute('style',style);
      previous.forEach(function(s){s.el.inert=s.inert;if(s.hidden===null)s.el.removeAttribute('aria-hidden');else s.el.setAttribute('aria-hidden',s.hidden);});
      if(preserve!==true)notifyClose();
    }
    function close(fast){
      if(committed){if(fast&&exitVisual)exitVisual();return;}
      if(closed){if(fast)commitRestore();return;}
      closed=true;
      var closing=bar.getBoundingClientRect();
      clearTimeout(entryTimer);fades.forEach(function(a){a.cancel();});root.getAnimations().forEach(function(a){a.cancel();});
      if(animation){animation.cancel();animation=null;}
      document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',key,true);
      window.removeEventListener('hashchange',navigate);window.removeEventListener('popstate',navigate);window.removeEventListener('resize',resize);
      window.visualViewport&&visualViewport.removeEventListener('resize',resize);
      document.removeEventListener('mp-topbar-claim',onClaim);
      observer.disconnect();
      bar._mpCommitExit=commitRestore;
      if(fast||reduced()||!bar.animate){commitRestore();return;}
      if(origin){
        bar.style.height=closing.height+'px';
        exitVisual=collapseToShelf(bar,root,origin,closing,null,commitRestore,notifyClose);
        if(exitVisual)return;
      }
      pinChrome();
      bar.classList.add('is-profile-leaving');
      bar.classList.remove('is-profile-entering');
      root.style.pointerEvents='none';
      if(root.animate)root.animate([{opacity:1},{opacity:0}],{duration:220,fill:'forwards',easing:MP_EASE});
      previous.forEach(function(s){s.el.animate&&s.el.animate([{opacity:0},{opacity:s.opacity}],{duration:260,easing:MP_EASE});});
      var backH=pillH();bar._profileExit=bar.animate([{height:closing.height+'px',borderRadius:'28px'},{height:backH+'px',borderRadius:pillR(backH)}],{duration:380,easing:MP_EASE,fill:'forwards'});
      var done=function(){commitRestore();};
      bar._profileExit.onfinish=done;
      if(bar._profileExit.finished)bar._profileExit.finished.then(done,done);
      setTimeout(done,450);
    }
    root._close=close;
    /* Same header as the other top-bar menus (profile, Powers, Stars): round Back, centred title, round Close. */
    var head=el('div','mp-profile-bar-head');
    var ctl=function(label,x,path){var b=el('button','mp-profile-control');b.type='button';b.setAttribute('aria-label',label);b.setAttribute('data-x',x);b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';b.addEventListener('click',function(e){e.stopPropagation();close();});return b;};
    var back=ctl('Back','back','M15 6 9 12 15 18'),title=el('strong','',opts.title||''),xbtn=ctl('Close','close','M6 6 18 18M18 6 6 18');
    head.appendChild(back);head.appendChild(title);head.appendChild(xbtn);
    var scroll=el('div','mp-profile-bar-scroll');
    var body=el('div',opts.bodyClass||'mp-ntf-list');
    scroll.appendChild(body);
    root.appendChild(backdrop);root.appendChild(head);root.appendChild(scroll);
    function outside(e){if(e.target.closest('.avatar-options-overlay,.rc-back,.chat-alert-backdrop'))return;if(!bar.contains(e.target))close();}
    function key(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}}
    function navigate(){close(true);}
    /* the keyboard sliding fires a burst of viewport resizes; snapping the height on each one made the checkout sheet
       jitter (dc, Dec 8). Wait for it to settle, then glide to the new height once. */
    var rzT=0;function resize(){clearTimeout(rzT);rzT=setTimeout(function(){rzT=0;size(true);},90);}
    function onClaim(ev){if(committed)return;if(ev.detail&&ev.detail.owner&&ev.detail.owner!==(opts.owner||'sheet'))close(true);}
    var observer=new MutationObserver(function(){if(!bar.isConnected)close(true);});observer.observe(document.body,{childList:true,subtree:true});
    setTimeout(function(){if(!closed&&!committed)document.addEventListener('pointerdown',outside,true);},0);
    document.addEventListener('mp-topbar-claim',onClaim);
    document.addEventListener('keydown',key,true);window.addEventListener('hashchange',navigate);window.addEventListener('popstate',navigate);window.addEventListener('resize',resize);window.visualViewport&&visualViewport.addEventListener('resize',resize);
    if(!reduced()){previous.forEach(function(s){if(s.el.animate)fades.push(s.el.animate([{opacity:hint?0:s.opacity},{opacity:0}],{duration:180,fill:'forwards',easing:'ease-out'}));});entryTimer=setTimeout(function(){if(closed||committed)return;bar.classList.remove('is-profile-entering');restoreStyles();fades.forEach(function(a){a.cancel();});fades=[];},400);}
    if(!reduced()&&root.animate)root.animate([{opacity:0,transform:'translateY(6px) scale(.985)'},{opacity:1,transform:'none'}],{duration:280,delay:0,fill:'backwards',easing:MP_EASE});
    if(!opts.deferInitialSize)size(true);
    root.focus({preventScroll:true});
    return {root:root,body:body,bar:bar,resize:function(){size(true);},close:close};
  }
  // The real status bar owns every phase. Only content crossfades; its glass never fades.
  /* Opening someone's small profile (per dc, #462): the avatar you tapped flies down into the nav and becomes the
     profile view's avatar (no dimming of the page). */
  function flyAvatar(anchor,root){
    if(reduced()||!anchor||!anchor.getBoundingClientRect||!document.body.animate)return;
    var src=anchor.matches&&anchor.matches('.chat-avatar-wrap,.dmx-head-avatar')?anchor:(anchor.querySelector&&anchor.querySelector('.chat-avatar-wrap'))||(anchor.closest&&anchor.closest('.chat-avatar-wrap'));
    var target=root.querySelector('.mp-profile-summary-open .chat-avatar-wrap,.mp-pb-av .chat-avatar-wrap');
    if(!src||!target||!src.getClientRects().length)return;
    var img=src.querySelector('img');if(!img||!img.src)return;
    var a=src.getBoundingClientRect();if(a.width<8||a.bottom<0||a.top>innerHeight)return;
    requestAnimationFrame(function(){
      if(!root.isConnected||!target.isConnected)return;
      /* aim where the avatar will rest: measure with the view's entrance animations at their end, then put them back */
      var anims=root.getAnimations({subtree:true}),times=anims.map(function(x){return x.currentTime;});
      anims.forEach(function(x){try{var t=x.effect.getComputedTiming();x.currentTime=(t.delay||0)+(t.activeDuration||0);}catch(e){}});
      var b=target.getBoundingClientRect();
      anims.forEach(function(x,i){try{x.currentTime=times[i];}catch(e){}});
      if(!b.width)return;
      var fly=document.createElement('img');fly.src=img.currentSrc||img.src;fly.alt='';fly.className='mp-av-fly';fly.setAttribute('aria-hidden','true');
      Object.assign(fly.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'});
      document.body.appendChild(fly);
      target.style.opacity='0';
      var dx=a.left+a.width/2-(b.left+b.width/2),dy=a.top+a.height/2-(b.top+b.height/2),sc=a.width/b.width;
      var anim=fly.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+sc+')',opacity:1},{transform:'translate('+dx*.35+'px,'+(dy*.25-14)+'px) scale('+(1+(sc-1)*.4)+')',opacity:1,offset:.55},{transform:'none',opacity:1}],{duration:440,easing:'cubic-bezier(.32,.72,0,1)'});
      var done=function(){target.style.opacity='';fly.remove();};
      anim.onfinish=done;anim.oncancel=done;setTimeout(done,700);
    });
  }
  function profileJoinDate(user, exact) {
    var date=new Date(user.createdAt || 0);
    if(!Number.isFinite(date.getTime()) || date.getTime()<=0)return null;
    var format={month:'short',year:'numeric',timeZone:'UTC'};
    if(exact)format.day='numeric';
    return {label:'joined '+date.toLocaleDateString(undefined,format).toLocaleLowerCase(),day:date.toISOString().slice(0,10)};
  }
  function openBar(root, body, user, options) {
    var hint=takeMorph(),pre=topBar(),pendingFrom=hint&&pre?pre.getBoundingClientRect().height:0;
    closeBar(true);
    var bar=topBar();
    commitPendingExit(bar);
    document.dispatchEvent(new CustomEvent('mp-topbar-claim',{detail:{owner:'profile'}}));
    bar=topBar(); if(!bar)return;
    commitPendingExit(bar);
    if(bar._profileExit){try{bar._profileExit.cancel()}catch(e){}bar._profileExit=null;}
    window.MPFM && MPFM.yieldBar && MPFM.yieldBar();
    var origin=shelfOrigin(bar,'profile');
    var chatBar=bar===chatInfoPill(), style=bar.getAttribute('style'), baseHeight=bar.getBoundingClientRect().height, animation=null, phase='compact', closed=false, detail=null, entering=true, entryTimer, fades=[], contentObserver=null, contentSize={w:0,h:0};
    var ownDockOpen=options.me&&bar.id==='mp-dock'&&hint?.phase==='full'&&!reduced()&&bar.animate&&window.CSS?.supports('clip-path','inset(0 round 1px)');
    var reveal=null, revealTimer=0, refreshAfterReveal=false;
    var directChatProfile=chatBar && !!options.anchor?.closest?.('.dmx-head-avatar,.dmx-name-pill,#chat .chat-avatar-click');
    var chatClip=directChatProfile&&!reduced()&&bar.animate&&window.CSS?.supports('clip-path','inset(0 round 1px)');
    var avatarAnchorEl=chatBar?(options.anchor?.closest?.('.dmx-head-avatar')||bar.querySelector('.dmx-head-avatar')||null):null;
    var savedAvatarRect=avatarAnchorEl&&avatarAnchorEl.getClientRects().length?avatarAnchorEl.getBoundingClientRect():null;
    if(savedAvatarRect&&(savedAvatarRect.width<8||savedAvatarRect.height<8))savedAvatarRect=null;
    function avatarClip(targetRect,avRect){
      if(!targetRect||!avRect||!targetRect.width||!targetRect.height)return 'inset(-12px -16px '+Math.max(0,(targetRect?.height||0)-baseHeight)+'px -16px round '+pillR(baseHeight)+')';
      function px(n){return (Math.round(Math.max(0,n)*100)/100)+'px';}
      var r=Math.min(avRect.width,avRect.height)/2;
      return 'inset('+px(avRect.top-targetRect.top)+' '+px(targetRect.right-avRect.right)+' '+px(targetRect.bottom-avRect.bottom)+' '+px(avRect.left-targetRect.left)+' round '+px(r)+')';
    }
    var backdrop=el('div','mp-profile-backdrop');backdrop.setAttribute('aria-hidden','true');
    var barRect=ownDockOpen?null:bar.getBoundingClientRect();
    var previous=Array.from(bar.children).filter(function(child){return !child.matches("[data-lg-layer],[data-lg-ignore],.mp-hq-optical-shell");}).map(function(child){var state={el:child,inert:child.inert,hidden:child.getAttribute('aria-hidden')};if(!ownDockOpen){state.opacity=getComputedStyle(child).opacity;state.style=child.getAttribute('style');state.rect=child.getBoundingClientRect();}return state;});
    previous.forEach(function(s){s.el.inert=true;s.el.setAttribute('aria-hidden','true');});
    root.className='mp-profile-bar';root.id='mp-profile-bar';root.dataset.phase=phase;
    if(chatBar)root.dataset.dismissDirection='up';
    root.setAttribute('role','region');root.setAttribute('aria-label',user.username.toLowerCase()+"'s profile");
    bar.classList.add('is-profile-bar');if(!ownDockOpen&&!reduced())bar.classList.add('is-profile-entering');bar.style.height=baseHeight+'px';bar.appendChild(root);
    if(!ownDockOpen&&!reduced())previous.forEach(function(s){if(s.rect.width&&s.rect.height){Object.assign(s.el.style,{position:'absolute',left:(s.rect.left-barRect.left-bar.clientLeft)+'px',top:(s.rect.top-barRect.top-bar.clientTop)+'px',right:'auto',bottom:'auto',width:s.rect.width+'px',height:s.rect.height+'px',margin:'0',transform:'none'});}});
    function restoreStyles(){if(ownDockOpen)return;previous.forEach(function(s){if(s.style===null)s.el.removeAttribute('style');else s.el.setAttribute('style',s.style);});}
    function current(){return options.current ? options.current() : user;}
    function icon(label,path,run){var b=button('',function(e){e.stopPropagation();run();},'mp-profile-control');b.setAttribute('aria-label',label);b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';return b;}
    function visibleHeight(){
      if(reveal){var progress=animation.effect.getComputedTiming().progress||0;return reveal.from+(reveal.to-reveal.from)*progress;}
      return bar.getBoundingClientRect().height;
    }
    function size(animate,fromContent){
      if(closed)return;
      var available=room(bar);
      var natural=baseHeight;if(phase!=='compact'){var scroll=root.querySelector('.mp-profile-bar-scroll'),content=scroll.firstElementChild,cs=getComputedStyle(scroll),ms=content?getComputedStyle(content):null;if(content)contentSize={w:content.offsetWidth,h:content.offsetHeight};natural=root.querySelector('.mp-profile-bar-head').offsetHeight+(parseFloat(cs.paddingTop)||0)+(parseFloat(cs.paddingBottom)||0)+(content?content.offsetHeight+(parseFloat(ms.marginTop)||0)+(parseFloat(ms.marginBottom)||0):0);}
      var height=phase==='compact'?baseHeight:Math.min(available,phase==='edit'||phase==='page'?640:560,natural);
      // While the settings viewport is filled, changes below it only scroll.
      if(fromContent&&phase==='edit'&&bar.style.height===height+'px')return;
      if(reveal&&phase==='full'&&height===reveal.to)return;
      var continuingChatReveal=chatClip&&!!reveal;
      var before=pendingFrom||visibleHeight();pendingFrom=0;
      clearTimeout(revealTimer);revealTimer=0;
      if(animation){animation.cancel();animation=null;reveal=null;}
      bar.style.height=height+'px';
      if(animate&&!reduced()&&bar.animate){
        if(chatClip&&(entering||continuingChatReveal)&&phase==='full'&&height>before){
          // Expand smoothly out of the centered header avatar circle into the
          // full Liquid Glass profile card without re-laying out each frame.
          var targetBarRect=bar.getBoundingClientRect();
          var startClip=savedAvatarRect?avatarClip(targetBarRect,savedAvatarRect):('inset(-12px -16px '+(height-before)+'px -16px round '+pillR(before)+')');
          reveal={from:before,to:height,chat:true};
          animation=bar.animate([
            {clipPath:startClip},
            {clipPath:'inset(-10px -12px -12px -12px round 28px)'}
          ],{duration:390,easing:'cubic-bezier(.22,.82,.24,1)'});
          if(root.animate&&savedAvatarRect&&targetBarRect.width&&targetBarRect.height){
            var ox=savedAvatarRect.left+savedAvatarRect.width/2-targetBarRect.left;
            var oy=savedAvatarRect.top+savedAvatarRect.height/2-targetBarRect.top;
            root.style.transformOrigin=ox+'px '+oy+'px';
            root.animate([{opacity:0,transform:'scale(.86)'},{opacity:1,transform:'scale(1)'}],{duration:330,easing:'cubic-bezier(.22,.82,.24,1)'});
          }
        }else if(ownDockOpen&&entering&&phase==='full'&&height>before){
          // Lay out the glass panel once, then reveal it from its bottom edge.
          // Animating the old box height laid out the scroll region every frame.
          reveal={from:before,to:height};
          animation=bar.animate([
            {clipPath:dockRevealClip(bar.getBoundingClientRect(),origin||{x:bar.getBoundingClientRect().right-26,y:bar.getBoundingClientRect().bottom-26},40)},
            {clipPath:'inset(0px 0px 0px 0px round 28px)'}
          ],{duration:420,easing:MP_EASE});
        }else{
          animation=bar.animate([{height:before+'px',borderRadius:before<=baseHeight+1?pillR(baseHeight):'28px'},{height:height+'px',borderRadius:phase==='compact'?pillR(baseHeight):'28px'}],{duration:360,easing:MP_EASE});
        }
        var active=animation;
        function settle(){
          if(animation!==active)return;
          clearTimeout(revealTimer);revealTimer=0;animation=null;reveal=null;
          if(refreshAfterReveal&&phase==='full'&&!closed){
            refreshAfterReveal=false;render(phase,null,true);
          }
        }
        active.onfinish=settle;
        if(reveal?.chat)revealTimer=setTimeout(function(){
          if(animation===active){active.cancel();settle();}
        },440);
      }
    }
    var pageTitle='';function sub(p){return p==='edit'||p==='manage'||p==='page';}
    function pageBack(){var page=root.querySelector('.mp-profile-bar-scroll>*');return !!(page&&typeof page._back==='function'&&page._back());}
    function goBack(){if(pageBack())return;if(hint&&hint.back&&phase==='full'){var f=hint.back;hint=null;morphFrom({});f();return;}if(sub(phase))render('full');else if(phase==='full'&&!directChatProfile)render('compact');else options.close();}
    function header(title,back,pills){var h=el('div','mp-profile-bar-head'+(pills?' has-pills':''));h.appendChild(icon('Back','M15 6 9 12 15 18',back));h.appendChild(pills||el('strong','',title));h.appendChild(icon('Close profile','M6 6 18 18M18 6 6 18',options.close));return h;}
    function render(next,editor,quiet){
      if(closed)return;
      // Keep the original profile body and its action listeners.
      phase=next;root.dataset.phase=next;root.replaceChildren(backdrop);bar.classList.toggle('is-profile-expanded',next!=='compact');
      var u=current();Object.assign(user,u);
      var avatar=options.avatar(u),image=avatar.querySelector('img');
      /* no song banner on the profile any more; the cover shows in Now Playing (per dc, Dec 3) */
      var band=backdrop.querySelector('.mp-profile-band');if(band)band.remove();
      if(image){var art=backdrop.querySelector('img');if(!art){art=el('img');art.alt='';backdrop.appendChild(art);}if(art.src!==image.src)art.src=image.src;art.onerror=function(){art.remove();};}else backdrop.replaceChildren();
      root.setAttribute('aria-label',u.username.toLowerCase()+"'s profile");
      if(next==='compact'){
        var row=el('div','mp-profile-summary');
        row.appendChild(icon('Close profile','M6 6 18 18M18 6 6 18',options.close));
        var expand=button('',function(){render('full');},'mp-profile-summary-open');expand.setAttribute('aria-label','Expand '+u.username.toLowerCase()+"'s profile");expand.setAttribute('aria-expanded','false');
        expand.appendChild(avatar);
        var tx=el('span','mp-profile-summary-copy'),title=el('span','mp-profile-summary-title');
        title.appendChild(el('strong','',u.username.toLowerCase()));if(u.numId!=null)title.appendChild(el('span','mp-pb-id','#'+u.numId));var pst=window.MPStatus?MPStatus.of(u.username):null;if(pst===null&&u.status)pst=u.status;if(pst&&pst!=='invisible'){var st=el('i','nv-sico nv-s-'+pst+' mp-pb-st');st.setAttribute('role','img');st.setAttribute('aria-label',({online:'Online',idle:'Idle',dnd:'Do Not Disturb'}[pst]||pst));title.appendChild(st);}var fol=el('span','mp-profile-summary-fol');fol.dataset.user=u.username;fol.hidden=true;fol.setAttribute('role','img');fol.innerHTML=(window.PHIcon?PHIcon('followers','mp-fol-ico'):'');fol.appendChild(el('span','mp-fol-n',''));title.appendChild(fol);if(window.MPSocial&&MPSocial.paintFollowers)MPSocial.paintFollowers(fol);var score=el('span','mp-profile-summary-score');score.setAttribute('aria-label',(u.points||0)+' stars');score.innerHTML=window.MPStar();score.title=(u.points||0)+' stars';var scoreN=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:(u.points||0)>=1e4?0:1}).format(u.points||0),scoreT=el('span','',scoreN);scoreT.setAttribute('data-len',String(Math.min(scoreN.length,5)));score.appendChild(scoreT);/* dc: the Stars bubble stays a circle; at most 4 characters (12K, 1.2K) sized to fit inside it */tx.appendChild(title);
        if(u.bio){var bioText=u.bio.replace(/\s+/g,' ').trim(),letters=Array.from(bioText);tx.appendChild(el('small','mp-profile-summary-bio',letters.slice(0,60).join('')+(letters.length>60?'…':'')));}
        var info=[];if(u.listening&&u.listening.title){var playing=el('small','mp-profile-summary-info is-listening'),mark=el('span','mp-profile-summary-synth');mark.innerHTML=synth();mark.setAttribute('aria-hidden','true');playing.appendChild(mark);playing.appendChild(el('strong','',u.listening.title));if(u.listening.artist)playing.appendChild(el('span','',' · '+u.listening.artist));tx.appendChild(playing);}
        else {var joined=profileJoinDate(u,false);if(u.member)info.push('VIP');if(joined)info.push(joined.label);}
        if(info.length)tx.appendChild(el('small','mp-profile-summary-info',info.join(' · ')));
        expand.appendChild(tx);expand.appendChild(score);var chevron=el('span','mp-profile-summary-chevron');chevron.innerHTML=svg('M7 10c2 0 4 4 5 4s3-4 5-4');chevron.setAttribute('aria-hidden','true');expand.appendChild(chevron);row.appendChild(expand);root.appendChild(row);
      } else {
        /* your own profile: Settings and Share pills take the place of the "Profile" title (per dc, #460) */
        root.appendChild(header(next==='edit'?'Settings':next==='manage'?'Manage':next==='page'?pageTitle:'Profile',goBack,next==='full'?options.headPills:null));
        var scroll=el('div','mp-profile-bar-scroll');root.appendChild(scroll);
        if(sub(next)){scroll.appendChild(editor);}
        else {
          // For the first own-profile paint, chat.js already built this body
          // from the current session. Keep its avatar/Powers nodes in place.
          var initialOwn=entering&&options.me;
          if(options.sync&&!initialOwn)options.sync(u);
          var nm=body.querySelector('.mp-pb-name-t'),bio=body.querySelector('.mp-pb-bio'),pts=body.querySelector('.mp-pb-pts b'),av=body.querySelector('.mp-pb-av');
          if(nm)nm.textContent=u.username.toLowerCase();if(bio){bio.textContent=u.bio||'';bio.hidden=!u.bio;}if(pts)pts.textContent=u.points||0;
          var joined=profileJoinDate(u,true),joinLine=body.querySelector('.mp-profile-joined'),nameRow=body.querySelector('.mp-pb-name');
          if(joined&&nameRow){
            if(!joinLine){joinLine=el('time','mp-pb-sub mp-pb-meta mp-profile-joined');nameRow.after(joinLine);}
            joinLine.dateTime=joined.day;joinLine.textContent=joined.label;
          }else if(joinLine)joinLine.remove();
          if(av&&!initialOwn){var old=av.querySelector('.chat-avatar-wrap');if(old)old.replaceWith(options.avatar(u,"lg"));}
          if(detail)detail.remove();var onp=body.querySelector(':scope>.mp-profile-np-wrap');onp&&onp.remove();detail=details(u,Object.assign({},options,{manage:options.manage?root._manage:null,enriched:function(){root._refresh();}}));if(detail.childElementCount)body.appendChild(detail);var np=detail.querySelector('.mp-profile-np'),hdx=body.querySelector(':scope>.mp-pb-hd');if(np&&hdx){var npw=el('div','mp-profile-details mp-profile-np-wrap');npw.appendChild(np);body.insertBefore(npw,body.querySelector(':scope>.mp-pb-pow')||hdx.nextSibling);}if(!detail.childElementCount)detail.remove();scroll.appendChild(body);
        }
      }
      size(!quiet);
      if(contentObserver){contentObserver.disconnect();var content=root.querySelector('.mp-profile-bar-scroll>*');if(content)contentObserver.observe(content);}
      var focus=root.querySelector(next==='compact'?'.mp-profile-summary-open':'.mp-profile-bar-head button');focus&&focus.focus({preventScroll:true});
      if(!quiet&&!reduced()&&root.animate){root.getAnimations().forEach(function(a){a.cancel();});var frames=[{opacity:0,transform:'translateY(6px) scale(.985)'},{opacity:1,transform:'none'}];if(entering&&reveal&&!reveal.chat){
        // Keep the header at the growing edge instead of revealing the footer first.
        root.animate([{opacity:0},{opacity:0,offset:.18},{opacity:1,offset:.75},{opacity:1}],{duration:420,fill:'backwards',easing:MP_EASE});
      }else if(entering)root.animate(frames,{duration:280,delay:0,fill:'backwards',easing:MP_EASE});else [].forEach.call(root.children,function(child){if(child!==backdrop)child.animate(frames,{duration:260,delay:0,fill:'backwards',easing:MP_EASE});});}
    }
    root._edit=function(){options.edit(function(editor){render('edit',editor);},function(){render('full');});};
    root._manage=function(){if(options.manage)render('manage',options.manage());};
    root._refresh=function(){
      if(sub(phase))return;
      if(reveal?.chat){refreshAfterReveal=true;return;}
      render(phase);
    };
    /* Generic sub-page (Powers, Stars): the profile morphs into it; Back returns to the profile. */
    root._page=function(title,page){pageTitle=title;render('page',page);};
    root._back=goBack;
    root._dismiss=options.close;
    root.addEventListener('toggle',function(){
      if(phase!=='edit')size(true);
      else if(!contentObserver)size(false);
    },true);
    function outside(e){if(e.target.closest('.avatar-options-overlay,.rc-back,.chat-alert-backdrop'))return;if(!sub(phase)&&!bar.contains(e.target)&&!options.anchor.contains(e.target))options.close();}
    function key(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();goBack();}}
    function navigate(){options.close();}
    function resize(){size(false);}
    function onClaim(ev){if(closed)return;if(ev.detail&&ev.detail.owner&&ev.detail.owner!=='profile')root._close(true);}
    root._close=function(fast){
      if(closed){if(fast&&bar._mpCommitExit)bar._mpCommitExit();return;}
      var closingRect=origin&&bar.getBoundingClientRect(),startClip=origin&&getComputedStyle(bar).clipPath;
      clearTimeout(entryTimer);clearTimeout(revealTimer);fades.forEach(function(a){a.cancel();});root.getAnimations().forEach(function(a){a.cancel();});var closingHeight=visibleHeight();closed=true;if(animation)animation.cancel();
      document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',key,true);window.removeEventListener('hashchange',navigate);window.removeEventListener('popstate',navigate);window.removeEventListener('resize',resize);window.visualViewport&&visualViewport.removeEventListener('resize',resize);document.removeEventListener('mp-topbar-claim',onClaim);
      observer.disconnect();if(contentObserver)contentObserver.disconnect();
      var restored=false;
      function restore(preserve){
        if(restored)return;restored=true;bar._mpCommitExit=null;
        if(bar._profileExit){var exit=bar._profileExit;bar._profileExit=null;exit.cancel();}
        if(preserve!==true)root.remove();restoreStyles();bar.classList.remove('is-profile-bar','is-profile-expanded','is-profile-entering','is-profile-leaving');if(style===null)bar.removeAttribute('style');else bar.setAttribute('style',style);
        previous.forEach(function(s){s.el.inert=s.inert;if(s.hidden===null)s.el.removeAttribute('aria-hidden');else s.el.setAttribute('aria-hidden',s.hidden);});
      }
      function refocus(){if(options.anchor.isConnected)options.anchor.focus&&options.anchor.focus({preventScroll:true});}
      if(origin&&!fast&&!reduced()){
        bar.style.height=closingRect.height+'px';
        bar._mpCommitExit=restore;
        if(collapseToShelf(bar,root,origin,closingRect,startClip,restore,function(normal){
          if(normal&&(!document.activeElement||document.activeElement===document.body))refocus();
        }))return;
      }
      if(chatBar&&directChatProfile&&!fast&&!reduced()&&bar.animate&&closingHeight>baseHeight+1){
        // Collapse cleanly back into the centered header avatar circle.
        bar.classList.add('is-profile-leaving');
        bar.classList.remove('is-profile-entering');
        root.style.pointerEvents='none';
        bar.style.height=closingHeight+'px';
        var closeBarRect=bar.getBoundingClientRect();
        var endClip=savedAvatarRect?avatarClip(closeBarRect,savedAvatarRect):('inset(-12px -16px '+(closingHeight-baseHeight)+'px -16px round '+pillR(baseHeight)+')');
        var exitClip=bar.animate([
          {clipPath:'inset(-10px -12px -12px -12px round 28px)'},
          {clipPath:endClip}
        ],{duration:330,easing:MP_EASE,fill:'forwards'});
        if(root.animate){
          if(savedAvatarRect&&closeBarRect.width&&closeBarRect.height){
            var cox=savedAvatarRect.left+savedAvatarRect.width/2-closeBarRect.left;
            var coy=savedAvatarRect.top+savedAvatarRect.height/2-closeBarRect.top;
            root.style.transformOrigin=cox+'px '+coy+'px';
          }
          root.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.86)'}],{duration:240,easing:MP_EASE,fill:'forwards'});
        }
        bar._profileExit=exitClip;
        var exitDone=false;
        var finishExit=function(){
          if(exitDone)return;exitDone=true;
          try{exitClip.cancel()}catch(e){}
          restore();
          previous.forEach(function(s){if(s.el.animate)s.el.animate([{opacity:0},{opacity:1}],{duration:190,easing:'ease-out'});});
        };
        bar._mpCommitExit=finishExit;
        exitClip.finished.then(finishExit,finishExit);
        setTimeout(finishExit,420);
        refocus();
        return;
      }
      restore();
      if(!fast&&!reduced()&&bar.animate){var backH=chatBar?baseHeight:pillH();bar._profileExit=bar.animate([{height:closingHeight+'px',borderRadius:closingHeight>backH?'28px':pillR(backH)},{height:backH+'px',borderRadius:pillR(backH)}],{duration:380,easing:MP_EASE});previous.forEach(function(s){s.el.animate&&s.el.animate([{opacity:0},{opacity:1}],{duration:260});});}
      if(!fast)refocus();
    };
    var observer=new MutationObserver(function(){if(!bar.isConnected)options.close(true);});observer.observe(document.body,{childList:true,subtree:true});
    if(window.ResizeObserver)contentObserver=new ResizeObserver(function(){var content=root.querySelector('.mp-profile-bar-scroll>*');if(content&&(Math.abs(content.offsetWidth-contentSize.w)>.5||Math.abs(content.offsetHeight-contentSize.h)>.5))size(phase!=='edit',true);});
    // Defer the outside listener so the opening avatar tap is never treated as dismissal.
    setTimeout(function(){if(!closed)document.addEventListener('pointerdown',outside,true);},0);
    document.addEventListener('mp-topbar-claim',onClaim);
    document.addEventListener('keydown',key,true);window.addEventListener('hashchange',navigate);window.addEventListener('popstate',navigate);window.addEventListener('resize',resize);window.visualViewport&&visualViewport.addEventListener('resize',resize);
    render(directChatProfile||hint&&hint.phase==='full'?'full':'compact');
    // The full Chat profile grows from the info pill. A second avatar flight
    // hides just the photo, separating it from the equipped hat and ring.
    if(!ownDockOpen&&!directChatProfile)flyAvatar(options.anchor,root);
    if(!ownDockOpen&&!reduced()){previous.forEach(function(s){if(s.el.animate)fades.push(s.el.animate([{opacity:hint?0:s.opacity},{opacity:0}],{duration:180,fill:'forwards',easing:'ease-out'}));});entryTimer=setTimeout(function(){bar.classList.remove('is-profile-entering');restoreStyles();fades.forEach(function(a){a.cancel();});fades=[];},400);}
    entering=false;
    (root.querySelector('.mp-profile-summary-open')||root.querySelector('.mp-profile-bar-head button')||root).focus({preventScroll:true});
  }
  function editor(container, user, options) {
    var root=section('Listening'),draft={listening:user.listening?Object.assign({},user.listening):null},status=el('p','mp-profile-edit-status'),saving=false,loading=false,epoch=0,timer,controller;
    root.classList.add('mp-profile-editor');root.id='mp-profile-editor-'+(++seq);status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    var label=el('label','mp-profile-field','Song link'),input=el('input');input.type='url';input.inputMode='url';input.autocomplete='off';input.maxLength=600;input.placeholder='Apple Music, Spotify or SoundCloud URL';input.value=draft.listening&&draft.listening.url||'';label.appendChild(input);root.appendChild(label);
    var hint=el('p','mp-settings-hint','Paste a track link to fill in the song and artist.'),picked=el('div','mp-profile-picked');root.appendChild(hint);root.appendChild(picked);
    function paint(){picked.replaceChildren();if(!draft.listening)return;var text=el('div','mp-profile-picked-copy');text.appendChild(el('strong','',draft.listening.title));text.appendChild(el('span','',draft.listening.artist));picked.appendChild(text);picked.appendChild(button('Remove song',function(){epoch++;if(controller)controller.abort();clearTimeout(timer);loading=false;draft.listening=null;input.value='';save.disabled=saving;status.textContent='Save to remove the song.';paint();}));}
    async function resolve(){var value=input.value.trim(),version=++epoch;if(controller)controller.abort();if(!value){draft.listening=null;loading=false;save.disabled=saving;status.textContent='';paint();return;}if(!songUrl(value)){loading=false;save.disabled=true;status.textContent='Paste an Apple Music, Spotify or SoundCloud track link.';return;}
      loading=true;save.disabled=true;controller=new AbortController();var current=controller,deadline=setTimeout(function(){current.abort();},23000);status.textContent='Reading song details…';
      try{var response=await options.resolve(value,controller.signal);if(version!==epoch||!root.isConnected)return;var song=response.listening||response;if(!song.title||!song.artist||!songUrl(song.url))throw Error('Song details unavailable. Try another track link.');draft.listening={title:song.title,artist:song.artist,url:song.url,art:artUrl(song.art),artistArt:artUrl(song.artistArt),explicit:typeof song.explicit==='boolean'?song.explicit:null,provider:song.provider||null};input.value=song.url;status.textContent='Song ready. Save profile details to show it.';loading=false;save.disabled=saving;paint();}
      catch(e){if(version===epoch&&root.isConnected){loading=false;save.disabled=true;status.textContent=e.name==='AbortError'?'Lookup timed out. Paste the link again to retry.':e.message||'Could not read this song. Try again.';}}
      finally{clearTimeout(deadline);}
    }
    input.addEventListener('input',function(){epoch++;if(controller)controller.abort();clearTimeout(timer);loading=true;save.disabled=true;status.textContent='';timer=setTimeout(resolve,500);});
    input.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);resolve();}});
    var save=button('Save profile details',async function(){if(saving||loading)return;saving=true;save.disabled=true;status.textContent='Saving…';try{var r=await options.api('/api/profile',{method:'POST',body:{listening:draft.listening}});if(!r||!r.ok||!r.user)throw Error(r&&r.error||'Could not save profile.');options.saved(r.user);status.textContent='Profile details saved.';}catch(e){status.textContent=e.message||'Could not save profile.';}finally{saving=false;if(root.isConnected)save.disabled=loading;}});root.appendChild(save);root.appendChild(status);paint();container.appendChild(root);
    var observer=new MutationObserver(function(){if(!root.isConnected){epoch++;clearTimeout(timer);if(controller)controller.abort();observer.disconnect();}});observer.observe(document.body,{childList:true,subtree:true});return root;
  }
  /* Edit inside the current settings morph, retaining its draft and scroll position. */
  function cropAvatar(container, file, save, fail) {
    var url=URL.createObjectURL(file), image=new Image(), disposed=false;
    image.onerror=function(){URL.revokeObjectURL(url);fail("Couldn't read that image.");};
    image.onload=function(){
      if(!container.isConnected){URL.revokeObjectURL(url);return;}
      var children=Array.from(container.children).map(function(n){var display=n.style.display;n.style.display='none';return [n,display];});
      var oldBack=container._back, root=el('section','mp-avatar-crop');
      root.dataset.noswipe='';
      var frame=el('div','mp-avatar-frame'), preview=image, actions=el('div','mp-avatar-actions'), status=el('p','mp-profile-edit-status');
      var head=el('header','mp-avatar-crop-head'), title=el('h2','','Adjust'), zoom=el('div','mp-avatar-zoom'), range=el('input','mp-crop-range');
      title.id='mp-avatar-adjust-'+(++seq);root.setAttribute('aria-labelledby',title.id);status.setAttribute('role','status');
      range.type='range';range.min=1;range.max=4;range.step=.01;range.value=1;range.setAttribute('aria-label','Zoom photo');
      preview.alt='Avatar crop preview';preview.draggable=false;frame.appendChild(preview);frame.tabIndex=0;frame.setAttribute('aria-label','Drag or use arrow keys to position your avatar, pinch or press plus and minus to zoom');

      var scale=1,x=0,y=0,points=new Map(),base=Math.min(image.naturalWidth,image.naturalHeight),gesture=null;
      function paint(){range.value=scale;var side=frame.clientWidth||240,w=image.naturalWidth/base*side*scale,h=image.naturalHeight/base*side*scale;x=Math.max(-(w-side)/2,Math.min((w-side)/2,x));y=Math.max(-(h-side)/2,Math.min((h-side)/2,y));preview.style.width=w+'px';preview.style.height=h+'px';preview.style.transform='translate('+x+'px,'+y+'px)';}
      function snapshot(){var a=Array.from(points.values());gesture={x:x,y:y,scale:scale,cx:a.reduce(function(n,p){return n+p.x;},0)/a.length,cy:a.reduce(function(n,p){return n+p.y;},0)/a.length,d:a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0};}
      frame.addEventListener('pointerdown',function(e){if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();try{frame.setPointerCapture(e.pointerId);}catch(err){}points.set(e.pointerId,{x:e.clientX,y:e.clientY});snapshot();});
      frame.addEventListener('pointermove',function(e){if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});var a=Array.from(points.values());if(a.length===2&&gesture.d){scale=Math.max(1,Math.min(4,gesture.scale*Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)/gesture.d));}x=gesture.x+a.reduce(function(n,p){return n+p.x;},0)/a.length-gesture.cx;y=gesture.y+a.reduce(function(n,p){return n+p.y;},0)/a.length-gesture.cy;paint();});
      function end(e){points.delete(e.pointerId);if(points.size)snapshot();else gesture=null;}
      frame.addEventListener('pointerup',end);frame.addEventListener('pointercancel',end);
      frame.addEventListener('keydown',function(e){var step=e.shiftKey?24:8;if(e.key==='ArrowLeft')x-=step;else if(e.key==='ArrowRight')x+=step;else if(e.key==='ArrowUp')y-=step;else if(e.key==='ArrowDown')y+=step;else if(['+','=','-'].includes(e.key))magnify(scale+(e.key==='-'?-.25:.25));else return;e.preventDefault();paint();});
      function magnify(value){var next=Math.max(1,Math.min(4,value));x*=next/scale;y*=next/scale;scale=next;paint();}
      frame.addEventListener('wheel',function(e){e.preventDefault();magnify(scale*Math.exp(-e.deltaY*.002));},{passive:false});
      frame.addEventListener('dblclick',function(){magnify(scale>1?1:2);});
      function restore(){if(disposed)return;disposed=true;observer.disconnect();resize.disconnect();URL.revokeObjectURL(url);container._back=oldBack;root.remove();children.forEach(function(n){n[0].style.display=n[1];});}
      container._back=function(){restore();return true;};
      function iconButton(label,run,cls,path){var b=button(label,run,cls);b.setAttribute('aria-label',label);b.innerHTML=svg(path);return b;}
      head.append(title,iconButton('Reset',function(){scale=1;x=y=0;paint();},'mp-avatar-crop-reset','M4 10a8 8 0 1 1 1 6M4 4v6h6'));
      zoom.append(iconButton('Zoom out',function(){magnify(scale-.25);},'mp-avatar-zoom-step','M6 12h12'),range,
        iconButton('Zoom in',function(){magnify(scale+.25);},'mp-avatar-zoom-step','M6 12h12M12 6v12'));
      actions.appendChild(iconButton('Cancel',restore,'mp-avatar-crop-cancel','M6 6l12 12M18 6L6 18'));
      actions.appendChild(button('Use photo',function(){try{var side=frame.clientWidth||240,source=base/scale,canvas=document.createElement('canvas');canvas.width=canvas.height=256;canvas.getContext('2d').drawImage(image,(image.naturalWidth-source)/2-x/side*source,(image.naturalHeight-source)/2-y/side*source,source,source,0,0,256,256);var data=canvas.toDataURL('image/jpeg',.85);restore();save(data);}catch(e){status.textContent="Couldn't crop that photo. Try another image.";}},'mp-avatar-crop-use'));
      range.addEventListener('input',function(){magnify(Number(range.value));});root.append(head,frame,zoom,actions,status);container.appendChild(root);
      var resize=new ResizeObserver(function(){paint();});resize.observe(frame);
      var observer=new MutationObserver(function(){if(!root.isConnected)restore();});observer.observe(document.body,{childList:true,subtree:true});paint();
    };
    image.src=url;
  }
  window.MPProfiles={cropAvatar:cropAvatar,songUrl:songUrl,topBar:topBar,chatHead:chatHead,openBar:openBar,openSheet:openSheet,morphFrom:morphFrom,closeBar:closeBar,editor:editor,badgePicker:badgePicker,management:management,settings:settings};
})();
