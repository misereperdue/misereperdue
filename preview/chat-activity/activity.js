document.documentElement.dataset.theme=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";
document.addEventListener("DOMContentLoaded",()=>{
  const root=document.documentElement;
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
