// node tools/measure.js [broj partija] - kako partija raste po rundama za tri razine vjestine
const { play, tune } = require("./bot.js");
tune(process.argv.slice(3)); // npr. node tools/measure.js 40 giftsPerBag=3
const N = Number(process.argv[2] || 40);
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
for (const skill of [0.3, 0.6, 0.9]) {
  const runs = [];
  for (let i = 0; i < N; i++) runs.push(play(1000 + i, skill, { maxRounds: 30 }));
  const last = runs.map((r) => r.s.round);
  const minutes = runs.map((r) => (r.s.tick / 120 / 60));
  console.log(
    `\nvjestina ${skill}: runda na kraju ${avg(last).toFixed(1)} (${Math.min(...last)}-${Math.max(...last)}), ` +
      `trajanje ${avg(minutes).toFixed(1)} min, bodovi ${avg(runs.map((r) => r.s.score)).toFixed(0)}, ` +
      `izgubljenih lopti po rundi ${(avg(runs.map((r) => r.s.stats.lost / r.s.round))).toFixed(2)}, ` +
      `palo ${(100 * avg(runs.map((r) => r.s.stats.fallen / (r.s.stats.broken + r.s.stats.fallen || 1)))).toFixed(0)} %, ` +
      `darova po rundi ${avg(runs.map((r) => r.s.stats.gifts / r.s.round)).toFixed(1)}`
  );
  for (const n of [1, 2, 3, 5, 8, 11, 14, 18]) {
    const rs = runs.map((r) => r.rounds[n - 1]).filter((r) => r && r.brk !== undefined);
    if (rs.length < 3) continue;
    console.log(
      `  runda ${String(n).padStart(2)} (n=${rs.length}): slaganje ${avg(rs.map((r) => r.build)).toFixed(0)} s, ` +
        `zid ${avg(rs.map((r) => r.wall)).toFixed(0)}, punih redova ${avg(rs.map((r) => r.hot)).toFixed(1)}, ` +
        `razbijanje ${avg(rs.map((r) => r.brk)).toFixed(0)} s, ocisceno ${((100 * rs.filter((r) => r.clean).length) / rs.length).toFixed(0)} %, ` +
        `ostane ${avg(rs.map((r) => r.rest)).toFixed(0)}`
    );
  }
}
