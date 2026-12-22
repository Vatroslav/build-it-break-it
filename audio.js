// Zvukovi igre. Sviraju ih isti instrumenti kao glazbu (synth.js): marimba, kalimba, drvo i bubnjevi.
(function (root) {
  "use strict";
  const LOUD = 0.75;
  let ac = null;
  let out = null;
  let k = null;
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
      k = root.TASynth.kit(ac, { to: out, step: 0.13, room: 0.8, seed: 5, mixer: GAIN });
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

  // Pentatonika C-dura, ista u kojoj je i glazba: niz pogodaka se penje i uvijek pase uz nju.
  const SCALE = [0, 2, 4, 7, 9];
  const note = (n, base) => base + 12 * Math.floor(n / 5) + SCALE[n % 5];
  const C4 = 60;

  // t je pocetak u sekundama; kratki zvukovi su kucanje drva, tonovi su marimba
  const sounds = {
    move: (t) => k.knock(t, 520, 0.03, 0.05),
    rotate: (t) => {
      k.knock(t, 640, 0.03, 0.07);
      k.knock(t + 0.032, 830, 0.03, 0.06);
    },
    hold: (t) => {
      k.knock(t, 470, 0.05, 0.13, -0.3);
      k.knock(t + 0.075, 350, 0.06, 0.13, -0.3);
    },
    // komad drva sjedne na zid
    lock: (t, hard) => {
      k.knock(t, hard ? 190 : 260, hard ? 0.13 : 0.08, hard ? 0.34 : 0.2);
      if (!hard) return;
      k.boom(t, 130, 58, 0.16, 0.34);
      k.knock(t + 0.018, 410, 0.05, 0.1);
    },
    // red je pun: fitilj zasisti, marimba javi koliko redova
    hot: (t, n) => {
      k.whoosh(t, 0.5, 0.09, 5200, 4600, 3);
      for (let i = 0; i < 2 + n; i++) k.mallet(t + i * 0.07, note(i * 2, C4 + 7), 0.17, 0);
    },
    // Bubnjevi najave okretanje i u ritmu glazbe dovedu do slijetanja (clunk). Prema razbijanju se penju i udvostruce,
    // prema slaganju se spustaju. land: sekundi do slijetanja, step: sesnaestinka dijela koji dolazi
    flip: (t, { land, step, up }) => {
      k.whoosh(t + 0.1, 0.8, 0.12, 260, 1100, 0.8, 0.3);
      const hits = [];
      for (let i = up ? 0.5 : 1; land - i * step > 0.08; i += up && i < 3 ? 0.5 : 1) hits.unshift(i * step);
      hits.forEach((before, i) => {
        const p = i / (hits.length - 1);
        k.conga(t + land - before, 92 + 80 * (up ? p : 1 - p), 0.05 + 0.15 * p, i % 2 ? 0.25 : -0.25);
      });
      k.as("clunk");
      sounds.clunk(t + land);
    },
    clunk: (t) => {
      k.boom(t, 118, 40, 0.34, 0.6);
      k.knock(t, 150, 0.16, 0.34);
      k.knock(t + 0.045, 265, 0.09, 0.16, 0.3);
    },
    launch: (t) => {
      k.mallet(t, C4 + 7, 0.16, 0);
      k.mallet(t + 0.06, C4 + 12, 0.2, 0);
    },
    paddle: (t, off) => k.conga(t, 165 + 60 * Math.abs(off), 0.3, off * 0.4),
    wall: (t) => k.knock(t, 1250, 0.02, 0.06),
    brick: (t, chain) => {
      k.mallet(t, note(Math.min(chain, 19), C4), 0.24, 0);
      k.crack(t, 3, 0.16, 0.035);
    },
    // cijeli red: niz preko marimbe odozgo prema dolje i drvo koje puca
    row: (t) => {
      for (let i = 0; i < 9; i++) k.mallet(t + i * 0.026, note(13 - i, C4), 0.16, -0.4 + i * 0.1);
      k.crack(t, 14, 0.3, 0.26);
      k.boom(t, 150, 42, 0.42, 0.5);
    },
    // zid odleti pa ga povuce gore; blokovi tresnu jedan za drugim, svaki malo vise, a zadnji zatvori zid
    pull: (t, rows) => {
      if (rows) k.whoosh(t + 0.05, 0.4, 0.5, 200, 1600, 1.2, 0.05);
      else k.boom(t, 120, 240, 0.16, 0.14);
    },
    slam: (t, n) => {
      const f = 170 * Math.pow(1.06, Math.min(n, 16));
      k.knock(t, f, 0.09, 0.3, n % 2 ? 0.2 : -0.2);
      k.boom(t, f * 0.7, f * 0.35, 0.1, 0.16);
    },
    shut: (t) => {
      k.boom(t, 105, 36, 0.42, 0.42);
      k.knock(t, 128, 0.18, 0.26);
    },
    bomb: (t) => {
      k.boom(t, 130, 30, 0.5, 0.6);
      k.whoosh(t, 0.5, 0.5, 900, 70, 0.7, 0.002, "lowpass");
      k.crack(t + 0.03, 12, 0.3, 0.3);
    },
    zap: (t) => {
      for (let i = 0; i < 8; i++) k.mallet(t + i * 0.019, note(18 - i * 2, C4), 0.13, i % 2 ? 0.4 : -0.4);
      k.whoosh(t, 0.22, 0.24, 6000, 900, 0.7);
    },
    gift: (t) => [0, 2, 4].forEach((n, i) => k.pluck(t + i * 0.06, note(n, C4 + 12), 0.2, 0.17, 0)),
    lost: (t) => [196, 147, 98].forEach((f, i) => k.conga(t + i * 0.12, f, 0.32, 0)),
    heart: (t, force) => [[0, 1], [0.17, 0.7]].forEach(([at, v]) => {
      k.boom(t + at, 78, 44, 0.16, 0.36 * force * v);
      k.conga(t + at, 98, 0.07 * force * v, 0); // da se cuje i na malim zvucnicima
    }),
    tick: (t) => k.knock(t, 980, 0.035, 0.14),
    clean: (t) => [0, 2, 4, 5, 7, 9].forEach((n, i) => {
      k.mallet(t + i * 0.075, note(n, C4 + 7), 0.2, -0.3 + i * 0.12);
      k.pluck(t + i * 0.075, note(n, C4 + 7), 0.3, 0.06, 0);
    }),
    timeUp: (t) => {
      k.mallet(t, C4 - 3, 0.24, 0);
      k.mallet(t + 0.2, C4 - 8, 0.26, 0);
      k.knock(t + 0.2, 160, 0.14, 0.2);
    },
    over: (t) => [7, 5, 4, 2, 0].forEach((n, i) => {
      k.mallet(t + i * 0.17, note(n, C4 - 5), 0.24, 0);
      k.mallet(t + i * 0.17, note(n, C4 - 17), 0.16, 0);
    }),
  };

  const GAP = {
    move: 0.02, rotate: 0.02, hold: 0.05, lock: 0.03, hot: 0.05, flip: 0.3, clunk: 0.2, launch: 0.05, paddle: 0.03,
    wall: 0.04, brick: 0.025, row: 0.05, pull: 0.1, slam: 0.022, shut: 0.1, bomb: 0.05, zap: 0.05, gift: 0.05, lost: 0.1,
    heart: 0.25, tick: 0.2, clean: 0.2, timeUp: 0.2, over: 0.2,
  };
  // Pojacanje po zvuku, izmjereno da svaki bude glasan kao dosadasnji.
  const GAIN = {
    rotate: -1.5, hold: 1.5, lock: 2.5, hot: -3, flip: -4, clunk: 1.5, launch: -3, wall: 2, brick: -3, row: 1.5, pull: 2,
    slam: 2, bomb: 2, gift: -7, heart: 1, clean: -5, timeUp: -7, over: -3,
  };

  root.TAAudio = {
    wake,
    context: () => ac,
    setMuted(m) {
      muted = m;
      if (out) out.gain.value = m ? 0 : LOUD;
    },
    play(name, arg) {
      if (!sounds[name] || !ready(name, GAP[name])) return;
      k.as(name);
      sounds[name](ac.currentTime, arg);
    },
  };
})(window);
