/* Winkfold Teary SVG and animation.
MIT License

Copyright (c) 2026 Aditya (adityakodez)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
(() => {
  if (!location.hostname.endsWith('.misereperdue.pages.dev') || new URLSearchParams(location.search).get('ask-preview') !== '1') return;
  const teary = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\" width=\"36\" height=\"36\" fill=\"none\" aria-hidden=\"true\" data-wf-id=\"stamps/teary\" data-wf-pack=\"stamps\" data-wf-motion=\"auto\" data-wf-shape=\"auto\"><style>[data-wf-id=\"stamps/teary\"] [data-part]{transform-box:fill-box}@media (prefers-reduced-motion:no-preference){[data-wf-id=\"stamps/teary\"][data-wf-motion=\"auto\"] [data-part=\"eyes-open\"]{animation:wf-st-teary-open 4.4s steps(1,end) -.4s infinite}[data-wf-id=\"stamps/teary\"][data-wf-motion=\"auto\"] [data-part=\"eyes-closed\"]{animation:wf-st-teary-closed 4.4s steps(1,end) -.4s infinite}[data-wf-id=\"stamps/teary\"][data-wf-motion=\"auto\"] [data-part=\"tear\"]{animation:wf-st-tear-fall 4.4s steps(1,end) -.4s infinite}[data-wf-id=\"stamps/teary\"][data-wf-motion=\"auto\"] [data-part=\"mouth\"]{animation:wf-st-teary-mouth 4.4s steps(1,end) -.4s infinite}@keyframes wf-st-teary-open{0%,17%,24%,100%{opacity:1}18%,23%{opacity:0}}@keyframes wf-st-teary-closed{0%,17%,24%,100%{opacity:0}18%,23%{opacity:1}}@keyframes wf-st-tear-fall{0%,24%,69%,100%{transform:translateY(0);opacity:1}25%,34%{transform:translateY(4px);opacity:1}35%,44%{transform:translateY(9px);opacity:1}45%,54%{transform:translateY(14px);opacity:1}55%,62%{transform:translateY(14px);opacity:0}63%,68%{transform:translateY(0);opacity:0}}@keyframes wf-st-teary-mouth{0%,23%,53%,100%{transform:translateY(0)}24%,52%{transform:translateY(2px)}}}</style><defs> <path id=\"wf-askteary-s\" d=\"M7 4L22 4A6 6 0 0 0 34 4L46 4A6 6 0 0 0 58 4L70 4A6 6 0 0 0 82 4L94 4A6 6 0 0 0 106 4L121 4L124 7L124 34A6 6 0 0 0 124 46L124 58A6 6 0 0 0 124 70L124 82A6 6 0 0 0 124 94L124 121L121 124L106 124A6 6 0 0 0 94 124L82 124A6 6 0 0 0 70 124L58 124A6 6 0 0 0 46 124L34 124A6 6 0 0 0 22 124L7 124L4 121L4 94A6 6 0 0 0 4 82L4 70A6 6 0 0 0 4 58L4 46A6 6 0 0 0 4 34L4 7Z\"/> <clipPath id=\"wf-askteary-c\"><use href=\"#wf-askteary-s\"/></clipPath></defs><g clip-path=\"url(#wf-askteary-c)\"><rect width=\"128\" height=\"128\" fill=\"currentColor\"/> <g data-part=\"halftone\" fill=\"#100E18\" opacity=\"0.6\"><path d=\"M92.5 94a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0M102.5 94a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0\" opacity=\"0.087\"/><path d=\"M77 102a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M87 102a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M97 102a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M107 102a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" opacity=\"0.149\"/><path d=\"M71.5 110a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M81.5 110a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M91.5 110a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M101.5 110a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0\" opacity=\"0.21\"/></g> <g data-part=\"face\" fill=\"#141418\"><g data-ap-thinking-face=\"\" opacity=\"0\"><g data-ap-gaze=\"\"><path d=\"M26 33h20v6H26zm54-7h20v6H80z\"/><path d=\"M31 40h13v14h-9v-5h-4zm55-7h13v16h-9v-5h-4z\"/></g><path d=\"M54 80h22v6H62v4h-8z\"/></g><g data-part=\"gaze\"><g data-part=\"hover-lift\"><g data-part=\"press-eyes\"><g data-part=\"eyes-open\"><rect x=\"28\" y=\"32\" width=\"16\" height=\"20\"/><rect x=\"84\" y=\"32\" width=\"16\" height=\"20\"/></g><g data-part=\"eyes-closed\" opacity=\"0\"><rect x=\"28\" y=\"42\" width=\"16\" height=\"8\"/><rect x=\"84\" y=\"42\" width=\"16\" height=\"8\"/></g></g><g data-part=\"press-lids\" opacity=\"0\"><rect x=\"28\" y=\"42\" width=\"16\" height=\"8\"/><rect x=\"84\" y=\"42\" width=\"16\" height=\"8\"/></g></g></g><g data-part=\"tear\"><path d=\"M92 62H100V70H104V78H108V88H104V94H88V88H84V78H88V70H92Z\"/></g><g data-part=\"press-mouth\"><g data-part=\"mouth\"><path d=\"M32 86H40V78H60V84H72V94H60V88H44V96H32Z\"/></g></g></g></g> </svg>";
  const questions = {
    misery: ['What’s Misery?', 'Misery is Misère Perdue: a clothing label with an online community of its own.'],
    globe: ['What’s Globe?', 'Globe is Misery’s community. Browse the feed, then sign up to post, reply, or jump into live chat.'],
    news: ['What’s new?', 'Custom emojis are in Globe now. Tap the emoji button when you write a post or reply.'],
    vip: ['What’s my VIP status?', 'On this demo account, VIP is active until January 17, 2027.'],
  };
  const modes = {out:['misery','globe'],in:['news','vip']};
  const root = document.documentElement;
  let mode='out', pending=false, typingTimer, answerTimer, serial=0, resize;
  const tail='<svg class="mp-ap-tail" viewBox="0 0 14 17" aria-hidden="true"><path d="M0 0h8c-.4 7.9 1 14.1 6 16.9C8.3 17.3 4.5 14.6 0 12z"/></svg>';
  const panel=document.createElement('section');
  panel.id='mp-ask-preview';
  panel.setAttribute('aria-labelledby','mp-ap-title');
  panel.innerHTML='<aside class="mp-ap-switches" aria-label="Preview controls"><div class="mp-ap-switchset" role="group" aria-label="Demo sign-in state"><button type="button" data-ap-mode="out" aria-pressed="true">Signed out</button><button type="button" data-ap-mode="in" aria-pressed="false">Signed in</button></div><div class="mp-ap-switchset" role="group" aria-label="Preview appearance"><button type="button" data-ap-theme="light" aria-pressed="false">Light</button><button type="button" data-ap-theme="dark" aria-pressed="false">Dark</button></div></aside><div class="mp-ap-surface mp-cd-box"><header class="mp-ap-heading"><span class="mp-ap-face" aria-hidden="true"></span><div><h2 id="mp-ap-title">Ask Misery</h2><p>Tap a question</p></div></header><div class="mp-ap-chat"><div class="mp-ap-messages" role="log" aria-label="Conversation" aria-live="polite"></div><div class="mp-ap-prompts" aria-label="Questions"></div></div></div>';
  const surface=panel.querySelector('.mp-ap-surface');
  const messages=panel.querySelector('.mp-ap-messages');
  const prompts=panel.querySelector('.mp-ap-prompts');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function face(target) {
    target.innerHTML=teary.replaceAll('wf-askteary-', 'wf-askteary-'+(++serial)+'-');
    return target;
  }
  face(panel.querySelector('.mp-ap-heading .mp-ap-face'));
  function makeRow(kind, text) {
    const row=document.createElement('div');
    row.className='mp-ap-row mp-ap-row--'+kind;
    if (kind==='received') {
      const av=document.createElement('span');
      av.className='mp-ap-face';av.setAttribute('aria-hidden','true');row.append(face(av));
    }
    const bubble=document.createElement('span');
    bubble.className='mp-ap-bubble';
    if(text===null){
      bubble.classList.add('mp-ap-typing');
      bubble.setAttribute('aria-label','Misery is typing');
      bubble.setAttribute('role','status');
      bubble.innerHTML='<i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i>';
    } else {
      bubble.textContent=text;
      bubble.insertAdjacentHTML('beforeend',tail);
    }
    row.append(bubble);
    return row;
  }
  function update(fn) {
    const old=surface.getBoundingClientRect().height;
    resize?.cancel();
    fn();
    const next=surface.getBoundingClientRect().height;
    if(old&&old!==next&&!motion.matches&&surface.animate)
      resize=surface.animate([{height:old+'px'},{height:next+'px'}],{duration:245,easing:'cubic-bezier(.22,.74,.30,1)'});
  }
  function renderPrompts() {
    prompts.replaceChildren(...modes[mode].map(key=>{
      const row=document.createElement('div');row.className='mp-ap-row mp-ap-row--sent';
      const button=document.createElement('button');button.type='button';button.className='mp-ap-bubble';button.dataset.apQuestion=key;
      button.textContent=questions[key][0];button.insertAdjacentHTML('beforeend',tail);row.append(button);return row;
    }));
  }
  function reset(next) {
    clearTimeout(typingTimer);clearTimeout(answerTimer);
    mode=next;pending=false;delete surface.dataset.apThinking;
    panel.querySelectorAll('[data-ap-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.apMode===mode)));
    update(()=>{messages.replaceChildren(makeRow('received','Can I help?'));renderPrompts()});
  }
  function send(key) {
    if(pending||!modes[mode].includes(key))return;
    pending=true;
    prompts.querySelectorAll('button').forEach(b=>b.setAttribute('aria-disabled','true'));
    update(()=>messages.replaceChildren(makeRow('sent',questions[key][0])));
    const typing = makeRow('received',null);
    typingTimer=setTimeout(()=>{surface.dataset.apThinking='true';update(()=>messages.append(typing))},180);
    answerTimer=setTimeout(()=>{
      pending=false;delete surface.dataset.apThinking;update(()=>typing.replaceWith(makeRow('received',questions[key][1])));
      prompts.querySelectorAll('[aria-disabled]').forEach(b=>b.removeAttribute('aria-disabled'));
    },1470);
  }
  function appearance(){
    const active=root.dataset.theme==='light'?'light':'dark';
    panel.querySelectorAll('[data-ap-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.apTheme===active)));
  }
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||!panel.contains(b))return;
    if(b.dataset.apQuestion)send(b.dataset.apQuestion);
    if(b.dataset.apMode&&mode!==b.dataset.apMode)reset(b.dataset.apMode);
    if(b.dataset.apTheme){root.dataset.theme=b.dataset.apTheme;appearance()}
  });
  messages.append(makeRow('received','Can I help?'));renderPrompts();appearance();
  new MutationObserver(appearance).observe(root,{attributes:true,attributeFilter:['data-theme']});
  const grid=document.getElementById('shop-grid');
  if (!grid) return;
  function mount() {
    if(grid.contains(panel))return;
    const timer=grid.querySelector('.mp-cd');
    if(timer)timer.after(panel);
    else if(grid.children.length)grid.prepend(panel);
  }
  new MutationObserver(mount).observe(grid,{childList:true});
  mount();
})();
