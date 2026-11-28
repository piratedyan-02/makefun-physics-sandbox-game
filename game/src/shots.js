// Screenshot scenes behind ?shot=start|play|collapse|build. Each plays the real
// rules forward from a fresh world for a fixed number of steps, building with the
// same placeBeam/placeBlock/... calls a player uses. The same seed always gives
// the same frame.
import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 0.8;
const COLLAPSE_SECONDS = 1.2;
const BUILD_SECONDS = 1.2;

/** A stepped tower of blocks that reaches the star line (y=190). */
function buildDemoTower(world) {
  for (let row = 0; row < 8; row += 1) {
    const y = 611 - row * 58;
    const x = row % 2 === 0 ? 170 : 200;
    world.placeBlock(x, y);
    world.placeBlock(x + 58, y);
  }
  // Cross beams to tie the top together.
  world.placeBeam(150, 205, 246, 205);
  world.placeBeam(170, 175, 258, 175);
}

/** A little two-wheel vehicle: chassis beams, cabin block, two wheels.
 *  Wheels sit clear below the lower chassis beam so the axle welds never
 *  fight the beam's own collision. */
function buildVehicle(world, x0 = 300) {
  world.placeBeam(x0, 548, x0 + 96, 548); // top chassis
  world.placeBeam(x0, 580, x0 + 96, 580); // lower chassis
  world.placeBeam(x0, 548, x0, 580); // rear strut
  world.placeBeam(x0 + 96, 548, x0 + 96, 580); // front strut
  world.placeBlock(x0 + 48, 530); // cabin, fused to the top beam
  world.placeWheel(x0 + 12, 614);
  world.placeWheel(x0 + 84, 614);
}

/** A tall, single-column tower: a rigid stack that tips over like a felled
 *  tree when the wrecking ball hits it high. */
function buildWobblyTower(world) {
  for (let row = 0; row < 7; row += 1) world.placeBlock(230, 611 - row * 58);
}

/** The quiet scene behind the title screen: demo tower, bridge, balloon. */
export function buildTitleScene(world) {
  world.reset('tower');
  buildDemoTower(world);
  world.placeBlock(880, 611);
  world.placeBeam(830, 612, 926, 612);
  world.placeBalloon(214, 110); // tethered to the tower's top beam
}

function stepFor(world, seconds, input = {}) {
  for (let i = 0; i < seconds / STEP; i += 1) world.step(STEP, input);
}

export function stageShot(name, world) {
  if (name === 'play') {
    world.reset('racer');
    buildVehicle(world);
    stepFor(world, 0.6, { drive: 0 }); // let it settle on its wheels
    stepFor(world, PLAY_SECONDS, { drive: 1 }); // drive right, toward the flag
    return { screen: SCREEN_PLAY, best: world.state.score, preview: null, tool: 'grab' };
  }
  if (name === 'collapse') {
    world.reset('tower');
    buildWobblyTower(world);
    stepFor(world, 1.0, {});
    world.dropBall(420, 300, -800, 1 / 48); // heavy wrecking ball into the column
    stepFor(world, COLLAPSE_SECONDS, {});
    return { screen: SCREEN_PLAY, best: world.state.score, preview: null, tool: 'ball' };
  }
  if (name === 'build') {
    // Half-built tower: four rows standing, ghost beam showing the next
    // piece, Beam tool selected — construction in progress.
    world.reset('tower');
    for (let row = 0; row < 4; row += 1) {
      const y = 611 - row * 58;
      const x = row % 2 === 0 ? 170 : 200;
      world.placeBlock(x, y);
      world.placeBlock(x + 58, y);
    }
    stepFor(world, BUILD_SECONDS, {});
    return {
      screen: SCREEN_PLAY, best: world.state.score,
      preview: { kind: 'beam', x1: 150, y1: 380, x2: 246, y2: 380 },
      tool: 'beam',
    };
  }
  // start: title screen over a settled demo tower and bridge.
  buildTitleScene(world);
  stepFor(world, START_SECONDS, {});
  return { screen: SCREEN_TITLE, best: 0, preview: null, tool: 'beam' };
}
