/* Grim's daily game: server responses are authoritative and never touch DM history. */
(function(){
  "use strict";
  const base="https://api.misereperdue.com/api/grim/game";
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>x*x*(3-2*x);
  const el=(tag,cls,txt)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(txt!=null)node.textContent=txt;
    return node;
  };
  const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
  const roundKey=v=>typeof v==="string"&&v.length>0&&v.length<=180;
  function readState(value){
    if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value.day)||!Number.isFinite(value.serverNow))return null;
    const game=value.game;
    if(game!==null){
      if(!game||!["active","complete"].includes(game.status)||game.total!==5||!integer(game.score,400)||
        !integer(game.index,5)||game.index<1)return null;
      if(game.status==="active"){
        const round=game.round;
        if(!round||!roundKey(round.roundId)||typeof round.prompt!=="string"||!round.prompt.trim()||
          round.prompt.length>500||typeof round.category!=="string"||round.category.length>75||
          !Number.isFinite(round.expiresAt))return null;
      }else if(game.round!==null)return null;
      if(game.lastResult!==null&&(!game.lastResult||!roundKey(game.lastResult.roundId)||
        !["correct","incorrect","timeout"].includes(game.lastResult.outcome)||!integer(game.lastResult.points,80)))return null;
    }
    const scores=Array.isArray(value.leaderboard)?value.leaderboard.slice(0,3).filter(row=>row&&integer(row.rank,1e8)&&
      row.rank>0&&integer(row.score,400)&&typeof row.handle==="string"&&row.handle.length>0&&row.handle.length<=100):[];
    return {day:value.day,serverNow:value.serverNow,game,leaderboard:scores,rank:integer(value.rank,1e8)&&value.rank>0?value.rank:null};
  }

  /* One bounded, game-only backing surface. No requests, GPU work or frame
     callbacks until active; background tabs and keyboard transitions pause. */
  function makeSky(root,motion){
    const canvas=el("canvas","grim-game-sky");canvas.setAttribute("aria-hidden","true");
    const ctx=canvas.getContext("2d",{alpha:true});
    if(!ctx)return null;
    const sky=new Image();sky.alt="";sky.src="/img/grim-game-sky-v1.webp";
    let seed=65371;
    const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
    const palette=["213,232,251","238,242,248","147,183,238","181,199,239","245,217,175"];
    const stars=Array.from({length:248},(_,i)=>{
      const kind=i<192?0:i<235?1:2;
      return {kind,x:random(),y:random(),depth:kind===2?.7+random()*.3:.09+random()*.56,
        speed:kind===2?1.18+random()*1.45:kind===1?.24+random()*.6:.08+random()*.18,
        radius:kind===2?.6+random()*.62:.25+random()*.43,tone:palette[Math.floor(random()*palette.length)],
        alpha:.25+random()*.61,phase:random()*Math.PI*2,track:random(),soft:random()>.67};
    });
    root.prepend(canvas);
    root.classList.add("grim-game-flight");
    document.documentElement.classList.add("grim-game-flight-on");
    let w=0,h=0,dpr=0,raf=0,last=0,age=0,active=true,settleUntil=0,hiddenSince=0,closed=false;
    function draw(t){
      if(!w||!h)return;
      ctx.clearRect(0,0,w,h);
      const lift=clamp(t/1.55), boost=4*lift*(1-lift), distance=113*t+132*ease(lift), speed=113+510*lift*(1-lift);
      if(sky.complete&&sky.naturalWidth){
        ctx.globalAlpha=.94;
        const offset=180*(1-Math.exp(-distance/1385));
        ctx.drawImage(sky,-42,-offset-100,w+84,h+420);
        ctx.globalAlpha=1;
      }
      for(const s of stars){
        const span=h+105+s.track*80, y=((s.y*span-distance*s.speed)%span+span)%span-45;
        if(y<0||y>h)continue;
        const x=s.x*w+Math.sin(s.phase+t*.46)*s.depth*3;
        const edge=ease(clamp(y/29))*ease(clamp((h-y)/33));
        const far=clamp((h-y)/h), size=s.radius/(1.21-.48*far*s.depth);
        const opacity=edge*s.alpha*(.93+Math.sin(t*.8+s.phase)*.07)*(1-.31*ease(clamp((y-h*.47)/(h*.53))));
        if(opacity<.012)continue;
        const length=s.kind===2?speed*s.speed*(.031+.03*boost):s.kind===1?speed*s.speed*.014:0;
        if(length>2.3){
          const tail=ctx.createLinearGradient(x,y,x,y+length);
          tail.addColorStop(0,"rgba("+s.tone+","+(opacity*.66)+")");
          tail.addColorStop(.30,"rgba("+s.tone+","+(opacity*.30)+")");
          tail.addColorStop(1,"rgba("+s.tone+",0)");
          ctx.fillStyle=tail;ctx.fillRect(x-size*.48,y,size*.96,length);
        }
        if(s.kind===2&&s.soft&&opacity>.1){
          const radius=4+size*3, halo=ctx.createRadialGradient(x,y,0,x,y,radius);
          halo.addColorStop(0,"rgba("+s.tone+","+(opacity*.26)+")");halo.addColorStop(1,"rgba("+s.tone+",0)");
          ctx.fillStyle=halo;ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
        }
        ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);
        ctx.fillStyle="rgba("+s.tone+","+Math.min(.94,opacity*1.15)+")";ctx.fill();
      }
    }
    function resize(){
      if(closed||document.hidden)return;
      w=canvas.clientWidth;h=canvas.clientHeight;
      // Limit bitmap work and RAM on desktop and newer high-DPR phones.
      dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(1550000/Math.max(1,w*h)));
      canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
      ctx.setTransform(dpr,0,0,dpr,0,0);draw(age);
    }
    function canMove(now){
      return !closed&&!document.hidden&&!motion.matches&&!document.documentElement.classList.contains("mp-chat-keyboard-transit")&&
        (active||now<settleUntil);
    }
    function step(now){
      raf=0;
      if(!canMove(now)){last=0;return;}
      const limit=active?38:86;
      if(!last||now-last>=limit){
        if(canMove(now)){age+=last?Math.min(.08,(now-last)/1000)*(active?1:.37):0;draw(age);}
        last=now;
      }
      raf=requestAnimationFrame(step);
    }
    function sync(){
      if(closed)return;
      if(document.hidden||motion.matches){cancelAnimationFrame(raf);raf=0;last=0;return;}
      if(!canMove(performance.now())){cancelAnimationFrame(raf);raf=0;last=0;return;}
      if(!raf)raf=requestAnimationFrame(step);
    }
    function visibility(){
      if(document.hidden)hiddenSince=performance.now();
      else if(hiddenSince){last=0;hiddenSince=0;resize();}
      sync();
    }
    function loaded(){if(!closed&&!document.hidden)draw(age);}
    sky.addEventListener("load",loaded);
    addEventListener("resize",resize,{passive:true});document.addEventListener("visibilitychange",visibility);
    motion.addEventListener("change",sync);
    const keyboard=new MutationObserver(sync);
    keyboard.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
    resize();sync();
    return {
      finish(animate){active=false;settleUntil=animate&&!motion.matches?performance.now()+2600:0;sync();},
      close(){
        if(closed)return;
        closed=true;cancelAnimationFrame(raf);raf=0;
        sky.removeEventListener("load",loaded);
        removeEventListener("resize",resize);document.removeEventListener("visibilitychange",visibility);
        motion.removeEventListener("change",sync);
        keyboard.disconnect();
        canvas.remove();root.classList.remove("grim-game-flight");
        document.documentElement.classList.remove("grim-game-flight-on");
      }
    };
  }

  function attach({root,head,log,key,current,row,scroll}){
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const nodes=new Set(),historyLimit=14;
    let phase="off",state=null,request=null,version=0,closed=false,scorePill=null,leaveButton=null;
    let pressed=null,notice=null,clock=null,clockTimer=0,retryTimer=0,roundRow=null,sky=null,scoreAnimation=0,effect=null;
    let lastResult="",lastRound="",t0=0,retryCount=0;
    const journal=root.closest("#journal");
    const present=()=>!closed&&current()&&journal?.classList.contains("on")===true;
    const navigation=new MutationObserver(()=>{if(!journal?.classList.contains("on")&&phase!=="off")exit();});
    if(journal)navigation.observe(journal,{attributes:true,attributeFilter:["class"]});
    function add(kind,copy){
      const node=row(log,kind,copy);
      node.classList.add("grim-game-row");nodes.add(node);
      while(nodes.size>historyLimit){const old=nodes.values().next().value;old.remove();nodes.delete(old);}
      return node;
    }
    function drop(node){node?.remove();nodes.delete(node);}
    function note(text){
      drop(notice);notice=add("note",text);notice.setAttribute("role","status");scroll();
    }
    function clearClock(){clearTimeout(clockTimer);clockTimer=0;clock=null;clearTimeout(retryTimer);retryTimer=0;}
    function removeEffect(){effect?.remove();effect=null;}
    function exit(){
      ++version;request?.abort();request=null;phase="off";state=null;
      clearClock();cancelAnimationFrame(scoreAnimation);scoreAnimation=0;removeEffect();
      sky?.close();sky=null;
      scorePill?.remove();scorePill=null;leaveButton?.remove();leaveButton=null;
      nodes.forEach(n=>n.remove());nodes.clear();
      roundRow=null;pressed=null;notice=null;lastRound="";lastResult="";retryCount=0;
    }
    function frame(){
      if(!leaveButton){
        leaveButton=el("button","grim-game-exit","×");leaveButton.type="button";
        leaveButton.setAttribute("aria-label","Leave challenge");
        leaveButton.addEventListener("click",()=>{exit();scroll();});
        head.append(leaveButton);
      }
    }
    function score(points,animate){
      frame();
      if(!scorePill){
        scorePill=el("span","grim-game-score");
        const icon=el("i","","✦");icon.setAttribute("aria-hidden","true");
        scorePill.append(icon,el("b","",points),el("span","","pts"));head.append(scorePill);
      }
      cancelAnimationFrame(scoreAnimation);
      const digit=scorePill.querySelector("b");
      const previous=Number(digit.textContent);
      scorePill.setAttribute("aria-label",points+" total points");
      if(!animate||motion.matches||previous===points){digit.textContent=points;return;}
      scorePill.classList.remove("is-counting");
      scorePill.getBoundingClientRect();
      scorePill.classList.add("is-counting");
      const began=performance.now();
      function count(now){
        const p=ease(clamp((now-began)/420));
        digit.textContent=Math.round(previous+(points-previous)*p);
        if(p<1&&present())scoreAnimation=requestAnimationFrame(count);
        else{digit.textContent=points;scorePill?.classList.remove("is-counting");scoreAnimation=0;}
      }
      scoreAnimation=requestAnimationFrame(count);
    }
    function clockText(){
      clearTimeout(clockTimer);clockTimer=0;
      if(!present()||document.hidden||phase!=="active"||!clock||!state?.game?.round)return;
      const left=Math.ceil((state.game.round.expiresAt-state.serverNow-(performance.now()-t0))/1000);
      clock.textContent=Math.max(0,left)+"s";
      if(left<=0){if(!request)scheduleRefresh();return;}
      clockTimer=setTimeout(clockText,Math.min(250,Math.max(100,left*1000)));
    }
    function scheduleRefresh(){
      if(retryTimer||document.hidden||request||phase!=="active"||!present())return;
      const elapsed=performance.now()-t0+state.serverNow-state.game.round.expiresAt;
      const wait=Math.max(60,-elapsed+85,retryCount?Math.min(7000,500*2**Math.min(4,retryCount)):0);
      retryTimer=setTimeout(()=>{retryTimer=0;if(!document.hidden&&present()&&phase==="active")void load("",null,"refresh");},wait);
    }
    function visibility(){
      if(document.hidden){clearTimeout(clockTimer);clearTimeout(retryTimer);clockTimer=retryTimer=0;}
      else if(phase==="active"&&!request&&present()){clockText();}
    }
    document.addEventListener("visibilitychange",visibility);
    function playCue(result,answerRow){
      if(!answerRow||motion.matches||document.hidden)return;
      const bubble=answerRow.querySelector(".chat-bubble");
      if(result.outcome!=="correct"){
        bubble?.classList.add("grim-game-incorrect");return;
      }
      const rect=bubble?.getBoundingClientRect();
      if(!rect)return;
      removeEffect();
      effect=el("span","grim-game-comet");
      effect.setAttribute("aria-hidden","true");
      effect.style.setProperty("--grim-comet-x",Math.round(rect.left+rect.width*.45)+"px");
      effect.style.setProperty("--grim-comet-y",Math.round(Math.min(innerHeight-90,Math.max(78,rect.top+rect.height*.50)))+"px");
      const currentEffect=effect;
      effect.addEventListener("animationend",()=>{currentEffect.remove();if(effect===currentEffect)effect=null;},{once:true});
      root.append(effect);
    }
    function statusLabel(outcome){
      if(outcome.outcome==="correct")return outcome.points?"Correct · +"+outcome.points:"Correct";
      return outcome.outcome==="timeout"?"Time ran out":"Not quite";
    }
    function decorate(bubble,data,outcome){
      if(outcome){bubble.prepend(el("span","grim-game-result"+(outcome.outcome==="correct"?"":" is-miss"),statusLabel(outcome)));}
      const meta=el("span","grim-game-round-meta","Round "+data.index+" of "+data.total+(data.round.category?" · "+({"toronto":"Toronto","toronto-culture":"Toronto","toronto-hip-hop":"Toronto Hip Hop","hip-hop":"Hip Hop"}[data.round.category]||data.round.category):""));
      const badge=el("span","grim-game-clock");
      badge.setAttribute("aria-label","Time remaining");clock=el("span","","30s");badge.append(clock);meta.append(badge);
      const contents=bubble.querySelector(".chat-text");
      contents.before(meta);
    }
    function makeBoard(snapshot,outcome){
      const final=add("received","Today’s leaderboard"),bubble=final.querySelector(".chat-bubble");
      bubble.classList.add("grim-game-question","grim-game-board");
      if(outcome)bubble.prepend(el("span","grim-game-result"+(outcome.outcome==="correct"?"":" is-miss"),statusLabel(outcome)));
      bubble.querySelector(".chat-text").classList.add("grim-game-board-title");
      const list=el("ol","grim-game-leaders");
      const entry=(rank,handle,points,own)=>{
        const line=el("li",own?"grim-game-leader-you":"");
        line.append(el("span","grim-game-rank",rank??"–"),el("span","grim-game-handle",handle),el("b","",points));
        return line;
      };
      snapshot.leaderboard.forEach(item=>list.append(entry(item.rank,item.handle,item.score,false)));
      if(!list.children.length)bubble.append(el("p","grim-game-board-empty","No scores on today’s board yet."));
      list.append(entry(snapshot.rank,"You",snapshot.game.score,true));bubble.append(list);
    }
    function intro(){
      phase="intro";frame();
      const host=add("received","Your score appears on today’s board. Your answers stay private.");
      const bubble=host.querySelector(".chat-bubble");bubble.classList.add("grim-game-question");
      bubble.prepend(el("b","grim-game-board-title","Daily challenge"));
      pressed=el("button","grim-game-start","Start challenge");pressed.type="button";
      pressed.addEventListener("click",()=>void load("/start",{},"start"));
      bubble.append(pressed);
      scroll();
    }
    function show(snapshot,kind,answer,roundId,responseOk){
      const previous=state;state=snapshot;t0=performance.now();
      if(!snapshot.game){
        if(kind==="open")intro();
        else{exit();note("A new daily challenge is available. Send /play to start.");}
        return;
      }
      const {game}=snapshot;
      const existingResult=game.lastResult&&game.lastResult.roundId===lastResult;
      const fresh=game.lastResult&&!existingResult&&previous?.game?game.lastResult:null;
      if(game.lastResult)lastResult=game.lastResult.roundId;
      let answerRow=null;
      const update=kind==="answer"&&responseOk&&fresh?.roundId===roundId&&fresh.outcome!=="timeout";
      if(update){answerRow=add("sent",answer);answerRow.querySelector(".chat-bubble").classList.add("grim-game-answer");}
      if(fresh)playCue(fresh,answerRow);
      if(pressed){drop(pressed.closest(".grim-game-row"));pressed=null;}
      if(notice){drop(notice);notice=null;}
      score(game.score,!!fresh);
      if(game.status==="complete"){
        const wasActive=phase==="active";
        phase="complete";clearClock();
        roundRow?.querySelector(".grim-game-clock")?.remove();
        sky?.finish(wasActive);
        if(!previous?.game||previous.game.status!=="complete")makeBoard(snapshot,fresh);
        scroll();return;
      }
      phase="active";
      if(!sky)sky=makeSky(root,motion);
      if(lastRound!==game.round.roundId){
        lastRound=game.round.roundId;
        clearClock();retryCount=0;
        roundRow?.querySelector(".grim-game-clock")?.remove();
        roundRow=add("received",game.round.prompt);
        const bubble=roundRow.querySelector(".chat-bubble");
        bubble.classList.add("grim-game-question");
        decorate(bubble,game,fresh);
        scroll();
      }
      clockText();
    }
    async function load(suffix,data,kind,answer="",roundId="",restore){
      if(!present()||request)return;
      const id=version, controller=new AbortController();
      request=controller;pressed?.setAttribute("disabled","");
      const timeout=setTimeout(()=>controller.abort(),7500);
      const relevant=()=>present()&&id===version;
      let retry=false;
      try{
        const response=await fetch(base+suffix,{
          method:data===null?"GET":"POST",cache:"no-store",credentials:"omit",redirect:"error",signal:controller.signal,
          headers:data===null?{Authorization:"Bearer "+key}:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
          ...(data===null?{}:{body:JSON.stringify(data)})
        });
        const body=await response.json();
        if(!relevant())return;
        const snapshot=readState(body);
        if(!snapshot||!(response.ok&&body.ok===true||response.status===409&&kind==="answer"&&snapshot.game)||
          (kind==="start"||kind==="answer")&&!snapshot.game)throw Error("unavailable");
        if(kind==="refresh"&&snapshot.game?.round?.roundId===lastRound)retryCount++;
        else retryCount=0;
        show(snapshot,kind,answer,roundId,response.ok);
      }catch{
        if(!relevant())return;
        if(kind==="open"){phase="off";leaveButton?.remove();leaveButton=null;note("The daily challenge is unavailable right now.");}
        else if(kind==="refresh"){retryCount++;retry=phase==="active";}
        else{
          if(kind==="answer"){restore?.(answer);note("That answer couldn’t be checked. Try again.");}
          else note("The daily challenge couldn’t start. Try again.");
        }
      }finally{
        clearTimeout(timeout);
        if(request===controller)request=null;
        if(relevant()){pressed?.removeAttribute("disabled");if(retry)scheduleRefresh();else if(phase==="active")clockText();}
      }
    }
    function handle(draft,clear,restore,options){
      if(!present())return false;
      if(draft==="/exit"&&phase!=="off"){
        clear();exit();scroll();return true;
      }
      if(draft==="/play"&&!options.timed&&!options.replyId){
        if(phase!=="off"){clear();scroll();return true;}
        if(notice){drop(notice);notice=null;}
        clear();phase="loading";frame();void load("",null,"open");return true;
      }
      if(phase==="off")return false;
      if(phase==="complete"){
        exit();return false;
      }
      if(phase!=="active"||request)return true;
      if(options.timed||options.replyId){note("Send your answer without a message command.");return true;}
      if(!draft)return true;
      if(draft.length>120||new TextEncoder().encode(draft).length>360){
        note("Keep your answer within 120 characters.");return true;
      }
      const id=state?.game?.round?.roundId;
      if(!id)return true;
      clear();void load("/answer",{roundId:id,answer:draft},"answer",draft,id,restore);
      return true;
    }
    return {
      handle,exit,isOpen:()=>phase!=="off",isPlaying:()=>phase!=="off"&&phase!=="complete",
      close(){if(closed)return;closed=true;exit();navigation.disconnect();document.removeEventListener("visibilitychange",visibility);}
    };
  }
  window.MPGrimGame={attach};
})();
