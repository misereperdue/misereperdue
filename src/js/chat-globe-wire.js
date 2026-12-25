/* Small rendering of the Shop Globe tile’s tilted wireframe, without member pins or Shop dependencies. */
(function () {
  "use strict";
  var active, angles = new WeakMap();
  window.MPChatGlobeWire = function (cv) {
    if (!cv || !cv.getContext || active?.canvas === cv) return;
    if (active) active.stop();
    var ctx = cv.getContext("2d");
    if (!ctx) return;
    var reduced = matchMedia("(prefers-reduced-motion: reduce)"),
      theme = document.documentElement, visible = false, raf = 0, last = 0, dirty = true, stopped = false,
      W = 0, H = 0, dpr = 1, rgb, ct = Math.cos(.38), st = Math.sin(.38), cr = Math.cos(-.41), sr = Math.sin(-.41);
    // Unit sphere geometry is invariant. Project once per frame and reuse both
    // hemisphere passes instead of recomputing trig for every sampled vertex.
    var mesh=[];
    function makeCurve(n,lat,lon,meridian,equator){
      var points=new Float64Array((n+1)*3),screen=new Float64Array(points.length);
      for(var i=0;i<=n;i++){var la=meridian?-Math.PI/2+i/n*Math.PI:lat,lo=meridian?lon:i/n*Math.PI*2,c=Math.cos(la),j=i*3;points[j]=c*Math.sin(lo);points[j+1]=Math.sin(la);points[j+2]=c*Math.cos(lo);}
      mesh.push({points:points,screen:screen,meridian:meridian,equator:equator});
    }
    for(var mi=0;mi<12;mi++)makeCurve(72,0,mi/12*Math.PI*2,true,false);
    [-60,-30,0,30,60].forEach(function(lat){makeCurve(120,lat*Math.PI/180,0,false,lat===0);});
    function rgba(a){return "rgba(" + rgb + "," + a + ")";}
    function schedule() {
      if (!raf && !stopped && visible && !document.hidden) raf = requestAnimationFrame(draw);
    }
    function draw(now) {
      raf = 0;
      if (!cv.isConnected) return stop();
      cv.setAttribute("data-lg-ignore", "");
      if (!visible || document.hidden) return;
      if (document.documentElement.classList.contains("mp-ios-scroll")) return;
      if (dirty) {
        var r = cv.getBoundingClientRect();
        if (r.width < 8 || r.height < 8) { retrySize(); return; }
        dpr = Math.min(devicePixelRatio || 1, matchMedia("(pointer: coarse)").matches ? 1.5 : 2);
        W = r.width; H = r.height;
        if (cv.width !== Math.round(W*dpr)) cv.width = Math.round(W*dpr);
        if (cv.height !== Math.round(H*dpr)) cv.height = Math.round(H*dpr);
        rgb = (getComputedStyle(cv).color.match(/[\d.]+/g) || [169,215,245]).slice(0,3).join(",");
        dirty = false; last = 0;
      }
      // Compensate for a small canvas without asking the phone to repaint at 60/120Hz.
      if (!reduced.matches && last && now - last < 40) return schedule();
      // Resume from the last visible longitude after a detached chat.
      var angle = angles.get(cv) ?? .6;
      if (!reduced.matches && last) angle += Math.min(80,now-last)*Math.PI/12000;
      angles.set(cv,angle);
      last = now;
      var R = Math.min(W,H)*.59, cx = W*.55, cy = H*.56, rot = angle;
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
      var body=ctx.createRadialGradient(cx-R*.35,cy-R*.4,R*.1,cx,cy,R);
      body.addColorStop(0,rgba(.1));body.addColorStop(1,rgba(.02));ctx.fillStyle=body;ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.fill();
      var cosRot=Math.cos(rot),sinRot=Math.sin(rot);
      mesh.forEach(function(line){
        var p=line.points,out=line.screen;
        for(var j=0;j<p.length;j+=3){var x=p[j]*cosRot+p[j+2]*sinRot,z=p[j+2]*cosRot-p[j]*sinRot,y2=p[j+1]*ct-z*st;
          out[j]=cx+(x*cr-y2*sr)*R;out[j+1]=cy-(x*sr+y2*cr)*R;out[j+2]=p[j+1]*st+z*ct;}
      });
      for(var pass=0;pass<2;pass++){
        var front=pass===1;
        mesh.forEach(function(line){
          ctx.beginPath();var pen=false,p=line.screen;
          for(var j=0;j<p.length;j+=3){var on=front?p[j+2]>=0:p[j+2]<0;if(on){if(pen)ctx.lineTo(p[j],p[j+1]);else{ctx.moveTo(p[j],p[j+1]);pen=true;}}else pen=false;}
          ctx.strokeStyle=rgba(front?(line.meridian ? .7 : line.equator ? .85 : .6):(line.meridian ? .14 : .12));
          ctx.lineWidth=front?(line.meridian?1.1:line.equator?1.4:1):.8;ctx.stroke();
        });
      }
      // outline
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(0.8);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      if (!cv.dataset.ready) cv.dataset.ready = "1";
      if (!reduced.matches) schedule();
    }
    // A canvas that has no box yet (hidden tab, not laid out) is retried for a
    // short while so its first frame is painted before it can be shown.
    var sizeTries = 0, sizeTimer = 0;
    function retrySize() {
      if (stopped || sizeTimer || sizeTries++ > 40) return;
      sizeTimer = setTimeout(function () { sizeTimer = 0; if (!stopped && cv.isConnected) { dirty = true; draw(performance.now()); } }, 50);
    }
    function update() {
      dirty = true;
      // ResizeObserver runs after layout but before paint: draw now so a tile
      // that just got its box never paints the 2D fallback first.
      if (!cv.dataset.ready && cv.isConnected) { visible = true; draw(performance.now()); return; }
      schedule();
    }
    function onVis() {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else schedule();
    }
    var io = window.IntersectionObserver ? new IntersectionObserver(function(entries){
      if (!cv.isConnected) return stop();
      visible = entries[0].isIntersecting;
      if (visible && !cv.dataset.ready) { dirty = true; draw(performance.now()); }
      else if (visible) schedule();
      else { cancelAnimationFrame(raf); raf = 0; }
    }) : null;
    var ro = window.ResizeObserver ? new ResizeObserver(update) : null;
    var mo = new MutationObserver(update);
    function stop() {
      stopped = true; cancelAnimationFrame(raf);
      clearTimeout(sizeTimer);
      io?.disconnect();ro?.disconnect();mo.disconnect();
      document.removeEventListener("visibilitychange",onVis);
      reduced.removeEventListener?.("change",update);
      if (active?.canvas === cv) active = null;
    }
    active = {canvas:cv,stop:stop};
    // per dc: the Chats Globe tile must never show the flat 2D vector first.
    // Paint the first frame now, even while the tile is off screen, so the
    // canvas is ready before the inbox is ever shown (no wait for the
    // IntersectionObserver callback or the next animation frame).
    visible = true;
    draw(performance.now());
    if (io) io.observe(cv); else schedule();
    ro?.observe(cv);mo.observe(theme,{attributes:true,attributeFilter:["data-theme","class"]});
    document.addEventListener("visibilitychange",onVis);
    reduced.addEventListener?.("change",update);
  };
  document.dispatchEvent(new Event("mp-chat-globe-wire"));
})();
