/* Isolated visual prototype. No production APIs, install prompt or writes. */
(() => {
  // Preview-only override; otherwise follow iPhone appearance.
  const appearance = new URL(location.href).searchParams.get("theme");
  document.documentElement.dataset.theme = /^(dark|light)$/.test(appearance || "") ? appearance : (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  const card = document.querySelector(".st-install");
  if (!card) return;
  const steps = JSON.parse(card.dataset.steps), summary = card.querySelector("summary");
  const art = card.querySelector(".st-guide-art"), guide = card.querySelector(".st-guide");
  const pager = card.querySelector(".st-guide-pager");
  const indicator = document.createElement("div");
  indicator.className = "st-guide-indicator";
  indicator.setAttribute("role","group");
  indicator.setAttribute("aria-label","Install steps");
  const dots = steps.map(([title],index)=>{
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label","Step " + (index + 1) + ": " + title);
    indicator.append(button);
    return button;
  });
  const marks = document.createElement("span");
  marks.className = "st-indicator-marks";
  marks.setAttribute("aria-hidden","true");
  steps.forEach(()=>marks.append(document.createElement("i")));
  indicator.append(marks);
  summary.after(indicator);
  pager.remove();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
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
    html body #shop-grid .st-install[open] { position: relative; margin-top: 0; padding-block: 3px 9px; }
    html body #shop-grid .st-install[open] .a2hs { min-height: 44px; padding-block: 5px; padding-inline-end: 70px; gap: 9px; }
    .st-install[open] .a2hs-ico { width: 32px; height: 32px; flex: 0 0 32px; }
    .st-install[open] .a2hs-ico img { display: block; width: 32px; height: 32px; border-radius: 7px;
      clip-path: path("M16 0C22.93 0 26.67 0 29.33 2.67C32 5.33 32 9.07 32 16C32 22.93 32 26.67 29.33 29.33C26.67 32 22.93 32 16 32C9.07 32 5.33 32 2.67 29.33C0 26.67 0 22.93 0 16C0 9.07 0 5.33 2.67 2.67C5.33 0 9.07 0 16 0Z"); }
    .st-guide { padding-top: 5px; }
    .st-guide-indicator { position: absolute; inset-block-start: 3px; inset-inline-end: 5px; height: 44px; display: flex; align-items: center; z-index: 1; }
    .st-install:not([open]) .st-guide-indicator { display: none; }
    .st-guide-indicator button { appearance: none; width: 24px; height: 44px; padding: 0; display: grid; place-items: center; border: 0; background: transparent; color: var(--ink); cursor: pointer; }
    .st-indicator-marks { position: absolute; top: 50%; left: 50%; width: max-content; display: flex; align-items: center; gap: 6px; transform: translate(-50%,-50%); pointer-events: none; color: var(--ink); }
    .st-guide-indicator[data-page="1"] .st-indicator-marks { margin-left: -2px; }
    .st-guide-indicator[data-page="3"] .st-indicator-marks { margin-left: 2px; }
    .st-indicator-marks i { display: block; width: 5px; height: 5px; border-radius: 999px; background: currentColor; opacity: .38; }
    .st-indicator-marks .on { width: 14px; opacity: 1; }
    .st-guide-indicator button:focus-visible { outline: 1px solid currentColor; outline-offset: -5px; border-radius: 8px; }
    .st-guide-art { height: 116px; justify-items: center; transition: height 220ms cubic-bezier(.24,.72,.27,1); }
    .st-guide-art[data-step="1"] { height: 53px; }
    .st-safari-visual { display: block; max-width: min(100%, 310px); max-height: 128px; width: auto; height: auto; pointer-events: none; }
    .st-guide-art .st-safari-visual { align-self: center; margin-block: -7px; }
    @media (prefers-reduced-motion: reduce) { .st-guide-art { transition: none; } }
  `;
  document.head.append(css);
  let page = 0, size, motion, serial = 0, swipe;
  guide.setAttribute("role","region");
  guide.setAttribute("aria-label","iPhone install steps");
  card.querySelector(".st-guide-meta").setAttribute("aria-live","polite");
  function paint(direction = 0) {
    const [title, copy] = steps[page];
    card.querySelector(".st-guide-meta").textContent = "Step " + (page + 1) + " of " + steps.length;
    card.querySelector("h2").textContent = title;
    card.querySelector(".st-guide-copy").textContent = copy;
    art.dataset.step = String(page + 1);
    art.replaceChildren(visuals[page]);
    indicator.dataset.page = String(page + 1);
    dots.forEach((dot,index)=>{
      marks.children[index].classList.toggle("on",index===page);
      if(index===page)dot.setAttribute("aria-current","step");
      else dot.removeAttribute("aria-current");
    });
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
  dots.forEach((dot,index)=>dot.addEventListener("click",()=>{if(index!==page)go(index-page);}));
  card.addEventListener("keydown",ev=>{
    if(!card.open)return;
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
