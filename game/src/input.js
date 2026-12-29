// Mouse and keyboard: aim, weight, curl turn, shot call, sweeping, pause/mute/restart.
import { W, H, clamp } from './config.js';
import { BUTTONS } from './render.js';
import { initAudio } from './audio.js';

export function bindInput(canvas, G, actions) {
  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  };
  const inButton = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  let lastMouse = null;

  canvas.addEventListener('pointermove', (e) => {
    const p = toGame(e);
    if (G.phase === 'aim') { G.aimY = clamp(p.y, 130, 590); actions.refreshPreview(); }
    if (G.phase === 'slide' && G.mouseDown && lastMouse) {
      // Side-to-side wiggle is sweeping effort.
      G.sweepInput = clamp(G.sweepInput + Math.abs(p.y - lastMouse.y) / 26 + Math.abs(p.x - lastMouse.x) / 60, 0, 1.4);
    }
    lastMouse = p;
  });
  canvas.addEventListener('pointerdown', (e) => {
    initAudio();
    const p = toGame(e); G.mouseDown = true;
    if (G.phase === 'title' && inButton(p, BUTTONS.play)) actions.startMatch();
    else if (inButton(p, BUTTONS.restart)) actions.restart();
    else if (G.phase === 'aim' && inButton(p, BUTTONS.deliver)) actions.deliver();
  });
  window.addEventListener('pointerup', () => { G.mouseDown = false; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault(); initAudio();
    if (G.phase === 'aim') { G.weight = clamp(G.weight - Math.sign(e.deltaY) * 9, 180, 600); actions.refreshPreview(); }
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    initAudio();
    const k = e.key.toLowerCase();
    if (k === 'r') actions.restart();
    else if (k === 'p') G.paused = !G.paused;
    else if (k === 'm') actions.toggleMute();
    else if (G.phase === 'title' && (k === ' ' || k === 'enter')) actions.startMatch();
    else if (G.phase === 'aim') {
      if (k === 'w' || k === 'arrowup') G.weight = clamp(G.weight + 8, 180, 600);
      else if (k === 's' || k === 'arrowdown') G.weight = clamp(G.weight - 8, 180, 600);
      else if (k === 'a' || k === 'q') G.turn = -1;
      else if (k === 'd' || k === 'e') G.turn = 1;
      else if (k === '1') G.call = 'draw';
      else if (k === '2') G.call = 'guard';
      else if (k === '3') G.call = 'takeout';
      else if (k === ' ' || k === 'enter') { e.preventDefault(); actions.deliver(); return; }
      else return;
      actions.refreshPreview();
    } else if (G.phase === 'slide' && (k === 's' || k === ' ')) {
      e.preventDefault(); G.keySweep = true; G.sweepInput = clamp(G.sweepInput + 0.35, 0, 1.4);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 's' || e.key === ' ') G.keySweep = false;
  });
}
