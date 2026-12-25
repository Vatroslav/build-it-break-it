// Botovi koji igraju cijele partije kroz isti step() kao i igrac. makeBot sluzi za mjerenje i invarijante,
// ne za procjenu zabave. makeDemoBot igra u pozadini pocetnog izbornika i mora izgledati kao covjek.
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

// Slaze kao makeBot, a razbija kao covjek: reket ima ubrzanje, na loptu reagira sa zakasnjenjem i ponekad je
// promasi, a loptu na reketu prvo odnese tamo odakle ima sto pogoditi.
const HUMAN = {
  late: 0.13, // koliko cesto se trgne tek kad je lopta vec blizu
  slip: 0.04, // koliko cesto krivo procijeni gdje ce pasti
  top: 24, // najveca brzina reketa, celija u sekundi
  push: 190, // ubrzanje
  rest: [0.3, 0.7], // koliko sekundi s loptom na reketu stoji na mjestu
  min: [0.7, 1.3], // koliko je najmanje drzi
};

function makeDemoBot(seed, who = HUMAN) {
  const build = makeBot(seed, 0.8);
  const rnd = lcg(seed ^ 0x51ed270b);
  const between = (a, b) => a + rnd() * (b - a);
  const { CFG, TICK, W, H } = G;
  const floor = CFG.paddleY - CFG.ballBox;
  let px = null;
  let v = 0;
  let eye = null; // lopta koju prati i kako ju je procijenio
  let hold = null; // lopta na reketu: kamo je nosi i kad je pusta

  // Mjesto pada bez blokova na putu, s odbijanjem od zidova
  function landing(b) {
    const lo = CFG.ballBox;
    const span = W - 2 * lo;
    const x = b.x + (b.vx / b.vy) * (floor - b.y) - lo;
    const m = ((x % (2 * span)) + 2 * span) % (2 * span);
    return lo + (m > span ? 2 * span - m : m);
  }

  // Odakle ispucati da lopta ravno pogodi neki blok s donjeg ruba, najradije onaj s pojacanjem
  function spot(s, b) {
    const slope = Math.tan(b.off * CFG.maxAngle);
    const all = [];
    for (let c = 0; c < W; c++) {
      let r = H - 1;
      while (r >= 0 && !s.grid[r][c]) r--;
      if (r < 0) continue;
      const x = c + 0.5 - slope * (floor - r - 1) - (b.off * s.paddle.w) / 2;
      if (x > s.paddle.w / 2 && x < W - s.paddle.w / 2) all.push({ x, gift: s.grid[r][c].gift });
    }
    const gifts = all.filter((q) => q.gift);
    const from = gifts.length && rnd() < 0.7 ? gifts : all;
    return from.length ? from[Math.floor(rnd() * from.length)].x : between(2, W - 2);
  }

  // Najblize pojacanje do kojeg jos stize
  function prize(s) {
    let best = null;
    for (const g of s.gifts) {
      const t = (CFG.paddleY + 0.2 - g.y) / CFG.giftSpeed;
      if (t < 0 || Math.abs(g.x - px) - s.paddle.w / 2 > who.top * 0.7 * t) continue;
      if (!best || t < best.t) best = { x: g.x, t };
    }
    return best;
  }

  return function input(s) {
    if (s.phase !== "break") {
      px = eye = hold = null;
      return build(s);
    }
    if (px === null) {
      px = s.paddle.x;
      v = 0;
    }
    const speed = G.ballPace(s);
    const down = s.balls.filter((b) => b.vy > 0 && !b.stuck).sort((a, b) => b.y - a.y)[0];
    const stuck = s.balls.find((b) => b.stuck);
    const gift = prize(s);
    const half = s.paddle.w / 2;
    let target = px;
    let top = who.top;
    let launch = false;

    if (stuck) {
      if (!hold || hold.ball !== stuck) hold = { ball: stuck, x: spot(s, stuck), t: 0, n: 1, rest: between(...who.rest), min: between(...who.min) };
      hold.t += TICK;
      const n = s.balls.filter((b) => b.stuck).length;
      if (n > hold.n) hold.min = hold.t + between(0.6, 0.9); // sjela je jos jedna lopta
      hold.n = n;
      target = hold.x;
      top = 9;
      if (Math.abs(px - hold.x) < 0.15) hold.rest -= TICK;
      launch = hold.t > hold.min && (hold.rest <= 0 || hold.t > 2.2);
      if (gift && hold.t < 3) {
        // s loptom na reketu nema zurbe: prvo pokupi pojacanje
        target = gift.x;
        top = who.top * 0.6;
        launch = false;
      }
    } else hold = null;

    if (down) {
      const left = (floor - down.y) / (down.vy * speed * down.sp); // sekundi do reketa
      if (!eye || eye.ball !== down) {
        const slip = rnd() < who.slip;
        eye = {
          ball: down, wait: between(0.06, 0.2), until: rnd() < who.late ? between(0.12, 0.26) : 9,
          dare: between(0.5, 1.05), // koliko riskira zbog pojacanja
          off: between(-0.75, 0.75), guess: between(-1.6, 1.6),
          miss: slip ? (rnd() < 0.5 ? -1 : 1) * between(0.35, 0.9) : 0,
        };
      }
      eye.wait -= TICK;
      if (eye.wait <= 0 && left < eye.until && (!stuck || left < 0.5)) {
        // sto je lopta bliza, to je procjena bolja
        target = landing(down) + eye.guess * Math.min(1, left * 1.4) - (eye.miss ? Math.sign(eye.miss) * half + eye.miss : eye.off * half);
        top = who.top;
        launch = false;
      }
      if (gift) {
        const land = landing(down);
        const apart = Math.abs(land - gift.x) - half * 1.6;
        // oboje stane na reket, ili se poslije pojacanja stigne vratiti na loptu; inace je lopta vaznija
        if (apart <= 0) target = Math.max(land - half * 0.8, Math.min(land + half * 0.8, gift.x));
        else if (gift.t < left && apart < who.top * eye.dare * (left - gift.t)) target = gift.x;
      }
    } else {
      eye = null;
      // dok lopta ide gore, polako se vraca prema njoj
      const up = s.balls.find((b) => !b.stuck);
      if (gift && !stuck) {
        target = gift.x;
        top = who.top * 0.6;
      } else if (up && !stuck) {
        target = W / 2 + (up.x - W / 2) * 0.6;
        top = 7;
      }
    }

    const want = Math.max(-top, Math.min(top, (target - px) * 11));
    v += Math.max(-who.push * TICK, Math.min(who.push * TICK, want - v));
    px += v * TICK;
    const edge = s.paddle.w / 2;
    if (px < edge || px > W - edge) {
      px = Math.max(edge, Math.min(W - edge, px));
      v = 0;
    }
    return { acts: [], px, launch };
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

if (typeof module !== "undefined") module.exports = { makeBot, makeDemoBot, HUMAN, play, tune };
else window.TABot = { makeBot, makeDemoBot, play };
})();
