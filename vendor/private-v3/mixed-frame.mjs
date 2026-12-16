// Rendering boundary: build text-only nodes here, and give the parent only
// those nodes plus transport ordering metadata. Never use the regular chat
// store, message send, link enrichment, search, or notification paths.
export function bridgeMixed(thread,mode) {
  if(!mode)return null;
  try {
    if(window.top===window||parent.document.documentElement.dataset.privateMixedPreview!=='1')return null;
  }catch{return null;}
  const compose=mode==='compose',utf8=new TextDecoder('utf-8',{fatal:true});
  document.documentElement.dataset.mixedPrivate='1';
  document.getElementById('messages').hidden=true;
  document.getElementById('encrypted-composer-mode').hidden=!compose;
  document.getElementById('send').hidden=!compose;
  if(compose){
    const verify=document.getElementById('verify');
    const seat=()=>parent.MPDM?.mixedVerificationLayout?.(window,thread,verify.hidden?0:verify.getBoundingClientRect().height+2);
    const size=new ResizeObserver(seat);size.observe(verify);
    addEventListener('pagehide',()=>size.disconnect(),{once:true});
  }
  return {
    compose,
    canSend:()=>compose&&parent.MPDM?.isEncryptionMode(thread)===true,
    ready:value=>parent.MPDM?.mixedComposerReady(window,thread,!!value),
    clear:()=>parent.MPDM?.submitMixedNodes(window,thread,[]),
    publish(rows){
      const entries=rows.filter(row=>!row.file).map(row=>{
        const node=document.createElement('article'),bubble=document.createElement('div');
        const body=document.createElement('p'),marker=document.createElement('small');
        node.className='dmx-secure-row'+(row.mine?' is-mine':'');
        bubble.className='dmx-secure-bubble';
        body.dir='auto';body.textContent=utf8.decode(row.body);
        marker.textContent='Encrypted';
        bubble.append(body,marker);node.append(bubble);
        return {node,ts:row.ts||0,author:row.author};
      });
      return parent.MPDM?.submitMixedNodes(window,thread,entries);
    }
  };
}
