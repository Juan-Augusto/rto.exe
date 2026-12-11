'use strict';
/* Web Audio blips, the drone, and speech. All failures are swallowed: audio is optional. */

let AC = null;
let DR = null;

function getAC() {
  AC = AC || new (window.AudioContext || window.webkitAudioContext)();
  if (AC.state === 'suspended') AC.resume();
  return AC;
}

function beep(f = 180, d = .25, type = 'sawtooth', v = .05) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.value = v;
    o.connect(g);
    g.connect(AC.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + d);
    o.stop(AC.currentTime + d);
  } catch (e) {}
}

/* low sawtooth drone through a lowpass; level is the target gain */
function drone(level) {
  try {
    getAC();
    if (!DR) {
      const g = AC.createGain();
      g.gain.value = 0;
      g.connect(AC.destination);
      const f = AC.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 220;
      f.connect(g);
      [46, 48.5, 69].forEach(fr => {
        const o = AC.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = fr;
        o.connect(f);
        o.start();
      });
      DR = g;
    }
    DR.gain.setTargetAtTime(level, AC.currentTime, .5);
  } catch (e) {}
}

/* decaying white-noise burst */
function noise(d = .3, v = .25) {
  try {
    getAC();
    const n = Math.floor(AC.sampleRate * d);
    const b = AC.createBuffer(1, n, AC.sampleRate);
    const a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = AC.createBufferSource(), g = AC.createGain();
    g.gain.value = v;
    s.buffer = b;
    s.connect(g);
    g.connect(AC.destination);
    s.start();
  } catch (e) {}
}

/* two low thumps (heartbeat / knock) */
function thump() {
  beep(55, .18, 'sine', .25);
  setTimeout(() => beep(48, .22, 'sine', .2), 170);
}

/* text-to-speech for whispers: low pitch, slow */
function speak(t) {
  try {
    const u = new SpeechSynthesisUtterance(t);
    u.pitch = 0;
    u.rate = .55;
    u.volume = .7;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) {}
}
