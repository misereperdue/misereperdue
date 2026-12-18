document.documentElement.dataset.theme=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";
document.addEventListener("DOMContentLoaded",()=>{
  const root=document.documentElement;
  const bubble=document.getElementById("activity-bubble");
  const choices=[...document.querySelectorAll("[data-demo-visual]")];
  const label={
    powers:["Latest Powers: Sphere, then Glow","Sample Powers: Sphere and Glow"],
    fm:["Misery FM is live","Misery FM live · sample cover"],
    notice:["Unread notification","Unread notification · separate animation"]
  };
  const caption=document.getElementById("demo-caption");
  for(const button of choices){
    button.addEventListener("click",()=>{
      const key=button.dataset.demoVisual;
      bubble.dataset.visual=key;
      bubble.setAttribute("aria-label",label[key][0]);
      caption.textContent=label[key][1];
      for(const choice of choices)choice.setAttribute("aria-pressed",String(choice===button));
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
