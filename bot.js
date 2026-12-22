// Bot koji igra cijele partije kroz isti step() kao i igrac. Igra u pozadini pocetnog izbornika i sluzi
// za mjerenje i invarijante, ne za procjenu zabave.
(function () {
const G = typeof require === "undefined" ? window.TAGame : require("./game.js");

function lcg(seed) {
  let x = seed >>> 0;
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// skill 0..1: koliko dobro slaze i koliko precizno hvata loptu
function makeBot(seed, skill, px = 5) {
  const rnd = lcg(seed);
  let plan = null;
  let planFor = null;
  let aimOff = 0;

  function evaluate(s, cells) {
    const g = s.grid.map((row) => row.map((c) => (c ? 1 : 0)));
    for (const [x, y] of cells) if (y < G.H) g[y][x] = 1;
    let holes = 0;
    let bump = 0;
    let full = 0;
    let max = 0;
    let prev = null;
    for (let c = 0; c < G.W; c++) {
      let h = 0;
      for (let r = G.H - 1; r >= 0; r--) if (g[r][c]) { h = r + 1; break; }
      for (let r = 0; r < h; r++) if (!g[r][c]) holes++;
      if (prev !== null) bump += Math.abs(h - prev);
      prev = h;
      max = Math.max(max, h);
    }
    for (const row of g) if (row.every(Boolean)) full++;
    return full * 3 - holes * 4 - bump * 0.6 - max * 1.5;
  }

  function think(s) {
    let best = null;
    for (let rot = 0; rot < 4; rot++) {
      for (let x = -1; x <= G.W; x++) {
        const p = { k: s.piece.k, rot, x, y: G.H - 2 };
        if (!G.fits(s, p)) continue;
        while (G.fits(s, { ...p, y: p.y - 1 })) p.y--;
        const score = evaluate(s, G.pieceCells(p)) + (rnd() - 0.5) * 14 * (1 - skill);
        if (!best || score > best.score) best = { score, rot, x };
      }
    }
    return best;
  }

  return function input(s) {
    if (s.phase === "build") {
      const key = s.nextId + s.piece.k;
      if (planFor !== key) {
        planFor = key;
        plan = think(s);
      }
      if (s.tick % 8) return { acts: [] };
      if (!plan) return { acts: ["drop"] };
      if (s.piece.rot !== plan.rot) return { acts: ["cw"] };
      if (s.piece.x < plan.x) return { acts: ["right"] };
      if (s.piece.x > plan.x) return { acts: ["left"] };
      return { acts: ["drop"] };
    }
    if (s.phase === "break") {
      const down = s.balls.filter((b) => b.vy > 0 && !b.stuck).sort((a, b) => b.y - a.y)[0];
      if (!down) aimOff = (rnd() - 0.5) * 2 * (0.8 + (1 - skill) * 0.9);
      const target = down ? down.x + aimOff * (s.paddle.w / 2) : px;
      const max = (10 + 14 * skill) * G.TICK;
      px += Math.max(-max, Math.min(max, target - px));
      return { acts: [], px, launch: s.balls.some((b) => b.stuck) && s.tick % 40 === 0 };
    }
    return { acts: [] };
  };
}

function play(seed, skill, opts = {}) {
  const s = G.newGame(seed);
  const bot = makeBot(seed ^ 0x9e3779b9, skill);
  const rounds = [];
  let breakStart = 0;
  let buildStart = 0;
  let wall = 0;
  const limit = opts.maxTicks || 120 * 60 * 60;
  while (s.phase !== "over" && s.tick < limit && s.round <= (opts.maxRounds || 99)) {
    G.step(s, bot(s));
    if (opts.each) opts.each(s);
    for (const e of s.events) {
      if (e.type === "flip" && e.to === "break") {
        wall = G.countBricks(s);
        rounds.push({ build: (s.tick - buildStart) * G.TICK, wall, hot: s.hot.filter(Boolean).length });
        breakStart = s.tick;
      }
      if (e.type === "roundEnd") {
        Object.assign(rounds[rounds.length - 1], {
          brk: (s.tick - breakStart) * G.TICK, clean: e.clean, rest: e.rest,
        });
        buildStart = s.tick;
      }
    }
  }
  return { s, rounds };
}

// Argumenti oblika kljuc=broj mijenjaju CFG za probu, npr. giftsPerBag=3
function tune(args) {
  for (const arg of args) {
    const [key, value] = arg.split("=");
    if (!(key in G.CFG)) throw new Error("nema takve brojke u CFG: " + key);
    G.CFG[key] = Number(value);
  }
}

if (typeof module !== "undefined") module.exports = { makeBot, play, tune };
else window.TABot = { makeBot, play };
})();
