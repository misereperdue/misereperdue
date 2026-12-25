import {build} from 'esbuild';
import {readFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

// The pinned MIT Glass HQ renderer reconstructs the DOM behind each glass
// surface. Cap raster/recapture work on touch devices, not application motion.
// Fail loudly on dependency upgrades instead of silently dropping the budget.
const budgetModule=fileURLToPath(new URL('./hq-render-budget.mjs',import.meta.url));
const plateModule=fileURLToPath(new URL('../src/vendor/hq-plate-cache.mjs',import.meta.url));
function patchOnce(source,original,replacement){
  if(source.split(original).length!==2)throw Error('Glass HQ budget patch mismatch: '+original.slice(0,100));
  return source.replace(original,()=>replacement);
}
const budgetPlugin={name:'misere-glass-budget',setup(builder){
  builder.onLoad({filter:/[\\/]@glass-hq[\\/]liquid-glass[\\/]dist[\\/]engine-[^/]+\.js$/},async({path:sourcePath})=>{
    let source=await readFile(sourcePath,'utf8');
    source='import {glassBudget,shouldDraw,shouldCapture} from '+JSON.stringify(budgetModule)+';\nimport {plateBackdrop} from '+JSON.stringify(plateModule)+';\n'+source;
    source=patchOnce(source,'#h = 0;\n\t#g = !1;', '#h = 0;\n\t#mpLastDraw = -Infinity;\n\t#mpLastCapture = -Infinity;\n\t#g = !1;');
    source=patchOnce(source,'this.#g && this.#S();\n\t\tlet n = devicePixelRatio, r = e - this.#h > op;',
      'let mpMobile = matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && innerWidth <= 1024), mpBudget = glassBudget(mpMobile, devicePixelRatio, this.#a.size > 0 || this.#s.size > 0), mpUrgent = this.#_.length > 0, mpScrolling = mpMobile && document.documentElement.classList.contains("mp-ios-scroll");\n\t\tif (mpScrolling && this.#a.size===0 && this.#s.size===0 && this.#_.length===0) return false;\n\t\tif (!shouldDraw(e,this.#mpLastDraw,mpBudget.frameMs,mpUrgent)) return this.#l || this.#a.size>0 || this.#s.size>0 || this.#_.length>0;\n\t\tif (mpBudget.frameMs && Number.isFinite(this.#mpLastDraw)) t = Math.min(1/15, (e - this.#mpLastDraw)/1000);\n\t\tthis.#mpLastDraw = e;\n\t\tthis.#g && this.#S();\n\t\tlet n = mpBudget.dpr, r = e - this.#h > op;');
    source=patchOnce(source,'if (this.#l || d || u !== this.#p) {\n\t\t\tthis.#l = !1, this.#p = u;',
      'if (!(mpMobile && document.documentElement.classList.contains("mp-ios-scroll") && this.#a.size===0 && this.#s.size===0) && shouldCapture(this.#l || d, u !== this.#p, e, this.#mpLastCapture, mpBudget.captureMs, mpUrgent)) {\n\t\t\tthis.#mpLastCapture = e;\n\t\t\tthis.#l = !1, this.#p = u;');
    // A deferred dirty backdrop must receive its final frame after the
    // interaction ends. Otherwise the last scroll/resize could remain stale.
    source=patchOnce(source,'return this.#a.size > 0 || this.#g || this.#n.restless || this.#e.measuring || !i || e < this.#m;',
      'return this.#a.size > 0 || this.#g || this.#n.restless || this.#e.measuring || this.#l || !i || e < this.#m;');
    source=patchOnce(source,'if (!r || n.pseudoElement || r.closest("[data-lg-ignore]")) continue;',
      'if (!r || n.pseudoElement || r.closest("[data-lg-ignore]")) continue;\n\t\t\tif ((matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && innerWidth <= 1024)) && n.getTiming().iterations === Infinity && !this.#w(r)) continue;');
    // Passive cached plates run the original shader on a theme-only
    // backdrop. Never retain pixels sampled from a message or another chat.
    source=patchOnce(source,'meter: r && e.adapts\n\t\t\t}, p = iu(f, n);',
      'meter: r && e.adapts && !e.host.dataset.mpHqPlate,\n\t\t\t\tmpPlate: e.host.dataset.mpHqPlate ? plateBackdrop(e.host.dataset.mpHqPlate) : null\n\t\t\t}, p = iu(f, n);');
    source=patchOnce(source,'let l = iu(c, e), u = [e], d = this.#g(r, t, l, u, e);',
      'let l = iu(c, e), u = [e], d = c.mpPlate ? (u.push(...c.mpPlate), []) : this.#g(r, t, l, u, e);');
    source=patchOnce(source,'let s = iu(i, r), c = this.#g(t, n, s, [], r);',
      'let s = iu(i, r), c = i.mpPlate ? [] : this.#g(t, n, s, [], r);');
    source=patchOnce(source,'o.clearColor(0, 0, 0, 0), o.clear(o.COLOR_BUFFER_BIT);\n\t\tlet _ = [m, h];',
      'o.clearColor(...(t.mpPlate || [0,0,0,0])), o.clear(o.COLOR_BUFFER_BIT);\n\t\tlet _ = [m, h];');
    return {contents:source,loader:'js' ,resolveDir:path.dirname(sourcePath)};
  });
}};
await build({entryPoints:['src/vendor/hq-controls.jsx'],bundle:true,format:'esm',minify:true,outdir:'js',entryNames:'hq-controls',plugins:[budgetPlugin]});
await rename('js/hq-controls.css','css/hq-vendor.css');
