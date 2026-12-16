// Rendering boundary: build text-only nodes here, and give the parent only
// those nodes plus transport ordering metadata. Never use the regular chat
// store, message send, link enrichment, search, or notification paths.
const SVG='http://www.w3.org/2000/svg';
function realLock(){
  const hasGlass=!!parent.document.getElementById('mp-ui-lock');
  if(hasGlass)return '<svg viewBox="0 0 24 24" data-glass="lock" aria-hidden="true" focusable="false" data-ph="skip"><use href="#mp-ui-lock"/></svg>';
  return '<svg viewBox="0 0 24 24" aria-hidden="true" data-ph="skip"><rect x="5.5" y="10.5" width="13" height="10" rx="3" fill="none" stroke="currentColor"/><path d="M8.5 10.5v-3a3.5 3.5 0 1 1 7 0v3" fill="none" stroke="currentColor"/></svg>';
}
function copyLock(){
  // Clone only the app’s existing Jiggicons lock into the isolated document.
  // The iframe does not load or run the ordinary navigation bundle.
  const lock=parent.document.getElementById('mp-ui-lock');
  if(!lock||document.getElementById('mp-ui-lock'))return;
  const sprite=document.createElementNS(SVG,'svg'), defs=document.createElementNS(SVG,'defs');
  sprite.id='secure-lock-sprite';sprite.setAttribute('width','0');sprite.setAttribute('height','0');sprite.setAttribute('aria-hidden','true');
  defs.append(document.importNode(lock,true));sprite.append(defs);document.body.prepend(sprite);
  document.getElementById('encrypted-composer-mode').innerHTML=realLock()+'Encrypted';
}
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
  const html=document.documentElement, loading=document.getElementById('prepare-dock');
  if(compose){
    html.dataset.privatePreparing='1';
    loading.hidden=false;
    const parentTheme=parent.document.documentElement;
    const paintGlass=()=>{
      const stock=parent.document.querySelector('#chat .chat-inputrow .chat-inputbar');
      if(stock){
        const css=parent.getComputedStyle(stock);
        for(const [token,key] of [['color','backgroundColor'],['sheen','backgroundImage'],['radius','borderTopLeftRadius'],['shadow','boxShadow']]){
          html.style.setProperty('--stock-composer-'+token,css[key]);
        }
      }
      copyLock();
    };
    paintGlass();
    const themeObserver=new MutationObserver(paintGlass);themeObserver.observe(parentTheme,{attributes:true,attributeFilter:['data-theme','class']});
    const resizeParent=()=>paintGlass();
    parent.addEventListener('resize',resizeParent,{passive:true});
    const main=document.querySelector('main');
    const seat=()=>parent.MPDM?.mixedVerificationLayout?.(window,thread,main.getBoundingClientRect().height);
    const size=new ResizeObserver(seat);size.observe(main);
    addEventListener('pagehide',()=>{size.disconnect();themeObserver.disconnect();parent.removeEventListener('resize',resizeParent);},{once:true});
  }
  return {
    compose,
    loaded(){delete html.dataset.privatePreparing;loading.hidden=true;},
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
        marker.className='dmx-encrypted-marker';
        marker.innerHTML=realLock()+'Encrypted';
        const watermark=document.createElement('span');watermark.className='dmx-encrypted-watermark';watermark.setAttribute('aria-hidden','true');
        watermark.innerHTML=realLock();
        bubble.append(marker,body,watermark);node.append(bubble);
        return {node,ts:row.ts||0,author:row.author};
      });
      return parent.MPDM?.submitMixedNodes(window,thread,entries);
    }
  };
}
