// Instrumenti: marimba, kalimba, drvo i bubnjevi. Isti su u glazbi (music.js) i u zvukovima igre (audio.js),
// pa pogodena cigla i melodija zvuce kao da ih svira isti sastav. Sve nastaje u kodu, bez datoteka.
(function (root) {
  "use strict";
  const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (n) => (typeof n === "number" ? n : NAMES[n[0]] + 12 * (Number(n.slice(-1)) + 1));
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function rng(seed) {
    let s = seed;
    return (a, b) => a + ((s = (s * 16807) % 2147483647) / 2147483647) * (b - a);
  }

  // o: to (izlaz), step (sesnaestinka u sekundama, za jeku), room (duljina odjeka), seed, mixer (dB po instrumentu)
  function kit(ctx, o) {
    const { step, mixer } = o;
    const RATE = ctx.sampleRate;
    const rnd = rng(o.seed);
    const mix = ctx.createGain();
    mix.connect(o.to || ctx.destination);

    const noiseBuf = ctx.createBuffer(1, RATE, RATE);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = rnd(-1, 1);

    // prostor: kratka soba
    const ir = ctx.createBuffer(2, Math.floor(RATE * o.room), RATE);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < d.length; i++) {
        lp += 0.45 * (rnd(-1, 1) - lp);
        d[i] = lp * Math.pow(1 - i / d.length, 2.6);
      }
    }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    const verbIn = ctx.createGain();
    const verbCut = ctx.createBiquadFilter();
    verbCut.type = "highpass";
    verbCut.frequency.value = 220;
    verbIn.connect(verbCut).connect(verb).connect(mix);

    // jeka u ritmu pjesme
    const echoIn = ctx.createGain();
    const echo = ctx.createDelay(2);
    echo.delayTime.value = step * 3;
    const back = ctx.createGain();
    back.gain.value = 0.36;
    const dull = ctx.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = 2400;
    echoIn.connect(echo).connect(dull).connect(mix);
    dull.connect(back).connect(echo);
    dull.connect(verbIn);

    // jedan kanal za sve note s istim mjestom u prostoru: tisuce vlastitih bi racunanje usporile
    const strips = {};
    let who = ""; // instrument koji upravo svira, zbog njegove glasnoce u miksu
    function out(pan, verbAmt, echoAmt) {
      const g = ctx.createGain();
      const key = [who, Math.round((pan || 0) * 20), verbAmt, echoAmt].join();
      if (!strips[key]) strips[key] = strip(pan, verbAmt, echoAmt);
      g.connect(strips[key]);
      return g;
    }

    function strip(pan, verbAmt, echoAmt) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan || 0;
      p.connect(mix);
      const level = ctx.createGain();
      level.gain.value = Math.pow(10, (mixer[who] || 0) / 20);
      level.connect(p);
      if (verbAmt) {
        const s = ctx.createGain();
        s.gain.value = verbAmt;
        p.connect(s).connect(verbIn);
      }
      if (echoAmt) {
        const s = ctx.createGain();
        s.gain.value = echoAmt;
        p.connect(s).connect(echoIn);
      }
      return level;
    }

    function osc(type, f, t, end, to, vol) {
      const o = ctx.createOscillator();
      if (typeof type === "string") o.type = type;
      else o.setPeriodicWave(type);
      o.frequency.value = f;
      o.start(t);
      o.stop(end);
      if (vol === undefined) o.connect(to);
      else {
        const g = ctx.createGain();
        g.gain.value = vol;
        o.connect(g).connect(to);
      }
      return o;
    }

    // napad, pad prema sustainu, otpustanje
    function shape(p, t, a, v, sus, decay, end, rel) {
      p.value = 0; // inace je prvi uzorak na punoj glasnoci, pa sum klikne
      p.setValueAtTime(0, t);
      p.linearRampToValueAtTime(v, t + a);
      p.setTargetAtTime(v * sus, t + a, decay);
      p.setTargetAtTime(0, Math.max(end, t + a), rel);
      return Math.max(end, t + a) + rel * 7;
    }

    function lowpass(to, f, q) {
      const b = ctx.createBiquadFilter();
      b.type = "lowpass";
      b.frequency.value = f;
      b.Q.value = q || 0.5;
      b.connect(to);
      return b;
    }

    function hiss(t, dur, v, type, f, q, pan, attack, verbAmt) {
      const g = out(pan, verbAmt || 0, 0);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      const end = shape(g.gain, t, attack || 0.001, v, 0, dur / 3, t + dur, 0.01);
      src.connect(b).connect(g);
      src.start(t, rnd(0, 0.9));
      src.stop(end);
    }

    return {
      step,
      as: (n) => (who = n),
      bass(t, m, dur, v, cut) {
        const f = hz(m);
        const g = out(0, 0, 0);
        const end = shape(g.gain, t, 0.008, v, 0.6, 0.18, t + dur, 0.035);
        const lp = lowpass(g, cut || 420);
        osc("triangle", f, t, end, lp);
        osc("sawtooth", f, t, end, lp, 0.22);
        osc("sine", f, t, end, g, 0.5);
      },
      // marimba
      mallet(t, m, v, pan) {
        const f = hz(m);
        const g = out(pan, 0.22, 0);
        const ring = 0.16 * Math.pow(440 / f, 0.45);
        const end = shape(g.gain, t, 0.002, v, 0, ring, t + ring * 6, 0.02);
        osc("sine", f, t, end, g);
        const top = ctx.createGain();
        top.gain.setValueAtTime(0.4, t);
        top.gain.setTargetAtTime(0, t, 0.022);
        top.connect(g);
        osc("sine", f * 3.93, t, Math.min(end, t + 0.2), top);
      },
      // kalimba: melodija uz marimbu
      pluck(t, m, dur, v, pan) {
        const f = hz(m);
        const g = out(pan, 0.3, 0.38);
        const end = shape(g.gain, t, 0.002, v, 0.05, 0.22, t + dur, 0.12);
        osc("sine", f, t, end, g);
        osc("triangle", f, t, end, lowpass(g, 2600), 0.5);
        const top = ctx.createGain();
        top.gain.setValueAtTime(0.22, t);
        top.gain.setTargetAtTime(0, t, 0.03);
        top.connect(g);
        osc("sine", f * 5.4, t, Math.min(end, t + 0.25), top);
      },
      kick(t, v, low) {
        const g = out(0, 0, 0);
        const end = shape(g.gain, t, 0.002, v, 0, 0.075, t + 0.26, 0.02);
        const o = osc("sine", 60, t, end, g);
        o.frequency.setValueAtTime(low ? 105 : 150, t);
        o.frequency.exponentialRampToValueAtTime(low ? 48 : 50, t + 0.09);
        hiss(t, 0.012, v * 0.12, "lowpass", 2600, 0.5, 0);
      },
      wood(t, v, high, pan) {
        const g = out(pan || 0, 0.25, 0);
        const end = shape(g.gain, t, 0.001, v, 0, 0.022, t + 0.09, 0.01);
        osc("sine", high ? 1046 : 784, t, end, g);
        osc("sine", (high ? 1046 : 784) * 2.6, t, end, g, 0.25);
      },
      shaker: (t, v) => hiss(t, 0.06, v, "bandpass", 5600, 0.9, -0.25, 0.012),
      clap(t, v) {
        [0, 0.011, 0.023].forEach((d) => hiss(t + d, d > 0.02 ? 0.13 : 0.012, v, "bandpass", 1500, 1.1, 0, 0.001, 0.3));
      },
      conga(t, f, v, pan) {
        const g = out(pan, 0.2, 0);
        const end = shape(g.gain, t, 0.002, v, 0, 0.07, t + 0.3, 0.02);
        const o = osc("sine", f, t, end, g);
        o.frequency.setValueAtTime(f * 1.25, t);
        o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
        hiss(t, 0.014, v * 0.3, "bandpass", 1900, 0.8, pan);
      },
      // kucanje drva o drvo: sto nizi ton i dulje trajanje, to veci komad
      knock(t, f, dur, v, pan) {
        const g = out(pan || 0, 0.12, 0);
        const end = shape(g.gain, t, 0.001, v, 0, dur / 3, t + dur, 0.01);
        const o1 = osc("sine", f, t, end, g);
        o1.frequency.setValueAtTime(f * 1.12, t);
        o1.frequency.exponentialRampToValueAtTime(f, t + 0.012);
        const top = ctx.createGain();
        top.gain.setValueAtTime(0.5, t);
        top.gain.setTargetAtTime(0, t, dur / 9);
        top.connect(g);
        osc("sine", f * 2.71, t, end, top);
        osc("triangle", f * 5.15, t, end, top, 0.35);
        hiss(t, 0.008, v * 0.5, "bandpass", Math.min(5200, f * 7), 0.8, pan || 0);
      },
      // duboki udarac koji pada u ton, za velike stvari
      boom(t, from, to, dur, v) {
        const g = out(0, 0.15, 0);
        const end = shape(g.gain, t, 0.002, v, 0, dur / 3, t + dur, 0.02);
        const o1 = osc("sine", from, t, end, g);
        o1.frequency.setValueAtTime(from, t);
        o1.frequency.exponentialRampToValueAtTime(to, t + dur * 0.7);
      },
      // sum koji klizi: zamah, fitilj, prasina
      whoosh(t, dur, v, from, to, q, attack, type) {
        const g = out(0, 0.1, 0);
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        const b = ctx.createBiquadFilter();
        b.type = type || "bandpass";
        b.Q.value = q;
        b.frequency.setValueAtTime(from, t);
        b.frequency.exponentialRampToValueAtTime(to, t + dur);
        const end = shape(g.gain, t, attack || 0.002, v, 0, dur / 3, t + dur, 0.02);
        src.connect(b).connect(g);
        src.start(t, rnd(0, 0.9));
        src.stop(end);
      },
      // pucanje: nekoliko sitnih iverja jedno za drugim
      crack(t, n, v, spread) {
        for (let i = 0; i < n; i++) hiss(t + (i ? rnd(0.1, 1) * spread : 0), rnd(0.004, 0.012), v * rnd(0.4, 1), "bandpass", rnd(1300, 3600), 1.4, rnd(-0.3, 0.3));
      },
      rnd,
    };
  }

  root.TASynth = { kit, midi, hz };
})(window);
