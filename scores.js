// Popis rekorda na ovom uredaju. Samo racuna s popisom; sprema i crta ga app.js.
(function (root) {
  "use strict";
  const KEEP = 50;

  // Ista partija (id je njezino sjeme) ima jedan redak. Redak bez runde je rekord zapisan prije nego sto
  // je popis postojao, pa ga prava partija s istim brojem bodova zamijeni.
  function add(list, run) {
    return list
      .filter((r) => r.id !== run.id && !(r.round === undefined && r.score === run.score))
      .concat(run)
      .sort((a, b) => b.score - a.score || a.at - b.at)
      .slice(0, KEEP);
  }

  // Najboljih `top`, a partija `id` i kad je nize na popisu
  function view(list, id, top) {
    return list
      .map((r, i) => Object.assign({ rank: i + 1, now: r.id === id }, r))
      .filter((r) => r.rank <= top || r.now);
  }

  const entry = (s, at) => ({ id: s.seed, score: s.score, round: s.round, clean: s.stats.clean, at });

  const api = { add, view, entry };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TAScores = api;
})(typeof window !== "undefined" ? window : globalThis);
