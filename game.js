// Pravila igre. Bez DOM-a, bez sata i bez Math.random: isto sjeme i isti potezi daju istu partiju.
//
// Koordinate: grid[r][c], r = 0 je baza zida. Baza je pod dok gradis i strop dok razbijas,
// pa se pri okretanju ploce podaci ne mijenjaju, samo prikaz.
// U razbijanju je y udaljenost od stropa: celija (r, c) pokriva x od c do c+1, y od r do r+1.
(function (root) {
  "use strict";

  const W = 10;
  const H = 20;
  const LIMIT = 14; // blok koji se zakljuca u ovom redu ili iznad njega zavrsava partiju
  const TICK = 1 / 120;
  const KINDS = ["I", "O", "T", "S", "Z", "L", "J"];

  const CFG = {
    firstQuota: 8,
    giftsPerBag: 2, // koliko od svakih sedam blokova nosi pojacanje
    // Do runde quotaFrom najvise 22 bloka: 88 polja, oko 9 od 14 redova. Poslije toga granica raste iz runde u rundu.
    maxQuota: 22,
    quotaFrom: 12,
    quotaPerRound: 1,
    // Ostatak i novi blokovi zajedno, od 140 polja ispod crte. Do runde wallFrom losa runda nije kraj, a poslije
    // granica raste za polje po rundi do maxWallLate, a to je sve ispod crte.
    maxWall: 112,
    wallFrom: 10,
    maxWallLate: 140,
    minBlocks: 4, // toliko ih dobijes i kad nisi razbio gotovo nista, ako imaju kamo stati
    spare: 8, // toliko polja ispod crte ostane i kad se sve slozi bez greske
    breakTime: 25,
    flipTicks: 150,
    lockDelay: 0.5,
    maxLockResets: 15,
    ballBox: 0.24, // pola stranice kvadrata kojim lopta sudara; crta se kao krug polumjera 0.28
    // Padanje blokova u celijama u sekundi. Nema granice: tu dobar igrac na kraju izgubi.
    fallStart: 1.1,
    fallPerRound: 0.8,
    // Brzina lopte u celijama u sekundi. Raste uglavnom iz runde u rundu, kao i padanje blokova, a do
    // ballTop dode u 21. rundi.
    ballStart: 10,
    ballPerRound: 1,
    ballTop: 30,
    ballPerHit: 1.01, // svako odbijanje od reketa, do kraja runde ili do gubitka lopte
    ballHitTop: 1.25,
    paddleY: 18.5,
    paddleW: 2.3,
    paddleLong: 3.9,
    maxAngle: (62 * Math.PI) / 180,
    minVy: 0.3,
    maxBalls: 9,
    longTime: 12,
    pierceRows: 4,
    stickyCatches: 3,
    extraTime: 5,
    zapCount: 4,
    bombRadius: 2.1,
    giftSpeed: 5.5,
    giftPull: 60, // koliko brzo ubrzavaju prema reketu nakon ociscene ploce
    pts: { brick: 10, gift: 50, lost: -100, clean: 500, second: 20 },
  };

  const SHAPES = {
    I: [[-1, 0], [0, 0], [1, 0], [2, 0]],
    J: [[-1, 1], [-1, 0], [0, 0], [1, 0]],
    L: [[1, 1], [-1, 0], [0, 0], [1, 0]],
    O: [[0, 0], [1, 0], [0, 1], [1, 1]],
    S: [[0, 0], [-1, 0], [0, 1], [1, 1]],
    T: [[0, 0], [-1, 0], [1, 0], [0, 1]],
    Z: [[0, 0], [-1, 1], [0, 1], [1, 0]],
  };

  // SRS pomaci: pokusaj i = OFF[from][i] - OFF[to][i]
  const OFF_JLSTZ = [
    [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
    [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
    [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  ];
  const OFF_I = [
    [[0, 0], [-1, 0], [2, 0], [-1, 0], [2, 0]],
    [[-1, 0], [0, 0], [0, 0], [0, 1], [0, -2]],
    [[-1, 1], [1, 1], [-2, 1], [1, 0], [-2, 0]],
    [[0, 1], [0, 1], [0, 1], [0, -1], [0, 2]],
  ];
  const OFF_O = [[[0, 0]], [[0, -1]], [[-1, -1]], [[-1, 0]]];
  const offsets = (k) => (k === "I" ? OFF_I : k === "O" ? OFF_O : OFF_JLSTZ);

  function rand(s) {
    s.rng = (s.rng + 0x6d2b79f5) >>> 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  const emit = (s, type, data) => s.events.push(Object.assign({ type }, data));

  // ---------- slaganje ----------

  function shapeCells(kind, rot) {
    return SHAPES[kind].map(([x, y]) => {
      for (let i = 0; i < rot; i++) [x, y] = [y, -x];
      return [x, y];
    });
  }

  const pieceCells = (p) => shapeCells(p.k, p.rot).map(([x, y]) => [p.x + x, p.y + y]);

  function fits(s, p) {
    return pieceCells(p).every(
      ([x, y]) => x >= 0 && x < W && y >= 0 && (y >= H || s.grid[y][x] === null)
    );
  }

  // Vrecica od svih sedam: isti blok ne dolazi u nizu.
  function shuffled(s) {
    const bag = KINDS.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(rand(s) * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    return bag;
  }

  function refill(s) {
    while (s.queue.length < 6) {
      const bag = shuffled(s);
      if (s.queue.length && s.queue[s.queue.length - 1].k === bag[0]) bag.push(bag.shift());
      const blocks = bag.map((k) => ({ k, gift: null }));
      // Blok koji nosi pojacanje i koje nosi biraju se nasumicno i odvojeno. Pojacanja idu iz svoje vrecice, pa se kroz
      // partiju svako pojavljuje podjednako cesto.
      const free = blocks.slice();
      for (let i = 0; i < CFG.giftsPerBag; i++) {
        if (!s.giftBag.length) s.giftBag = shuffled(s);
        free.splice(Math.floor(rand(s) * free.length), 1)[0].gift = s.giftBag.pop();
      }
      s.queue.push(...blocks);
    }
  }

  function place(s, block) {
    s.piece = { k: block.k, gift: block.gift, rot: 0, x: 4, y: H - 2 };
    s.fall = 0;
    s.lock = 0;
    s.resets = 0;
    if (!fits(s, s.piece)) endRun(s);
  }

  function spawn(s) {
    refill(s);
    s.held = false;
    place(s, s.queue.shift());
    refill(s);
  }

  function endRun(s) {
    s.phase = "over";
    s.piece = null;
    emit(s, "over", {});
  }

  function tryMove(s, dx, dy) {
    const p = Object.assign({}, s.piece, { x: s.piece.x + dx, y: s.piece.y + dy });
    if (!fits(s, p)) return false;
    s.piece = p;
    return true;
  }

  function bumpLock(s) {
    if (s.lock > 0 && s.resets < CFG.maxLockResets) {
      s.lock = 0;
      s.resets++;
    }
  }

  function rotate(s, dir) {
    const from = s.piece.rot;
    const to = (from + dir + 4) % 4;
    const off = offsets(s.piece.k);
    for (let i = 0; i < off[0].length; i++) {
      const p = Object.assign({}, s.piece, {
        rot: to,
        x: s.piece.x + off[from][i][0] - off[to][i][0],
        y: s.piece.y + off[from][i][1] - off[to][i][1],
      });
      if (fits(s, p)) {
        s.piece = p;
        return true;
      }
    }
    return false;
  }

  function ghostY(s) {
    const p = Object.assign({}, s.piece);
    while (fits(s, Object.assign({}, p, { y: p.y - 1 }))) p.y--;
    return p.y;
  }

  function lockPiece(s, hard) {
    const id = s.nextId++;
    const cells = pieceCells(s.piece);
    const { k: kind, gift, x: gx, y: gy } = s.piece; // znak je na celiji oko koje se blok okrece
    let tooHigh = false;
    for (const [x, y] of cells) {
      if (y >= LIMIT) tooHigh = true;
      if (y < H) s.grid[y][x] = { k: kind, id, gift: x === gx && y === gy ? gift : null };
    }
    s.piece = null;
    emit(s, "lock", { cells, kind, hard: !!hard });
    if (tooHigh) return endRun(s);
    const hot = [];
    for (let r = 0; r < H; r++) {
      if (!s.hot[r] && s.grid[r].every((c) => c !== null)) {
        s.hot[r] = true;
        hot.push(r);
      }
    }
    if (hot.length) emit(s, "hot", { rows: hot });
    s.left--;
    if (s.left > 0) spawn(s);
    else {
      s.phase = "toBreak";
      s.wait = CFG.flipTicks;
      emit(s, "flip", { to: "break" });
    }
  }

  const gravity = (s) => CFG.fallStart + CFG.fallPerRound * (s.round - 1);

  function buildStep(s, inp) {
    for (const a of inp.acts || []) {
      if (s.phase !== "build") return;
      if (a === "left" || a === "right") {
        if (tryMove(s, a === "left" ? -1 : 1, 0)) {
          bumpLock(s);
          emit(s, "move", {});
        }
      } else if (a === "cw" || a === "ccw") {
        if (rotate(s, a === "cw" ? 1 : -1)) {
          bumpLock(s);
          emit(s, "rotate", {});
        }
      } else if (a === "hold") {
        if (!s.held) {
          const swap = s.hold;
          s.hold = { k: s.piece.k, gift: s.piece.gift };
          if (swap) place(s, swap);
          else spawn(s);
          s.held = true;
          emit(s, "hold", {});
        }
      } else if (a === "drop") {
        const from = s.piece.y;
        s.piece.y = ghostY(s);
        emit(s, "drop", { cells: pieceCells(s.piece), dist: from - s.piece.y, kind: s.piece.k });
        lockPiece(s, true);
      }
    }
    if (s.phase !== "build") return;
    s.fall += TICK * (inp.soft ? Math.max(22, gravity(s)) : gravity(s));
    while (s.fall >= 1) {
      s.fall -= 1;
      if (tryMove(s, 0, -1)) {
        s.lock = 0;
      } else {
        s.fall = 0;
        break;
      }
    }
    if (!fits(s, Object.assign({}, s.piece, { y: s.piece.y - 1 }))) {
      s.lock += TICK;
      if (s.lock >= CFG.lockDelay) lockPiece(s, false);
    }
  }

  // ---------- razbijanje ----------

  const noFx = () => ({ long: 0, pierce: 0, sticky: 0, bomb: 0, zap: 0 });

  // Nepotroseno iz prosle runde vrijedi i dalje: s.fx, lopte (s.kept) i dodatne sekunde (s.extra).
  function startBreak(s) {
    s.phase = "break";
    s.last = null;
    s.time = CFG.breakTime + s.extra;
    s.started = false; // sat krece tek s prvim ispucavanjem
    s.paddle = { x: W / 2, w: s.fx.long > 0 ? CFG.paddleLong : CFG.paddleW };
    s.gifts = [];
    s.chain = 0;
    serve(s, Math.max(1, Math.min(s.kept, CFG.maxBalls)));
    s.kept = 0;
  }

  // Jedna lopta krene nasumicno lijevo ili desno, 9 do 43 stupnja od okomice. Vise njih se rasporedi po reketu, da se
  // ne preklapaju i ne lete zajedno. Smjer se vidi prije ispucavanja.
  function serve(s, n) {
    s.balls = [];
    for (let i = 0; i < n; i++) {
      const off = n > 1 ? 1.4 * ((i + 0.4 + 0.2 * rand(s)) / n) - 0.7 : (rand(s) < 0.5 ? -1 : 1) * (0.15 + 0.55 * rand(s));
      s.balls.push({ x: s.paddle.x, y: CFG.paddleY - CFG.ballBox, vx: 0, vy: -1, sp: 1, stuck: true, off });
    }
  }

  const ballPace = (s) => Math.min(CFG.ballStart + CFG.ballPerRound * (s.round - 1), CFG.ballTop);

  function aim(b, off) {
    const a = Math.max(-1, Math.min(1, off)) * CFG.maxAngle;
    b.vx = Math.sin(a);
    b.vy = -Math.cos(a);
  }

  function keepSteep(b) {
    if (Math.abs(b.vy) < CFG.minVy) {
      b.vy = (b.vy < 0 ? -1 : 1) * CFG.minVy;
      b.vx = Math.sign(b.vx || 1) * Math.sqrt(1 - CFG.minVy * CFG.minVy);
    }
  }

  const occupied = (s, r, c) => r >= 0 && r < H && c >= 0 && c < W && s.grid[r][c] !== null;

  function countBricks(s) {
    let n = 0;
    for (const row of s.grid) for (const c of row) if (c) n++;
    return n;
  }

  // Koliko je praznih redova izmedu najviseg polozenog bloka i crte
  function room(s) {
    let top = H;
    while (top > 0 && !s.grid[top - 1].some(Boolean)) top--;
    return LIMIT - top;
  }

  const multiplier = (s) => Math.min(1 + Math.floor(s.chain / 5), 5);

  // Makne jednu celiju. Dar pada s celijom na kojoj je znak, ma koliko od bloka jos stajalo.
  function take(s, r, c) {
    const cell = s.grid[r][c];
    s.grid[r][c] = null;
    if (cell.gift) {
      s.gifts.push({ k: cell.gift, from: cell.k, x: c + 0.5, y: r + 0.5 });
      emit(s, "giftDrop", { kind: cell.gift });
    }
    return cell;
  }

  function overlaps(s, b) {
    const Q = CFG.ballBox - 1e-9;
    for (let r = Math.floor(b.y - Q); r <= Math.floor(b.y + Q); r++)
      for (let c = Math.floor(b.x - Q); c <= Math.floor(b.x + Q); c++) if (occupied(s, r, c)) return r;
    return -1;
  }

  // Red s fitiljem je pukao i prazan je: sve ispod njega ode jedan red prema stropu, kao u Tetrisu.
  function closeRows(s, rows) {
    for (const r of rows.slice().sort((a, z) => z - a)) {
      s.grid.splice(r, 1);
      s.grid.push(Array(W).fill(null));
      s.hot.splice(r, 1);
      s.hot.push(false);
    }
    const above = (y) => rows.filter((r) => r < y).length;
    for (const b of s.balls) {
      if (b.rows) b.rows = b.rows.filter((r) => !rows.includes(r)).map((r) => r - above(r));
      // Loptu u supljini zid ponese sa sobom; ako vrhom i dalje dira susjedni red, stane tik do njega.
      if (overlaps(s, b) < 0) continue;
      b.y -= above(Math.floor(b.y));
      const r = overlaps(s, b);
      if (r < 0) continue;
      const own = Math.floor(b.y);
      b.y = r < own ? own + CFG.ballBox : own + 1 - CFG.ballBox;
    }
  }

  // Sto nije spojeno sa stropom "padne" prema gore: dize se u komadu dok na nesto ne naleti.
  // Celija iznad odvojene je prazna ili i sama odvojena, pa se svi odvojeni komadi uvijek mogu dici za red.
  function rise(s) {
    let free = loose(s);
    if (!free.length) return false;
    const fused = new Set(s.grid.filter((_, r) => s.hot[r]).flat());
    for (; free.length; free = loose(s)) {
      for (const { r, c } of free) {
        s.grid[r - 1][c] = s.grid[r][c];
        s.grid[r][c] = null;
      }
    }
    // Fitilj ide sa svojim redom, a red koji se dizanjem popunio dobije novi, kao i pri slaganju.
    s.hot = s.grid.map((row) => row.every(Boolean));
    const fresh = s.hot.map((h, r) => (h && !fused.has(s.grid[r][0]) ? r : -1)).filter((r) => r >= 0);
    if (fresh.length) emit(s, "hot", { rows: fresh });
    // Lopta na koju se komad digao ostane ispod njega i krene dolje.
    for (const b of s.balls) {
      if (overlaps(s, b) < 0) continue;
      let r = Math.floor(b.y);
      do b.y = r++ + 0.5;
      while (overlaps(s, b) >= 0);
      turn(b, Math.abs(b.vy));
    }
    return true;
  }

  // Nakon razbijanja: zid se zatvori za redovima koji su pukli, pa se odvojeni komadi dignu.
  function settle(s, rows) {
    const was = new Map();
    s.grid.forEach((row, r) => row.forEach((cell) => cell && was.set(cell, r)));
    if (rows.length) closeRows(s, rows);
    if (!rise(s) && !rows.length) return false;
    const cells = [];
    s.grid.forEach((row, r) => row.forEach((cell) => cell && was.get(cell) !== r && cells.push([cell, was.get(cell) - r])));
    emit(s, "settle", { cells, rows: rows.length });
    return true;
  }

  // Makne zadane celije. Pun (zicani) red pukne cijeli cim mu nestane jedna celija, a zid se za njim zatvori.
  // Vraca true ako se ista pomaknulo.
  function destroy(s, cells, cause) {
    const queue = cells.filter(([r, c]) => occupied(s, r, c));
    if (!queue.length) return false;
    const origin = queue[0];
    const seen = new Set(queue.map(([r, c]) => r * W + c));
    const rows = [];
    for (let i = 0; i < queue.length; i++) {
      const r = queue[i][0];
      if (s.hot[r]) {
        s.hot[r] = false;
        rows.push(r);
        for (let c = 0; c < W; c++) {
          if (occupied(s, r, c) && !seen.has(r * W + c)) {
            seen.add(r * W + c);
            queue.push([r, c]);
          }
        }
      }
    }
    const broken = [];
    let gained = 0;
    for (const [r, c] of queue) {
      const cell = take(s, r, c);
      s.chain++;
      gained += CFG.pts.brick * multiplier(s);
      broken.push({ r, c, k: cell.k });
    }
    if (rows.length) emit(s, "row", { rows, at: origin });
    emit(s, "break", { cells: broken, cause, at: origin, chain: s.chain });

    const moved = settle(s, rows);
    s.score += gained;
    s.stats.broken += broken.length;
    emit(s, "score", { pts: gained, r: origin[0], c: origin[1], mult: multiplier(s) });
    return moved;
  }

  function loose(s) {
    const seen = new Set();
    const queue = [];
    for (let c = 0; c < W; c++) {
      if (s.grid[0][c]) {
        seen.add(c);
        queue.push([0, c]);
      }
    }
    for (let i = 0; i < queue.length; i++) {
      const [r, c] = queue[i];
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const key = (r + dr) * W + c + dc;
        if (occupied(s, r + dr, c + dc) && !seen.has(key)) {
          seen.add(key);
          queue.push([r + dr, c + dc]);
        }
      }
    }
    const out = [];
    for (let r = 0; r < H; r++)
      for (let c = 0; c < W; c++)
        if (s.grid[r][c] && !seen.has(r * W + c)) out.push({ r, c, k: s.grid[r][c].k });
    return out;
  }

  // Proboj se trosi po redovima, s fitiljem ili bez njega. Red u koji je lopta usla ostaje otvoren dok se ne odbije gore ili dolje,
  // pa ga ne placa dvaput dok kroz njega prolazi.
  function passes(s, b, r) {
    const rows = b.rows || (b.rows = []);
    if (rows.includes(r)) return true;
    if (s.fx.pierce <= 0) return false;
    s.fx.pierce--;
    rows.push(r);
    return true;
  }

  function turn(b, vy) {
    b.vy = vy;
    b.rows = [];
  }

  function hit(s, r, c, cause) {
    if (s.fx.bomb > 0) {
      s.fx.bomb--;
      const cells = [[r, c]];
      const R = CFG.bombRadius;
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++)
          if ((dr || dc) && dr * dr + dc * dc <= R * R) cells.push([r + dr, c + dc]);
      emit(s, "bomb", { r, c });
      return destroy(s, cells, "bomb");
    }
    return destroy(s, [[r, c]], cause);
  }

  // Lopta se mice os po os, pa spojevi izmedu susjednih blokova ne mogu izmisliti lazni kut.
  function moveAxis(s, b, axis, d) {
    const Q = CFG.ballBox;
    b[axis] += d;
    const lo = (v) => Math.floor(v - Q + 1e-9);
    const hi = (v) => Math.floor(v + Q - 1e-9);
    let cells = [];
    for (let r = lo(b.y); r <= hi(b.y); r++)
      for (let c = lo(b.x); c <= hi(b.x); c++) if (occupied(s, r, c)) cells.push([r, c]);
    if (!cells.length) return;
    const blocked = cells.filter(([r]) => !passes(s, b, r));
    for (const cell of cells)
      if (!blocked.includes(cell) && occupied(s, cell[0], cell[1]) && hit(s, cell[0], cell[1], "pierce")) return; // zid se pomaknuo, popis celija vise ne vrijedi
    cells = blocked.filter(([r, c]) => occupied(s, r, c));
    if (!cells.length) return;
    const dist = ([r, c]) => (axis === "x" ? Math.abs(r + 0.5 - b.y) : Math.abs(c + 0.5 - b.x));
    cells.sort((a, z) => dist(a) - dist(z));
    const [r, c] = cells[0];
    const edge = axis === "x" ? c : r;
    b[axis] = d > 0 ? edge - Q : edge + 1 + Q;
    if (axis === "x") b.vx = -b.vx;
    else turn(b, -b.vy);
    hit(s, r, c, "ball");
    if (s.last) land(s, b);
  }

  // Zadnji let lopte je gotov. Za iducu rundu je vec ubrojena (s.kept).
  function land(s, b) {
    b.done = true;
    emit(s, "landed", { x: b.x, y: b.y });
  }

  function moveBall(s, b) {
    const Q = CFG.ballBox;
    const step = ballPace(s) * b.sp * TICK;
    const prevY = b.y;
    moveAxis(s, b, "x", b.vx * step);
    if (b.done) return;
    if (b.x < Q || b.x > W - Q) {
      b.x = Math.max(Q, Math.min(W - Q, b.x));
      b.vx = b.x < W / 2 ? Math.abs(b.vx) : -Math.abs(b.vx);
      emit(s, "wall", { x: b.x, y: b.y });
    }
    moveAxis(s, b, "y", b.vy * step);
    if (b.done) return;
    if (b.y < Q) {
      b.y = Q;
      turn(b, Math.abs(b.vy));
      emit(s, "wall", { x: b.x, y: b.y });
    }
    const p = s.paddle;
    const top = CFG.paddleY;
    if (b.vy > 0 && prevY + Q <= top + 1e-6 && b.y + Q >= top && Math.abs(b.x - p.x) <= p.w / 2 + Q) {
      b.y = top - Q;
      const off = (b.x - p.x) / (p.w / 2);
      aim(b, off);
      b.rows = [];
      b.sp = Math.min(b.sp * CFG.ballPerHit, CFG.ballHitTop);
      s.chain = 0;
      if (s.last || s.fx.sticky > 0) {
        if (!s.last) s.fx.sticky--;
        b.stuck = true;
        b.off = Math.max(-1, Math.min(1, off));
      }
      emit(s, "paddle", { x: b.x, off });
    }
    keepSteep(b);
  }

  function takeGift(s, g) {
    s.score += CFG.pts.gift;
    s.stats.gifts++;
    emit(s, "gift", { kind: g.k, from: g.from, x: g.x });
    if (g.k === "I") s.fx.pierce = CFG.pierceRows;
    if (g.k === "O") s.fx.bomb++;
    if (g.k === "L") s.fx.long = CFG.longTime;
    if (g.k === "S") s.fx.sticky += CFG.stickyCatches;
    if (g.k === "J") {
      s.extra += CFG.extraTime;
      if (!s.last) s.time += CFG.extraTime;
    }
    if (g.k === "T" && s.last) s.kept += 2;
    else if (g.k === "T") {
      // Od lopte koja pada tik uz reket ili ispod njega nove bi odmah pale s njom, pa tada krenu s reketa.
      const src = s.balls.find((b) => b.stuck || b.y < CFG.paddleY - (b.vy > 0 ? 2 : 0)) || { x: s.paddle.x, y: CFG.paddleY - CFG.ballBox, sp: 1, stuck: true };
      // S reketa nove dvije krenu svaka u svom nasumicnom smjeru, a u letu se odvoje od lopte lijevo i desno.
      const first = src.stuck ? 1.8 * rand(s) - 0.9 : 0;
      let second = first;
      while (src.stuck && Math.abs(second - first) < 0.3) second = 1.8 * rand(s) - 0.9;
      for (const [da, off] of [[-0.4, first], [0.4, second]]) {
        if (s.balls.length >= CFG.maxBalls) break;
        const nb = { x: src.x, y: src.y, sp: src.sp, stuck: false, off: 0, vx: 0, vy: 0 };
        if (src.stuck) aim(nb, off);
        else {
          nb.vx = src.vx * Math.cos(da) - src.vy * Math.sin(da);
          nb.vy = src.vx * Math.sin(da) + src.vy * Math.cos(da);
        }
        keepSteep(nb);
        s.balls.push(nb);
      }
    }
    if (g.k === "Z") {
      if (countBricks(s)) zap(s, g.x);
      else s.fx.zap++; // zida vise nema: ceka prvo ispucavanje u iducoj rundi
    }
  }

  // Munja dolazi odozdo: u svakom stupcu moze pogoditi samo zadnje polje. Dok je birala bilo koje,
  // cesto bi pogodila red uz strop i srusila vecinu zida odjednom.
  function zap(s, x) {
    const cells = [];
    for (let c = 0; c < W; c++) {
      let r = H - 1;
      while (r >= 0 && !s.grid[r][c]) r--;
      if (r >= 0) cells.push([r, c]);
    }
    const picked = [];
    while (picked.length < CFG.zapCount && cells.length)
      picked.push(cells.splice(Math.floor(rand(s) * cells.length), 1)[0]);
    if (!picked.length) return;
    emit(s, "zap", { x, cells: picked });
    destroy(s, picked, "zap");
  }

  // Runda je gotova i nijedna lopta vise ne leti: ceka se samo ono sto pada, pa to pozuri na reket.
  const homing = (s) => !!s.last && s.balls.every((b) => b.stuck);

  // Pojacanje leti ravno na reket, sve brze, gdje god reket bio.
  function pull(g, x, y) {
    g.v = (g.v || CFG.giftSpeed) + CFG.giftPull * TICK;
    const dist = Math.hypot(x - g.x, y - g.y);
    const part = Math.min(1, (g.v * TICK) / Math.max(dist, 1e-9));
    g.x += (x - g.x) * part;
    g.y += (y - g.y) * part;
  }

  function breakStep(s, inp) {
    const p = s.paddle;
    const wantW = s.fx.long > 0 ? CFG.paddleLong : CFG.paddleW;
    p.w += Math.max(-0.08, Math.min(0.08, wantW - p.w));
    if (inp.px !== null && inp.px !== undefined) p.x = inp.px;
    p.x = Math.max(p.w / 2, Math.min(W - p.w / 2, p.x));

    if (inp.launch && !s.last) {
      for (const b of s.balls) {
        if (b.stuck) {
          b.stuck = false;
          aim(b, b.off);
          s.started = true;
          emit(s, "launch", { x: b.x });
        }
      }
      for (; s.started && s.fx.zap > 0; s.fx.zap--) zap(s, p.x);
    }
    for (const b of s.balls.slice()) {
      if (b.stuck) {
        b.x = Math.max(CFG.ballBox, Math.min(W - CFG.ballBox, p.x + (b.off * p.w) / 2));
        b.y = CFG.paddleY - CFG.ballBox;
      } else moveBall(s, b);
    }
    const magnet = homing(s);
    for (const g of s.gifts) {
      if (magnet) pull(g, p.x, CFG.paddleY + 0.2);
      else g.y += CFG.giftSpeed * TICK;
    }
    const caught = s.gifts.filter(
      (g) => Math.abs(g.y - CFG.paddleY - 0.2) < 0.5 && Math.abs(g.x - p.x) <= p.w / 2 + 0.4
    );
    s.gifts = s.gifts.filter((g) => !caught.includes(g) && g.y < H + 1);
    for (const g of caught) takeGift(s, g);

    if (s.started && !s.last) {
      s.fx.long = Math.max(0, s.fx.long - TICK);
      s.time = Math.max(0, s.time - TICK);
    }

    s.balls = s.balls.filter((b) => !b.done && b.y < H + 0.6);
    const clean = countBricks(s) === 0;
    if (!s.last && (clean || s.time <= 0)) {
      // Runda je gotova, ali ono sto je u zraku jos vrijedi. Sat stoji, a izgubljena lopta se ne kaznjava.
      s.last = clean ? "clean" : "time";
      s.extra = Math.min(s.extra, s.time);
      s.kept = Math.max(1, s.balls.length); // koliko ih je sad u igri, toliko ih krece i u iducu rundu, i ako u zadnjem letu padnu
      emit(s, "last", { clean });
    }
    if (s.last) {
      // bez zida lopte nemaju sto pogoditi, pa se ceka samo pojacanje koje pada
      if (clean) {
        s.last = "clean"; // i kad zid padne tek u zadnjem letu
        for (const b of s.balls.splice(0)) land(s, b);
      }
      if (!s.gifts.length && s.balls.every((b) => b.stuck)) endBreak(s, clean);
      return;
    }
    if (!s.balls.length) {
      s.score += CFG.pts.lost;
      s.chain = 0;
      s.fx = noFx();
      s.stats.lost++;
      emit(s, "lost", { pts: CFG.pts.lost });
      serve(s, 1);
    }
  }

  function endBreak(s, clean) {
    s.clean = clean;
    let bonus = 0;
    if (clean) {
      bonus = CFG.pts.clean + Math.floor(s.time) * CFG.pts.second;
      s.score += bonus;
      s.stats.clean++;
    }
    s.balls = [];
    s.gifts = [];
    s.last = null;
    s.phase = "toBuild";
    s.wait = CFG.flipTicks;
    emit(s, "roundEnd", { clean, bonus, rest: countBricks(s) });
    emit(s, "flip", { to: "build" });
  }

  const topQuota = (s) => CFG.maxQuota + Math.floor(Math.max(0, s.round - CFG.quotaFrom) * CFG.quotaPerRound);
  const wallLimit = (s) => Math.min(CFG.maxWall + Math.max(0, s.round - CFG.wallFrom), CFG.maxWallLate);

  // Prazna polja do kojih se odozgo ne moze doci: zatvorio ih je zid koji je ostao.
  function sealed(s) {
    const open = new Set();
    const queue = [];
    const visit = (r, c) => {
      const key = r * W + c;
      if (r < 0 || r >= H || c < 0 || c >= W || s.grid[r][c] || open.has(key)) return;
      open.add(key);
      queue.push([r, c]);
    };
    for (let c = 0; c < W; c++) visit(H - 1, c); // pri slaganju je red 0 na dnu
    for (let i = 0; i < queue.length; i++) {
      const [r, c] = queue[i];
      visit(r - 1, c);
      visit(r + 1, c);
      visit(r, c - 1);
      visit(r, c + 1);
    }
    return W * H - countBricks(s) - open.size;
  }

  function startBuild(s) {
    s.round++;
    s.quota = Math.min(s.quota + (s.clean ? 2 : 1), topQuota(s));
    // Kvota raste dalje, ali poslije lose runde dobijes samo onoliko blokova koliko ih ima gdje stati.
    const wall = countBricks(s);
    const room = Math.floor((LIMIT * W - wall - sealed(s) - CFG.spare) / 4);
    s.left = Math.min(s.quota, Math.max(CFG.minBlocks, Math.floor((wallLimit(s) - wall) / 4)), Math.max(1, room));
    s.phase = "build";
    spawn(s);
  }

  // ---------- partija ----------

  function newGame(seed) {
    const s = {
      v: 6,
      seed: seed >>> 0,
      rng: seed >>> 0,
      tick: 0,
      phase: "build",
      wait: 0,
      round: 1,
      quota: CFG.firstQuota,
      left: CFG.firstQuota,
      clean: false,
      score: 0,
      stats: { broken: 0, gifts: 0, lost: 0, clean: 0 },
      grid: Array.from({ length: H }, () => Array(W).fill(null)),
      hot: Array(H).fill(false),
      nextId: 1,
      queue: [],
      giftBag: [],
      hold: null,
      held: false,
      piece: null,
      fall: 0,
      lock: 0,
      resets: 0,
      time: 0,
      started: false,
      paddle: { x: W / 2, w: CFG.paddleW },
      fx: noFx(),
      last: null, // "time" ili "clean" dok traje zadnji let
      kept: 0,
      extra: 0,
      balls: [],
      gifts: [],
      chain: 0,
      events: [],
    };
    spawn(s);
    return s;
  }

  function upgrade(s) {
    // Prije 0.4.0 je svaki blok nosio pojacanje.
    if (s.v === 1) {
      const block = (k) => ({ k, gift: true });
      s.queue = s.queue.map(block);
      s.hold = s.hold && block(s.hold);
      s.giftBag = [];
      if (s.piece) s.piece.gift = true;
      for (const row of s.grid) for (const c of row) if (c) c.gift = true;
      s.v = 2;
    }
    // Prije 0.13.0 je dar pripadao cijelom bloku. Ostaje na celiji na kojoj se znak tada crtao.
    if (s.v === 2) {
      const seen = new Set();
      for (const row of s.grid)
        for (const c of row) {
          if (!c || !c.gift) continue;
          c.gift = !seen.has(c.id);
          seen.add(c.id);
        }
      delete s.alive;
      s.v = 3;
    }
    // Prije 0.19.0 je oblik bloka odredivao pojacanje. Vec podijeljeni blokovi zadrze svoje.
    if (s.v === 3) {
      for (const b of [...s.grid.flat(), ...s.queue, s.hold, s.piece]) if (b) b.gift = b.gift ? b.k : null;
      s.v = 4;
    }
    // Prije 0.19.2 je pojacanje koje pada imalo boju po svojoj vrsti, a ne po bloku.
    if (s.v === 4) {
      for (const g of s.gifts) g.from = g.k;
      s.v = 5;
    }
    // Prije 0.22.0 se nista nije prenosilo u iducu rundu.
    if (s.v === 5) {
      s.fx = Object.assign(noFx(), s.phase === "break" ? s.fx : {});
      s.last = null;
      s.kept = s.extra = 0;
      s.v = 6;
    }
    if (s.v !== 6) return null;
    // Runda zapoceta dok je blokova smjelo biti vise: visak se ne slaze.
    const extra = s.quota - topQuota(s);
    if (extra > 0 && s.phase === "build") {
      s.quota -= extra;
      s.left = Math.max(1, s.left - extra);
    }
    return s;
  }

  // inp: { acts: ["left","right","cw","ccw","hold","drop"], soft, px, launch }
  function step(s, inp) {
    s.events = [];
    if (s.phase === "over") return s;
    s.tick++;
    if (s.phase === "build") buildStep(s, inp);
    else if (s.phase === "break") breakStep(s, inp);
    else if (--s.wait <= 0) {
      if (s.phase === "toBreak") startBreak(s);
      else startBuild(s);
    }
    return s;
  }

  const api = {
    W, H, LIMIT, TICK, KINDS, CFG,
    newGame, step, shapeCells, pieceCells, ghostY, fits, countBricks, room, loose, destroy, multiplier, gravity, ballPace, homing, startBreak, upgrade,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TAGame = api;
})(typeof window !== "undefined" ? window : globalThis);
