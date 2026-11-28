// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, play,
// paused, win.
//
// ?seed=N fixes the decorative random. ?shot=start|play|collapse|build (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady.
import { BEST_KEY, CHALLENGE_ORDER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './physics.js';
import {
  ACTION_CHALLENGE, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESET, ACTION_TEST,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
} from './render.js';
import { stageShot, buildTitleScene } from './shots.js';
import { EVENT_BREAK, EVENT_WIN } from './config.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* storage can be off */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.tool, false, scene.preview);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let tool = 'beam';
  let paused = false;
  let beamStart = null;
  let grabbed = null;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }
  function startGame() {
    world.reset(world.state.challenge.id);
    screen = SCREEN_PLAY;
    paused = false;
    audio.unlock();
    announce(`Building. ${world.state.challenge.goal}.`);
  }
  function finishWin() {
    screen = SCREEN_WIN;
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
    audio.win();
    announce(`Challenge complete. Score ${world.state.score}. Best ${best}.`);
  }
  function nextChallenge() {
    const i = CHALLENGE_ORDER.indexOf(world.state.challenge.id);
    const next = CHALLENGE_ORDER[(i + 1) % CHALLENGE_ORDER.length];
    world.reset(next);
    screen = SCREEN_PLAY;
    announce(`Challenge: ${world.state.challenge.name}. ${world.state.challenge.goal}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    if (toolKey) { tool = toolKey; beamStart = null; }
    const bar = input.takeToolbarAction();
    if (bar === 'play') { if (screen === SCREEN_TITLE) startGame(); else paused = !paused; }
    else if (bar === 'test') { world.spawnTestBall(); audio.pop(); announce('Test ball rolling.'); }
    else if (bar === 'reset') { world.reset(world.state.challenge.id); announce('Cleared. Build again.'); }
    else if (bar === 'challenge') nextChallenge();
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_WIN) startGame();
    else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { paused = !paused; announce(paused ? 'Paused.' : 'Building.'); }
    }
    if (actions & ACTION_TEST) { world.spawnTestBall(); audio.pop(); announce('Test ball rolling.'); }
    if (actions & ACTION_RESET) { world.reset(world.state.challenge.id); announce('Cleared. Build again.'); }
    if (actions & ACTION_CHALLENGE) nextChallenge();
  }

  function handlePointer() {
    const down = input.takePointerDown();
    const up = input.takePointerUp();
    const ptr = input.pointer();
    if (screen !== SCREEN_PLAY || paused) { beamStart = null; grabbed = null; return; }
    if (down) {
      if (tool === 'beam') beamStart = { x: down.x, y: down.y };
      else if (tool === 'block') { world.placeBlock(down.x, down.y); audio.pop(); }
      else if (tool === 'wheel') { world.placeWheel(down.x, down.y); audio.pop(); }
      else if (tool === 'balloon') { world.placeBalloon(down.x, down.y); audio.pop(); }
      else if (tool === 'ball') { world.dropBall(down.x, down.y, 0, 1 / 48); audio.thud(); }
      else if (tool === 'eraser') { if (world.eraseAt(down.x, down.y)) audio.snap(); }
      else if (tool === 'grab') {
        const part = world.partAt(down.x, down.y);
        grabbed = part ? part.pts[0] : null;
      }
    }
    if (up && tool === 'beam' && beamStart) {
      const placed = world.placeBeam(beamStart.x, beamStart.y, up.x, up.y);
      if (placed) audio.pop();
      beamStart = null;
    }
    if (!ptr.down) grabbed = null;
    if (grabbed && ptr.down) {
      grabbed.x = ptr.x; grabbed.y = ptr.y;
      grabbed.ox = ptr.x; grabbed.oy = ptr.y;
    }
  }

  function preview() {
    if (screen !== SCREEN_PLAY || paused) return null;
    const ptr = input.pointer();
    if (tool === 'beam' && beamStart) {
      return { kind: 'beam', x1: beamStart.x, y1: beamStart.y, x2: ptr.x, y2: ptr.y };
    }
    if ((tool === 'block' || tool === 'wheel' || tool === 'balloon') && ptr.down) {
      return { kind: 'point', x: ptr.x, y: ptr.y, r: tool === 'block' ? 29 : tool === 'wheel' ? 26 : 24 };
    }
    return null;
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // A quiet demo tower sways behind the title.
      world.step(STEP, { drive: 0 });
      return;
    }
    world.step(STEP, { drive: input.drive() });
    const events = world.takeEvents();
    if (events & EVENT_BREAK) audio.snap();
    if (events & EVENT_WIN) finishWin();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handlePointer();
    if (!paused && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
        if (screen === SCREEN_WIN) break;
      }
    } else accumulator = 0;
    renderer.draw(world.state, paused ? SCREEN_PAUSED : screen, best, tool, paused, preview());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { paused = true; announce('Paused.'); }
  });

  // Title screen shows the demo tower behind it.
  buildTitleScene(world);
  announce('Tumbleworks. Click to start building.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
