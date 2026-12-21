// node tools/gifts.js [broj partija] - koliko koji dar stvarno vrijedi.
// Kad bot uhvati dar, isti trenutak se odigra dvaput: s darom i bez njega. Razlika je ucinak dara.
"use strict";
const G = require("../game.js");
const { makeBot, play } = require("./bot.js");
const N = Number(process.argv[2] || 40);
// Ostali argumenti mijenjaju CFG za probu: node tools/gifts.js 40 zapCount=3 pierceRows=3
for (const arg of process.argv.slice(3)) {
  const [key, value] = arg.split("=");
  if (!(key in G.CFG)) console.log("novi kljuc u CFG:", key);
  G.CFG[key] = Number(value);
}
const WINDOW = 8; // sekundi nakon hvatanja
const clone = (s) => JSON.parse(JSON.stringify(s));
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

function rest(from, seed, skill, seconds) {
  const s = clone(from);
  const bot = makeBot(seed, skill, s.paddle.x);
  for (let i = 0; i < seconds * 120 && s.phase === "break"; i++) G.step(s, bot(s));
  return s.phase === "break" ? G.countBricks(s) : s.clean ? 0 : G.countBricks(s);
}

for (const skill of [0.4, 0.8]) {
  const data = Object.fromEntries(G.KINDS.map((k) => [k, []]));
  for (let i = 0; i < N; i++) {
    let before = null;
    play(3000 + i, skill, {
      maxRounds: 16,
      each: (s) => {
        const got = s.events.filter((e) => e.type === "gift");
        if (got.length === 1 && before && s.phase === "break") {
          const wall = G.countBricks(before);
          if (wall >= 12) {
            const without = clone(before);
            without.gifts = without.gifts.filter((g) => g.k !== got[0].kind || g.y < G.CFG.paddleY - 1);
            G.step(without, { acts: [], px: s.paddle.x });
            const now = wall - G.countBricks(s);
            const a = rest(s, i, skill, WINDOW);
            const b = rest(without, i, skill, WINDOW);
            data[got[0].kind].push({ wall, now, gain: b - a, share: (b - a) / wall, all: a === 0 });
          }
        }
        before = s.phase === "break" && s.gifts.some((g) => g.y > G.CFG.paddleY - 0.6) ? clone(s) : null;
      },
    });
  }
  console.log(`\nvjestina ${skill}: ucinak dara u ${WINDOW} s nakon hvatanja (zid od 12 blokova navise)`);
  for (const k of G.KINDS) {
    const d = data[k];
    console.log(
      `  ${k} (n=${String(d.length).padStart(3)}): odmah srusi ${avg(d.map((x) => x.now)).toFixed(1)}, ` +
        `u ${WINDOW} s vise nego bez dara ${avg(d.map((x) => x.gain)).toFixed(1)} polja ` +
        `(${(100 * avg(d.map((x) => x.share))).toFixed(0)} % zida od ${avg(d.map((x) => x.wall)).toFixed(0)}), ` +
        `ploca ociscena u ${(100 * avg(d.map((x) => (x.all ? 1 : 0)))).toFixed(0)} %`
    );
  }
}
