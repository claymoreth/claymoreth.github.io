// EMBERFALL ISLE — audio.js
// Every sound is synthesized with WebAudio: no audio files, nothing to
// download, nothing to license. Small pitch variation on every play so
// repeats never sound like a machine gun (audio-design rule).
(function () {
  'use strict';

  var AudioSys = {
    ctx: null, master: null, rainGain: null, rainSrc: null,
    muted: false, fireNear: false, _crackleT: 0,

    init: function () {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // Shared noise buffer, built once and reused by every noise sound.
      var len = this.ctx.sampleRate * 1;
      this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      var data = this._noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    },

    setMuted: function (m) {
      this.muted = m;
      if (this.master) this.master.gain.value = m ? 0 : 0.5;
    },

    // One oscillator blip with an exponential decay envelope.
    _tone: function (type, f0, f1, dur, vol, delay) {
      if (!this.ctx || this.muted) return;
      var t0 = this.ctx.currentTime + (delay || 0);
      var o = this.ctx.createOscillator();
      var g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(20, f0), t0);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    },

    // One burst of filtered noise.
    _noise: function (dur, vol, freq, q, delay) {
      if (!this.ctx || this.muted) return;
      var t0 = this.ctx.currentTime + (delay || 0);
      var src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuf;
      src.loop = true;
      var flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass'; flt.frequency.value = freq; flt.Q.value = q || 1;
      var g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(flt); flt.connect(g); g.connect(this.master);
      src.start(t0); src.stop(t0 + dur + 0.02);
    },

    _vary: function (base, spread) {
      return base * (1 + (Math.random() * 2 - 1) * spread);
    },

    play: function (name) {
      if (!this.ctx) return;
      switch (name) {
        case 'chop':   // wooden thock: low thump + noise knock
          this._tone('sine', this._vary(140, 0.15), 70, 0.09, 0.5);
          this._noise(0.06, 0.3, 900, 1.2);
          break;
        case 'rock':    // stone clink: bright tick + low knock
          this._tone('triangle', this._vary(620, 0.1), 420, 0.07, 0.3);
          this._noise(0.05, 0.25, 2400, 2);
          break;
        case 'pickup':  // rising blip, two notes
          this._tone('square', this._vary(660, 0.08), 0, 0.06, 0.16);
          this._tone('square', this._vary(990, 0.08), 0, 0.09, 0.16, 0.06);
          break;
        case 'eat':     // two soft gulps
          this._tone('sine', 300, 180, 0.08, 0.3);
          this._tone('sine', 260, 150, 0.1, 0.3, 0.1);
          break;
        case 'hurt':    // low thud + downward wobble
          this._tone('sawtooth', 160, 60, 0.22, 0.4);
          this._noise(0.15, 0.3, 300, 0.8);
          break;
        case 'howl': {  // wolf howl: sine glissando up, hold, fall, with vibrato
          if (!this.ctx || this.muted) break;
          var t0 = this.ctx.currentTime;
          var o = this.ctx.createOscillator();
          var g = this.ctx.createGain();
          var lfo = this.ctx.createOscillator();
          var lg = this.ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(340, t0);
          o.frequency.linearRampToValueAtTime(520, t0 + 0.35);
          o.frequency.linearRampToValueAtTime(470, t0 + 0.9);
          o.frequency.linearRampToValueAtTime(260, t0 + 1.3);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.22, t0 + 0.25);
          g.gain.setValueAtTime(0.22, t0 + 0.9);
          g.gain.linearRampToValueAtTime(0.0001, t0 + 1.35);
          lfo.type = 'sine'; lfo.frequency.value = 5.5;
          lg.gain.value = 9;
          lfo.connect(lg); lg.connect(o.frequency);
          o.connect(g); g.connect(this.master);
          o.start(t0); o.stop(t0 + 1.4);
          lfo.start(t0); lfo.stop(t0 + 1.4);
          break;
        }
        case 'craft':   // click + bright chime
          this._noise(0.04, 0.3, 1800, 2);
          this._tone('triangle', this._vary(880, 0.05), 0, 0.12, 0.2, 0.05);
          this._tone('triangle', this._vary(1320, 0.05), 0, 0.16, 0.14, 0.12);
          break;
        case 'build':   // wooden knock, three taps
          this._tone('sine', 200, 120, 0.07, 0.4);
          this._tone('sine', 180, 110, 0.07, 0.35, 0.08);
          this._tone('sine', 160, 100, 0.09, 0.4, 0.16);
          break;
        case 'splash':  // water: noise swell down
          this._noise(0.35, 0.3, 700, 0.7);
          this._tone('sine', 320, 140, 0.25, 0.12);
          break;
        case 'click':   // UI tick
          this._tone('square', 1200, 0, 0.03, 0.1);
          break;
        case 'warn':    // low hunger warning: two soft pulses
          this._tone('sine', 220, 200, 0.12, 0.22);
          this._tone('sine', 220, 200, 0.12, 0.22, 0.18);
          break;
        case 'day':     // dawn chime: gentle major arpeggio
          this._tone('triangle', 523, 0, 0.18, 0.16);
          this._tone('triangle', 659, 0, 0.18, 0.16, 0.12);
          this._tone('triangle', 784, 0, 0.3, 0.18, 0.24);
          break;
        case 'night':   // dusk: low minor fall
          this._tone('triangle', 392, 0, 0.25, 0.16);
          this._tone('triangle', 311, 0, 0.35, 0.16, 0.2);
          break;
      }
    },

    // Looping rain: filtered noise whose gain follows the rain level.
    setRain: function (level) {
      if (!this.ctx) return;
      if (level > 0 && !this.rainSrc) {
        var src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuf; src.loop = true;
        var flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass'; flt.frequency.value = 1400;
        var g = this.ctx.createGain();
        g.gain.value = 0;
        src.connect(flt); flt.connect(g); g.connect(this.master);
        src.start();
        this.rainSrc = src; this.rainGain = g;
      }
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(this.muted ? 0 : level * 0.12, this.ctx.currentTime, 0.5);
      }
      if (level <= 0 && this.rainSrc) {
        var old = this.rainSrc;
        var og = this.rainGain;
        if (og) og.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
        var self = this;
        setTimeout(function () { try { old.stop(); } catch (e) {} if (self.rainSrc === old) { self.rainSrc = null; self.rainGain = null; } }, 1200);
      }
    },

    // Called every frame: random fire crackle pops while near a campfire.
    tick: function (dt) {
      if (!this.ctx || this.muted) return;
      if (!this.fireNear) return;
      this._crackleT -= dt;
      if (this._crackleT <= 0) {
        this._crackleT = 0.05 + Math.random() * 0.22;
        this._noise(0.03 + Math.random() * 0.04, 0.05 + Math.random() * 0.08, 1200 + Math.random() * 1800, 2);
      }
    }
  };

  window.AudioSys = AudioSys;
})();
