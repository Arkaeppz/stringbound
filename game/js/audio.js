'use strict';
/* STRINGBOUND audio: tiny WebAudio bleeps, no assets, no network.
   Single job: sound. Context is created lazily on first user gesture. */
window.SB = window.SB || {};

var actx = null;
var TONES = {
  select:  [660, 0.06, 'sine'],   move:   [440, 0.08, 'sine'],
  strings: [1180, 0.14, 'triangle'], pull: [880, 0.16, 'triangle'],
  hit:     [160, 0.14, 'square'], miss:   [240, 0.12, 'sawtooth'],
  shove:   [120, 0.16, 'square'], down:   [90, 0.30, 'triangle'],
  enemy:   [196, 0.20, 'sawtooth'],
  win:     [784, 0.35, 'triangle'], lose: [110, 0.45, 'triangle']
};

SB.sound = function (name) {
  try {
    if (!actx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC();
    }
    if (actx.state === 'suspended') actx.resume();
    var spec = TONES[name] || TONES.select;
    var osc = actx.createOscillator(), gain = actx.createGain();
    var t = actx.currentTime;
    osc.type = spec[2]; osc.frequency.setValueAtTime(spec[0], t);
    if (name === 'pull' || name === 'strings') osc.frequency.exponentialRampToValueAtTime(spec[0] * 1.5, t + spec[1]);
    if (name === 'down' || name === 'lose') osc.frequency.exponentialRampToValueAtTime(spec[0] * 0.5, t + spec[1]);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + spec[1]);
    osc.connect(gain); gain.connect(actx.destination);
    osc.start(t); osc.stop(t + spec[1] + 0.02);
  } catch (e) { /* audio is garnish; never break the game for it */ }
};
