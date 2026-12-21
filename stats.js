// Zapis jedne partije: runde i sto je koji dar srusio. Samo cita stanje i dogadaje, pravila ne dira.
// Ucitava ga dev.js (localhost) i tools/runs.js.
(function (root) {
  "use strict";
  const G = typeof require === "undefined" ? root.TAGame : require("./game.js");
  const WINDOW = 8; // sekundi nakon hvatanja u kojima se broji sto je palo
  const OWNER = { pierce: "I", bomb: "O", zap: "Z" };

  function make(s, version) {
    return {
      seed: s.seed, version, tick: s.tick, partial: s.tick > 1, dev: false, end: null,
      rounds: [], gifts: [], dropped: {}, wall: G.countBricks(s), removed: 0, buildFrom: s.tick, score: 0,
    };
  }

  function note(log, s, version) {
    let owner = null;
    const round = () => log.rounds[log.rounds.length - 1];
    for (const e of s.events) {
      if (e.type === "flip" && e.to === "break") {
        log.wall = G.countBricks(s);
        log.rounds.push({
          n: s.round, wall: log.wall, hot: s.hot.filter(Boolean).length,
          build: (s.tick - log.buildFrom) / 120, brk: 0, lost: 0,
        });
      }
      if (e.type === "giftDrop") log.dropped[e.kind] = (log.dropped[e.kind] || 0) + 1;
      if (e.type === "gift")
        log.gifts.push({ k: e.kind, v: version, n: s.round, wall: log.wall, base: log.removed, direct: 0, after: 0, sec: 0, open: true });
      if (e.type === "break") {
        owner = null;
        for (const g of log.gifts) if (g.k === OWNER[e.cause] && g.n === s.round) owner = g;
      }
      if (e.type === "break" || e.type === "fall") {
        log.removed += e.cells.length;
        log.wall -= e.cells.length;
        if (owner) owner.direct += e.cells.length;
      }
      if (e.type === "lost" && round()) round().lost++;
      if (e.type === "roundEnd") {
        if (round()) Object.assign(round(), { rest: e.rest, clean: e.clean });
        log.buildFrom = s.tick;
      }
      if (e.type === "over") log.end = "kraj";
    }
    for (const g of log.gifts) {
      if (!g.open) continue;
      g.after = log.removed - g.base;
      if (s.started) g.sec += G.TICK;
      if (g.sec >= WINDOW || s.phase !== "break") g.open = false;
    }
    if (s.phase === "break" && s.started && round()) round().brk += G.TICK;
    log.tick = s.tick;
    log.score = s.score;
  }

  const api = { make, note, WINDOW };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TAStats = api;
})(typeof window !== "undefined" ? window : globalThis);
