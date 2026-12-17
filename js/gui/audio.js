'use strict';
// GUI: sound.
// Sound setting (default on). Stored under 'lightlag.mute' ('1' = off) for old saves' sake.
const AUDIO = { ctx: null, muted: false };
function loadSoundSetting() { AUDIO.muted = false; try { AUDIO.muted = !!localStorage.getItem('lightlag.mute'); } catch (e) { } }
function setSound(on) {
  AUDIO.muted = !on; try { localStorage.setItem('lightlag.mute', on ? '' : '1'); } catch (e) { }
  try { if (AUDIO.ctx) on ? AUDIO.ctx.resume() : AUDIO.ctx.suspend(); } catch (e) { }
}
loadSoundSetting();
function initAudio() { if (AUDIO.ctx) return; try { AUDIO.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
const SFX = {
  zap: [900, 260, 0.07, 'square', 0.025], ezap: [520, 180, 0.08, 'sawtooth', 0.012], thud: [140, 40, 0.14, 'triangle', 0.08],
  missile: [260, 700, 0.3, 'sawtooth', 0.03], pick: [700, 1300, 0.08, 'sine', 0.05], cash: [660, 1320, 0.18, 'triangle', 0.05],
  jump: [180, 1800, 0.7, 'sine', 0.08], hail: [520, 780, 0.18, 'sine', 0.05], scan: [1200, 1900, 0.35, 'sine', 0.025],
  alarm: [760, 480, 0.45, 'square', 0.035], dock: [300, 600, 0.3, 'triangle', 0.05],
  boom: 'n0.7', hit: 'n0.08', crack: 'n0.2'
};
const sfxLast = {};
function playSound(name) {
  const a = AUDIO.ctx; if (!a || AUDIO.muted) return;
  const now = a.currentTime; if (sfxLast[name] && now - sfxLast[name] < 0.04) return; sfxLast[name] = now;
  const d = SFX[name]; if (!d) return;
  const g = a.createGain(); g.connect(a.destination);
  if (typeof d === 'string') {
    const dur = parseFloat(d.slice(1)), n = a.createBufferSource(), b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 2);
    n.buffer = b; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = name === 'boom' ? 700 : 2500;
    g.gain.value = name === 'boom' ? 0.25 : 0.1; n.connect(f); f.connect(g); n.start(); return;
  }
  const [f0, f1, dur, type, vol] = d, o = a.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f1, now + dur);
  g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g); o.start(now); o.stop(now + dur + 0.02);
}
listen('sound', playSound);
