/* Profiles, follows and the shared Notifications/Activity stack. */
/* Follow -> Following (dc, Dec 3): the old word lifts away, the new one rises in with a check, the pill eases to its
   new width and colour. Used by every Follow button (profiles, Globe). instant: set without the animation. */
window.MPFollowSwap=function(btn,on,instant){
  var label=on?'Following':'Follow';if(btn.dataset.fsLabel===label&&btn.querySelector('.fs-new'))return;
  var w0=btn.getBoundingClientRect().width,old=(btn.querySelector('.fs-new')||btn).textContent.trim();
  btn.dataset.fsLabel=label;btn.classList.toggle('is-on',on);btn.setAttribute('aria-pressed',String(on));
  var ck=on?'<svg class="fs-ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7"/></svg>':'';
  btn.innerHTML='<span class="fs-new">'+ck+label+'</span>';
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(instant||reduce||!btn.animate||!w0||old===label)return;
  var w1=btn.getBoundingClientRect().width,E='cubic-bezier(.32,.72,0,1)',ghost=document.createElement('span');ghost.className='fs-old';ghost.textContent=old;btn.appendChild(ghost);
  btn.classList.add('fs-run');
  var a=btn.animate([{width:w0+'px'},{width:w1+'px'}],{duration:420,easing:'cubic-bezier(.3,1.25,.4,1)'});a.onfinish=a.oncancel=function(){btn.classList.remove('fs-run');};
  ghost.animate([{transform:'none',opacity:1,filter:'blur(0)'},{transform:'translateY(-80%)',opacity:0,filter:'blur(3px)'}],{duration:240,easing:E,fill:'forwards'}).onfinish=function(){ghost.remove();};
  btn.querySelector('.fs-new').animate([{transform:'translateY(80%)',opacity:0,filter:'blur(3px)'},{transform:'none',opacity:1,filter:'blur(0)'}],{duration:340,delay:70,easing:E,fill:'backwards'});
  var p=btn.querySelector('.fs-ck path');if(p)p.animate([{strokeDasharray:'22',strokeDashoffset:'22'},{strokeDasharray:'22',strokeDashoffset:'0'}],{duration:320,delay:200,easing:E,fill:'backwards'});
};
(function(){'use strict';
  var ACT='M3 12h4l3-8 4 16 3-8h4',BELL='M9 20a3 3 0 0 0 6 0M5 17h14c-2-2-2-3-2-7a5 5 0 0 0-10 0c0 4 0 5-2 7',labelId=0,mode='notifications',picker=null,gesture=null,suppressStack=0,currentMenu=null,currentProfile=null;
  try{mode=localStorage.getItem('mp_notice_mode')==='activity'?'activity':'notifications';}catch(_){}
  function svg(path){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';}
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
  function me(){return window.MPChat&&MPChat.getMe&&MPChat.getMe();}
  function api(path,options){return MPChat.api(path,options).then(function(r){if(!r||!r.ok)throw Error(r&&r.error||'Couldn’t load this. Try again.');return r;});}
  function button(label,fn,cls){var b=el('button',cls,label);b.type='button';b.addEventListener('click',function(e){e.stopPropagation();fn(b);});return b;}
  function message(root,text,retry){root.replaceChildren(el('p','mp-social-empty',text));if(retry)root.appendChild(button('Try again',retry,'mp-social-retry'));}
  function label(bell,count){var n=count===undefined?Number(bell.getAttribute("data-notice-unread"))||0:count;bell.setAttribute("aria-label",(mode==="activity"?"Activity":"Notifications")+(n>0?", "+n+" unread "+(n===1?"notification":"notifications"):""));}
  function noticeArt(kind){return window.MPGlassIcon?.(kind==='activity'?'clock':'bell')||svg(kind==='activity'?ACT:BELL);}
  const dockGlyphs={"notifications":"<svg class=\"mp-hq-icon\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M15.5 18C15.5 19.933 13.933 21.5 12 21.5C10.067 21.5 8.5 19.933 8.5 18\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M19.2311 18H4.76887C3.79195 18 3 17.208 3 16.2311C3 15.762 3.18636 15.3121 3.51809 14.9803L4.12132 14.3771C4.68393 13.8145 5 13.0514 5 12.2558V9.5C5 5.63401 8.13401 2.5 12 2.5C15.866 2.5 19 5.634 19 9.5V12.2558C19 13.0514 19.3161 13.8145 19.8787 14.3771L20.4819 14.9803C20.8136 15.3121 21 15.762 21 16.2311C21 17.208 20.208 18 19.2311 18Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/></svg>","activity":"<svg class=\"mp-hq-icon\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M12 21C7.75736 21 5.63604 21 4.31802 19.682C3 18.364 3 16.2426 3 12C3 7.75736 3 5.63604 4.31802 4.31802C5.63604 3 7.75736 3 12 3C16.2426 3 18.364 3 19.682 4.31802C21 5.63604 21 7.75736 21 12C21 16.2426 21 18.364 19.682 19.682C18.364 21 16.2426 21 12 21Z\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/><path d=\"M7 14L9 12C9.40894 11.5911 9.61341 11.3866 9.83398 11.2773C10.2536 11.0693 10.7464 11.0693 11.166 11.2773C11.3866 11.3866 11.5911 11.5911 12 12L12 12C12.4089 12.4089 12.6134 12.6134 12.834 12.7227C13.2536 12.9307 13.7464 12.9307 14.166 12.7227C14.3866 12.6134 14.5911 12.4089 15 12L17 10\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"/></svg>"};
  function dockArt(kind){return dockGlyphs[kind]||dockGlyphs.notifications;}
  function paint(bell){var face=bell.querySelector('.mp-stack-face'),peek=bell.querySelector('.mp-stack-peek');if(!face)return;var art=bell.id==='mp-dock-bell'?dockArt:noticeArt;face.innerHTML=art(mode);peek.innerHTML=art(mode==='activity'?'notifications':'activity');bell.dataset.noticeMode=mode;bell.title=(mode==='activity'?'Activity':'Notifications')+' · Swipe any way to switch · Hold 2 seconds to mark notifications seen';label(bell);}
  function wire(){document.querySelectorAll('#chat-bell,#forum-bell,#mp-dock-bell').forEach(function(bell){if(bell.dataset.socialStack)return;bell.dataset.socialStack='1';bell.setAttribute('data-ph-bell','1');bell.classList.add('mp-notice-stack');var old=bell.querySelector('svg');if(old)old.remove();var face=el('span','mp-stack-face'),peek=el('span','mp-stack-peek');peek.setAttribute('aria-hidden','true');bell.prepend(face);bell.appendChild(peek);bell.setAttribute('aria-haspopup','menu');bell.setAttribute('aria-expanded','false');bell.setAttribute('aria-keyshortcuts','ArrowDown');paint(bell);});}
  var wireFrame=0;new MutationObserver(function(records){if(currentProfile&&!currentProfile.root.isConnected){currentProfile.controller.abort();currentProfile=null;}if(records.some(function(r){return [].some.call(r.addedNodes,function(n){return n.nodeType===1&&(n.matches('#chat-bell,#forum-bell,#mp-dock-bell')||n.querySelector('#chat-bell,#forum-bell,#mp-dock-bell'));});})&&!wireFrame)wireFrame=requestAnimationFrame(function(){wireFrame=0;wire();});}).observe(document.body,{childList:true,subtree:true});wire();
  // The sprite is deferred, while the pre-rendered dock is wired during parsing.
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){
    document.querySelectorAll('[data-social-stack]').forEach(paint);
  },{once:true});
  function closePicker(focus){if(!picker)return;var p=picker;picker=null;p.root.remove();p.bell.setAttribute('aria-expanded','false');if(focus&&p.bell.isConnected)p.bell.focus({preventScroll:true});}
  function openSelected(){if(mode==='activity')openActivity();else if(window.MPForum)MPForum.showNotifications();}
  /* Flick (per dc): the front card follows the finger; past the threshold it keeps flying the way it was thrown and
     fades while the back card comes forward; a short drag springs back. */
  function dragPose(dx,dy){var h=Math.abs(dx)>=Math.abs(dy),m=h?dx:dy,c=Math.max(-46,Math.min(46,m));return h?'translate('+c*.7+'px,'+(-Math.abs(c)*.12)+'px) rotate('+c*.42+'deg)':'translate('+(c*.12)+'px,'+c*.7+'px) rotate('+c*.3+'deg)';}
  function dragCard(bell,dx,dy){bell.classList.add('is-flicking');clearTimeout(bell._flk);var f=bell.querySelector('.mp-stack-face'),pk=bell.querySelector('.mp-stack-peek');if(!f)return;var k=Math.min(1,Math.max(Math.abs(dx),Math.abs(dy))/24);f.style.transition='none';f.style.transform=dragPose(dx,dy);if(pk){pk.style.animation='none';pk.style.transform='translate('+(-4+4*k)+'px,'+(-5+5*k)+'px) rotate('+(-9+9*k)+'deg) scale('+(1+.04*k)+')';}}
  function resetCard(bell){clearTimeout(bell._flk);bell._flk=setTimeout(function(){bell.classList.remove('is-flicking');},420);var f=bell.querySelector('.mp-stack-face'),pk=bell.querySelector('.mp-stack-peek');f&&(f.style.transform='',f.style.transition='');pk&&(pk.style.transform='',pk.style.animation='');}
  function springBack(bell){var f=bell.querySelector('.mp-stack-face'),pk=bell.querySelector('.mp-stack-peek');var stackFrom=bell.style.transform,stackOp=bell.style.opacity;bell.style.transition='';bell.style.transform='';bell.style.opacity='';if(stackFrom&&stackFrom!=='none'&&bell.animate)bell.animate([{transform:stackFrom,opacity:stackOp||1},{transform:'none',opacity:1}],{duration:360,easing:'cubic-bezier(.3,1.5,.5,1)'});if(!f){resetCard(bell);return;}var from=f.style.transform,pf=pk&&pk.style.transform;resetCard(bell);if(from&&f.animate)f.animate([{transform:from},{transform:'none'}],{duration:360,easing:'cubic-bezier(.3,1.5,.5,1)'});if(pf&&pk&&pk.animate)pk.animate([{transform:pf},{transform:'translate(-4px,-5px) rotate(-9deg)'}],{duration:360,easing:'cubic-bezier(.3,1.5,.5,1)'});}
  function flickOut(bell,dx,dy,motion){var h=Math.abs(dx)>=Math.abs(dy),dir=(h?dx:dy)>0?1:-1,f=bell.querySelector('.mp-stack-face'),from=f&&f.style.transform||'none',clone=null;
    if(motion&&f){clone=f.cloneNode(true);clone.classList.add('mp-stack-fly');clone.style.transform=from;bell.appendChild(clone);}
    resetCard(bell);choose(mode==='activity'?'notifications':'activity',false);
    if(!motion)return;
    if(clone)clone.animate([{transform:from,opacity:1},{transform:h?'translate('+dir*58+'px,-14px) rotate('+dir*38+'deg) scale(.82)':'translate('+dir*10+'px,'+dir*52+'px) rotate('+dir*22+'deg) scale(.82)',opacity:0}],{duration:280,easing:'cubic-bezier(.3,.6,.5,1)',fill:'forwards'}).onfinish=function(){clone.remove();};
    document.querySelectorAll('[data-social-stack]').forEach(function(b){var nf=b.querySelector('.mp-stack-face'),np=b.querySelector('.mp-stack-peek');
      nf&&nf.animate([{transform:'translate(-4px,-5px) rotate(-9deg) scale(.94)',filter:'brightness(.88)'},{transform:'scale(1.05)',offset:.65},{transform:'none',filter:'none'}],{duration:380,easing:'cubic-bezier(.2,.8,.2,1)'});
      np&&np.animate([{opacity:0,transform:'scale(.82)'},{opacity:1,transform:'translate(-4px,-5px) rotate(-9deg)'}],{duration:340,delay:120,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'});});}
  function choose(next,open){mode=next;try{localStorage.setItem('mp_notice_mode',mode);}catch(_){}closePicker();document.querySelectorAll('[data-social-stack]').forEach(paint);if(open!==false)openSelected();}
  function markAll() {
    var forum=window.MPForum;
    if(!forum||typeof forum.markNotificationsSeen!=='function')return;
    forum.markNotificationsSeen().then(function(ok){
      if(ok&&window.haptic)haptic(10);
      if(window.mpHide&&mpHide.toast&&me())mpHide.toast(ok?'All notifications marked as seen.':'Couldn’t mark notifications as seen.');
    });
  }
  function showPicker(bell,keyboard){
    closePicker();
    var root=el('div','mp-notice-picker');root.setAttribute('role','menu');root.setAttribute('aria-label','Choose notifications or activity');
    ['notifications','activity'].forEach(function(id){
      var b=button('',function(){choose(id);},'mp-notice-choice');b.dataset.noticeChoice=id;b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(mode===id));
      b.innerHTML=noticeArt(id);b.appendChild(el('span','',id==='activity'?'Activity':'Notifications'));root.appendChild(b);
    });
    {
      var read=button('',function(){closePicker(true);markAll();},'mp-notice-choice');read.setAttribute('role','menuitem');
      read.innerHTML=svg('M5 12l4 4L19 6');read.appendChild(el('span','','Mark all seen'));root.appendChild(read);
    }
    document.body.appendChild(root);var pos=bell.getBoundingClientRect();
    root.style.left=Math.max(8,Math.min(innerWidth-188,pos.right-176))+'px';var up=pos.top>innerHeight/2;
    root.classList.toggle('is-up',up);root.style.top=(up?Math.max(8,pos.top-root.offsetHeight-10):Math.min(innerHeight-root.offsetHeight-8,pos.bottom+10))+'px';
    picker={root:root,bell:bell};bell.setAttribute('aria-expanded','true');if(keyboard)root.firstElementChild.focus();
  }
  function bellAt(target){return target&&target.closest&&target.closest('[data-social-stack]');}
  function cancelHold(){if(gesture){clearTimeout(gesture.timer);gesture.timer=0;}}
  function held(state){
    if(gesture!==state||state.moved||state.held||!state.account||me()?.username!==state.account||
       document.hidden||!state.bell.isConnected||!state.bell.getClientRects().length)return false;
    state.held=true;cancelHold();closePicker();markAll();return true;
  }
  function begin(target,point,kind,id){
    var bell=bellAt(target);
    if(picker&&!picker.root.contains(target)&&!bell)closePicker();
    if(!bell)return false;
    cancelHold();suppressStack=0;
    var state=gesture={bell:bell,kind:kind,id:id,account:me()?.username,x:point.clientX,y:point.clientY,
      dx:0,dy:0,held:false,moved:false,timer:0,start:performance.now()};
    if(state.account)state.timer=setTimeout(function(){held(state);},2001);
    return true;
  }
  function move(point){
    if(!gesture||gesture.held)return;
    var dx=point.clientX-gesture.x,dy=point.clientY-gesture.y;
    gesture.dx=dx;gesture.dy=dy;
    if(gesture.moved||Math.hypot(dx,dy)>12){
      cancelHold();gesture.moved=true;dragCard(gesture.bell,dx,dy);
    }
  }
  function clearGesture(){
    if(!gesture)return;
    cancelHold();if(gesture.moved)springBack(gesture.bell);gesture=null;
  }
  function dockNoticeTap(bell){if(bell.id==='mp-dock-bell')bell.dispatchEvent(new Event('mp-mini-activate',{bubbles:true}));}
  function end(point){
    var state=gesture;if(!state)return;
    if(point)move(point);
    if(!state.moved&&!state.held&&performance.now()-state.start>2000)held(state);
    cancelHold();gesture=null;
    if(state.held){suppressStack=Date.now()+700;return;}
    if(state.moved){
      suppressStack=Date.now()+600;
      if(Math.max(Math.abs(state.dx),Math.abs(state.dy))<24)springBack(state.bell);
      else{
        flickOut(state.bell,state.dx,state.dy,!matchMedia('(prefers-reduced-motion: reduce)').matches);
        window.haptic&&haptic(10);
      }
    }else if(state.kind==='touch'){
      suppressStack=Date.now()+650;
      dockNoticeTap(state.bell);closePicker();openSelected();
    }
  }
  function changed(list,id){return Array.from(list||[]).find(function(t){return t.identifier===id;});}
  // Touch Events keep the gesture alive on iOS even when its Pointer Events
  // yield to the system's long-press recognizer. The stack owns only its own touches.
  document.addEventListener('touchstart',function(e){
    if(e.touches.length!==1){if(gesture&&gesture.kind==='touch')clearGesture();return;}
    var t=e.changedTouches[0];
    if(t&&begin(e.target,t,'touch',t.identifier)&&e.cancelable)e.preventDefault();
  },{capture:true,passive:false});
  document.addEventListener('touchmove',function(e){
    if(!gesture||gesture.kind!=='touch')return;
    var t=changed(e.changedTouches,gesture.id);if(!t)return;
    if(e.cancelable)e.preventDefault();move(t);
  },{capture:true,passive:false});
  document.addEventListener('touchend',function(e){
    if(!gesture||gesture.kind!=='touch')return;
    var t=changed(e.changedTouches,gesture.id);if(!t)return;
    if(e.cancelable)e.preventDefault();end(t);
  },{capture:true,passive:false});
  document.addEventListener('touchcancel',function(e){
    if(gesture&&gesture.kind==='touch'&&changed(e.changedTouches,gesture.id))clearGesture();
  },true);
  document.addEventListener('pointerdown',function(e){
    if(e.pointerType==='touch'||e.button>0||e.isPrimary===false)return;
    begin(e.target,e,'pointer',e.pointerId);
  },true);
  document.addEventListener('pointermove',function(e){
    if(!gesture||gesture.kind!=='pointer'||gesture.id!==e.pointerId)return;
    move(e);if(gesture.moved&&e.cancelable)e.preventDefault();
  },{capture:true,passive:false});
  document.addEventListener('pointerup',function(e){
    if(gesture&&gesture.kind==='pointer'&&gesture.id===e.pointerId)end(e);
  },true);
  document.addEventListener('pointercancel',function(e){
    if(gesture&&gesture.kind==='pointer'&&gesture.id===e.pointerId)clearGesture();
  },true);
  document.addEventListener('click',function(e){
    var bell=bellAt(e.target);if(!bell)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(Date.now()<suppressStack){suppressStack=0;return;}
    dockNoticeTap(bell);closePicker();openSelected();
  },true);
  document.addEventListener('contextmenu',function(e){var bell=e.target.closest&&e.target.closest('[data-social-stack]');if(bell)e.preventDefault();});
  document.addEventListener('keydown',function(e){var bell=e.target.closest&&e.target.closest('[data-social-stack]');if(bell&&e.key==='ArrowDown'){e.preventDefault();showPicker(bell,true);}else if(picker&&e.key==='Escape'){e.preventDefault();e.stopPropagation();closePicker(true);}else if(picker&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();var choices=[].slice.call(picker.root.children),i=choices.indexOf(document.activeElement);choices[(i+(e.key==='ArrowDown'?1:choices.length-1))%choices.length].focus();}},true);
  window.addEventListener('hashchange',function(){clearGesture();closePicker();});window.addEventListener('blur',clearGesture);
  window.addEventListener('resize',function(){closePicker();});window.addEventListener('scroll',function(){if(picker)closePicker();},{capture:true,passive:true});
  document.addEventListener('mp-auth',function(){if(gesture&&gesture.account!==me()?.username)clearGesture();});document.addEventListener('visibilitychange',function(){if(document.hidden){clearGesture();closePicker();}});
  function userRow(user){var row=button('',function(){window.MPChat.openUserSheet(user.username,null);},'mp-social-user');var avatar=MPChat.avatarNode(user.username,user.avatar,'sm',user.hasAvatarImg?user.avatarV:undefined);row.appendChild(avatar);row.appendChild(el('strong','',user.username));row.appendChild(el('span','mp-social-row-arrow','›'));return row;}
  function lists(username,tab,root,resize,signal){var cursor=null,busy=false,list=el('div','mp-social-users');root.replaceChildren(list);var more=button('Load more',function(){load(true);},'mp-social-more');
    function load(append){if(busy)return;busy=true;more.disabled=true;if(!append)message(list,'Loading…');api('/api/social?user='+encodeURIComponent(username)+'&tab='+tab+(cursor?'&cursor='+encodeURIComponent(cursor):''),{signal:signal}).then(function(r){if(!root.isConnected)return;if(!append)list.replaceChildren();(r.users||[]).forEach(function(u){list.appendChild(userRow(u));});if(!list.childElementCount)message(list,tab==='followers'?'No followers yet':'Not following anyone yet');cursor=r.nextCursor||null;more.remove();if(cursor){more.textContent='Load more';root.appendChild(more);}resize();}).catch(function(e){if(root.isConnected&&e.name!=='AbortError'){if(append){more.textContent='Try again';more.title=e.message;root.appendChild(more);}else message(list,e.message,function(){load(false);});resize();}}).finally(function(){busy=false;more.disabled=false;});}load(false);}
  function listTitle(username,tab){return username+'’s '+(tab==='followers'?'Followers':'Following');}
  function socialTitle(root,title){var head=root.querySelector('.mp-profile-bar-head strong');if(head){head.textContent=title;head.classList.add('mp-social-heading');}root.setAttribute('aria-label',title);}
  function showList(username,tab,profile){var root=el('div','mp-social-list-page');if(profile&&profile._page){profile._page(listTitle(username,tab),root);var bar=root.closest('.mp-profile-bar');if(bar)socialTitle(bar,listTitle(username,tab));lists(username,tab,root,function(){},undefined);}else openActivity(tab,username);}
  function ago(ts){var t=Number(ts)||0,x=Math.max(0,(Date.now()-t)/1e3);return x<60?'now':x<3600?Math.floor(x/60)+'m':x<86400?Math.floor(x/3600)+'h':x<604800?Math.floor(x/86400)+'d':new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'});}
  function openActivity(initial,userOverride){var user=me();if(!user)return;var username=userOverride||user.username,controller=new AbortController(),sheet=MPProfiles.openSheet({title:'Activity',owner:'activity',onClose:function(){controller.abort();if(currentMenu===state)currentMenu=null;}});if(!sheet)return;var state={sheet:sheet,tab:initial||'feed',refresh:null};currentMenu=state;sheet.body.classList.add('mp-activity-body');var tabs=el('div','mp-activity-tabs'),content=el('div','mp-activity-content');sheet.body.append(tabs,content);var controls={};
    ['feed','followers','following'].forEach(function(tab){controls[tab]=button(tab==='feed'?'Recent':tab==='followers'?'Followers':'Following',function(){select(tab);},'mp-activity-tab');controls[tab].setAttribute('role','tab');tabs.appendChild(controls[tab]);});tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Activity sections');content.setAttribute('role','tabpanel');
    var request=null,version=0;controller.signal.addEventListener('abort',function(){if(request)request.abort();},{once:true});
    function select(tab){state.tab=tab;socialTitle(sheet.root,tab==='feed'?'Activity':listTitle(username,tab));version++;if(request)request.abort();request=new AbortController();Object.keys(controls).forEach(function(k){controls[k].classList.toggle('is-on',k===tab);controls[k].setAttribute('aria-selected',String(k===tab));});if(tab!=='feed'){lists(username,tab,content,sheet.resize,request.signal);sheet.resize();return;}feed(version,request.signal);}
    function feed(epoch,signal){var list=el('div','mp-activity-feed'),cursor=null,loading=false;content.replaceChildren(list);var more=button('Load more',function(){load(true);},'mp-social-more');
      function load(append){if(loading)return;loading=true;more.disabled=true;if(!append)message(list,'Loading…');api('/api/activity'+(cursor?'?cursor='+encodeURIComponent(cursor):''),{signal:signal}).then(function(r){if(epoch!==version||!list.isConnected)return;if(!append)list.replaceChildren();(r.items||[]).forEach(function(item){if(window.mpHide&&mpHide.is(item.user.username))return;/* per dc (t634u): same row as Notifications: avatar · who + action, title, one-line preview · time */
var row=button('',function(){sheet.close(true);location.hash='globe/'+encodeURIComponent(item.threadId);},'mp-activity-item mp-ntf-row is-link');var av=el('span','mp-ntf-row-av');av.appendChild(MPChat.avatarNode(item.user.username,item.user.avatar,'sm',item.user.hasAvatarImg?item.user.avatarV:undefined));row.appendChild(av);var tx=el('span','mp-ntf-row-tx'),line=el('span','mp-ntf-row-line mp-activity-by');line.appendChild(el('b','',window.mpAt?mpAt(item.user.username):'@'+String(item.user.username||'').toLowerCase()));line.appendChild(document.createTextNode(item.type==='reply'?' replied':' posted'));tx.appendChild(line);tx.appendChild(el('span','mp-activity-title',item.title));if(item.preview)tx.appendChild(el('small','mp-activity-preview',window.mpMediaText?mpMediaText(item.preview):item.preview));row.appendChild(tx);var meta=el('span','mp-ntf-row-meta'),time=el('time','mp-ntf-row-when mp-activity-time'),d=new Date(item.ts);time.dateTime=d.toISOString();time.title=d.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});time.textContent=ago(item.ts);meta.appendChild(time);row.appendChild(meta);list.appendChild(row);});if(!list.childElementCount)message(list,'Posts and replies from people you follow will appear here');cursor=r.nextCursor||null;more.remove();if(cursor){more.textContent='Load more';content.appendChild(more);}sheet.resize();}).catch(function(e){if(epoch===version&&list.isConnected&&e.name!=='AbortError'){if(append){more.textContent='Try again';more.title=e.message;content.appendChild(more);}else message(list,e.message,function(){load(false);});sheet.resize();}}).finally(function(){loading=false;more.disabled=false;});}load(false);}
    function loadCounts(){return api('/api/social?user='+encodeURIComponent(username),{signal:controller.signal}).then(function(r){if(!tabs.isConnected)return;controls.followers.textContent='Followers '+r.followers;controls.following.textContent='Following '+r.following;sheet.resize();}).catch(function(){});}loadCounts();state.refresh=function(){loadCounts();select(state.tab);};select(state.tab);
  }
  /* Follower count beside the name in the nav pill profile view (per dc, t636u): filled from the same /api/social load as the orbit */
  var folCache={};function folKey(u){return String(u||'').replace(/^@+/,'').toLowerCase();}
  function folText(n){return new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(Number(n)||0).toLowerCase();}
  /* the compact view is often opened before the full profile has loaded the count: fetch it once per user (per dc) */
  var folPending={};function fetchFol(u){var k=folKey(u);if(!k||folPending[k])return;folPending[k]=1;api('/api/social?user='+encodeURIComponent(k)).then(function(r){setFollowers(k,r.followers);},function(){}).then(function(){setTimeout(function(){delete folPending[k];},30000);});}
  function paintFol(chip){var n=folCache[folKey(chip.dataset.user)];if(n==null){fetchFol(chip.dataset.user);return;}chip.querySelector('.mp-fol-n').textContent=folText(n);chip.setAttribute('aria-label',n+(n===1?' follower':' followers'));chip.title=chip.getAttribute('aria-label');chip.hidden=false;}
  function setFollowers(u,n){if(typeof n!=='number')return;folCache[folKey(u)]=n;document.querySelectorAll('.mp-profile-summary-fol').forEach(function(c){if(folKey(c.dataset.user)===folKey(u))paintFol(c);});}
  function mountProfile(options){var flat=options.statsRow||null,avatar=options.avatar,root=options.root,username=options.username,own=options.own,orbit=el('div','mp-social-orbit');avatar.before(orbit);orbit.appendChild(avatar);
    /* Followers / following (per dc): one line of text curving along the bottom of the avatar ring, outside it with a
       clear gap, so it never covers the photo. Each half is a tap target for its list. */
    var NS='http://www.w3.org/2000/svg',arc=document.createElementNS(NS,'svg'),pid='mp-social-arc-'+(++labelId);
    arc.setAttribute('class','mp-social-arc');arc.setAttribute('aria-hidden','true');arc.setAttribute('data-ph','skip');arc.setAttribute('viewBox','0 0 100 100');
    var followers=button('',function(){showList(username,'followers',root);},'mp-social-hit is-followers'),following=button('',function(){showList(username,'following',root);},'mp-social-hit is-following');
    function fmt(v){return v===undefined?'\u2014':new Intl.NumberFormat(undefined,{notation:'compact',maximumFractionDigits:1}).format(v);}
    var counts={};
    /* the original curve (per dc): text hugging the bottom half of the ring, centred on the avatar */
    function paintArc(){if(flat)return;var w=avatar.offsetWidth;if(!w)return;var pad=40,box=w+pad*2,c=box/2,R=w/2+17;arc.style.width=arc.style.height=box+'px';arc.setAttribute('viewBox','0 0 '+box+' '+box);
      arc.innerHTML='<defs><path id="'+pid+'" d="M'+(c-R)+' '+c+'A'+R+' '+R+' 0 0 0 '+(c+R)+' '+c+'"/></defs><text><textPath href="#'+pid+'" startOffset="50%" text-anchor="middle"><tspan class="n">'+fmt(counts.followers)+'</tspan> FOLLOWERS<tspan class="dot"> \u00b7 </tspan><tspan class="n">'+fmt(counts.following)+'</tspan> FOLLOWING</textPath></text>';}
    function bubble(b,name,value){counts[name.toLowerCase()]=value;b.setAttribute('aria-label',name+', '+(value===undefined?'loading':value));if(flat){b.innerHTML='<b>'+fmt(value)+'</b> '+name.toLowerCase();}else paintArc();}
    if(flat){followers.classList.add('is-flat');following.classList.add('is-flat');flat.prepend(followers,following);}else orbit.append(arc,followers,following);bubble(followers,'Followers');bubble(following,'Following');requestAnimationFrame(paintArc);
    /* the profile is built before it's on screen, so redraw once the avatar has its real size (was off-centre) */
    if(window.ResizeObserver){new ResizeObserver(function(){paintArc();}).observe(avatar);}var follow=null;
    if(!own&&me()){follow=button('Follow',function(){if(follow.disabled||follow._busy)return;var on=follow.dataset.following!=='true',n0=counts.followers;follow._busy=true;follow.dataset.following=String(on);MPFollowSwap(follow,on);if(typeof n0==='number')setCount(Math.max(0,n0+(on?1:-1)));api('/api/social/follow',{method:'POST',body:{username:username,follow:on}}).then(function(r){paintCounts(r);document.dispatchEvent(new CustomEvent('mp-social-updated'));}).catch(function(e){follow.dataset.following=String(!on);MPFollowSwap(follow,!on);if(typeof n0==='number')setCount(n0);status.textContent=e.message;}).finally(function(){follow._busy=false;});},'mp-social-follow');follow.disabled=true;options.tools.prepend(follow);}
    /* the follower count flips to its new number (dc, Dec 3): an overlay sits exactly on the number in the curved text,
       the old digits flip up and away and the new ones flip in, then the real text shows again */
    function setCount(n){var prev=counts.followers;setFollowers(username,n);bubble(followers,'Followers',n);if(typeof prev==='number'&&prev!==n)flipNum(fmt(prev),fmt(n));}
    function flipNum(from,to){
      if(flat||!arc.animate||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))return;
      var t=arc.querySelector('text'),ts=arc.querySelector('tspan.n');if(!t||!ts||!to.length)return;
      try{var a=t.getStartPositionOfChar(0),b=t.getEndPositionOfChar(to.length-1),mid=Math.floor((to.length-1)/2),rot=t.getRotationOfChar(mid);}catch(e){return;}
      var cs=getComputedStyle(ts),or=orbit.getBoundingClientRect(),ar=arc.getBoundingClientRect(),k=ar.width/(parseFloat(arc.getAttribute('viewBox').split(' ')[2])||ar.width);
      var x=(ar.left-or.left)+((a.x+b.x)/2)*k,y=(ar.top-or.top)+((a.y+b.y)/2)*k;
      var box=document.createElement('span');box.className='mp-fol-flip';box.setAttribute('aria-hidden','true');
      box.style.cssText='left:'+x+'px;top:'+y+'px;transform:translate(-50%,-78%) rotate('+rot+'deg);font:'+cs.fontWeight+' '+(parseFloat(cs.fontSize)*k)+'px/1 '+cs.fontFamily+';letter-spacing:'+cs.letterSpacing+';color:'+(cs.fill&&cs.fill.indexOf('url')<0?cs.fill:'currentColor');
      box.innerHTML='<span class="o">'+from+'</span><span class="i">'+to+'</span>';orbit.appendChild(box);ts.style.fillOpacity='0';
      var E='cubic-bezier(.32,.72,0,1)';
      box.querySelector('.o').animate([{transform:'none',opacity:1},{transform:'translateY(-90%) rotateX(80deg)',opacity:0}],{duration:300,easing:E,fill:'forwards'});
      var inn=box.querySelector('.i').animate([{transform:'translateY(90%) rotateX(-80deg)',opacity:0},{transform:'none',opacity:1}],{duration:420,delay:90,easing:'cubic-bezier(.3,1.25,.4,1)',fill:'backwards'});
      inn.onfinish=function(){var n=arc.querySelector('tspan.n');if(n)n.style.fillOpacity='';box.remove();};
    }
    var status=el('span','mp-social-status');status.setAttribute('role','status');options.tools.after(status);
    function paintCounts(r){var first=counts.followers===undefined;setCount(r.followers);bubble(following,'Following',r.following);if(follow){follow.disabled=false;var on=!!r.isFollowing;if(follow.dataset.following!==String(on)||!follow.dataset.fsLabel){follow.dataset.following=String(on);MPFollowSwap(follow,on,first||!follow.dataset.fsLabel);}}status.textContent='';}
    if(currentProfile)currentProfile.controller.abort();var controller=new AbortController();function load(){return api('/api/social?user='+encodeURIComponent(username),{signal:controller.signal}).then(function(r){if(root.isConnected)paintCounts(r);}).catch(function(e){if(root.isConnected&&e.name!=='AbortError')status.textContent='Couldn’t load followers';});}currentProfile={root:root,controller:controller,load:load};load();
  }
  document.addEventListener('mp-forum-update',function(){if(currentMenu&&currentMenu.tab==='feed')currentMenu.refresh();});document.addEventListener('mp-social-updated',function(){if(currentMenu)currentMenu.refresh();if(currentProfile&&currentProfile.root.isConnected)currentProfile.load();});
  var identity=me()&&me().username;document.addEventListener('mp-auth',function(e){var next=e.detail&&e.detail.user&&e.detail.user.username;if(identity!==next){closePicker();if(currentMenu)currentMenu.sheet.close(true);}identity=next;});
  window.MPSocial={paintFollowers:paintFol,mountProfile:mountProfile,openActivity:openActivity,updateLabel:label,showList:showList};
})();
