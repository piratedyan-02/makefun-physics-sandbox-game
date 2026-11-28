// Keyboard and pointer input for the sandbox. Held keys drive wheels; one-shot
// presses (start, pause, tool keys, actions) are queued as bit flags. Pointer
// position is reported in the game's 1280x720 logical coordinates.
import { FIELD, TOOLS } from './config.js';
import { toolbarHit } from './render.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_TEST = 4;
export const ACTION_RESET = 8;
export const ACTION_CHALLENGE = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let left = false, right = false;
  let actions = 0;
  let pointer = { x: 0, y: 0, down: false };
  let toolKey = null;
  let pointerDownPos = null;
  let pointerUpPos = null;
  let toolbarAction = null;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    return {
      x: (event.clientX - rect.left) / scale,
      y: (event.clientY - rect.top) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyT') { if (!event.repeat) actions |= ACTION_TEST; }
    else if (event.code === 'KeyR') { if (!event.repeat) actions |= ACTION_RESET; }
    else if (event.code === 'KeyC') { if (!event.repeat) actions |= ACTION_CHALLENGE; }
    else if (/^Digit[1-7]$/.test(event.code)) toolKey = TOOLS[Number(event.code.slice(5)) - 1]?.id ?? null;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  window.addEventListener('blur', () => { left = right = false; pointer.down = false; });

  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    pointer = { ...p, down: true };
    pointerDownPos = p;
    const hit = toolbarHit(p.x, p.y);
    if (hit?.kind === 'tool') toolKey = hit.id;
    else if (hit?.kind === 'action') toolbarAction = hit.id;
    else actions |= ACTION_CONFIRM;
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    pointer = { ...toLogical(event), down: pointer.down };
  });
  canvas.addEventListener('pointerup', (event) => {
    pointer = { ...toLogical(event), down: false };
    pointerUpPos = toLogical(event);
  });

  return {
    /** Drive: -1 left, 0 none, 1 right (ArrowLeft/Right or A/D). */
    drive() { return (right ? 1 : 0) - (left ? 1 : 0); },
    pointer() { return pointer; },
    takeActions() { const taken = actions; actions = 0; return taken; },
    takeToolKey() { const t = toolKey; toolKey = null; return t; },
    takeToolbarAction() { const t = toolbarAction; toolbarAction = null; return t; },
    takePointerDown() { const p = pointerDownPos; pointerDownPos = null; return p; },
    takePointerUp() { const p = pointerUpPos; pointerUpPos = null; return p; },
  };
}
