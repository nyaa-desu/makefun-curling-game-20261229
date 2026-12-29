// Kestrel Rink Curling — shared constants for the sheet, teams and shot calls.
export const W = 1280, H = 720;
export const SHEET = { x0: 36, x1: 1244, y0: 92, y1: 628, cy: 360 };
export const HOUSE = { x: 1032, y: 360, r: 168 };
export const HACK = { x: 128, y: 360 };
export const HOG_NEAR = 330, HOG_FAR = 705, BACK_LINE = 1206, TEE_X = HOUSE.x;
export const STONE_R = 21;
export const ENDS = 4, STONES_PER_END = 8;
export const TEAMS = [
  { id: 0, name: 'Teal Kestrels', skip: 'Mara Venn', short: 'MARA', main: '#19c2b8', dark: '#0b6e6a', light: '#b8fff6' },
  { id: 1, name: 'Amber Otters', skip: 'Ivo Tarn', short: 'IVO', main: '#ffb02e', dark: '#9a5b08', light: '#ffe9bd' },
];
export const CALLS = [
  { id: 'draw', label: 'DRAW', hint: 'finish in the house' },
  { id: 'guard', label: 'GUARD', hint: 'stop short, shield the house' },
  { id: 'takeout', label: 'TAKEOUT', hint: 'remove an amber stone' },
];
export const SWEEPERS = ['Pell', 'Juno'];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function weightLabel(weight) {
  if (weight < 270) return 'guard weight';
  if (weight < 345) return 'draw weight';
  if (weight < 430) return 'firm draw';
  if (weight < 520) return 'hit weight';
  return 'peel weight';
}
