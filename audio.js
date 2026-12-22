// Svi zvukovi nastaju u kodu (WebAudio), bez datoteka.
(function (root) {
  "use strict";
  const LOUD = 0.75;
  let ac = null;
  let out = null;
  let noiseBuf = null;
  let muted = false;
  const last = {};

  function wake() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 5;
      out = ac.createGain();
      out.gain.value = muted ? 0 : LOUD;
      out.connect(comp).connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === "suspended") ac.resume();
  }

  // Isti zvuk najvise jednom u `gap` sekundi, da tri lopte ne naprave strojnicu.
  function ready(name, gap) {
    if (!ac || muted || ac.state !== "running") return false;
    if (last[name] && ac.currentTime - last[name] < gap) return false;
    last[name] = ac.currentTime;
    return true;
  }

  function tone(freq, dur, opt) {
    const o = Object.assign({ type: "triangle", vol: 0.2, to: 0, at: 0, attack: 0.003 }, opt);
    const t = ac.currentTime + o.at;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = o.type;
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.vol, t + o.attack);
    g.gain.exponentialRampToValueAtTime(o.vol * 0.02, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.015);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, opt) {
    const o = Object.assign({ vol: 0.2, freq: 1200, to: 0, q: 1, type: "bandpass", at: 0 }, opt);
    const t = ac.currentTime + o.at;
    const src = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    src.buffer = noiseBuf;
    src.loop = true;
    f.type = o.type;
    f.Q.value = o.q;
    f.frequency.setValueAtTime(o.freq, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(o.vol, t);
    g.gain.exponentialRampToValueAtTime(o.vol * 0.02, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.015);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  // Pentatonika: niz pogodaka se penje, a nijedan ton ne zvuci krivo uz prethodni.
  const SCALE = [0, 2, 4, 7, 9];
  const note = (n, base) => base * Math.pow(2, (12 * Math.floor(n / 5) + SCALE[n % 5]) / 12);

  const sounds = {
    move: () => ready("move", 0.02) && tone(210, 0.035, { type: "square", vol: 0.035 }),
    rotate: () => ready("rotate", 0.02) && tone(330, 0.05, { type: "square", vol: 0.04, to: 420 }),
    hold: () => ready("hold", 0.05) && tone(300, 0.1, { vol: 0.12, to: 180 }),
    lock: (hard) => {
      if (!ready("lock", 0.03)) return;
      tone(hard ? 120 : 150, 0.13, { type: "sine", vol: hard ? 0.5 : 0.25, to: 55 });
      noise(0.05, { vol: hard ? 0.25 : 0.12, freq: 1800, to: 500 });
    },
    hot: (n) => {
      if (!ready("hot", 0.05)) return;
      noise(0.5, { vol: 0.09, freq: 5200, q: 3 });
      for (let i = 0; i < 2 + n; i++) tone(note(i * 2, 392), 0.35, { vol: 0.13, at: i * 0.06 });
    },
    flip: () => {
      if (!ready("flip", 0.3)) return;
      noise(0.95, { vol: 0.16, freq: 260, to: 1100, q: 0.8, at: 0.12 });
      tone(58, 0.95, { type: "sawtooth", vol: 0.07, to: 96, at: 0.12, attack: 0.2 });
    },
    clunk: () => {
      if (!ready("clunk", 0.2)) return;
      tone(92, 0.32, { type: "sine", vol: 0.6, to: 38 });
      noise(0.1, { vol: 0.3, freq: 900, to: 200 });
      tone(610, 0.16, { type: "square", vol: 0.03, to: 580 });
    },
    launch: () => ready("launch", 0.05) && tone(240, 0.14, { vol: 0.2, to: 620 }),
    paddle: (off) => {
      if (!ready("paddle", 0.03)) return;
      tone(170 + 50 * Math.abs(off), 0.09, { type: "sine", vol: 0.3, to: 120 });
      noise(0.02, { vol: 0.12, freq: 2400 });
    },
    wall: () => ready("wall", 0.04) && tone(520, 0.03, { type: "sine", vol: 0.06 }),
    brick: (chain) => {
      if (!ready("brick", 0.025)) return;
      tone(note(Math.min(chain, 19), 262), 0.13, { vol: 0.2 });
      noise(0.05, { vol: 0.15, freq: 3200, to: 1200 });
    },
    row: () => {
      if (!ready("row", 0.05)) return;
      for (let i = 0; i < 9; i++) noise(0.07, { vol: 0.22, freq: 2600 - i * 180, q: 2, at: i * 0.024 });
      tone(140, 0.4, { type: "sine", vol: 0.5, to: 42 });
    },
    // zid odleti pa ga povuce gore; blokovi tresnu jedan za drugim, svaki malo vise, a zadnji zatvori zid
    pull: (rows) => {
      if (!ready("pull", 0.1)) return;
      if (rows) noise(0.4, { vol: 0.7, freq: 200, to: 1600, q: 1.2, at: 0.05 });
      else tone(120, 0.16, { type: "sine", vol: 0.14, to: 260 });
    },
    slam: (n) => {
      if (!ready("slam", 0.022)) return;
      const f = 120 * Math.pow(1.06, Math.min(n, 16));
      tone(f, 0.11, { type: "sine", vol: 0.34, to: f * 0.45 });
      noise(0.035, { vol: 0.2, freq: 1500 + 60 * Math.min(n, 16), to: 700 });
    },
    shut: () => {
      if (!ready("shut", 0.1)) return;
      tone(92, 0.4, { type: "sine", vol: 0.36, to: 34 });
      noise(0.28, { vol: 0.24, freq: 420, to: 80, type: "lowpass" });
    },
    bomb: () => {
      if (!ready("bomb", 0.05)) return;
      noise(0.5, { vol: 0.55, freq: 900, to: 70, type: "lowpass" });
      tone(110, 0.45, { type: "sine", vol: 0.6, to: 30 });
    },
    zap: () => {
      if (!ready("zap", 0.05)) return;
      noise(0.22, { vol: 0.35, freq: 6000, to: 900, q: 0.7 });
      tone(1500, 0.2, { type: "sawtooth", vol: 0.08, to: 120 });
    },
    gift: () => {
      if (!ready("gift", 0.05)) return;
      [0, 2, 4].forEach((n, i) => tone(note(n, 523), 0.16, { vol: 0.15, at: i * 0.055 }));
    },
    lost: () => {
      if (!ready("lost", 0.1)) return;
      tone(300, 0.45, { type: "triangle", vol: 0.25, to: 90 });
    },
    heart: (force) => {
      if (!ready("heart", 0.3)) return;
      [[0, 1], [0.17, 0.7]].forEach(([at, k]) => {
        tone(78, 0.13, { type: "sine", vol: 0.34 * force * k, to: 44, at });
        tone(156, 0.06, { type: "triangle", vol: 0.07 * force * k, to: 80, at }); // da se cuje i na malim zvucnicima
      });
    },
    tick: () => ready("tick", 0.2) && tone(880, 0.05, { type: "square", vol: 0.08 }),
    clean: () => {
      if (!ready("clean", 0.2)) return;
      [0, 2, 4, 5, 7, 9].forEach((n, i) => tone(note(n, 392), 0.4, { vol: 0.16, at: i * 0.075 }));
    },
    timeUp: () => {
      if (!ready("timeUp", 0.2)) return;
      tone(260, 0.2, { type: "square", vol: 0.07 });
      tone(195, 0.35, { type: "square", vol: 0.07, at: 0.2 });
    },
    over: () => {
      if (!ready("over", 0.2)) return;
      [7, 5, 4, 2, 0].forEach((n, i) => tone(note(n, 196), 0.5, { vol: 0.2, at: i * 0.16 }));
    },
  };

  root.TAAudio = {
    wake,
    setMuted(m) {
      muted = m;
      if (out) out.gain.value = m ? 0 : LOUD;
    },
    play(name, arg) {
      if (sounds[name]) sounds[name](arg);
    },
  };
})(window);
