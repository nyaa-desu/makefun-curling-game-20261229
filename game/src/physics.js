// Stone physics: friction, curl that grows as a stone slows, sweeping, collisions, scoring.
import { HOUSE, SHEET, STONE_R, HOG_FAR, BACK_LINE, clamp } from './config.js';

export const FRICTION = 52;          // px/s^2 on unswept pebbled ice
export const SWEPT_FRICTION = 42;    // sweeping warms the pebble: a stone stretches ~20% farther
export const REST_SPEED = 4;

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, turn: 1, spin: Math.random() * 6.28, moving: false, removed: false, touched: false, swept: 0 };
}
export function cloneStones(stones) { return stones.map(s => ({ ...s })); }
export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every moving stone by dt seconds. sweepPower 0..1 applies to the delivered stone.
// Returns collision events [{a,b,strength}] so the caller can play clacks and log hits.
export function stepStones(stones, dt, delivered, sweepPower, events) {
  for (const s of stones) {
    if (s.removed || !s.moving) continue;
    const sp = speedOf(s);
    if (sp <= REST_SPEED) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const swept = s === delivered && sweepPower > 0.05;
    const friction = swept ? FRICTION - (FRICTION - SWEPT_FRICTION) * sweepPower : FRICTION;
    // Curl: lateral acceleration, weak at release, strong late — sweeping straightens it.
    let curl = 13.5 * clamp(1 - sp / 640, 0.08, 1);
    if (swept) curl *= 1 - 0.72 * sweepPower;
    const ux = s.vx / sp, uy = s.vy / sp;
    const px = -uy, py = ux; // perpendicular; turn +1 curls toward +y side of travel
    s.vx += (px * curl * s.turn - ux * friction) * dt;
    s.vy += (py * curl * s.turn - uy * friction) * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.spin += s.turn * dt * (2.2 + sp / 90);
    if (swept) s.swept += dt;
    if (s.y < SHEET.y0 + STONE_R * 0.4 || s.y > SHEET.y1 - STONE_R * 0.4 || s.x > BACK_LINE + STONE_R) {
      if (s.x > BACK_LINE + STONE_R || s.y < SHEET.y0 || s.y > SHEET.y1) s.removed = true;
    }
  }
  collide(stones, events);
}

function collide(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i]; if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j]; if (b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, overlap = min - d;
      a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
      b.x += nx * overlap / 2; b.y += ny * overlap / 2;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along < 0) {
        // Equal-mass elastic exchange along the line of centres.
        a.vx += along * nx; a.vy += along * ny;
        b.vx -= along * nx; b.vy -= along * ny;
        a.touched = b.touched = true;
        a.moving = speedOf(a) > REST_SPEED; b.moving = speedOf(b) > REST_SPEED;
        if (events) events.push({ a, b, strength: Math.abs(along) });
      }
    }
  }
}

export function anyMoving(stones) { return stones.some(s => !s.removed && s.moving); }

// Hog-line and back-line housekeeping once everything rests.
export function applyRestRules(stones, delivered) {
  const notes = [];
  for (const s of stones) {
    if (s.removed) continue;
    if (s.x - STONE_R > BACK_LINE) { s.removed = true; notes.push('through the back line'); }
    if (s.y < SHEET.y0 + 2 || s.y > SHEET.y1 - 2) { s.removed = true; notes.push('out the side'); }
  }
  if (delivered && !delivered.removed && !delivered.touched && delivered.x + STONE_R < HOG_FAR) {
    delivered.removed = true; notes.push('hogged — never crossed the far hog line');
  }
  return notes;
}

export function inHouse(s) { return !s.removed && Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) <= HOUSE.r + STONE_R; }
export function houseDistance(s) { return Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y); }

// Real curling scoring: closest stone's team scores one per stone nearer than the
// opponent's best. Returns {team:-1|0|1, points, counting:[stones]}.
export function scoreEnd(stones) {
  const live = stones.filter(inHouse).sort((a, b) => houseDistance(a) - houseDistance(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const team = live[0].team;
  const counting = [];
  for (const s of live) { if (s.team !== team) break; counting.push(s); }
  return { team, points: counting.length, counting };
}

// Simulate a candidate delivery on cloned stones; used by the AI and the aim preview.
export function simulate(stones, team, aimY, weight, turn, sweepPlan) {
  const sim = cloneStones(stones);
  const shot = makeStone(team, 150, 360);
  const ang = Math.atan2(aimY - 360, HOUSE.x - 150);
  shot.vx = Math.cos(ang) * weight; shot.vy = Math.sin(ang) * weight;
  shot.turn = turn; shot.moving = true;
  sim.push(shot);
  const path = [];
  let t = 0;
  while (anyMoving(sim) && t < 30) {
    const sweep = sweepPlan ? sweepPlan(shot, t) : 0;
    stepStones(sim, 1 / 60, shot, sweep, null);
    t += 1 / 60;
    if (path.length === 0 || Math.hypot(shot.x - path[path.length - 1].x, shot.y - path[path.length - 1].y) > 26)
      path.push({ x: shot.x, y: shot.y });
    if (shot.removed) break;
  }
  applyRestRules(sim, shot);
  return { stones: sim, shot, path, seconds: t };
}
