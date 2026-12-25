// Synthetic optical plates. No chat text, avatar, user-specific backdrop,
// storage or network payload enters this cache.
export const plateKind=(bubble,badge,row,post)=>bubble?'bubble':badge?'badge':row?'row':post?'post':null;
export const plateUsesThemeBackdrop=kind=>kind==='bubble'||kind==='badge';
export const plateBackdrop=theme=>theme==='dark'?[7/255,15/255,41/255,1]:[1,1,1,1];
export const plateKey=(theme,options,width,height)=>JSON.stringify([theme,options,width,height]);
export function plateEvictions(entries,maxCount=24,maxPixels=1800000){
  let pixels=entries.reduce((sum,e)=>sum+e.pixels,0),count=entries.length;
  const out=[];
  for(const e of [...entries].sort((a,b)=>Number(a.visible)-Number(b.visible)||a.lastUsed-b.lastUsed)){
    if(count<=maxCount&&pixels<=maxPixels)break;
    out.push(e.id);count--;pixels-=e.pixels;
  }
  return out;
}
