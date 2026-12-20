(() => {
  const fetch0 = window.fetch.bind(window);
  const me = {username:'fixture_me', numId:1, member:true, hasPassword:true, hasRecovery:true};
  const other = {username:'fixture_friend', numId:2};
  const shortPeer = {username:'fixture_short_friend', numId:4};
  const third = {username:'fixture_third', numId:3};
  const threads = [['short',6],['long',140],['group',90]].map(([id,n])=>({
    id, n, ...(id==='group'?{kind:'group', title:'Fixture Studio',members:[me,other,third]}:{kind:'dm',title:'Fixture '+id,members:[me,id==='short'?shortPeer:other]})
  }));
  const make = (id,n)=>Array.from({length:n},(_,i)=>({
    id:id+'-'+i,user:i%3===0?me.username:(id==='short'?shortPeer.username:other.username),ts:Date.now()-(n-i)*8000,
    text:'Fixture '+id+' '+i+(i%5===0?' · '+'a multi-line conversation '.repeat(8):''),
    ...(i%19===1?{media:{id:'fixture'+i,kind:'image',width:240,height:i%2?360:160}}:{})
  }));
  const histories=Object.fromEntries(threads.map(t=>[t.id,make(t.id,t.n)]));
  localStorage.setItem('chat_token','qa-isolated-token');
  sessionStorage.setItem('mp-splash-shown','1');
  const theme=new URLSearchParams(location.search).get('qaTheme');
  if(theme)localStorage.setItem('mp_theme',theme);
  class Socket {
    constructor(){this.readyState=1;window.qaSocket=this;}
    addEventListener(){} close(){} send(){}
  }
  Socket.OPEN=1;window.WebSocket=Socket;
  const rewrite=(node)=>{
    if(node.nodeType!==1)return;
    for(const img of node.matches('img')?[node]:node.querySelectorAll('img')){
      const src=img.getAttribute('src')||'';
      if(/^https:\/\/api\.misereperdue\.com\/api\/media\/fixture\d+$/.test(src))img.src=new URL(src).pathname;
    }
  };
  new MutationObserver(ms=>ms.forEach(m=>m.type==='childList'?[...m.addedNodes].forEach(rewrite):rewrite(m.target)))
    .observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});

  window.fetch=async (input, options)=>{
    const u=new URL(input instanceof Request?input.url:input,location.href);
    if(u.origin===location.origin)return fetch0(input,options);
    if(u.hostname!=='api.misereperdue.com')return new Response(null,{status:403});
    const reply=(data)=>Response.json({ok:true,...data});
    if(u.pathname==='/api/me')return reply({user:me});
    if(u.pathname==='/api/dms')return reply({threads});
    if(u.pathname==='/api/messages')return reply({messages:make('globe',120),caps:{chatReply:1,dm:1}});
    const m=/^\/api\/dms\/([^/]+)\/messages$/.exec(u.pathname);
    if(m && histories[m[1]])return reply({thread:threads.find(t=>t.id===m[1]),messages:histories[m[1]]});
    return reply({user:me,posts:[],messages:[],threads:[],users:[],ticket:'fixture'});
  };
})();
