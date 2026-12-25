const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const G = require("../game.js");
const { play } = require("../bot.js");
const Scores = require("../scores.js");

const NONE = { acts: [] };
const run = (s, n, inp = NONE) => {
  const events = [];
  for (let i = 0; i < n; i++) {
    G.step(s, inp);
    events.push(...s.events);
  }
  return events;
};

// Zid iz teksta: prvi redak je strop (r = 0), isto slovo = isti blok, tocka = prazno. Znak je na prvoj celiji bloka,
// a pojacanje je isto slovo kao oblik ako u `gifts` ne pise drugo.
function breaking(rows, kinds = {}, gifts = {}) {
  const s = G.newGame(1);
  s.grid = s.grid.map((r) => r.map(() => null));
  s.piece = null;
  const seen = new Set();
  rows.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if (ch === ".") return;
      const id = ch.charCodeAt(0);
      const k = kinds[ch] || "O";
      s.grid[r][c] = { k, id, gift: seen.has(id) ? null : gifts[ch] || k };
      seen.add(id);
    })
  );
  s.hot = s.grid.map((r) => r.every(Boolean));
  G.startBreak(s);
  s.events = [];
  return s;
}

test("isto sjeme i isti potezi daju istu partiju", () => {
  const a = play(7, 0.5, { maxRounds: 4 }).s;
  const b = play(7, 0.5, { maxRounds: 4 }).s;
  assert.deepEqual(a, b);
});

test("spremljeno stanje se nastavlja jednako kao da nije prekinuto", () => {
  const a = G.newGame(3);
  run(a, 400, { acts: [], soft: true });
  const b = JSON.parse(JSON.stringify(a));
  run(a, 900, { acts: ["left"], soft: false });
  run(b, 900, { acts: ["left"], soft: false });
  assert.deepEqual(a, b);
});

test("isti blok ne dolazi dvaput zaredom", () => {
  for (let seed = 0; seed < 50; seed++) {
    const s = G.newGame(seed);
    let prev = s.piece.k;
    for (let i = 0; i < 7; i++) {
      G.step(s, { acts: ["drop"] });
      if (!s.piece) break;
      assert.notEqual(s.piece.k, prev);
      prev = s.piece.k;
    }
  }
});

test("od svakih sedam blokova tocno dva nose pojacanje, svako jednako cesto i u bilo kojem obliku", () => {
  const s = G.newGame(9);
  const blocks = [{ k: s.piece.k, gift: s.piece.gift }, ...s.queue];
  while (blocks.length < 7 * 70) {
    s.queue = s.queue.slice(-1);
    s.grid = s.grid.map((r) => r.map(() => null));
    s.left = 99;
    const from = s.queue.length;
    G.step(s, { acts: ["drop"] });
    blocks.push(...s.queue.slice(from - 1));
  }
  const count = {};
  const carried = {}; // koja je sve pojacanja nosio koji oblik
  for (let i = 0; i + 7 <= blocks.length; i += 7) {
    const gifted = blocks.slice(i, i + 7).filter((b) => b.gift);
    assert.equal(gifted.length, G.CFG.giftsPerBag);
    for (const b of gifted) {
      count[b.gift] = (count[b.gift] || 0) + 1;
      (carried[b.k] = carried[b.k] || new Set()).add(b.gift);
    }
  }
  assert.equal(Object.keys(count).length, 7);
  for (const k of G.KINDS) assert.ok(count[k] >= 14 && count[k] <= 26, k + " " + count[k]);
  for (const k of G.KINDS) assert.ok(carried[k].size >= 5, k + " nosi samo " + [...carried[k]]);
});

test("blok bez znaka ne ispusti nista", () => {
  const s = breaking(["AA........", "AA........"], { A: "T" });
  for (const row of s.grid) for (const c of row) if (c) c.gift = null;
  for (const [r, c] of [[1, 0], [1, 1], [0, 1], [0, 0]]) G.destroy(s, [[r, c]], "ball");
  assert.equal(s.gifts.length, 0);
});

test("okret i zamjena ne gube znak s bloka", () => {
  const s = G.newGame(5);
  s.piece.gift = "Z";
  G.step(s, { acts: ["cw", "hold"] });
  assert.equal(s.hold.gift, "Z");
  s.piece.gift = null;
  G.step(s, { acts: ["drop"] });
  G.step(s, { acts: ["hold", "cw"] });
  assert.equal(s.piece.gift, "Z");
  G.step(s, { acts: ["drop"] });
  assert.deepEqual(s.grid.flat().filter((c) => c && c.gift).map((c) => c.gift), ["Z"]);
});

test("partija spremljena u staroj verziji se nastavlja", () => {
  const s = G.newGame(5);
  G.step(s, { acts: ["hold"] });
  G.step(s, { acts: ["drop"] });
  const old = JSON.parse(JSON.stringify(s));
  old.v = 1;
  old.alive = {};
  old.queue = old.queue.map((b) => b.k);
  old.hold = old.hold.k;
  delete old.piece.gift;
  delete old.giftBag;
  for (const c of old.grid.flat()) if (c) delete c.gift;
  const up = G.upgrade(old);
  assert.ok(up.queue.every((b) => b.gift === b.k && G.KINDS.includes(b.k)));
  assert.equal(up.grid.flat().filter((c) => c && c.gift).length, 1);
  for (let i = 0; i < 30 && up.phase === "build"; i++) run(up, 20, { acts: ["left", "drop"] });
  assert.notEqual(up.phase, "build");
  assert.equal(G.upgrade({ v: 99 }), null);
});

test("partija od prije 0.19.0 zadrzi pojacanja koja su vec bila na blokovima", () => {
  const old = breaking(["AABB......", "AABB......"], { A: "T", B: "L" });
  old.v = 3;
  for (const c of old.grid.flat()) if (c) c.gift = c.gift !== null && c.k === "T";
  old.queue = [{ k: "S", gift: true }, { k: "I", gift: false }];
  old.hold = { k: "J", gift: true };
  old.gifts = [{ k: "O", x: 3, y: 5 }];
  const up = G.upgrade(old);
  assert.deepEqual(up.gifts, [{ k: "O", from: "O", x: 3, y: 5 }]);
  assert.deepEqual(up.grid.flat().filter((c) => c && c.gift).map((c) => c.gift), ["T"]);
  assert.deepEqual([...up.queue, up.hold].map((b) => b.gift), ["S", null, "J"]);
});

test("blokova je do 12. runde najvise 22, poslije svake runde jedan vise, a zapoceta runda s previse njih se skrati", () => {
  const s = G.newGame(5);
  for (let i = 0; i < 20; i++) {
    s.grid = s.grid.map((r) => r.map(() => null));
    s.hot = s.hot.map(() => false);
    s.left = 1;
    while (s.phase === "build") G.step(s, { acts: ["drop"] });
    while (s.phase !== "break") G.step(s, {});
    while (G.countBricks(s)) G.destroy(s, [[0, s.grid[0].findIndex(Boolean)]], "ball"); // uz strop uvijek ima nesto
    while (s.phase !== "build") G.step(s, {});
    assert.ok(s.quota <= 22 + Math.max(0, s.round - 12), `runda ${s.round}: ${s.quota}`);
    // prazna ploca: dobije se cijela kvota dok stane ispod crte
    assert.equal(s.left, Math.min(s.quota, Math.floor((112 + Math.max(0, s.round - 10)) / 4)));
    if (s.round === 12) assert.equal(s.quota, 22);
    if (s.round === 20) assert.equal(s.quota, 30);
  }
  const old = JSON.parse(JSON.stringify(s));
  old.round = 12;
  Object.assign(old, { quota: 30, left: 20 });
  assert.deepEqual([G.upgrade(old).quota, old.left], [22, 12]);
  Object.assign(old, { quota: 30, left: 3 });
  assert.equal(G.upgrade(old).left, 1);
  Object.assign(old, { quota: 22, left: 22 });
  assert.equal(G.upgrade(old).left, 22);
});

test("jedan pritisak je jedan pomak", () => {
  const s = G.newGame(5);
  const x = s.piece.x;
  G.step(s, { acts: ["left"] });
  run(s, 20);
  assert.equal(s.piece.x, x - 1);
});

test("zamjena bloka radi jednom po bloku i ne ostavlja trag na ploci", () => {
  const s = G.newGame(5);
  const first = s.piece.k;
  G.step(s, { acts: ["hold"] });
  const second = s.piece.k;
  G.step(s, { acts: ["hold"] });
  assert.equal(s.hold.k, first);
  assert.equal(s.piece.k, second);
  assert.equal(G.countBricks(s), 0);
});

test("pun red ostaje na ploci i postane zican", () => {
  const s = G.newGame(1);
  for (let c = 0; c < 10; c++) if (c < 3 || c > 6) s.grid[0][c] = { k: "O", id: 900 + c };
  s.piece = { k: "I", rot: 0, x: 4, y: 10 };
  G.step(s, { acts: ["drop"] });
  assert.equal(s.hot[0], true);
  assert.equal(G.countBricks(s), 10);
  assert.ok(s.events.some((e) => e.type === "hot"));
});

const picture = (s, n) => s.grid.slice(0, n).map((r) => r.map((c) => (c ? String.fromCharCode(c.id) : ".")).join(""));

test("red s fitiljem pukne cijeli, a sve ispod njega ode jedan red prema stropu", () => {
  const s = breaking(["AA..AA..AA", "BBBBCCCCDD", "E...F....G", "EE..FF..GG"]);
  G.destroy(s, [[1, 9]], "ball");
  assert.deepEqual(picture(s, 4), ["AA..AA..AA", "E...F....G", "EE..FF..GG", ".........."]);
  assert.equal(s.events.filter((e) => e.type === "settle").length, 1);
  assert.equal(s.hot.length, G.H);
  assert.equal(s.grid.length, G.H);
});

test("kad puknu dva reda odjednom, zid se zatvori za oba, a fitilj ostane na svom redu", () => {
  const s = breaking(["AAAAABBBBB", "C.........", "DDDDDEEEEE", "FFFFFGGGGG", "H........."]);
  G.destroy(s, [[0, 0], [2, 0]], "bomb");
  assert.deepEqual(picture(s, 4), ["C.........", "FFFFFGGGGG", "H.........", ".........."]);
  assert.deepEqual(s.hot.slice(0, 4), [false, true, false, false]);
});

test("odvojeni komad se digne dok na nesto ne naleti, i ostane u komadu", () => {
  const s = breaking(["A.........", "BBBBBCCCCC", "D........E"]);
  G.destroy(s, [[1, 5]], "ball");
  assert.deepEqual(picture(s, 3), ["A........E", "D.........", ".........."]);
  const p = breaking(["AA........", "C.........", "C.........", "DDDD......", "...E......"]);
  G.destroy(p, [[1, 0], [2, 0]], "zap");
  assert.deepEqual(picture(p, 4), ["AA........", "DDDD......", "...E......", ".........."]);
  assert.equal(G.countBricks(p), 7);
});

test("red koji se dizanjem popuni dobije fitilj", () => {
  const s = breaking(["AAAAA.....", "....DCCCCC"]);
  G.destroy(s, [[1, 4]], "ball");
  assert.deepEqual(picture(s, 2), ["AAAAACCCCC", ".........."]);
  assert.equal(s.hot[0], true);
  assert.deepEqual(s.events.find((e) => e.type === "hot").rows, [0]);
});

test("odvojen red s fitiljem zadrzi fitilj i ne javlja ga kao novi", () => {
  const s = breaking(["A.........", "B.........", "CCCCCDDDDD"]);
  G.destroy(s, [[1, 0]], "ball");
  assert.deepEqual(picture(s, 2), ["A.........", "CCCCCDDDDD"]);
  assert.deepEqual(s.hot.slice(0, 3), [false, true, false]);
  assert.ok(!s.events.some((e) => e.type === "hot"));
});

test("lopta na koju se komad digne ostane ispod njega i krene dolje", () => {
  const s = breaking(["AAAAAAAAA.", "B.........", "B.........", "BCCCCCCCC."]);
  s.balls = [{ x: 5.5, y: 1.5, vx: 0, vy: -1, sp: 1, stuck: false, off: 0 }];
  G.destroy(s, [[1, 0], [2, 0]], "zap");
  assert.deepEqual(picture(s, 3), ["AAAAAAAAA.", "BCCCCCCCC.", ".........."]);
  assert.deepEqual([s.balls[0].y, s.balls[0].vy], [2.5, 1]);
});

test("loptu u supljini zid ponese sa sobom, pa ne zavrsi u bloku", () => {
  const s = breaking(["AAAAABBBBB", "CCCC.DDDDD", "EEEEE.FFFF", "GGGGGGHHHH"]);
  s.hot = s.hot.map((h, r) => r === 0);
  s.balls = [
    { x: 4.5, y: 1.5, vx: 0, vy: 1, sp: 1, stuck: false, off: 0 },
    { x: 5.5, y: 2.5, vx: 0, vy: 1, sp: 1, stuck: false, off: 0 },
    { x: 5.5, y: 9.5, vx: 0, vy: 1, sp: 1, stuck: false, off: 0 },
  ];
  G.destroy(s, [[0, 9]], "zap");
  assert.deepEqual(s.balls.map((b) => b.y), [0.5, 1.5, 9.5]);
  assert.deepEqual(picture(s, 3), ["CCCC.DDDDD", "EEEEE.FFFF", "GGGGGGHHHH"]);
});

test("nakon svakog razbijanja sve preostalo visi o stropu", () => {
  play(11, 0.5, {
    maxRounds: 8,
    each: (s) => {
      if (s.events.some((e) => e.type === "break")) assert.equal(G.loose(s).length, 0);
    },
  });
});

test("dar pada cim se razbije celija sa znakom, a ostale celije bloka ne daju nista", () => {
  const first = breaking(["AA........", "AA........"], { A: "T" }, { A: "Z" });
  G.destroy(first, [[0, 0]], "ball");
  assert.deepEqual(first.gifts, [{ k: "Z", from: "T", x: 0.5, y: 0.5 }]); // vrsta sa znaka, boja od bloka
  while (G.countBricks(first)) G.destroy(first, [[0, first.grid[0].findIndex(Boolean)]], "ball");
  assert.equal(first.gifts.length, 1);
  const last = breaking(["AA........", "AA........"], { A: "T" });
  for (const cell of [[1, 0], [1, 1], [0, 1]]) G.destroy(last, [cell], "ball");
  assert.equal(last.gifts.length, 0);
});

test("znak nakon slaganja ostaje na istoj celiji na kojoj je bio dok je blok padao", () => {
  for (const k of G.KINDS)
    for (let turns = 0; turns < 4; turns++) {
      const s = G.newGame(5);
      s.piece = { k, gift: "L", rot: 0, x: 4, y: 15 };
      for (let i = 0; i < turns; i++) G.step(s, { acts: ["cw"] });
      const { x } = s.piece;
      const y = G.ghostY(s);
      G.step(s, { acts: ["drop"] });
      const marked = [];
      s.grid.forEach((row, r) => row.forEach((c, col) => c && c.gift && marked.push([col, r])));
      assert.deepEqual(marked, [[x, y]], k + turns);
    }
});

test("tri lopte iz jedne: tocno tri, svaka na svojem putu", () => {
  const s = breaking(["AAAA......"]);
  run(s, 1, { acts: [], launch: true });
  run(s, 30);
  s.gifts = [{ k: "T", x: s.paddle.x, y: G.CFG.paddleY + 0.2 }];
  run(s, 1);
  assert.equal(s.balls.length, 3);
  run(s, 20);
  const xs = s.balls.map((b) => b.x.toFixed(3));
  assert.equal(new Set(xs).size, 3);
});

test("Munja pogada samo donji rub zida, nikad red uz strop iznad drugih blokova", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = breaking(["AABBCCDDEE", "FFGGHHIIJJ", "K.LL.MM..N"]);
    s.rng = seed;
    s.gifts = [{ k: "Z", x: s.paddle.x, y: G.CFG.paddleY + 0.2 }];
    const edge = [2, 1, 2, 2, 1, 2, 2, 1, 1, 2];
    const zap = run(s, 1).find((e) => e.type === "zap");
    assert.equal(zap.cells.length, G.CFG.zapCount);
    for (const [r, c] of zap.cells) assert.equal(r, edge[c]);
    assert.ok(s.grid[0].every(Boolean));
  }
});

test("Proboj prolazi kroz cetiri reda i kad svi imaju fitilj, a od petog se odbije", () => {
  // red uz strop ima rupu, inace bi odbijanje od njega ocistilo plocu i zavrsilo rundu
  const s = breaking(["AABBCCDD..", "FFGGHHIIJJ", "KKLLMMNNOO", "PPQQRRSSTT", "UUVVWWXXYY"]);
  assert.ok([1, 2, 3, 4].every((r) => s.hot[r]));
  s.started = true;
  s.fx.pierce = G.CFG.pierceRows;
  s.balls = [{ x: 4.5, y: 8, vx: 0, vy: -1, sp: 1, stuck: false, off: 0 }];
  while (s.balls[0].vy < 0) run(s, 1);
  assert.equal(s.fx.pierce, 0);
  assert.deepEqual([1, 2, 3, 4].map((r) => s.grid[r].every((c) => c === null)), [true, true, true, true]);
  assert.ok(s.balls[0].y < 1.5, "lopta je stigla do zadnjeg reda");
});

test("Proboj racuna i obicne redove i redove s fitiljem", () => {
  const s = breaking(["AABBCCDDEE", "....Z.....", "FFGGHHIIJJ", "KK..L.....", "MMNNOOPPQQ", "....R....."]);
  s.started = true;
  s.fx.pierce = G.CFG.pierceRows;
  s.balls = [{ x: 4.5, y: 9, vx: 0, vy: -1, sp: 1, stuck: false, off: 0 }];
  while (s.balls[0].vy < 0) run(s, 1);
  assert.equal(s.fx.pierce, 0);
  assert.ok(s.grid[0].every(Boolean));
  assert.ok(s.balls[0].y > 1.9, "odbila se od petog reda");
});

test("Proboj ceka koliko god treba i potrosi se nakon cetiri reda", () => {
  const s = breaking(["AA..BBCC..", "AA..BBCC..", "DD..EEFF..", "DD..EEFF..", "GG..HHII..", "GG..HHII.."]);
  s.started = true;
  s.balls = [{ x: 5, y: 10, vx: 0, vy: -1, sp: 1, stuck: true, off: 0 }];
  s.gifts = [{ k: "I", x: s.paddle.x, y: G.CFG.paddleY + 0.2 }];
  run(s, 10 * 120);
  assert.equal(s.fx.pierce, 4);
  s.balls = [{ x: 5, y: 10, vx: 0, vy: -1, sp: 1, stuck: false, off: 0 }];
  while (s.balls[0].vy < 0) run(s, 1);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((r) => s.grid[r][4] === null && s.grid[r][5] === null), [false, false, true, true, true, true]);
  assert.equal(s.fx.pierce, 0);
});

test("zapis partije se slaze sa stanjem igre", () => {
  const Stats = require("../stats.js");
  const zap = [];
  for (const seed of [21, 22, 23, 24]) {
    let log = null;
    const { s } = play(seed, 0.6, { maxRounds: 8, each: (st) => {
      Stats.note(log || (log = Stats.make(st, "x")), st, "x");
      const caught = st.events.some((e) => e.type === "gift" && e.kind === "Z");
      const bolt = st.events.find((e) => e.type === "zap");
      if (caught && bolt) zap.push([log.gifts.filter((g) => g.k === "Z").pop(), bolt.cells.length]);
    } });
    assert.equal(log.removed, s.stats.broken);
    assert.equal(log.gifts.length, s.stats.gifts);
    assert.equal(log.rounds.filter((r) => r.clean).length, s.stats.clean);
    assert.equal(log.rounds.reduce((a, r) => a + r.lost, 0), s.stats.lost);
    for (const g of log.gifts) {
      assert.ok(g.after <= g.wall && g.direct <= g.wall && g.sec <= Stats.WINDOW + 0.02);
      assert.ok(log.dropped[g.k] > 0);
    }
  }
  assert.ok(zap.length && zap.every(([g, cells]) => g.direct >= cells));
});

test("kad sve lopte padnu u istom trenutku dolazi tocno jedna nova i kazna je jedna", () => {
  const s = breaking(["AAAA......"]);
  s.started = true;
  const falling = { y: G.H + 0.59, vx: 0, vy: 1, sp: 1, stuck: false, off: 0 };
  s.balls = [1, 2, 3].map((x) => ({ ...falling, x }));
  const ev = run(s, 1);
  assert.equal(ev.filter((e) => e.type === "lost").length, 1);
  assert.equal(s.balls.length, 1);
  assert.equal(s.balls[0].stuck, true);
  assert.equal(s.score, G.CFG.pts.lost);
});

test("sat ne tece prije prvog ispucavanja", () => {
  const s = breaking(["AAAA......"]);
  run(s, 600);
  assert.equal(s.time, G.CFG.breakTime);
  run(s, 1, { acts: [], launch: true });
  run(s, 120);
  assert.ok(s.time < G.CFG.breakTime);
});

test("ociscena ploca prekida rundu i sljedeca trazi dva bloka vise", () => {
  const s = breaking(["A........."]);
  s.grid[0][0].gift = null;
  G.destroy(s, [[0, 0]], "ball");
  const ev = run(s, 1);
  assert.ok(ev.some((e) => e.type === "roundEnd" && e.clean));
  run(s, G.CFG.flipTicks + 1);
  assert.equal(s.phase, "build");
  assert.equal(s.quota, G.CFG.firstQuota + 2);
});

test("lopta se u cijelim partijama ne zaglavi, ne izade kroz zid i ne ude u blok", () => {
  for (const seed of [21, 22, 23]) {
    let quiet = 0;
    play(seed, 0.6, {
      maxRounds: 8,
      each: (s) => {
        if (s.phase !== "break") return void (quiet = 0);
        quiet++;
        if (s.events.some((e) => ["paddle", "launch", "lost"].includes(e.type))) quiet = 0;
        assert.ok(quiet < 120 * 15, "15 s bez dodira reketa");
        for (const b of s.balls) {
          assert.ok(b.x >= 0.2 && b.x <= G.W - 0.2 && b.y >= 0.2);
          assert.ok(Number.isFinite(b.vx) && Math.abs(Math.hypot(b.vx, b.vy) - 1) < 0.02);
          const cell = s.grid[Math.min(G.H - 1, Math.floor(b.y))][Math.floor(b.x)];
          assert.equal(cell, null);
        }
      },
    });
  }
});

test("blok iznad crte zavrsava partiju", () => {
  const s = G.newGame(1);
  for (let r = 0; r < G.LIMIT; r++) s.grid[r][4] = { k: "O", id: 500 + r };
  G.step(s, { acts: ["drop"] });
  assert.equal(s.phase, "over");
});

test("prijevodi: hrvatski i engleski imaju iste kljuceve", () => {
  const window = {};
  new Function("window", fs.readFileSync(path.join(__dirname, "../strings.js"), "utf8"))(window);
  const { hr, en } = window.TAStrings;
  assert.deepEqual(Object.keys(hr).sort(), Object.keys(en).sort());
  assert.deepEqual(Object.keys(hr.gifts).sort(), Object.keys(en.gifts).sort());
});

test("dev alati se ne ucitavaju iz stranice nego samo na lokalnom serveru", () => {
  const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  assert.ok(!html.includes("dev.js") && !html.includes("stats.js"));
  const app = fs.readFileSync(path.join(__dirname, "../app.js"), "utf8");
  const at = app.indexOf('"dev.js"');
  assert.ok(at > 0);
  const block = app.slice(app.lastIndexOf("if (LOCAL) {", at), at);
  assert.ok(block.startsWith("if (LOCAL)") && !/^  }$/m.test(block));
});

test("isto ime dogadaja uvijek nosi ista polja", () => {
  // app.js razlikuje dogadaje samo po imenu, pa dva razlicita pod istim imenom ruse crtanje
  const shape = {};
  const { play } = require("../bot.js");
  play(77, 0.8, {
    maxRounds: 6,
    each: (s) => {
      for (const e of s.events) {
        const keys = Object.keys(e).filter((k) => e[k] !== undefined).sort().join();
        shape[e.type] = shape[e.type] || keys;
        assert.equal(keys, shape[e.type], e.type);
      }
    },
  });
  for (const type of ["move", "settle", "break", "hot"]) assert.ok(shape[type], type);
});

test("nakon lose runde dobijes manje blokova, a kvota raste dalje", () => {
  const next = (rest, quota, round = 2) => {
    const rows = [];
    for (let n = rest; n > 0; n -= 9) rows.push("A".repeat(Math.min(n, 9)).padEnd(10, "."));
    const s = breaking(rows);
    s.quota = quota;
    s.round = round - 1;
    s.time = 0;
    run(s, G.CFG.flipTicks + 2);
    assert.equal(s.round, round);
    assert.equal(s.phase, "build");
    assert.equal(G.countBricks(s), rest);
    return [s.left, s.quota];
  };
  assert.deepEqual(next(51, 21), [15, 22]);
  assert.deepEqual(next(41, 19), [17, 20]);
  assert.deepEqual(next(24, 21), [22, 22], "malo ostatka ne mijenja nista");
  assert.deepEqual(next(25, 21), [21, 22]);
  assert.deepEqual(next(108, 21), [4, 22]);
  // Kasnije isti ostatak donosi sve vise blokova, pa losa runda moze biti i zadnja.
  assert.deepEqual([10, 14, 18, 24, 60].map((round) => next(51, 22, round)[0]), [15, 16, 17, 18, 20]);
  assert.equal(next(38, 40, 24)[0], 22);
  assert.deepEqual(next(0, 22, 31), [24, 24], "partija zapoceta sa starom granicom raste postupno");
});

test("svaka se runda moze sloziti: zatvorene rupe i dva bloka viska ne ulaze u racun", () => {
  const next = (rows, quota, round) => {
    const s = breaking(rows);
    Object.assign(s, { quota, round: round - 1, time: 0 });
    run(s, G.CFG.flipTicks + 2);
    assert.equal(s.phase, "build");
    return s.left;
  };
  // Vatrina 38. runda (0.24.0): ostalo je 51 polje i dvije zatvorene rupe, a dobio je 22 bloka za 87 polja
  const his = ["AAAAAAAAA.", "AAAAAAAAAA", "AAAAAAAAAA", "AAAAAAAAAA", ".AAAAAAAA.", ".....A..AA", ".........A"];
  assert.equal(his.join("").replace(/[.]/g, "").length, 51);
  assert.equal(next(his, 27, 38), 19);
  // rupa otvorena sa strane nije zatvorena
  assert.equal(next(["AAAAAAAA..", "AAAAAAAAA."], 40, 60), Math.floor((140 - 17 - 8) / 4));
  // gotovo nista nije razbijeno: i cetiri bloka bi bila previse
  const full = Array(12).fill("AAAAAAAAAA").concat("AAAA......");
  assert.equal(next(full, 30, 38), 2);
});

test("lopta svaku rundu krece brze, do gornje granice, i ne preskoci reket", () => {
  const speed = (round, hits) => {
    const s = breaking(["A........."]);
    s.round = round;
    s.balls = [{ x: 5, y: G.CFG.paddleY - 3, vx: 0, vy: 1, sp: 1, stuck: false, off: 0 }];
    let n = 0;
    let last = 0;
    for (let i = 0; i < 120 * 60 && n <= hits; i++) {
      const y = s.balls[0].y;
      s.time = 20;
      G.step(s, { px: 5 });
      assert.equal(s.balls.length, 1);
      assert.ok(!s.events.some((e) => e.type === "lost"), "lopta je prosla kroz reket");
      assert.ok(s.balls[0].y >= G.CFG.ballBox - 1e-6, "lopta je izasla kroz strop");
      if (s.events.length) n += s.events.filter((e) => e.type === "paddle").length;
      else last = Math.abs(s.balls[0].y - y) * 120;
    }
    return last;
  };
  const start = [1, 5, 10, 20, 21, 60].map((r) => +speed(r, 0).toFixed(1));
  assert.deepEqual(start, [10, 14, 19, 29, 30, 30]);
  assert.ok(Math.abs(speed(30, 40) - 37.5) < 0.1);
});

test("rekordi: ista partija ima jedan redak, a trenutna se vidi i kad nije medu prvima", () => {
  let list = [{ id: "old", score: 500 }];
  for (let i = 1; i <= 12; i++) list = Scores.add(list, { id: i, score: i * 100, round: i, clean: 0, at: i });
  assert.deepEqual(list.map((r) => r.id), [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], "stari rekord je zamijenjen");
  const now = Object.assign(G.newGame(77), { score: 250, round: 4 });
  const rows = Scores.view(Scores.add(list, Scores.entry(now, 99)), 77, 10);
  assert.equal(rows.length, 11);
  assert.deepEqual([rows[10].rank, rows[10].now, rows[10].round, rows[10].clean], [11, true, 4, 0]);
  assert.equal(list.length, 12, "prikaz ne mijenja spremljeni popis");
  now.score = 5000;
  const again = Scores.add(Scores.add(list, Scores.entry(now, 99)), Scores.entry(now, 100));
  assert.equal(again.filter((r) => r.id === 77).length, 1);
  assert.equal(Scores.view(again, 77, 10)[0].id, 77);
});

test("sve sto izbornik trazi po imenu postoji u stranici i u prijevodu", () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  const html = read("index.html");
  const window = {};
  new Function("window", read("strings.js"))(window);
  for (const [, key] of html.matchAll(/data-t="(\w+)"/g)) assert.equal(typeof window.TAStrings.hr[key], "string", key);
  for (const [, id] of read("app.js").matchAll(/\$\("(\w+)"\)/g)) assert.ok(html.includes(`id="${id}"`), id);
  for (const [, file] of html.matchAll(/src="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(__dirname, "..", file)), file);
});

test("razmak do crte broji samo polozeni zid", () => {
  const s = G.newGame(3);
  assert.equal(G.room(s), G.LIMIT);
  s.grid[0][2] = { k: "O", id: 1 };
  assert.equal(G.room(s), G.LIMIT - 1);
  s.grid[11][7] = { k: "O", id: 2 };
  assert.equal(G.room(s), G.LIMIT - 12);
});

test("bot iz izbornika ponekad promasi, skuplja pojacanja i ne pusta loptu s reketa odmah", () => {
  const { makeDemoBot } = require("../bot.js");
  let hits = 0;
  let lost = 0;
  let fell = 0;
  let got = 0;
  let shortest = Infinity;
  for (let seed = 1; seed <= 6; seed++) {
    const s = G.newGame(seed);
    const bot = makeDemoBot(seed);
    const since = new Map();
    while (s.phase !== "over" && s.round < 9) {
      G.step(s, bot(s));
      if (s.phase !== "break") since.clear();
      for (const e of s.events) {
        if (e.type === "paddle") hits++;
        if (e.type === "lost") lost++;
        if (e.type === "giftDrop") fell++;
        if (e.type === "gift") got++;
      }
      for (const b of s.phase === "break" ? s.balls : []) {
        if (b.stuck && !since.has(b)) since.set(b, s.tick);
        if (b.stuck || !since.has(b)) continue;
        shortest = Math.min(shortest, (s.tick - since.get(b)) * G.TICK);
        since.delete(b);
      }
    }
  }
  assert.ok(lost / (hits + lost) > 0.02 && lost / (hits + lost) < 0.12, `${lost} od ${hits + lost}`);
  assert.ok(got / fell > 0.55, `uhvaceno ${got} od ${fell}`);
  assert.ok(shortest > 0.6, `najkrace drzanje ${shortest} s`);
});

test("blokovi padaju svaku rundu brze, bez granice", () => {
  // sekundi da blok sam padne deset redova
  const fall = (round) => {
    const s = G.newGame(1);
    s.round = round;
    const from = s.piece.y;
    let ticks = 0;
    while (s.piece.y > from - 10) {
      G.step(s, { acts: [] });
      ticks++;
    }
    return ticks * G.TICK;
  };
  const times = [1, 5, 10, 20, 30, 40, 60].map(fall);
  times.slice(1).forEach((x, i) => assert.ok(x < times[i], times.join(" ")));
  assert.ok(Math.abs(fall(22) - 0.56) < 0.03, `u 22. rundi deset redova za ${fall(22)} s`);
});

test("kraj duge partije stigne u zapis i kad preglednik odbije keepalive", async () => {
  // Preglednik drzi najvise 64 KB keepalive zahtjeva, a mjesto oslobodi tek kad se odgovor procita.
  let held = 0;
  const got = [];
  const fetch = async (url, o = {}) => {
    if (url !== "run") return { ok: false };
    const size = o.keepalive ? o.body.length : 0;
    if (held + size > 65536) throw new TypeError("Failed to fetch");
    held += size;
    got.push(...JSON.parse(o.body));
    return { ok: true, text: async () => ((held -= size), "{}") };
  };
  const s = G.newGame(5);
  const Stats = require("../stats.js");
  const log = Stats.make(s, "x");
  for (let n = 1; n <= 400; n++) log.rounds.push({ n, wall: 88, hot: 6, build: 38.123456789, brk: 24.999999999999222, lost: 2, rest: 3, clean: false });
  assert.ok(JSON.stringify(log).length > 33000 && JSON.stringify(log).length < 59000);
  const store = { "ta:log": JSON.stringify(log), "ta:scoresFromLog": "true" };
  const localStorage = { getItem: (k) => store[k] || null, setItem: (k, v) => (store[k] = v) };
  const hooks = {};
  const window = {
    TAGame: G, TAStats: Stats, addEventListener() {},
    TAApp: { hooks, version: () => "x", mode: () => "play", addScores() {} },
  };
  const document = { createElement: () => ({}), head: { append: (el) => el.onload() } };
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  new Function("window", "document", "localStorage", "fetch", read("dev.js"))(window, document, localStorage, fetch);
  const wait = () => new Promise((r) => setTimeout(r, 5));
  await wait();
  // jos jedno spremanje, pa kraj
  s.events = [];
  s.tick += 10;
  hooks.step(s);
  hooks.save();
  await wait();
  s.tick += 10;
  s.events = [{ type: "over" }];
  hooks.step(s);
  await wait();
  assert.equal(got.length, 3);
  assert.equal(got[2].end, "kraj");
  assert.deepEqual(JSON.parse(store["ta:unsent"]), []);
});

test("glazba krene sporo i ubrzava, istim tempom u slaganju i razbijanju", () => {
  const window = { TASynth: {} };
  new Function("window", fs.readFileSync(path.join(__dirname, "../music.js"), "utf8"))(window);
  const { tempo } = window.TAMusic;
  for (let n = 1; n <= 90; n++) assert.equal(tempo("break", n), tempo("build", n), `runda ${n}`);
  for (let n = 2; n <= 21; n++) assert.ok(tempo("build", n) >= tempo("build", n - 1), `runda ${n}`);
  assert.deepEqual([1, 5, 21, 40, 51, 90].map((n) => tempo("build", n)), [82, 89, 175, 194, 200, 200]);
});

test("lopta svaki put krece u drugom smjeru, lijevo ili desno", () => {
  // kut od okomice u stupnjevima, na pocetku razbijanja i nakon izgubljene lopte
  const launch = (s) => {
    G.step(s, { px: 5, launch: true });
    const { vx, vy } = s.balls[0];
    assert.ok(vy < 0);
    return (Math.atan2(vx, -vy) * 180) / Math.PI;
  };
  const angles = [];
  for (let seed = 1; seed <= 100; seed++) {
    const s = G.newGame(seed);
    s.grid[0][0] = { k: "O", id: 1, gift: null };
    s.piece = null;
    G.startBreak(s);
    angles.push(launch(s));
    Object.assign(s.balls[0], { x: 1, y: 19.9, vx: 0, vy: 1 });
    for (let i = 0; i < 600 && !s.balls[0].stuck; i++) G.step(s, { px: 8 });
    assert.ok(s.balls[0].stuck, "nova lopta ceka na reketu");
    angles.push(launch(s));
  }
  const left = angles.filter((a) => a < 0).length;
  assert.ok(left > 70 && left < 130, `lijevo ${left} od ${angles.length}`);
  assert.ok(angles.every((a) => Math.abs(a) > 9 && Math.abs(a) < 44), "ni ravno gore ni polozeno");
  assert.ok(new Set(angles.map((a) => Math.round(a))).size > 40);
});

// Razbijanje u kojem sat stane u sljedecem koraku, s loptom koja leti kako je zadano
function lastShot(rows, ball) {
  const s = breaking(rows);
  for (const c of s.grid.flat()) if (c) c.gift = null;
  s.started = true;
  s.time = G.TICK / 2;
  s.balls = [Object.assign({ x: 5.5, y: 10, vx: 0, vy: -1, sp: 1, stuck: false, off: 0 }, ball)];
  return s;
}
const untilBreak = (s) => {
  for (let i = 0; i < 3000 && s.phase !== "toBuild"; i++) G.step(s, { px: 5.5 });
  assert.equal(s.phase, "toBuild");
  Object.assign(s, { phase: "toBreak", wait: 1 });
  s.grid[0] = s.grid[0].map(() => ({ k: "O", id: 900, gift: null }));
  G.step(s, {});
  assert.equal(s.phase, "break");
  return s;
};

test("zadnji let: lopta u zraku jos pogodi blok, a runda zavrsi cim ga razbije", () => {
  const s = lastShot(["AAAAAAAAA."], {});
  let ev = run(s, 1);
  assert.ok(ev.some((e) => e.type === "last" && !e.clean));
  assert.equal(s.phase, "break");
  for (let i = 0; i < 600 && s.phase === "break"; i++) ev = ev.concat(run(s, 1, { px: 5.5, launch: true }));
  assert.equal(ev.filter((e) => e.type === "break").length, 1);
  assert.equal(ev.find((e) => e.type === "roundEnd").rest, 8);
  assert.equal(s.time, 0);
});

test("zadnji let: lopta koja padne ne kaznjava, a ona na reketu ne moze opet krenuti", () => {
  for (const px of [5.5, 1.5]) {
    const s = lastShot(["AAAA......"], { vy: 1 });
    s.fx.bomb = 1;
    const ev = [];
    for (let i = 0; i < 600 && s.phase === "break"; i++) ev.push(...run(s, 1, { px, launch: true }));
    assert.equal(s.phase, "toBuild");
    assert.ok(!ev.some((e) => ["lost", "break", "launch"].includes(e.type)));
    assert.equal(s.score, 0);
    assert.equal(untilBreak(s).fx.bomb, 1);
    assert.equal(s.balls.length, 1);
  }
  const s = lastShot(["AAAA......"], { stuck: true });
  assert.ok(run(s, 1).some((e) => e.type === "roundEnd"), "nema se sto cekati");
});

test("pojacanje koje pada na kraju runde jos se moze uhvatiti i vrijedi u iducoj", () => {
  const want = {
    I: (s) => s.fx.pierce === G.CFG.pierceRows, O: (s) => s.fx.bomb === 1, L: (s) => s.fx.long === G.CFG.longTime,
    S: (s) => s.fx.sticky === G.CFG.stickyCatches, T: (s) => s.balls.length === 3 && s.balls.every((b) => b.stuck),
    J: (s) => s.time === G.CFG.breakTime + G.CFG.extraTime, Z: () => true,
  };
  for (const clean of [false, true])
    for (const k of G.KINDS) {
      const s = lastShot(clean ? [] : ["AAAA......"], { stuck: true });
      s.gifts = [{ k, from: "O", x: 5.5, y: 8 }];
      run(s, 1);
      assert.equal(s.phase, "break", "ceka pojacanje");
      const wall = G.countBricks(s);
      for (let i = 0; i < 600 && s.phase === "break"; i++) G.step(s, { px: 5.5 });
      if (k === "Z" && !clean) assert.ok(G.countBricks(s) < wall, "munja pogodi odmah");
      untilBreak(s);
      assert.ok(want[k](s), `${k} ${clean ? "nakon ocistene" : "nakon isteka"}`);
      if (k !== "Z" || !clean) continue;
      const before = G.countBricks(s);
      assert.ok(run(s, 1, { px: 5.5, launch: true }).some((e) => e.type === "zap"), "munja ceka ispucavanje");
      assert.ok(G.countBricks(s) < before);
      assert.equal(s.fx.zap, 0);
    }
});

test("Tri lopte dok lopta stoji na reketu: dvije nove krenu prema gore u nasumicnim smjerovima", () => {
  const seen = [];
  for (let seed = 1; seed <= 100; seed++) {
    const s = breaking(["AAAA......"]);
    s.rng = seed * 7919;
    s.started = true;
    s.gifts = [{ k: "T", from: "O", x: s.paddle.x, y: G.CFG.paddleY + 0.2 }];
    run(s, 1);
    const [own, a, b] = s.balls;
    assert.equal(s.balls.length, 3);
    assert.ok(own.stuck && !a.stuck && !b.stuck && a.vy < 0 && b.vy < 0);
    assert.ok(Math.abs(a.vx - b.vx) > 0.1, "ne lete zajedno");
    seen.push(a.vx, b.vx);
  }
  assert.ok(new Set(seen.map((v) => v.toFixed(2))).size > 50);
  const left = seen.filter((v) => v < 0).length;
  assert.ok(left > 60 && left < 140, `lijevo ${left} od 200`);
});

const far = () => [{ k: "O", from: "O", x: 0.5, y: 2 }, { k: "S", from: "O", x: 9.5, y: 9 }, { k: "I", from: "O", x: 0.5, y: G.CFG.paddleY + 1 }];

test("kad je runda gotova i nijedna lopta ne leti, sva pojacanja dolete na reket", () => {
  const cases = {
    "ociscena ploca": () => lastShot([], {}),
    "istek, lopta na reketu": () => lastShot(["AAAA......"], { stuck: true }),
    "istek, lopta upravo pala": () => lastShot(["AAAA......"], { x: 1, y: G.H + 0.55, vy: 1 }),
  };
  for (const [name, make] of Object.entries(cases)) {
    const s = make();
    s.gifts = far();
    run(s, 1, { px: 8 });
    assert.equal(s.phase, "break", name);
    let ticks = 0;
    for (; ticks < 600 && s.phase === "break"; ticks++) G.step(s, { px: 8 });
    assert.deepEqual([s.fx.bomb, s.fx.sticky, s.fx.pierce], [1, G.CFG.stickyCatches, G.CFG.pierceRows], name);
    assert.ok(ticks * G.TICK < 1, `${name}: stignu za manje od sekunde`);
  }
});

test("koliko je lopti u igri kad vrijeme istekne, toliko ih je u iducoj rundi, a Tri lopte poslije toga dodaju dvije", () => {
  const seen = { prije: 0, poslije: 0 };
  for (let i = 0; i < 300; i++) {
    const a = ((i * 7) % 20) / 10 - 1;
    const s = lastShot(["OOOOOOOOO."], { x: 1 + ((i * 13) % 80) / 10, y: 3 + ((i * 29) % 170) / 10, vx: Math.sin(a), vy: (i % 2 ? -1 : 1) * Math.cos(a) });
    s.time = 0.6;
    s.gifts = [{ k: "T", from: "O", x: 5.5, y: G.CFG.paddleY - (i % 60) / 10 }];
    let when = null;
    let balls = 0;
    for (let t = 0; t < 3000 && s.phase === "break"; t++) {
      const last = s.last;
      const ev = run(s, 1, { px: 5.5 });
      if (ev.some((e) => e.type === "gift")) when = last ? "poslije" : "prije";
      if (ev.some((e) => e.type === "last")) balls = Math.max(1, s.balls.length);
    }
    if (!when) continue;
    seen[when]++;
    untilBreak(s);
    assert.equal(s.balls.length, when === "prije" ? balls : balls + 2, `${when}, pokusaj ${i}`);
    const x = s.balls.map((b) => b.off).sort((p, q) => p - q);
    for (let n = 1; n < x.length; n++) assert.ok(x[n] - x[n - 1] > 0.3, "lopte se ne preklapaju");
  }
  assert.ok(seen.prije > 30 && seen.poslije > 30, JSON.stringify(seen));
});

test("Tri lopte dok jedina lopta pada mimo reketa: nove dvije krenu s reketa", () => {
  for (const y of [-0.8, 0.1, 0.8]) {
    const s = lastShot(["AAAA......"], { x: 1, y: G.CFG.paddleY + y, vy: 1 });
    s.time = 10;
    s.gifts = [{ k: "T", from: "O", x: 5.5, y: G.CFG.paddleY + 0.2 }];
    const ev = run(s, 60, { px: 5.5 });
    assert.equal(s.balls.length, 2);
    assert.ok(s.balls.every((b) => b.vy < 0) && !ev.some((e) => e.type === "lost"));
  }
});

test("dok lopta u zadnjem letu jos leti, pojacanja padaju ravno i mogu se propustiti", () => {
  const s = lastShot(["AAAA......"], { x: 8, y: 16, vy: -1 });
  s.gifts = [{ k: "O", from: "O", x: 0.5, y: G.CFG.paddleY - 1 }, { k: "I", from: "O", x: 0.5, y: 0.5 }];
  let ticks = 0;
  for (; ticks < 600 && s.balls.some((b) => !b.stuck); ticks++) {
    for (const g of s.gifts) assert.equal(g.x, 0.5);
    G.step(s, { px: 8 });
  }
  assert.ok(ticks > 60);
  while (s.phase === "break") G.step(s, { px: 8 });
  assert.deepEqual([s.fx.bomb, s.fx.pierce], [0, G.CFG.pierceRows], "prvo je palo pokraj reketa, drugo je doletjelo");
});

test("nepotroseno se prenosi: ucinci, lopte i jos vremena", () => {
  const s = lastShot([], {});
  s.time = 12;
  s.extra = 5;
  Object.assign(s.fx, { long: 7, pierce: 2, sticky: 1, bomb: 2 });
  s.balls = [1, 2, 3].map((x) => Object.assign({}, s.balls[0], { x }));
  untilBreak(s);
  assert.deepEqual(Object.assign({}, s.fx, { long: Math.round(s.fx.long) }), { long: 7, pierce: 2, sticky: 1, bomb: 2, zap: 0 });
  assert.equal(s.paddle.w, G.CFG.paddleLong);
  assert.equal(s.balls.length, 3);
  assert.equal(s.time, 30, "zid je pao prije nego su dodatne sekunde potrosene");
  assert.equal(new Set(s.balls.map((b) => b.off)).size, 3);

  const part = lastShot([], {});
  Object.assign(part, { time: 3, extra: 5 });
  assert.ok(Math.abs(untilBreak(part).time - 28) < 0.02, "ostale su samo tri sekunde");
  const used = lastShot(["AAAA......"], {});
  used.extra = 5;
  assert.equal(untilBreak(used).time, 25, "vrijeme je isteklo, dakle i dodatno");
});

test("partija od prije 0.22.0 nastavi se bez prijenosa", () => {
  const old = breaking(["AAAA......"]);
  old.v = 5;
  for (const k of ["last", "kept", "extra"]) delete old[k];
  old.fx = { long: 3, pierce: 0, sticky: 0, bomb: 0 };
  const up = G.upgrade(JSON.parse(JSON.stringify(old)));
  assert.equal(up.fx.long, 3);
  run(up, 60, { px: 5, launch: true });
  up.time = 0;
  untilBreak(up);
  assert.equal(up.time, G.CFG.breakTime);
});
