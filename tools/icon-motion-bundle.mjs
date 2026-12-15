import fs from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

// Catalogue artwork present in ui-glass's sprite, not the full icon pack.
// Glass animates like Solid; this build does not ship the optional audio engine.
const names = ['bell', 'book', 'bookmark', 'cart', 'clock', 'globe', 'lock', 'megaphone', 'message', 'music-note-2', 'star'];
const require = createRequire(import.meta.url);

export async function iconMotionBundle(root, input) {
  const items = {};
  for (const name of names) {
    const {default: icon} = await import('jiggicons/icons/' + name);
    const {ms, solid, outline} = icon.motion;
    items[name] = {id:name, motion:{ms,solid:solid??outline}, svg:{glass:{}}};
  }
  const license = fs.readFileSync(require.resolve('jiggicons/package.json').replace(/package\.json$/, 'LICENSE.md'), 'utf8');
  const mit = license.slice(license.indexOf('Copyright (c)'), license.indexOf('## The icons')).trim();
  const result = await build({
    absWorkingDir:root, entryPoints:[input], bundle:true, format:'iife',
    platform:'browser', target:'safari15', minify:true, write:false,
    banner:{js:'/*! Jiggicons runtime (MIT). Icon motion: https://jiggicons.com/terms\n' + mit + '\n*/'},
    plugins:[{name:'used-free-jiggicons', setup(b) {
      b.onResolve({filter:/^misere-free-jiggicons-cues$/}, () => ({path:'cues',namespace:'mp-icon-fx'}));
      b.onResolve({filter:/^\.\/audio\.js$/}, args => {
        if (args.importer.endsWith('/jiggicons/src/index.js')) return {path:'no-audio',namespace:'mp-icon-fx'};
      });
      b.onLoad({filter:/^no-audio$/,namespace:'mp-icon-fx'}, () => ({
        contents:'export function playSound() {} export function stopSound() {} export function setVolume() {}',
        loader:'js',
      }));
      b.onLoad({filter:/^cues$/,namespace:'mp-icon-fx'}, () => ({contents:'export default ' + JSON.stringify(items), loader:'js'}));
    }}],
  });
  return result.outputFiles[0].text;
}
