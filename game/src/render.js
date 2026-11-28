// Tumbleworks renderer: one canvas, DPR-scaled, fixed 1280x720 logical field.
// Draws the sky, platforms, parts, toolbar, HUD and overlays. Screens: title, play,
// paused, win. The toolbar and HUD are painted on canvas so screenshots show them.
import {
  BALLOON_R, BALL_R, CHALLENGE_ORDER, FIELD, FONT, GAP, PALETTE, SOLIDS,
  TOOLBAR, TOOLBAR_BUTTONS, TOOLS, WHEEL_R,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';

function toolRect(i) {
  return {
    x: TOOLBAR.x + i * (TOOLBAR.w + TOOLBAR.gap), y: TOOLBAR.y,
    w: TOOLBAR.w, h: TOOLBAR.h,
  };
}
function actionRect(i) {
  const x0 = TOOLBAR.x + TOOLS.length * (TOOLBAR.w + TOOLBAR.gap) + 16;
  return {
    x: x0 + i * (TOOLBAR.w + TOOLBAR.gap), y: TOOLBAR.y,
    w: TOOLBAR.w, h: TOOLBAR.h,
  };
}
export function toolbarHit(x, y) {
  for (let i = 0; i < TOOLS.length; i += 1) {
    const r = toolRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'tool', id: TOOLS[i].id };
  }
  for (let i = 0; i < TOOLBAR_BUTTONS.length; i += 1) {
    const r = actionRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'action', id: TOOLBAR_BUTTONS[i].id };
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Pre-rendered sky: gradient, sun and drifting clouds, painted once.
  const sky = document.createElement('canvas');
  sky.width = FIELD.width; sky.height = FIELD.height;
  {
    const g = sky.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    g.fillStyle = grad;
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    g.fillStyle = '#fff3b0';
    g.beginPath(); g.arc(1120, 90, 44, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,243,176,0.35)';
    g.beginPath(); g.arc(1120, 90, 62, 0, Math.PI * 2); g.fill();
    // Hills on the horizon.
    g.fillStyle = '#8fb573';
    g.beginPath();
    g.moveTo(0, FIELD.groundY);
    g.quadraticCurveTo(200, 560, 420, FIELD.groundY);
    g.quadraticCurveTo(700, 590, 900, FIELD.groundY);
    g.quadraticCurveTo(1100, 570, 1280, FIELD.groundY);
    g.lineTo(1280, FIELD.groundY + 4); g.lineTo(0, FIELD.groundY + 4);
    g.fill();
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawBeam(a, b, stressed) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.strokeStyle = stressed ? PALETTE.stress : PALETTE.beamEdge;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = stressed ? '#ff8a70' : PALETTE.beam;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    // Grain line down the middle.
    ctx.strokeStyle = 'rgba(92,58,22,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * 2, a.y + ny * 2);
    ctx.lineTo(b.x + nx * 2, b.y + ny * 2);
    ctx.stroke();
    // Bolts at the ends.
    ctx.fillStyle = PALETTE.beamBolt;
    for (const p of [a, b]) { ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawBlock(part) {
    const [a, b, c, d] = part.pts;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fillStyle = PALETTE.blockFace;
    ctx.fill();
    ctx.strokeStyle = PALETTE.blockEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Inner shading: a smaller quad.
    const cx = (a.x + b.x + c.x + d.x) / 4, cy = (a.y + b.y + c.y + d.y) / 4;
    ctx.beginPath();
    ctx.moveTo(a.x + (cx - a.x) * 0.25, a.y + (cy - a.y) * 0.25);
    ctx.lineTo(b.x + (cx - b.x) * 0.25, b.y + (cy - b.y) * 0.25);
    ctx.lineTo(c.x + (cx - c.x) * 0.25, c.y + (cy - c.y) * 0.25);
    ctx.lineTo(d.x + (cx - d.x) * 0.25, d.y + (cy - d.y) * 0.25);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(95,107,115,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawWheel(part) {
    const p = part.pts[0];
    ctx.beginPath(); ctx.arc(p.x, p.y, WHEEL_R, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.wheel; ctx.fill();
    ctx.strokeStyle = PALETTE.wheelHub; ctx.lineWidth = 3; ctx.stroke();
    // Spokes turn with the roll.
    ctx.strokeStyle = PALETTE.wheelHub; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const a = part.angle + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (WHEEL_R - 5), p.y + Math.sin(a) * (WHEEL_R - 5));
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.wheelHub; ctx.fill();
  }

  function drawBalloon(part, constraints) {
    const p = part.pts[0];
    // String to whatever it is tethered to.
    for (const c of constraints) {
      if (c.dead) continue;
      const other = c.a === p ? c.b : c.b === p ? c.a : null;
      if (other && c.rope) {
        ctx.strokeStyle = PALETTE.rope; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y + BALLOON_R - 2); ctx.lineTo(other.x, other.y); ctx.stroke();
      }
    }
    ctx.beginPath(); ctx.arc(p.x, p.y, BALLOON_R, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.balloon; ctx.fill();
    ctx.strokeStyle = '#a11f31'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x - 8, p.y - 9, 7, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.balloonHi; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x - 6, p.y + BALLOON_R - 2);
    ctx.lineTo(p.x + 6, p.y + BALLOON_R - 2);
    ctx.lineTo(p.x, p.y + BALLOON_R + 7);
    ctx.closePath();
    ctx.fillStyle = '#a11f31'; ctx.fill();
  }

  function drawBall(part) {
    const p = part.pts[0];
    ctx.beginPath(); ctx.arc(p.x, p.y, BALL_R, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.ball; ctx.fill();
    ctx.strokeStyle = '#14171c'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x - 9, p.y - 10, 8, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.ballHi; ctx.fill();
  }

  function drawToolbar(state, tool, paused) {
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    TOOLS.forEach((t, i) => {
      const r = toolRect(i);
      const selected = tool === t.id;
      ctx.fillStyle = selected ? '#f2c94c' : 'rgba(16,28,48,0.88)';
      roundRect(r.x, r.y, r.w, r.h, 8); ctx.fill();
      ctx.strokeStyle = selected ? '#8a5a24' : PALETTE.panelEdge;
      ctx.lineWidth = 2;
      roundRect(r.x, r.y, r.w, r.h, 8); ctx.stroke();
      ctx.fillStyle = selected ? '#1a1a1a' : PALETTE.text;
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(t.label, r.x + 10, r.y + 20);
      ctx.fillStyle = selected ? '#4a3520' : PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText(`key ${t.key}`, r.x + 10, r.y + 38);
    });
    TOOLBAR_BUTTONS.forEach((b, i) => {
      const r = actionRect(i);
      let label = b.label;
      if (b.id === 'play') label = paused ? '▶ Play' : '❚❚ Pause';
      if (b.id === 'challenge') label = `★ ${state.challenge.name}`;
      ctx.fillStyle = 'rgba(16,28,48,0.88)';
      roundRect(r.x, r.y, r.w, r.h, 8); ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
      roundRect(r.x, r.y, r.w, r.h, 8); ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillText(label, r.x + 10, r.y + 20);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText(b.id === 'play' ? 'Space' : `key ${b.key}`, r.x + 10, r.y + 38);
    });
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawHud(state, screen, best) {
    const ch = state.challenge;
    ctx.fillStyle = 'rgba(16,28,48,0.88)';
    roundRect(12, FIELD.height - 52, 560, 40, 8); ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`SCORE ${state.score}`, 26, FIELD.height - 32);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`BEST ${best}`, 170, FIELD.height - 32);
    ctx.fillText(`PARTS ${state.parts.length}`, 280, FIELD.height - 32);
    const ball = state.testBall != null
      ? state.parts.find((p) => p.id === state.testBall) : null;
    const progress = state.won ? '★ DONE'
      : ch.id === 'tower' ? `TOWER ${Math.round(state.maxHeight)}/450`
      : ch.id === 'bridge' ? `BRIDGE ${Math.round(Math.max(0, (ball?.pts[0].x ?? 300) - 300))}/580`
      : `RACER ${Math.round(state.maxReach)}/520`;
    ctx.fillText(progress, 380, FIELD.height - 32);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(11,21,38,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Paused', FIELD.width / 2, FIELD.height / 2 - 10);
      ctx.font = `18px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Press P or Space to carry on building', FIELD.width / 2, FIELD.height / 2 + 28);
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(11,21,38,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 74px ${FONT}`;
    ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 190);
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = PALETTE.star;
    ctx.fillText('Build it. Break it. Build it better.', FIELD.width / 2, 236);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('A physics sandbox: snap beams, blocks, wheels and balloons into', FIELD.width / 2, 300);
    ctx.fillText('structures and vehicles, then smash them with the wrecking ball.', FIELD.width / 2, 326);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Click a tool above, drag to place • 1–7 switch tools • Space play/pause • R reset', FIELD.width / 2, 372);
    ctx.fillText('← → drive wheels • T test ball • C change challenge • click to start building', FIELD.width / 2, 398);
    ctx.fillStyle = '#101c30';
    roundRect(FIELD.width / 2 - 170, 428, 340, 52, 10); ctx.fill();
    ctx.fillStyle = PALETTE.star;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('CLICK TO START BUILDING', FIELD.width / 2, 455);
  }

  function drawWin(state) {
    ctx.fillStyle = 'rgba(11,21,38,0.5)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.good;
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillText('★ CHALLENGE COMPLETE ★', FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `22px ${FONT}`;
    ctx.fillText(`${state.challenge.name} done — score ${state.score} with ${state.parts.length} parts.`, FIELD.width / 2, 352);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText('Press C for the next challenge, or keep building in the sandbox.', FIELD.width / 2, 388);
  }

  function draw(state, screen, best, tool, paused, preview) {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.drawImage(sky, 0, 0);
    // Clouds drift with world time (deterministic: seeded positions, time-driven).
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + state.time * (6 + i * 2)) % 1500) - 120;
      const cy = 70 + i * 36;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 52, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy + 6, 36, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ground platforms and the pit.
    for (const s of SOLIDS) {
      if (s.y < 100) continue; // the left wall is invisible
      ctx.fillStyle = PALETTE.ground;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = PALETTE.groundTop;
      ctx.fillRect(s.x, s.y, s.w, 10);
      ctx.fillStyle = PALETTE.groundDeep;
      ctx.fillRect(s.x, s.y + 10, s.w, 4);
    }
    // The pit: dark hole between the platforms.
    ctx.fillStyle = PALETTE.pit;
    ctx.fillRect(GAP.x0, FIELD.groundY, GAP.x1 - GAP.x0, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.bad;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('THE PIT', (GAP.x0 + GAP.x1) / 2, FIELD.groundY + 44);
    // Tower challenge: the star line.
    if (state.challenge.id === 'tower') {
      const y = state.challenge.starY;
      ctx.strokeStyle = PALETTE.star;
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(520, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '28px sans-serif';
      ctx.fillText('★', 44, y);
      ctx.fillStyle = PALETTE.star;
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('STAR LINE — build above it', 66, y - 16);
    }
    // Flag for bridge / racer.
    if (state.challenge.flagX) {
      const fx = state.challenge.flagX;
      ctx.strokeStyle = '#5c3a16'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(fx, FIELD.groundY); ctx.lineTo(fx, FIELD.groundY - 84); ctx.stroke();
      ctx.fillStyle = PALETTE.flag;
      ctx.beginPath();
      ctx.moveTo(fx, FIELD.groundY - 84);
      ctx.lineTo(fx + 44, FIELD.groundY - 70);
      ctx.lineTo(fx, FIELD.groundY - 56);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.flag;
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(state.challenge.id === 'bridge' ? 'FINISH' : 'FLAG', fx - 12, FIELD.groundY - 100);
    }
    // Stressed (about-to-snap) joints glow red.
    const stressed = new Set();
    for (const c of state.constraints) {
      if (!c.dead && c.breakable && c.strain > c.breakStrain * 0.55) {
        stressed.add(c.a); stressed.add(c.b);
      }
    }
    // Parts.
    for (const part of state.parts) {
      if (part.dead) continue;
      if (part.kind === 'beam') {
        const hot = part.pts.some((p) => stressed.has(p));
        drawBeam(part.pts[0], part.pts[1], hot);
      } else if (part.kind === 'block') drawBlock(part);
      else if (part.kind === 'wheel') drawWheel(part);
      else if (part.kind === 'balloon') drawBalloon(part, state.constraints);
      else if (part.kind === 'ball') drawBall(part);
    }
    // Welds between parts: small rivets.
    ctx.fillStyle = '#3a2a18';
    for (const c of state.constraints) {
      if (c.dead || !c.breakable) continue;
      if (c.rope) continue;
      ctx.beginPath();
      ctx.arc((c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, c.strain > c.breakStrain * 0.55 ? 5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = c.strain > c.breakStrain * 0.55 ? PALETTE.stress : '#3a2a18';
      ctx.fill();
    }
    // Dust.
    ctx.fillStyle = PALETTE.dust;
    for (const d of state.dust) {
      ctx.globalAlpha = Math.max(0, 1 - d.age / d.life) * 0.7;
      ctx.beginPath(); ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Ghost preview while placing a beam.
    if (preview && preview.kind === 'beam') {
      ctx.strokeStyle = PALETTE.ghost;
      ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(preview.x1, preview.y1); ctx.lineTo(preview.x2, preview.y2); ctx.stroke();
      ctx.fillStyle = PALETTE.ghost;
      ctx.beginPath(); ctx.arc(preview.x1, preview.y1, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(preview.x2, preview.y2, 5, 0, Math.PI * 2); ctx.fill();
    }
    if (preview && preview.kind === 'point') {
      ctx.strokeStyle = PALETTE.ghost;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(preview.x, preview.y, preview.r, 0, Math.PI * 2); ctx.stroke();
    }
    drawToolbar(state, tool, paused);
    drawHud(state, screen, best);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_WIN) drawWin(state);
  }

  return { draw, resize };
}
