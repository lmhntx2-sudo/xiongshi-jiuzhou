/**
 * Original synthesis only. No recorded samples and no third-party audio.
 * A slow pentatonic pluck stands in for a guqin, plus a short brush tick.
 */

let ctx = null;
let timer = 0;
let muted = false;
const scale = [220, 247, 294, 330, 392];

function context() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function pluck(freq, gain = 0.04) {
  const audio = context();
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = "triangle";
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, audio.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0008, audio.currentTime + 1.6);
  osc.connect(amp);
  amp.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 1.7);
}

function loop() {
  if (muted) return;
  const freq = scale[Math.floor(Math.random() * scale.length)];
  pluck(freq, 0.035);
  timer = window.setTimeout(loop, 2400 + Math.random() * 1600);
}

export function setMuted(value) {
  muted = !!value;
  if (muted) {
    window.clearTimeout(timer);
    timer = 0;
    return;
  }
  if (!timer) loop();
}

export function toggleMuted() {
  setMuted(!muted);
  return muted;
}

export function isMuted() {
  return muted;
}

export function brush() {
  if (muted) return;
  try {
    const audio = context();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(180, audio.currentTime);
    osc.frequency.exponentialRampToValueAtTime(70, audio.currentTime + 0.08);
    amp.gain.setValueAtTime(0.03, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0008, audio.currentTime + 0.09);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.1);
    if (!timer) loop();
  } catch {
    /* audio can be blocked until a gesture */
  }
}
