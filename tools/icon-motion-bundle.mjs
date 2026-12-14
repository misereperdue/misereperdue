import fs from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Catalogue artwork present in ui-glass's sprite, not the full icon pack.
// Glass animates like Solid; sound uses the original free-catalogue foley.
const names = ['bell', 'book', 'bookmark', 'cart', 'clock', 'globe', 'lock', 'megaphone', 'message', 'music-note-2', 'star'];
const require = createRequire(import.meta.url);

export async function iconMotionBundle(root, input) {
  const items = {};
  for (const name of names) {
    const {default: icon} = await import('jiggicons/icons/' + name);
    const {ms, sound, solid, outline} = icon.motion;
    items[name] = {id:name, motion:{ms,sound,solid:solid??outline}, svg:{glass:{mass:icon.svg.glass.mass}}};
  }
  const license = fs.readFileSync(require.resolve('jiggicons/package.json').replace(/package\.json$/, 'LICENSE.md'), 'utf8');
  const mit = license.slice(license.indexOf('Copyright (c)'), license.indexOf('## The icons')).trim();
  const result = await build({
    absWorkingDir:root, entryPoints:[input], bundle:true, format:'iife',
    platform:'browser', target:'safari15', minify:true, write:false,
    banner:{js:'/*! Jiggicons runtime (MIT). Icon motion & sound: https://jiggicons.com/terms\n' + mit + '\n*/'},
    plugins:[{name:'used-free-jiggicons', setup(b) {
      b.onResolve({filter:/^misere-free-jiggicons-cues$/}, () => ({path:'cues',namespace:'mp-icon-fx'}));
      b.onLoad({filter:/^cues$/,namespace:'mp-icon-fx'}, () => ({contents:'export default ' + JSON.stringify(items), loader:'js'}));
    }}],
  });
  return result.outputFiles[0].text;
}
