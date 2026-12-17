// Ambiance sonore de galerie, générée en direct par le navigateur (Web Audio) : aucun fichier, aucune musique.
//   - le « silence » d'une grande salle (souffle grave, ventilation lointaine) ;
//   - une réverbération de grand volume (murs nus, parquet) ;
//   - des pas lointains d'autres visiteurs, et le murmure étouffé de conversations ;
//   - les pas du visiteur lui-même quand la caméra se déplace.
// Le son ne démarre qu'après un clic (règle des navigateurs).

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Formants de voyelles (Hz) : donnent un timbre de voix lointaine, sans mots intelligibles.
const VOWELS = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [440, 1020], [300, 870]];

export default class GalleryAmbience {
  constructor() {
    this.ctx = null;
    this.timers = [];
    this.running = false;
  }

  // ------------------------------------------------------------ mise en place
  setup() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // Réverbération : réponse impulsionnelle synthétique d'une grande salle (≈ 3 s).
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(2.4, 2.4);   // ≈ 2,4 s : assez pour une grande salle, moins de calcul
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.9;
    this.reverb.connect(this.wet).connect(this.master);

    this.dry = ctx.createGain();
    this.dry.gain.value = 1;
    this.dry.connect(this.master);

    this.noise = this.noiseBuffer(4);
    this.roomTone();
    return true;
  }

  impulse(seconds, decay) {
    const { ctx } = this;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i += 1) {
        const t = i / len;
        // Premières réflexions un peu denses, puis queue qui s'éteint.
        data[i] = (Math.random() * 2 - 1) * (1 - t) ** decay * (i < ctx.sampleRate * 0.012 ? 0.2 : 1);
      }
    }
    return buf;
  }

  noiseBuffer(seconds) {
    const { ctx } = this;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Bruit brun (grave et doux) en boucle : le fond d'une salle calme.
  roomTone() {
    const { ctx } = this;
    const len = ctx.sampleRate * 8;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        data[i] = last * 3.2;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    const gain = ctx.createGain();
    gain.gain.value = 0.22;
    // Légère respiration du volume (ventilation)
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(lp).connect(gain).connect(this.dry);
    src.start();
    lfo.start();
  }

  // ------------------------------------------------------------ sons ponctuels
  // Un pas sur parquet : talon (clic aigu) + corps (bruit sourd), envoyé dans la réverbération.
  step(when, { level = 0.5, pan = 0, distance = 1 } = {}) {
    const { ctx } = this;
    const out = ctx.createGain();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 5200 / distance;          // plus c'est loin, plus c'est étouffé
    if (panner) { panner.pan.value = pan; out.connect(panner).connect(tone); } else out.connect(tone);
    tone.connect(this.reverb);
    const dryGain = ctx.createGain();
    dryGain.gain.value = 1 / (distance * distance);   // le son direct disparaît avec la distance
    tone.connect(dryGain).connect(this.dry);

    // Talon
    const heel = ctx.createBufferSource();
    heel.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = rand(1800, 2600);
    bp.Q.value = 1.4;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(level, when + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0008, when + 0.07);
    heel.connect(bp).connect(env).connect(out);
    heel.start(when, rand(0, 3), 0.1);

    // Corps du pas (plus grave, juste après le talon)
    const body = ctx.createBufferSource();
    body.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const env2 = ctx.createGain();
    const t2 = when + rand(0.03, 0.06);
    env2.gain.setValueAtTime(0, t2);
    env2.gain.linearRampToValueAtTime(level * 2.2, t2 + 0.01);
    env2.gain.exponentialRampToValueAtTime(0.0008, t2 + 0.14);
    body.connect(lp).connect(env2).connect(out);
    body.start(t2, rand(0, 3), 0.2);
  }

  // Une « phrase » murmurée au loin : syllabes de voyelles filtrées, très réverbérées.
  murmur() {
    const { ctx } = this;
    const now = ctx.currentTime + 0.05;
    const syllables = Math.floor(rand(5, 14));
    const pitch = pick([105, 120, 135, 190, 210, 230]);
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const out = ctx.createGain();
    out.gain.value = 0.055;
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 1100;
    if (panner) { panner.pan.value = rand(-0.8, 0.8); out.connect(panner).connect(muffle); } else out.connect(muffle);
    muffle.connect(this.reverb);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const f1 = ctx.createBiquadFilter();
    const f2 = ctx.createBiquadFilter();
    f1.type = 'bandpass'; f2.type = 'bandpass';
    f1.Q.value = 6; f2.Q.value = 8;
    const env = ctx.createGain();
    env.gain.value = 0;
    osc.connect(f1).connect(env);
    osc.connect(f2).connect(env);
    env.connect(out);

    let t = now;
    for (let i = 0; i < syllables; i += 1) {
      const d = rand(0.12, 0.26);
      const [a, b] = pick(VOWELS);
      f1.frequency.setValueAtTime(a, t);
      f2.frequency.setValueAtTime(b, t);
      osc.frequency.setValueAtTime(pitch * rand(0.9, 1.15), t);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(rand(0.5, 1), t + d * 0.3);
      env.gain.linearRampToValueAtTime(0, t + d);
      t += d + (Math.random() < 0.2 ? rand(0.15, 0.4) : rand(0.01, 0.05));
    }
    osc.start(now);
    osc.stop(t + 0.1);
  }

  // Un autre visiteur traverse la salle, au loin.
  distantWalker() {
    const { ctx } = this;
    const steps = Math.floor(rand(5, 12));
    const interval = rand(0.52, 0.66);
    const from = rand(-0.9, 0.9);
    const to = from + rand(-0.8, 0.8);
    const distance = rand(2.4, 4);
    let t = ctx.currentTime + 0.1;
    for (let i = 0; i < steps; i += 1) {
      const p = i / Math.max(1, steps - 1);
      this.step(t, { level: 0.22, pan: Math.max(-1, Math.min(1, from + (to - from) * p)), distance });
      t += interval * rand(0.95, 1.05);
    }
  }

  // Les pas du visiteur, proches et centrés, pendant un déplacement de la caméra.
  walk(ms = 1500) {
    if (!this.running) return;
    const { ctx } = this;
    const count = Math.max(2, Math.round(ms / 480));
    let t = ctx.currentTime + 0.05;
    for (let i = 0; i < count; i += 1) {
      this.step(t, { level: 0.42, pan: i % 2 ? 0.12 : -0.12, distance: 1 });
      t += 0.47 * rand(0.96, 1.04);
    }
  }

  // ------------------------------------------------------------ cycle de vie
  schedule(fn, min, max) {
    const loop = () => {
      const id = setTimeout(() => {
        if (!this.running) return;
        fn();
        loop();
      }, rand(min, max));
      this.timers.push(id);
    };
    loop();
  }

  async start() {
    if (this.running) return;
    if (!this.ctx && !this.setup()) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.running = true;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0.55, now + 2.5);
    this.schedule(() => this.distantWalker(), 6000, 16000);
    this.schedule(() => this.murmur(), 3500, 10000);
  }

  stop() {
    if (!this.ctx || !this.running) return;
    this.running = false;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0, now + 0.8);
    const { ctx } = this;
    setTimeout(() => { if (!this.running && ctx.state === 'running') ctx.suspend(); }, 900);
  }

  close() {
    this.stop();
    const { ctx } = this;
    this.ctx = null;
    if (ctx) setTimeout(() => ctx.close(), 1000);
  }
}
