// Approved Globe animation, shared by the feed header.
if(!customElements.get('dotted-globe'))customElements.define('dotted-globe',class extends HTMLElement{
 connectedCallback(){
 const c=document.createElement('canvas'),g=c.getContext('2d'),m=matchMedia('(prefers-reduced-motion: reduce)')
 this.style.display ||= 'inline-block'
 if(!this.style.width)this.style.width='128px'
 this.setAttribute('role','img');this.setAttribute('aria-label','Globe')
 c.style.cssText='display:block;width:100%;aspect-ratio:144/46;filter:drop-shadow(0 0 1.5px currentColor)'
 this.replaceChildren(c)
 // Uppercase curves use the same 120-unit cap and rounded stroke centerlines as Chats.
 const outline=[[36,85],[36,87],[36,89],[36,92],[36,95],[36,97],[36,99],[37,78],[37,80],[37,82],[37,102],[37,104],[37,106],[38,71],[38,73],[38,75],[38,109],[38,111],[38,113],[39,69],[39,115],[40,65],[40,67],[40,117],[40,119],[41,63],[41,121],[42,61],[42,123],[43,58],[43,60],[43,124],[43,126],[44,56],[44,128],[45,55],[45,129],[46,53],[46,131],[47,52],[47,132],[48,50],[48,134],[49,49],[49,135],[50,48],[50,136],[52,46],[52,138],[53,45],[53,139],[54,44],[54,140],[55,43],[55,141],[56,42],[56,142],[58,41],[58,143],[59,40],[59,144],[60,39],[60,145],[62,38],[62,146],[63,37],[63,147],[65,37],[65,147],[66,36],[66,148],[67,35],[67,149],[69,35],[69,149],[70,34],[70,150],[72,34],[72,150],[73,33],[73,151],[75,33],[75,151],[76,33],[76,151],[78,32],[78,152],[79,32],[79,152],[81,32],[81,152],[82,32],[82,152],[84,32],[84,152],[85,32],[85,152],[87,32],[87,152],[88,32],[88,152],[90,32],[90,152],[91,32],[91,152],[93,33],[93,151],[94,33],[94,151],[96,33],[96,151],[97,34],[97,150],[99,34],[99,150],[100,35],[100,149],[101,35],[101,149],[103,36],[103,148],[104,36],[104,148],[106,37],[106,147],[107,38],[107,146],[108,38],[108,146],[109,39],[109,145],[111,40],[111,144],[112,41],[112,143],[113,42],[113,142],[114,43],[114,141],[115,44],[115,140],[117,45],[117,139],[118,47],[118,137],[119,48],[119,136],[120,49],[120,135],[121,50],[121,134],[122,52],[122,53],[122,131],[122,132],[123,55],[123,129],[124,56],[124,128],[92,94],[93,94],[95,94],[96,94],[98,94],[99,94],[100,94],[102,94],[103,94],[105,94],[106,94],[107,94],[109,94],[110,94],[111,94],[113,94],[114,94],[116,94],[117,94],[118,94],[120,94],[121,94],[123,94],[124,94],[124,95],[124,97],[124,98],[124,100],[124,101],[124,102],[124,104],[124,105],[124,106],[124,108],[124,109],[124,110],[124,112],[124,113],[124,115],[124,116],[124,117],[124,119],[124,120],[124,122],[124,123],[124,124],[124,126],[124,127],[164,32],[164,33],[164,35],[164,36],[164,38],[164,39],[164,40],[164,42],[164,43],[164,44],[164,46],[164,47],[164,49],[164,50],[164,51],[164,53],[164,54],[164,56],[164,57],[164,58],[164,60],[164,61],[164,62],[164,64],[164,65],[164,67],[164,68],[164,69],[164,71],[164,72],[164,74],[164,75],[164,76],[164,78],[164,79],[164,80],[164,82],[164,83],[164,85],[164,86],[164,87],[164,89],[164,90],[164,92],[164,93],[164,94],[164,96],[164,97],[164,98],[164,100],[164,101],[164,103],[164,104],[164,105],[164,107],[164,108],[164,110],[164,111],[164,112],[164,114],[164,115],[164,116],[164,118],[164,119],[164,121],[164,122],[164,123],[164,125],[164,126],[164,128],[164,129],[164,130],[164,132],[164,133],[164,134],[164,136],[164,137],[164,139],[164,140],[164,141],[164,143],[165,144],[165,145],[166,146],[167,147],[168,148],[169,149],[170,150],[171,151],[172,151],[173,152],[175,152],[176,152],[177,152],[179,152],[180,152],[181,152],[183,152],[184,152],[186,152],[187,152],[188,152],[190,152],[191,152],[192,152],[194,152],[195,152],[197,152],[198,152],[199,152],[201,152],[202,152],[203,152],[205,152],[206,152],[208,152],[209,152],[210,152],[212,152],[213,152],[214,152],[216,152],[217,152],[219,152],[220,152],[221,152],[223,152],[224,152],[343,92],[343,93],[343,95],[343,96],[343,98],[343,99],[343,100],[342,102],[342,103],[342,104],[342,106],[342,107],[341,109],[341,110],[341,111],[341,113],[340,114],[340,115],[340,116],[339,118],[339,119],[338,120],[338,121],[337,123],[337,124],[336,125],[336,126],[335,127],[335,128],[334,129],[334,131],[333,132],[332,133],[332,134],[331,135],[330,136],[330,137],[329,138],[328,138],[328,139],[327,140],[326,141],[325,142],[325,143],[324,143],[323,144],[322,145],[321,145],[321,146],[320,147],[319,147],[318,148],[317,148],[316,149],[315,149],[314,149],[314,150],[313,150],[312,151],[311,151],[310,151],[309,151],[308,152],[307,152],[306,152],[305,152],[304,152],[303,152],[302,152],[301,152],[300,152],[299,152],[298,152],[297,151],[296,151],[295,151],[294,151],[293,150],[292,150],[292,149],[291,149],[290,149],[289,148],[288,148],[287,147],[286,147],[285,146],[285,145],[284,145],[283,144],[282,143],[281,143],[281,142],[280,141],[279,140],[278,139],[278,138],[277,138],[276,137],[276,136],[275,135],[274,134],[274,133],[273,132],[272,131],[272,129],[271,128],[271,127],[270,126],[270,125],[269,124],[269,123],[268,121],[268,120],[267,119],[267,118],[266,116],[266,115],[266,114],[265,113],[265,111],[265,110],[265,109],[264,107],[264,106],[264,104],[264,103],[264,102],[263,100],[263,99],[263,98],[263,96],[263,95],[263,93],[263,92],[263,91],[263,89],[263,88],[263,86],[263,85],[263,84],[264,82],[264,81],[264,80],[264,78],[264,77],[265,75],[265,74],[265,73],[265,71],[266,70],[266,69],[266,68],[267,66],[267,65],[268,64],[268,63],[269,61],[269,60],[270,59],[270,58],[271,57],[271,56],[272,55],[272,53],[273,52],[274,51],[274,50],[275,49],[276,48],[276,47],[277,46],[278,46],[278,45],[279,44],[280,43],[281,42],[281,41],[282,41],[283,40],[284,39],[285,39],[285,38],[286,37],[287,37],[288,36],[289,36],[290,35],[291,35],[292,35],[292,34],[293,34],[294,33],[295,33],[296,33],[297,33],[298,32],[299,32],[300,32],[301,32],[302,32],[303,32],[304,32],[305,32],[306,32],[307,32],[308,32],[309,33],[310,33],[311,33],[312,33],[313,34],[314,34],[314,35],[315,35],[316,35],[317,36],[318,36],[319,37],[320,37],[321,38],[321,39],[322,39],[323,40],[324,41],[325,41],[325,42],[326,43],[327,44],[328,45],[328,46],[329,46],[330,47],[330,48],[331,49],[332,50],[332,51],[333,52],[334,53],[334,55],[335,56],[335,57],[336,58],[336,59],[337,60],[337,61],[338,63],[338,64],[339,65],[339,66],[340,68],[340,69],[340,70],[341,71],[341,73],[341,74],[341,75],[342,77],[342,78],[342,80],[342,81],[342,82],[343,84],[343,85],[343,86],[343,88],[343,89],[343,91],[382,32],[382,33],[382,35],[382,36],[382,38],[382,39],[382,40],[382,42],[382,43],[382,45],[382,46],[382,47],[382,49],[382,50],[382,52],[382,53],[382,54],[382,56],[382,57],[382,59],[382,60],[382,61],[382,63],[382,64],[382,65],[382,67],[382,68],[382,70],[382,71],[382,72],[382,74],[382,75],[382,77],[382,78],[382,79],[382,81],[382,82],[382,84],[382,85],[382,86],[382,88],[382,89],[382,91],[382,92],[382,93],[382,95],[382,96],[382,98],[382,99],[382,100],[382,102],[382,103],[382,105],[382,106],[382,107],[382,109],[382,110],[382,112],[382,113],[382,114],[382,116],[382,117],[382,119],[382,120],[382,121],[382,123],[382,124],[382,125],[382,127],[382,128],[382,130],[382,131],[382,132],[382,134],[382,135],[382,137],[382,138],[382,139],[382,141],[382,142],[382,144],[382,145],[382,146],[382,148],[382,149],[382,151],[382,152],[383,32],[385,32],[386,32],[388,32],[389,32],[390,32],[392,32],[393,32],[394,32],[396,32],[397,32],[399,32],[400,32],[401,32],[403,32],[404,32],[405,32],[407,32],[408,32],[410,32],[411,32],[412,32],[414,32],[415,32],[417,32],[418,33],[419,33],[421,33],[422,34],[423,34],[424,35],[426,35],[427,36],[428,36],[429,37],[430,38],[431,38],[433,39],[434,40],[435,41],[436,42],[436,43],[437,44],[438,45],[439,46],[440,47],[440,48],[441,49],[441,50],[442,52],[442,53],[443,54],[443,55],[443,56],[444,58],[444,59],[444,60],[444,61],[444,63],[444,64],[444,65],[444,66],[443,68],[443,69],[443,70],[442,71],[442,72],[441,74],[441,75],[440,76],[440,77],[439,78],[438,79],[437,80],[436,81],[436,82],[435,83],[434,84],[433,85],[431,86],[430,86],[429,87],[428,88],[427,88],[426,89],[424,89],[423,90],[422,90],[421,91],[419,91],[418,91],[417,92],[415,92],[414,92],[412,92],[411,92],[410,92],[408,92],[407,92],[405,92],[404,92],[403,92],[401,92],[400,92],[399,92],[397,92],[396,92],[394,92],[393,92],[392,92],[390,92],[389,92],[388,92],[386,92],[385,92],[383,92],[398,92],[416,92],[418,92],[419,92],[421,92],[422,93],[423,93],[425,93],[426,94],[427,94],[429,94],[430,95],[431,95],[432,96],[433,97],[435,97],[436,98],[437,99],[438,99],[439,100],[440,101],[441,102],[442,103],[443,104],[444,105],[444,106],[445,107],[446,108],[446,109],[447,110],[448,111],[448,112],[448,113],[449,114],[449,115],[449,117],[450,118],[450,119],[450,120],[450,121],[450,123],[450,124],[450,125],[450,126],[449,127],[449,129],[449,130],[448,131],[448,132],[448,133],[447,134],[446,135],[446,136],[445,137],[444,138],[444,139],[443,140],[442,141],[441,142],[440,143],[439,144],[438,145],[437,145],[436,146],[435,147],[433,147],[432,148],[431,149],[430,149],[429,150],[427,150],[426,150],[425,151],[423,151],[422,151],[421,152],[419,152],[418,152],[416,152],[415,152],[414,152],[412,152],[411,152],[410,152],[408,152],[407,152],[405,152],[404,152],[403,152],[401,152],[400,152],[398,152],[397,152],[396,152],[394,152],[393,152],[392,152],[390,152],[389,152],[388,152],[386,152],[385,152],[383,152],[487,32],[487,33],[487,35],[487,36],[487,38],[487,39],[487,40],[487,42],[487,43],[487,45],[487,46],[487,47],[487,49],[487,50],[487,52],[487,53],[487,54],[487,56],[487,57],[487,59],[487,60],[487,61],[487,63],[487,64],[487,65],[487,67],[487,68],[487,70],[487,71],[487,72],[487,74],[487,75],[487,77],[487,78],[487,79],[487,81],[487,82],[487,84],[487,85],[487,86],[487,88],[487,89],[487,91],[487,92],[487,93],[487,95],[487,96],[487,98],[487,99],[487,100],[487,102],[487,103],[487,105],[487,106],[487,107],[487,109],[487,110],[487,112],[487,113],[487,114],[487,116],[487,117],[487,119],[487,120],[487,121],[487,123],[487,124],[487,125],[487,127],[487,128],[487,130],[487,131],[487,132],[487,134],[487,135],[487,137],[487,138],[487,139],[487,141],[487,142],[487,144],[487,145],[487,146],[487,148],[487,149],[487,151],[487,152],[488,32],[490,32],[491,32],[493,32],[494,32],[495,32],[497,32],[498,32],[500,32],[501,32],[502,32],[504,32],[505,32],[507,32],[508,32],[509,32],[511,32],[512,32],[514,32],[515,32],[516,32],[518,32],[519,32],[520,32],[522,32],[523,32],[525,32],[526,32],[527,32],[529,32],[530,32],[532,32],[533,32],[534,32],[536,32],[537,32],[539,32],[540,32],[488,92],[490,92],[491,92],[493,92],[494,92],[495,92],[497,92],[498,92],[499,92],[501,92],[502,92],[504,92],[505,92],[506,92],[508,92],[509,92],[511,92],[512,92],[513,92],[515,92],[516,92],[518,92],[519,92],[520,92],[522,92],[523,92],[524,92],[526,92],[527,92],[529,92],[530,92],[488,152],[490,152],[491,152],[493,152],[494,152],[495,152],[497,152],[498,152],[500,152],[501,152],[502,152],[504,152],[505,152],[507,152],[508,152],[509,152],[511,152],[512,152],[514,152],[515,152],[516,152],[518,152],[519,152],[520,152],[522,152],[523,152],[525,152],[526,152],[527,152],[529,152],[530,152],[532,152],[533,152],[534,152],[536,152],[537,152],[539,152],[540,152]]
 let dots=[],id,last=-100,visible=false
 function resize(){
 const w=Math.round(c.clientWidth*Math.min(devicePixelRatio,4))
 if(!w)return
 c.style.filter="drop-shadow(0 0 "+(c.clientWidth*0.021)+"px currentColor)"
 c.width=w;c.height=Math.round(w*46/144)
 g.setTransform(w/144,0,0,c.height/46,0,0)
 const field=new Float32Array(576*184).fill(1000)
 for(let [a,b] of outline){for(let j=Math.max(0,b-21);j<=Math.min(183,b+21);j++)
 for(let i=a-21;i<=a+21;i++){
 const k=j*576+i
 field[k]=Math.min(field[k],(a-i)**2+(b-j)**2)
 }
 }
 let seed=571
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const step=144/Math.min(137,Math.max(48,Math.floor(w/4.2)))
 dots=[]
 for(let y=23%step;y<46;y+=step)for(let x=72%step;x<144;x+=step){
 const distance=Math.sqrt(field[Math.round(y*4)*576+Math.round(x*4)])/2
 let d=0
 for(const width of [4.2,5.7,6.8,7.8,9,10.4]){
 if(distance<=width)break
 d++
 }
  if(d===6||d===5&&rand()<.86||d===4&&rand()<.42)continue
 dots.push({x,y,r:step*([.414,.38,.34,.27,.21,.14][d]+.09*(rand()-.5)),phase:rand(),speed:1+Math.floor(rand()*3),strength:rand()})
 }
 draw(0)
 }
 function draw(t){
 g.clearRect(0,0,144,46)
 g.fillStyle=getComputedStyle(c).color
 const turn=Math.max(0,Math.min(1,((t+2.3)%7.2-5.6)/1.25))
 const spin=turn*turn*turn*(10-15*turn+6*turn*turn)
 for(let {x,y,r,phase,speed,strength} of dots){
 {
 const u=(x-72)/144-spin,v=(y-23)/23,a=(u-Math.round(u))*Math.PI
 const h=.56*Math.sin(a)*(1-.26*Math.cos(a)**2)+.44*a*2/Math.PI
 x=72+70*h*(1-.04*v*v);y=23+v*22.5*Math.sqrt(1-.68*h*h)
 r*=Math.sqrt(1-.49*h*h)*Math.min(1,Math.cos(a)*9)
 if(r<.01)continue
 }
 const u=(t/3.6+.19*y/46-.37*x/144+1)%1
 const wave=Math.exp(-((u-.43)**2)*100)
 const pulse=Math.pow(.5+.5*Math.cos(2*Math.PI*(phase+t*speed/7.2)),9)*strength
 const radius=r*Math.min(1.36,.91+.26*wave+.48*pulse+.055*Math.sin(2*Math.PI*(t/3.6+x/65+y/41)))
 if(wave+pulse>.08){
 g.globalAlpha=.095*(wave+pulse)
 g.beginPath();g.arc(x,y,3*radius,0,7);g.fill()
 }
 g.globalAlpha=Math.min(1,.87+.15*wave+.23*pulse)
 g.beginPath();g.arc(x,y,radius,0,7);g.fill()
 }
 }


 let elapsed=0
 function frame(now){
  if(now-last>=32){if(last>=0)elapsed+=Math.min(100,now-last)/1000;last=now;draw(elapsed)}
  id=requestAnimationFrame(frame)
 }
 function sync(){
  cancelAnimationFrame(id);last=-100
  if(visible&&!document.hidden&&!m.matches)id=requestAnimationFrame(frame)
  else draw(0)
 }
 const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()})
 const ro=new ResizeObserver(resize)
 const theme=new MutationObserver(()=>draw(m.matches?0:elapsed))
 theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
 ro.observe(c);io.observe(c);m.addEventListener('change',sync);document.addEventListener('visibilitychange',sync)
 this.stop=()=>{cancelAnimationFrame(id);ro.disconnect();io.disconnect();theme.disconnect();m.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync)}
 }
 disconnectedCallback(){this.stop?.()}
});

/* Globe (per dc, #456, #458): a social feed. People post text and/or photos, like with Stars, reply, save posts,
   and use @mentions and #tags. Look per dc (#458): clean Threads/X, a flat list with hairline dividers, avatar
   rails into the reply stack, and refined type.
   Routes: #globe (Latest), #globe/saved, #globe/tag/<tag>, #globe/p<id> (a post).
   Likes are Stars: 1 of your Stars goes to the poster, once per post, never your own.
   Renders into #feed-root (the Globe panel). API: /api/feed (misery-worker). */
(function () {
  "use strict";
  var API = "https://api.misereperdue.com";
  var root = null, list = null, sentinel = null, io = null, pill = null, menuEl = null;
  /* one cache per feed: "all", "saved", "tag:<t>" */
  var F = {};
  var S = { view: "list", feed: "all", tag: "", brand: "", trendBrands: [], postId: null, post: null, trend: [], trendAt: 0 };
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  /* ---------- helpers ---------- */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function btn(cls, html, label) { var b = el("button", cls, html); b.type = "button"; if (label) b.setAttribute("aria-label", label); return b; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function me() { try { return window.MPAuthUser || (window.MPChat && MPChat.getMe && MPChat.getMe()) || null; } catch (e) { return null; } }
  /* signed in but chat hasn't said who yet (token stored, no "mp-auth" so far): show a placeholder, not "Sign in" */
  function authPending() { try { return !me() && window.MPAuthUser === undefined && !!localStorage.getItem("chat_token"); } catch (e) { return false; } }
  function meKey() { var u = me(); return u && u.username ? String(u.username).toLowerCase() : ""; }
  function isOwner() { var u = me(); return !!(u && u.owner); }
  var guestRemovals = new Set(), visibilityBusy = new Set(), feedRefreshTimer = 0;
  // Old cards may predate the visibility field. The signed-in account controls
  // whether the menu is shown; the Worker independently authorizes every change.
  function canSetVisibility(p) { return isOwner() && safeFeedId(p?.id) && p.canSetVisitorVisibility !== false; }
  function safeFeedId(id) { return typeof id === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(id); }
  function blockedForVisitor(id) { return !meKey() && guestRemovals.has(id); }
  function rememberVisitorRemoval(id) {
    if (meKey() || !safeFeedId(id)) return;
    guestRemovals.add(id);
    if (guestRemovals.size > 512) guestRemovals.delete(guestRemovals.values().next().value);
  }
  function lc(s) { return String(s || "").toLowerCase(); }
  function api(path, opts) {
    if (window.MPChat && MPChat.api) return MPChat.api(path, opts);
    return fetch(API + path, { method: (opts && opts.method) || "GET" }).then(function (r) { return r.json(); });
  }
  function media(id) { return API + "/api/media/" + encodeURIComponent(id); }
  function toast(t) { try { window.mpHide && mpHide.toast ? mpHide.toast(t) : alert(t); } catch (e) {} }
  function haptic(n) { try { window.haptic ? window.haptic(n) : navigator.vibrate && navigator.vibrate(n); } catch (e) {} }
  function ago(ts) {
    var s = Math.max(1, Math.floor((Date.now() - (ts || 0)) / 1000));
    if (s < 60) return s + "s"; var m = Math.floor(s / 60); if (m < 60) return m + "m";
    var h = Math.floor(m / 60); if (h < 24) return h + "h"; var d = Math.floor(h / 24); if (d < 7) return d + "d";
    var dt = new Date(ts), now = new Date();
    return dt.toLocaleDateString(void 0, dt.getFullYear() === now.getFullYear() ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
  }
  function fullTime(ts) { var d = new Date(ts || 0); return d.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" }) + " · " + d.toLocaleDateString(void 0, { month: "short", day: "numeric", year: "numeric" }); }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  /* Text: escaped, with links, @mentions and #tags made tappable and line breaks kept. One pass over the raw
     text, so a # inside a link never becomes a tag. */
  var TOKEN = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])|@([A-Za-z0-9_]{1,16})(?![A-Za-z0-9_])|#([A-Za-z0-9_]{1,30})(?![A-Za-z0-9_])/g;
  function rich(text) {
    text = String(text || "");
    var out = "", last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(text))) {
      var pre = m.index ? text.charAt(m.index - 1) : "";
      if (!m[1] && pre && /[A-Za-z0-9_&#\/@.]/.test(pre)) continue;
      if (m[3] && /^\d+$/.test(m[3])) continue;
      out += esc(text.slice(last, m.index));
      if (m[1]) out += '<a href="' + esc(m[1]) + '" target="_blank" rel="noopener nofollow ugc">' + esc(m[1].replace(/^https?:\/\/(www\.)?/, "").slice(0, 38)) + (m[1].replace(/^https?:\/\/(www\.)?/, "").length > 38 ? "…" : "") + "</a>";
      else if (m[2]) out += '<button type="button" class="fd-at" data-u="' + lc(m[2]) + '">@' + esc(lc(m[2])) + "</button>";
      else out += '<button type="button" class="fd-tag" data-t="' + lc(m[3]) + '">#' + esc(m[3]) + "</button>";
      last = TOKEN.lastIndex;
    }
    return (out + esc(text.slice(last))).replace(/\n/g, "<br>");
  }
  var IC = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-ph="skip"';
  /* post actions (star, reply, save, share): one 24 grid, the same optical size and stroke (dc, Dec 3) */
  var ACT = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-ph="skip"';
  var originalMusicNote = '<path d="M9.05181 16.0523L7.44711 16.6596C7.17802 16.7615 7 17.0193 7 17.3071C7 17.7968 7.49439 18.1317 7.94888 17.9498L8.87139 17.5806C9.25105 17.4287 9.5 17.0608 9.5 16.6517V9.5M15.5518 14.5517L13.9471 15.159C13.678 15.2608 13.5 15.5186 13.5 15.8064C13.5 16.2961 13.9944 16.631 14.4489 16.4491L15.3714 16.08C15.751 15.928 16 15.5602 16 15.1511V8.20125M9.5 9.5L16 8.20125M9.5 9.5V8.65872M16 8.20125V7.35063M16 7.35063V6.5L9.5 7.81743V8.65872M16 7.35063L9.5 8.65872"/>';
  var I = {
    reply: '<svg ' + ACT + '><path d="M20 11.6a8 8 0 0 1-11.5 7.2L4.2 20l1.3-4.1A8 8 0 1 1 20 11.6Z"/></svg>',
    /* share (per dc, #462: nicer): the iOS share mark, a box with an arrow rising out of it */
    share: '<svg ' + ACT + '><path d="M9.39584 4.5H8.35417C5.40789 4.5 3.93475 4.5 3.01946 5.37868C2.10417 6.25736 2.10417 7.67157 2.10417 10.5V14.5C2.10417 17.3284 2.10417 18.7426 3.01946 19.6213C3.93475 20.5 5.40789 20.5 8.35417 20.5H12.5608C15.5071 20.5 16.9802 20.5 17.8955 19.6213C18.4885 19.052 18.6973 18.2579 18.7708 17"/><path d="M16.1667 7V3.85355C16.1667 3.65829 16.3316 3.5 16.535 3.5C16.6326 3.5 16.7263 3.53725 16.7954 3.60355L21.5275 8.14645C21.7634 8.37282 21.8958 8.67986 21.8958 9C21.8958 9.32014 21.7634 9.62718 21.5275 9.85355L16.7954 14.3964C16.7263 14.4628 16.6326 14.5 16.535 14.5C16.3316 14.5 16.1667 14.3417 16.1667 14.1464V11H13.1157C8.875 11 7.3125 14.5 7.3125 14.5V12C7.3125 9.23858 9.64435 7 12.5208 7H16.1667Z"/></svg>', /* same Share icon as the profile sheet (per dc) */
    gif: '<svg ' + IC + '><path d="M8 9H5.6C4.15 9 3.5 10.1 3.5 12s.65 3 2.1 3H8v-2.65H6.35M11.7 9v6M20.5 9h-5v6m0-3.1h3.95"/></svg>',
    music: '<svg ' + IC + '><path d="M4.25276 20.302C5.6554 21.5 7.77027 21.5 12 21.5C16.2297 21.5 18.3446 21.5 19.7472 20.302C19.9464 20.1319 20.1319 19.9464 20.302 19.7472C21.5 18.3446 21.5 16.2297 21.5 12C21.5 7.77027 21.5 5.6554 20.302 4.25276C20.1319 4.05358 19.9464 3.86808 19.7472 3.69797C18.3446 2.5 16.2297 2.5 12 2.5C7.77027 2.5 5.6554 2.5 4.25276 3.69797C4.05358 3.86808 3.86808 4.05358 3.69797 4.25276C2.5 5.6554 2.5 7.77027 2.5 12C2.5 16.2297 2.5 18.3446 3.69797 19.7472C3.86808 19.9464 4.05358 20.1319 4.25276 20.302Z"/>' + originalMusicNote + '</svg>',
    // Trace only the note silhouette from the reference; the tile and its shadow aren't part of the glyph.
    musicTool: '<svg viewBox="81.9 88.9 153 153" aria-hidden="true" fill="currentColor"><path d="M138 123.9C138 122 139.2 120.4 141 119.7L207.4 95.8C209.4 95.1 211 96.3 211 98.5V177.8C211 186.2 210.3 194.2 205.1 201.2C200.4 207.5 192.6 212.2 184.8 212.8C177.7 213.4 171.9 210.3 170.3 204.7C167.4 194.4 176.4 183.7 187.2 180C191.5 178.5 195.6 178 199.8 177.9C200.9 177.9 201.5 177.4 201.5 176.2V134.1C201.5 133 200.6 132.6 199.6 133L149.6 150.4C147.9 151 147.1 152.2 147.1 153.9V202.8C147.1 211.2 145.7 217.2 141.2 223.2C135.8 230.5 126.5 235 119 235.3C111.8 235.6 106.2 231.8 105.9 225.3C105.5 215.9 113.2 206.5 122.8 203C127.7 201.2 132.6 200.8 136.7 200.3C137.5 200.2 138 199.5 138 198.6Z"/></svg>',
    search: '<svg ' + IC + '><circle cx="11" cy="11" r="7.25"/><path d="m20.5 20.5-4.25-4.25"/></svg>',
    back: '<svg ' + IC + '><path d="M15 5.5 8.5 12l6.5 6.5"/></svg>',
    bell: '<svg ' + IC + '><path d="M5.16 11.49c-.07 1.4.01 2.88-1.24 3.82A2.3 2.3 0 0 0 3 17.14C3 18.17 3.8 19 4.8 19h14.4c1 0 1.8-.83 1.8-1.86 0-.72-.34-1.4-.92-1.83-1.25-.94-1.16-2.42-1.24-3.82a6.85 6.85 0 0 0-13.68 0Z"/><path d="M15 19a3 3 0 0 1-6 0"/></svg>',
    save: '<svg ' + ACT + '><path d="M6.5 5.6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14.6l-5.5-3.7-5.5 3.7Z"/></svg>',
    visibility: '<svg ' + IC + '><path d="M2.5 12s3.3-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.3 5.5-9.5 5.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.35"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
    photo: '<svg ' + IC + '><rect x="2.5" y="3.5" width="19" height="17" rx="5.25"/><circle cx="8.2" cy="9" r="1.55" fill="currentColor" stroke="none"/><path d="M4.5 18.2l4-3.75a1.7 1.7 0 0 1 2.3-.04l.3.25a1.25 1.25 0 0 0 1.73-.08l2.65-2.77a1.7 1.7 0 0 1 2.46.02l3.46 3.76"/></svg>',
    at: '<svg ' + IC + '><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></svg>',
    hash: '<svg ' + IC + '><path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/></svg>',
    close: '<svg ' + IC + '><path d="M18 6 6 18M6 6l12 12"/></svg>',
    link: '<svg ' + IC + '><path d="M10 13.5a4.5 4.5 0 0 0 6.36.36l3-3a4.5 4.5 0 0 0-6.36-6.36l-1.5 1.5"/><path d="M14 10.5a4.5 4.5 0 0 0-6.36-.36l-3 3a4.5 4.5 0 0 0 6.36 6.36l1.5-1.5"/></svg>',
    trash: '<svg ' + IC + '><path d="m19.5 5.5-.62 10.06c-.16 2.57-.24 3.85-.88 4.77a4 4 0 0 1-1.2 1.13C15.84 22 14.55 22 11.98 22c-2.58 0-3.87 0-4.83-.54a4 4 0 0 1-1.2-1.13c-.64-.93-.72-2.21-.87-4.79L4.5 5.5"/><path d="M3 5.5h18M16.06 5.5l-.68-1.41c-.45-.93-.68-1.4-1.07-1.69a2 2 0 0 0-.27-.17C13.61 2 13.09 2 12.05 2c-1.07 0-1.6 0-2.04.24a2 2 0 0 0-.28.17c-.39.3-.61.78-1.06 1.75L8.06 5.5"/></svg>',
    trend: '<svg ' + IC + '><path d="M3 17 9 11l4 4 8-8"/><path d="M15 7h6v6"/></svg>',
    clock: '<svg ' + IC + '><circle cx="12" cy="12" r="9.25"/><path d="M12 7.5V12l3 2"/></svg>',
    /* a tag with a circular arrow: run the brand check again */
  };
  function star(cls) { return window.MPStar ? MPStar(cls) : '<span class="' + cls + '" aria-hidden="true">★</span>'; }
  function avatarNode(name, info, size) {
    try { if (window.MPChat && MPChat.avatarNode) return MPChat.avatarNode(name, info && info.avatar, size || "sm", info && info.hasAvatarImg ? info.avatarV : void 0); } catch (e) {}
    return directoryAvatar(name, info);
  }
  /* Search summaries can omit avatar metadata. The public avatar route is still
     authoritative, and rendering it here avoids depending on Chat's initialization. */
  function directoryAvatar(name, info) {
    var wrap=el("span","chat-avatar-wrap"), img=el("img","chat-avatar-img sm");
    var username=lc(name), fallback=MPDefaultAvatar.url(username), version=Number(info&&info.avatarV);
    img.alt="";img.decoding="async";img.loading="lazy";img.width=36;img.height=36;
    if (/^[a-z0-9_]{1,16}$/.test(username) && (!info || info.hasAvatarImg !== false)) {
      // Use the actual upload version when known. Unversioned search authors
      // share a short cache window rather than pinning a stale avatar at v=0.
      var v=version>0?String(version):"search-"+Math.floor(Date.now()/300000);
      img.onerror=function(){img.onerror=null;img.src=fallback;};
      img.src=API+"/api/avatarimg/"+encodeURIComponent(username)+"?v="+v;
    } else img.src=fallback;
    wrap.appendChild(img);return wrap;
  }
  function openProfile(name, anchor) { if (window.MPChat && MPChat.openUserSheet) MPChat.openUserSheet(name, anchor); }
  function signIn() { if (window.MPOpenSignUp) MPOpenSignUp(); else if (window.MPNav && MPNav.show) MPNav.show("journal"); else location.hash = "#chat"; }
  function canRemove(authorName, postAuthor) { var k = meKey(); return !!k && (k === lc(authorName) || (postAuthor && k === lc(postAuthor)) || isOwner()); }
  function postUrl(id) { return "https://misereperdue.com/globe/" + encodeURIComponent(id); } // crawlable share link: functions/globe/[id].js gives previewers the post's own title, text and image
  function feedState(key) { return F[key] || (F[key] = { posts: [], next: null, loading: false, done: false, error: false, y: 0, queued: [] }); }
  function curKey() { return S.feed === "tag" ? "tag:" + S.tag : S.feed === "brand" ? "brand:" + S.brand : S.feed === "place" ? "place:" + S.placeQ : S.feed; }
  function eachCopy(id, fn) { parkedFeed?.dirty.add(id); Object.keys(F).forEach(function (k) { F[k].posts.forEach(function (p) { if (p.id === id) fn(p); }); }); if (S.post && S.post.id === id) fn(S.post); }

  /* ---------- photos + videos ---------- */
  /* per dc, Dec 6: Globe posts carry videos too; more than one item swipes like an iMessage photo stack (the next one
     peeking, the rest settling back as you swipe); tapping opens the viewer with who posted it, its Stars, when it was
     first posted, and credit to the original post when the same photo was posted before. o = the post or reply. */
  function isVid(o, id) { return !!(o && o.mk && o.mk[id] === "video"); }
  function vidNode(id, cls) {
    var v = el("video", cls || "");
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("muted", "");
    v.preload = "metadata"; v._feedSrc = media(id) + "#t=0.1";
    return v;
  }
  var vio = null, videoNear = null;
  function loadVideo(v) {
    if (!v._feedSrc) return;
    v.src = v._feedSrc;
    v._feedSrc = "";
    videoNear && videoNear.unobserve(v);
  }
  function watchVideo(v) {
    if (!window.IntersectionObserver) { loadVideo(v); return; }
    videoNear = videoNear || new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.target.isConnected) videoNear.unobserve(entry.target);
        else if (entry.isIntersecting) loadVideo(entry.target);
      });
    }, { rootMargin: "160px 0px" });
    videoNear.observe(v);
    autoplay(v);
  }
  function autoplay(v) {
    if (RM.matches || !window.IntersectionObserver) return;
    vio = vio || new IntersectionObserver(function (es) {
      es.forEach(function (e) { var x = e.target; if (!x.isConnected) { vio.unobserve(x); x.pause(); return; } if (e.intersectionRatio >= 0.6) { loadVideo(x); var p = x.play(); p && p.catch && p.catch(function () {}); } else { x.pause(); x.muted = true; } });
    }, { threshold: [0, 0.6] });
    vio.observe(v);
  }
  /* ---------- brand tags (per dc, Dec 8) ---------- */
  /* photos can carry brand tags that Cloudflare's free vision model spots; logos are Simple Icons (CC0) plus marks
     traced from images dc supplied, loaded once from img/brands.json. */
  var BR = null, brWait = null;
  function brandList() {
    if (BR) return Promise.resolve(BR);
    return brWait || (brWait = fetch("/img/brands.json?v=19").then(function (r) { return r.json(); }).then(function (d) { BR = d || {}; return BR; }, function () { brWait = null; return {}; }));
  }
  function brandFace(k) {
    var b = BR && BR[k] || {}, nm = b.n || k;
    /* no free logo for it: its initials in a small round mark (LV, G, MM), plain type rather than a copy of the real mark */
    var ini = nm.replace(/[^A-Za-z0-9\u00c0-\u024f&\s.'-]/g, "").split(/[\s.-]+/).filter(function (w) { return w && !/^(&|and|of|des|de|the|co)$/i.test(w); }).map(function (w) { return w[0].toUpperCase(); }).join("").slice(0, 2) || "?";
    /* every mark sits in the same white circle; v is the logo's own viewBox, sized so each one looks the same weight in the circle */
    var mark = k === "misereperdue" ? '<span class="fd-br-logo is-mp" aria-hidden="true">' + EYES + "</span>" : b.p ? '<span class="fd-br-logo"><svg viewBox="' + esc(b.v || "-5 -5 34 34") + '" fill="currentColor" aria-hidden="true"><path d="' + esc(b.p) + '"/></svg></span>' : '<span class="fd-br-logo is-ini' + (ini.length > 1 ? " is-two" : "") + '" aria-hidden="true">' + esc(ini) + "</span>";
    return { name: nm, mark: mark, html: mark + "<span>" + esc(nm) + "</span>" };
  }
  /* the brand pills for one photo: glass on the tile; in the viewer each opens that brand's page.
     Tags can't be taken off (per dc, Dec 8). */
  function brandRow(o, id, inViewer, onPick) {
    var keys = o && o.brands && o.brands[id];
    if (!keys || !keys.length) return null;
    var row = el("div", inViewer ? "fd-v-brands" : "fd-ph-brands");
    if (!inViewer) row.setAttribute("aria-hidden", "true");
    brandList().then(function () {
      /* only the brands on the list (fashion and clothing, per dc Dec 8); anything else stays hidden */
      var shown = keys.filter(function (k) { return BR && Object.prototype.hasOwnProperty.call(BR, k); });
      if (!shown.length) { var host = row.parentNode; row.remove(); if (host && host.classList.contains("fd-v-tags") && !host.children.length) host.remove(); return; }
      /* on the photo: two brands, then a +N pill with the rest's logos peeking (per dc, Dec 9); the viewer shows them all */
      var rest = inViewer ? [] : shown.slice(2);
      if (!inViewer) shown = shown.slice(0, 2);
      shown.forEach(function (k) {
        var f = brandFace(k), pill;
        if (inViewer) {
          pill = btn("fd-brand", f.html, "Posts tagged " + f.name);
          pill.addEventListener("click", function (e) { e.stopPropagation(); onPick ? onPick(k) : openBrand(k); });
        } else pill = el("span", "fd-brand", f.html);
        row.appendChild(pill);
      });
      if (rest.length) {
        var more = el("span", "fd-brand fd-br-more", rest.slice(0, 3).map(function (k) { return brandFace(k).mark; }).join("") + "<b>+" + rest.length + "</b>");
        row.appendChild(more);
      }
    });
    return row;
  }
  function tile(o, id, i, n, onOpen) {
    var vid = isVid(o, id);
    var b = btn("fd-ph" + (vid ? " is-vid" : ""), "", "Open " + (vid ? "video " : "photo ") + (i + 1) + " of " + n);
    if (vid) {
      var v = vidNode(id);
      v.addEventListener("loadeddata", function () { b.classList.add("is-in"); if (n === 1 && v.videoWidth) b.style.aspectRatio = Math.max(0.8, Math.min(1.9, v.videoWidth / v.videoHeight)).toFixed(3); }, { once: true });
      b.appendChild(v); b.insertAdjacentHTML("beforeend", '<span class="fd-ph-play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg></span>');
      watchVideo(v);
    } else {
      var img = el("img"); img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.src = media(id);
      img.onload = function () { b.classList.add("is-in"); if (n === 1 && img.naturalWidth) b.style.aspectRatio = Math.max(0.8, Math.min(1.9, img.naturalWidth / img.naturalHeight)).toFixed(3); };
      b.appendChild(img);
      b.dataset.mid = id;
      var brs = brandRow(o, id); brs && b.appendChild(brs);
    }
    if (vid) {
      /* videos play right in the feed (per dc, Dec 6): a tap turns the sound on (or plays), the next tap pauses;
         the corner button opens it full screen */
      b.insertAdjacentHTML("beforeend", '<span class="fd-ph-snd" aria-hidden="true"></span><span class="fd-ph-exp" role="button" tabindex="0" aria-label="Full screen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5"/></svg></span>');
      var sound=b.querySelector(".fd-ph-snd");
      sound.removeAttribute("aria-hidden");sound.tabIndex=0;sound.setAttribute("role","button");
      sound.onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();e.stopPropagation();sound.click();}};
      var paint = function () { sound.setAttribute("aria-label",v.muted?"Unmute":"Mute");b.classList.toggle("is-paused", v.paused); b.classList.toggle("is-sound", !v.muted); };
      ["play", "pause", "volumechange"].forEach(function (ev) { v.addEventListener(ev, paint); });
      b.setAttribute("aria-label", "Play video " + (i + 1) + " of " + n);
      b.querySelector(".fd-ph-exp").addEventListener("click", function (e) { e.stopPropagation(); if (b.closest(".fd-car") && b.closest(".fd-car")._dragged) return; v.pause(); onOpen(i); });
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        if (b.closest(".fd-car") && b.closest(".fd-car")._dragged) return;
        [].forEach.call(document.querySelectorAll(".fd-ph video"), function (o2) { o2 !== v && (o2.muted = true); });
        if(e.target.closest(".fd-ph-snd"))v.muted=!v.muted;
        else if(v.paused){loadVideo(v);v.play().catch(()=>{});}
        else v.pause();
        paint();
        b.setAttribute("aria-label",v.paused?"Play video":"Pause video");
        haptic(6);
      });
      paint();
      return b;
    }
    b.addEventListener("click", function (e) { e.stopPropagation(); if (b.closest(".fd-car") && b.closest(".fd-car")._dragged) return; onOpen(i); });
    return b;
  }
  function photoGrid(o, onOpen) {
    var ids = (o && o.media || []).slice(0, 4), n = ids.length;
    if (n < 2) { var g = el("div", "fd-media n1"); ids.forEach(function (id, i) { g.appendChild(tile(o, id, i, n, onOpen)); }); return g; }
    /* a fanned stack you flick through (per dc, Dec 6): the top photo follows your finger and flies off,
       the next one rises from underneath; swipe left for the next, right to bring the last one back */
    var car = el("div", "fd-car"), deck = el("div", "fd-car-deck"), cards = [], cur = 0;
    ids.forEach(function (id, i) { var c = el("div", "fd-car-cell"); c.appendChild(tile(o, id, i, n, onOpen)); deck.appendChild(c); cards.push(c); });
    /* the page's tab swipe leaves the stack alone (per dc, Dec 6) */
    car.setAttribute("data-noswipe", "");
    /* what says "swipe" (per dc, Dec 6b: the chevron bubble had to go): the photos underneath peek out on the right
       like a deck, a slim track beside them shows where you are and slides as you flick, and the top photo nudges
       once when it first comes into view */
    var peek = Math.min(n - 1, 3) * 10;
    var ind = el("span", "fd-car-ind"), fill = el("i");
    ind.appendChild(fill); ind.setAttribute("aria-hidden", "true");
    ind.style.right = -(peek + 14) + "px";
    fill.style.height = 100 / n + "%";
    car.append(deck, ind);
    var FAN = [[0, 1, 1], [10, 0.94, 0.9], [20, 0.88, 0.78], [30, 0.82, 0.66]];
    function lay(anim) {
      cards.forEach(function (c, i) {
        var d = (i - cur + n) % n, f = FAN[Math.min(d, 3)];
        c.style.transition = anim && !RM.matches ? "transform 420ms cubic-bezier(.32,.72,0,1), opacity 250ms ease" : "none";
        c.style.transform = "translateX(" + f[0] + "px) scale(" + f[1] + ")";
        c.style.zIndex = String(n - d);
        c.style.setProperty("--fd-dim", String(f[2]));
        c.style.opacity = d > 3 ? "0" : "1";
        c.classList.toggle("is-top", d === 0);
      });
      fill.style.transform = "translateY(" + cur * 100 + "%)";
    }
    if (window.IntersectionObserver && !RM.matches) {
      var seen = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        seen.disconnect();
        setTimeout(function () {
          var top = cards[cur];
          if (!top || drag || !top.animate) return;
          top.animate([{ transform: "translateX(0) rotate(0)" }, { transform: "translateX(-22px) rotate(-2.5deg)", offset: 0.4 }, { transform: "translateX(0) rotate(0)" }], { duration: 900, easing: "cubic-bezier(.32,.72,0,1)" });
        }, 450);
      }, { threshold: 0.7 });
      seen.observe(deck);
    }
    lay(false);
    var sx = 0, sy = 0, dx = 0, t0 = 0, drag = 0, pid = null;
    deck.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      sx = e.clientX; sy = e.clientY; dx = 0; t0 = e.timeStamp; drag = 0; pid = e.pointerId;
    });
    deck.addEventListener("pointermove", function (e) {
      if (pid !== e.pointerId) return;
      var mx = e.clientX - sx, my = e.clientY - sy;
      if (!drag) {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { pid = null; return; }
        if (Math.abs(mx) < 8) return;
        drag = 1; car._dragged = true;
        try { deck.setPointerCapture(e.pointerId); } catch (x) {}
      }
      dx = mx;
      var top = cards[cur];
      top.style.transition = "none";
      top.style.transform = "translateX(" + dx + "px) rotate(" + (dx / 18).toFixed(2) + "deg)";
    });
    function end(e) {
      if (pid !== e.pointerId) return;
      pid = null;
      if (!drag) return;
      var v = dx / Math.max(1, e.timeStamp - t0), w = deck.clientWidth || 300, top = cards[cur];
      setTimeout(function () { car._dragged = false; }, 300);
      if (Math.abs(dx) < w * 0.22 && Math.abs(v) < 0.45) return lay(true);
      haptic && haptic(6);
      if (dx < 0) {
        /* next: the top photo flies off left, then tucks in at the back */
        top.style.transition = RM.matches ? "none" : "transform 250ms cubic-bezier(.32,.72,0,1)";
        top.style.transform = "translateX(" + -w * 1.15 + "px) rotate(-10deg)";
        cur = (cur + 1) % n;
        setTimeout(function () { lay(true); }, RM.matches ? 0 : 180);
      } else {
        /* previous: the last photo comes back on top */
        cur = (cur - 1 + n) % n;
        var back = cards[cur];
        back.style.transition = "none";
        back.style.transform = "translateX(" + -w * 1.15 + "px) rotate(-10deg)";
        back.style.zIndex = String(n + 1);
        back.getBoundingClientRect();
        lay(true);
      }
    }
    deck.addEventListener("pointerup", end);
    /* letting go after a flick is not a tap: don't open the photo or the post */
    car.addEventListener("click", function (e) { if (car._dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
    deck.addEventListener("pointercancel", function (e) { if (pid === e.pointerId) { pid = null; drag && lay(true); car._dragged = false; } });
    return car;
  }
  window.MPMediaViewer = function (o, start) { return viewer(o, start || 0); };
  function viewer(o, start) {
    var ids = (o && o.media || []).slice();
    var v = el("div", "fd-viewer"); v.setAttribute("role", "dialog"); v.setAttribute("aria-label", "Photo");
    var strip = el("div", "fd-v-strip");
    var frames = ids.map(function () { var frame = el("div", "fd-v-frame"); strip.appendChild(frame); return frame; });
    var cur = -1, closed = false;
    function loadFrame(i, foreground) {
      var frame = frames[i], id = ids[i];
      if (!frame || closed) return null;
      if (frame.firstElementChild) {
        var existing = frame.firstElementChild;
        if (foreground && existing.tagName === "IMG") existing.fetchPriority = "high";
        return existing;
      }
      var src = o.srcs && o.srcs[id] || media(id), kd = o.mk && o.mk[id], node;
      if (kd === "gif" || isVid(o, id)) {
        node = el("video");
        node.playsInline = true; node.setAttribute("playsinline", ""); node.preload = "metadata";
        if (kd === "gif") { node.muted = true; node.loop = true; node.setAttribute("muted", ""); }
        else node.controls = true;
        node.src = src;
        if (o.at && o.at[id]) node.currentTime = o.at[id];
      } else {
        node = el("img"); node.alt = ""; node.decoding = "async";
        node.fetchPriority = foreground ? "high" : "low";
        node.src = src;
      }
      frame.appendChild(node);
      return node;
    }
    function warmNeighbors(i, node) {
      function warm() {
        if (closed || cur !== i) return;
        [i + 1, i - 1].forEach(function (j) {
          var id = ids[j];
          if (id != null && o.mk?.[id] !== "gif" && !isVid(o, id)) loadFrame(j, false);
        });
      }
      if (node && node.tagName === "IMG" && !node.complete) {
        node.addEventListener("load", warm, {once:true});
        node.addEventListener("error", warm, {once:true});
      } else warm();
    }
    // Start the tapped item immediately. Distant slides cost nothing until approached.
    loadFrame(start, true);
    var x = btn("fd-v-x", I.close, "Close");
    var count = el("span", "fd-v-n");
    var dots = el("div", "fd-v-dots");
    if (ids.length > 1) ids.forEach(function () { dots.appendChild(el("i")); });
    var info = el("div", "fd-v-info");
    var download=btn("fd-v-x fd-download",'<svg viewBox="0 0 24 24" width="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3"/></svg>',"Download media");
    download.onclick=async function(e){
      e.stopPropagation();var node=strip.children[cur]?.firstElementChild;if(!node)return;
      download.disabled=true;
      try{
        var filename=ids[cur];var response=await fetch(node.currentSrc||node.src);
        if(!response.ok)throw Error();
        var blob=await response.blob(),a=el("a");
        a.href=URL.createObjectURL(blob);a.download="misere-"+filename+"."+(blob.type.split("/")[1]||"jpg").split(";")[0];
        document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      }catch(err){toast("Couldn’t download this file.");}finally{download.disabled=false;}
    };
    v.append(strip, x, download,count, dots, info); document.body.appendChild(v);
    function paintInfo(i) {
      var id = ids[i], cr = o.credit && o.credit[id];
      info.replaceChildren();
      var who = btn("fd-v-who", "", "Open " + lc(o.author) + "’s profile");
      who.appendChild(avatarNode(o.author, o.authorInfo, "sm"));
      who.appendChild(el("span", "fd-v-meta", "<b>" + esc(lc(o.author)) + "</b><small>" + esc(o.times ? "Sent " + fullTime(o.times[id] || o.createdAt) : (cr ? "Posted " : "First posted ") + fullTime(o.createdAt)) + "</small>"));
      who.addEventListener("click", function () { close(); openProfile(o.author); });
      info.append(who);
      /* Follow right in the viewer (per dc, Dec 6); the state is looked up when the post or chat didn't carry it */
      if (meKey() && lc(o.author) !== meKey()) {
        var fslot = el("span", "fd-v-follow"); info.appendChild(fslot);
        var putF = function () { o.authorInfo = o.authorInfo || {}; fslot.replaceChildren(followBtn(o.author, o.authorInfo)); var b0 = fslot.firstChild; o.authorInfo.following && (b0.classList.add("is-on"), b0.textContent = "Following"); };
        if (o.authorInfo && typeof o.authorInfo.following === "boolean") putF();
        else api("/api/social?user=" + encodeURIComponent(lc(o.author))).then(function (r) { if (r && r.ok) { o.authorInfo = Object.assign({}, o.authorInfo, { following: !!r.isFollowing }); fslot.isConnected && putF(); } }).catch(function () {});
      }
      if (o.stars != null) {
        var st = el("span", "fd-v-stars", star("fd-v-star") + "<b>" + (o.stars || 0) + "</b>");
        st.setAttribute("aria-label", plural(o.stars || 0, "Star", "Stars"));
        info.appendChild(st);
      }
      if (cr) {
        var c = btn("fd-v-credit", "", "Open the original post");
        c.innerHTML = "<span>Originally posted by <b>" + esc(lc(cr.author)) + "</b> · " + esc(fullTime(cr.at)) + "</span>" + I.back.replace("<svg ", '<svg style="transform:scaleX(-1)" ');
        c.addEventListener("click", function () { close(); openPost(cr.post); });
        info.appendChild(c);
      }
      /* this photo's brand tags sit in the info card itself (no divider, per dc, Dec 8); a photo with
         no brands gets no row at all, so there's never an empty gap (per dc, Dec 9) */
      var myBr = !isVid(o, id) && o.brands && o.brands[id] && o.brands[id].some(function (k) { return !BR || Object.prototype.hasOwnProperty.call(BR, k); });
      if (myBr) {
        var tg = el("div", "fd-v-tags"), vbr = !isVid(o, id) && brandRow(o, id, true, function (k) { close(); openBrand(k); });
        vbr && tg.appendChild(vbr);
        info.appendChild(tg);
      }
      /* the photo or video sits between the top buttons and the info card, so neither covers the video controls */
      requestAnimationFrame(function () { v.style.setProperty("--fd-v-ib", info.offsetHeight + "px"); });
      /* keep the room under the media right when the info card's height settles (fonts, Follow, wrapping) */
      if (!v._ibRO && window.ResizeObserver) { v._ibRO = new ResizeObserver(function () { info.offsetHeight && v.style.setProperty("--fd-v-ib", info.offsetHeight + "px"); }); v._ibRO.observe(info); }
    }
    function mark() {
      var i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
      if (!frames[i] || closed || i === cur) return; cur = i;
      warmNeighbors(i, loadFrame(i, true));
      [].forEach.call(dots.children, function (d, j) { d.classList.toggle("on", j === i); });
      count.textContent = ids.length > 1 ? i + 1 + " of " + ids.length : "";
      [].forEach.call(strip.querySelectorAll("video"), function (vd) { var mine = vd.parentNode === strip.children[i]; if (!mine) vd.pause(); else if (!RM.matches) { var p = vd.play(); p && p.catch && p.catch(function () {}); } });
      paintInfo(i);
    }
    strip.addEventListener("scroll", mark, { passive: true });
    requestAnimationFrame(function () { strip.scrollLeft = start * strip.clientWidth; mark(); v.classList.add("is-in"); });
    v._close = function () { close(); };
    function close() { if (closed) return; closed = true; v._ibRO?.disconnect();v.classList.remove("is-in"); document.removeEventListener("keydown", key); [].forEach.call(strip.querySelectorAll("video"), function (vd) { vd.pause(); }); setTimeout(function () { v.remove(); }, RM.matches ? 0 : 220); }
    function key(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", key);
    x.addEventListener("click", close);
    v.addEventListener("click", function (e) { if (e.target === v || e.target.classList.contains("fd-v-frame")) close(); });
    /* swipe down to close (per dc, Dec 6e): the photo follows the finger and the dark behind it fades; a short or slow
       pull springs back. Sideways swipes still move between photos. */
    (function () {
      var sx = 0, sy = 0, st = 0, axis = "x", dy = 0;
      function back() {
        strip.style.transition = "transform 280ms cubic-bezier(.32,.72,0,1)"; strip.style.transform = "";
        v.style.transition = "opacity 250ms ease, background-color 280ms ease"; v.style.backgroundColor = ""; info.style.opacity = "";
      }
      v.addEventListener("touchstart", function (e) {
        if (axis === "y") back();
        axis = "x";
        if (e.touches.length !== 1 || (e.target.closest && e.target.closest(".fd-v-info,.fd-v-x"))) return;
        sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); axis = ""; dy = 0;
      }, { passive: true });
      v.addEventListener("touchmove", function (e) {
        if (axis === "x" || e.touches.length !== 1) return;
        var mx = e.touches[0].clientX - sx, my = e.touches[0].clientY - sy;
        if (!axis) {
          if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
          axis = my > 0 && Math.abs(my) > Math.abs(mx) * 1.2 ? "y" : "x";
          if (axis === "x") return;
          strip.style.transition = "none"; v.style.transition = "none";
        }
        e.cancelable && e.preventDefault();
        dy = Math.max(0, my);
        var k = Math.min(1, dy / 420);
        strip.style.transform = "translate3d(0," + dy + "px,0) scale(" + (1 - k * 0.14).toFixed(3) + ")";
        v.style.backgroundColor = "rgba(0,0,0," + (0.94 * (1 - k * 0.85)).toFixed(3) + ")";
        info.style.opacity = String(Math.max(0, 1 - k * 2));
      }, { passive: false });
      function end() {
        if (axis !== "y") return;
        axis = "x";
        var fast = dy > 40 && dy / Math.max(1, Date.now() - st) > 0.55;
        if (dy > 110 || fast) {
          strip.style.transition = RM.matches ? "none" : "transform 220ms cubic-bezier(.4,0,1,1)";
          strip.style.transform = "translate3d(0," + Math.round(window.innerHeight * 0.55) + "px,0) scale(.82)";
          v.style.transition = "opacity 220ms ease";
          close();
        } else back();
      }
      v.addEventListener("touchend", end);
      v.addEventListener("touchcancel", function () {
        if (axis === "y") back();
        axis = "x"; dy = 0;
      });
    })();
  }
  /* a 64-bit difference hash of a photo (9x8 greys, each pixel brighter than its right neighbour?): the same picture
     re-saved or resized gives the same hash, so the Globe can credit the first post of it */
  function dhash(img) {
    try {
      var c = document.createElement("canvas"); c.width = 9; c.height = 8;
      var x = c.getContext("2d"); x.drawImage(img, 0, 0, 9, 8);
      var d = x.getImageData(0, 0, 9, 8).data, bits = "", hex = "";
      for (var y = 0; y < 8; y++) for (var i = 0; i < 8; i++) {
        var a = (y * 9 + i) * 4, b = a + 4;
        bits += (d[a] * 0.299 + d[a + 1] * 0.587 + d[a + 2] * 0.114) > (d[b] * 0.299 + d[b + 1] * 0.587 + d[b + 2] * 0.114) ? "1" : "0";
      }
      for (var k = 0; k < 64; k += 4) hex += parseInt(bits.slice(k, k + 4), 2).toString(16);
      return hex;
    } catch (e) { return ""; }
  }
  /* same compression as chat photos: longest side 1600px, JPEG 0.85 */
  /* faster (per dc, Dec 9): the photo is decoded once, off the main thread where the browser can (createImageBitmap),
     and the hash comes from that same decoded picture instead of decoding the compressed copy again. Resolves { data, hash }. */
  function readPhoto(file) {
    if (!file || !/^image\//.test(file.type) || /svg/.test(file.type)) return Promise.reject(new Error("Photos and videos only"));
    var asUrl = function () { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onerror = function () { rej(new Error("Couldn't read that photo")); }; fr.onload = function () { res(String(fr.result || "")); }; fr.readAsDataURL(file); }); };
    var decode = window.createImageBitmap ? createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return null; }) : Promise.resolve(null);
    return decode.then(function (bm) {
      if (bm) return { img: bm, w: bm.width, h: bm.height };
      return asUrl().then(function (src) { return new Promise(function (res, rej) { var img = new Image(); img.onload = function () { res({ img: img, w: img.naturalWidth, h: img.naturalHeight, src: src }); }; img.onerror = function () { rej(new Error("Couldn't read that photo")); }; img.src = src; }); });
    }).then(function (d) {
      var hash = dhash(d.img), r = Math.min(1, 1600 / Math.max(d.w, d.h));
      /* a JPEG already small enough goes up as it is */
      if (r >= 1 && file.type === "image/jpeg") { d.img.close && d.img.close(); return (d.src ? Promise.resolve(d.src) : asUrl()).then(function (src) { return { data: src, hash: hash }; }); }
      var c = document.createElement("canvas"); c.width = Math.round(d.w * r); c.height = Math.round(d.h * r);
      c.getContext("2d").drawImage(d.img, 0, 0, c.width, c.height); d.img.close && d.img.close();
      return { data: c.toDataURL("image/jpeg", 0.85), hash: hash };
    });
  }
  function upload(dataUrl, kind, ph) {
    var body = { dataUrl: dataUrl, kind: kind || "image" };
    ph && (body.ph = ph);
    return api("/api/media", { method: "POST", body: body }).then(function (r) {
      if (r && r.ok && r.id) return r.id; throw new Error((r && r.error) || "Upload failed");
    });
  }

  /* ---------- the ... menu ---------- */
  function closeMenu() {
    if (!menuEl) return;
    var m = menuEl; menuEl = null;
    m.classList.remove("is-in");
    if (m._anchor) { m._anchor.classList.remove("is-open"); m._anchor.setAttribute("aria-expanded", "false"); }
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("keydown", menuKey);
    window.removeEventListener("scroll", closeMenu, true);
    setTimeout(function () { m.remove(); }, RM.matches ? 0 : 180);
  }
  /* a tap outside only closes the menu (per dc, Dec 8): the same tap doesn't go on to open the post underneath or reopen the menu */
  function outside(e) {
    if (!menuEl || menuEl.contains(e.target) || menuEl._anchor.contains(e.target)) return;
    e.stopPropagation(); closeMenu();
    var eat = function (ev) { ev.preventDefault(); ev.stopPropagation(); }, done = function () { document.removeEventListener("click", eat, true); };
    document.addEventListener("click", eat, true);
    document.addEventListener("pointerup", function () { setTimeout(done, 0); }, { capture: true, once: true });
    setTimeout(done, 700);
  }
  function menuKey(e) { if (e.key === "Escape") closeMenu(); }
  function openMenu(anchor, items) {
    var same = menuEl && menuEl._anchor === anchor;
    closeMenu();
    if (same) return;
    var m = el("div", "fd-menu"); m.setAttribute("role", "menu");
    items.forEach(function (it) {
      var b = btn("fd-mi" + (it.danger ? " is-danger" : ""), '<i class="fd-mi-ic">' + it.icon + "</i><span>" + esc(it.label) + "</span>"); b.setAttribute("role", "menuitem");
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        if (it.danger) { closeMenu(); it.run(); return; } /* per dc, Dec 6: no second tap (only Sign out has one) */
        closeMenu(); it.run();
      });
      m.appendChild(b);
    });
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    var top = r.bottom + 6; if (top + h > innerHeight - 90) top = Math.max(12, r.top - h - 6);
    m.style.top = Math.round(top) + "px";
    m.style.left = Math.round(Math.max(12, Math.min(innerWidth - w - 12, r.right - w))) + "px";
    m.style.transformOrigin = (r.top > top ? "bottom" : "top") + " right";
    menuEl = m; m._anchor = anchor; anchor.classList.add("is-open"); anchor.setAttribute("aria-expanded", "true");
    requestAnimationFrame(function () { m.classList.add("is-in"); });
    /* rows settle in one after another (per dc, Dec 6: a rounder, nicer menu) */
    RM.matches || [].forEach.call(m.querySelectorAll(".fd-mi"), function (b, i) { b.animate && b.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], { duration: 250, delay: 30 + i * 30, easing: "cubic-bezier(.32,.72,0,1)", fill: "backwards" }); });
    document.addEventListener("pointerdown", outside, true); document.addEventListener("keydown", menuKey); window.addEventListener("scroll", closeMenu, true);
  }
  function postMenu(p, anchor) {
    var items = [
      { label: p.saved ? "Remove from saved" : "Save", icon: I.save, run: function () { toggleSave(p); } },
      { label: "Copy link", icon: I.link, run: function () { copy(postUrl(p.id)); } },
      { label: "Share", icon: I.share, run: function () { share(p); } }
    ];
    /* owner only (per dc, Dec 9): run the brand check again (a missed or wrong tag, or after the detector improves) */
    editAction(items,p);
    if (canSetVisibility(p)) items.push({
      label: p.visitorHidden ? "Show to visitors" : "Hide from visitors",
      icon: I.visibility, run: function () { toggleVisitorVisibility(p); }
    });
    if (canRemove(p.author)) items.push({ label: "Delete", icon: I.trash, danger: true, armed: "Tap again to delete", run: function () { removePost(p); } });
    openMenu(anchor, items);
  }

  function toggleVisitorVisibility(p) {
    if (!canSetVisibility(p) || !safeFeedId(p.id) || visibilityBusy.has(p.id)) return;
    var hidden = !p.visitorHidden, viewer = meKey();
    visibilityBusy.add(p.id);
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/visitor-visibility", {
      method: "POST", body: { hidden: hidden }
    }).then(function (r) {
      if (!r?.ok || typeof r.visitorHidden !== "boolean") throw new Error();
      if (meKey() !== viewer) return;
      p.visitorHidden = r.visitorHidden;
      eachCopy(p.id, function (copy) { copy.visitorHidden = p.visitorHidden; });
      paintAll(p.id);
      toast(p.visitorHidden ? "Hidden from visitors" : "Visible to visitors");
    }).catch(function () { if (meKey() === viewer) toast("Couldn’t change visibility. Try again."); })
      .finally(function () { visibilityBusy.delete(p.id); });
  }
  function paintVisibility(host, p) {
    var old = host.querySelector(":scope > .fd-visitor-hidden");
    if (!canSetVisibility(p) || !p.visitorHidden) { old?.remove(); return; }
    if (old) return;
    var head = host.querySelector(":scope > .fd-head, :scope > .fd-dhead");
    if (head) head.after(el("span", "fd-visitor-hidden", I.visibility + "<span>Hidden from visitors</span>"));
  }

  /* ---------- a post ---------- */
  /* Globe wears the same looks as chat (per dc, #460): badge on the avatar, hat and Sphere on the avatar, charms and
     name powers by the name. authorInfo.pw comes from the Worker; without it chat's own map is used. */
  function look(info) { return info && Object.prototype.hasOwnProperty.call(info, "pw") ? info.pw || null : void 0; }
  function wear(node, name, info) { try { if (window.MPChat && MPChat.pwApply) MPChat.pwApply(node, name, look(info)); } catch (e) {} }
  /* post and reply text wears the message powers too (dc, Dec 3): Bubble, Aura and Echo, as in chat */
  function textBox(t, name, info) { var d = el("div", "fd-text fd-pwtext", rich(t)); wear(d, name, info); window.MPChatEmoji?.prepareGlobeText(d); return d; }
  /* Follow / Following pill, shared by post heads and the full-screen viewer */
  function followBtn(name, info) {
      var fb = btn("fd-follow", "Follow"); fb.dataset.u = lc(name);
    fb.addEventListener("click", function (e) {
      e.stopPropagation();
      if (fb._busy) return;
      /* optimistic: the button turns to Following straight away with its transition, and turns back if it fails */
      var on = !fb.classList.contains("is-on"), all = document.querySelectorAll('.fd-follow[data-u="' + lc(name) + '"]');
      function paint(v) { [].forEach.call(all, function (x) { window.MPFollowSwap ? MPFollowSwap(x, v) : (x.classList.toggle("is-on", v), x.textContent = v ? "Following" : "Follow"); }); }
      fb._busy = true; haptic(8); paint(on);
      api("/api/social/follow", { method: "POST", body: { username: name, follow: on } }).then(function (r) {
        if (r && r.ok === false) throw new Error(r.error || "");
        info.following = on;
        try { document.dispatchEvent(new CustomEvent("mp-social-updated")); } catch (e2) {}
      }).catch(function () { paint(!on); toast(on ? "Couldn't follow. Try again." : "Couldn't unfollow. Try again."); }).then(function () { fb._busy = false; });
    });
    return fb;
  }
  function head(name, info, ts, onMore, withFollow) {
    var hd = el("div", "fd-head fd-pwname");
    var nm = btn("fd-name"); nm.textContent = lc(name);
    nm.addEventListener("click", function (e) { e.stopPropagation(); openProfile(name, nm); });
    hd.appendChild(nm);
    /* Follow next to the name and gem (per dc, #467): only for people you don't follow yet */
    if (withFollow && info && info.following === false && meKey() && lc(name) !== meKey()) {
      var fb = followBtn(name, info);
      /* name · gem · #id · Follow · time */
      setTimeout(function () { var tm2 = hd.querySelector(".fd-time"); hd.insertBefore(fb, tm2 || null); }, 0);
    }
    /* user ID beside the name (per dc, #460) */
    if (info && info.numId != null) hd.appendChild(el("span", "fd-id", "#" + esc(info.numId)));
    var tm = el("time", "fd-time"); tm.textContent = ago(ts); tm.title = fullTime(ts); tm.dateTime = new Date(ts || 0).toISOString();
    hd.appendChild(tm);
    if (onMore) { var mo = btn("fd-more", I.more, "More"); mo.setAttribute("aria-haspopup", "menu"); mo.setAttribute("aria-expanded", "false"); mo.addEventListener("click", function (e) { e.stopPropagation(); onMore(mo); }); hd.appendChild(mo); }
    wear(hd, name, info);
    /* Melt (dc, Dec 3): the gooey copy of the name and its drips sit behind the post's text and pictures */
    if (hd.classList.contains("pw-melt")) { var mc = el("span", "fd-melt"); mc.setAttribute("aria-hidden", "true"); mc.textContent = lc(name); nm.appendChild(mc); }
    return hd;
  }
  function avButton(name, info, small) {
    var av = btn("fd-av fd-pwav" + (small ? " is-sm" : ""), "", lc(name) + "'s profile");
    av.dataset.pwUser = lc(name);
    var w = avatarNode(name, info, "sm");
    try { var bd = info && window.MPChat && MPChat.badgeFor ? MPChat.badgeFor(Object.assign({ username: name }, info)) : ""; if (bd) w.insertAdjacentHTML("beforeend", bd); } catch (e) {}
    av.appendChild(w);
    wear(av, name, info);
    av.addEventListener("click", function (e) { e.stopPropagation(); openProfile(name, av); });
    return av;
  }
  function starButton(p, reply) {
    var t = reply || p, mine = meKey() && meKey() === lc(t.author);
    var sb = btn("fd-act fd-star" + (t.starred ? " is-on" : "") + (mine ? " is-mine" : ""));
    sb.innerHTML = '<svg class="fd-star-ic" ' + ACT + '><path d="M12 3.7l2.5 5.1 5.6.8-4.05 3.95.95 5.55L12 16.5l-5 2.6.95-5.55L3.9 9.6l5.6-.8Z"/></svg><span class="fd-n">' + (t.stars || "") + "</span>";
    sb.setAttribute("aria-label", (t.stars || 0) + " Stars" + (mine ? "" : t.starred ? ", you gave a Star" : ", give a Star"));
    sb.addEventListener("click", function (e) { e.stopPropagation(); giveStar(p, reply, sb); });
    return sb;
  }
  function actions(p, onReply) {
    var row = el("div", "fd-acts");
    var rb = btn("fd-act fd-reply", I.reply + '<span class="fd-n">' + (p.replyCount || "") + "</span>", plural(p.replyCount || 0, "reply", "replies"));
    rb.addEventListener("click", function (e) { e.stopPropagation(); onReply(); });
    var sv = btn("fd-act fd-save" + (p.saved ? " is-on" : ""), I.save, p.saved ? "Remove from saved" : "Save");
    sv.addEventListener("click", function (e) { e.stopPropagation(); toggleSave(p); });
    var sh = btn("fd-act fd-share", I.share, "Share");
    sh.addEventListener("click", function (e) { e.stopPropagation(); share(p); });
    row.append(starButton(p, null), rb, sv, sh);
    return row;
  }
  /* Hold and slide on the action pill (per dc, Dec 6e): hold a moment, then slide across Star / Reply / Save / Share;
     the one under your finger lifts, and letting go picks it. Moving before the hold kicks in scrolls the page as usual. */
  (function () {
    var row = null, hov = null, timer = 0, sx = 0, sy = 0, on = false, eat = 0;
    function under(x, y) { var t = document.elementFromPoint(x, y), b = t && t.closest && t.closest(".fd-act"); return b && row && row.contains(b) && !b.disabled ? b : null; }
    function mark(b) {
      if (b === hov) return;
      hov && hov.classList.remove("is-hover");
      hov = b;
      if (b) { b.classList.add("is-hover"); haptic(8); }
    }
    function stop() {
      clearTimeout(timer);
      if (row) row.classList.remove("is-slide");
      hov && hov.classList.remove("is-hover");
      row = null; hov = null; on = false;
    }
    document.addEventListener("touchstart", function (e) {
      var r = e.target.closest && e.target.closest(".fd-acts");
      stop(); eat = 0;
      if (!r || e.touches.length !== 1) return;
      row = r; sx = e.touches[0].clientX; sy = e.touches[0].clientY;
      timer = setTimeout(function () {
        if (!row) return;
        on = true; row.classList.add("is-slide");
        haptic(14);
        mark(under(sx, sy));
      }, 280);
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (!row) return;
      var t = e.touches[0];
      if (!on) { if (Math.abs(t.clientX - sx) > 8 || Math.abs(t.clientY - sy) > 8) stop(); return; }
      e.cancelable && e.preventDefault(); // sliding: the page holds still
      mark(under(t.clientX, t.clientY));
    }, { passive: false });
    document.addEventListener("touchend", function (e) {
      if (!row) return;
      if (on) {
        var b = hov;
        e.cancelable && e.preventDefault(); // no extra tap on whatever the finger started on
        eat = Date.now();
        stop();
        b && b.click();
        return;
      }
      stop();
    }, { passive: false });
    document.addEventListener("touchcancel", stop, { passive: true });
    /* a long press must not also fire the button the finger started on, nor open the text menu */
    document.addEventListener("click", function (e) { if (eat && Date.now() - eat < 400 && e.isTrusted && e.target.closest && e.target.closest(".fd-acts")) { e.preventDefault(); e.stopPropagation(); eat = 0; } }, true);
    document.addEventListener("contextmenu", function (e) { if (e.target.closest && e.target.closest(".fd-acts")) e.preventDefault(); });
  })();
  /* attachments (per dc, #462): poll, GIF, music card, link embed */
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function musicProvider(u) { var h = hostOf(u); return h === "music.apple.com" ? "Apple Music" : h === "open.spotify.com" ? "Spotify" : /soundcloud\.com$/.test(h) ? "SoundCloud" : h; }
  function musicCard(m) {
    /* Minimal chip (dc picked it, Dec 6k): moving bars and "Title · Artist" on one line, scrolling only when it doesn't fit */
    var a = el("a", "fd-music"); a.href = m.url; a.target = "_blank"; a.rel = "noopener noreferrer";
    var eq = el("span", "fd-music-eq", "<i></i><i></i><i></i><i></i>"); eq.setAttribute("aria-hidden", "true");
    var mq = el("span", "fd-music-mq"), line = el("span", "fd-music-line", "<b>" + esc(m.title) + "</b>" + (m.artist ? " · " + esc(m.artist) : ""));
    mq.appendChild(line);
    a.setAttribute("aria-label", [m.title, m.artist, musicProvider(m.url)].filter(Boolean).join(", "));
    a.append(eq, mq);
    a.addEventListener("click", function (e) { e.stopPropagation(); });
    requestAnimationFrame(function check() {
      if (!a.isConnected) return void setTimeout(function () { a.isConnected && check(); }, 300);
      var over = line.scrollWidth - mq.clientWidth;
      a.classList.toggle("is-long", over > 2);
      if (over > 2) { mq.style.setProperty("--fd-mq-d", Math.max(6, Math.round((line.scrollWidth + 40) / 30)) + "s"); line.setAttribute("data-copy", line.textContent); }
    });
    return a;
  }
  function embedCard(e) {
    if (!e || !e.url || !e.title || !/^https?:\/\//i.test(e.url)) return null;
    var a = el("a", "fd-embed" + (e.thumb ? " has-thumb" : "")); a.href = e.url; a.target = "_blank"; a.rel = "noopener noreferrer";
    if (e.thumb && /^https:\/\//.test(e.thumb)) { var im = el("img"); im.src = e.thumb; im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer"; im.onerror = function () { a.classList.remove("has-thumb"); im.remove(); }; a.appendChild(im); }
    var tx = el("span", "fd-embed-tx");
    tx.append(el("span", "fd-embed-p", esc(e.provider || hostOf(e.url))), el("b", "", esc(e.title)));
    if (e.desc) tx.appendChild(el("span", "fd-embed-d", esc(e.desc)));
    a.appendChild(tx);
    a.addEventListener("click", function (ev) { ev.stopPropagation(); });
    return a;
  }
  function gifNode(url) {
    var g = el("div", "fd-gif");
    var m = window.MPChat && MPChat.gifEl ? MPChat.gifEl(url) : null;
    if (!m) return null;
    g.appendChild(m);
    return g;
  }
  var replyGifURL = /^https:\/\/static\d?\.klipy\.com\/[A-Za-z0-9_./-]+\.(mp4|webp|gif)(?:#w=\d{1,4}&h=\d{1,4})?$/;
  function validReplyGif(url) {
    return typeof url === "string" && url.length <= 400 && replyGifURL.test(url);
  }
  function replyPayloadText(text, gif) {
    text = String(text || "").trim();
    return gif ? (text ? text + "\n" : "") + gif : text;
  }
  function replyParts(raw) {
    var text = String(raw || "").trim(), split = text.lastIndexOf("\n"), tail = text.slice(split + 1);
    return validReplyGif(tail) ? {text:split < 0 ? "" : text.slice(0,split).trimEnd(), gif:tail} : {text:text,gif:null};
  }
  function replyTextAndGif(body,r) {
    var part = replyParts(r.text), gif = part.gif && gifNode(part.gif);
    if (!gif) { if (r.text) body.appendChild(textBox(r.text,r.author,r.authorInfo)); return null; }
    if (part.text) body.appendChild(textBox(part.text,r.author,r.authorInfo));
    body.appendChild(gif);
    return part.gif;
  }
  function pollNode(p) {
    var po = p.poll; if (!po || !po.options) return null;
    var box = el("div", "fd-poll" + (po.mine >= 0 ? " is-voted" : ""));
    var total = po.total || 0;
    po.options.forEach(function (o, i) {
      var n = (po.counts && po.counts[i]) || 0, pct = total ? Math.round(n * 100 / total) : 0;
      var b = btn("fd-poll-o" + (po.mine === i ? " is-mine" : ""), '<i class="fd-poll-fill" style="width:' + (po.mine >= 0 ? pct : 0) + '%"></i><span class="fd-poll-l">' + esc(o) + '</span><span class="fd-poll-n">' + (po.mine >= 0 ? pct + "%" : "") + "</span>");
      b.setAttribute("aria-pressed", po.mine === i ? "true" : "false");
      b.addEventListener("click", function (e) { e.stopPropagation(); vote(p, i); });
      box.appendChild(b);
    });
    box.appendChild(el("div", "fd-poll-meta", plural(total, "vote", "votes") + (po.mine >= 0 ? " · tap your choice to undo" : "")));
    return box;
  }
  function paintPoll(id) {
    var p = null; eachCopy(id, function (x) { p = p || x; }); if (!p) return;
    document.querySelectorAll('.fd-post[data-id="' + id + '"] > .fd-body > .fd-poll, .fd-post.is-detail[data-id="' + id + '"] > .fd-poll').forEach(function (old) { var n = pollNode(p); n ? old.replaceWith(n) : old.remove(); });
  }
  function vote(p, i) {
    if (!meKey()) { toast("Sign in to vote"); return; }
    var po = p.poll, prev = JSON.parse(JSON.stringify(po));
    var next = { options: po.options, counts: (po.counts || []).slice(), total: po.total || 0, mine: po.mine };
    if (next.mine >= 0) { next.counts[next.mine]--; next.total--; }
    if (po.mine === i) next.mine = -1; else { next.counts[i] = (next.counts[i] || 0) + 1; next.total++; next.mine = i; }
    eachCopy(p.id, function (x) { x.poll = next; }); paintPoll(p.id);
    haptic(8);
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/vote", { method: "POST", body: { option: po.mine === i ? -1 : i } }).then(function (r) {
      if (!(r && r.ok && r.poll)) throw new Error();
      eachCopy(p.id, function (x) { x.poll = r.poll; }); paintPoll(p.id);
    }).catch(function () { eachCopy(p.id, function (x) { x.poll = prev; }); paintPoll(p.id); toast("Couldn't vote. Try again."); });
  }
  function attachments(p, into) {
    var pn = p.poll && pollNode(p); pn && into.appendChild(pn);
    var gn = p.gif && gifNode(p.gif); gn && into.appendChild(gn);
    if (p.music) into.appendChild(musicCard(p.music));
    var en = p.embed && !(p.music && p.embed.url === p.music.url) && embedCard(p.embed); en && into.appendChild(en);
  }
  /* thread rails (dc, Dec 3): one SVG per thread, drawn from avatar to avatar and stopping 6px short of each one.
     A reply to a reply branches off its parent's rail with a rounded elbow. Redrawn whenever the thread resizes. */
  var RAIL_GAP = 6, SVGNS = "http://www.w3.org/2000/svg";
  function railsMount(root, links) {
    var svg = root.querySelector(":scope > svg.fd-rails");
    if (!svg) { svg = document.createElementNS(SVGNS, "svg"); svg.setAttribute("class", "fd-rails"); svg.setAttribute("aria-hidden", "true"); svg.appendChild(document.createElementNS(SVGNS, "path")); root.appendChild(svg); }
    var pending = false;
    function schedule() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; draw(); });
    }
    function draw() {
      if (!root.isConnected || root.classList.contains("fd-distant")) return;
      var R = root.getBoundingClientRect(), d = "";
      links().forEach(function (k) {
        if (!k[0] || !k[1] || !k[0].isConnected || !k[1].isConnected) return;
        var a = k[0].getBoundingClientRect(), b = k[1].getBoundingClientRect();
        if (!a.width || !b.width) return;
        var x = Math.round(a.left + a.width / 2 - R.left), y1 = Math.round(a.bottom - R.top + RAIL_GAP);
        if (k[2]) {
          var cy = Math.round(b.top + b.height / 2 - R.top), x2 = Math.round(b.left - R.left - RAIL_GAP), r = Math.min(12, (x2 - x) / 2, (cy - y1) / 2);
          if (x2 - x < 6 || cy - y1 < 6) return;
          d += "M" + x + " " + y1 + "V" + (cy - r) + "Q" + x + " " + cy + " " + (x + r) + " " + cy + "H" + x2;
        } else {
          var y2 = Math.round(b.top - R.top - RAIL_GAP);
          if (y2 - y1 < 4) return;
          d += "M" + x + " " + y1 + "V" + y2;
        }
      });
      if (svg.firstChild.getAttribute("d") !== d) svg.firstChild.setAttribute("d", d);
    }
    root._scheduleRails = schedule;
    if (!root._railRO && window.ResizeObserver) { root._railRO = new ResizeObserver(schedule); root._railRO.observe(root); }
    root._rails = draw;
    schedule();
    return draw;
  }
  function avOf(row) { return row && row.querySelector(":scope > .fd-railcol > .fd-av"); }
  /* feed: the post's avatar to its top reply (and any replies you just sent) */
  function feedRails(a) {
    return railsMount(a, function () {
      var av = [avOf(a)].concat([].slice.call(a.querySelectorAll(":scope > .fd-tr")).map(avOf)), out = [];
      for (var i = 0; i + 1 < av.length; i++) out.push([av[i], av[i + 1]]);
      return out;
    });
  }
  /* post page: replies chain down the left; a reply that opens with @name sits under that person's latest reply */
  function placeReply(box, row, r) {
    var m = /^@([A-Za-z0-9_]{1,30})\b/.exec(String(r.text || "").trim()), parent = null;
    if (m) {
      var rows = box.querySelectorAll(":scope > .fd-r");
      for (var i = rows.length - 1; i >= 0; i--) if (rows[i]._author === lc(m[1])) { parent = rows[i]; break; }
    }
    if (!parent) { box.appendChild(row); return; }
    var top = parent._top || parent, at = top.nextElementSibling;
    while (at && at.classList.contains("is-child")) at = at.nextElementSibling;
    row.classList.add("is-child"); row._top = top;
    var av = avOf(row); av && av.classList.add("is-sm");
    box.insertBefore(row, at);
  }
  function replyRails(box) {
    return railsMount(box, function () {
      var rows = [].slice.call(box.querySelectorAll(":scope > .fd-r")), tops = rows.filter(function (x) { return !x.classList.contains("is-child"); }), out = [];
      for (var i = 0; i + 1 < tops.length; i++) out.push([avOf(tops[i]), avOf(tops[i + 1])]);
      rows.forEach(function (x) { if (x.classList.contains("is-child") && x._top && x._top.isConnected) out.push([avOf(x._top), avOf(x), 1]); });
      return out;
    });
  }
  /* a reply shown under its post in the feed (Threads style): the top reply, and replies you just sent */
  function feedReply(p, r, a) {
    var row = el("div", "fd-r fd-tr"); row.dataset.id = r.id; row.dataset.pid = p.id;
    var railc = el("div", "fd-railcol"); railc.appendChild(avButton(r.author, r.authorInfo, true));
    var body = el("div", "fd-body");
    body.appendChild(head(r.author, r.authorInfo, r.createdAt, null));
    var gif = replyTextAndGif(body,r);
    if (r.media && r.media.length) body.appendChild(photoGrid(r, function (i) { viewer(Object.assign({ author: r.author }, r), i); }));
    var ren = r.embed && (!gif || String(r.embed.url || "").split("#")[0] !== gif.split("#")[0]) && embedCard(r.embed); ren && body.appendChild(ren);
    var acts = el("div", "fd-acts");
    var rb = btn("fd-act fd-reply", I.reply, "Reply to " + lc(r.author)); rb.addEventListener("click", function (e) { e.stopPropagation(); inlineReply(p, a, r.author); });
    acts.append(starButton(p, r), rb);
    body.appendChild(acts);
    row.append(railc, body);
    return row;
  }
  /* per dc, Dec 6: a post with replies always shows its thread rail and its most popular reply, never a bare
     "1 reply". The feed sends that reply (topReply), but a reply that arrives live, or one sent from the post page,
     leaves the copy here without it: fetch the post once and use its most-starred reply. */
  var topFetch = {};
  function fillTopReply(p) {
    if (topFetch[p.id]) return;
    topFetch[p.id] = 1;
    api("/api/feed/post/" + encodeURIComponent(p.id)).then(function (r) {
      delete topFetch[p.id];
      var rs = (r && r.ok && r.post && r.post.replies) || [], best = null;
      rs.forEach(function (q) { if (!best || (q.stars || 0) > (best.stars || 0)) best = q; });
      if (!best) return;
      eachCopy(p.id, function (x) { x.topReply = x.topReply || best; x.replyCount = r.post.replyCount; });
      document.querySelectorAll('.fd-post[data-id="' + p.id + '"]:not(.is-detail)').forEach(function (a) {
        if (a.querySelector(":scope > .fd-tr")) return;
        a.classList.add("has-thread");
        var rail = a.querySelector(":scope > .fd-railcol"); if (rail && !rail.querySelector(".fd-rail")) rail.appendChild(el("i", "fd-rail"));
        var row = feedReply(p, best, a), box = a.querySelector(":scope > .fd-inline, :scope > .fd-allr");
        box ? a.insertBefore(row, box) : a.appendChild(row);
        (a._rails || feedRails(a))();
        moreReplies(p, a);
      });
    }).catch(function () { delete topFetch[p.id]; });
  }
  function moreReplies(p, a) {
    var old = a.querySelector(":scope > .fd-allr"); old && old.remove();
    var shown = a.querySelectorAll(":scope > .fd-tr").length;
    if ((p.replyCount || 0) <= shown) return;
    if (!shown) { fillTopReply(p); return; }
    var more = btn("fd-allr"); more.textContent = shown ? "View all " + plural(p.replyCount, "reply", "replies") : plural(p.replyCount, "reply", "replies");
    more.addEventListener("click", function (e) { e.stopPropagation(); openPost(p.id); });
    var box = a.querySelector(":scope > .fd-inline");
    box ? a.insertBefore(more, box) : a.appendChild(more);
  }
  /* reply right from the feed (per dc, #460): a reply box opens under the post, no trip to the post page */
  function inlineReply(p, a, mention) {
    if (!meKey()) { if (!authPending()) openPost(p.id, true); return; }
    var box = a.querySelector(":scope > .fd-inline");
    if (box) {
      if (mention && lc(mention) !== meKey()) { var ta = box.querySelector(".fd-c-text"), tag = "@" + lc(mention) + " "; if (ta && ta.value.indexOf(tag) < 0) { ta.value = tag + ta.value; ta.dispatchEvent(new Event("input")); } }
      box._focus(); return;
    }
    box = composer({ reply: true, inline: true, placeholder: "Reply to " + lc(p.author) + "…", prefill: mention && lc(mention) !== meKey() ? "@" + lc(mention) + " " : "",
      onCancel: function () { box.remove(); },
      send: function (body) {
        return api("/api/feed/post/" + encodeURIComponent(p.id) + "/replies", { method: "POST", body: body }).then(function (x) {
          if (!(x && x.ok && x.reply)) throw new Error((x && x.error) || "Couldn't reply. Try again.");
          setReplyCount(p.id, x.replyCount);
          if (!p.topReply) eachCopy(p.id, function (q) { q.topReply = x.reply; });
          var row = feedReply(p, x.reply, a); row.classList.add("is-new");
          a.classList.add("has-thread");
          var rail = a.querySelector(":scope > .fd-railcol"); if (rail && !rail.querySelector(".fd-rail")) rail.appendChild(el("i", "fd-rail"));
          a.insertBefore(row, box);
          box.remove();
          (a._rails || feedRails(a))();
          moreReplies(p, a);
          toast("Reply sent");
        });
      } });
    box.classList.add("fd-inline");
    a.appendChild(box);
    box._focus();
  }
  /* per dc, Dec 8: the owner's posts carry a faint tilted CC monogram behind them in the feed (only that account; not on the post page) */
  function ccBg(a, p) { if (p && p.authorInfo && p.authorInfo.owner) { a.classList.add("is-cc"); a.appendChild(el("span", "fd-cc")); } }
  // Keep the last list only. Actions close over the post object, so identity
  // and its displayed data must both match before a card can be reused.
  var cardData = new WeakMap();
  // Keep effects warm just beyond the viewport without a scroll handler.
  var nearPosts = window.IntersectionObserver && new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      var node=entry.target;
      if(!node.isConnected){nearPosts.unobserve(node);return;}
      node.classList.toggle("fd-distant", !entry.isIntersecting);
      if(entry.isIntersecting && node._scheduleRails)node._scheduleRails();
    });
  },{rootMargin:"400px 0px"});
  function card(p) {
    var t = p.topReply || null;
    var a = el("article", "fd-post" + (t ? " has-thread" : ""));
    a.dataset.id = p.id; a.tabIndex = 0;
    nearPosts?.observe(a);
    cardData.set(a, {post:p, data:JSON.stringify(p)});
    ccBg(a, p);
    var rail = el("div", "fd-railcol");
    rail.appendChild(avButton(p.author, p.authorInfo));
    if (t) rail.appendChild(el("i", "fd-rail"));
    var body = el("div", "fd-body");
    body.appendChild(head(p.author, p.authorInfo, p.createdAt, function (b) { postMenu(p, b); }, true));
    paintVisibility(body, p);
    if (p.text) body.appendChild(textBox(p.text, p.author, p.authorInfo));
    if (p.media && p.media.length) body.appendChild(photoGrid(p, function (i) { viewer(p, i); }));
    attachments(p, body);
    /* per dc, Dec 6: Reply in the feed opens the post page with its reply composer focused. iPhone only raises the
       keyboard for a focus inside the tap, so a throwaway field takes focus now and hands it to the composer. */
    body.appendChild(actions(p, function () { if (meKey()) keyboardBridge(); openPost(p.id, true); }));
    a.append(rail, body);
    if (t) a.appendChild(feedReply(p, t, a));
    if (t) feedRails(a);
    moreReplies(p, a);
    a.addEventListener("click", function (e) {
      var at = e.target.closest(".fd-at"), tg = e.target.closest(".fd-tag");
      if (at) { e.stopPropagation(); openProfile(at.dataset.u, at); return; }
      if (tg) { e.stopPropagation(); openTag(tg.dataset.t); return; }
      if (e.target.closest("a,button,.fd-inline,textarea,input")) return;
      if (window.getSelection && String(getSelection()).length) return;
      openPost(p.id);
    });
    a.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target === a) openPost(p.id); });
    return a;
  }
  function paintAll(id) {
    document.querySelectorAll('.fd-post[data-id="' + id + '"]').forEach(function (c) {
      var p = null; eachCopy(id, function (x) { p = p || x; }); if (!p) return;
      var sv = c.querySelector(".fd-save"); if (sv) { sv.classList.toggle("is-on", !!p.saved); sv.setAttribute("aria-label", p.saved ? "Remove from saved" : "Save"); }
      var rn = c.querySelector(":scope > .fd-body .fd-reply .fd-n"); if (rn) rn.textContent = p.replyCount || "";
      var host = c.classList.contains("is-detail") ? c : c.querySelector(":scope > .fd-body");
      if (host) paintVisibility(host, p);
      if (c.classList.contains("is-detail")) return;
      moreReplies(p, c);
    });
  }
  /* per dc, Dec 6: giving a Star bursts: a gold ring swells out and small stars fly off and fade around the icon */
  function starBurst(sb) {
    if (RM.matches || !sb) return;
    var ic = sb.querySelector(".fd-star-ic") || sb, r = ic.getBoundingClientRect();
    var fx = el("span", "fd-burst"); fx.style.left = r.left + r.width / 2 + "px"; fx.style.top = r.top + r.height / 2 + "px";
    fx.appendChild(el("i", "fd-burst-ring"));
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2 + (i % 2 ? 0.2 : 0), d = i % 2 ? 18 : 26, sp = el("i", "fd-burst-p" + (i % 2 ? " is-dot" : ""));
      sp.innerHTML = i % 2 ? "" : star("fd-burst-s");
      fx.appendChild(sp);
      sp.animate && sp.animate([{ transform: "translate(-50%,-50%) scale(.2)", opacity: 1 }, { transform: "translate(calc(-50% + " + (Math.cos(a) * d).toFixed(1) + "px),calc(-50% + " + (Math.sin(a) * d).toFixed(1) + "px)) scale(1)", opacity: 1, offset: 0.6 }, { transform: "translate(calc(-50% + " + (Math.cos(a) * d * 1.25).toFixed(1) + "px),calc(-50% + " + (Math.sin(a) * d * 1.25).toFixed(1) + "px)) scale(.4)", opacity: 0 }], { duration: 620, easing: "cubic-bezier(.32,.72,0,1)", fill: "forwards" });
    }
    document.body.appendChild(fx);
    setTimeout(function () { fx.remove(); }, 700);
  }
  function giveStar(p, reply, sb) {
    var target = reply || p, mine = meKey() && meKey() === lc(target.author);
    if (!meKey()) { toast("Sign in to give Stars"); return; }
    if (mine) { toast("Stars come from other people"); return; }
    /* tapping a Star you gave takes it back (per dc, #462) */
    var undo = !!target.starred;
    function set(on, n) {
      target.starred = on; target.stars = n;
      if (!reply) eachCopy(p.id, function (x) { x.starred = on; x.stars = n; });
      else eachCopy(p.id, function (x) { [x.topReply].concat(x.replies || []).forEach(function (q) { if (q && q.id === reply.id) { q.starred = on; q.stars = n; } }); });
      document.querySelectorAll(reply ? '.fd-r[data-pid="' + p.id + '"][data-id="' + reply.id + '"] .fd-star' : '.fd-post[data-id="' + p.id + '"] > .fd-body .fd-star').forEach(function (b) { b.classList.toggle("is-on", on); b.querySelector(".fd-n").textContent = n || ""; });
      var st = !reply && document.querySelector(".fd-stats-stars"); if (st) st.textContent = plural(n, "Star", "Stars");
    }
    var before = target.stars || 0;
    if (undo) set(false, Math.max(0, before - 1));
    else { set(true, before + 1); sb.classList.add("is-pop"); setTimeout(function () { sb.classList.remove("is-pop"); }, 700); starBurst(sb); }
    haptic(10);
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/star", { method: "POST", body: reply ? { replyId: reply.id } : {} }).then(function (r) {
      if (r && r.ok) { set(r.starred === void 0 ? !undo : !!r.starred, r.stars); return; }
      throw new Error((r && r.error) || "Couldn't update the Star");
    }).catch(function (e) {
      set(undo, before);
      var m = String(e && e.message || "");
      toast(m === "not enough stars" ? "You're out of Stars" : m === "star spent" ? "That Star was already spent, so it can't come back" : m === "already starred" ? "You already gave this a Star" : undo ? "Couldn't take the Star back. Try again." : "Couldn't give a Star. Try again.");
    });
  }
  function toggleSave(p) {
    if (!meKey()) { toast("Sign in to save posts"); return; }
    var on = !p.saved;
    eachCopy(p.id, function (x) { x.saved = on; }); p.saved = on; paintAll(p.id);
    var sv = F.saved;
    if (sv) { if (on) { if (!sv.posts.some(function (x) { return x.id === p.id; })) sv.posts.unshift(p); } else sv.posts = sv.posts.filter(function (x) { return x.id !== p.id; }); }
    haptic(8);
    toast(on ? "Saved" : "Removed from saved");
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/bookmark", { method: "POST", body: { on: on } }).then(function (r) {
      if (!(r && r.ok)) throw new Error();
      if (!on && S.view === "list" && S.feed === "saved") dropCard(p.id);
    }).catch(function () {
      eachCopy(p.id, function (x) { x.saved = !on; }); p.saved = !on; paintAll(p.id);
      if (sv) sv.loaded = false;
      toast("Couldn't save. Try again.");
    });
  }
  function copy(url) {
    try { navigator.clipboard.writeText(url).then(function () { toast("Link copied"); }, function () { toast(url); }); } catch (e) { toast(url); }
  }
  function share(p) {
    var url = postUrl(p.id), text = p.text ? p.text.slice(0, 120) : "A post on the Globe";
    if (navigator.share) { navigator.share({ title: "Misère Perdue · Globe", text: text, url: url }).catch(function () {}); return; }
    copy(url);
  }
  function removePost(p) {
    api("/api/feed/post/" + encodeURIComponent(p.id), { method: "DELETE" }).then(function (r) {
      if (!(r && r.ok)) throw new Error();
      dropPost(p.id);
      if (S.view === "post") goBack();
      toast("Post deleted");
    }).catch(function () { toast("Couldn't delete. Try again."); });
  }
  function dropCard(id) {
    var c = list && list.querySelector('.fd-post[data-id="' + id + '"]');
    if (c) { c.classList.add("is-out"); setTimeout(function () { c.remove(); emptyState(); }, RM.matches ? 0 : 260); }
  }
  function dropPost(id, immediate) {
    Object.keys(F).forEach(function (k) {
      F[k].posts = F[k].posts.filter(function (x) { return x.id !== id; });
      F[k].queued = F[k].queued.filter(function (x) { return x.id !== id; });
    });
    if (!immediate) return dropCard(id);
    if (list) { list.querySelector('.fd-post[data-id="' + id + '"]')?.remove(); emptyState(); }
    if (pill && S.view === "list") pill.hidden = !feedState(curKey()).queued.length;
    if (S.view === "post" && S.postId === id) {
      S.post = null; replyForm = null;
      if (root?.isConnected) renderPost(id);
    }
  }

  /* ---------- composer ---------- */
  var people = {};
  function lookupPeople(q, fresh) {
    if (!fresh && people[q]) return Promise.resolve(people[q]);
    return api("/api/feed/people?q=" + encodeURIComponent(q)).then(function (r) { if (!r || !r.ok || !Array.isArray(r.users)) return []; people[q] = r.users; return r.users; }, function () { return []; });
  }
  function ring(left, max) {
    var C = 2 * Math.PI * 9, used = Math.min(1, (max - left) / max);
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" class="bg"/><circle cx="12" cy="12" r="9" class="fg" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + (C * (1 - used)).toFixed(2) + '"/></svg>'; /* just the ring, no number inside (per dc, Dec 8) */
  }
  function composer(opts) {
    opts = opts || {};
    var u = me();
    if (!u && authPending()) {
      /* signed in, waiting for chat to say who: a quiet placeholder (never "Sign in") */
      return el("div", "fd-compose is-pending" + (opts.reply ? " is-reply" : ""), '<div class="fd-railcol"><span class="fd-av"><i class="fd-skav"></i></span></div><div class="fd-c-main"><b class="fd-skline"></b><b class="fd-skline is-2"></b></div>');
    }
    if (!u && opts.reply && opts.bar) {
      var guest = btn("fd-compose fd-rbar fd-guest-reply", "", "Sign in to reply");
      var rail = el("span", "fd-railcol"), av = el("span", "fd-av"), wrap = el("span", "chat-avatar-wrap");
      var img = el("img", "chat-avatar-img sm"); img.src = MPDefaultAvatar.url(); img.alt = "";
      wrap.append(img); av.append(wrap); rail.append(av);
      var main = el("span", "fd-c-main"), label = el("span", "fd-c-text");
      label.textContent = opts.placeholder || "Reply…"; main.append(label); guest.append(rail, main);
      guest.addEventListener("click", function () {
        if (S.view === "post" && S.postId === opts.postId && guest.isConnected &&
            !window.MPChat?.openGlobeReplyAuth?.(opts.postId)) signIn();
      });
      return guest;
    }
    if (!u) {
      var so = el("div", "fd-signup mp-cd-box", "<div><b>Join the conversation</b><p>Sign up to post, reply, and use chat features</p></div>");
      var b = btn("fd-btn", "Sign up"); b.addEventListener("click", signIn); so.appendChild(b);
      return so;
    }
    var maxPh = opts.reply ? 1 : 4, maxLen = opts.reply ? 500 : 1000;
    /* the feed composer (dc, Dec 3): a pill like the reply bar that opens into a card with labelled tools */
    var pm = !opts.reply && !opts.bar;
    var f = el("form", "fd-compose" + (opts.reply ? " is-reply" : "") + (opts.bar ? " fd-rbar" : "") + (pm ? " fd-cpill" : "")); f.noValidate = true;
    var railc = el("div", "fd-railcol"); var av = el("span", "fd-av"); av.appendChild(avatarNode(u.username, u, "sm")); railc.appendChild(av);
    var main = el("div", "fd-c-main");
    var nm = el("div", "fd-c-name"); nm.textContent = lc(u.username);
    var ta = el("textarea", "fd-c-text"); ta.rows = 1; ta.maxLength = maxLen;
    ta.placeholder = opts.placeholder || (opts.reply ? "Reply…" : "What's new?"); ta.setAttribute("aria-label", ta.placeholder);
    if (opts.prefill) ta.value = opts.prefill;
    var thumbs = el("div", "fd-c-thumbs");
    var bar = el("div", "fd-c-bar");
    var pick = btn("fd-tool", I.photo, opts.reply ? "Add a photo or video" : "Add photos or videos");
    var file = el("input"); file.type = "file"; file.accept = "image/*,video/*"; file.multiple = maxPh > 1; file.hidden = true;
    var count = el("span", "fd-ring");
    var post = el("button", "fd-c-post", opts.reply ? "Reply" : "Post"); post.type = "submit"; post.disabled = true;
    // Both composers use the same picker; only posts offer music.
    var extra = {gif:null,music:null}, extraBox = el("div", "fd-c-extra");
    var gifb = btn("fd-tool fd-tool-gif", I.gif, "Add a GIF");
    var musb = opts.reply ? null : btn("fd-tool fd-tool-music", I.musicTool, "Add a song");
    gifb.addEventListener("click", function () { openGifs(function (url) {
      if (f.isConnected && validReplyGif(url)) setExtra("gif",url);
    }); });
    if (musb) musb.addEventListener("click", function () { openMusic(function (m) { if (f.isConnected) setExtra("music",m); }); });
    var tray;
    if (pm) {
      /* tools sit in a scrolling tray with labels; the hint, ring and send circle sit under them */
      tray = el("div", "fd-c-tray");
      [[pick, "Photo"], [gifb, "GIF"], [musb, "Song"]].forEach(function (x) { if (!x[0]) return; x[0].appendChild(el("span", "fd-tool-l", x[1])); tray.appendChild(x[0]); });
      post.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
      post.setAttribute("aria-label", "Post");
      bar.append(tray, file, el("span", "fd-sp"), count);
    } else {
      bar.append(pick,gifb);
      if (musb) bar.append(musb);
      bar.append(file, el("span", "fd-sp"), count);
    }
    if (opts.onCancel) { var cancel = btn("fd-c-cancel", "Cancel"); cancel.addEventListener("click", function (e) { e.stopPropagation(); opts.onCancel(); }); bar.appendChild(cancel); }
    bar.appendChild(post);
    main.append(nm, ta, thumbs, extraBox, bar);
    f.append(railc, main);
    var composerMotion=null, composerFlights=[];
    var emojiPicker=window.MPChatEmoji?.mountGlobe(ta,{
      toolbar:bar, post:pm,
      isMorphing:function () { return !!composerMotion; },
      addButton: function (button) { pick.after(button); },
      refresh: refresh
    });
    /* what you're replying to (per dc, #467): shown above the field while the pill is open */
    if (opts.bar || pm) {
      /* the closed pill is one target (dc, Dec 3): a tap anywhere on it, the send circle included, opens the reply */
      f.addEventListener("click", function (e) { if (!f.classList.contains("is-open") && e.target !== ta && !(pm && e.target.closest(".fd-tool"))) ta.focus(); });
      if (opts.bar) {
        // The fixed thread reply bar has its own keyboard positioning.
        var wasOpen = false;
        new MutationObserver(function () {
          var open = f.classList.contains("is-open");
          if (open === wasOpen) return;
          wasOpen = open;
          if (RM.matches || !f.animate) { grow(); return; }
          f.classList.toggle("is-open", !open); grow(); var from = f.offsetHeight;
          f.classList.toggle("is-open", open); grow(); var to = f.offsetHeight;
          if (Math.abs(to - from) < 2) return;
          var ease = "cubic-bezier(.32,.72,0,1)";
          f.animate([{ height: from + "px" }, { height: to + "px" }], { duration: 320, easing: ease });
          if (open) [].forEach.call(f.querySelectorAll(".fd-rprev,.fd-c-bar"), function (n) {
            n.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: 80, easing: ease, fill: "backwards" });
          });
        }).observe(f, { attributes: true, attributeFilter: ["class"] });
      }
    }
    function setPostOpen(open) {
      if (open === f.classList.contains("is-open")) return;
      if (!f.isConnected || RM.matches || !f.animate) { f.classList.toggle("is-open",open); grow(); return; }
      // Capture the painted state, even mid-flight. Change layout once, then
      // drive the glass and every moving control with the same easing.
      var from=f.getBoundingClientRect().height, tools=f.querySelectorAll(".fd-c-tray .fd-tool");
      var nodes=[ta,av,post,nm].concat(Array.from(tools));
      var before=nodes.map(function(n){return n.getClientRects().length?n.getBoundingClientRect():null;});
      if(composerMotion)composerMotion.cancel();
      composerFlights.forEach(function(a){a.cancel();});composerFlights=[];
      f.classList.remove("fd-c-morphing");
      f.classList.toggle("is-open",open);
      grow();
      var to=f.getBoundingClientRect().height;
      var after=nodes.map(function(n){return n.getClientRects().length?n.getBoundingClientRect():null;});
      if(Math.abs(to-from)<1){composerMotion=null;return;}
      var timing={duration:open?405:330,easing:"cubic-bezier(.22,.67,.24,1)",fill:"both"};
      f.classList.add("fd-c-morphing");
      var shell=f.animate([{height:from+"px"},{height:to+"px"}],timing);
      composerMotion=shell;
      var firstTool=nodes.indexOf(pick);
      var toolX=before[firstTool]&&after[firstTool]?before[firstTool].left-after[firstTool].left:0;
      var toolY=before[firstTool]&&after[firstTool]?before[firstTool].top-after[firstTool].top:0;
      nodes.forEach(function(n,i){
        var a=before[i],b=after[i];
        if(!b)return;
        var dx=a?a.left-b.left:(i>=4?toolX:0),dy=a?a.top-b.top:(i>=4?toolY:3);
        if(a&&Math.abs(dx)<.5&&Math.abs(dy)<.5)return;
        composerFlights.push(n.animate([
          {transform:"translate3d("+dx+"px,"+dy+"px,0)",opacity:a?1:0},
          {transform:"none",opacity:1}
        ],timing));
      });
      shell.finished.then(function(){
        if(composerMotion!==shell)return;
        composerMotion=null;f.classList.remove("fd-c-morphing");
        composerFlights.forEach(function(a){a.cancel();});composerFlights=[];
        shell.cancel();
      },function(){});
    }
    if (opts.bar) {
      var prev = el("div", "fd-rprev");
      f._target = function (t) {
        t = t || opts.target;
        prev.innerHTML = "";
        if (!t) return;
        prev.append(el("small", "", 'Replying to <b>' + esc(lc(t.author)) + "</b>"), el("span", "", esc(String(t.text || "").replace(/\s+/g, " ").slice(0, 160))));
        /* cancel the reply (per dc, Dec 8): clears what you wrote and closes the bar */
        var cx = btn("fd-rprev-x", I.close, "Cancel reply");
        cx.addEventListener("pointerdown", function (e) { e.preventDefault(); });
        cx.addEventListener("click", function (e) {
          e.preventDefault(); e.stopPropagation();
          emojiPicker?.close(); ta.value = opts.prefill || ""; photos = []; thumbs.innerHTML = ""; setExtra(null); f._target(null); ta.blur(); grow(); refresh(); haptic(8);
        });
        prev.appendChild(cx);
        window.MPChatEmoji?.prepareGlobeText(prev);
      };
      f._target(null);
      f.insertBefore(prev, f.firstChild);
      f.addEventListener("focusout", function () { setTimeout(function () { if (!f.contains(document.activeElement) && !ta.value.trim()) f._target(null); }, 200); });
      /* the bar is fixed to the bottom, so on phones the keyboard covered it (dc, Dec 3): while it's focused
         it rides on top of the keyboard, measured from the visual viewport */
      var vv = window.visualViewport, kbOn = false;
      var lift = function () {
        var k = vv ? Math.round(window.innerHeight - vv.height - Math.max(0, Math.min(vv.offsetTop || 0, window.innerHeight - vv.height))) : 0;
        /* --rb-lift translates the bar up from its resting spot above the dock, so lift only by
           the difference: the bar's bottom edge lands 8px above the keyboard, not dock height + keyboard */
        if (k > 80) {
          var rest = f.classList.contains("is-kb") ? (f._rbRest || 0) : (parseFloat(getComputedStyle(f).bottom) || 0);
          f._rbRest = rest;
          f.style.setProperty("--rb-lift", Math.max(0, k + 8 - rest) + "px"); f.classList.add("is-kb");
        }
        else { f.style.removeProperty("--rb-lift"); f.classList.remove("is-kb"); }
      };
      f.addEventListener("focusin", function () {
        if (!vv || kbOn) return;
        kbOn = true; vv.addEventListener("resize", lift); vv.addEventListener("scroll", lift);
        lift(); setTimeout(lift, 300); setTimeout(lift, 700);
      });
      f.addEventListener("focusout", function () {
        setTimeout(function () {
          if (!kbOn || f.contains(document.activeElement)) return;
          kbOn = false; vv.removeEventListener("resize", lift); vv.removeEventListener("scroll", lift);
          f.style.removeProperty("--rb-lift"); f.classList.remove("is-kb");
        }, 150);
      });
    }
    var photos = [];
    function setExtra(kind, val) {
      extra = {gif:null,music:null};
      if (kind) extra[kind] = val;
      extraBox.innerHTML = "";
      ta.maxLength = opts.reply && extra.gif ? maxLen - extra.gif.length - 1 : maxLen;
      [gifb,musb].forEach(function (b) { b && b.classList.remove("is-on"); });
      if (extra.gif) {
        gifb.classList.add("is-on");
        var g = gifNode(extra.gif); if (g) { g.classList.add("is-draft"); var x = btn("fd-c-th-x", I.close, "Remove GIF"); x.addEventListener("click", function () { setExtra(null); }); g.appendChild(x); extraBox.appendChild(g); }
      } else if (extra.music) {
        musb.classList.add("is-on");
        var mc = musicCard(extra.music); mc.removeAttribute("href"); mc.classList.add("is-draft");
        var mx = btn("fd-c-th-x", I.close, "Remove song"); mx.addEventListener("click", function (e) { e.preventDefault(); setExtra(null); }); mc.appendChild(mx); extraBox.appendChild(mc);
      }
      refresh();
    }
    function refresh() {
      var draft = window.MPChatEmoji?.encode(ta.value) ?? ta.value;
      var len = draft.trim().length, pend = photos.some(function (x) { return x.pending; }), have = photos.some(function (x) { return x.id; }) || !!extra.gif || !!extra.music;
      var wireLen = opts.reply && extra.gif ? replyPayloadText(draft,extra.gif).length : draft.length;
      post.disabled = wireLen > maxLen || pend || (!len && !have) || f.classList.contains("is-busy");
      var left = maxLen - wireLen;
      if (count._n !== wireLen) { count._n = wireLen; count.innerHTML = wireLen ? ring(left, maxLen) : ""; }
      count.classList.toggle("is-warn", left <= 40); count.classList.toggle("is-over", left <= 0);
      pick.disabled = photos.length >= maxPh;
      var open=!!(len || photos.length || extra.gif || extra.music || f.contains(document.activeElement) || f.classList.contains("fd-emoji-open"));
      if(pm)setPostOpen(open);else f.classList.toggle("is-open",open);
    }
    /* typing stays light (per dc, Dec 9): the field is only re-measured when its text could need another height,
       and at most once a frame */
    var lastH = 0, lastLen = -1;
    function grow() {
      emojiPicker?.syncDraft();
      var n = ta.value.length;
      if (n > lastLen && lastH && ta.scrollHeight <= lastH) { lastLen = n; return; } // grew but still fits
      lastLen = n; ta.style.height = "auto"; lastH = Math.min(ta.scrollHeight, 300); ta.style.height = lastH + "px";
    }
    var typed = 0;
    function onType(e) { if (typed || e?.isComposing) return; typed = requestAnimationFrame(function () { typed = 0; grow(); refresh(); }); }
    ta.addEventListener("input", onType);
    ta.addEventListener("compositionend", onType);
    ta.addEventListener("keydown", function (e) {
      if (!e.isComposing && (e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event("submit", { cancelable: true })); }
    });
    ta.addEventListener("focus", refresh);
    f.addEventListener("focusout", function () { setTimeout(refresh, 150); });
    pick.addEventListener("click", function () { file.click(); });
    file.addEventListener("change", function () {
      var files = Array.from(file.files || []);
      var uploads = window.MPChat?.media;
      if (uploads && !uploads.fits(files,photos)) {
        toast(uploads.notice);
        file.value = "";
        return;
      }
      files.slice(0, maxPh - photos.length).forEach(function (fl) {
        var ph = { id: null, pending: true, uploadBytes: fl.size, el: el("div", "fd-c-th is-busy") };
        var x = btn("fd-c-th-x", I.close, "Remove photo");
        x.addEventListener("click", function () { photos = photos.filter(function (q) { return q !== ph; }); if(ph.url)URL.revokeObjectURL(ph.url); ph.el.remove(); refresh(); });
        ph.el.appendChild(x); thumbs.appendChild(ph.el); photos.push(ph); refresh();
        var vid = /^video\//.test(fl.type || "");
        /* the thumbnail shows at once from the file itself, while it's compressed and sent */
        if (!vid && window.URL && URL.createObjectURL) { ph.url = URL.createObjectURL(fl); ph.el.style.backgroundImage = "url(" + ph.url + ")"; }
        if (vid) {
          var pv = el("video", "fd-c-th-v"); pv.muted = true; pv.playsInline = true; pv.setAttribute("playsinline", ""); pv.preload = "metadata";
          ph.url=URL.createObjectURL(fl); pv.src=ph.url+"#t=0.1";
          ph.el.insertBefore(pv, x); ph.el.classList.add("is-vid");
        }
        var active = function () { return photos.includes(ph) && f.isConnected; };
        var sending = vid ? (uploads ? uploads.upload(fl,active).then(function(d){return d.id;}) :
          Promise.reject(new Error("Reload to upload videos."))) :
          readPhoto(fl).then(function (d) { if(active())return upload(d.data, "image", d.hash); });
        sending.then(function (id) {
          if (!active()) return;
          ph.id = id; ph.pending = false; ph.el.classList.remove("is-busy"); refresh();
        }).catch(function (e) {
          if (!active()) return;
          toast(e && e.message ? e.message : "Upload failed"); if(ph.url)URL.revokeObjectURL(ph.url);
          photos = photos.filter(function (q) { return q !== ph; }); ph.el.remove(); refresh();
        });
      });
      file.value = "";
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      refresh(); if (post.disabled) return;
      var body = { text: (window.MPChatEmoji?.encode(ta.value) ?? ta.value).trim(), media: photos.filter(function (x) { return x.id; }).map(function (x) { return x.id; }) };
      if (extra.gif) { if(opts.reply)body.text=replyPayloadText(body.text,extra.gif); else body.gif=extra.gif; }
      if (extra.music) body.music = extra.music;
      /* faster (per dc, Dec 9): the composer clears and closes the moment you post; if sending fails, what you wrote
         (text, photos, GIF or song) comes back so nothing is lost */
      var keep = { text: ta.value, photos: photos, thumbs: document.createDocumentFragment(), extra: extra };
      while (thumbs.firstChild) keep.thumbs.appendChild(thumbs.firstChild);
      emojiPicker?.close(); ta.value = opts.prefill || ""; photos = []; setExtra(null); ta.blur(); grow(); haptic(10);
      f.classList.add("is-busy"); refresh();
      opts.send(body).then(function () {
        /* a song in the post becomes your profile's now playing too (per dc, Dec 6e) */
        try {
          var songUrl = body.music && body.music.url;
          if (!songUrl) { var m = String(body.text || "").match(/https:\/\/(?:music\.apple\.com|open\.spotify\.com|(?:www\.|m\.)?soundcloud\.com)\/[^\s]+/i); songUrl = m && m[0]; }
          if (songUrl && window.MPChat && MPChat.listenFromSong) MPChat.listenFromSong(songUrl);
        } catch (_) {}
        keep.photos.forEach(function (x) { x.url && URL.revokeObjectURL(x.url); });
      }).catch(function (er) {
        toast(er && er.message ? er.message : "Couldn't post. Try again.");
        if (!ta.value.trim() && !photos.length) {
          ta.value = keep.text; photos = keep.photos; thumbs.appendChild(keep.thumbs);
          var k = keep.extra; setExtra(k.gif ? "gif" : k.music ? "music" : null, k.gif || k.music);
          lastLen = -1; grow();
        }
      }).then(function () { f.classList.remove("is-busy"); refresh(); });
    });
    f._focus = function () { ta.focus(); var c = ta.value.length; try { ta.setSelectionRange(c, c); } catch (e) {} };
    setTimeout(function () { grow(); refresh(); }, 0);
    return f;
  }

  /* ---------- GIF and music pickers (sheets from the nav) ---------- */
  function sheet(title, cls) {
    if (!(window.MPProfiles && MPProfiles.openSheet)) return null;
    var sh = MPProfiles.openSheet({ title: title, owner: "fd-pick", bodyClass: "fd-pick " + cls, maxHeight: 600, deferInitialSize: cls === "fd-pick-music" });
    /* the sheet follows its content (dc, Dec 3: the GIF sheet kept the loading line's height once the GIFs came in) */
    if (sh && sh.resize && window.ResizeObserver) {
      var t = 0, ro = new ResizeObserver(function () { clearTimeout(t); t = setTimeout(function () { if (sh.body.isConnected) sh.resize(); else ro.disconnect(); }, 60); });
      ro.observe(sh.body); [].forEach.call(sh.body.children, function (c) { ro.observe(c); });
      new MutationObserver(function (m) { m.forEach(function (x) { [].forEach.call(x.addedNodes, function (n) { n.nodeType === 1 && ro.observe(n); }); }); }).observe(sh.body, { childList: true });
    }
    /* the keyboard (dc, Dec 3): the nav the sheet grows from rides on top of it (dock.js), so the sheet only
       has to refit its height whenever the visible area changes */
    var vv = window.visualViewport;
    if (sh && vv && sh.resize) {
      var raf = 0, refit = function () {
        if (!sh.body.isConnected) { vv.removeEventListener("resize", refit); vv.removeEventListener("scroll", refit); return; }
        cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { sh.resize(); });
      };
      vv.addEventListener("resize", refit); vv.addEventListener("scroll", refit);
    }
    return sh;
  }
  /* while searching (per dc, Dec 8): rows that shimmer where the results will land, not a line of text */
  function skelRows(n) {
    var f = document.createDocumentFragment();
    for (var i = 0; i < n; i++) f.appendChild(el("div", "mp-skel-row", '<i class="mp-skel mp-skel-art"></i><span><i class="mp-skel mp-skel-l1"></i><i class="mp-skel mp-skel-l2"></i></span>'));
    return f;
  }
  function openGifs(onPick) {
    if (!(window.MPChat && MPChat.gifPicker)) { toast("GIFs aren't ready yet. Try again in a moment."); return; }
    var sh = sheet("GIFs", "fd-pick-gif"); if (!sh) { toast("GIFs aren't available here"); return; }
    MPChat.gifPicker(sh.body, sh.close, function (url) { onPick(url); });
    sh.resize && sh.resize();
    setTimeout(function () { var q = sh.body.querySelector("input"); q && q.focus({ preventScroll: true }); }, 380);
  }
  function openMusic(onPick) {
    if (!(window.MPChat && MPChat.musicSearch)) { toast("Music isn't ready yet. Try again in a moment."); return; }
    var sh = sheet("Add a song", "fd-pick-music"); if (!sh) { toast("Music isn't available here"); return; }
    var lab = el("label", "fd-msearch", I.search), inp = el("input"); inp.type = "search"; inp.placeholder = "Search Apple Music"; inp.setAttribute("aria-label", "Search Apple Music"); inp.enterKeyHint = "search";
    lab.appendChild(inp);
    /* The shared sheet measures the natural height, while the list owns the overflow. */
    var st = el("p", "fd-mstatus"), ul = el("div", "fd-mlist"), box = el("div", "fd-mbox");
    box.append(st, ul); sh.body.append(lab, box);
    var t = 0, ac = null, epoch = 0;
    function row(m) {
      var b = btn("fd-mrow"), art = el("span", "fd-music-art", I.music);
      if (m.art) { var im = el("img"); im.src = m.art; im.alt = ""; im.loading = "lazy"; im.onerror = function () { im.remove(); }; art.appendChild(im); }
      var tx = el("span", "fd-music-tx"); tx.append(el("b", "", esc(m.title) + (m.explicit ? ' <i class="fd-e" aria-label="Explicit">E</i>' : "")), el("span", "", esc(m.artist || "") + (m.np ? " · Now Playing" : "")));
      b.append(art, tx);
      b.addEventListener("click", function () {
        MPChat.musicRecentAdd && MPChat.musicRecentAdd(m);
        onPick({ url: m.url, title: m.title, artist: m.artist || "", art: m.art || null }); sh.close();
      });
      return b;
    }
    /* before you type: the songs you picked lately, in Chat or as your Now Playing (dc, Dec 3) */
    function recent() {
      ul.replaceChildren(); ul.removeAttribute("aria-busy"); ul.scrollTop = 0;
      var list = MPChat.musicRecent ? MPChat.musicRecent() : [];
      st.textContent = list.length ? "" : "Find a song to share";
      list.forEach(function (m) { ul.appendChild(row(m)); });
      sh.resize && sh.resize();
    }
    function find() {
      var q = inp.value.trim(), my = ++epoch;
      if (ac) { try { ac.abort(); } catch (e) {} }
      if (q.length < 2) { recent(); return; }
      ac = window.AbortController ? new AbortController() : null;
      st.textContent = ""; ul.replaceChildren(skelRows(4)); ul.scrollTop = 0; ul.setAttribute("aria-busy", "true");
      sh.resize && sh.resize();
      MPChat.musicSearch(q, ac && ac.signal).then(function (list) {
        if (my !== epoch) return;
        ul.replaceChildren(); ul.removeAttribute("aria-busy"); ul.scrollTop = 0;
        list = (list || []).filter(function (m) { return m.url && m.title; }).slice(0, 25);
        st.textContent = list.length ? "" : "No songs found";
        list.forEach(function (m) {
          ul.appendChild(row(m));
        });
        sh.resize && sh.resize();
      }).catch(function (e) { if (my === epoch && (!e || e.name !== "AbortError")) { ul.replaceChildren(); ul.removeAttribute("aria-busy"); ul.scrollTop = 0; st.textContent = "Couldn't reach Apple Music. Try again."; sh.resize && sh.resize(); } });
    }
    inp.addEventListener("input", function () { clearTimeout(t); t = setTimeout(find, 280); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); clearTimeout(t); find(); } });
    find();
    setTimeout(function () { inp.focus({ preventScroll: true }); }, 380);
  }


  /* ---------- trending ---------- */
  var trendRequest = null;
  function loadTrend() {
    if (trendRequest) return trendRequest;
    if (S.trendAt && Date.now() - S.trendAt < 60e3) return Promise.resolve(true);
    trendRequest = api("/api/feed/tags").then(function (r) {
      if (!r || !r.ok) { S.trendAt = 0; return false; }
      S.trendAt = Date.now();
      S.trend = r.tags || []; S.trendBrands = r.brands || []; S.place = r.place || null;
      paintTrend(); return true;
    }, function () { S.trendAt = 0; return false; }).finally(function () { trendRequest = null; });
    return trendRequest;
  }
  function paintTrend() {
    var box = root && root.querySelector(".fd-trend"); if (!box) return;
    box.innerHTML = "";
    var pl = S.place && /^[A-Z]{2}$/.test(S.place.cc) ? S.place : null;
    if (!S.trend.length && !S.trendBrands.length && !pl) { box.hidden = true; return; }
    box.hidden = false;
    box.style.paddingBottom = "13px";
    box.appendChild(el("span", "fd-trend-lbl",
      '<dotted-globe style="color:var(--ink);width:80px;height:28px;display:flex;align-items:center"></dotted-globe>' +
      I.trend.replace('aria-hidden="true"','').replace('<svg ','<svg aria-label="Trending" role="img" style="width:17px;height:17px;color:var(--ink);opacity:.8" ')));
    /* the most active place this week, with its flag (per dc, Dec 6): "City, Country", or the country alone */
    if (pl) {
      var cn = pl.cc; try { cn = new Intl.DisplayNames(["en"], { type: "region" }).of(pl.cc) || pl.cc; } catch (e) {}
      var fl = pl.cc.split("").map(function (ch) { return (127397 + ch.charCodeAt(0)).toString(16); }).join("-");
      /* city only (per dc, Dec 8); the flag waves (shop.js MPWaveFlag), the plain image if that isn't loaded */
      /* tapping it lists that place's posts (per dc, Dec 9), once the Worker says it can */
      var pcHtml = '<span class="fd-place-fl"><img src="/emoji/twemoji-17/' + fl + '.svg" alt="" width="16" height="16" decoding="async"></span><span>' + esc(pl.city || cn) + "</span>";
      var pc = pl.feed ? btn("fd-chip fd-place is-tap", pcHtml, "") : el("span", "fd-chip fd-place", pcHtml);
      if (pl.feed) pc.addEventListener("click", function () { openPlace(pl.city || "", pl.cc); });
      pc.title = (pl.city ? pl.city + ", " + cn : cn) + " \u00b7 most active on the Globe this week";
      pc.setAttribute("aria-label", pc.title);
      box.appendChild(pc);
      (function wave(n) { if (window.MPWaveFlag) return window.MPWaveFlag(pc.firstChild, pl.cc, 24, 20); if (n < 20 && pc.isConnected) setTimeout(function () { wave(n + 1); }, 300); })(0);
    }
    /* the week's brands, each with its logo, open that brand's page (per dc, Dec 8) */
    if (S.trendBrands.length) brandList().then(function () {
      var at = box.querySelector(".fd-chip:not(.fd-place)");
      S.trendBrands.slice(0, 6).forEach(function (t) {
        if (!BR || !Object.prototype.hasOwnProperty.call(BR, t.brand)) return;
        var f = brandFace(t.brand), b = btn("fd-chip fd-chip-br", f.html, "Posts tagged " + f.name);
        b.addEventListener("click", function () { openBrand(t.brand); });
        box.insertBefore(b, at);
      });
    });
    S.trend.slice(0, 8).forEach(function (t) {
      var b = btn("fd-chip", "#" + esc(t.tag)); b.addEventListener("click", function () { openTag(t.tag); }); box.appendChild(b);
    });
  }

  /* ---------- list views: Latest, Saved, a tag ---------- */
  function skeleton() { var s = el("div", "fd-skel"); for (var i = 0; i < 4; i++) s.appendChild(el("div", "fd-skel-row", '<i></i><span><b></b><b></b><b></b></span>')); return s; }
  function emptyState() {
    if (!list || S.view !== "list") return;
    var st = feedState(curKey()), e = list.querySelector(".fd-empty");
    if (!st.posts.length && st.done && !st.error) {
      if (e) return;
      var msg = S.feed==="following"?"<p>No posts from people you follow yet</p><small>Follow people from their profiles to see their posts here.</small>": S.feed === "saved" ? "<p>Nothing saved yet</p><small>Tap the bookmark on any post to keep it here.</small>"
        : S.feed === "tag" ? "<p>No posts in #" + esc(S.tag) + " yet</p><small>Start it off.</small>"
        : S.feed === "place" ? "<p>No posts from here yet</p><small>New posts from this place show up here.</small>"
        : S.feed === "brand" ? "<p>No " + esc(BR && BR[S.brand] ? BR[S.brand].n : "brand") + " posts yet</p><small>Photos with the logo show up here.</small>"
        : "<p>No posts yet</p><small>Be the first to post on the Globe.</small>";
      list.appendChild(el("div", "fd-empty", msg));
    } else if (e) e.remove();
  }
  /* Latest / Saved (per dc, #460): left-aligned pills with icons; the raised pill slides to the one you pick */
  function directory(t) {
    var nav=el("div","gl-nav"), search=el("div","gl-search"), field=el("input"), toggle=btn("gl-toggle",I.search,"Search directory");
    var out=el("div","gl-results"), filters=el("div","gl-filters"), results=el("div","gl-result-list"), status=el("span","gl-sr");
    var arrow='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    field.type="search";field.enterKeyHint="search";field.placeholder="Search Globe";field.setAttribute("aria-label","Search people, posts, replies and brands");
    status.setAttribute("role","status");out.id="gl-directory-results";out.setAttribute("role","region");out.setAttribute("aria-label","Search results");
    toggle.setAttribute("aria-controls",out.id);toggle.setAttribute("aria-expanded","false");filters.setAttribute("role","group");filters.setAttribute("aria-label","Filter search results");
    field.hidden=out.hidden=true;search.append(toggle,field);out.append(filters,status,results);nav.append(t,search,out);
    var epoch=0,timer,current=null,trendStatus="loading",active="All",buttons=[],recent=new Map();
    ["All","People","Posts","Replies","Brands"].forEach(function(name){
      var b=btn("gl-filter",name);buttons.push([name,b]);filters.append(b);
      b.onclick=function(){active=name;results.scrollTop=0;paint();};
    });
    var vv=window.visualViewport;
    function fitSearch(){
      if(!vv)return;
      if(!nav.isConnected||field.hidden){vv.removeEventListener("resize",fitSearch);vv.removeEventListener("scroll",fitSearch);return;}
      var room=vv.height+vv.offsetTop-out.getBoundingClientRect().top-48;
      out.style.setProperty("--gl-room",Math.max(96,Math.floor(room))+"px");
    }
    function close(restore){
      epoch++;clearTimeout(timer);nav.classList.remove("searching");field.hidden=out.hidden=true;t.inert=false;
      fitSearch();
      toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Search directory");toggle.innerHTML=I.search;
      if(restore)toggle.focus();
    }
    toggle.onclick=function(){
      if(!field.hidden)return close(true);
      nav.classList.add("searching");t.inert=true;field.hidden=out.hidden=false;
      toggle.setAttribute("aria-expanded","true");toggle.setAttribute("aria-label","Close search");toggle.textContent="×";field.focus();vv?.addEventListener("resize",fitSearch);vv?.addEventListener("scroll",fitSearch);requestAnimationFrame(fitSearch);queue();
    };
    nav.onkeydown=function(e){if(e.key==="Escape"&&!field.hidden){e.preventDefault();e.stopPropagation();close(true);}};
    nav.onfocusout=function(e){if(e.relatedTarget&&!nav.contains(e.relatedTarget))close(false);};
    field.oninput=queue;
    function state(title,hint,icon){
      var box=el("div","gl-state",icon||I.search), head=el("strong"), small=el("small");
      head.textContent=title;small.textContent=hint;box.append(head,small);results.append(box);
    }
    function section(name){
      var group=el("section","gl-result-group");group.setAttribute("aria-label",name);group.append(el("h3","gl-heading",name));results.append(group);return group;
    }
    function row(group,type,title,sub,meta,face,thumb,action){
      var b=btn("gl-result gl-row gl-row-"+type,""), copy=el("span","gl-row-copy"), head=el("strong"), detail=el("small");
      head.textContent=title;detail.textContent=sub;copy.append(head,detail);
      if(meta){var info=el("span","gl-row-meta");info.textContent=meta;copy.append(info);}
      b.append(face,copy);if(thumb)b.append(thumb);if(type!=="post")b.append(el("span","gl-row-arrow",arrow));
      b.onclick=function(){close(false);action(b);};group.append(b);
    }
    function showSkeleton(message) {
      status.textContent=message;
      var skel=el("div","gl-result-skeletons");skel.setAttribute("aria-hidden","true");
      for(var i=0;i<3;i++)skel.append(el("div","gl-result-skeleton","<i></i><span><b></b><b></b></span>"));
      results.append(skel);
    }
    function trendFace(label) {
      var face=el("span","gl-brand-face"), mark=el("span","fd-br-logo is-ini");
      mark.textContent=label;face.append(mark);face.setAttribute("aria-hidden","true");return face;
    }
    function paintTrending() {
      if(trendStatus==="loading"){showSkeleton("Loading what’s trending");return;}
      var tags=S.trend.filter(function(x){return x&&x.tag;}).slice(0,4);
      var brands=S.trendBrands.filter(function(x){return x&&x.brand;}).slice(0,3);
      var p=S.place&&S.place.feed&&/^[A-Z]{2}$/.test(S.place.cc)?S.place:null;
      if(!tags.length&&!brands.length&&!p){
        status.textContent=trendStatus==="ready"?"Nothing is trending yet":"Trending unavailable";
        state(status.textContent,"You can still search for people, posts, replies, or brands.",I.trend);return;
      }
      status.textContent="Trending on Globe";
      var group=section("Trending on Globe");
      tags.forEach(function(t){
        row(group,"topic","#"+t.tag,"Popular topic this week","",trendFace("#"),null,function(){openTag(t.tag);});
      });
      brands.forEach(function(b){
        var label=BR&&BR[b.brand]&&BR[b.brand].n||b.brand;
        row(group,"brand",label,"Popular brand this week","",BR&&BR[b.brand]?el("span","gl-brand-face",brandFace(b.brand).mark):trendFace(label.slice(0,2).toUpperCase()),null,function(){openBrand(b.brand);});
      });
      if(p){
        var country=p.cc;try{country=new Intl.DisplayNames(["en"],{type:"region"}).of(p.cc)||p.cc;}catch(_){}
        var flag=Array.from(p.cc).map(function(c){return String.fromCodePoint(c.charCodeAt(0)+127397);}).join("");
        row(group,"place",p.city||country,"Most active place this week","",trendFace(flag),null,function(){openPlace(p.city||"",p.cc);});
      }
    }
    function paint(){
      results.replaceChildren();
      if((!current||!current.repliesAvailable)&&active==="Replies")active="All";
      buttons.forEach(function(item){item[1].hidden=item[0]==="Replies"&&(!current||!current.repliesAvailable);item[1].setAttribute("aria-pressed",String(item[0]===active));});
      filters.hidden=!current;
      if(!current){paintTrending();return;}
      if(current.initial){showSkeleton("Searching");return;}
      if(current.error){status.textContent="Search unavailable";state("Search unavailable","Try again in a moment.");return;}
      var users=(active==="All"||active==="People")?current.people:[], posts=(active==="All"||active==="Posts")?current.posts.filter(p=>!blockedForVisitor(p.id)):[], replies=(active==="All"||active==="Replies")?current.replies.filter(r=>!blockedForVisitor(r.postId)):[], brands=(active==="All"||active==="Brands")?current.brands:[];
      var moreVisible=["All","Posts","Replies"].indexOf(active)>=0&&!!current.next, group, count=users.length+posts.length+replies.length+brands.length;
      status.textContent=count?count+(count===1?" result":" results"):"No matches in loaded results";
      if(users.length){
        group=section("People");users.forEach(function(u){
          row(group,"person","@"+u.username,u.numId==null?"Profile":"Profile · #"+u.numId,"",directoryAvatar(u.username,u),null,function(b){openProfile(u.username,b);});
        });
      }
      if(posts.length){
        group=section("Posts");posts.forEach(function(p){
          var photo=p.media&&(typeof p.media==="object"?p.media.id:p.media),thumb;
          if(photo&&p.media.kind!=="video"){
            thumb=el("img","gl-post-thumb");thumb.src=media(photo);thumb.alt="";thumb.loading="lazy";thumb.onerror=function(){thumb.remove();};
          }
          row(group,"post","@"+p.author,p.text||"Media post",p.stars?p.stars+(p.stars===1?" Star":" Stars"):"",directoryAvatar(p.author,p.authorInfo),thumb,function(){openPost(p.id);});
        });
      }
      if(replies.length){
        group=section("Replies");replies.forEach(function(r){
          var item=Array.isArray(r.media)?r.media[0]:r.media, photo=item&&(typeof item==="object"?item.id:item),thumb;
          if(photo&&r.mediaKind!=="video"&&item.kind!=="video"){
            thumb=el("img","gl-post-thumb");thumb.src=media(photo);thumb.alt="";thumb.loading="lazy";thumb.onerror=function(){thumb.remove();};
          }
          row(group,"post","@"+r.author,r.text||"Media reply",r.stars?r.stars+(r.stars===1?" Star":" Stars"):"Reply",directoryAvatar(r.author,r.authorInfo),thumb,function(){openPost(r.postId,false,r.replyId);});
        });
      }
      if(brands.length){
        group=section("Brands");brands.forEach(function(b){
          row(group,"brand",b.name,"Tagged posts","",el("span","gl-brand-face",brandFace(b.id).mark),null,function(){openBrand(b.id);});
        });
      }
      if(moreVisible){
        var kind=active==="Replies"?"replies":active==="Posts"||!current.repliesAvailable?"posts":"posts and replies";
        var more=btn("gl-more",(current.loading?"Searching older ":"Search older ")+kind+(current.loading?"…":""));
        more.disabled=current.loading;more.onclick=function(){loadMore(current);};results.append(more);
      }
      if(!count&&!moreVisible)state(active==="All"?"No results":"No "+active.toLowerCase()+" found","Try a different search.");
    }
    function pageFor(q,cursor){
      var page=typeof cursor==="string"?"&cursor="+encodeURIComponent(cursor):cursor?"&offset="+encodeURIComponent(cursor):"";
      return api("/api/directory?q="+encodeURIComponent(q)+"&includeReplies=1"+page).then(function(r){if(!r||!r.ok||!Array.isArray(r.posts))throw Error("directory unavailable");return r;});
    }
    function nextPage(page,previous){
      if(Object.prototype.hasOwnProperty.call(page,"nextCursor")){
        return typeof page.nextCursor==="string"&&page.nextCursor&&page.nextCursor!==previous?page.nextCursor:null;
      }
      return typeof page.next==="number"&&page.next>(Number(previous)||0)?page.next:null;
    }
    function mergeSearchHits(items, more, key){
      var seen=new Set(items.map(key));
      return items.concat((more||[]).filter(function(item){
        var id=key(item);if(!id||seen.has(id))return false;seen.add(id);return true;
      }));
    }
    function searchPostKey(item){return item&&item.id;}
    function searchReplyKey(item){return item&&item.postId&&item.replyId?item.postId+":"+item.replyId:null;}
    function still(r){return current===r&&r.epoch===epoch&&nav.isConnected;}
    async function loadMore(r){
      if(!r||!r.next||r.loading)return;
      r.loading=true;paint();
      try{
        var page=await pageFor(r.q,r.next);if(!still(r))return;
        r.posts=mergeSearchHits(r.posts,page.posts,searchPostKey);
        r.replies=mergeSearchHits(r.replies,Array.isArray(page.replies)?page.replies:[],searchReplyKey);
        r.next=nextPage(page,r.next);
      }catch(_){if(still(r))toast("Couldn't load more results. Try again.");}
      finally{if(still(r)){r.loading=false;paint();var next=results.querySelector(".gl-more");if(next)next.focus({preventScroll:true});}}
    }
    function queue(){
      var q=field.value.trim(),token=++epoch;clearTimeout(timer);results.scrollTop=0;
      current=q?{q:q,epoch:token,initial:true}:null;
      if(!q){
        // The visible feed and this menu share one request and the same real Globe rankings.
        trendStatus=S.trendAt?"ready":"loading";paint();
        loadTrend().then(async function(ok){
          if(ok&&S.trendBrands.length)try{await brandList();}catch(_){}
          if(token!==epoch||field.hidden||!nav.isConnected)return;
          trendStatus=ok?"ready":"unavailable";paint();
        }).catch(function(){
          if(token===epoch&&!field.hidden&&nav.isConnected){trendStatus="unavailable";paint();}
        });
        return;
      }
      paint();var r=current;
      timer=setTimeout(async function(){
        try{
          var hit=recent.get(q),reuse=hit&&Date.now()-hit.time<15000;
          var pair=await Promise.all([lookupPeople(q, true),reuse?hit.page:pageFor(q)]);
          if(!still(r))return;
          if(!reuse)recent.set(q,{time:Date.now(),page:pair[1]});if(recent.size>24)recent.delete(recent.keys().next().value);
          var data=pair[1],found=mergeSearchHits([],data.posts,searchPostKey),
            foundReplies=mergeSearchHits([],Array.isArray(data.replies)?data.replies:[],searchReplyKey),
            next=nextPage(data),checked=0;
          while(!found.length&&!foundReplies.length&&next&&checked++<3&&still(r)){
            var page=await pageFor(q,next);if(!still(r))return;
            found=mergeSearchHits(found,page.posts,searchPostKey);
            foundReplies=mergeSearchHits(foundReplies,Array.isArray(page.replies)?page.replies:[],searchReplyKey);
            next=nextPage(page,next);
          }
          if(data.brands&&data.brands.length)await brandList().catch(function(){});
          if(!still(r))return;
          Object.assign(r,{initial:false,people:pair[0]||[],posts:found,replies:foundReplies,repliesAvailable:Array.isArray(data.replies),brands:data.brands||[],next:next});paint();
        }catch(_){if(still(r)){r.initial=false;r.error=true;paint();}}
      },240);
    }
    nav._invalidateVisibility = function () {
      recent.clear();
      if (!field.hidden) queue();
    };
    nav._closeDirectory = function () { if (!field.hidden) close(false); };
    return nav;
  }
  function editAction(items,p,r){
    var item=r||p;
    if(meKey()!==lc(item.author)||(!me()?.member&&Date.now()-item.createdAt>=1800000))return;
    items.push({label:"Edit",icon:I.clock,run:function(){
      var sheet=MPProfiles.openSheet({title:r?"Edit reply":"Edit post"}),field=el("textarea","gl-edit"),save=btn("fd-btn","Save changes");
      var part=r?replyParts(item.text):{text:item.text||"",gif:null};
      field.maxLength=r?(part.gif?499-part.gif.length:500):1000;field.value=part.text;sheet.body.append(field,save);sheet.resize();field.focus();
      save.onclick=async()=>{save.disabled=true;try{
        var res=await api("/api/feed/post/"+p.id+"/edit"+(r?"/"+r.id:""),{method:"POST",body:{text:part.gif?replyPayloadText(field.value,part.gif):field.value}});
        if(!res.ok)throw Error(res.error);
        eachCopy(p.id,x=>{var y=r?[x.topReply].concat(x.replies||[]).find(z=>z&&z.id===r.id):x;if(y){y.text=res.text;y.embed=null;}});
        sheet.close();if(S.view==="post")renderPost(p.id);else renderList();
      }catch(e){toast(e.message);save.disabled=false;}};
    }});
  }
  function tabs() {
    var t = el("div", "fd-tabs"); t.setAttribute("role", "tablist");
    var ink = el("i", "fd-tab-ink"); ink.setAttribute("aria-hidden", "true"); t.appendChild(ink);
    var items = {};
    [["all", "For You"], ["following", "Following"], ["saved", "Saved"]].forEach(function (d) {
      var b = btn("fd-tab", '<span class="fd-tab-c"><span>' + d[1] + "</span></span>");
      b.setAttribute("role", "tab");
      b.addEventListener("click", function () {
        if (S.feed === d[0]) { window.scrollTo({ top: 0, behavior: RM.matches ? "auto" : "smooth" }); return; }
        feedState(curKey()).y = window.scrollY;
        if (S.feed === "all") rememberForYouTab();
        S.feed = d[0]; S.tag = ""; S.brand = "";
        try { history.replaceState(null, "", d[0] === "all" ? "#globe" : "#globe/" + d[0]); } catch (e) {}
        haptic(6);
        renderList(true);
      });
      items[d[0]] = b;
      t.appendChild(b);
    });
    t._select = function (feed) {
      t.dataset.active = feed;
      Object.keys(items).forEach(function (name) {
        var active = name === feed;
        items[name].classList.toggle("on", active);
        items[name].setAttribute("aria-selected", String(active));
      });
    };
    t._select(S.feed);
    return t;
  }
  /* Keep the connected glass/tab strip while replacing feed content. An interrupted
     slide then naturally continues from its displayed position, never from a rebuilt pill. */
  var mainFeedShell = null, forYouTabCards = null;
  function rememberForYouTab() {
    var state = F.all;
    forYouTabCards = null;
    if (!state?.loaded || state.error || !list?.isConnected ||
        S.authKey !== meKey() || S.pendingShown !== authPending()) return;
    // Retain one bounded lane for the media-heavy primary feed only.
    var cards = new Map(), rows = list.children;
    for (var i = 0; i < rows.length && cards.size < 60; i++) {
      var node = rows[i], old = cardData.get(node);
      if (old && !node.querySelector(".fd-inline")) cards.set(old.post, node);
    }
    if (cards.size) forYouTabCards = { state: state, account: S.authKey, pending: S.pendingShown, cards: cards };
  }
  function takeForYouTabCards() {
    var saved = forYouTabCards;
    forYouTabCards = null;
    return saved && saved.state === F.all && saved.account === meKey() &&
      saved.pending === authPending() ? saved.cards : null;
  }
  function closeFeedDirectory() {
    if (mainFeedShell) mainFeedShell.nav._closeDirectory();
  }
  function prepareFeedShell(subpage, departing) {
    if (subpage) {
      closeFeedDirectory();
      var nested = el("div", "fd fd-tagview");
      if (departing) root.append(nested); else root.replaceChildren(nested);
      return nested;
    }
    var account = meKey();
    if (!mainFeedShell || mainFeedShell.account !== account) {
      closeFeedDirectory();
      var wrap = el("div", "fd fd-tabview"), strip = tabs(), nav = directory(strip);
      var content=el("div","fd-pull-body");
      wrap.append(nav,content);
      mainFeedShell = { wrap: wrap, strip: strip, nav: nav, content: content, account: account };
    }
    var shell = mainFeedShell;
    shell.strip._select(S.feed);
    if (shell.wrap.parentNode !== root) {
      closeFeedDirectory();
      if (departing) root.append(shell.wrap); else root.replaceChildren(shell.wrap);
    }
    shell.content.replaceChildren();
    return shell.content;
  }
  function sendPost(body) {
    return api("/api/feed", { method: "POST", body: body }).then(function (r) {
      if (!(r && r.ok && r.post)) throw new Error((r && r.error) || "Couldn't post. Try again.");
      addTop(r.post, true);
      if (r.post.tags && r.post.tags.length) { S.trendAt = 0; loadTrend(); }
    });
  }
  function renderList(fromTab, departing) {
    nearPosts?.disconnect();
    releaseReplyBar();
    S.view = "list"; closeMenu(); S.authKey = meKey(); S.stale = false; S.pendingShown = authPending();
    var wrap = prepareFeedShell(S.feed === "tag" || S.feed === "brand" || S.feed === "place", departing);
    if (S.feed === "place") {
      /* a place's page (per dc, Dec 9): its flag and name, every post from there since */
      var pq = S.placeQ.split("|"), pcity = pq[0], pcc = pq[1] || "", pcn = pcc;
      try { pcn = new Intl.DisplayNames(["en"], { type: "region" }).of(pcc) || pcc; } catch (e) {}
      var pfl = pcc.split("").map(function (ch) { return (127397 + ch.charCodeAt(0)).toString(16); }).join("-");
      var pbk = btn("fd-thb fd-thback fd-tagback", I.back, "Back"); pbk.addEventListener("click", goBack);
      var ph = el("div", "fd-taghead fd-placehead");
      ph.appendChild(pbk);
      var pbig = el("div", "fd-tag-big", '<span class="fd-place-flbig"><img src="/emoji/twemoji-17/' + pfl + '.svg" alt="" width="32" height="32" decoding="async"></span><span>' + esc(pcity || pcn) + "</span>");
      ph.append(el("div", "fd-tag-sub", "Posts from"), pbig);
      wrap.appendChild(ph);
      /* the flag waves here too, like the Trending pill (per dc, Dec 9); the plain image until shop.js has loaded */
      (function wave(n) { var fh = pbig.firstChild; if (window.MPWaveFlag) return window.MPWaveFlag(fh, pcc, 46, 38); if (n < 20 && fh.isConnected) setTimeout(function () { wave(n + 1); }, 300); })(0);
    } else if (S.feed === "brand") {
      /* a brand's page, like a #tag (per dc, Dec 8): its logo, its name, every photo it was found in */
      var bb = btn("fd-thb fd-thback fd-tagback", I.back, "Back"); bb.addEventListener("click", goBack);
      var bh = el("div", "fd-taghead fd-brandhead"), big = el("div", "fd-tag-big"), sub = el("div", "fd-tag-sub");
      bh.appendChild(bb); sub.textContent = "Posts tagged"; bh.append(sub, big); wrap.appendChild(bh);
      var want = S.brand;
      brandList().then(function () {
        if (S.brand !== want || !BR || !BR[want]) return;
        var f = brandFace(want); big.innerHTML = f.html;
      });
    } else if (S.feed === "tag") {
      /* a Back of its own (per dc, Dec 6f), the same circle as on a post page */
      var tb = btn("fd-thb fd-thback fd-tagback", I.back, "Back"); tb.addEventListener("click", goBack);
      var th = el("div", "fd-taghead");
      th.appendChild(tb);
      th.append(el("div", "fd-tag-sub", "Posts tagged"), el("div", "fd-tag-big", "#" + esc(S.tag)));
      wrap.appendChild(th);
    }
    if (S.feed === "all") { var tr = el("div", "fd-trend"); tr.hidden = true; wrap.appendChild(tr); }
    if (S.feed !== "saved" && S.feed !== "brand" && S.feed !== "place") wrap.appendChild(composer({ send: sendPost, prefill: S.feed === "tag" ? "#" + S.tag + " " : "", placeholder: S.feed === "tag" ? "Post in #" + S.tag : "" }));
    pill = btn("fd-newpill", "New posts"); pill.hidden = true;
    pill.addEventListener("click", function () { flushQueued(); window.scrollTo({ top: 0, behavior: RM.matches ? "auto" : "smooth" }); });
    wrap.appendChild(pill);
    list = el("div", "fd-list"); wrap.appendChild(list);
    sentinel = el("div", "fd-sentinel"); wrap.appendChild(sentinel);
    if (S.feed === "all") { paintTrend(); loadTrend(); }
    if(S.feed==="following"&&fromTab)delete F.following;
    var st = feedState(curKey()), tabCards = fromTab && S.feed === "all" ? takeForYouTabCards() : null;
    if(S.feed==="following"&&!meKey()){list.textContent="Sign in to see people you follow.";return;}
    if (S.feed === "saved" && !meKey()) {
      st.posts = []; st.done = true;
      var so = el("div", "fd-empty", "<p>Your saved posts</p><small>Sign in to save posts and find them here.</small>"), b = btn("fd-btn", "Sign in");
      b.addEventListener("click", signIn); so.appendChild(b); list.appendChild(so);
      return;
    }
    if (S.feed === "saved" && !st.loaded) { st.posts = []; st.next = null; st.done = false; }
    if (st.queued.length && pill) pill.hidden = false;
    if (st.posts.length) {
      var rows = document.createDocumentFragment();
      st.posts.forEach(function (p) {
        var node = returningCards?.get(p) || tabCards?.get(p), old = node && cardData.get(node);
        if (!old || old.data !== JSON.stringify(p)) node = card(p);
        else {
          nearPosts?.observe(node);
          node.classList.remove("is-new");
          node.querySelectorAll("video").forEach(function(v){ if(v._feedSrc) watchVideo(v); else autoplay(v); });
        }
        rows.appendChild(node);
      });
      list.appendChild(rows);
    }
    else if (!st.done) list.appendChild(skeleton());
    emptyState();
    watch();
    if (!st.posts.length && !st.loading && !st.done) loadMore();
    if (fromTab) window.scrollTo(0, st.y || 0);
  }
  function addTop(p, mine) {
    var keys = ["all"].concat((p.tags || []).map(function (t) { return "tag:" + t; }));
    keys.forEach(function (k) { if (!F[k]) return; var st = F[k]; if (!st.posts.some(function (x) { return x.id === p.id; })) st.posts.unshift(p); });
    if (S.view !== "list" || !list || keys.indexOf(curKey()) < 0) return;
    if (list.querySelector('.fd-post[data-id="' + p.id + '"]')) return;
    var c = card(p); c.classList.add("is-new"); list.insertBefore(c, list.firstChild); emptyState();
    if (mine) setTimeout(function () { c.classList.remove("is-new"); }, 600);
  }
  function flushQueued() { var st = feedState(curKey()), q = st.queued; st.queued = []; if (pill) pill.hidden = true; q.reverse().forEach(function (p) { addTop(p); }); }
  function watch() {
    if (io) io.disconnect();
    if (!window.IntersectionObserver || !sentinel) return;
    io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) loadMore(); }, { rootMargin: "900px 0px" });
    io.observe(sentinel);
  }
  function feedQuery(st) {
    var q = "/api/feed?limit=15" + (st.next ? "&before=" + encodeURIComponent(st.next) : "");
    if (S.feed === "saved") q += "&saved=1"; else if (S.feed === "tag") q += "&tag=" + encodeURIComponent(S.tag); else if (S.feed === "brand") q += "&brand=" + encodeURIComponent(S.brand); else if (S.feed === "place") q += "&place=" + encodeURIComponent(S.placeQ);
    return q;
  }
  function loadMore() {
    var key = curKey(), st = feedState(key);
    if (st.loading || st.done || S.view !== "list") return;
    st.loading = true; st.error = false;
    var generation = st.loadGeneration = (st.loadGeneration || 0) + 1;
    function current(){return F[key]===st && st.loadGeneration===generation;}
    return api(feedQuery(st)).then(async function (r) {
      if (!(r && r.ok)) throw new Error();
      if(!current())return;var live = S.view === "list" && curKey() === key && list;
      var sk = live && list.querySelector(".fd-skel"); sk && sk.remove();
      var batch=(r.posts||[]).filter(p=>!blockedForVisitor(p.id));
      if(key==="following")batch=batch.filter(p=>p.authorInfo?.following);
      if(key==="all"){
        const score=p=>(1+Math.log1p(p.stars+2*p.replyCount)+(p.authorInfo?.following?3:0)+(p.saved?1:0))/(1+Math.max(0,Date.now()-p.createdAt)/43200000)**.8;
        batch.sort((a,b)=>score(b)-score(a));
      }
      var ids = new Set(st.posts.map(function(p){return p.id;}));
      var append=[];
      batch.forEach(function (p) {
        if (ids.has(p.id)) return;
        ids.add(p.id);
        st.posts.push(p);
        if(live)append.push(p);
      });
      st.next = r.next; st.done = !r.next; st.loaded = true;
      // Store the response once, then build expensive cards in visible batches.
      // A changed list can draw from st.posts itself; never append to it here.
      function viewStillCurrent(){return current() && live===list && live.isConnected && S.view==="list" && curKey()===key;}
      for(var start=0;start<append.length&&viewStillCurrent();start+=5){
        var rows=document.createDocumentFragment();
        append.slice(start,start+5).forEach(function(p){
          if(st.posts.includes(p) && !live.querySelector('.fd-post[data-id="'+CSS.escape(String(p.id))+'"]'))rows.appendChild(card(p));
        });
        live.appendChild(rows);
        if(start+5<append.length){
          await new Promise(function(done){
            var timeout=setTimeout(finish,85), frame=requestAnimationFrame(finish);
            function finish(){clearTimeout(timeout);cancelAnimationFrame(frame);done();}
          });
        }
      }
      if(live&&viewStillCurrent()&&key==="following"&&r.next&&(st.posts.length<8||!batch.length)){
        st.scans=(st.scans||0)+1;
        if(st.scans<4)setTimeout(()=>{if(curKey()===key&&current())loadMore();},30);
        else {
          const more=btn("fd-btn","Load older posts");
          more.onclick=()=>{more.remove();st.scans=0;loadMore();};list.append(more);
        }
      }
    }).catch(function () {
      if(!current())return;
      st.error = true;
      if (list && S.view === "list" && curKey() === key) {
        var sk = list.querySelector(".fd-skel"); sk && sk.remove();
        if (!list.querySelector(".fd-err")) {
          var er = el("div", "fd-err", "<p>Couldn't load the Globe</p>"), b = btn("fd-btn", "Try again");
          b.addEventListener("click", function () { er.remove(); loadMore(); }); er.appendChild(b); list.appendChild(er);
        }
      }
    }).then(function () {
      if(!current())return;
      st.loading=false;emptyState();
      // The sentinel may have crossed the threshold while cards were
      // appending and loading was still true. Let it re-evaluate once.
      if(!st.error&&!st.done&&key!=="following"&&S.view==="list"&&curKey()===key)watch();
    });
  }
  function reload() {
    var st = feedState(curKey());
    st.loadGeneration = (st.loadGeneration || 0) + 1;
    st.posts = []; st.next = null; st.done = false; st.queued = []; st.loading = false; st.loaded = false;
    if (S.view !== "list") return Promise.resolve();
    if (list) { list.innerHTML = ""; list.appendChild(skeleton()); }
    if (pill) pill.hidden = true;
    if (S.feed === "all") { S.trendAt = 0; loadTrend(); }
    return loadMore() || Promise.resolve();
  }

  /* ---------- a post with replies ---------- */
  var replyForm = null;
  function focusReply() { if (replyForm?.matches(".fd-guest-reply")) replyForm.click(); else replyForm && replyForm._focus && replyForm._focus(); var kb = document.getElementById("fd-kb"); kb && setTimeout(function () { kb.remove(); }, 0); }
  function keyboardBridge() {
    var kb = document.getElementById("fd-kb") || el("input");
    kb.id = "fd-kb"; kb.setAttribute("aria-hidden", "true"); kb.tabIndex = -1;
    kb.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0;pointer-events:none";
    document.body.appendChild(kb);
    try { kb.focus({ preventScroll: true }); } catch (e) {}
    setTimeout(function () { kb.isConnected && document.activeElement === kb && (kb.blur(), kb.remove()); }, 2500);
  }
  function replyRow(p, r) {
    var row = el("div", "fd-r"); row.dataset.id = r.id; row.dataset.pid = p.id; row._author = lc(r.author);
    var railc = el("div", "fd-railcol"); railc.appendChild(avButton(r.author, r.authorInfo));
    var body = el("div", "fd-body");
    body.appendChild(head(r.author, r.authorInfo, r.createdAt, function (b) {
      var items = [{ label: "Reply", icon: I.reply, run: function () { mentionReply(r.author, r); } }];
      editAction(items,p,r);if (canRemove(r.author, p.author)) items.push({ label: "Delete reply", icon: I.trash, danger: true, armed: "Tap again to delete", run: function () { removeReply(p, r, row); } });
      openMenu(b, items);
    }));
    var gif = replyTextAndGif(body,r);
    if (r.media && r.media.length) body.appendChild(photoGrid(r, function (i) { viewer(Object.assign({ author: r.author }, r), i); }));
    var ren2 = r.embed && (!gif || String(r.embed.url || "").split("#")[0] !== gif.split("#")[0]) && embedCard(r.embed); ren2 && body.appendChild(ren2);
    var acts = el("div", "fd-acts");
    var rb = btn("fd-act fd-reply", I.reply, "Reply to " + lc(r.author)); rb.addEventListener("click", function () { mentionReply(r.author, r); });
    acts.append(starButton(p, r), rb);
    body.appendChild(acts);
    row.append(railc, body);
    row.addEventListener("click", function (e) {
      var at = e.target.closest(".fd-at"), tg = e.target.closest(".fd-tag");
      if (at) openProfile(at.dataset.u, at); else if (tg) openTag(tg.dataset.t);
    });
    return row;
  }
  function mentionReply(name, r) {
    if (!replyForm) return;
    if (!replyForm._focus) { focusReply(); return; }
    replyForm._target && replyForm._target(r ? { author: r.author, text: r.text || (r.media && r.media.length ? (isVid(r, r.media[0]) ? "a video" : "a photo") : "") } : null);
    var ta = replyForm.querySelector(".fd-c-text"), tag = "@" + lc(name) + " ";
    if (ta && lc(name) !== meKey() && ta.value.indexOf(tag) < 0) { ta.value = tag + ta.value; ta.dispatchEvent(new Event("input")); }
    focusReply();
  }
  function removeReply(p, r, row) {
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/replies/" + encodeURIComponent(r.id), { method: "DELETE" }).then(function (x) {
      if (!(x && x.ok)) throw new Error();
      p.replies = (p.replies || []).filter(function (q) { return q.id !== r.id; }); setReplyCount(p.id, p.replies.length);
      row.classList.add("is-out"); setTimeout(function () { var box = row.parentNode; row.remove(); box && box._rails && box._rails(); }, RM.matches ? 0 : 260);
    }).catch(function () { toast("Couldn't delete. Try again."); });
  }
  function setReplyCount(id, n) {
    eachCopy(id, function (x) { x.replyCount = n; }); paintAll(id);
    var s = document.querySelector(".fd-stats-replies"); if (s && S.post && S.post.id === id) s.textContent = plural(n, "reply", "replies");
  }
  function detail(p) {
    var a = el("article", "fd-post is-detail"); a.dataset.id = p.id;
    var top = el("div", "fd-dhead");
    top.appendChild(avButton(p.author, p.authorInfo));
    var who = el("div", "fd-dwho");
    who.appendChild(head(p.author, p.authorInfo, p.createdAt, function (b) { postMenu(p, b); }, true));
    top.append(who);
    a.appendChild(top);
    paintVisibility(a, p);
    if (p.text) a.appendChild(textBox(p.text, p.author, p.authorInfo));
    if (p.media && p.media.length) a.appendChild(photoGrid(p, function (i) { viewer(p, i); }));
    attachments(p, a);
    var tm = el("time", "fd-dtime"), dd = new Date(p.createdAt || 0); tm.dateTime = dd.toISOString(); tm.title = fullTime(p.createdAt);
    /* "Dec 3 · 11:58 AM" (the year joins when it isn't this year) in a capsule at the end of the bar (dc, Dec 3) */
    var dOpt = { month: "short", day: "numeric" }; if (dd.getFullYear() !== new Date().getFullYear()) dOpt.year = "numeric";
    tm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
    tm.appendChild(document.createTextNode(dd.toLocaleDateString(void 0, dOpt) + " · " + dd.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" })));
    /* the date and time ride in the actions bubble on the post page (dc, Dec 3) */
    var acts = actions(p, focusReply); acts.classList.add("has-time"); acts.appendChild(tm);
    a.appendChild(acts);
    a.addEventListener("click", function (e) {
      var at = e.target.closest(".fd-at"), tg = e.target.closest(".fd-tag");
      if (at) openProfile(at.dataset.u, at); else if (tg) openTag(tg.dataset.t);
    });
    return a;
  }
  function renderPost(id, focus, replyId) {
    if(endReturn)endReturn();
    if(S.view==="list") parkFeed();
    nearPosts?.disconnect();
    releaseReplyBar();
    document.dispatchEvent(new Event("mp-post-view-change"));
    S.view = "post"; closeMenu(); S.authKey = meKey(); S.stale = false; S.pendingShown = authPending();
    closeFeedDirectory();
    root.innerHTML = "";
    var wrap = el("div", "fd fd-detail");
    /* top bar (per dc, #467, after Threads): Back, a "Post" pill with the views under it, and a bell for replies.
       The page has its own Back, so the nav keeps its shape between the feed and a post. */
    var bar = el("div", "fd-thbar");
    var back = btn("fd-thb fd-thback", I.back, "Back"); back.addEventListener("click", goBack);
    var mid = el("div", "fd-thmid", "<b>Post</b><small>&nbsp;</small>");
    var bell = btn("fd-thb fd-thbell", I.bell, "Notify me about replies"); bell.disabled = true;
    bar.append(back, mid, bell); wrap.appendChild(bar);
    var holder = el("div", "fd-post-holder"); holder.appendChild(skeleton()); wrap.appendChild(holder);
    root.appendChild(wrap);
    window.scrollTo(0, 0);
    return api("/api/feed/post/" + encodeURIComponent(id)).then(function (r) {
      if (S.view !== "post" || S.postId !== id || !holder.isConnected) return;
      holder.innerHTML = "";
      if (blockedForVisitor(id) || !(r && r.ok && r.post)) { holder.appendChild(el("div", "fd-empty", "<p>This post isn't here anymore</p><small>It may have been deleted.</small>")); return; }
      var p = S.post = r.post;
      eachCopy(p.id, function (x) { if (x !== p) { x.stars = p.stars; x.starred = p.starred; x.saved = p.saved; x.replyCount = p.replyCount; } });
      mid.querySelector("small").textContent = compact(p.views || 0) + (p.views === 1 ? " view" : " views");
      paintBell(bell, p);
      holder.appendChild(detail(p));
      var replies = el("div", "fd-replies");
      replyForm = composer({ reply: true, bar: true, postId: p.id, target: { author: p.author, text: p.text || (p.media && p.media.length ? (isVid(p, p.media[0]) ? "a video" : "a photo") : "") }, placeholder: "Reply to " + lc(p.author) + "…", send: function (body) {
        return api("/api/feed/post/" + encodeURIComponent(p.id) + "/replies", { method: "POST", body: body }).then(function (x) {
          if (!(x && x.ok && x.reply)) throw new Error((x && x.error) || "Couldn't reply. Try again.");
          (p.replies = p.replies || []).push(x.reply); setReplyCount(p.id, x.replyCount);
          var rr = replyRow(p, x.reply); rr.classList.add("is-new"); placeReply(replies, rr, x.reply); replies._rails && replies._rails();
          var nr = holder.querySelector(".fd-noreplies"); nr && nr.remove();
        });
      } });
      wrap.appendChild(replyForm);
      replyBar(replyForm);
      (p.replies || []).forEach(function (x) { placeReply(replies, replyRow(p, x), x); });
      replyRails(replies);
      if (!(p.replies || []).length) replies.appendChild(el("div", "fd-noreplies", "No replies yet. Start the conversation."));
      holder.appendChild(replies);
      if (focus) setTimeout(focusReply, 80);
      if (replyId) requestAnimationFrame(function () {
        if (!holder.isConnected || S.view !== "post" || S.postId !== id) return;
        var row=Array.from(replies.querySelectorAll(".fd-r[data-id]")).find(function(node){return node.dataset.id===replyId;});
        if (!row) return toast("That reply is no longer available.");
        row.tabIndex=-1;
        row.focus({preventScroll:true});
        row.scrollIntoView({block:"center",behavior:"instant"});
      });
    }).catch(function () {
      holder.innerHTML = "";
      var er = el("div", "fd-err", "<p>Couldn't load this post</p>"), b = btn("fd-btn", "Try again");
      b.addEventListener("click", function () { renderPost(id, focus, replyId); }); er.appendChild(b); holder.appendChild(er);
    });
  }

  function compact(n) { try { return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n); } catch (e) { return String(n); } }
  function paintBell(b, p) {
    b.disabled = false;
    var on = !!p.watching;
    b.classList.toggle("is-on", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.setAttribute("aria-label", on ? "Replies notify you. Turn off" : "Notify me about replies");
    b.onclick = function () {
      if (!meKey()) { toast("Sign in to get reply notifications"); return; }
      var next = !p.watching; p.watching = next; paintBell(b, p); haptic(8);
      b.classList.remove("is-jingle"); void b.offsetWidth; b.classList.add("is-jingle");
      setTimeout(function () { b.classList.remove("is-jingle"); }, 1100);
      toast(next ? "You'll be notified about replies" : "Reply notifications off");
      api("/api/feed/post/" + encodeURIComponent(p.id) + "/watch", { method: "POST", body: { on: next } }).then(function (r) {
        if (!(r && r.ok)) throw new Error();
      }).catch(function () { p.watching = !next; paintBell(b, p); toast("Couldn't update. Try again."); });
    };
  }
  /* the reply pill sits right above the nav, the nav's width and height (per dc, #467) */
  var barFrame = 0, barTimer = 0;
  var releaseReplyBar = function () {};
  function replyBar(f) {
    var disposed = false;
    function place() {
      barFrame = 0;
      if (!f.isConnected) return;
      var d = document.getElementById("mp-dock"), dr = d && d.getClientRects().length ? d.getBoundingClientRect() : null;
      var w = dr && dr.width > 120 ? dr.width : Math.min(window.innerWidth - 32, 400);
      /* its height above the nav is set in CSS from the nav's own position (dc, Dec 3: measuring the nav while the page
         scrolled let the pill drift up); only the width is matched here */
      if (f._w === Math.round(w)) return;
      f._w = Math.round(w);
      f.style.setProperty("--rb-w", f._w + "px");
    }
    function soon() { if (!barFrame) barFrame = requestAnimationFrame(place); }
    function follow() { if (disposed) return; clearInterval(barTimer); var n = 0; barTimer = setInterval(function () { place(); if (++n > 20 || !f.isConnected) clearInterval(barTimer); }, 30); }
    place();
    window.addEventListener("resize", soon);
    if (window.visualViewport) { visualViewport.addEventListener("resize", soon); visualViewport.addEventListener("scroll", soon); }
    f.addEventListener("focusin", follow); f.addEventListener("focusout", function () { setTimeout(follow, 0); });
    document.addEventListener("mp-dock-moved", soon);
    // A thread owns these callbacks only until the next feed render.
    releaseReplyBar = function () {
      disposed = true;
      window.removeEventListener("resize", soon);
      window.visualViewport?.removeEventListener("resize", soon);
      window.visualViewport?.removeEventListener("scroll", soon);
      document.removeEventListener("mp-dock-moved", soon);
      cancelAnimationFrame(barFrame);
      clearInterval(barTimer);
      barFrame = barTimer = 0;
      releaseReplyBar = function () {};
    };
  }

  /* ---------- navigation ---------- */
  /* in-app navigation marks history as ours, so Back pops it instead of leaving the site */
  function push(hash) { try { if (location.hash !== hash) { history.pushState(null, "", hash); S.navved = true; } } catch (e) {} }
  function rememberY() { if (S.view === "list") feedState(curKey()).y = window.scrollY; }
  function openPost(id, focus, replyId) {
    if (!id) return;
    rememberY();
    S.postId = id;
    push("#globe/" + encodeURIComponent(id));
    ensureRoot();
    renderPost(id, focus, replyId);
  }
  function openTag(t) {
    t = lc(t).replace(/^#/, ""); if (!/^[a-z0-9_]{1,30}$/.test(t)) return;
    rememberY();
    S.feed = "tag"; S.tag = t; S.postId = null;
    push("#globe/tag/" + t);
    ensureRoot(); renderList(); window.scrollTo(0, 0);
  }
  function openBrand(k) {
    k = lc(k); if (!/^[a-z0-9]{1,30}$/.test(k)) return;
    rememberY();
    S.feed = "brand"; S.brand = k; S.tag = ""; S.postId = null;
    push("#globe/brand/" + k);
    ensureRoot(); renderList(); window.scrollTo(0, 0);
  }
  function openPlace(city, cc) {
    if (!/^[A-Z]{2}$/.test(cc)) return;
    rememberY();
    S.feed = "place"; S.placeQ = String(city || "").slice(0, 60) + "|" + cc; S.tag = ""; S.brand = ""; S.postId = null;
    push("#globe/place/" + cc + (city ? "/" + encodeURIComponent(city) : ""));
    ensureRoot(); renderList(); window.scrollTo(0, 0);
  }
  var pendingPostBack = null;
  function goBack() {
    if (/^#globe\/./.test(location.hash) && history.length > 1 && S.navved) {
      if (S.view === "post") {
        if (pendingPostBack?.hash === location.hash && performance.now() < pendingPostBack.until) return;
        pendingPostBack = {hash:location.hash,until:performance.now()+650};
      }
      history.back();
      return;
    }
    S.feed = "all"; S.tag = ""; S.brand = ""; S.placeQ = ""; S.postId = null;
    try { history.replaceState(null, "", "#globe"); } catch (e) {}
    showFromHash();
  }
  function parse(h) {
    var m;
    if ((m = /^#globe\/(p\d+)$/.exec(h))) return { view: "post", id: m[1] };
    if(h==="#globe/following")return {view:"list",feed:"following"};
    if (h === "#globe/saved") return { view: "list", feed: "saved" };
    if ((m = /^#globe\/tag\/([A-Za-z0-9_]{1,30})$/.exec(h))) return { view: "list", feed: "tag", tag: m[1].toLowerCase() };
    if ((m = /^#globe\/brand\/([a-z0-9]{1,30})$/.exec(h))) return { view: "list", feed: "brand", brand: m[1] };
    if ((m = /^#globe\/place\/([A-Z]{2})(?:\/([^/]{1,200}))?$/.exec(h))) { var pc0 = ""; try { pc0 = decodeURIComponent(m[2] || ""); } catch (e) {} return { view: "list", feed: "place", placeQ: pc0.slice(0, 60) + "|" + m[1] }; }
    return { view: "list", feed: "all" };
  }
  var returningCards, endReturn, parkedFeed;
  function parkFeed(){
    parkedFeed = null;
    var key = curKey(), state = F[key], wrap = root.firstElementChild;
    if (!state?.loaded || state.loading || state.error || !list || !wrap?.contains(list) ||
        S.authKey !== meKey() || S.pendingShown !== authPending() || list.querySelector(".fd-inline")) return;
    state.y = window.scrollY;
    parkedFeed = {key:key,state:state,account:meKey(),pending:S.pendingShown,wrap:wrap,
      list:list,pill:pill,sentinel:sentinel,posts:state.posts,length:state.posts.length,dirty:new Set()};
    io?.disconnect();
  }
  function restoreParkedFeed(saved, departing){
    var state = F[curKey()];
    if (!saved || saved.state !== state || saved.key !== curKey() || saved.account !== meKey() ||
        saved.pending !== authPending() || state.loading || state.error || saved.posts !== state.posts ||
        saved.length !== state.posts.length || saved.dirty.size > 8 || saved.wrap.isConnected) return false;
    closeMenu();
    releaseReplyBar();
    S.view = "list"; S.authKey = saved.account; S.stale = false; S.pendingShown = saved.pending;
    list = saved.list; pill = saved.pill; sentinel = saved.sentinel;
    if (pill) pill.hidden = !state.queued.length;
    // Only posts touched while the thread was open can need a repaint.
    saved.dirty.forEach(function(id){
      if (!safeFeedId(id)) return;
      var node = list.querySelector('.fd-post[data-id="' + id + '"]');
      var previous = node && cardData.get(node);
      if (previous && previous.data !== JSON.stringify(previous.post)) node.replaceWith(card(previous.post));
    });
    if (departing) root.append(saved.wrap); else root.replaceChildren(saved.wrap);
    return true;
  }
  function wakeParkedFeed(saved){
    var start = 0;
    function step(){
      if (S.view !== "list" || list !== saved.list || !saved.wrap.isConnected || S.authKey !== meKey()) return;
      var rows = saved.list.children;
      for(var end = Math.min(rows.length,start+8);start<end;start++){
        var row = rows[start];
        if (!row.matches(".fd-post")) continue;
        nearPosts?.observe(row);
        row.querySelectorAll("video").forEach(function(v){ if(v._feedSrc) watchVideo(v); else autoplay(v); });
      }
      if(start<rows.length)requestAnimationFrame(step);
      else {
        watch();
        if (S.feed === "all") { paintTrend(); loadTrend(); }
      }
    }
    requestAnimationFrame(step);
  }
  function stagePostReturn(detail) {
    if (!detail?.animate || RM.matches || document.hidden) return null;
    var holder = detail.querySelector(".fd-post-holder"), rect = detail.getBoundingClientRect();
    if (!holder || !rect.width) return null;
    var panel = root.closest("#forum");
    var x = Math.max(0,parseFloat(holder.style.translate)||0);
    var animations=[], timer, after;
    // Leave the post connected at the exact painted position. Reparenting it
    // loses the first frame on Safari, especially with an image in view.
    detail.inert = true;
    detail.setAttribute("aria-hidden","true");
    Object.assign(detail.style,{position:"fixed",top:rect.top+"px",left:rect.left+"px",
      width:rect.width+"px",boxSizing:"border-box",margin:"0",pointerEvents:"none",zIndex:"1"});
    panel.classList.add("mp-globe-post-return");
    var incoming;
    function finish(){
      if (endReturn !== finish) return;
      endReturn = null;
      clearTimeout(timer);
      detail.remove();
      if (incoming) { incoming.inert = false; incoming.removeAttribute("aria-hidden"); }
      animations.forEach(function(a){a.cancel();});
      panel.classList.remove("mp-globe-post-return");
      after?.();
    }
    endReturn = finish;
    function move(node, from, to, entering){
      var first={opacity:entering?0:1}, last={opacity:entering?1:0};
      if(from!=null){first.translate=from+"px 0";last.translate=to+"px 0";}
      var a=node.animate([first,last],{duration:340,easing:"cubic-bezier(.24,.58,.32,1)",fill:"both"});
      a.id=entering?"fd-list-return":"fd-post-release";
      animations.push(a);
    }
    function enterPart(node){
      var r=node.getBoundingClientRect(), vp=window.visualViewport;
      var top=vp?.offsetTop||0, bottom=top+(vp?.height||innerHeight);
      if (r.height && r.bottom > top && r.top < bottom) move(node,-16,0,true);
    }
    return function reveal(onSettled){
      after = onSettled;
      incoming = root.lastElementChild;
      if (!incoming || incoming === detail) { finish(); return; }
      incoming.inert = true;
      incoming.setAttribute("aria-hidden","true");
      try {
        Array.from(detail.children).forEach(function(n){if(n===holder)move(n,x,x+18,false);else move(n,null,null,false);});
        // The feed is already in normal flow at its saved scroll position.
        // Keep the chrome anchored, and never translate the paginated list.
        var nav = incoming.querySelector(":scope > .gl-nav");
        if(nav) move(nav,null,null,true);
        var body = incoming.querySelector(":scope > .fd-pull-body")||incoming;
        Array.from(body.children).forEach(function(n){
          if(n!==nav && n!==list) enterPart(n);
        });
        if (list && incoming.contains(list)) {
          var rows=list.children, lo=0,hi=rows.length, vp=window.visualViewport;
          var top=vp?.offsetTop||0, bottom=top+(vp?.height||innerHeight);
          while(lo<hi){
            var mid=(lo+hi)>>>1;
            if(rows[mid].getBoundingClientRect().bottom<=top)lo=mid+1;else hi=mid;
          }
          for(var i=lo;i<rows.length;i++){
            var r=rows[i].getBoundingClientRect();
            if(r.top>=bottom)break;
            if(r.height&&r.bottom>top)move(rows[i],-16,0,true);
          }
        }
        Promise.all(animations.map(function(a){return a.finished;})).then(finish,finish);
        timer=setTimeout(finish,640);
      } catch(e){finish();}
    };
  }
  window.addEventListener("resize", function () { if(endReturn)endReturn(); });
  window.addEventListener("pagehide", function () { if(endReturn)endReturn(); });
  function showFromHash() {
    pendingPostBack = null;
    if(endReturn)endReturn();
    ensureRoot(); if (!root) return;
    var r = parse(location.hash || "");
    if (r.view === "post") { S.postId = r.id; renderPost(r.id); return; }
    var detail = S.view==="post" && S.authKey===meKey() && root.closest("#forum.on") && root.querySelector(".fd-detail");
    var reveal = stagePostReturn(detail);
    var saved = parkedFeed, departingId = S.postId;
    parkedFeed = null;
    var warmed = false;
    S.postId = null; S.post = null; replyForm = null;
    S.feed = r.feed; S.tag = r.tag || ""; S.brand = r.brand || ""; S.placeQ = r.placeQ || "";
    if (detail) warmed = restoreParkedFeed(saved, reveal && detail);
    if(!warmed && detail && list && mainFeedShell?.account===meKey() && mainFeedShell.content.contains(list)){
      returningCards=new Map();
      Array.from(list.children).forEach(function(n){
        var old=cardData.get(n);
        if(old && old.post.id!==departingId && !n.querySelector(".fd-inline")) returningCards.set(old.post,n);
      });
    }
    if(!warmed) try { renderList(false, reveal && detail); } finally { returningCards=null; }
    var y = feedState(curKey()).y || 0;
    window.scrollTo({top:y,behavior:"instant"});
    var wake = warmed ? function(){wakeParkedFeed(saved);} : null;
    if(reveal) reveal(wake); else wake?.();
  }

  /* ---------- live ---------- */
  document.addEventListener("mp-feed", function (e) {
    var m = e.detail || {};
    if (m.t === "feed" && m.post) {
      if (blockedForVisitor(m.post.id)) return;
      if (lc(m.post.author) === meKey()) return; // your own arrives from the POST
      var all = feedState("all");
      if (all.posts.some(function (x) { return x.id === m.post.id; }) || all.queued.some(function (x) { return x.id === m.post.id; })) return;
      var here = S.view === "list" && (curKey() === "all" || (S.feed === "tag" && (m.post.tags || []).indexOf(S.tag) >= 0));
      if (here && window.scrollY < 120) addTop(m.post);
      else if (here) { feedState(curKey()).queued.unshift(m.post); if (pill) pill.hidden = false; }
      else all.queued.unshift(m.post);
      if (m.post.tags && m.post.tags.length) S.trendAt = 0;
    } else if (m.t === "feed-embed" && m.embed) {
      eachCopy(m.post, function (x) {
        if (!m.reply) x.embed = m.embed;
        else [x.topReply].concat(x.replies || []).forEach(function (r) { if (r && r.id === m.reply) r.embed = m.embed; });
      });
      var sel = m.reply ? '.fd-r[data-pid="' + m.post + '"][data-id="' + m.reply + '"] > .fd-body' : '.fd-post[data-id="' + m.post + '"] > .fd-body, .fd-post.is-detail[data-id="' + m.post + '"]';
      document.querySelectorAll(sel).forEach(function (host) {
        if (host.querySelector(":scope > .fd-embed")) return;
        var en = embedCard(m.embed); if (!en) return;
        var acts = host.querySelector(":scope > .fd-acts, :scope > .fd-dtime");
        acts ? host.insertBefore(en, acts) : host.appendChild(en);
      });
    } else if (m.t === "feed-poll" && m.counts) {
      eachCopy(m.post, function (x) { if (x.poll) { x.poll = { options: x.poll.options, counts: m.counts, total: m.total, mine: x.poll.mine }; } });
      paintPoll(m.post);
    } else if (m.t === "feed-visibility" && safeFeedId(m.post) && isOwner()) {
      if (typeof m.visitorHidden !== "boolean") return;
      eachCopy(m.post, function (x) { x.visitorHidden = m.visitorHidden; });
      paintAll(m.post);
    } else if (m.t === "feed-del" && safeFeedId(m.post)) {
      rememberVisitorRemoval(m.post);
      dropPost(m.post, true);
      if (!meKey()) { S.trendAt = 0; mainFeedShell?.nav._invalidateVisibility?.(); }
    } else if (m.t === "feed-refresh") {
      if (!meKey()) guestRemovals.clear();
      S.trendAt = 0;
      mainFeedShell?.nav._invalidateVisibility?.();
      clearTimeout(feedRefreshTimer);
      feedRefreshTimer = setTimeout(function () {
        if (!root || !document.getElementById("forum")?.classList.contains("on")) {
          F = {}; S.stale = true; return;
        }
        if (S.view === "post") {
          F = {};
          if (!meKey() && !S.post) showFromHash();
          return;
        }
        // A refresh hint never replaces a draft or dismisses an open keyboard.
        var input = root.querySelector(".fd-c-text"), scroll = window.scrollY;
        if (input?.value || (input && document.activeElement === input) ||
            root.querySelector(".fd-inline, .fd-c-th-x, .fd-compose .is-draft")) return;
        F = {};
        feedState(curKey()).y = scroll;
        showFromHash();
      }, 120);
    } else if (m.t === "feed-reply") {
      setReplyCount(m.post, m.replyCount);
    }
  });
  /* Sign-in / sign-out / account switch (chat fires "mp-auth" on every redraw, so act only when the person changes).
     If Globe isn't on screen it re-renders the next time it shows (bug #460: signed in, still saw "Sign in"). */
  document.addEventListener("mp-auth", function () {
    if (S.authKey === meKey() && !S.pendingShown) return;
    parkedFeed = null; forYouTabCards = null; people = {}; F = {}; S.trendAt = 0; S.post = null; replyForm = null;
    closeFeedDirectory();
    if (root && document.getElementById("forum").classList.contains("on")) showFromHash();
    else S.stale = true;
  });
  window.addEventListener("popstate", function () {
    if (!document.querySelector("#forum.on") || !/^#globe/.test(location.hash || "")) return;
    var r = parse(location.hash || "");
    if (r.view === "post" && S.view === "post" && S.postId === r.id) return;
    if (r.view === "list" && S.view === "list" && S.feed === r.feed && S.tag === (r.tag || "")) return;
    showFromHash();
  });

  /* ---------- mount ---------- */
  function ensureRoot() { root = root || document.getElementById("feed-root"); return root; }
  function render() {
    if (!ensureRoot()) return;
    if (S.stale || (S.authKey !== void 0 && S.authKey !== meKey())) { S.stale = false; showFromHash(); return; }
    var r = parse(location.hash || "");
    if (!root.firstChild || r.view === "post" || S.view === "post" || r.feed !== S.feed || (r.tag || "") !== S.tag) showFromHash();
  }
  if (window.MPPullRefresh) MPPullRefresh.attach({
    /* the feed and, per dc (Dec 6), a post page too: pulling there reloads the post and its replies */
    isActive: function () { return !!document.querySelector("#forum.on") && (S.view === "list" || (S.view === "post" && !!S.postId)) && MPPullRefresh.isStandalone(); },
    // A transformed ancestor traps the fixed Globe pills. Move only their sibling.
    content: function () { return document.querySelector("#forum.on .fd-pull-body")||document.querySelector("#forum.on"); },
    chrome: function () { return document.querySelector("#forum.on .gl-nav"); },
    chromeGap: 20,
    refresh: function () { return S.view === "post" ? (renderPost(S.postId) || Promise.resolve()) : reload(); }
  });
  window.MPFeed = {
    render: render, route: render, openPost: openPost, openTag: openTag, openBrand: openBrand, reload: reload,
    goHome: function () { S.feed = "all"; S.tag = ""; try { history.replaceState(null, "", "#globe"); } catch (e) {} showFromHash(); },
    compose: function () { S.feed = "all"; S.tag = ""; try { history.replaceState(null, "", "#globe"); } catch (e) {} showFromHash(); setTimeout(function () { var t = root && root.querySelector(".fd-c-text"); t && t.focus(); }, 60); }
  };
  if (document.querySelector("#forum.on")) render();
})();
