// All drawing: dusk sheet, house, stones, brush trail, scoreboard and meters.
import { W, H, SHEET, HOUSE, HACK, HOG_NEAR, HOG_FAR, BACK_LINE, STONE_R, TEAMS, CALLS, clamp, weightLabel } from './config.js';
import { houseDistance, inHouse } from './physics.js';

export const BUTTONS = {
  deliver: { x: 1086, y: 640, w: 158, h: 52, label: 'DELIVER ▸' },
  restart: { x: 918, y: 640, w: 150, h: 52, label: 'RESTART (R)' },
  play: { x: 500, y: 470, w: 280, h: 64, label: 'TAKE THE ICE' },
};

// Deterministic pebble speckle so the ice texture never flickers.
const PEBBLES = [];
{ let seed = 1234567; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 900; i++) PEBBLES.push({ x: SHEET.x0 + rnd() * (SHEET.x1 - SHEET.x0), y: SHEET.y0 + rnd() * (SHEET.y1 - SHEET.y0), r: 0.8 + rnd() * 1.9, a: 0.05 + rnd() * 0.16 }); }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function pine(ctx, x, y, s, colour) {
  ctx.fillStyle = colour;
  for (let i = 0; i < 3; i++) {
    const w = s * (1 - i * 0.24), yy = y - i * s * 0.42;
    ctx.beginPath(); ctx.moveTo(x - w / 2, yy); ctx.lineTo(x + w / 2, yy); ctx.lineTo(x, yy - s * 0.72); ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(x - 2, y, 4, s * 0.22);
}

function drawBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a2033'); sky.addColorStop(0.55, '#0d2f42'); sky.addColorStop(1, '#081826');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // Floodlight glows at the four corners of the sheet.
  for (const [gx, gy] of [[70, 60], [1210, 60], [70, 660], [1210, 660]]) {
    const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 330);
    g.addColorStop(0, 'rgba(255,190,90,0.34)'); g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g; ctx.fillRect(gx - 330, gy - 330, 660, 660);
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(gx, gy, 5, 0, 7); ctx.fill();
  }
  for (let i = 0; i < 26; i++) pine(ctx, 30 + i * 50 + (i % 3) * 9, 96, 30 + (i % 4) * 7, 'rgba(6,26,34,0.85)');
  for (let i = 0; i < 26; i++) pine(ctx, 44 + i * 50 + (i % 4) * 7, 690, 34 + (i % 3) * 8, 'rgba(5,22,30,0.9)');
}

function drawSheet(ctx) {
  const ice = ctx.createLinearGradient(SHEET.x0, SHEET.y0, SHEET.x1, SHEET.y1);
  ice.addColorStop(0, '#bfe9ec'); ice.addColorStop(0.45, '#8fd3da'); ice.addColorStop(1, '#c9f0ee');
  roundRect(ctx, SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0, 18);
  ctx.fillStyle = ice; ctx.fill();
  ctx.save(); roundRect(ctx, SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0, 18); ctx.clip();
  for (const p of PEBBLES) { ctx.fillStyle = `rgba(255,255,255,${p.a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  // Painted lines.
  ctx.strokeStyle = 'rgba(20,90,110,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.x0, SHEET.cy); ctx.lineTo(SHEET.x1, SHEET.cy); ctx.stroke();
  ctx.strokeStyle = 'rgba(196,60,44,0.85)'; ctx.lineWidth = 7;
  for (const hx of [HOG_NEAR, HOG_FAR]) { ctx.beginPath(); ctx.moveTo(hx, SHEET.y0 + 6); ctx.lineTo(hx, SHEET.y1 - 6); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(20,90,110,0.7)'; ctx.lineWidth = 4;
  for (const lx of [HOUSE.x, BACK_LINE]) { ctx.beginPath(); ctx.moveTo(lx, SHEET.y0 + 6); ctx.lineTo(lx, SHEET.y1 - 6); ctx.stroke(); }
  // Hack.
  ctx.fillStyle = '#274b5c'; roundRect(ctx, HACK.x - 34, HACK.y - 26, 16, 52, 5); ctx.fill();
  ctx.fillStyle = '#12303f'; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HACK', HACK.x - 26, HACK.y + 52);
  ctx.fillText('HOG LINE', HOG_FAR, SHEET.y0 + 26);
  ctx.fillText('BACK LINE', BACK_LINE - 4, SHEET.y1 - 14);
  drawHouse(ctx);
  ctx.restore();
  roundRect(ctx, SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0, 18);
  ctx.strokeStyle = 'rgba(255,205,120,0.65)'; ctx.lineWidth = 3; ctx.stroke();
}

function drawHouse(ctx) {
  const rings = [
    [HOUSE.r, '#1c6ea8'], [HOUSE.r * 0.72, '#f4ecd8'], [HOUSE.r * 0.44, '#c93b2e'], [HOUSE.r * 0.17, '#f7f2df'],
  ];
  for (const [r, colour] of rings) {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 7); ctx.fillStyle = colour; ctx.fill();
    ctx.strokeStyle = 'rgba(10,40,60,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.fillStyle = '#8a2a20'; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 5, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(18,48,63,0.85)'; ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('THE HOUSE', HOUSE.x, HOUSE.y - HOUSE.r - 12);
}

export function drawStone(ctx, s, highlight) {
  const team = TEAMS[s.team];
  ctx.save(); ctx.translate(s.x, s.y);
  ctx.fillStyle = 'rgba(10,40,55,0.30)'; ctx.beginPath(); ctx.ellipse(4, 6, STONE_R, STONE_R * 0.82, 0, 0, 7); ctx.fill();
  const body = ctx.createRadialGradient(-7, -8, 3, 0, 0, STONE_R + 2);
  body.addColorStop(0, '#e8edf0'); body.addColorStop(0.6, '#9fb2ba'); body.addColorStop(1, '#5d737e');
  ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, 7); ctx.fillStyle = body; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = team.dark; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, STONE_R * 0.66, 0, 7); ctx.fillStyle = '#d7dee2'; ctx.fill();
  ctx.rotate(s.spin);
  ctx.fillStyle = team.main; roundRect(ctx, -13, -5, 26, 10, 5); ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = team.light; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 7); ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 7, 0, 7);
    ctx.strokeStyle = 'rgba(255,214,90,0.95)'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawBrushTrail(ctx, trail) {
  for (const t of trail) {
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.angle || 0);
    ctx.fillStyle = `rgba(255,255,255,${0.10 + t.a * 0.22})`;
    roundRect(ctx, -16, -13, 32, 26, 9); ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${0.16 + t.a * 0.3})`; ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-15, i * 5); ctx.lineTo(15, i * 5); ctx.stroke(); }
    ctx.restore();
  }
}

function drawBrushes(ctx, G, time) {
  const s = G.delivered;
  if (!s || s.removed || G.phase !== 'slide') return;
  const sp = Math.hypot(s.vx, s.vy); if (sp < 8) return;
  const ux = s.vx / sp, uy = s.vy / sp;
  const wiggle = G.sweepPower > 0.05 ? Math.sin(time * 34) * 13 * G.sweepPower : 0;
  const names = ['Pell', 'Juno'];
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const bx = s.x + ux * (STONE_R + 20) - uy * (side * 15 + wiggle);
    const by = s.y + uy * (STONE_R + 20) + ux * (side * 15 + wiggle);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux));
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-44, side * 30); ctx.stroke();
    ctx.fillStyle = G.sweepPower > 0.05 ? '#ffd166' : '#c98f3d';
    roundRect(ctx, -7, -17, 14, 34, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,10,0.8)'; ctx.lineWidth = 1.5;
    for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(7, k * 4.4); ctx.lineTo(15, k * 4.4); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = 'rgba(10,40,55,0.9)'; ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(names[i], bx, by - 26);
  }
  if (G.sweepPower > 0.05) {
    ctx.fillStyle = 'rgba(255,209,102,0.95)'; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SWEEP! HARD!', s.x, s.y - 52);
  }
}

function panel(ctx, x, y, w, h, fill) {
  roundRect(ctx, x, y, w, h, 12); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
}
function hammerIcon(ctx, x, y, colour) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-3, -2, 6, 24);
  ctx.fillStyle = colour; roundRect(ctx, -13, -14, 26, 13, 3); ctx.fill();
  ctx.restore();
}

function drawScoreboard(ctx, G) {
  panel(ctx, 28, 10, 1224, 70, 'rgba(7,28,42,0.92)');
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd98a';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('KESTREL RINK CURLING', 46, 42);
  ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#a8d8de';
  ctx.fillText('floodlit sheet · dusk · Mara Venn vs Ivo Tarn', 46, 64);
  // End + hammer
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(G.extraEnd ? 'EXTRA END' : `END ${Math.min(G.end, 4)} / 4`, 512, 42);
  hammerIcon(ctx, 448, 58, TEAMS[G.hammer].main);
  ctx.font = '700 15px system-ui, sans-serif'; ctx.fillStyle = TEAMS[G.hammer].light;
  ctx.fillText(`HAMMER: ${TEAMS[G.hammer].skip.toUpperCase()}`, 540, 64);
  // Score
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].main; ctx.textAlign = 'right'; ctx.fillText(`MARA ${G.totals[0]}`, 838, 48);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText('—', 862, 48);
  ctx.fillStyle = TEAMS[1].main; ctx.textAlign = 'left'; ctx.fillText(`${G.totals[1]} IVO`, 886, 48);
  ctx.font = '600 13px system-ui, sans-serif'; ctx.fillStyle = '#a8d8de'; ctx.textAlign = 'center';
  const per = G.scores.map((s, i) => `E${i + 1} ${s[0]}–${s[1]}`).join('   ');
  ctx.fillText(per || 'no ends scored yet', 862, 68);
  // Stones remaining pips
  for (let t = 0; t < 2; t++) {
    const left = 8 - G.thrown[t];
    ctx.textAlign = 'left'; ctx.font = '700 12px system-ui, sans-serif'; ctx.fillStyle = TEAMS[t].light;
    ctx.fillText(TEAMS[t].short, 1086, 34 + t * 26);
    for (let i = 0; i < 8; i++) {
      ctx.beginPath(); ctx.arc(1136 + i * 15, 30 + t * 26, 6, 0, 7);
      ctx.fillStyle = i < left ? TEAMS[t].main : 'rgba(255,255,255,0.16)'; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
}

function meter(ctx, x, y, w, label, frac, colour, valueText) {
  ctx.textAlign = 'left'; ctx.font = '800 13px system-ui, sans-serif'; ctx.fillStyle = '#cfeef2';
  ctx.fillText(label, x, y - 5);
  roundRect(ctx, x, y, w, 15, 7); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  roundRect(ctx, x, y, Math.max(10, w * clamp(frac, 0, 1)), 15, 7); ctx.fillStyle = colour; ctx.fill();
  ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(valueText, x + w + 9, y + 12);
}

function drawControls(ctx, G) {
  panel(ctx, 28, 636, 1224, 72, 'rgba(7,28,42,0.92)');
  const call = CALLS.find(c => c.id === G.call) || CALLS[0];
  ctx.textAlign = 'left'; ctx.font = '900 17px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  const who = G.phase === 'aim' ? 'YOUR SHOT' : G.phase === 'slide' ? (G.deliveredTeam === 0 ? 'MARA SLIDING' : 'IVO SLIDING') : 'KESTREL RINK';
  ctx.fillText(`${who} · CALL: ${call.label}`, 46, 660);
  ctx.font = '600 13px system-ui, sans-serif'; ctx.fillStyle = '#a8d8de';
  ctx.fillText(G.phase === 'slide' ? 'HOLD mouse + wiggle, or hold S, to sweep'
    : 'mouse aim · wheel weight · A/D curl · SPACE deliver', 46, 682);
  meter(ctx, 486, 654, 140, 'WEIGHT', (G.weight - 180) / 420, '#ffb02e', `${Math.round(G.weight)} ${weightLabel(G.weight)}`);
  meter(ctx, 486, 686, 140, 'SWEEP', G.sweepPower, '#19c2b8', G.sweepPower > 0.05 ? 'HARD!' : 'ready');
  // Curl turn indicator
  ctx.font = '800 13px system-ui, sans-serif'; ctx.fillStyle = '#cfeef2'; ctx.textAlign = 'left';
  ctx.fillText('CURL', 790, 656);
  ctx.font = '900 24px system-ui, sans-serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText(G.turn > 0 ? '↷ in-turn' : '↶ out-turn', 790, 684);
  for (const key of ['restart', 'deliver']) {
    const b = BUTTONS[key];
    const active = key === 'restart' || G.phase === 'aim';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = active ? (key === 'deliver' ? '#c93b2e' : '#175d72') : 'rgba(255,255,255,0.12)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 33);
  }
}

function drawAim(ctx, G, time) {
  if (G.phase !== 'aim' || !G.previewPath || G.previewPath.length < 2) return;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  G.previewPath.forEach((p, i) => {
    ctx.beginPath(); ctx.arc(p.x, p.y, i % 3 === 0 ? 5 : 3.2, 0, 7);
    ctx.fillStyle = `rgba(20,70,95,${0.75 - i / G.previewPath.length * 0.4})`; ctx.fill();
  });
  const end = G.previewPath[G.previewPath.length - 1];
  ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, 7);
  ctx.strokeStyle = 'rgba(201,59,46,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.stroke(); ctx.setLineDash([]);
  // Stone waiting at the hack + curl arrow
  drawStone(ctx, { team: 0, x: 150, y: 360, spin: time * G.turn * 1.4 }, true);
  ctx.strokeStyle = '#c93b2e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(150, 360, 38, G.turn > 0 ? -0.4 : Math.PI + 0.4, G.turn > 0 ? 1.5 : Math.PI - 1.5, G.turn < 0); ctx.stroke();
  ctx.fillStyle = '#12303f'; ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(G.turn > 0 ? 'curls this way ↷' : 'curls this way ↶', 150, 440);
}

function drawLog(ctx, G) {
  const lines = G.log.slice(-3);
  if (!lines.length) return;
  panel(ctx, 44, 104, 430, 26 + lines.length * 21, 'rgba(7,28,42,0.78)');
  ctx.textAlign = 'left'; ctx.font = '600 14.5px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#ffffff' : '#9fc6cd';
    ctx.fillText(line, 58, 128 + i * 21);
  });
}

function drawOverlay(ctx, G) {
  if (G.phase === 'title') {
    ctx.fillStyle = 'rgba(5,20,32,0.62)'; ctx.fillRect(0, 80, W, 556);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd98a'; ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText('KESTREL RINK CURLING', W / 2, 250);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('4 ends · 64 stones · you skip Mara Venn against Ivo Tarn', W / 2, 292);
    ctx.font = '600 18px system-ui, sans-serif'; ctx.fillStyle = '#cfeef2';
    ctx.fillText('Aim with the mouse, set weight and curl, then sweep Pell & Juno hard to bend the line.', W / 2, 330);
    ctx.fillText('Closest stone scores. Hammer throws last. Tied after 4? Extra end decides it.', W / 2, 358);
    const b = BUTTONS.play;
    roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fillStyle = '#c93b2e'; ctx.fill();
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 41);
  }
  if (G.phase === 'match-over') {
    panel(ctx, 215, 150, 630, 330, 'rgba(7,28,42,0.94)');
    const cx = 530;
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd98a'; ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText(G.winner === 0 ? 'MARA VENN WINS THE RINK!' : G.winner === 1 ? 'IVO TARN TAKES THE RINK' : 'HONOURS EVEN', cx, 212);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(`TEAL KESTRELS ${G.totals[0]} — ${G.totals[1]} AMBER OTTERS`, cx, 256);
    ctx.font = '700 19px system-ui, sans-serif'; ctx.fillStyle = '#cfeef2';
    G.scores.forEach((s, i) => ctx.fillText(`End ${i + 1}:   Mara ${s[0]}  ·  Ivo ${s[1]}${s[0] === 0 && s[1] === 0 ? '  (blank)' : ''}`, cx, 300 + i * 30));
    ctx.fillStyle = '#ffd98a'; ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('Press R or RESTART for another match under the floodlights', cx, 452);
  }
  if (G.paused) {
    ctx.fillStyle = 'rgba(5,20,32,0.55)'; ctx.fillRect(0, 80, W, 556);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText('PAUSED — press P', W / 2, 380);
  }
  if (G.banner && G.bannerUntil > performance.now()) {
    ctx.textAlign = 'center'; ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(7,28,42,0.82)';
    const w = ctx.measureText(G.banner).width + 56;
    roundRect(ctx, W / 2 - w / 2, 96, w, 52, 14); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.fillText(G.banner, W / 2, 132);
  }
}

export function draw(ctx, G, time) {
  drawBackdrop(ctx, time);
  drawSheet(ctx);
  drawBrushTrail(ctx, G.brushTrail);
  drawAim(ctx, G, time);
  const counting = new Set(G.counting || []);
  const sorted = [...G.stones].filter(s => !s.removed).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, s, counting.has(s));
  drawBrushes(ctx, G, time);
  // Shot call tag near the house
  if (G.phase === 'aim' || G.phase === 'slide') {
    const call = CALLS.find(c => c.id === G.call);
    if (call) {
      panel(ctx, 916, 104, 232, 44, 'rgba(7,28,42,0.82)');
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffd98a'; ctx.font = '900 17px system-ui, sans-serif';
      ctx.fillText(`CALL: ${call.label}`, 1032, 124);
      ctx.font = '600 12.5px system-ui, sans-serif'; ctx.fillStyle = '#cfeef2';
      ctx.fillText(call.hint, 1032, 142);
    }
  }
  drawLog(ctx, G);
  drawScoreboard(ctx, G);
  drawControls(ctx, G);
  drawOverlay(ctx, G);
}
export { inHouse, houseDistance };
