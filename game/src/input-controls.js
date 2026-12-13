// Mouse and keyboard, translated into plain intents the game state acts on:
// clickTile, hoverTile, pressButton, and named keys. No rules live here.
import { VIEW_W, VIEW_H, BUTTONS, pixelToTile } from './render-board.js';

export function attachControls(canvas, handlers) {
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      px: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      py: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  };
  canvas.addEventListener('pointermove', (event) => {
    const { px, py } = toLogical(event);
    handlers.onHover(pixelToTile(px, py));
  });
  canvas.addEventListener('pointerdown', (event) => {
    const { px, py } = toLogical(event);
    if (event.button === 2) { handlers.onCancel(); return; }
    for (const btn of BUTTONS) {
      if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
        handlers.onButton(btn.id);
        return;
      }
    }
    const tile = pixelToTile(px, py);
    if (tile) handlers.onTile(tile);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    const named = {
      tab: 'next-hero', q: 'ability', e: 'end-turn', r: 'restart', m: 'sound',
      ' ': 'wait', enter: 'confirm', escape: 'cancel',
      arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
      arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
      1: 'hero-0', 2: 'hero-1', 3: 'hero-2', 4: 'hero-3',
    }[key];
    if (named) {
      event.preventDefault();
      handlers.onKey(named);
    }
  });
}
