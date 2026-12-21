// Ponovi prijavu buga: node tools/replay.js reports/bug-MMDD-HHMMSS.json [koliko zadnjih koraka ispisati]
"use strict";
const fs = require("fs");
const G = require("../game.js");
const bug = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const tail = Number(process.argv[3] || 600);
console.log(bug.comment, "| mjesto na ploci:", bug.at, "| verzija:", bug.version, "| ekran:", bug.size);
const part = bug.record[bug.record.length - 1];
const s = JSON.parse(part.from);
part.log.forEach(([acts, soft, px, launch], i) => {
  G.step(s, { acts, soft: !!soft, px, launch: !!launch });
  if (i >= part.log.length - tail)
    for (const e of s.events) console.log(s.tick, JSON.stringify(e).slice(0, 160));
});
console.log("kraj:", s.phase, "runda", s.round, "bodovi", s.score, "| u prijavi:", bug.state.phase, bug.state.round, bug.state.score);
