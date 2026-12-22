// node tools/runs.js [verzija]      - Vatrine partije iz runs/partije.jsonl
// node tools/runs.js bot [koliko]   - ista tablica za bota, za usporedbu
"use strict";
const fs = require("fs");
const path = require("path");
const G = require("../game.js");
const Stats = require("../stats.js");
const { play } = require("../bot.js");
const NAMES = { I: "Proboj", O: "Bomba", T: "Tri lopte", S: "Ljepljivi reket", Z: "Munja", L: "Dugi reket", J: "Jos vremena" };
const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
const arg = process.argv[2];

function botRuns(n) {
  return Array.from({ length: n }, (_, i) => {
    let log = null;
    play(500 + i, 0.6, { each: (s) => Stats.note(log || (log = Stats.make(s, "bot")), s, "bot") });
    return log;
  });
}

const file = path.join(__dirname, "../runs/partije.jsonl");
let logs;
if (arg === "bot") logs = botRuns(Number(process.argv[3] || 20));
else if (fs.existsSync(file)) {
  // ista partija se salje vise puta dok traje: vrijedi zadnji zapis
  const bySeed = new Map();
  for (const line of fs.readFileSync(file, "utf8").trim().split("\n")) {
    const l = JSON.parse(line);
    bySeed.set(l.seed, l);
  }
  logs = [...bySeed.values()];
}
else {
  console.log("Jos nema nijedne partije (runs/partije.jsonl).");
  process.exit();
}
const wanted = (v) => !arg || arg === "bot" || v === arg;
logs = logs.filter((l) => !l.dev);
const mine = logs.filter((l) => wanted(l.version));
const whole = mine.filter((l) => l.end === "kraj" && !l.partial);
const rounds = mine.flatMap((l) => l.rounds.filter((r) => r.rest !== undefined));
console.log(`partija ${mine.length}, od pocetka do kraja ${whole.length}, rundi ${rounds.length}`);
for (const l of mine)
  console.log(
    `  ${l.date || ""} v${l.version}: runda ${l.rounds.length}, ${(l.tick / 7200).toFixed(1)} min, ${l.score} bodova` +
      (l.end === "kraj" ? "" : `, ${l.end || "jos traje"}`) + (l.partial ? ", bez pocetka" : "")
  );
if (rounds.length)
  console.log(
    `po rundi: slaganje ${(sum(rounds, (r) => r.build) / rounds.length).toFixed(0)} s, razbijanje ${(sum(rounds, (r) => r.brk) / rounds.length).toFixed(0)} s, ` +
      `ocisceno ${((100 * rounds.filter((r) => r.clean).length) / rounds.length).toFixed(0)} %, ` +
      `ostane ${(sum(rounds, (r) => r.rest) / rounds.length).toFixed(1)}, ` +
      `izgubljenih lopti ${(sum(rounds, (r) => r.lost) / rounds.length).toFixed(2)}`
  );
// Usporedba s prosjekom partije vara: darovi se hvataju bas kad ima najvise zida. Zato je mjerilo
// Jos vremena, koje se hvata u istim okolnostima, a samo nista ne rusi.
const caught = (k) => logs.flatMap((l) => l.gifts).filter((g) => g.k === k && wanted(g.v));
const neutral = caught("J").length ? sum(caught("J"), (g) => g.after) / caught("J").length : NaN;
console.log("\npojacanje          palo  uhvaceno  srusi samo   u 8 s  vise od Jos vremena");
for (const k of G.KINDS) {
  const got = caught(k);
  const avg = (f) => (got.length ? (sum(got, f) / got.length).toFixed(1) : "-");
  console.log(
    NAMES[k].padEnd(17) +
      String(sum(mine, (l) => l.dropped[k] || 0)).padStart(6) +
      String(got.length).padStart(10) +
      ("IOZ".includes(k) ? avg((g) => g.direct) : "-").padStart(12) +
      avg((g) => g.after).padStart(8) +
      (Number.isNaN(neutral) ? "-" : avg((g) => g.after - neutral)).padStart(21)
  );
}
