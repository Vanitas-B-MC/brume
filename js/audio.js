/*
 * Sons générés avec la Web Audio API (aucun fichier audio) :
 * ambiance, vent, grésillement de radio quand une créature approche, pas, portes, cris…
 */
window.SND = window.SND || {};
(function (S) {
  'use strict';
  let ctx = null, master = null, staticGain = null, noiseBuf = null, heartT = 0;

  function noise(seconds = 2) {
    const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function env(g, t, a, peak, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + rel);
  }
  function burst({ freq = 800, q = 1, type = 'lowpass', peak = 0.3, a = 0.005, rel = 0.15, rate = 1 }) {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    env(g, t, a, peak, rel);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random());
    src.stop(t + a + rel + 0.05);
    return { f, t };
  }
  function tone(freq, { type = 'sine', peak = 0.2, a = 0.01, rel = 0.4, slide = 0, delay = 0 } = {}) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + a + rel);
    const g = ctx.createGain();
    env(g, t, a, peak, rel);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + a + rel + 0.05);
  }

  S.start = () => {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    noiseBuf = noise(3);

    // nappe grave inquiétante (deux sinusoïdes légèrement désaccordées)
    for (const f of [55, 55.6, 82.4]) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = f > 60 ? 0.015 : 0.035;
      o.connect(g).connect(master);
      o.start();
    }
    // vent
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuf; wind.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 380;
    const wg = ctx.createGain(); wg.gain.value = 0.05;
    wind.connect(wf).connect(wg).connect(master);
    wind.start();
    // grésillement de radio (volume selon la créature la plus proche)
    const st = ctx.createBufferSource();
    st.buffer = noiseBuf; st.loop = true;
    const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 2400; sf.Q.value = 0.7;
    staticGain = ctx.createGain(); staticGain.gain.value = 0;
    st.connect(sf).connect(staticGain).connect(master);
    st.start();
  };

  S.pause = (on) => { if (ctx) (on ? ctx.suspend() : ctx.resume()); };

  // Appelé à chaque image : distance de la créature la plus proche, santé
  S.update = (dt, nearest, hp, over) => {
    if (!ctx) return;
    const v = over ? 0 : Math.max(0, 1 - nearest / 11);
    const crackle = v > 0 ? v * v * (0.18 + Math.random() * 0.12) : 0;
    staticGain.gain.setTargetAtTime(crackle, ctx.currentTime, 0.05);
    if (!over && hp === 1) {
      heartT -= dt;
      if (heartT <= 0) { heartT = 0.85; tone(50, { peak: 0.5, rel: 0.12 }); tone(46, { peak: 0.4, rel: 0.12, delay: 0.18 }); }
    }
  };

  S.play = (type, opt = {}) => {
    if (!ctx) return;
    switch (type) {
      case 'step': burst({ freq: opt.indoor ? 500 : 900, peak: opt.loud ? 0.22 : 0.12, rel: 0.09, rate: 0.6 }); break;
      case 'door': { const b = burst({ freq: 300, peak: 0.3, a: 0.05, rel: 0.5, rate: 0.4 }); b.f.frequency.exponentialRampToValueAtTime(900, b.t + 0.5); tone(70, { peak: 0.3, rel: 0.2, delay: 0.45 }); break; }
      case 'gate': { const b = burst({ freq: 1400, type: 'bandpass', q: 8, peak: 0.25, a: 0.1, rel: 1.6, rate: 0.3 }); b.f.frequency.exponentialRampToValueAtTime(500, b.t + 1.6); break; }
      case 'locked': tone(140, { type: 'square', peak: 0.06, rel: 0.08 }); tone(110, { type: 'square', peak: 0.06, rel: 0.1, delay: 0.1 }); break;
      case 'pickup': tone(660, { peak: 0.1, rel: 0.2 }); tone(990, { peak: 0.08, rel: 0.3, delay: 0.08 }); break;
      case 'paper': burst({ freq: 3000, type: 'highpass', peak: 0.08, rel: 0.25 }); break;
      case 'spotted': tone(311, { type: 'sawtooth', peak: 0.08, a: 0.02, rel: 1.2 }); tone(330, { type: 'sawtooth', peak: 0.08, a: 0.02, rel: 1.2 }); tone(466, { type: 'sawtooth', peak: 0.05, a: 0.02, rel: 1 }); break;
      case 'hurt': tone(90, { type: 'sawtooth', peak: 0.4, rel: 0.4, slide: 0.4 }); burst({ freq: 1200, peak: 0.3, rel: 0.3 }); break;
      case 'power': tone(60, { type: 'sawtooth', peak: 0.15, a: 0.4, rel: 1.5, slide: 2 }); burst({ freq: 5000, type: 'highpass', peak: 0.1, rel: 0.2 }); setTimeout(() => S.play('spotted'), 1500); break;
      case 'vanish': tone(880, { type: 'sawtooth', peak: 0.12, a: 0.01, rel: 0.5, slide: 0.25 }); tone(932, { type: 'sawtooth', peak: 0.1, a: 0.01, rel: 0.5, slide: 0.3 }); burst({ freq: 2500, type: 'highpass', peak: 0.25, rel: 0.4 }); break;
      case 'flash': tone(2400, { type: 'square', peak: 0.03, rel: 0.03 }); break;
      case 'dead': tone(110, { type: 'sawtooth', peak: 0.3, a: 0.05, rel: 2.5, slide: 0.3 }); burst({ freq: 600, peak: 0.3, a: 0.1, rel: 2 }); break;
      case 'win': [262, 330, 392, 523].forEach((f, i) => tone(f, { peak: 0.12, rel: 1.4, delay: i * 0.25 })); break;
      default:
    }
  };
})(window.SND);
