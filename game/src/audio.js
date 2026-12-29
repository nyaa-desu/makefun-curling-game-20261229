// Synthesized rink sound: stone rumble, granite clack, brush swish, end bell. No files.
let ctx = null, master = null, rumbleGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.04 * white) / 1.04; data[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 240;
    rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
    src.connect(filt).connect(rumbleGain).connect(master); src.start();
  } catch { ctx = null; }
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }
export function setRumble(level) {
  if (rumbleGain && ctx) rumbleGain.gain.setTargetAtTime(Math.min(0.55, level), ctx.currentTime, 0.08);
}
function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(master); o.start(); o.stop(ctx.currentTime + dur);
}
export function clack(strength) {
  if (!ctx || muted) return;
  const v = Math.min(0.7, 0.12 + strength / 420);
  tone(1900 + Math.random() * 500, 0.09, 'triangle', v, 900);
  tone(420, 0.07, 'sine', v * 0.7, 210);
}
export function swish(power) {
  if (!ctx || muted || power < 0.1) return;
  tone(900 + power * 700, 0.12, 'sawtooth', 0.03 + power * 0.05, 500);
}
export function release() { tone(180, 0.25, 'sine', 0.25, 90); }
export function bell() { tone(880, 0.9, 'sine', 0.3); tone(1320, 0.7, 'sine', 0.16); }
export function cheer() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.22), i * 130)); }
