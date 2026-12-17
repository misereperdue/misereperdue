/* Isolated visual prototype. No production APIs, install prompt or writes. */
(() => {
  // Preview-only override; otherwise follow iPhone appearance.
  const appearance = new URL(location.href).searchParams.get("theme");
  document.documentElement.dataset.theme = /^(dark|light)$/.test(appearance || "") ? appearance : (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  const card = document.querySelector(".st-install");
  if (!card) return;
  const steps = JSON.parse(card.dataset.steps), summary = card.querySelector("summary");
  const art = card.querySelector(".st-guide-art"), guide = card.querySelector(".st-guide");
  const prev = card.querySelector(".st-prev-step"), next = card.querySelector(".st-next-step");
  const dots = [...card.querySelectorAll(".st-guide-dots i")];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const icons = {back:"M14 6 8 12l6 6",next:"m10 6 6 6-6 6",done:"m5 12 4 4 10-10"};
  const visualDescriptions = [
    "Safari address bar with the three-line Page Menu button highlighted",
    "Safari Page Menu with the Share row highlighted",
    "iOS share sheet with Add to Home Screen highlighted"
  ];
  const visuals = visualDescriptions.map((alt, index) => {
    const img = new Image();
    img.className = "st-safari-visual";
    img.src = "/img/install-guide-test/" + document.documentElement.dataset.theme + "-" + (index + 1) + ".svg";
    img.alt = alt;
    img.draggable = false;
    return img;
  });
  const css = document.createElement("style");
  css.textContent = `
    html body #shop-grid .st-install[open] { padding-block: 0 5px; }
    html body #shop-grid .st-install[open] .a2hs { min-height: 44px; padding-block: 5px; gap: 9px; }
    .st-install[open] .a2hs-ico { width: 32px; height: 32px; flex: 0 0 32px; }
    .st-install[open] .a2hs-ico img { display: block; width: 32px; height: 32px; border-radius: 7px;
      clip-path: path("M16 0C22.93 0 26.67 0 29.33 2.67C32 5.33 32 9.07 32 16C32 22.93 32 26.67 29.33 29.33C26.67 32 22.93 32 16 32C9.07 32 5.33 32 2.67 29.33C0 26.67 0 22.93 0 16C0 9.07 0 5.33 2.67 2.67C5.33 0 9.07 0 16 0Z"); }
    .st-guide { padding-top: 0; }
    .st-guide-art { height: 116px; justify-items: center; transition: height 220ms cubic-bezier(.24,.72,.27,1); }
    .st-guide-art[data-step="1"] { height: 62px; }
    .st-safari-visual { display: block; max-width: min(100%, 310px); max-height: 128px; width: auto; height: auto; pointer-events: none; }
    .st-guide-art .st-safari-visual { align-self: center; margin-block: -7px; }
    @media (prefers-reduced-motion: reduce) { .st-guide-art { transition: none; } }
  `;
  document.head.append(css);
  let page = 0, size, motion, serial = 0, swipe;
  guide.setAttribute("role","region");
  guide.setAttribute("aria-label","iPhone install steps");
  card.querySelector(".st-guide-meta").setAttribute("aria-live","polite");
  function icon(name) {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
  }
  function paint(direction = 0) {
    const [title, copy] = steps[page];
    card.querySelector(".st-guide-meta").textContent = "Step " + (page + 1) + " of " + steps.length;
    card.querySelector("h2").textContent = title;
    card.querySelector(".st-guide-copy").textContent = copy;
    art.dataset.step = String(page + 1);
    art.replaceChildren(visuals[page]);
    dots.forEach((dot,index)=>dot.classList.toggle("on",index===page));
    prev.disabled = page===0;
    prev.setAttribute("aria-label","Previous step");
    prev.innerHTML=icon("back");
    const last = page===steps.length-1;
    next.setAttribute("aria-label",last?"Done":"Next step");
    next.innerHTML=icon(last?"done":"next");
    motion?.cancel();
    if (direction && !reduce.matches && art.animate) {
      motion=art.animate([{opacity:.35,transform:"translateX("+direction*10+"px)"},{opacity:1,transform:"none"}],{duration:220,easing:"cubic-bezier(.22,.7,.3,1)"});
    }
  }
  function toggle(open) {
    if(card.open===open)return;
    const old=card.getBoundingClientRect().height;
    const id=++serial;
    size?.cancel();
    card.style.height="";
    card.open=open;
    card.classList.toggle("mp-cd-box",open);
    if(!open){page=0;paint();}
    const end=card.getBoundingClientRect().height;
    if(!reduce.matches && card.animate){
      card.style.overflow="hidden";
      size=card.animate([{height:old+"px"},{height:end+"px"}],{duration:320,easing:"cubic-bezier(.24,.72,.27,1)",fill:"both"});
      size.finished.catch(()=>{}).then(()=>{if(id!==serial)return;size.cancel();card.style.overflow="";});
    }
  }
  function go(delta) {
    const target=page+delta;
    if(target>=0&&target<steps.length){page=target;paint(delta);}
  }
  summary.addEventListener("click",ev=>{ev.preventDefault();toggle(!card.open);});
  prev.addEventListener("click",()=>go(-1));
  next.addEventListener("click",()=>{if(page===steps.length-1){toggle(false);summary.focus({preventScroll:true});}else go(1);});
  guide.addEventListener("keydown",ev=>{
    if(ev.key==="ArrowRight"||ev.key==="ArrowLeft"){ev.preventDefault();go(ev.key==="ArrowRight"?1:-1);}
  });
  art.addEventListener("pointerdown",ev=>{swipe={id:ev.pointerId,x:ev.clientX,y:ev.clientY};},{passive:true});
  art.addEventListener("pointercancel",()=>{swipe=null;},{passive:true});
  art.addEventListener("pointerup",ev=>{
    if(!swipe||swipe.id!==ev.pointerId)return;
    const x=ev.clientX-swipe.x,y=ev.clientY-swipe.y;
    swipe=null;
    if(Math.abs(x)>34&&Math.abs(x)>Math.abs(y)*1.35)go(x<0?1:-1);
  },{passive:true});
  paint();
})();
