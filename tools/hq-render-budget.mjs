// Pure scheduling policy shared with the actual Glass HQ engine at build time.
// Keep the original optics, tint, geometry and spring simulation intact.
export function glassBudget(mobile,dpr,interactive){
  return {dpr:mobile?Math.min(dpr,1.5):dpr,frameMs:mobile&&!interactive?1000/15:0,captureMs:mobile?(interactive?50:100):0};
}
export function shouldDraw(now,last,interval,urgent){
  return urgent||now-last>=interval;
}
export function shouldCapture(dirty,membershipChanged,now,last,interval,urgent){
  return membershipChanged||(dirty&&(urgent||now-last>=interval));
}
// Tab-bar drive() stays active for the life of the dock. It is not a gesture.
// Touch devices sleep the whole optical engine while the page is scrolling.
export function touchEngineSleep(mobile,scrolling){
  return !!(mobile&&scrolling);
}
export function touchInteractive(pointerAnimations){
  return pointerAnimations>0;
}
