// EMBER COURT sound: every effect is synthesized with WebAudio — no files,
// no network. A soft harp-ish pluck for cards, a thud for attacks, a chime
// for Court Harmony, and a short fanfare / dirge at the end of a duel.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume();
  return ctx;
}

// One plucked note: triangle wave with a fast decay, plus a quiet octave.
function pluck(freq, when, length, gain = 0.16) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t = ac.currentTime + when;
  for (const [mult, level] of [[1, gain], [2, gain * 0.35]]) {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq * mult;
    amp.gain.setValueAtTime(level, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(amp).connect(ac.destination);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }
}

function thud(when = 0, gain = 0.22) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(48, t + 0.22);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.3);
}

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

export const sfx = {
  select() { pluck(660, 0, 0.12, 0.07); },
  play() { pluck(SCALE[2], 0, 0.3); pluck(SCALE[4], 0.07, 0.35); },
  spell() { pluck(SCALE[5], 0, 0.3); pluck(SCALE[7], 0.09, 0.45); pluck(SCALE[4], 0.18, 0.4); },
  attack() { thud(); pluck(196, 0, 0.2, 0.1); },
  hurt() { thud(0, 0.16); pluck(155.56, 0.02, 0.3, 0.1); },
  died() { pluck(392, 0, 0.25, 0.1); pluck(311.13, 0.12, 0.4, 0.1); },
  harmony() { [0, 2, 4, 7].forEach((step, i) => pluck(SCALE[step], i * 0.08, 0.5, 0.13)); },
  heal() { pluck(SCALE[4], 0, 0.4, 0.1); pluck(SCALE[5], 0.12, 0.5, 0.1); },
  denied() { pluck(146.83, 0, 0.22, 0.1); },
  endTurn() { pluck(SCALE[1], 0, 0.25, 0.09); },
  win() { [0, 2, 4, 5, 7].forEach((step, i) => pluck(SCALE[step] * (i === 4 ? 2 : 1), i * 0.14, 0.7, 0.15)); },
  lose() { [4, 3, 2, 0].forEach((step, i) => pluck(SCALE[step] / 2, i * 0.22, 0.8, 0.13)); },
};
