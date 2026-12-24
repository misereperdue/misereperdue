import {build} from 'esbuild';
import {readFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

// The pinned MIT Glass HQ renderer reconstructs the DOM behind each glass
// surface. Cap raster/recapture work on touch devices, not application motion.
// Fail loudly on dependency upgrades instead of silently dropping the budget.
const budgetModule=fileURLToPath(new URL('./hq-render-budget.mjs',import.meta.url));
function patchOnce(source,original,replacement){
  if(source.split(original).length!==2)throw Error('Glass HQ budget patch mismatch: '+original.slice(0,100));
  return source.replace(original,()=>replacement);
}
const budgetPlugin={name:'misere-glass-budget',setup(builder){
  builder.onLoad({filter:/[\\/]@glass-hq[\\/]liquid-glass[\\/]dist[\\/]engine-[^/]+\.js$/},async({path:sourcePath})=>{
    let source=await readFile(sourcePath,'utf8');
    source='import {glassBudget,shouldDraw,shouldCapture} from '+JSON.stringify(budgetModule)+';\n'+source;
    source=patchOnce(source,'#h = 0;\n\t#g = !1;', '#h = 0;\n\t#mpLastDraw = -Infinity;\n\t#mpLastCapture = -Infinity;\n\t#g = !1;');
    source=patchOnce(source,'this.#g && this.#S();\n\t\tlet n = devicePixelRatio, r = e - this.#h > op;',
      'let mpMobile = matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && innerWidth <= 1024), mpBudget = glassBudget(mpMobile, devicePixelRatio, this.#a.size > 0 || this.#s.size > 0), mpUrgent = this.#_.length > 0;\n\t\tif (!shouldDraw(e,this.#mpLastDraw,mpBudget.frameMs,mpUrgent)) return true;\n\t\tif (mpBudget.frameMs && Number.isFinite(this.#mpLastDraw)) t = Math.min(1/15, (e - this.#mpLastDraw)/1000);\n\t\tthis.#mpLastDraw = e;\n\t\tthis.#g && this.#S();\n\t\tlet n = mpBudget.dpr, r = e - this.#h > op;');
    source=patchOnce(source,'if (this.#l || d || u !== this.#p) {\n\t\t\tthis.#l = !1, this.#p = u;',
      'if (shouldCapture(this.#l || d, u !== this.#p, e, this.#mpLastCapture, mpBudget.captureMs, mpUrgent)) {\n\t\t\tthis.#mpLastCapture = e;\n\t\t\tthis.#l = !1, this.#p = u;');
    // A deferred dirty backdrop must receive its final frame after the
    // interaction ends. Otherwise the last scroll/resize could remain stale.
    source=patchOnce(source,'return this.#a.size > 0 || this.#g || this.#n.restless || this.#e.measuring || !i || e < this.#m;',
      'return this.#a.size > 0 || this.#g || this.#n.restless || this.#e.measuring || this.#l || !i || e < this.#m;');
    source=patchOnce(source,'if (!r || n.pseudoElement || r.closest("[data-lg-ignore]")) continue;',
      'if (!r || n.pseudoElement || r.closest("[data-lg-ignore]")) continue;\n\t\t\tif ((matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && innerWidth <= 1024)) && n.getTiming().iterations === Infinity && !this.#w(r)) continue;');
    return {contents:source,loader:'js' ,resolveDir:path.dirname(sourcePath)};
  });
}};
await build({entryPoints:['src/vendor/hq-controls.jsx'],bundle:true,format:'esm',minify:true,outdir:'js',entryNames:'hq-controls',plugins:[budgetPlugin]});
await rename('js/hq-controls.css','css/hq-vendor.css');
