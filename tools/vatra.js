// node tools/vatra.js [partija] [kljuc=broj ...] - koliko rundi traje partija igraca koji igra priblizno kao Vatra
// Primjer: node tools/vatra.js 40 fallPerRound=0.6
// Namjesten na njegov zapis (0.12.0-0.20.0, 71 runda): u 20.-30. rundi po tadasnjim brojkama gubi 3,3 lopte po
// rundi kao i on, a ostavi 13 polja (on 12). Na punoj brzini razbija nesto bolje od njega. Slaze brze od njega, pa trajanje u minutama ne ispisuje.
"use strict";
const G = require("../game.js");
const { makeDemoBot, HUMAN, tune } = require("../bot.js");

const WHO = Object.assign({}, HUMAN, { slip: 0.3, late: 0.4, rest: [0.05, 0.05], min: [0.15, 0.4] });
const THINK = 0.17; // sekundi od pojave bloka do prvog pritiska; red cekanja vidi unaprijed
const KEY = 0.075; // sekundi izmedu pritisaka
const NOISE = 6; // koliko cesto izabere losije mjesto
const FULL = (1 << G.W) - 1;

// Svaki polozaj bloka kao redovi bitova, pomaknut do lijevog ruba
const SPOTS = {};
for (const k of G.KINDS) {
  SPOTS[k] = [];
  for (let rot = 0; rot < 4; rot++) {
    const cells = G.shapeCells(k, rot);
    const left = Math.min(...cells.map((c) => c[0]));
    const low = Math.min(...cells.map((c) => c[1]));
    const wide = Math.max(...cells.map((c) => c[0])) - left;
    const rows = [];
    for (const [x, y] of cells) rows[y - low] = (rows[y - low] || 0) | (1 << (x - left));
    for (let c = 0; c + wide < G.W; c++) SPOTS[k].push({ rot, x: c - left, rows: rows.map((m) => m << c) });
  }
}

function drop(rows, spot) {
  let y = G.H;
  while (y > 0 && spot.rows.every((m, i) => !((rows[y - 1 + i] || 0) & m))) y--;
  const next = rows.slice();
  spot.rows.forEach((m, i) => (next[y + i] = (next[y + i] || 0) | m));
  return next;
}

function value(rows) {
  let holes = 0;
  let bump = 0;
  let top = 0;
  let prev = null;
  for (let c = 0; c < G.W; c++) {
    let h = rows.length;
    while (h > 0 && !((rows[h - 1] >> c) & 1)) h--;
    for (let r = 0; r < h; r++) if (!((rows[r] >> c) & 1)) holes++;
    if (prev !== null) bump += Math.abs(h - prev);
    prev = h;
    top = Math.max(top, h);
  }
  const full = rows.filter((r) => r === FULL).length;
  const near = Math.max(0, top - G.LIMIT + 3) * 12 + Math.max(0, top - G.LIMIT) * 200;
  return full * 3 - holes * 4 - bump * 0.6 - top * 1.5 - near;
}

function run(seed) {
  let x = seed >>> 0;
  const rnd = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
  const s = G.newGame(seed);
  const hit = makeDemoBot(seed ^ 77, WHO);
  let id = null;
  let plan = null;
  let born = 0;
  let next = 0;
  let rest = 0;
  let lost = 0;

  function choose() {
    const rows = s.grid.map((r) => r.reduce((m, c, i) => m | (c ? 1 << i : 0), 0));
    let best = null;
    for (const spot of SPOTS[s.piece.k]) {
      const after = drop(rows, spot);
      let v = s.left > 1 ? Math.max(...SPOTS[s.queue[0].k].map((q) => value(drop(after, q)))) : value(after);
      v += (rnd() - 0.5) * NOISE;
      if (!best || v > best.v) best = { v, spot };
    }
    return best.spot;
  }

  function build() {
    if (id !== s.nextId + s.piece.k) {
      id = s.nextId + s.piece.k;
      plan = choose();
      born = s.tick;
      next = THINK * (0.6 + 0.8 * rnd());
    }
    const t = (s.tick - born) * G.TICK;
    if (t < next) return { acts: [] };
    next = t + KEY * (0.7 + 0.6 * rnd());
    const p = s.piece;
    if (p.rot !== plan.rot) return { acts: [(plan.rot - p.rot + 4) % 4 === 3 ? "ccw" : "cw"] };
    if (p.x !== plan.x) return { acts: [p.x < plan.x ? "right" : "left"] };
    return { acts: ["drop"] };
  }

  while (s.phase !== "over" && s.round <= 100) {
    G.step(s, s.phase === "build" ? build() : hit(s));
    for (const e of s.events) {
      if (e.type === "lost") lost++;
      if (e.type === "roundEnd") rest = e.rest;
    }
  }
  return { round: s.round, rest, lost: lost / s.round, over: s.phase === "over" };
}

tune(process.argv.slice(3));
const N = Number(process.argv[2] || 40);
const runs = Array.from({ length: N }, (_, i) => run(5000 + i)).sort((a, b) => a.round - b.round);
const at = (p) => runs[Math.min(N - 1, Math.floor(p * N))].round;
console.log(`partija ${N}, zavrsilo ih ${runs.filter((r) => r.over).length} (do 100. runde)`);
console.log(`zadnja runda: najkraca ${runs[0].round}, cetvrtina do ${at(0.25)}, polovica do ${at(0.5)}, tri cetvrtine do ${at(0.75)}, najdulja ${runs[N - 1].round}`);
console.log(`kraj nakon loseg razbijanja (ostalo 25 ili vise polja): ${runs.filter((r) => r.over && r.rest >= 25).length} od ${N}`);
console.log(`izgubljenih lopti po rundi ${(runs.reduce((a, r) => a + r.lost, 0) / N).toFixed(1)}`);
