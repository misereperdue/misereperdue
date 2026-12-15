/* Preview-only local test. No requests or storage. */
(() => {
  const installed = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  const readout = document.createElement("output");
  readout.setAttribute("aria-label", "Home Screen viewport");
  readout.style.cssText = "position:fixed;z-index:9999;top:calc(env(safe-area-inset-top,0px) + 6px);left:10px;right:10px;padding:8px 10px;border-radius:10px;background:#111a32;color:#edfffc;font:600 12px/1.4 system-ui;white-space:pre-line;pointer-events:none";
  const line = document.createElement("div");
  line.setAttribute("aria-hidden","true");
  line.style.cssText = "position:fixed;z-index:9999;inset:auto 0 0;height:2px;background:#50ffe0;pointer-events:none";
  document.body.append(readout,line);
  const read = () => {
    const visible = Math.round(window.visualViewport?.height ?? innerHeight);
    const fixed = Math.round(line.getBoundingClientRect().bottom);
    readout.textContent = (installed ? "Edge Test · Home Screen" : "Edge Test · Safari tab") +
      "\nScreen " + screen.height + " · page " + innerHeight +
      " · visible " + visible + " · edge " + fixed +
      (installed ? "" : "\nUse Share → Add to Home Screen, then open Edge Test.");
  };
  window.addEventListener("resize",read,{passive:true});
  window.addEventListener("pageshow",read,{passive:true});
  window.visualViewport?.addEventListener("resize",read,{passive:true});
  read();
})();
