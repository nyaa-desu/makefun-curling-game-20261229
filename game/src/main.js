// Kestrel Rink Curling — match flow: ends, hammer, alternating delivery, AI turns,
// sweeping, real scoring, extra end, and deterministic screenshot scenes.
import { HOUSE, TEAMS, clamp } from './config.js';
import { makeStone, stepStones, anyMoving, applyRestRules, scoreEnd, simulate, speedOf, inHouse, houseDistance } from './physics.js';
import { chooseShot, describeShot } from './ai.js';
import { draw } from './render.js';
import { bindInput } from './input.js';
import * as sound from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280; canvas.height = 720;
const status = document.getElementById('status');

const G = {
  stones: [], end: 1, extraEnd: false, hammer: 1, scores: [], totals: [0, 0],
  thrown: [0, 0], phase: 'title', aimY: 300, weight: 306, turn: 1, call: 'draw',
  log: [], brushTrail: [], sweepPower: 0, sweepInput: 0, mouseDown: false, keySweep: false,
  delivered: null, deliveredTeam: 0, previewPath: [], counting: [], winner: -1,
  paused: false, banner: '', bannerUntil: 0, timer: 0, aiShot: null, trailMark: null,
};

function log(line) { G.log.push(line); if (G.log.length > 8) G.log.shift(); if (status) status.textContent = line; }
function banner(text, ms = 2600) { G.banner = text; G.bannerUntil = performance.now() + ms; }
function thrower() {
  const total = G.thrown[0] + G.thrown[1];
  return total % 2 === 0 ? 1 - G.hammer : G.hammer;
}
function refreshPreview() {
  if (G.phase !== 'aim') return;
  G.previewPath = simulate(G.stones, 0, G.aimY, G.weight, G.turn, null).path;
}
function updateCounting() { G.counting = scoreEnd(G.stones).counting; }

function startEnd() {
  G.stones = []; G.thrown = [0, 0]; G.brushTrail = []; G.delivered = null; G.counting = [];
  G.call = 'draw'; G.weight = 306; G.turn = 1; G.aimY = 300;
  banner(G.extraEnd ? 'EXTRA END — winner takes the rink' : `END ${G.end} — ${TEAMS[G.hammer].skip} holds the hammer`);
  log(`End ${G.extraEnd ? 'extra' : G.end}: ${TEAMS[1 - G.hammer].skip} throws first, ${TEAMS[G.hammer].skip} has hammer.`);
  nextTurn();
}
function startMatch() {
  G.end = 1; G.extraEnd = false; G.hammer = 1; G.scores = []; G.totals = [0, 0]; G.winner = -1; G.log = [];
  log('Mara Venn (you) vs Ivo Tarn under the Kestrel floodlights.');
  startEnd();
}
function nextTurn() {
  if (G.thrown[0] >= 8 && G.thrown[1] >= 8) return finishEnd();
  const team = thrower();
  if (team === 0) { G.phase = 'aim'; refreshPreview(); }
  else {
    G.phase = 'ai-wait'; G.timer = 0.9;
    G.aiShot = chooseShot(G.stones, 1, 8 - G.thrown[1]);
    G.call = G.aiShot.call; G.turn = G.aiShot.turn; G.weight = Math.round(G.aiShot.weight);
    log(describeShot(G.aiShot.call, 'Ivo Tarn'));
  }
}
function release(team, aimY, weight, turn, call) {
  const stone = makeStone(team, 150, 360);
  const ang = Math.atan2(aimY - 360, HOUSE.x - 150);
  stone.vx = Math.cos(ang) * weight; stone.vy = Math.sin(ang) * weight;
  stone.turn = turn; stone.moving = true; stone.spin = 0.6;
  G.stones.push(stone);
  G.delivered = stone; G.deliveredTeam = team; G.call = call;
  G.thrown[team]++; G.phase = 'slide'; G.sweepInput = 0; G.sweepPower = 0; G.trailMark = null;
  sound.release();
}
function deliver() { if (G.phase === 'aim') release(0, G.aimY, G.weight, G.turn, G.call); }

function judgeCall(stone, call) {
  if (call === 'draw') return inHouse(stone) ? 'draw made — sitting in the house' : 'draw missed the house';
  if (call === 'guard') return (!stone.removed && stone.x < HOUSE.x - HOUSE.r && stone.x > 600) ? 'guard laid in front' : 'guard did not hold';
  return stone.touched ? 'takeout connected' : 'takeout whiffed past';
}
function settleShot() {
  const stone = G.delivered;
  const notes = applyRestRules(G.stones, stone);
  const skip = TEAMS[G.deliveredTeam].skip;
  if (notes.length) log(`${skip}: ${notes[0]}.`);
  else log(`${skip}: ${judgeCall(stone, G.call)}.`);
  const scored = scoreEnd(G.stones);
  if (scored.team >= 0) log(`Shot stone: ${TEAMS[scored.team].skip}, counting ${scored.points}.`);
  updateCounting();
  G.delivered = null; G.sweepPower = 0; sound.setRumble(0);
  G.phase = 'between'; G.timer = 0.85;
}
function finishEnd() {
  const scored = scoreEnd(G.stones);
  const row = [0, 0];
  if (scored.team >= 0) { row[scored.team] = scored.points; G.totals[scored.team] += scored.points; }
  G.scores.push(row); G.counting = scored.counting;
  sound.bell();
  if (scored.team < 0) log('Blank end — hammer stays where it is.');
  else {
    log(`${TEAMS[scored.team].skip} scores ${scored.points} in end ${G.extraEnd ? 'extra' : G.end}.`);
    G.hammer = 1 - scored.team;
  }
  banner(scored.team < 0 ? 'BLANK END' : `${TEAMS[scored.team].skip.toUpperCase()} +${scored.points}`, 3000);
  G.phase = 'end-over'; G.timer = 3.0;
}
function afterEnd() {
  if (G.extraEnd || G.end >= 4) {
    if (G.totals[0] === G.totals[1] && !G.extraEnd) {
      G.extraEnd = true; log('Tied after four ends — extra end, hammer decides.'); startEnd(); return;
    }
    G.phase = 'match-over';
    G.winner = G.totals[0] > G.totals[1] ? 0 : G.totals[1] > G.totals[0] ? 1 : -1;
    if (G.winner === 0) sound.cheer();
    log(G.winner >= 0 ? `${TEAMS[G.winner].skip} wins ${G.totals[0]}–${G.totals[1]}.` : 'Honours even at Kestrel Rink.');
    return;
  }
  G.end++; startEnd();
}

function sweepTarget(dt) {
  if (G.phase !== 'slide' || !G.delivered) return 0;
  if (G.deliveredTeam === 1) {
    // Ivo's sweepers work a draw that is dying short of the house.
    const s = G.delivered, sp = speedOf(s);
    return (G.call !== 'takeout' && s.x > 380 && s.x < 940 && sp < 215 && sp > 30) ? 0.8 : 0;
  }
  if (G.keySweep) G.sweepInput = clamp(G.sweepInput + dt * 2.4, 0, 1.3);
  G.sweepInput = Math.max(0, G.sweepInput - dt * 1.15);
  const base = G.mouseDown ? 0.38 : 0;
  return clamp(base + G.sweepInput, 0, 1);
}

function addTrailPoint() {
  const s = G.delivered;
  if (!s || G.sweepPower < 0.18) return;
  const sp = speedOf(s); if (sp < 20) return;
  const x = s.x + s.vx / sp * 34, y = s.y + s.vy / sp * 34;
  if (G.trailMark && Math.hypot(x - G.trailMark.x, y - G.trailMark.y) < 30) return;
  G.trailMark = { x, y };
  G.brushTrail.push({ x, y, angle: Math.atan2(s.vy, s.vx), a: G.sweepPower });
  if (G.brushTrail.length > 90) G.brushTrail.shift();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!G.paused && !G.frozen) {
    if (G.phase === 'ai-wait') {
      G.timer -= dt;
      if (G.timer <= 0 && G.aiShot) release(1, G.aiShot.aimY, G.aiShot.weight, G.aiShot.turn, G.aiShot.call);
    } else if (G.phase === 'between') {
      G.timer -= dt; if (G.timer <= 0) nextTurn();
    } else if (G.phase === 'end-over') {
      G.timer -= dt; if (G.timer <= 0) afterEnd();
    } else if (G.phase === 'slide') {
      const target = sweepTarget(dt);
      G.sweepPower += (target - G.sweepPower) * Math.min(1, dt * 7);
      if (G.sweepPower > 0.25 && Math.random() < dt * 5) sound.swish(G.sweepPower);
      const events = [];
      stepStones(G.stones, dt / 2, G.delivered, G.sweepPower, events);
      stepStones(G.stones, dt / 2, G.delivered, G.sweepPower, events);
      for (const ev of events) if (ev.strength > 25) sound.clack(ev.strength);
      addTrailPoint();
      if (G.delivered) sound.setRumble(speedOf(G.delivered) / 900);
      if (!anyMoving(G.stones)) settleShot();
    }
  }
  draw(ctx, G, now / 1000);
  requestAnimationFrame(frame);
}

// ---- Deterministic screenshot scenes (real game state, rendered by the game) ----
function place(team, x, y, spin) { const s = makeStone(team, x, y); s.spin = spin; s.touched = true; G.stones.push(s); return s; }
function trailAlong(points, power) {
  for (const [x, y] of points) G.brushTrail.push({ x, y, angle: 0.06, a: power });
}
function sceneCover() {
  G.end = 4; G.hammer = 0; G.scores = [[2, 0], [0, 3], [3, 1]]; G.totals = [5, 4];
  G.thrown = [8, 8]; G.call = 'draw'; G.turn = 1; G.weight = 308;
  place(1, 1006, 332, 0.4); place(0, 1064, 386, 1.2); place(1, 1096, 318, 2.1);
  place(0, 968, 408, 2.8); place(1, 1038, 438, 0.9); place(0, 1128, 404, 1.7);
  place(1, 918, 300, 0.2); place(0, 884, 448, 2.4); place(1, 1160, 330, 1.1);
  place(0, 815, 200, 0.7); place(1, 742, 478, 1.9);
  const shot = place(0, 700, 326, 0.5);
  shot.vx = 205; shot.vy = 34; shot.turn = 1; shot.moving = true;
  G.delivered = shot; G.deliveredTeam = 0; G.phase = 'slide'; G.sweepPower = 0.96; G.frozen = true;
  trailAlong([[330, 352], [400, 350], [470, 346], [540, 340], [610, 332], [672, 326], [724, 320]], 0.95);
  G.log = ['End 4: Ivo Tarn sits shot, Mara Venn has hammer.', 'Mara calls the draw — Pell & Juno on the brushes.', 'SWEEP! The line is bending toward the button…'];
  updateCounting();
}
function sceneAim() {
  G.end = 2; G.hammer = 1; G.scores = [[2, 0]]; G.totals = [2, 0];
  G.thrown = [3, 3]; G.call = 'draw'; G.turn = -1; G.weight = 307; G.aimY = 402;
  place(1, 1062, 296, 0.4); place(0, 1082, 398, 1.3); place(1, 1120, 330, 2.0);
  place(0, 940, 452, 2.6); place(1, 852, 286, 0.8); place(0, 770, 470, 1.6);
  G.phase = 'aim'; G.frozen = true;
  trailAlong([[420, 366], [500, 372], [580, 380], [660, 392]], 0.55);
  G.log = ['End 2: Mara leads 2–0, Ivo holds hammer.', 'Out-turn draw called — dotted line is the unswept path.', 'Sweep after release to stretch it past the guard.'];
  refreshPreview(); updateCounting();
}
function sceneTakeout() {
  G.end = 3; G.hammer = 0; G.scores = [[2, 0], [0, 2]]; G.totals = [2, 2];
  G.thrown = [6, 6]; G.call = 'takeout'; G.turn = 1; G.weight = 528;
  place(1, 962, 352, 0.4); place(1, 1030, 402, 1.1); place(0, 1092, 330, 2.2);
  place(0, 1002, 452, 2.9); place(1, 1146, 414, 0.6); place(0, 896, 470, 1.8);
  place(1, 798, 200, 1.4); place(0, 760, 500, 0.3);
  const shot = place(0, 884, 330, 0.5);
  shot.vx = 430; shot.vy = 26; shot.turn = 1; shot.moving = true;
  G.delivered = shot; G.deliveredTeam = 0; G.phase = 'slide'; G.sweepPower = 0.62; G.frozen = true;
  trailAlong([[360, 356], [450, 352], [545, 346], [640, 340], [735, 334], [822, 330]], 0.7);
  G.log = ['End 3, tied 2–2: Ivo sits shot on the button.', 'Mara calls TAKEOUT — peel weight, straight at it.', 'Granite on granite: watch the amber stone leave.'];
  updateCounting();
}
function sceneFinal() {
  G.end = 4; G.hammer = 0; G.scores = [[2, 0], [0, 3], [3, 1], [1, 0]]; G.totals = [6, 4];
  G.thrown = [8, 8]; G.call = 'draw'; G.winner = 0; G.phase = 'match-over'; G.frozen = true;
  place(0, 1024, 352, 0.4); place(1, 1078, 398, 1.2); place(0, 968, 412, 2.0);
  place(1, 1124, 322, 0.8); place(0, 1106, 446, 1.6); place(1, 930, 300, 2.5);
  trailAlong([[430, 354], [540, 350], [650, 344], [760, 338], [860, 344]], 0.6);
  G.log = ['Final end: Mara draws shot stone with hammer.', 'Teal Kestrels win 6–4 under the floodlights.'];
  updateCounting();
}

const scene = new URLSearchParams(location.search).get('scene');
if (scene === 'cover') sceneCover();
else if (scene === 'aim') sceneAim();
else if (scene === 'takeout') sceneTakeout();
else if (scene === 'final') sceneFinal();

bindInput(canvas, G, {
  deliver, startMatch, refreshPreview,
  restart: () => { G.frozen = false; startMatch(); },
  toggleMute: () => { sound.setMuted(!sound.isMuted()); log(sound.isMuted() ? 'Sound off.' : 'Sound on.'); },
});
requestAnimationFrame(frame);
