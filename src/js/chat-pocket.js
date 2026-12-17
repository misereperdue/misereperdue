/* Misère Emoji Pocket. Drafts retain the native textarea, IME and selection. */
(function () {
  "use strict";
  const BASE="/emoji/misere/v61/", START=0xe100, LIMIT=500;
  const tokenRE=/:mp_([a-z0-9_]{1,36}):/g;
  let nextPickerId=0, globeControl, globeObserver;
  const globeMounts=new Map();
  // Filled silhouette and cutouts at keyboard scale: inner brows lift and the
  // eyes look down. The mouth drops into a tight, uneven sob, not a gasp.
  function face(id) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><mask maskUnits="userSpaceOnUse" id="'+id+'"><rect width="24" height="24" fill="white"/><g fill="none" stroke="black" stroke-linecap="round" stroke-linejoin="round"><path class="mp-ep-brows" d="M5.7 8.05q1.8-.3 3.75-1.95 M18.3 8.05q-1.8-.3-3.75-1.95" stroke-width="1.55"/><g class="mp-ep-gloom-eyes" data-expression="pensive" fill="black" stroke="none"><ellipse cx="8.25" cy="11.35" rx="1.27" ry="1.55"/><ellipse cx="15.75" cy="11.35" rx="1.27" ry="1.55"/></g><g class="mp-ep-cry-eyes" fill="black" stroke="none"><path d="M6.78 10.62C7.58 10.94 8.49 11.02 9.47 10.72C9.8 12.38 9.1 13.95 8.13 13.95C7.04 13.95 6.41 12.3 6.78 10.62Z"/><path d="M17.22 10.62C16.42 10.94 15.51 11.02 14.53 10.72C14.2 12.38 14.9 13.95 15.87 13.95C16.96 13.95 17.59 12.3 17.22 10.62Z"/></g><path class="mp-ep-mouth" stroke-width="1.68"/></g></mask></defs><circle cx="12" cy="12" r="11.45" fill="currentColor" mask="url(#'+id+')"/></svg>';
  }
  const frown=[8.1,17.7,9.3,16.9,10.65,16.34,12,16.37,13.35,16.4,14.7,16.97,15.9,17.7];
  const sob=[7.6,18.47,9.4,17.45,10.56,16.41,12,16.77,13.48,16.08,15.05,17.12,16.35,18.31];
  // Display order only. Catalog indexes are wired to the atlas, font, and sent emoji.
  // Each line is a related set; future items without a group keep catalog order at the end.
  const pickerGroups={
    "Vehicles":[
      "g_wagon escalade lamborghini_urus_se range_rover_autobiography toronto_police_cruiser",
      "maybach_s680 phantom bmw_750e bentley_continental_gt challenger_hellcat porsche_911",
      "hellcat maybach_key bmw_key porsche_key range_rover_key rolls_royce_key bentley_key escalade_key",
      "exhaust_flame mercedes_wheel yamaha sea_doo black_yacht air_drake"
    ],
    "Style":[
      "lv_belt chanel_belt fendi_belt ferragamo_belt gucci_belt",
      "dior_bag mcm_stark chrome_hearts hermes_kelly goyard_saint_louis lv_keepall rimowa_silver holt saks",
      "burberry_socks chrome_hearts_socks timberland chanel_boots_black chanel_boots_pink ugg",
      "burberry_scarf keffiyeh moose_knuckles moncler_maya versace luxury_hanger",
      "cartier chanel_goggles lv_millionaires rolls_royce_umbrella creed dior valentino"
    ],
    "Jewelry":[
      "ap_swatch richard_mille royal_oak",
      "cartier_love cartier_juste_un_clou",
      "cuban alhambra raptors_ring icebox rolex_box cartier_case diamond_grillz"
    ],
    "City & Sport":[
      "cn rogers scotiabank_arena toronto_sign yorkdale toronto_night highway_401 44_toronto misery_2027",
      "ttc_bus ttc_streetcar ttc_subway",
      "yankees blue_jays",
      "chanel_ball racket chrome_hearts_bat nike_runner"
    ],
    "Objects":[
      "meta mavic sony_xplod",
      "scale tattoo switchblade glock_19 face_mask",
      "candle chanel_black_candle chanel_compact chrome_hearts_beanbag pyrex"
    ],
    "Expressions":[
      "couple black_heart",
      "masked thobe_runner"
    ],
    "Drink":[
      "fiji evian voss faygo redbull monster_energy tim_hortons starbucks_matcha",
      "dusse hennessy buzzballz cutwater ace_gold clase_azul don_julio_1942"
    ],
    "Lifestyles":[
      "bic clipper stlth",
      "raw_classic raw_black raw_ethereal raw_grinder raw_tray_classic raw_tray_black luxury_ashtray",
      "honey_bourbon russian_cream",
      "grabba grabba_shaker",
      "joint blunt skeleton_blunt_no_smoke",
      "runtz purple_rocks line brick",
      "lean_cup wockhardt"
    ]
  };
  const pickerRanks=new Map(Object.entries(pickerGroups).map(([category,groups])=>[
    category,new Map(groups.join(" ").split(" ").map((id,rank)=>[id,rank]))
  ]));
  // Keep retired glyphs for old messages, but never offer them in a picker.
  const retiredPickerIds=new Set(["king_von_no_smoke","birkin"]);
  const selectable=item=>item&&!retiredPickerIds.has(item.id);
  function itemsForCategory(category) {
    const order=pickerRanks.get(category);
    return items.filter(item=>selectable(item)&&item.category===category).sort((a,b)=>
      (order?.get(a.id)??items.length)-(order?.get(b.id)??items.length)||a.index-b.index);
  }
  function paintFace(button,x){
    const a=frown.map((v,i)=>v+(sob[i]-v)*x);
    button.querySelector(".mp-ep-mouth").setAttribute("d","M"+a.slice(0,2).join(" ")+"C"+a.slice(2,8).join(" ")+"C"+a.slice(8,14).join(" "));
    button.querySelector(".mp-ep-gloom-eyes").style.opacity=1-x;
    button.querySelector(".mp-ep-cry-eyes").style.opacity=x;
  }
  function clearTears(button) {
    const layer=button.querySelector(".mp-ep-tears");
    if(!layer)return;
    for(const animation of layer.getAnimations({subtree:true}))animation.cancel();
    layer.remove();
  }
  function shedTears(button) {
    clearTears(button);
    const layer=document.createElement("span");layer.className="mp-ep-tears";layer.setAttribute("aria-hidden","true");
    button.append(layer);
    // One drop per eye. A brief cheek slide gives way to a quicker fall.
    const drops=[-1,1].map((side,i)=>{
      const drop=document.createElement("i");layer.append(drop);
      return drop.animate([
        {transform:`translate(${side*2.8}px,1px) scale(.48)`,opacity:0},
        {transform:`translate(${side*3.1}px,3.5px) scale(.84)`,opacity:.64,offset:.27},
        {transform:`translate(${side*3.6}px,6px) scale(1)`,opacity:.72,offset:.58},
        {transform:`translate(${side*4}px,8.8px) scale(.9)`,opacity:.45,offset:.83},
        {transform:`translate(${side*4.4}px,11px) scale(.7)`,opacity:0}
      ],{duration:430+i*35,delay:68+i*115,easing:"linear",fill:"both"}).finished;
    });
    Promise.allSettled(drops).then(()=>layer.remove());
  }
  // RGI sequences count as a single emoji, including flags, skin tones and families.
  let emojiMessage, graphemes;
  try{emojiMessage=new RegExp("^(?:\\s*\\p{RGI_Emoji}){1,2}\\s*$","v");}
  catch(_){if(typeof Intl.Segmenter==="function")graphemes=new Intl.Segmenter(undefined,{granularity:"grapheme"});}
  const emojiCluster=/^(?:\p{Emoji_Presentation}|\p{Emoji}\ufe0f|[#*0-9]\ufe0f?\u20e3)/u;
  function fitsBigEmoji(content) {
    if(emojiMessage)return emojiMessage.test(content);
    let count=0;
    for(const piece of graphemes?graphemes.segment(content):content){
      const glyph=piece.segment??piece;
      if(glyph.trim()&&(!emojiCluster.test(glyph)||++count>2))return false;
    }
    return count>0;
  }
  const token=id=>":mp_"+id+":";
  let items=[], ids=new Map(), ready, fontState, colorFont=false, control;
  const pocketDuration=280, pocketEase="cubic-bezier(.24,.68,.25,1)";
  const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
  function catalog() {
    if (ready) return ready;
    ready=fetch(BASE+"catalog.json?v=85").then(r=>{
      if(!r.ok)throw Error("emoji catalog");
      return r.json();
    }).then(data=>{
      items=data.map(([id,name,category,,optics],index)=>({id,name,category,optics,index}));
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
    const face=new FontFace("MiserePocket",'url("'+BASE+'input.woff?v=16") format("woff")');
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
  const atlasUrl=i=>BASE+"art-"+i+".webp?v="+(["7","7","7","9","12","5","2","1","1","1"][i]||"1");
  function art(item,fit=false) {
    const span=document.createElement("span"), cell=item.index%16;
    span.className="mp-ep-art";
    if(fit&&item.optics){
      const [width,x,y]=item.optics;
      span.classList.add("mp-ep-art-fit");
      span.style.setProperty("--ep-advance",width+.115);
      span.style.setProperty("--ep-center-x",x);
      span.style.setProperty("--ep-center-y",y);
    }
    span.setAttribute("role","img");
    span.setAttribute("aria-label",item.name);
    span.title=item.name;
    span.textContent=token(item.id);
    span.style.backgroundImage='url("'+atlasUrl(Math.floor(item.index/16))+'")';
    span.style.backgroundPosition=(cell%4)*100/3+"% "+Math.floor(cell/4)*100/3+"%";
    return span;
  }
  const surfaces=".chat-bubble,.chat-reply-blurb small,.chat-reply-quote span,.dmx-row-m small";
  function decorate(el, fit=false) {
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
        fragment.append(str.slice(prev,m.index),art(item,fit||!!t.parentElement.closest(".chat-bubble .chat-text")));
        prev=m.index+m[0].length;
      }
      if(prev) t.replaceWith(fragment,str.slice(prev));
    }
  }
  function prepareGlobeText(el) {
    if(!el?.textContent.includes(":mp_"))return;
    if(items.length){decorate(el,true);return;}
    return catalog().then(data=>{if(data)decorate(el,true);});
  }
  function sizeMessage(text,bubble) {
    if(bubble.matches(".chat-bubble-media")||bubble.querySelector(".chat-media,.chat-photo-card,.chat-embed"))return;
    // A recognised custom token occupies one slot even when mixed with native emoji.
    const plain=text.textContent.replace(tokenRE,(token,id)=>ids.has(id)?" 😀 ":token);
    text.classList.toggle("mp-ep-only",fitsBigEmoji(plain));
  }
  function prepareMessage(text) {
    const bubble=text.closest(".chat-bubble");
    if(!bubble)return;
    if(!text.textContent.includes(":mp_")){sizeMessage(text,bubble);return;}
    if(items.length){decorate(bubble);sizeMessage(text,bubble);return;}
    // On a cold start, measure the bubble once the actual glyphs are in place.
    return catalog().then(data=>{
      if(data&&text.isConnected){decorate(bubble);sizeMessage(text,bubble);}
    });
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
  function mount(chat,input,globe) {
    if(!globe&&control?.input===input)return;
    if(!globe&&control)control.destroy();
    const bar=input.form, row=globe?bar:bar?.closest(".chat-inputrow"), list=globe?null:chat.querySelector(".chat-msgs"), send=globe?null:bar?.querySelector(".chat-send");
    if(!row||(!globe&&(!send||!list)))return;
    const scope=new AbortController(), events={signal:scope.signal}, id=++nextPickerId;
    const button=document.createElement("button");button.type="button";button.className="mp-ep-trigger"+(globe?" fd-tool":"");button.innerHTML=face("mp-ep-face-"+id);
    paintFace(button,0);
    button.setAttribute("aria-label","Custom emoji");button.setAttribute("aria-expanded","false");
    const panel=document.createElement("section");panel.className="mp-ep-panel";panel.id=globe?"mp-globe-pocket-"+id:"mp-emoji-pocket";panel.hidden=true;panel.setAttribute("aria-label","Custom emoji picker");
    button.setAttribute("aria-controls",panel.id);
    button.dataset.noswipe="";panel.dataset.noswipe="";
    panel.innerHTML='<div class="mp-ep-cats" role="group" aria-label="Emoji categories"></div><div class="mp-ep-grid" aria-label="Emoji collection"></div><p class="mp-ep-status" role="status" hidden></p>';
    if(globe){globe.addButton(button);globe.toolbar.before(panel);}
    else{send.before(button);row.append(panel);}
    const cats=panel.querySelector(".mp-ep-cats"), grid=panel.querySelector(".mp-ep-grid"), status=panel.querySelector(".mp-ep-status");
    const categoryIcons=[
      ["Recents"],
      ["Vehicles","g_wagon","🚙"],["Style","lv_belt","👖"],["Jewelry","royal_oak","⌚"],
      ["City & Sport","yorkdale","🏙️"],["Objects","mavic","🛠️"],["Expressions","black_heart","🖤"],
      ["Drink","dusse","🥃"],["Lifestyles","blunt","🔥"]
    ];
    const categories=categoryIcons.map(([category])=>category);
    const categoryArt=[];
    for(const [category,emoji,fallback] of categoryIcons){
      const b=document.createElement("button");b.type="button";b.dataset.category=category;
      b.setAttribute("aria-label",category);b.title=category;
      b.setAttribute("aria-pressed",String(category==="Recents"));
      const label=document.createElement("span");label.className="mp-cd-box";label.setAttribute("aria-hidden","true");
      if(emoji){ label.textContent=fallback; categoryArt.push([label,emoji]); }
      else label.innerHTML='<svg viewBox="0 0 20 20" data-category-icon="recents" stroke="currentColor" stroke-width="1.5" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 6.1V10l2.5 1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      b.append(label);cats.append(b);
    }
    function paintCategoryArt() {
      // Use the same sprite art as the picker, without adding another accessible name.
      for(const [label,emoji] of categoryArt){
        const item=ids.get(emoji);
        if(!item||label.firstElementChild?.dataset.categoryEmoji===emoji)continue;
        const icon=art(item);
        icon.textContent="";icon.removeAttribute("role");icon.removeAttribute("aria-label");icon.removeAttribute("title");
        icon.dataset.categoryEmoji=emoji;label.replaceChildren(icon);
      }
    }
    let recents=readRecents(), cat="Recents", opened=false, faceFrame=0, faceValue=0;
    let sequence=0, motion, observer, resize, settleTimer, tabFrame=0, needsRecents=false;
    let seeking=null;
    function animateExpression(on,quiet){
      cancelAnimationFrame(faceFrame);
      const from=faceValue,to=on?1:0, start=performance.now();
      if(quiet||reduced()){faceValue=to;paintFace(button,to);return;}
      const step=at=>{
        const t=Math.max(0,Math.min(1,(at-start)/205));
        faceValue=from+(to-from)*(1-Math.pow(1-t,3));paintFace(button,faceValue);
        if(t<1)faceFrame=requestAnimationFrame(step);
      };
      faceFrame=requestAnimationFrame(step);
    }
    function draftMetrics(){
      input.classList.toggle("mp-ep-bitmap-draft",colorFont&&/[\ue100-\ue1ff]/.test(input.value));
    }
    const focusFont=()=>loadColorFont(input).then(draftMetrics);
    function warmSprites(){
      for(let i=0;i<Math.ceil(items.length/16);i++){const img=new Image();img.src=atlasUrl(i);img.decode?.().catch(()=>{});}
    }
    function flag(text){status.textContent=text;status.hidden=!text;}
    function markCategory(category,glide) {
      cat=category;
      let active;
      for(const b of cats.children){
        const on=b.dataset.category===cat;
        b.setAttribute("aria-pressed",String(on));if(on)active=b;
      }
      if(!active)return;
      const a=active.getBoundingClientRect(),rail=cats.getBoundingClientRect();
      if(a.right>rail.right-3||a.left<rail.left+3)cats.scrollTo({
        left:cats.scrollLeft+a.left-rail.left-(rail.width-a.width)*.5,
        behavior:glide&&!reduced()?"smooth":"instant"
      });
    }
    function sectionEl(category){return [...grid.children].find(el=>el.dataset.section===category);}
    function sectionOffset(el){return el.offsetLeft;}
    function goTo(category,glide) {
      const el=sectionEl(category);
      if(!el)return;
      const left=Math.max(0,Math.min(sectionOffset(el),grid.scrollWidth-grid.clientWidth));
      const smooth=glide&&!reduced()&&Math.abs(grid.scrollLeft-left)>2;
      seeking=smooth?{category,left}:null;
      if(!smooth)markCategory(category,glide);
      grid.scrollTo({left,behavior:smooth?"smooth":"instant"});
    }
    function sectionFor(category,list) {
      const node=document.createElement("div");node.className="mp-ep-section";node.dataset.section=category;
      node.setAttribute("role","group");node.setAttribute("aria-label",category);
      for(const item of list){
        const b=document.createElement("button");b.type="button";b.dataset.emoji=item.id;
        b.title=item.name;b.setAttribute("aria-label",item.name);b.append(art(item));node.append(b);
      }
      if(!list.length&&category==="Recents"){
        node.classList.add("mp-ep-section-empty");
        const empty=document.createElement("p");empty.className="mp-ep-empty";empty.textContent="No recent emoji yet";node.append(empty);
      }
      return node;
    }
    function sizeCells() {
      if(!grid.clientWidth)return;
      const cols=globe?Math.max(1,Math.floor(grid.clientWidth/44)):(innerWidth<=370?6:7);
      grid.style.setProperty("--ep-cell",Math.max(44,grid.clientWidth/cols)+"px");
    }
    function render() {
      paintCategoryArt();
      sizeCells();
      // Adjacent categories are pre-laid in the same native horizontal rail.
      // The finger and momentum cross the seam without a DOM swap.
      const recent=recents.map(id=>ids.get(id)).filter(selectable);
      grid.replaceChildren(...categories.map(category=>sectionFor(category,
        category==="Recents"?recent:itemsForCategory(category))));
      needsRecents=false;
      goTo(cat,false);
      flag("");
    }
    grid.addEventListener("scroll",()=>{
      if(!opened||tabFrame)return;
      tabFrame=requestAnimationFrame(()=>{
        tabFrame=0;
        if(!opened)return;
        if(seeking){
          if(Math.abs(grid.scrollLeft-seeking.left)>2)return;
          const target=seeking.category;
          seeking=null;
          markCategory(target,true);
          return;
        }
        const edge=grid.scrollLeft+Math.min(40,grid.clientWidth*.13);
        const atEnd=grid.scrollWidth-grid.clientWidth-grid.scrollLeft<3;
        const group=atEnd?grid.lastElementChild:[...grid.children].find(el=>el.offsetLeft+el.offsetWidth>edge);
        if(group&&group.dataset.section!==cat)markCategory(group.dataset.section,true);
      });
    },{...events,passive:true});
    grid.addEventListener("pointerdown",()=>{seeking=null;},{...events,passive:true});
    grid.addEventListener("touchstart",()=>{seeking=null;},{...events,passive:true});
    grid.addEventListener("wheel",()=>{seeking=null;},{...events,passive:true});
    function liftLatest(on,pin) {
      if(globe)return;
      const isolated=list.hasAttribute("data-chat-inner-scroll");
      let lift=0;
      if(on&&(pin||isolated)){
        let last=list.lastElementChild;
        while(last&&!last.getClientRects().length)last=last.previousElementSibling;
        const overlap=last ? Math.max(0,last.getBoundingClientRect().bottom-row.getBoundingClientRect().top+8) : 0;
        lift=panel.offsetHeight+9+(isolated?0:Math.min(110,Math.ceil(overlap)));
      }
      // A keyboard-owned scroller clips to the shelf; the normal document
      // retains its paint-only motion and never changes its scroll range.
      if(isolated&&on&&pin)window.MPChat?.keepKeyboardHistoryAtEnd?.();
      chat.style.setProperty("--mp-ep-lift",-lift+"px");
    }
    function set(on,quiet=false) {
      if(opened===on&&(!quiet||panel.hidden))return;
      const pin=!globe&&on&&(window.MPChat?.isNearLatest?.()??false);
      const together=globe?.post&&on&&!row.classList.contains("is-open");
      // Opening the shelf from a collapsed post has one height owner: the
      // composer shell. Finish that handoff before independently resizing the shelf.
      const interruptPost=globe?.post&&!on&&globe.isMorphing?.();
      opened=on;
      animateExpression(on,quiet);
      if(!on)clearTears(button);
      if(globe&&on){
        if(globeControl&&globeControl!==handle)globeControl.close();
        globeControl=handle;
        row.classList.add("fd-emoji-open");if(!together)globe.refresh();
      }
      const seq=++sequence;
      button.setAttribute("aria-expanded",String(on));
      const continued=motion && motion.playState==="running" ? getComputedStyle(panel) : null;
      const start=continued?{opacity:Number(continued.opacity),transform:continued.transform,...(globe?{height:continued.height,marginTop:continued.marginTop}:null)}:null;
      clearTimeout(settleTimer);motion?.cancel();
      panel.inert=!on;
      if(on){
        cat="Recents";
        seeking=null;
        cancelAnimationFrame(tabFrame);tabFrame=0;
        panel.hidden=false;
        if(!globe)chat.classList.add("mp-ep-open");
        if(globe&&items.length)focusFont();
        const currentRecents=readRecents();
        if(currentRecents.join()!==recents.join()){recents=currentRecents;needsRecents=true;}
        sizeCells();
        if(items.length&&(!grid.childElementCount||needsRecents))render();
        else if(grid.childElementCount)goTo(cat,false);
        else markCategory(cat,false);
        if(!items.length){flag("Loading emoji…");catalog().then(data=>{
          if(seq!==sequence||!opened)return;
          if(data){if(!grid.childElementCount)render();if(globe)focusFont();}else flag("Couldn’t load emoji. Close and try again.");
        });}
      }
      if(together){globe.refresh();sizeCells();goTo(cat,false);}
      const animated=!quiet&&!interruptPost&&!reduced()&&!!panel.animate;
      if(!globe)chat.classList.toggle("mp-ep-glide",animated);
      liftLatest(on,pin);
      const done=()=>{
        if(seq!==sequence)return;
        clearTimeout(settleTimer);
        if(!on){
          panel.hidden=true;
          if(globe){
            row.classList.remove("fd-emoji-open");globe.refresh();
            if(globeControl===handle)globeControl=null;
          }else{
            chat.classList.remove("mp-ep-open","mp-ep-glide");
            chat.style.removeProperty("--mp-ep-lift");
          }
        }
        motion?.cancel();
        if(!globe)window.MPChat?.refreshMessageFades?.();
      };
      if(!animated){done();return;}
      const pocket={opacity:0,transform:"translate3d(0,14px,0)"},rest={opacity:1,transform:"translate3d(0,0,0)"};
      if(globe&&!together){
        Object.assign(rest,{height:panel.offsetHeight+"px",marginTop:getComputedStyle(panel).marginTop,overflow:"hidden"});
        Object.assign(pocket,{height:"0px",marginTop:"0px",overflow:"hidden",transform:"translate3d(0,4px,0)"});
      }
      if(together)pocket.transform="translate3d(0,4px,0)";
      motion=panel.animate([start||(on?pocket:rest),on?rest:pocket],
        {duration:pocketDuration,easing:pocketEase,fill:"both"});
      motion.finished.then(done,()=>{});
      settleTimer=setTimeout(done,pocketDuration+80);
    }
    function select(item) {
      const from=input.selectionStart, to=input.selectionEnd;
      const value=colorFont?String.fromCharCode(START+item.index):token(item.id);
      if(encode(input.value.slice(0,from)+value+input.value.slice(to)).length>(globe?input.maxLength:LIMIT)){flag("This message is full");return;}
      input.setRangeText(value,from,to,"end");
      input.dispatchEvent(new Event("input",{bubbles:true}));
      recents=[item.id,...readRecents().filter(a=>a!==item.id)].slice(0,21);
      try{localStorage.setItem("mp-emoji-recents-v61",JSON.stringify(recents));}catch(_){}
      needsRecents=true;if(cat==="Recents")render();
    }
    row.querySelector(".chat-plus")?.addEventListener("click",()=>set(false),{...events,capture:true});
    function preserveFocus(e) {
      if(document.activeElement===input &&
        (e.button==null||e.button===0)&&e.cancelable)e.preventDefault();
    }
    function togglePocket() {
      const on=!opened;
      set(on);
      if(on&&!reduced()&&button.firstElementChild.animate)shedTears(button);
    }
    let touch, lastHandledTouch=-Infinity;
    // Keep iOS focus through the native touch sequence itself. Preventing
    // pointerdown alone still leaves WebKit's touch-generated focus action.
    button.addEventListener("touchstart",e=>{
      touch=null;
      const focused=document.activeElement,t=e.changedTouches[0];
      if(e.touches.length!==1||!t||!e.cancelable||focused!==input)return;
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
      panel.addEventListener(type,e=>{if(e.target.closest("button"))preserveFocus(e);},events);
    }
    button.addEventListener("click",e=>{
      if(e.detail&&performance.now()-lastHandledTouch<500)return;
      togglePocket();
    },events);
    panel.addEventListener("click",e=>{
      const b=e.target.closest("button"); if(!b)return;
      if(b.dataset.category){
        const target=b.dataset.category;
        if(needsRecents&&target==="Recents")render();
        goTo(target,true);
      }
      else if(b.dataset.emoji){const item=ids.get(b.dataset.emoji);if(item)select(item);}
    },events);
    document.addEventListener("pointerdown",e=>{if(opened&&!row.contains(e.target))set(false);}, {...events,capture:true});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&opened){e.preventDefault();set(false);button.focus({preventScroll:true});}},events);
    if(!globe)document.addEventListener("mp-chat-view-change",()=>set(false,true),events);
    window.addEventListener("pagehide",()=>set(false,true),events);
    window.addEventListener("hashchange",()=>set(false,true),events);
    input.addEventListener("input",draftMetrics,{...events,capture:true});
    input.addEventListener("input",()=>{if(input.validity.customError)input.setCustomValidity("");},events);
    input.addEventListener("copy",e=>{
      const selected=input.value.slice(input.selectionStart,input.selectionEnd), safe=encode(selected);
      if(e.clipboardData&&safe!==selected){e.clipboardData.setData("text/plain",safe);e.preventDefault();}
    },events);
    if(!globe)catalog().then(data=>{
      if(!data||scope.signal.aborted)return;
      observer=observe(chat);
      warmSprites();
      focusFont();
      if(!grid.childElementCount)render();
    });
    if(window.ResizeObserver){resize=new ResizeObserver(()=>{
      if(!opened||panel.hidden)return;
      sizeCells();
    });resize.observe(panel);}
    const handle={input,syncDraft:draftMetrics,close:()=>set(false,true),destroy(){
      set(false,true);cancelAnimationFrame(tabFrame);cancelAnimationFrame(faceFrame);scope.abort();observer?.disconnect();resize?.disconnect();button.remove();panel.remove();
    }};
    if(globe){
      globeMounts.set(row,handle);
      if(!globeObserver){
        const root=document.getElementById("feed-root");
        if(root){globeObserver=new MutationObserver(records=>{
          if(!records.some(r=>r.removedNodes.length))return;
          for(const [form,picker] of globeMounts){if(!form.isConnected){picker.destroy();globeMounts.delete(form);}}
        });globeObserver.observe(root,{childList:true,subtree:true});}
      }
    }else control=handle;
    return handle;
  }
  window.MPChatEmoji={encode,mount,mountGlobe:(input,options)=>mount(null,input,options),prepareMessage,prepareGlobeText,close:()=>control?.close()};
})();
