// Effects only on the glass controls the app already renders. Never play on
// mount, swipe, hover, or programmatic selection.
import { play, stop, playSound, stopSound } from 'jiggicons';
import cues from 'misere-free-jiggicons-cues';

const soundKey = 'mp-icon-sounds';
let soundOn = true;
try { soundOn = localStorage.getItem(soundKey) !== 'off'; } catch {}
window.MPIconFX = {
  soundsEnabled: () => soundOn,
  setSoundsEnabled(on) {
    soundOn = Boolean(on);
    if (!soundOn) stopSound();
    try { localStorage.setItem(soundKey, soundOn ? 'on' : 'off'); } catch {}
  },
};

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const active = new WeakMap();
let instance = 0;
const buttons = 'button,a[href],[role="button"],[role="tab"]';

document.addEventListener('click', event => {
  if (!event.isTrusted || event.defaultPrevented || event.button !== 0) return;
  const button = event.target.closest?.(buttons);
  if (!button || button.matches(':disabled,[aria-disabled="true"],.is-flicking')) return;
  const svg = Array.from(button.querySelectorAll('svg[data-glass]')).find(icon =>
    icon.closest(buttons) === button && !icon.closest('.mp-stack-peek') && icon.getClientRects().length > 0);
  if (!svg) return;
  const name = svg.dataset.glass;
  active.get(svg)?.();
  const use = svg.querySelector(':scope > use');
  if (!use) return;
  const cue = Object.hasOwn(cues, name) && cues[name];
  if (name === 'globe') {
    if (cue && soundOn) playSound(cue, {variant:'glass', volume:.4});
    if (reduced.matches || !use.animate) return;
    use.style.transformOrigin = '12px 12px';
    const tap = use.animate([{transform:'scale(1)'}, {transform:'scale(.94)', offset:.38}, {transform:'scale(1)'}],
      {duration:190, easing:'ease-in-out'});
    active.set(svg, () => tap.cancel());
    tap.onfinish = () => active.delete(svg);
    return;
  }
  if (reduced.matches || !use.animate) {
    if (cue && soundOn) play(svg, cue, { variant:'glass', sound:true, volume:.4 });
    return;
  }

  const art = cue && document.getElementById('mp-ui-' + name);
  if (!art) {
    // The bonus pack contains drawings only. Give those controls the site's
    // own quiet press feedback, without borrowing a different icon's sound.
    if (!svg.hasAttribute('data-hi')) {
      const tap = use.animate([
        {scale:'1'}, {scale:'.87', offset:.3}, {scale:'1.06', offset:.66}, {scale:'1'},
      ], {duration:230, easing:'ease-out'});
      const clear = () => { tap.cancel(); active.delete(svg); };
      active.set(svg, clear);
      tap.onfinish = clear;
    }
    return;
  }

  // Keep the shared <use> at rest. During motion only, mount a local rig
  // with unique gradient/mask IDs so two icons can move independently.
  const rig = art.cloneNode(true);
  rig.removeAttribute('id');
  const prefix = 'mp-fx-' + (++instance) + '-';
  for (const node of [rig, ...rig.querySelectorAll('*')]) {
    if (node.id) node.id = prefix + node.id;
    for (const attr of node.attributes) {
      if (attr.localName === 'href' && attr.value.startsWith('#')) attr.value = '#' + prefix + attr.value.slice(1);
      else if (attr.value.includes('url(#')) attr.value = attr.value.replace(/url\(#([\w-]+)\)/g, 'url(#' + prefix + '$1)');
    }
  }
  use.replaceWith(rig);
  const clear = () => {
    clearTimeout(timer);
    stop(svg);
    if (rig.parentNode === svg) rig.replaceWith(use);
    active.delete(svg);
  };
  const timer = setTimeout(clear, cue.motion.ms + 35);
  active.set(svg, clear);
  play(svg, cue, {variant:'glass', sound:soundOn, volume:.4});
}, true);
