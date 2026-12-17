// Synthesized mallets and wing sounds. No requests, samples or autoplay.
const pitch = (note) => 440 * 2 ** ((note - 69) / 12);
const LEVEL = 0.48;
const BEAT = 0.625;

// Bass and a sparse four-beat melody, with room for the scoring chimes.
const PHRASE = [
  [48, 64, 67, null, 69], [45, 72, null, 67, null],
  [41, 65, 69, null, 64], [43, 62, null, null, null],
  [48, 64, 67, null, 72], [45, 69, null, 64, 62],
  [41, 65, null, 64, 60], [43, 62, null, null, 55],
];

class Audio {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('kingbee.muted') === '1';
    this.last = {};
    this.voices = new Set();
    this.swarm = 0;
    this.musicOn = false;
    this.musicStep = 0;
    this.musicTimer = 0;

    // Safari can leave the context interrupted after returning from another app.
    // Retry on a gesture if a foreground resume wasn't allowed.
    const recover = () => {
      if (this.ctx && !this.active) this.ensure();
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.suspend();
      else recover();
    });
    window.addEventListener('focus', recover);
    window.addEventListener('pointerup', recover, true);
    window.addEventListener('keydown', recover, true);
  }

  get active() {
    return !this.muted && !document.hidden && this.ctx?.state === 'running';
  }

  ensure() {
    if (this.muted || document.hidden) return false;
    if (!this.ctx || this.ctx.state === 'closed') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
      } catch {
        return false; // The game can still run when no output device is available.
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = LEVEL;
      this.master.connect(this.ctx.destination);
      this.ctx.onstatechange = () => this.sync();
    }
    if (!this.active) this.ctx.resume().catch(() => {});
    return true;
  }

  suspend() {
    if (!this.ctx || this.ctx.state === 'closed') return;
    this.pendingTap = null;
    this.sync();
    this.ctx.suspend().then(() => {
      // A quick app switch can make us visible before suspend completes.
      if (!this.muted && !document.hidden) this.ensure();
    }).catch(() => {});
  }

  sync() {
    if (!this.active) {
      // Discard scheduled notes, including any fanfare still waiting to play.
      for (const voice of this.voices) voice.stop();
      this.voices.clear();
      this.buzz = null;
    }
    this.updateMusic();
    this.updateBuzz();
    if (this.active && this.pendingTap != null && performance.now() - this.pendingTap < 150) this.ui();
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('kingbee.muted', this.muted ? '1' : '0');
    if (this.muted) this.suspend();
    else this.ui();
    return this.muted;
  }

  throttle(key, ms) {
    const now = performance.now();
    if (this.last[key] != null && now - this.last[key] < ms) return false;
    this.last[key] = now;
    return true;
  }

  play(source, t, dur) {
    this.voices.add(source);
    source.onended = () => this.voices.delete(source);
    source.start(t);
    if (dur) source.stop(t + dur);
  }

  tone({ f, f2, dur, vol, delay = 0, type = 'sine', attack = 0.006 }) {
    if (!this.active) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.65);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    this.play(o, t, dur + 0.01);
  }

  // A soft fundamental with a slightly sharp, short-lived upper partial.
  mallet(note, dur, vol, delay = 0) {
    const f = pitch(note);
    this.tone({ f, dur, vol, delay });
    this.tone({ f: f * 2.013, dur: dur * 0.34, vol: vol * 0.23, delay, attack: 0.003 });
  }

  chime(notes, spacing, vol, sustain = 0.48) {
    notes.forEach((note, i) => this.mallet(note, i === notes.length - 1 ? sustain : 0.33, vol, i * spacing));
  }

  noise({ dur, vol, freq, q = 1, delay = 0, type = 'bandpass' }) {
    if (!this.active) return;
    const t = this.ctx.currentTime + delay;
    if (!this.noiseBuffer) {
      const rate = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, Math.floor(rate / 2), rate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.1);
    g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(f).connect(g).connect(this.master);
    this.play(src, t, dur);
  }

  setSwarm(n) {
    const volume = Math.min(0.027, n * 0.0006);
    if (volume === this.swarm) return;
    this.swarm = volume;
    this.updateBuzz();
  }

  updateBuzz() {
    if (!this.active || (!this.buzz && !this.swarm)) return;
    const t = this.ctx.currentTime;
    if (!this.buzz) {
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.master);
      const wings = [182, 187].map((freq) => {
        const o = this.ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = freq;
        o.connect(gain);
        this.play(o, t);
        return o;
      });
      this.buzz = { volume: gain.gain, wings };
    }
    this.buzz.volume.setTargetAtTime(this.swarm, t, this.swarm ? 0.24 : 0.04);
    if (!this.swarm) {
      for (const wing of this.buzz.wings) wing.stop(t + 0.22);
      this.buzz = null;
    }
  }

  music(on) {
    this.musicOn = on;
    this.updateMusic();
  }

  updateMusic() {
    if (!this.active || !this.musicOn) {
      clearTimeout(this.musicTimer);
      this.musicTimer = 0;
      return;
    }
    if (this.musicTimer) return;

    // Schedule just ahead on the audio clock to keep time across slow frames.
    let next = this.ctx.currentTime + 0.1;
    const beat = () => {
      this.musicTimer = 0;
      if (!this.active || !this.musicOn) return;
      const delay = Math.max(0, next - this.ctx.currentTime);
      const bar = PHRASE[Math.floor(this.musicStep / 4) % PHRASE.length];
      const i = this.musicStep++ % 4;
      if (i === 0) this.tone({ f: pitch(bar[0]), dur: 1.65, vol: 0.043, type: 'triangle', attack: 0.06, delay });
      if (bar[i + 1]) this.mallet(bar[i + 1], 0.9, 0.038, delay);
      next = this.ctx.currentTime + delay + BEAT;
      this.musicTimer = setTimeout(beat, (delay + BEAT - 0.1) * 1000);
    };
    beat();
  }

  // ---- effects
  ui() {
    if (!this.ensure()) return;
    if (!this.active) {
      this.pendingTap = performance.now();
      return;
    }
    this.pendingTap = null;
    this.tone({ f: 435, f2: 530, dur: 0.1, vol: 0.12 });
    this.mallet(79, 0.15, 0.055, 0.02);
  }

  place() {
    this.tone({ f: 420, f2: 690, dur: 0.11, vol: 0.2 });
    this.mallet(79, 0.18, 0.085, 0.035);
  }
  deny() { this.tone({ f: 240, f2: 150, dur: 0.18, type: 'triangle', vol: 0.18 }); }
  remove() { this.tone({ f: 640, f2: 310, dur: 0.15, vol: 0.16 }); }
  beeIn(variant) {
    if (variant === 'gold') {
      if (this.throttle('gold', 160)) this.chime([72, 76, 79, 84], 0.06, 0.13);
      return;
    }
    if (!this.throttle('beeIn', 85)) return;
    const note = [72, 74, 76, 79, 81][Math.floor(Math.random() * 5)];
    this.tone({ f: pitch(note), dur: 0.17, vol: 0.065 });
  }
  hornetIn() {
    if (!this.throttle('hornetIn', 150)) return;
    this.tone({ f: 290, f2: 80, dur: 0.48, type: 'triangle', vol: 0.22 });
    this.noise({ dur: 0.32, vol: 0.25, freq: 460 });
  }
  eaten() {
    if (!this.throttle('eat', 95)) return;
    this.noise({ dur: 0.09, vol: 0.26, freq: 850, q: 2 });
    this.tone({ f: 200, f2: 90, dur: 0.14, vol: 0.12 });
  }
  fall() {
    if (this.throttle('fall', 120)) this.tone({ f: 700, f2: 120, dur: 0.35, vol: 0.1 });
  }
  hornetSpawn() {
    if (this.throttle('spawn', 180)) this.tone({ f: 110, f2: 160, dur: 0.5, type: 'triangle', vol: 0.12 });
  }
  tick() { this.mallet(81, 0.06, 0.08); }
  wave() { this.chime([72, 76, 79], 0.08, 0.13); }
  bonus() { if (this.throttle('bonus', 180)) this.chime([76, 79, 84, 88], 0.065, 0.14); }
  fail() { this.chime([64, 62, 57], 0.17, 0.17, 0.7); }
  hatchRumble() {
    this.noise({ dur: 1.6, vol: 0.29, freq: 155, type: 'lowpass' });
    this.tone({ f: 110, f2: 196, dur: 1.6, vol: 0.07, attack: 1.15 });
  }
  fanfare() {
    this.chime([67, 72, 76, 79, 76, 79, 84], 0.135, 0.19, 1.1);
    this.mallet(48, 1.1, 0.13, 0.135);
    this.mallet(60, 1.25, 0.13, 0.81);
  }
  hurt() {
    if (!this.throttle('hurt', 260)) return;
    this.tone({ f: 220, f2: 65, dur: 0.8, type: 'triangle', vol: 0.23 });
    for (const delay of [0, 0.18]) this.tone({ f: 660, f2: 410, dur: 0.23, type: 'triangle', vol: 0.16, delay });
    this.noise({ dur: 0.5, vol: 0.33, freq: 320 });
  }
  eventStart() {
    this.noise({ dur: 0.25, vol: 0.3, freq: 180, type: 'lowpass' });
    this.chime([67, 72, 76], 0.065, 0.14, 0.25);
  }
  reveal() {
    this.chime([72, 76, 79, 84], 0.09, 0.15, 0.65);
    this.noise({ dur: 0.32, vol: 0.11, freq: 2600, q: 0.7, delay: 0.2 });
  }
  whoosh() {
    this.noise({ dur: 0.7, vol: 0.21, freq: 900, q: 0.6 });
    this.tone({ f: 200, f2: 600, dur: 0.6, vol: 0.07 });
  }
  countdown(final) {
    if (final) this.chime([79, 84], 0.06, 0.18);
    else this.mallet(72, 0.26, 0.15);
  }
}

export const audio = new Audio();
