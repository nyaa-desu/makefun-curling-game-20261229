// Ivo Tarn, the Amber Otters skip: reads the house, simulates candidate shots
// with the real physics, and picks the best with a little human error.
import { HOUSE, clamp } from './config.js';
import { simulate, scoreEnd, houseDistance, inHouse } from './physics.js';

function evaluate(stones, team) {
  const scored = scoreEnd(stones);
  let value = 0;
  if (scored.team === team) value += 100 + scored.points * 34;
  else if (scored.team === 1 - team) value -= 100 + scored.points * 34;
  for (const s of stones) {
    if (s.removed) continue;
    const d = houseDistance(s);
    const near = clamp(1 - d / (HOUSE.r + 160), 0, 1);
    value += (s.team === team ? 1 : -1) * near * near * 26;
    // A guard sitting in front of the house is worth a little on its own.
    if (s.x > 640 && s.x < HOUSE.x - HOUSE.r && Math.abs(s.y - HOUSE.y) < 90)
      value += s.team === team ? 7 : -7;
  }
  return value;
}

export function chooseShot(stones, team, stonesLeft, rng) {
  const rand = rng || Math.random;
  const oppBest = stones.filter(s => s.team !== team && inHouse(s))
    .sort((a, b) => houseDistance(a) - houseDistance(b))[0];
  const candidates = [];
  // Draws to several spots in the house, both turns.
  for (const turn of [1, -1]) for (const dy of [-95, -45, 0, 45, 95])
    for (const w of [290, 303, 316]) candidates.push({ call: 'draw', aimY: HOUSE.y + dy - turn * 68, weight: w, turn });
  // Guards in front.
  for (const turn of [1, -1]) for (const dy of [-55, 0, 55])
    candidates.push({ call: 'guard', aimY: HOUSE.y + dy - turn * 40, weight: 262, turn });
  // Takeouts on the opponent's best stone, if there is one worth removing.
  if (oppBest) {
    for (const turn of [1, -1]) for (const w of [470, 540]) {
      const aimY = oppBest.y - turn * 26 * (w > 500 ? 0.5 : 1);
      candidates.push({ call: 'takeout', aimY, weight: w, turn });
    }
  }
  let best = null;
  for (const c of candidates) {
    const result = simulate(stones, team, c.aimY, c.weight, c.turn, null);
    let value = evaluate(result.stones, team);
    if (c.call === 'takeout' && oppBest && result.stones.every(s => s.removed || Math.hypot(s.x - oppBest.x, s.y - oppBest.y) > 30)) value += 18;
    if (stonesLeft <= 1 && c.call === 'guard') value -= 30; // last stone: never waste it short
    value += rand() * 6;
    if (!best || value > best.value) best = { ...c, value };
  }
  // Human-like error: Ivo is good, not perfect.
  best.aimY += (rand() - 0.5) * 15;
  best.weight += (rand() - 0.5) * 13;
  return best;
}

export function describeShot(call, teamName) {
  if (call === 'takeout') return `${teamName} calls the takeout — hit weight, no mercy`;
  if (call === 'guard') return `${teamName} lays a guard in front of the house`;
  return `${teamName} draws toward the button`;
}
