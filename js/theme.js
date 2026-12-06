(function () {
  var mq = window.matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    var dark = mq.matches;
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }
  /* A theme-color meta (even "transparent") makes iOS paint a flat status-bar band
     over the sky. Remove any that slipped in so black-translucent can show the rain. */
  var metas = document.querySelectorAll('meta[name="theme-color"]');
  for (var i = 0; i < metas.length; i++) metas[i].parentNode.removeChild(metas[i]);
  /* Standalone / PWA: dock sits just above the home indicator. Set early so the first paint is already low. */
  if (navigator.standalone || (window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches))) {
    document.documentElement.classList.add("mp-standalone");
    /* Don't let the document canvas color become iOS's status-bar fill. */
    document.documentElement.style.background = "transparent";
  }
  /* Stars stills are AVIF (speed pass, Dec 2026). A browser that can't decode AVIF fires error: load the .jpg twin. */
  document.addEventListener("error", function (e) {
    var t = e.target;
    if (t && t.tagName === "IMG" && /\/img\/stars-[\w-]+\.avif(\?|$)/.test(t.src)) t.src = t.src.replace(/\.avif(\?|$)/, ".jpg$1");
  }, true);
  apply();
  if (mq.addEventListener) mq.addEventListener("change", apply);
  else if (mq.addListener) mq.addListener(apply);
})();
