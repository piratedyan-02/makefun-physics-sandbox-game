// Tumbleworks — a physics sandbox. Tuning numbers, colours and layout in one place.
// Playfield is a fixed 1280x720 logical area; the renderer scales it to the window.
export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;
/** Verlet substeps per fixed step. */
export const SUBSTEPS = 2;
/** Constraint relaxation passes per substep. */
export const ITERATIONS = 10;

export const GRAVITY = 1400;
export const AIR_DAMPING = 0.999;
export const SNAP_DIST = 30;
export const BEAM_LEN = 96;
export const BLOCK_SIZE = 58;
export const WHEEL_R = 26;
export const BALLOON_R = 24;
export const BALL_R = 30;

/** The pit between the two platforms. Parts that fall in are lost. */
export const GAP = { x0: 560, x1: 820 };

/** Static ground colliders (axis-aligned boxes). */
export const SOLIDS = [
  { x: -40, y: 640, w: 600, h: 120 }, // left platform
  { x: 820, y: 640, w: 500, h: 120 }, // right platform
  { x: -40, y: 0, w: 40, h: 640 }, // left wall (keeps parts in view)
];

export const CHALLENGES = {
  tower: {
    id: 'tower',
    name: 'Tower',
    goal: 'Build a tower that reaches the star line',
    starY: 190,
    flagX: null,
  },
  bridge: {
    id: 'bridge',
    name: 'Bridge',
    goal: 'Bridge the gap — roll the test ball across',
    starY: null,
    flagX: 880,
  },
  racer: {
    id: 'racer',
    name: 'Racer',
    goal: 'Build a vehicle and drive it to the flag',
    starY: null,
    flagX: 520,
  },
};
export const CHALLENGE_ORDER = ['tower', 'bridge', 'racer'];

/** Toolbar buttons, left to right. Shared by input (hit test) and render. */
export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1' },
  { id: 'block', label: 'Block', key: '2' },
  { id: 'wheel', label: 'Wheel', key: '3' },
  { id: 'balloon', label: 'Balloon', key: '4' },
  { id: 'ball', label: 'Wreck ball', key: '5' },
  { id: 'grab', label: 'Grab', key: '6' },
  { id: 'eraser', label: 'Eraser', key: '7' },
];
export const TOOLBAR = { x: 12, y: 10, w: 92, h: 52, gap: 8 };
export const TOOLBAR_BUTTONS = [
  { id: 'play', label: 'Play', key: 'Space' },
  { id: 'test', label: 'Test ball', key: 'T' },
  { id: 'reset', label: 'Reset', key: 'R' },
  { id: 'challenge', label: 'Challenge', key: 'C' },
];

export const PALETTE = {
  backdrop: '#0e1a2b',
  skyTop: '#8ec9ee',
  skyMid: '#cfe9f7',
  skyLow: '#ffe9b8',
  ground: '#7a5a38',
  groundTop: '#5da24a',
  groundDeep: '#4a3520',
  pit: '#241a12',
  beam: '#c98f4a',
  beamEdge: '#8a5a24',
  beamBolt: '#5c3a16',
  block: '#9aa5ad',
  blockEdge: '#5f6b73',
  blockFace: '#b9c2c9',
  wheel: '#2b2f36',
  wheelHub: '#d8dee3',
  balloon: '#e8455a',
  balloonHi: '#ff8fa0',
  ball: '#3a3f47',
  ballHi: '#8b939e',
  rope: '#d8c9a3',
  star: '#f2c94c',
  flag: '#e8452c',
  panel: '#101c30',
  panelEdge: '#2c4a6e',
  text: '#eef4fa',
  muted: '#a8c0d4',
  good: '#7ee787',
  bad: '#ff7b72',
  warn: '#ffb454',
  stress: '#ff5340',
  ghost: 'rgba(238,244,250,0.55)',
  dust: '#d8c9a3',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'tumbleworks.best';
export const EVENT_BREAK = 1;
export const EVENT_WIN = 2;
export const EVENT_LOST = 4;
export const EVENT_PLACE = 8;
