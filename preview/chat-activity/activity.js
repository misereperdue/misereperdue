document.documentElement.dataset.theme=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";
document.addEventListener("DOMContentLoaded",()=>{
  const root=document.documentElement;
  const bubble=document.getElementById("activity-bubble");
  for(const [id,key] of [["demo-fm","fm"],["demo-unread","unread"]]){
    const toggle=document.getElementById(id);
    toggle.addEventListener("click",()=>{
      bubble.dataset[key]=String(bubble.dataset[key]!=="true");
      toggle.setAttribute("aria-pressed",bubble.dataset[key]);
      const label=bubble.dataset.fm==="true"?"Misery FM is live":"Latest Powers: Sphere, then Glow";
      bubble.setAttribute("aria-label",label+(bubble.dataset.unread==="true"?"; unread notification":""));
    });
  }
  const theme=document.getElementById("demo-theme");
  const tools=document.querySelector(".preview-tools");
  function updateThemeLabel(){
    theme.textContent=root.dataset.theme==="dark"?"Light mode":"Dark mode";
  }
  function seatTranscript(){
    root.style.setProperty("--preview-clear",Math.ceil(innerHeight-tools.getBoundingClientRect().top)+"px");
  }
  theme.addEventListener("click",()=>{
    root.dataset.theme=root.dataset.theme==="dark"?"light":"dark";
    updateThemeLabel();
  });
  if(typeof ResizeObserver==="function")new ResizeObserver(seatTranscript).observe(tools);
  addEventListener("resize",seatTranscript);
  updateThemeLabel();
  seatTranscript();
});
