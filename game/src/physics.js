// Tumbleworks physics: a small verlet world. Parts are particles joined by distance
// constraints; beams, blocks, wheels, balloons and wrecking balls are all built from
// the same pieces, so anything the player builds can bend, snap and tumble.
// No DOM here: the logic test imports this file in Node and drives it directly.
import {
  AIR_DAMPING, BALLOON_R, BALL_R, BEAM_LEN, BLOCK_SIZE, CHALLENGES, EVENT_BREAK,
  EVENT_LOST, EVENT_PLACE, EVENT_WIN, FIELD, GAP, GRAVITY, ITERATIONS, SOLIDS,
  SUBSTEPS, STEP, WHEEL_R,
} from './config.js';

const SNAP_WELD_STRAIN = 0.22;
const ROPE_STRAIN = 0.35;
const DUST_MAX = 120;

export function createWorld(random) {
  const state = {
    particles: [], constraints: [], parts: [], dust: [],
    challenge: CHALLENGES.tower, time: 0, score: 0, best: 0,
    partsBuilt: 0, breaks: 0, lost: 0, won: false, winTimer: 0,
    testBall: null, nextPart: 1, maxHeight: 0, maxReach: 0, events: 0,
  };

  function addParticle(x, y, r, invMass, kind, partId) {
    const p = { x, y, ox: x, oy: y, r, invMass, kind, partId, grounded: false, id: state.particles.length };
    state.particles.push(p);
    return p;
  }
  function addConstraint(a, b, rest, opts = {}) {
    const c = {
      a, b, rest, stiff: opts.stiff ?? 1, rope: opts.rope ?? false,
      breakable: opts.breakable ?? false, breakStrain: opts.breakStrain ?? 0,
      over: 0, dead: false, strain: 0, partId: opts.partId ?? 0,
    };
    state.constraints.push(c);
    return c;
  }
  /** Nearest live particle within `dist` of (x, y), or null. */
  function nearestParticle(x, y, dist, skipPart = -1) {
    let bestP = null, bestD = dist;
    for (const p of state.particles) {
      if (p.dead || p.partId === skipPart) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; bestP = p; }
    }
    return bestP;
  }
  function weld(p, q, opts = {}) {
    if (!p || !q || p === q) return;
    addConstraint(p, q, Math.max(4, Math.hypot(p.x - q.x, p.y - q.y)), {
      breakable: opts.breakable ?? true, breakStrain: SNAP_WELD_STRAIN, partId: p.partId,
    });
  }
  function spawnDust(x, y, n, spread = 60) {
    for (let i = 0; i < n && state.dust.length < DUST_MAX; i += 1) {
      state.dust.push({
        x, y,
        vx: (random() - 0.5) * spread * 2, vy: -random() * spread,
        life: 0.5 + random() * 0.4, age: 0,
      });
    }
  }

  function removePart(part) {
    part.dead = true;
    const deadParticles = new Set(part.pts);
    state.constraints = state.constraints.filter((c) => {
      if (c.dead) return false;
      if (deadParticles.has(c.a) || deadParticles.has(c.b)) return false;
      return true;
    });
    for (const p of part.pts) p.dead = true;
    if (state.testBall === part.id) state.testBall = null;
    state.parts = state.parts.filter((q) => q !== part);
  }

  function placeBeam(x1, y1, x2, y2) {
    let d = Math.hypot(x2 - x1, y2 - y1);
    if (d < 24) return null;
    if (d > BEAM_LEN * 1.6) { // clamp over-long drags to one beam length
      const s = (BEAM_LEN * 1.6) / d;
      x2 = x1 + (x2 - x1) * s; y2 = y1 + (y2 - y1) * s; d = BEAM_LEN * 1.6;
    }
    const id = state.nextPart;
    state.nextPart += 1;
    const a = nearestParticle(x1, y1, 30) ?? addParticle(x1, y1, 6, 1, 'joint', id);
    const b = nearestParticle(x2, y2, 30) ?? addParticle(x2, y2, 6, 1, 'joint', id);
    if (a === b) return null;
    // A fresh beam end laid flat on a platform is pinned there, like a nail:
    // decks stay put instead of sliding into the pit.
    for (const p of [a, b]) {
      if (p.partId === id && p.y >= FIELD.groundY - 8 && (p.x < GAP.x0 || p.x > GAP.x1)) {
        p.invMass = 0;
      }
    }
    a.partId = a.partId === -1 ? id : a.partId;
    const part = { id, kind: 'beam', pts: [a, b], dead: false };
    // Weld each fresh endpoint to the particle it snapped onto (shared joints snap).
    // When an endpoint reused an existing particle it is already joined through it.
    addConstraint(a, b, Math.hypot(b.x - a.x, b.y - a.y), { partId: id });
    state.parts.push(part);
    state.partsBuilt += 1;
    state.events |= EVENT_PLACE;
    return part;
  }

  function placeBlock(cx, cy) {
    const id = state.nextPart;
    state.nextPart += 1;
    const h = BLOCK_SIZE / 2;
    const corners = [[cx - h, cy - h], [cx + h, cy - h], [cx + h, cy + h], [cx - h, cy + h]];
    const pts = corners.map(([x, y]) => {
      const near = nearestParticle(x, y, 30);
      if (near) return near;
      return addParticle(x, y, 6, 1, 'joint', id);
    });
    const part = { id, kind: 'block', pts, dead: false };
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
    for (const [i, j] of edges) {
      addConstraint(pts[i], pts[j], Math.hypot(pts[j].x - pts[i].x, pts[j].y - pts[i].y), { partId: id });
    }
    // Weld corners that snapped onto other parts.
    for (const p of pts) for (const q of state.particles) {
      if (!q.dead && q !== p && q.partId !== id && Math.hypot(q.x - p.x, q.y - p.y) < 4) weld(p, q);
    }
    state.parts.push(part);
    state.partsBuilt += 1;
    state.events |= EVENT_PLACE;
    return part;
  }

  function placeWheel(x, y) {
    const id = state.nextPart;
    state.nextPart += 1;
    const p = addParticle(x, y, WHEEL_R, 1, 'wheel', id);
    const part = { id, kind: 'wheel', pts: [p], angle: 0, dead: false };
    const near = nearestParticle(x, y, 44, id);
    if (near) weld(p, near, { breakable: false }); // axle: pinned, never snaps
    state.parts.push(part);
    state.partsBuilt += 1;
    state.events |= EVENT_PLACE;
    return part;
  }

  function placeBalloon(x, y) {
    const id = state.nextPart;
    state.nextPart += 1;
    const p = addParticle(x, y, BALLOON_R, 0.7, 'balloon', id);
    const part = { id, kind: 'balloon', pts: [p], dead: false };
    const near = nearestParticle(x, y, 90, id);
    if (near) {
      addConstraint(p, near, Math.max(30, Math.hypot(near.x - x, near.y - y)), {
        rope: true, breakable: true, breakStrain: ROPE_STRAIN, partId: id,
      });
    }
    state.parts.push(part);
    state.partsBuilt += 1;
    state.events |= EVENT_PLACE;
    return part;
  }

  function dropBall(x, y, vx = 0, invMass = 1 / 6) {
    const id = state.nextPart;
    state.nextPart += 1;
    const p = addParticle(x, y, BALL_R, invMass, 'ball', id);
    p.ox = x - vx * STEP;
    const part = { id, kind: 'ball', pts: [p], dead: false };
    state.parts.push(part);
    state.partsBuilt += 1;
    state.events |= EVENT_PLACE;
    return part;
  }

  function spawnTestBall() {
    if (state.testBall != null) {
      const old = state.parts.find((p) => p.id === state.testBall);
      if (old) removePart(old);
    }
    const ball = dropBall(300, 560, 320);
    state.testBall = ball.id;
    return ball;
  }

  /** Part (if any) with a particle or beam segment near (x, y). */
  function partAt(x, y) {
    let bestP = null, bestD = 46;
    for (const part of state.parts) {
      for (const p of part.pts) {
        if (p.dead) continue;
        const d = Math.hypot(p.x - x, p.y - y) - p.r;
        if (d < bestD) { bestD = d; bestP = part; }
      }
      if (part.kind === 'beam') {
        const [a, b] = part.pts;
        const dx = b.x - a.x, dy = b.y - a.y;
        const len2 = dx * dx + dy * dy || 1;
        let t = ((x - a.x) * dx + (y - a.y) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
        if (d < 16 && d < bestD + 10) { bestP = part; bestD = d; }
      }
    }
    return bestP;
  }

  function eraseAt(x, y) {
    const part = partAt(x, y);
    if (part) { removePart(part); return true; }
    return false;
  }

  function solveConstraints() {
    for (const c of state.constraints) {
      if (c.dead) continue;
      const { a, b } = c;
      if (a.dead || b.dead) { c.dead = true; continue; }
      let dx = b.x - a.x, dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d === 0) continue;
      if (c.rope && d < c.rest) continue; // rope only pulls when taut
      const diff = ((d - c.rest) / d) * c.stiff;
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      const wa = a.invMass / w, wb = b.invMass / w;
      a.x += dx * diff * wa; a.y += dy * diff * wa;
      b.x -= dx * diff * wb; b.y -= dy * diff * wb;
    }
  }

  function collideSolids() {
    for (const p of state.particles) {
      if (p.dead) continue;
      p.grounded = false;
      for (const s of SOLIDS) {
        const cx = Math.max(s.x, Math.min(p.x, s.x + s.w));
        const cy = Math.max(s.y, Math.min(p.y, s.y + s.h));
        let dx = p.x - cx, dy = p.y - cy;
        let d = Math.hypot(dx, dy);
        if (d >= p.r) continue;
        if (d === 0) { dx = 0; dy = -1; d = 1; }
        const nx = dx / d, ny = dy / d;
        const push = p.r - d;
        // Velocity before the positional correction.
        const vx = p.x - p.ox, vy = p.y - p.oy;
        p.x += nx * push; p.y += ny * push;
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          const rest = p.kind === 'ball' ? 0.35 : p.kind === 'wheel' ? 0.25 : 0;
          const tx = -ny, ty = nx;
          const vt = vx * tx + vy * ty;
          // Friction along the surface, per substep: balls roll almost freely,
          // wheels roll, blocks and joints grip. (A per-substep factor near 1.)
          const slide = p.kind === 'ball' ? 0.99 : p.kind === 'wheel' ? 0.999 : 0.985;
          const nvx = nx * (-vn * rest) + tx * vt * slide;
          const nvy = ny * (-vn * rest) + ty * vt * slide;
          p.ox = p.x - nvx;
          p.oy = p.y - nvy;
          if (ny < -0.7) p.grounded = true;
          if (-vn > 260 && p.kind !== 'joint') spawnDust(p.x, p.y - p.r * 0.5, 2, 40);
        }
      }
    }
  }

  function collideParticles() {
    const ps = state.particles;
    for (let i = 0; i < ps.length; i += 1) {
      const a = ps[i];
      if (a.dead) continue;
      for (let j = i + 1; j < ps.length; j += 1) {
        const b = ps[j];
        if (b.dead) continue;
        const minD = a.r + b.r;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (minD - d) / d;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const wa = a.invMass / w, wb = b.invMass / w;
        a.x -= dx * push * wa; a.y -= dy * push * wa;
        b.x += dx * push * wb; b.y += dy * push * wb;
      }
    }
  }

  /** Balls and wheels roll on beam decks and block tops: collide them with
   *  every beam segment and block edge as a capsule, so a deck is a road. */
  function collideSegments() {
    const segs = [];
    for (const part of state.parts) {
      if (part.dead) continue;
      if (part.kind === 'beam') segs.push([part.pts[0], part.pts[1], 6]);
      else if (part.kind === 'block') {
        const q = part.pts;
        segs.push([q[0], q[1], 6], [q[1], q[2], 6], [q[2], q[3], 6], [q[3], q[0], 6]);
      }
    }
    if (segs.length === 0) return;
    // Particles joined to a segment's endpoint by a live constraint (a wheel
    // on its axle) must not be pushed off that segment.
    const joined = new Set();
    for (const c of state.constraints) {
      if (c.dead) continue;
      joined.add(`${c.a.id}>${c.b.id}`);
      joined.add(`${c.b.id}>${c.a.id}`);
    }
    for (const p of state.particles) {
      if (p.dead || (p.kind !== 'ball' && p.kind !== 'wheel')) continue;
      for (const [a, b, r] of segs) {
        if (joined.has(`${p.id}>${a.id}`) || joined.has(`${p.id}>${b.id}`)) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const len2 = dx * dx + dy * dy || 1;
        let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const qx = a.x + dx * t, qy = a.y + dy * t;
        let nx = p.x - qx, ny = p.y - qy;
        let d = Math.hypot(nx, ny);
        const minD = p.r + r;
        if (d >= minD) continue;
        if (d === 0) { nx = 0; ny = -1; d = 1; }
        nx /= d; ny /= d;
        const vx = p.x - p.ox, vy = p.y - p.oy;
        // The segment is not a wall: push its endpoints back too, by inverse
        // mass and by leverage (t), so a wrecking ball shoves the structure
        // instead of just bouncing off it.
        const push = minD - d;
        const totalInv = p.invMass + a.invMass * (1 - t) + b.invMass * t;
        if (totalInv > 0) {
          p.x += nx * push * (p.invMass / totalInv);
          p.y += ny * push * (p.invMass / totalInv);
          a.x -= nx * push * (a.invMass * (1 - t) / totalInv);
          a.y -= ny * push * (a.invMass * (1 - t) / totalInv);
          b.x -= nx * push * (b.invMass * t / totalInv);
          b.y -= ny * push * (b.invMass * t / totalInv);
        }
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          const rest = 0.2;
          const tx = -ny, ty = nx;
          const vt = vx * tx + vy * ty;
          const slide = p.kind === 'wheel' ? 0.995 : p.kind === 'ball' ? 0.99 : 0.985;
          p.ox = p.x - (nx * (-vn * rest) + tx * vt * slide);
          p.oy = p.y - (ny * (-vn * rest) + ty * vt * slide);
          if (ny < -0.7) p.grounded = true;
        }
      }
    }
  }

  function step(dt, input = {}) {
    const drive = input.drive ?? 0;
    // The driven assembly: every particle connected to a grounded wheel.
    // The engine lives in the chassis, so the whole vehicle accelerates as
    // one piece instead of the wheels dragging the frame behind them.
    const driveSet = new Set();
    if (drive !== 0) {
      const wheels = state.particles.filter((p) => !p.dead && p.kind === 'wheel' && p.grounded);
      if (wheels.length > 0) {
        const adj = new Map();
        for (const c of state.constraints) {
          if (c.dead) continue;
          if (!adj.has(c.a)) adj.set(c.a, []);
          if (!adj.has(c.b)) adj.set(c.b, []);
          adj.get(c.a).push(c.b);
          adj.get(c.b).push(c.a);
        }
        const queue = [...wheels];
        for (const p of queue) driveSet.add(p);
        for (let i = 0; i < queue.length; i += 1) {
          for (const q of adj.get(queue[i]) ?? []) {
            if (!driveSet.has(q)) { driveSet.add(q); queue.push(q); }
          }
        }
      }
    }
    const sub = dt / SUBSTEPS;
    // Cap: a driven assembly never exceeds a controllable speed.
    let driveOn = false;
    if (driveSet.size > 0) {
      const wheel = [...driveSet].find((q) => q.kind === 'wheel');
      const vxNow = wheel ? wheel.x - wheel.ox : 0;
      driveOn = Math.abs(vxNow) < 280 || Math.sign(vxNow) !== Math.sign(drive);
    }
    for (let s = 0; s < SUBSTEPS; s += 1) {
      state.time += sub;
      // Integrate.
      for (const p of state.particles) {
        if (p.dead || p.invMass === 0) continue;
        let vx = (p.x - p.ox) * AIR_DAMPING;
        let vy = (p.y - p.oy) * AIR_DAMPING;
        let ax = 0;
        let ay = GRAVITY;
        if (p.kind === 'balloon') {
          ay = -GRAVITY * 0.55;
          ax = Math.sin(state.time * 1.4 + p.id * 2.1) * 40;
        }
        if (driveSet.has(p) && driveOn) ax += drive * 350;
        p.ox = p.x; p.oy = p.y;
        p.x += vx + ax * sub * sub;
        p.y += vy + ay * sub * sub;
      }
      for (let i = 0; i < ITERATIONS; i += 1) solveConstraints();
      collideSolids();
      collideParticles();
      collideSegments();
      // Break over-strained welds and ropes.
      for (const c of state.constraints) {
        if (c.dead || !c.breakable) continue;
        const d = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
        c.strain = Math.abs(d - c.rest) / c.rest;
        if (c.strain > c.breakStrain) {
          c.over += 1;
          if (c.over >= 6) {
            c.dead = true;
            state.breaks += 1;
            state.events |= EVENT_BREAK;
            spawnDust((c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, 5, 90);
          }
        } else c.over = 0;
      }
      // Parts that fell into the pit are lost.
      for (const part of [...state.parts]) {
        if (part.dead) continue;
        if (part.pts.every((p) => p.y > FIELD.height + 30)) {
          removePart(part);
          state.lost += 1;
          state.events |= EVENT_LOST;
        }
      }
    }
    // Wheel spin follows rolling.
    for (const part of state.parts) {
      if (part.kind === 'wheel') {
        const p = part.pts[0];
        part.angle += ((p.x - p.ox) / Math.max(1, p.r)) * 0.5;
      }
    }
    // Dust fades.
    for (const d of state.dust) {
      d.age += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 300 * dt;
    }
    state.dust = state.dust.filter((d) => d.age < d.life);
    // Progress + win checks.
    const ch = state.challenge;
    let top = FIELD.groundY, reach = 0;
    for (const p of state.particles) {
      if (p.dead || p.kind === 'balloon') continue;
      top = Math.min(top, p.y);
      reach = Math.max(reach, p.x);
    }
    state.maxHeight = Math.max(state.maxHeight, FIELD.groundY - top);
    state.maxReach = Math.max(state.maxReach, reach);
    if (ch.id === 'tower') {
      const high = top < ch.starY;
      state.winTimer = high ? state.winTimer + dt : 0;
      state.score = Math.round(state.maxHeight / 4) + (state.won ? 100 : 0);
      if (state.winTimer > 1.5 && !state.won) { state.won = true; state.events |= EVENT_WIN; }
    } else if (ch.id === 'bridge') {
      const ball = state.testBall != null
        ? state.parts.find((p) => p.id === state.testBall) : null;
      const bx = ball ? ball.pts[0].x : 0;
      state.score = Math.round(Math.max(0, bx - 300) / 6) + (state.won ? 100 : 0);
      if (ball && ball.pts[0].x > ch.flagX && ball.pts[0].y < FIELD.groundY && !state.won) {
        state.won = true; state.events |= EVENT_WIN;
      }
    } else {
      state.score = Math.round(Math.max(0, state.maxReach - 300) / 6) + (state.won ? 100 : 0);
      if (reach > ch.flagX && !state.won) { state.won = true; state.events |= EVENT_WIN; }
    }
    if (state.score > state.best) state.best = state.score;
  }

  function reset(challengeId) {
    state.particles = []; state.constraints = []; state.parts = []; state.dust = [];
    state.time = 0; state.score = 0; state.partsBuilt = 0; state.breaks = 0;
    state.lost = 0; state.won = false; state.winTimer = 0; state.testBall = null;
    state.nextPart = 1; state.maxHeight = 0; state.maxReach = 0; state.events = 0;
    state.challenge = CHALLENGES[challengeId] ?? CHALLENGES.tower;
  }

  function takeEvents() {
    const e = state.events;
    state.events = 0;
    return e;
  }

  return {
    state, reset, step, takeEvents,
    placeBeam, placeBlock, placeWheel, placeBalloon, dropBall, spawnTestBall,
    eraseAt, partAt, removePart, spawnDust,
  };
}
