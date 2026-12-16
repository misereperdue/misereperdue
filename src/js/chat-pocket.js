/* Misère Emoji Pocket. Drafts retain the native textarea, IME and selection. */
(function () {
  "use strict";
  const BASE="/emoji/misere/v61/", START=0xe100, LIMIT=500;
  const tokenRE=/:mp_([a-z0-9_]{1,36}):/g;
  const icon='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.5 1.8c.8 4.2 2.4 5.9 6.6 6.7-4.2.8-5.8 2.5-6.6 6.7-.8-4.2-2.5-5.9-6.7-6.7 4.2-.8 5.9-2.5 6.7-6.7zm7 9.9c.4 2.1 1.2 2.9 3.4 3.3-2.2.4-3 1.2-3.4 3.4-.4-2.2-1.2-3-3.3-3.4 2.1-.4 2.9-1.2 3.3-3.3z"/></svg>';
  const searchIcon='<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.6" cy="8.6" r="4.9"/><path d="m12.2 12.2 3.7 3.7"/></svg>';
  const norm=s=>String(s).normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
  const token=id=>":mp_"+id+":";
  let items=[], ids=new Map(), ready, fontState, colorFont=false, control;
  const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
  function catalog() {
    if (ready) return ready;
    ready=fetch(BASE+"catalog.json").then(r=>{
      if(!r.ok)throw Error("emoji catalog");
      return r.json();
    }).then(data=>{
      items=data.map(([id,name,category,aliases],index)=>({id,name,category,index,terms:norm([id,name,category,aliases].join(" "))}));
      ids=new Map(items.map(k=>[k.id,k]));
      return items;
    }).catch(()=>{ready=null;return null;});
    return ready;
  }
  function encode(s) {
    return String(s).replace(/[\ue100-\ue1ff]/g,c=>{
      const m=items[c.charCodeAt(0)-START];return m?token(m.id):c;
    });
  }
  function loadColorFont(input) {
    if(fontState)return fontState.then(active=>{if(active)input.classList.add("mp-ep-font");return active;});
    if(!window.FontFace||!document.fonts)return Promise.resolve(false);
    const face=new FontFace("MiserePocket",'url("'+BASE+'input.woff?v=2") format("woff")');
    fontState=face.load().then(f=>{
      document.fonts.add(f);
      // Some desktop engines load the outline table but ignore sbix. A color
      // pixel from the multicolor flower proves this engine actually paints it.
      const item=ids.get("ap_swatch")||items[0], canvas=document.createElement("canvas");
      canvas.width=canvas.height=64;
      const ctx=canvas.getContext("2d",{willReadFrequently:true});
      if(!ctx || !item)return false;
      ctx.font='36px MiserePocket';
      ctx.fillText(String.fromCharCode(START+item.index),4,48);
      const px=ctx.getImageData(0,0,64,64).data;
      for(let i=0;i<px.length;i+=4)if(px[i+3]>80 && Math.max(px[i],px[i+1],px[i+2])-Math.min(px[i],px[i+1],px[i+2])>28)return true;
      return false;
    }).catch(()=>false).then(active=>{
      colorFont=active;
      if(active)input.classList.add("mp-ep-font");
      return active;
    });
    return fontState;
  }
  function art(item) {
    const span=document.createElement("span"), cell=item.index%16;
    span.className="mp-ep-art";
    span.setAttribute("role","img");
    span.setAttribute("aria-label",item.name);
    span.title=item.name;
    span.textContent=token(item.id);
    span.style.backgroundImage='url("'+BASE+'art-'+Math.floor(item.index/16)+'.webp?v=2")';
    span.style.backgroundPosition=(cell%4)*100/3+"% "+Math.floor(cell/4)*100/3+"%";
    return span;
  }
  const surfaces=".chat-bubble,.chat-reply-blurb small,.chat-reply-quote span,.dmx-row-m small";
  function decorate(el) {
    if (!el?.textContent?.includes(":mp_")) return;
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    let node, nodes=[];
    while((node=walker.nextNode())){
      if(node.data.includes(":mp_")&&!node.parentElement.closest("a,code,.mp-ep-art,[contenteditable]"))nodes.push(node);
    }
    for(const t of nodes){
      const str=t.data, fragment=document.createDocumentFragment();
      let prev=0,m;
      tokenRE.lastIndex=0;
      while((m=tokenRE.exec(str))){
        const item=ids.get(m[1]);
        if(!item)continue;
        fragment.append(str.slice(prev,m.index),art(item));
        prev=m.index+m[0].length;
      }
      if(prev) t.replaceWith(fragment,str.slice(prev));
    }
    if(el.classList.contains("chat-bubble")&&!el.textContent.replace(tokenRE,"").trim()){
      const num=el.querySelectorAll(".mp-ep-art").length;
      if(num>=1&&num<=3&&!el.querySelector("img,video,a,iframe"))el.classList.add("mp-ep-only");
    }
  }
  function observe(chat) {
    function scan(node){
      const e=node?.nodeType===1?node:node?.parentElement;
      if(!e || !e.textContent?.includes(":mp_"))return;
      const near=e.closest(surfaces);
      if(near)decorate(near);
      e.querySelectorAll(surfaces).forEach(decorate);
    }
    const ob=new MutationObserver(changes=>{
      for(const m of changes){
        if(m.type==="characterData")scan(m.target);
        else for(const node of m.addedNodes)scan(node);
      }
    });
    scan(chat);ob.observe(chat,{childList:true,characterData:true,subtree:true});
    return ob;
  }
  function readRecents() {
    try {
      const seen=JSON.parse(localStorage.getItem("mp-emoji-recents-v61")||"[]");
      return Array.isArray(seen)?seen.filter(id=>typeof id==="string").slice(0,21):[];
    } catch(_) {return [];}
  }
  function mount(chat,input) {
    if(control?.input===input)return;
    if(control)control.destroy();
    const bar=input.form, row=bar?.closest(".chat-inputrow"), list=chat.querySelector(".chat-msgs"), send=bar?.querySelector(".chat-send");
    if(!row||!send||!list)return;
    const scope=new AbortController(), events={signal:scope.signal};
    const button=document.createElement("button");button.type="button";button.className="mp-ep-trigger";button.innerHTML=icon;
    button.setAttribute("aria-label","Custom emoji");button.setAttribute("aria-expanded","false");button.setAttribute("aria-controls","mp-emoji-pocket");
    const panel=document.createElement("section");panel.className="mp-ep-panel";panel.id="mp-emoji-pocket";panel.hidden=true;panel.setAttribute("aria-label","Custom emoji picker");
    // The page-level keyboard dismiss recognizer must not claim taps or pans inside the pocket.
    button.dataset.noswipe="";panel.dataset.noswipe="";
    panel.innerHTML='<div class="mp-ep-top"><div class="mp-ep-cats" aria-label="Emoji categories"></div><button class="mp-ep-search" type="button" aria-label="Search emoji" aria-expanded="false">'+searchIcon+'</button></div><input type="search" class="mp-ep-query" placeholder="Search all emoji" aria-label="Search all emoji" autocomplete="off" autocorrect="off" hidden><div class="mp-ep-grid" aria-label="Emoji results"></div><p class="mp-ep-status" role="status" hidden></p>';
    send.before(button);row.append(panel);
    const cats=panel.querySelector(".mp-ep-cats"), search=panel.querySelector(".mp-ep-search"), query=panel.querySelector(".mp-ep-query"), grid=panel.querySelector(".mp-ep-grid"), status=panel.querySelector(".mp-ep-status");
    const categories=["All","Recents","Style","Jewelry","Garage","Toronto & Sport","Objects","Drinks","Expressions","Lifestyle"];
    for(const category of categories){
      const b=document.createElement("button");b.type="button";b.dataset.category=category;b.setAttribute("aria-pressed","false");
      const label=document.createElement("span");label.className="mp-cd-box";label.textContent=category;b.append(label);cats.append(b);
    }
    let cat="All", recents=readRecents(), peek=false, opened=false, sequence=0, motion, shift, observer, resize, settleTimer, lastAmount=0;
    function flag(text){status.textContent=text;status.hidden=!text;}
    function render() {
      cats.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.category===cat)));
      const cut=norm(query.value).split(/\s+/).filter(Boolean);
      const subset=cut.length?items.filter(item=>cut.every(part=>item.terms.includes(part))):
        cat==="All"?items:cat==="Recents"?recents.map(id=>ids.get(id)).filter(Boolean):items.filter(item=>item.category===cat);
      const results=document.createDocumentFragment();
      for(const item of subset){
        const b=document.createElement("button");b.type="button";b.dataset.emoji=item.id;
        b.title=item.name;b.setAttribute("aria-label",item.name);b.append(art(item));results.append(b);
      }
      grid.replaceChildren(results);
      grid.scrollLeft=0;
      flag(subset.length?"":cut.length?"No emoji found":cat==="Recents"?"No recent emoji yet":"No emoji here");
    }
    function reserve(amount,animate) {
      if(!chat.isConnected)return;
      lastAmount=amount;
      const pin=window.MPChat?.isNearLatest?.() ?? false;
      let anchor=list.lastElementChild;
      while(anchor && !anchor.getClientRects().length)anchor=anchor.previousElementSibling;
      const at=anchor?.getBoundingClientRect().top;
      shift?.cancel();
      chat.style.setProperty("--mp-ep-room",amount+"px");
      if(pin){
        window.MPChat?.scrollToLatest?.(true);
        // The real viewport sometimes leaves less breathing room at the live
        // edge (notably when the iOS toolbar has just moved).
        const overlap=amount&&anchor ? anchor.getBoundingClientRect().bottom-(row.getBoundingClientRect().top-amount-8) : 0;
        if(overlap>0 && overlap<110){
          chat.style.setProperty("--mp-ep-room",(amount+Math.ceil(overlap))+"px");
          window.MPChat?.scrollToLatest?.(true);
        }
      }
      const delta=at-(anchor?.getBoundingClientRect().top);
      if(animate&&pin&&Number.isFinite(delta)&&Math.abs(delta)>.5&&!reduced()&&list.animate){
        shift=list.animate([{transform:"translateY("+delta+"px)"},{transform:"translateY(0px)"}],
          {duration:250,easing:"cubic-bezier(.32,.72,0,1)"});
      }
    }
    function set(on,quiet=false) {
      if(opened===on)return;
      opened=on;
      const seq=++sequence;
      button.setAttribute("aria-expanded",String(on));
      clearTimeout(settleTimer);motion?.cancel();
      if(on){
        panel.hidden=false;panel.inert=false;
        chat.classList.add("mp-ep-open");
        if(!items.length){flag("Loading emoji…");catalog().then(data=>{
          if(seq!==sequence||!opened)return;
          if(data){render();loadColorFont(input);}else flag("Couldn’t load emoji. Close and try again.");
        });} else {render();loadColorFont(input);}
      }else{
        panel.inert=true;
        if(document.activeElement===query)query.blur();
        query.value="";query.hidden=true;peek=false;
        search.setAttribute("aria-expanded","false");
      }
      reserve(on?panel.offsetHeight+9:0,!quiet);
      if(quiet||reduced()||!panel.animate){panel.hidden=!on;if(!on)chat.classList.remove("mp-ep-open");return;}
      const frames=[{opacity:0,transform:"translateY(7px) scale(.985)"},{opacity:1,transform:"translateY(0px) scale(1)"}];
      motion=panel.animate(on?frames:frames.reverse(),{duration:on?250:200,easing:"cubic-bezier(.32,.72,0,1)",fill:"both"});
      const done=()=>{if(seq!==sequence)return;clearTimeout(settleTimer);panel.hidden=!on;if(!on)chat.classList.remove("mp-ep-open");motion?.cancel();};
      motion.finished.then(done,()=>{});
      settleTimer=setTimeout(done,on?320:270);
    }
    function select(item) {
      const active=document.activeElement, from=input.selectionStart, to=input.selectionEnd;
      const value=colorFont?String.fromCharCode(START+item.index):token(item.id);
      if(encode(input.value.slice(0,from)+value+input.value.slice(to)).length>LIMIT){flag("This message is full");return;}
      input.setRangeText(value,from,to,"end");
      input.dispatchEvent(new Event("input",{bubbles:true}));
      if(active===query)input.focus({preventScroll:true});
      recents=[item.id,...recents.filter(a=>a!==item.id)].slice(0,21);
      try{localStorage.setItem("mp-emoji-recents-v61",JSON.stringify(recents));}catch(_){}
      if(cat==="Recents")render();
    }
    row.querySelector(".chat-plus")?.addEventListener("click",()=>set(false),{...events,capture:true});
    function preserveFocus(e) {
      if((document.activeElement===input||document.activeElement===query) &&
        (e.button==null||e.button===0)&&e.cancelable)e.preventDefault();
    }
    function togglePocket() {
      if(!reduced()&&button.firstElementChild.animate)button.firstElementChild.animate(
        [{transform:"rotate(0deg) scale(1)"},{transform:"rotate(-18deg) scale(1.23)",offset:.43},{transform:"rotate(0deg) scale(1)"}],
        {duration:310,easing:"cubic-bezier(.24,.7,.29,1)"});
      set(!opened);
    }
    let touch, lastHandledTouch=-Infinity;
    // Keep iOS focus through the native touch sequence itself. Preventing
    // pointerdown alone still leaves WebKit's touch-generated focus action.
    button.addEventListener("touchstart",e=>{
      touch=null;
      const focused=document.activeElement,t=e.changedTouches[0];
      if(e.touches.length!==1||!t||!e.cancelable||(focused!==input&&focused!==query))return;
      touch={id:t.identifier,x:t.clientX,y:t.clientY,at:performance.now(),focused};
      e.preventDefault();
    },{...events,passive:false});
    button.addEventListener("touchcancel",()=>{touch=null;},events);
    button.addEventListener("touchend",e=>{
      const expected=touch;touch=null;
      if(!expected||e.touches.length||!e.cancelable)return;
      const t=Array.from(e.changedTouches).find(t=>t.identifier===expected.id);
      if(!t||performance.now()-expected.at>600||Math.hypot(t.clientX-expected.x,t.clientY-expected.y)>12)return;
      e.preventDefault();
      lastHandledTouch=performance.now();
      if(expected.focused===input&&document.activeElement!==input&&!input.disabled)input.focus({preventScroll:true});
      togglePocket();
    },{...events,passive:false});
    for(const type of ["pointerdown","mousedown"]){
      button.addEventListener(type,preserveFocus,events);
      panel.addEventListener(type,e=>{if(e.target.closest("button")&&!e.target.closest(".mp-ep-search"))preserveFocus(e);},events);
    }
    button.addEventListener("click",e=>{
      if(e.detail&&performance.now()-lastHandledTouch<500)return;
      togglePocket();
    },events);
    panel.addEventListener("click",e=>{
      const b=e.target.closest("button"); if(!b)return;
      if(b===search){
        peek=!peek;search.setAttribute("aria-expanded",String(peek));query.hidden=!peek;
        if(peek)query.focus({preventScroll:true});
        else{query.value="";render();input.focus({preventScroll:true});}
        reserve(panel.offsetHeight+9,true);
      }else if(b.dataset.category){cat=b.dataset.category;query.value="";render();}
      else if(b.dataset.emoji){const item=ids.get(b.dataset.emoji);if(item)select(item);}
    },events);
    query.addEventListener("input",render,events);
    document.addEventListener("pointerdown",e=>{if(opened&&!row.contains(e.target))set(false);}, {...events,capture:true});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&opened){e.preventDefault();set(false);button.focus({preventScroll:true});}},events);
    document.addEventListener("mp-chat-view-change",()=>set(false,true),events);
    window.addEventListener("pagehide",()=>set(false,true),events);
    window.addEventListener("hashchange",()=>set(false,true),events);
    input.addEventListener("input",()=>{if(input.validity.customError)input.setCustomValidity("");},events);
    input.addEventListener("copy",e=>{
      const selected=input.value.slice(input.selectionStart,input.selectionEnd), safe=encode(selected);
      if(e.clipboardData&&safe!==selected){e.clipboardData.setData("text/plain",safe);e.preventDefault();}
    },events);
    catalog().then(data=>{if(data&&!scope.signal.aborted)observer=observe(chat);});
    if(window.ResizeObserver){resize=new ResizeObserver(()=>{
      if(!opened||panel.hidden)return;
      const amount=panel.offsetHeight+9;
      if(Math.abs(lastAmount-amount)>.5)reserve(amount,false);
    });resize.observe(panel);}
    control={input,query,close:()=>set(false,true),destroy(){
      set(false,true);scope.abort();observer?.disconnect();resize?.disconnect();button.remove();panel.remove();
    }};
  }
  window.MPChatEmoji={encode,mount,close:()=>control?.close(),searchFocused:input=>control?.input===input&&document.activeElement===control.query};
})();
