// Synthetic optical plates. No chat text, avatar, user-specific backdrop,
// storage or network payload enters this cache.
export const plateKind=(bubble,badge,row,post,chrome)=>bubble?'bubble':badge?'badge':row?'row':post?'post':chrome?'chrome':null;
export const plateUsesThemeBackdrop=kind=>kind==='bubble'||kind==='badge';
export const plateRecaptureOnSettle=kind=>kind==='row'||kind==='post'||kind==='chrome';
export const plateBackdrop=theme=>theme==='dark'?[7/255,15/255,41/255,1]:[1,1,1,1];
export const plateQuant=n=>Math.max(2,Math.round(Number(n)/4)*4);
export const plateKey=(theme,options,width,height)=>JSON.stringify([theme,options,plateQuant(width),plateQuant(height)]);
export function plateEvictions(entries,maxCount=36,maxPixels=2400000){
  let pixels=entries.reduce((sum,e)=>sum+e.pixels,0),count=entries.length;
  const out=[];
  for(const e of [...entries].sort((a,b)=>Number(a.visible)-Number(b.visible)||a.lastUsed-b.lastUsed)){
    if(count<=maxCount&&pixels<=maxPixels)break;
    out.push(e.id);count--;pixels-=e.pixels;
  }
  return out;
}
