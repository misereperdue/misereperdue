document.documentElement.dataset.theme=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";
document.addEventListener("DOMContentLoaded",()=>{
(() => {
  const root=document.documentElement;
  const button=document.getElementById("activity-bubble");
  const caption=document.getElementById("active-description");
  const theme=document.getElementById("demo-theme");
  const play=document.getElementById("demo-play");
  const choices=[...document.querySelectorAll("[data-state]")];
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const examples=[
    {id:"visual-power",text:"Sphere power purchased"},
    {id:"visual-notify",text:"New notification"},
    {id:"visual-fm",text:"misery fm is live"}
  ];
  let current=0, face=button.firstElementChild, timer, paused=reduce.matches;
  function repaintLabels(){
    caption.textContent=examples[current].text;
    choices.forEach((item,i)=>item.setAttribute("aria-pressed",String(i===current)));
    play.textContent=paused?"Auto-cycle":"Pause";
    play.setAttribute("aria-pressed",String(!paused));
    theme.textContent=root.dataset.theme==="dark"?"Light mode":"Dark mode";
  }
  function refreshTimer(){
    clearTimeout(timer);
    if(!paused&&!document.hidden)timer=setTimeout(()=>setState((current+1)%examples.length),4200);
  }
  function setState(next){
    if(next!==current){
      current=next;
      const old=face;
      const fromOpacity=Number(getComputedStyle(old).opacity);
      const fromTransform=getComputedStyle(old).transform;
      old.getAnimations().forEach(a=>a.cancel());
      [...button.children].forEach(n=>{if(n!==old)n.remove();});
      face=document.createElement("span");
      face.className="activity-swap";
      face.dataset.visual=String(next);
      face.setAttribute("aria-hidden","true");
      face.append(document.getElementById(examples[next].id).content.cloneNode(true));
      button.append(face);
      if(!reduce.matches && face.animate){
        const curve="cubic-bezier(.22,.61,.36,1)";
        old.animate([{opacity:fromOpacity,transform:fromTransform},{opacity:0,transform:"translateY(-6px) scale(.92)"}],
          {duration:180,easing:"ease-in",fill:"both"}).finished.then(()=>old.remove(),()=>old.remove());
        face.animate([{opacity:0,transform:"translateY(6px) scale(.92)"},{opacity:1,transform:"none"}],
          {duration:260,easing:curve});
      }else old.remove();
      repaintLabels();
    }
    refreshTimer();
  }
  button.addEventListener("click",()=>setState((current+1)%examples.length));
  choices.forEach((item,i)=>item.addEventListener("click",()=>setState(i)));
  play.addEventListener("click",()=>{paused=!paused;repaintLabels();refreshTimer();});
  theme.addEventListener("click",()=>{root.dataset.theme=root.dataset.theme==="dark"?"light":"dark";repaintLabels();});
  reduce.addEventListener("change",()=>{if(reduce.matches)paused=true;repaintLabels();refreshTimer();});
  document.addEventListener("visibilitychange",refreshTimer);
  const tools=document.querySelector(".preview-tools");
  function seatTranscript(){
    root.style.setProperty("--preview-clear",Math.ceil(innerHeight-tools.getBoundingClientRect().top)+"px");
  }
  if(typeof ResizeObserver==="function")new ResizeObserver(seatTranscript).observe(tools);
  addEventListener("resize",seatTranscript);
  repaintLabels();seatTranscript();refreshTimer();
})();

});
