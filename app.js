// Prikaz, kontrole i petlja. Pravila su u game.js; ovdje se stanje samo crta i hrani potezima.
(function () {
  "use strict";
  const G = window.TAGame;
  const Art = window.TAArt;
  const Snd = window.TAAudio;
  const { W, H, LIMIT, TICK, CFG } = G;
  const $ = (id) => document.getElementById(id);
  const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- spremanje ----------

  const store = {
    get(key, def) {
      try {
        const v = JSON.parse(localStorage.getItem("ta:" + key));
        return v === null ? def : v;
      } catch {
        return def;
      }
    },
    set(key, v) {
      try {
        localStorage.setItem("ta:" + key, JSON.stringify(v));
      } catch {
        // privatni nacin rada: igra radi i bez spremanja
      }
    },
  };

  let lang = store.get("lang", "hr") === "en" ? "en" : "hr";
  let muted = store.get("muted", false) === true;
  let best = Number(store.get("best", 0)) || 0;
  let version = "";
  const T = () => window.TAStrings[lang];
  const num = (n) => n.toLocaleString(lang === "hr" ? "hr-HR" : "en-US", { useGrouping: "always" });

  // ---------- stanje sucelja ----------

  let s = null;
  let mode = "start"; // start | play | pause | over
  let frozen = false;
  let touch = matchMedia("(pointer: coarse)").matches;
  let auto = null;
  let record = [];

  const input = { acts: [], soft: false, launch: false, px: W / 2, dir: 0, next: 0, keys: new Set() };

  const view = { w: 0, h: 0, dpr: 1, cell: 30, bx: 0, by: 0, narrow: false };
  const canvas = $("c");
  const ctx = canvas.getContext("2d");
  const board = document.createElement("canvas"); // ploca s okvirom, izvor za okretanje
  const bctx = board.getContext("2d");
  let RIM = 0.32; // debljina okvira u celijama; layout je zaokruzi na cijele piksele

  const fx = {
    shards: [], pending: [], rings: [], texts: [], bolts: [], sparks: [],
    trails: new Map(), trauma: 0, stop: 0, paddleHit: 0, banner: null, heat: Array(H).fill(0), lockFlash: [],
    // Zid koji se zatvara: celija -> komad u letu. Pravila su ga vec pomaknula, ovo je samo prikaz.
    slide: new Map(), hit: [0, 0], landed: 0, bump: 0, bumpV: 0, lit: Array(H).fill(false),
  };
  // Eksplozija komad gurne dolje (KICK), a on onda "padne" natrag gore (PULL), sve u celijama i sekundama.
  const PULL = 60;
  const KICK = 6.5;

  function clearFx() {
    for (const k of ["shards", "pending", "rings", "texts", "bolts", "sparks", "lockFlash"]) fx[k] = [];
    fx.trails.clear();
    fx.slide.clear();
    fx.trauma = fx.stop = fx.landed = fx.bump = fx.bumpV = 0;
    fx.banner = null;
  }

  function layout() {
    view.w = innerWidth;
    view.h = innerHeight;
    view.dpr = Math.min(devicePixelRatio || 1, 2);
    view.narrow = view.w < view.h * 0.95;
    const top = view.narrow ? 100 : 28;
    const bottom = view.narrow ? 16 : 28;
    const side = view.narrow ? 14 : 400;
    // Celija i rub ploce su cijeli broj piksela ekrana, inace se medu celijama vide savovi.
    const fit = Math.min((view.w - side) / (W + 0.64), (view.h - top - bottom) / (H + 0.64));
    const px = Math.max(8, Math.floor(fit * view.dpr));
    const snap = (v) => Math.round(v * view.dpr) / view.dpr;
    view.cell = px / view.dpr;
    RIM = Math.round(px * 0.32) / px;
    view.bx = snap((view.w - view.cell * W) / 2);
    view.by = snap(top + (view.h - top - bottom - view.cell * H) / 2);
    canvas.width = view.w * view.dpr;
    canvas.height = view.h * view.dpr;
    board.width = Math.round((W + 2 * RIM) * px);
    board.height = Math.round((H + 2 * RIM) * px);
    document.body.classList.toggle("narrow", view.narrow);
    const st = document.documentElement.style;
    st.setProperty("--bx", view.bx + "px");
    st.setProperty("--by", view.by + "px");
    st.setProperty("--cell", view.cell + "px");
    hud.key = "";
  }

  // ---------- crtanje ploce ----------

  // up = true dok gradis: baza zida je na dnu ekrana
  const rowY = (r, up) => (up ? H - 1 - r : r);

  function drawBoard(up) {
    const g = bctx;
    const c = view.cell * view.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, board.width, board.height);
    g.setTransform(c, 0, 0, c, RIM * c, RIM * c);
    g.fillStyle = "#232326";
    g.beginPath();
    g.roundRect(-RIM, -RIM, W + 2 * RIM, H + 2 * RIM, 0.3);
    g.fill();
    g.fillStyle = "#38383c";
    g.fillRect(-RIM + 0.3, -RIM, W + 2 * RIM - 0.6, 0.05);
    g.fillStyle = "#101012";
    g.fillRect(0, 0, W, H);

    if (up) {
      g.fillStyle = "#1a1a1d";
      for (let x = 1; x < W; x++) g.fillRect(x - 0.015, 0, 0.03, H);
      const y = H - LIMIT;
      g.fillStyle = "#6d3a34";
      for (let x = 0.1; x < W; x += 0.5) g.fillRect(x, y - 0.025, 0.3, 0.05);
    }

    // svjetla u okviru pokazuju red s fitiljem
    for (let r = 0; r < H; r++) {
      if (!fuseLit(r)) continue;
      g.fillStyle = Art.FUSE;
      const y = brickY(r, up, Math.round(c)) + 0.36;
      g.fillRect(-RIM + 0.09, y, 0.14, 0.28);
      g.fillRect(W + RIM - 0.23, y, 0.14, 0.28);
    }
    drawBricks(g, c, up);
  }

  const lag = (cell) => (fx.slide.has(cell) ? fx.slide.get(cell).d : 0);
  // Mjesto reda s fitiljem, na cijeli piksel.
  const brickY = (r, up, px) => rowY(r, up) + (up ? 0 : Math.round(lag(s.grid[r][0]) * px) / px);
  // Fitilj se crta tek kad je cijeli red na okupu.
  const fuseLit = (r) => s.hot[r] && s.grid[r].every((cell) => lag(cell) === lag(s.grid[r][0]) && !(fx.slide.get(cell) || {}).a);

  // Komad u letu crta se malo zaokrenut oko svoje sredine.
  function pose(g, b) {
    g.translate(b.cx + b.x, b.cy + b.d);
    g.rotate(b.a);
    g.translate(-b.cx, -b.cy);
  }

  function drawBricks(g, c, up) {
    const px = Math.round(c);
    const marked = new Set();
    const flying = [];
    const same = (r, col, id) => r >= 0 && r < H && col >= 0 && col < W && s.grid[r][col] && s.grid[r][col].id === id;
    for (let r = 0; r < H; r++) {
      for (let col = 0; col < W; col++) {
        const cell = s.grid[r][col];
        if (!cell) continue;
        const above = up ? r + 1 : r - 1;
        const below = up ? r - 1 : r + 1;
        const mask =
          (same(above, col, cell.id) ? 1 : 0) |
          (same(r, col + 1, cell.id) ? 2 : 0) |
          (same(below, col, cell.id) ? 4 : 0) |
          (same(r, col - 1, cell.id) ? 8 : 0);
        const img = Art.brick(cell.k, mask, px);
        const b = fx.slide.get(cell);
        if (b) flying.push([b, img, col, r]);
        else g.drawImage(img, col, rowY(r, up), 1, 1);
      }
    }
    // mrvu vece celije, da se u zaokrenutom komadu ne vide savovi
    for (const [b, img, col, r] of flying) {
      g.save();
      pose(g, b);
      g.drawImage(img, col - 0.012, r - 0.012, 1.024, 1.024);
      g.restore();
    }
    for (let r = 0; r < H; r++) {
      if (!fuseLit(r)) continue;
      const y = brickY(r, up, px) + 0.5;
      const beat = 0.75 + 0.25 * Math.sin(performance.now() / 160 + r);
      g.strokeStyle = "rgba(20,12,6,0.55)";
      g.lineWidth = 0.26;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      g.strokeStyle = Art.FUSE;
      g.globalAlpha = beat;
      g.lineWidth = 0.11;
      g.stroke();
      g.globalAlpha = 1;
    }
    for (let r = 0; r < H; r++) {
      for (let col = 0; col < W; col++) {
        const cell = s.grid[r][col];
        if (!cell || !cell.gift || marked.has(cell.id)) continue;
        marked.add(cell.id);
        g.save();
        if (fx.slide.has(cell)) pose(g, fx.slide.get(cell));
        g.translate(col + 0.5, rowY(r, up) + 0.5);
        if (fuseLit(r)) {
          g.fillStyle = Art.COLORS[cell.k];
          g.beginPath();
          g.arc(0, 0, 0.4, 0, 7);
          g.fill();
        }
        g.scale(0.68, 0.68);
        g.fillStyle = g.strokeStyle = "rgba(10,10,11,0.72)";
        Art.glyph(g, cell.k);
        g.restore();
      }
    }
  }

  function drawPiece(g) {
    const p = s.piece;
    if (!p) return;
    const px = Math.round(view.cell * view.dpr);
    const cells = G.pieceCells(p);
    const has = (x, y) => cells.some((q) => q[0] === x && q[1] === y);
    const dy = p.y - G.ghostY(s);
    g.strokeStyle = Art.COLORS[p.k];
    g.lineWidth = 0.07;
    g.globalAlpha = 0.75;
    for (const [x, y] of cells) {
      const Y = rowY(y - dy, true);
      g.beginPath();
      const e = 0.06;
      // rub ide do kraja celije ondje gdje se blok nastavlja, da obris bude jedna crta
      const x0 = has(x - 1, y) ? x : x + e;
      const x1 = has(x + 1, y) ? x + 1 : x + 1 - e;
      const y0 = has(x, y + 1) ? Y : Y + e;
      const y1 = has(x, y - 1) ? Y + 1 : Y + 1 - e;
      if (!has(x, y + 1)) { g.moveTo(x0, y0); g.lineTo(x1, y0); }
      if (!has(x, y - 1)) { g.moveTo(x0, y1); g.lineTo(x1, y1); }
      if (!has(x - 1, y)) { g.moveTo(x0, y0); g.lineTo(x0, y1); }
      if (!has(x + 1, y)) { g.moveTo(x1, y0); g.lineTo(x1, y1); }
      g.stroke();
    }
    g.globalAlpha = 1;
    for (const [x, y] of cells) {
      if (y >= H) continue;
      const mask = (has(x, y + 1) ? 1 : 0) | (has(x + 1, y) ? 2 : 0) | (has(x, y - 1) ? 4 : 0) | (has(x - 1, y) ? 8 : 0);
      g.drawImage(Art.brick(p.k, mask, px), x, rowY(y, true), 1, 1);
    }
    if (!p.gift) return;
    g.save();
    g.translate(p.x + 0.5, rowY(p.y, true) + 0.5);
    g.scale(0.68, 0.68);
    g.fillStyle = g.strokeStyle = "rgba(10,10,11,0.72)";
    Art.glyph(g, p.k);
    g.restore();
  }

  // Ploca se okrece oko vodoravne osovine: slika se reze na trake i svaka dobije svoju dubinu.
  function drawFlip(angle) {
    const g = ctx;
    const D = 4.2;
    // kamera se odmakne taman toliko da blizi rub ne prijede preko natpisa sa strane
    const back = (D - Math.abs(Math.sin(angle))) / D;
    const hw = (W / 2 + RIM) * view.cell * back;
    const hh = (H / 2 + RIM) * view.cell * back;
    const cx = view.bx + (W / 2) * view.cell;
    const cy = view.by + (H / 2) * view.cell;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const flipped = cos < 0;
    const N = 90;
    const strips = [];
    for (let i = 0; i < N; i++) {
      const v0 = (i / N) * 2 - 1;
      const v1 = ((i + 1) / N) * 2 - 1;
      // iza okomice gledamo drugu stranu, pa ista traka lezi zrcalno
      const a = flipped ? -v0 : v0;
      const b = flipped ? -v1 : v1;
      const k0 = D / (D - a * sin);
      const k1 = D / (D - b * sin);
      strips.push({ i, y0: cy + a * cos * k0 * hh, y1: cy + b * cos * k1 * hh, k: (k0 + k1) / 2 });
    }
    g.imageSmoothingEnabled = true;
    const sh = board.height / N;
    for (const t of strips) {
      const h = t.y1 - t.y0;
      if (h <= 0) continue;
      g.drawImage(board, 0, t.i * sh, board.width, sh, cx - hw * t.k, t.y0, 2 * hw * t.k, h + 0.7);
    }
    g.fillStyle = `rgba(6,6,7,${0.5 * Math.abs(sin)})`;
    const top = strips[0];
    const bot = strips[N - 1];
    g.beginPath();
    g.moveTo(cx - hw * top.k, top.y0);
    g.lineTo(cx + hw * top.k, top.y0);
    g.lineTo(cx + hw * bot.k, bot.y1);
    g.lineTo(cx - hw * bot.k, bot.y1);
    g.fill();
    // rub ploce, vidi se dok stoji bridom prema nama
    const near = flipped ? top : bot;
    const edgeY = flipped ? top.y0 : bot.y1;
    const thick = view.cell * 0.75 * Math.abs(sin);
    g.fillStyle = "#4a4a4f";
    g.fillRect(cx - hw * near.k, flipped ? edgeY - thick : edgeY, 2 * hw * near.k, thick);
  }

  // Kut okretanja 0..PI, sa zastojem na pocetku i odskokom na kraju
  function flipAngle(p) {
    const t = clamp((p - 0.1) / 0.62, 0, 1);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const after = clamp((p - 0.72) / 0.28, 0, 1);
    return Math.PI * e - 0.09 * Math.sin(after * Math.PI * 2.5) * (1 - after);
  }

  // ---------- crtanje svega ostalog ----------

  function drawPaddle(g) {
    const p = s.paddle;
    const y = CFG.paddleY + fx.paddleHit * 0.12;
    const x = p.x - p.w / 2;
    g.fillStyle = "#77757a";
    g.beginPath();
    g.roundRect(x, y + 0.06, p.w, 0.44, 0.22);
    g.fill();
    g.fillStyle = Art.INK;
    g.beginPath();
    g.roundRect(x, y, p.w, 0.36, 0.18);
    g.fill();
    if (s.fx.long > 0) {
      g.fillStyle = Art.COLORS.L;
      const part = clamp(s.fx.long / CFG.longTime, 0, 1);
      g.fillRect(p.x - (p.w / 2 - 0.3) * part, y + 0.15, (p.w - 0.6) * part, 0.07);
    }
    if (s.fx.sticky > 0) {
      g.fillStyle = Art.COLORS.S;
      for (let i = 0; i < s.fx.sticky; i++) {
        g.beginPath();
        g.arc(p.x + (i - (s.fx.sticky - 1) / 2) * 0.4, y - 0.02, 0.11, Math.PI, 0);
        g.fill();
      }
    }
  }

  function drawBalls(g, a) {
    for (const b of s.balls) {
      const x = b.ox === undefined ? b.x : b.ox + (b.x - b.ox) * a;
      const y = b.oy === undefined ? b.y : b.oy + (b.y - b.oy) * a;
      const trail = fx.trails.get(b) || [];
      const pierce = s.fx.pierce > 0;
      trail.forEach((t, i) => {
        const f = (i + 1) / trail.length;
        g.globalAlpha = f * (pierce ? 0.6 : 0.22);
        g.fillStyle = pierce ? Art.COLORS.I : Art.INK;
        g.beginPath();
        g.arc(t[0], t[1], 0.26 * f, 0, 7);
        g.fill();
      });
      g.globalAlpha = 1;
      g.fillStyle = pierce ? "#bdf3fb" : Art.INK;
      g.beginPath();
      g.arc(x, y, 0.28, 0, 7);
      g.fill();
      if (s.fx.bomb > 0) {
        g.fillStyle = "#17171a";
        g.beginPath();
        g.arc(x, y, 0.19, 0, 7);
        g.fill();
        g.fillStyle = Art.COLORS.O;
        g.beginPath();
        g.arc(x, y, 0.07 + 0.05 * Math.sin(performance.now() / 60), 0, 7);
        g.fill();
      }
      if (b.stuck) {
        const ang = b.off * CFG.maxAngle;
        g.fillStyle = "#6f6d69";
        for (let i = 1; i <= 5; i++) {
          g.beginPath();
          g.arc(x + Math.sin(ang) * i * 0.6, y - Math.cos(ang) * i * 0.6, 0.06, 0, 7);
          g.fill();
        }
      }
    }
  }

  function drawGifts(g) {
    for (const q of s.gifts) {
      g.save();
      g.translate(q.x, q.y);
      g.fillStyle = Art.COLORS[q.k];
      g.beginPath();
      g.roundRect(-0.6, -0.38, 1.2, 0.76, 0.38);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.3)";
      g.beginPath();
      g.roundRect(-0.42, -0.33, 0.84, 0.09, 0.04);
      g.fill();
      g.scale(0.66, 0.66);
      g.fillStyle = g.strokeStyle = "rgba(10,10,11,0.85)";
      Art.glyph(g, q.k);
      g.restore();
    }
  }

  function drawTimer(g) {
    const part = clamp(s.time / CFG.breakTime, 0, 1);
    g.fillStyle = "#1d1d20";
    g.fillRect(0, H - 0.22, W, 0.12);
    g.fillStyle = s.time < 6 ? "#ff6a52" : "#8f8c86";
    g.fillRect((W * (1 - part)) / 2, H - 0.22, W * part, 0.12);
  }

  function drawFx(g) {
    const px = Math.round(view.cell * view.dpr);
    for (const q of fx.pending) g.drawImage(Art.brick(q.k, 0, px), q.x, q.y, 1, 1);
    for (const q of fx.shards) {
      g.globalAlpha = clamp(q.life * 3, 0, 1);
      g.fillStyle = q.color;
      g.save();
      g.translate(q.x, q.y);
      g.rotate(q.a);
      g.beginPath();
      g.moveTo(-q.d, -q.d * 0.6);
      g.lineTo(q.d, -q.d * 0.3);
      g.lineTo(q.d * 0.2, q.d);
      g.fill();
      g.restore();
    }
    for (const q of fx.sparks) {
      g.globalAlpha = clamp(q.life * 4, 0, 1);
      g.strokeStyle = q.color;
      g.lineWidth = 0.06;
      g.beginPath();
      g.moveTo(q.x, q.y);
      g.lineTo(q.x - q.vx * 0.035, q.y - q.vy * 0.035);
      g.stroke();
    }
    for (const q of fx.rings) {
      const t = 1 - q.life / q.max;
      g.globalAlpha = 1 - t;
      g.strokeStyle = q.color;
      g.lineWidth = 0.3 * (1 - t) + 0.02;
      g.beginPath();
      g.arc(q.x, q.y, q.r * (1 - Math.pow(1 - t, 3)), 0, 7);
      g.stroke();
    }
    for (const q of fx.bolts) {
      g.globalAlpha = clamp(q.life * 5, 0, 1);
      g.strokeStyle = "#ffd9d2";
      g.lineWidth = 0.1;
      g.lineJoin = "round";
      g.beginPath();
      q.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.stroke();
    }
    for (const q of fx.lockFlash) {
      g.globalAlpha = q.life * 3;
      g.fillStyle = "#ffffff";
      g.fillRect(q.x, q.y, 1, 1);
    }
    g.globalAlpha = 1;
  }

  // Platno je u celijama, a font ispod 1 px preglednici zaokruze, pa se tekst crta uvecan.
  function setFont(g, size) {
    g.font = `600 ${size}px Bahnschrift, "DIN Alternate", "Roboto Condensed", system-ui, sans-serif`;
  }

  function inPixels(g, x, y, fn) {
    g.save();
    g.translate(x, y);
    g.scale(1 / view.cell, 1 / view.cell);
    fn();
    g.restore();
  }

  function render(a) {
    const g = ctx;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.fillStyle = "#0a0a0b";
    g.fillRect(0, 0, view.w, view.h);
    if (!s) return;
    const shake = fx.trauma * fx.trauma;
    if (shake > 0.0005) {
      const t = performance.now() / 1000;
      const jolt = (hz, at) => Math.round(Math.sin(t * hz + at) * shake * view.cell * 0.3 * view.dpr) / view.dpr;
      g.translate(jolt(83, 0), jolt(97, 2));
    }
    g.translate(0, Math.round(fx.bump * view.cell * view.dpr) / view.dpr);
    // osovina
    const midY = view.by + (H / 2) * view.cell;
    g.fillStyle = "#55555b";
    const ax = view.cell * (RIM + 0.28);
    g.fillRect(view.bx - ax, midY - view.cell * 0.4, view.cell * 0.4, view.cell * 0.8);
    g.fillRect(view.bx + W * view.cell + ax - view.cell * 0.4, midY - view.cell * 0.4, view.cell * 0.4, view.cell * 0.8);

    const flipping = s.phase === "toBreak" || s.phase === "toBuild";
    let upright = s.phase === "build" || s.phase === "over";
    if (flipping) {
      const angle = flipAngle(1 - s.wait / CFG.flipTicks);
      const second = Math.cos(angle) < 0;
      upright = (s.phase === "toBreak") !== second;
      drawBoard(upright);
      drawFlip(angle);
    } else {
      drawBoard(upright);
      g.drawImage(board, view.bx - RIM * view.cell, view.by - RIM * view.cell, board.width / view.dpr, board.height / view.dpr);
    }
    g.save();
    g.translate(view.bx, view.by);
    g.scale(view.cell, view.cell);
    if (s.phase === "build") drawPiece(g);
    drawFx(g); // krhotine idu ispod dara, lopte i reketa, da ih ne prekriju
    if (s.phase === "break") {
      drawTimer(g);
      g.save();
      g.beginPath();
      g.rect(0, 0, W, H);
      g.clip();
      drawGifts(g);
      drawBalls(g, a);
      drawPaddle(g);
      g.restore();
    }
    drawFxText(g);
    if (s.phase === "break" && !s.started && mode === "play") {
      inPixels(g, W / 2, 15.6, () => {
        g.fillStyle = Art.INK;
        g.textAlign = "center";
        setFont(g, Math.max(16, view.cell * 0.55));
        g.fillText(touch ? T().launchTouch : T().launchKeys, 0, 0);
      });
    }
    if (fx.banner) {
      const q = fx.banner;
      inPixels(g, W / 2, H / 2, () => {
        const text = q.text;
        let size = view.cell * 1.15;
        setFont(g, size);
        size *= Math.min(1, (W * view.cell * 0.9) / g.measureText(text).width);
        setFont(g, size);
        g.globalAlpha = clamp(Math.min((q.max - q.life) * 6, q.life * 4), 0, 1);
        const w = g.measureText(text).width + size;
        g.fillStyle = "rgba(8,8,9,0.8)";
        g.beginPath();
        g.roundRect(-w / 2, -size, w, size * 2, 6);
        g.fill();
        g.fillStyle = Art.INK;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(text, 0, 0);
        g.globalAlpha = 1;
      });
    }
    g.restore();
  }

  function drawFxText(g) {
    for (const q of fx.texts) {
      setFont(g, 100);
      const half = (g.measureText(q.text).width / 200) * q.size;
      inPixels(g, clamp(q.x, half, W - half), q.y, () => {
        g.globalAlpha = clamp(q.life * 2.5, 0, 1);
        g.fillStyle = q.color;
        g.textAlign = "center";
        g.textBaseline = "middle";
        setFont(g, q.size * view.cell);
        g.lineWidth = 4;
        g.strokeStyle = "rgba(8,8,9,0.75)";
        g.lineJoin = "round";
        g.strokeText(q.text, 0, 0);
        g.fillText(q.text, 0, 0);
        g.globalAlpha = 1;
      });
    }
  }

  // ---------- efekti ----------

  const rnd = (a, b) => a + Math.random() * (b - a);

  function shatter(k, x, y, n, power) {
    if (fx.shards.length > 700) return;
    const base = Art.COLORS[k];
    for (let i = 0; i < n; i++) {
      fx.shards.push({
        x: x + rnd(0.15, 0.85), y: y + rnd(0.15, 0.85),
        vx: rnd(-1, 1) * power, vy: rnd(-1.1, 0.7) * power,
        a: rnd(0, 6), va: rnd(-12, 12), d: rnd(0.08, 0.22), life: rnd(0.35, 0.8),
        color: i % 3 ? base : Art.mix(base, i % 2 ? "#ffffff" : "#000000", 0.35),
      });
    }
  }

  function sparks(x, y, n, color, power) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28);
      const v = rnd(0.3, 1) * power;
      fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.15, 0.4), color });
    }
  }

  function banner(text, sec) {
    fx.banner = { text, life: sec, max: sec };
  }

  function onEvent(e) {
    if (e.type === "move") Snd.play("move");
    if (e.type === "rotate") Snd.play("rotate");
    if (e.type === "hold") Snd.play("hold");
    if (e.type === "drop") {
      fx.trauma = Math.max(fx.trauma, 0.22);
      for (const [x, y] of e.cells)
        for (let i = 0; i < Math.min(e.dist, 5); i++)
          fx.sparks.push({ x: x + rnd(0.1, 0.9), y: H - y - rnd(0, 1), vx: 0, vy: rnd(8, 22), life: rnd(0.08, 0.2), color: Art.COLORS[e.kind] });
    }
    if (e.type === "lock") {
      Snd.play("lock", e.hard);
      for (const [x, y] of e.cells) fx.lockFlash.push({ x, y: H - 1 - y, life: 0.12 });
    }
    if (e.type === "hot") {
      Snd.play("hot", e.rows.length);
      for (const r of e.rows)
        for (let x = 0; x <= W; x += 0.5) sparks(x, s.phase === "break" ? r + 0.5 : H - 0.5 - r, 2, Art.FUSE, 6);
    }
    if (e.type === "flip") {
      Snd.play("flip");
      fx.slide.clear();
      clunked = false;
      if (e.to === "break") banner(T().roundN(s.round), 1.1);
    }
    if (e.type === "launch") Snd.play("launch");
    if (e.type === "wall") Snd.play("wall");
    if (e.type === "paddle") {
      Snd.play("paddle", e.off);
      fx.paddleHit = 1;
      sparks(e.x, CFG.paddleY, 4, Art.INK, 5);
    }
    if (e.type === "break") {
      fx.hit = e.at;
      if (e.cause === "ball" || e.cause === "pierce") Snd.play("brick", e.chain);
      const wide = e.cells.length > 3;
      for (const c of e.cells) {
        const dist = Math.abs(c.c - e.at[1]) + Math.abs(c.r - e.at[0]);
        if (wide && dist > 0) fx.pending.push({ k: c.k, x: c.c, y: c.r, t: dist * 0.024 });
        else shatter(c.k, c.c, c.r, 9, 7);
      }
    }
    if (e.type === "row") {
      Snd.play("row");
      fx.trauma = Math.min(1, fx.trauma + 0.4);
      fx.stop = Math.max(fx.stop, 0.06);
    }
    if (e.type === "settle") toss(e);
    if (e.type === "bomb") {
      Snd.play("bomb");
      fx.trauma = Math.min(1, fx.trauma + 0.55);
      fx.stop = Math.max(fx.stop, 0.07);
      fx.rings.push({ x: e.c + 0.5, y: e.r + 0.5, r: 3.4, life: 0.4, max: 0.4, color: Art.COLORS.O });
    }
    if (e.type === "zap") {
      Snd.play("zap");
      fx.trauma = Math.min(1, fx.trauma + 0.35);
      for (const [r, c] of e.cells) {
        const pts = [[e.x, CFG.paddleY]];
        for (let i = 1; i < 7; i++) {
          const t = i / 7;
          pts.push([e.x + (c + 0.5 - e.x) * t + rnd(-0.5, 0.5), CFG.paddleY + (r + 0.5 - CFG.paddleY) * t]);
        }
        pts.push([c + 0.5, r + 0.5]);
        fx.bolts.push({ pts, life: 0.28 });
      }
    }
    if (e.type === "score" && e.pts > 0) {
      fx.texts.push({
        x: e.c + 0.5, y: e.r + 1.1, vy: -1.2, life: 0.75, color: Art.INK,
        size: clamp(0.5 + e.pts / 400, 0.5, 1.5), text: "+" + e.pts,
      });
    }
    if (e.type === "gift") {
      Snd.play("gift");
      sparks(e.x, CFG.paddleY, 16, Art.COLORS[e.kind], 9);
      // dva dara odjednom: drugi natpis ide iznad prvoga
      const above = fx.texts.filter((q) => q.name).reduce((y, q) => Math.min(y, q.y - 1), CFG.paddleY - 1.2);
      fx.texts.push({ name: true, x: e.x, y: above, vy: -1.4, life: 1.2, size: 0.78, color: Art.COLORS[e.kind], text: T().gifts[e.kind][0] });
    }
    if (e.type === "lost") {
      Snd.play("lost");
      fx.trauma = Math.max(fx.trauma, 0.35);
      fx.texts.push({ x: s.paddle.x, y: CFG.paddleY - 1.4, vy: -0.8, life: 1.1, size: 0.8, color: "#ff6a52", text: "\u2212" + -e.pts });
    }
    if (e.type === "roundEnd") {
      Snd.play(e.clean ? "clean" : "timeUp");
      banner(e.clean ? T().clean(e.bonus) : T().rest(e.rest), 1.7);
      save();
    }
    if (e.type === "over") {
      Snd.play("over");
      finish();
    }
  }

  let clunked = true;

  // ---------- zid se zatvara ----------

  // Zid se raspadne na blokove. Svaki krene kad eksplozija stigne do njega, odleti dolje pa "padne" gore.
  function toss(e) {
    const by = new Map(e.cells);
    const seen = new Set();
    if (!fx.slide.size) fx.landed = 0;
    const flood = (r, c, id, n, out) => {
      const cell = r >= 0 && r < H && s.grid[r][c];
      if (!cell || seen.has(cell) || cell.id !== id || by.get(cell) !== n) return out;
      seen.add(cell);
      out.push([r, c]);
      for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) flood(y, x, id, n, out);
      return out;
    };
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const cell = s.grid[r][c];
        if (!cell || seen.has(cell) || !by.has(cell)) continue;
        const n = by.get(cell);
        const cells = flood(r, c, cell.id, n, []);
        // komad koji je vec u letu nastavlja odande gdje jest
        const old = cells.map(([y, x]) => fx.slide.get(s.grid[y][x])).filter(Boolean).sort((p, q) => q.d - p.d)[0];
        const deep = Math.abs(r + n - fx.hit[0]);
        const far = Math.min(...cells.map(([, x]) => Math.abs(x - fx.hit[1])));
        const wild = e.rows ? 1 : 1.5;
        const b = {
          d: n + (old ? old.d : 0), v: old ? old.v : 0, a: 0, x: 0,
          a0: old ? old.a : 0, x0: old ? old.x : 0,
          wait: e.rows ? far * 0.024 + Math.min(deep, 8) * 0.01 : 0.03,
          kick: e.rows ? KICK + Math.min(deep, 8) * 0.7 + rnd(0, 1.8) : rnd(3, 5),
          tilt: rnd(0.07, 0.17) * wild * (Math.random() < 0.5 ? -1 : 1), drift: rnd(-0.12, 0.12),
          t: 0, len: 1, hit: false, cells,
        };
        middle(b);
        for (const [y, x] of cells) fx.slide.set(s.grid[y][x], b);
      }
    }
    Snd.play("pull", e.rows);
  }

  function middle(b) {
    const mid = (i) => (Math.min(...b.cells.map((q) => q[i])) + Math.max(...b.cells.map((q) => q[i])) + 1) / 2;
    b.cy = mid(0);
    b.cx = mid(1);
  }

  function kickOff(b, v) {
    b.wait = 0;
    b.v = Math.max(b.v, b.kick, v);
    b.len = (b.v + Math.sqrt(b.v * b.v + 2 * PULL * b.d)) / PULL;
  }

  function slam(b) {
    fx.landed++;
    Snd.play("slam", fx.landed);
    fx.trauma = Math.min(0.75, fx.trauma + 0.03 * b.cells.length);
    fx.bumpV -= 0.55 * b.cells.length;
    for (const [r, c] of b.cells) {
      const k = s.grid[r][c].k;
      fx.lockFlash.push({ x: c, y: r, life: 0.1 });
      if (r > 0 && (!s.grid[r - 1][c] || fx.slide.get(s.grid[r - 1][c]) === b)) continue;
      // na mjestu udarca prasina ode u stranu, a mrvice padnu
      for (const side of [-1, 1])
        fx.sparks.push({ x: c + rnd(0.2, 0.8), y: r + 0.04, vx: side * rnd(3, 9), vy: rnd(0, 2.5), life: rnd(0.12, 0.3), color: Art.INK });
      if (fx.shards.length < 500)
        for (let i = 0; i < 2; i++)
          fx.shards.push({
            x: c + rnd(0.1, 0.9), y: r + rnd(0, 0.3), vx: rnd(-1.6, 1.6), vy: rnd(1, 6), a: rnd(0, 6), va: rnd(-14, 14),
            d: rnd(0.05, 0.12), life: rnd(0.5, 1), color: Art.mix(Art.COLORS[k], "#000000", rnd(0, 0.4)),
          });
    }
  }

  function updateWall(dt) {
    fx.bumpV += (-900 * fx.bump - 26 * fx.bumpV) * dt;
    fx.bump = clamp(fx.bump + fx.bumpV * dt, -0.3, 0.3);
    if (fx.slide.size) {
      const now = new Map();
      const all = new Set();
      for (let r = 0; r < H; r++) {
        for (let c = 0; c < W; c++) {
          const b = fx.slide.get(s.grid[r][c]);
          if (!b) continue;
          if (!all.has(b)) b.cells = [];
          all.add(b);
          b.cells.push([r, c]);
          now.set(s.grid[r][c], b);
        }
      }
      fx.slide = now;
      for (const b of all) {
        if (b.wait > 0 && (b.wait -= dt) > 0) continue;
        if (!b.t) kickOff(b, 0);
        b.t += dt;
        b.v -= PULL * dt;
        b.d += b.v * dt;
      }
      // Donji komad ne moze proci kroz gornji: gura ga ispred sebe. Par prolaza jer su komadi isprepleteni.
      for (let pass = 0; pass < 3; pass++) {
        for (const b of all) {
          for (const [r, c] of b.cells) {
            let y = r - 1;
            while (y >= 0 && !s.grid[y][c]) y--;
            const top = y >= 0 && fx.slide.get(s.grid[y][c]);
            if (!top || top === b || b.d >= top.d - (r - y - 1)) continue;
            b.d = top.d - (r - y - 1);
            if (!b.t) {
              kickOff(b, top.v);
              b.t = dt;
            } else b.v = Math.max(b.v, top.v);
          }
        }
      }
      for (const b of all) {
        middle(b);
        const u = clamp(b.t / b.len, 0, 1);
        b.a = b.a0 * (1 - u) + b.tilt * Math.sin(Math.PI * u);
        b.x = b.x0 * (1 - u) + b.drift * Math.sin(Math.PI * u);
        if (b.d > 0 || b.wait > 0) continue;
        b.a = b.x = b.a0 = b.x0 = b.tilt = b.drift = b.d = 0;
        if (!b.hit) slam(b);
        // jedan mali odskok, pa je na mjestu
        if (!b.hit && b.v < -5) b.v *= -0.2;
        else for (const [r, c] of b.cells) fx.slide.delete(s.grid[r][c]);
        b.hit = true;
      }
      if (!fx.slide.size && fx.landed > 3) {
        Snd.play("shut");
        fx.trauma = Math.min(0.8, fx.trauma + 0.25);
      }
    }
    // fitilj se ponovno upali kad mu se red sastavi
    for (let r = 0; r < H; r++) {
      const lit = s.phase === "break" && fuseLit(r);
      if (lit && !fx.lit[r] && fx.landed) for (let x = 0; x <= W; x += 0.5) sparks(x, r + 0.5, 1, Art.FUSE, 6);
      fx.lit[r] = lit;
    }
  }

  function updateFx(dt) {
    const move = (list, g) => {
      for (const q of list) {
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.vy += g * dt;
        if (q.va) q.a += q.va * dt;
        q.life -= dt;
      }
      return list.filter((q) => q.life > 0);
    };
    fx.shards = move(fx.shards, 26);
    fx.sparks = move(fx.sparks, 0);
    for (const q of fx.pending) {
      q.t -= dt;
      if (q.t <= 0) {
        shatter(q.k, q.x, q.y, 8, 7);
        sparks(q.x + 0.5, q.y + 0.5, 3, Art.FUSE, 8);
      }
    }
    fx.pending = fx.pending.filter((q) => q.t > 0);
    for (const q of fx.texts) {
      q.y += q.vy * dt;
      q.life -= dt;
    }
    fx.texts = fx.texts.filter((q) => q.life > 0);
    for (const k of ["rings", "bolts", "lockFlash"]) {
      for (const q of fx[k]) q.life -= dt;
      fx[k] = fx[k].filter((q) => q.life > 0);
    }
    updateWall(dt);
    fx.trauma = Math.max(0, fx.trauma - 1.7 * dt);
    fx.paddleHit = Math.max(0, fx.paddleHit - 8 * dt);
    if (fx.banner && (fx.banner.life -= dt) <= 0) fx.banner = null;
    for (const b of fx.trails.keys()) if (!s.balls.includes(b)) fx.trails.delete(b);
    for (const b of s.balls) {
      const t = fx.trails.get(b) || [];
      if (b.stuck) t.length = 0;
      else t.push([b.x, b.y]);
      while (t.length > (s.fx.pierce > 0 ? 9 + 3 * s.fx.pierce : 9)) t.shift();
      fx.trails.set(b, t);
    }
  }

  // ---------- podaci uz plocu ----------

  const hud = { key: "", shown: 0 };

  function updateHud(dt) {
    if (!s) return;
    hud.shown += (s.score - hud.shown) * Math.min(1, dt * 14);
    if (Math.abs(s.score - hud.shown) < 1) hud.shown = s.score;
    $("score").textContent = num(Math.round(hud.shown));
    const breaking = s.phase === "break" || s.phase === "toBreak";
    const sec = Math.ceil(s.phase === "break" ? s.time : CFG.breakTime);
    const count = $("count");
    count.textContent = breaking ? T().seconds(sec) : s.phase === "build" ? T().blocksLeft(s.left) : "";
    count.classList.toggle("hurry", s.phase === "break" && s.time < 6);
    const key = [JSON.stringify([s.queue, s.hold]), s.held, s.round, best, lang, view.cell, view.narrow, s.phase === "build"].join("|");
    if (key === hud.key) return;
    hud.key = key;
    $("round").textContent = s.round;
    $("best").textContent = num(best);
    $("hold").classList.toggle("used", s.held);
    const mini = view.narrow ? 13 : clamp(Math.round(view.cell * 0.62), 14, 24);
    Art.miniPiece($("holdCanvas"), s.hold && s.hold.k, mini, s.hold && s.hold.gift);
    const list = $("next");
    list.textContent = "";
    for (const { k, gift } of s.queue.slice(0, 4)) {
      const li = document.createElement("li");
      const cv = document.createElement("canvas");
      Art.miniPiece(cv, k, mini, gift);
      li.append(cv);
      if (gift) {
        const name = document.createElement("span");
        name.textContent = T().gifts[k][0];
        li.append(name);
      }
      list.append(li);
    }
  }

  // ---------- izbornik ----------

  function rowsInto(el, rows) {
    el.textContent = "";
    for (const [a, b] of rows) {
      const div = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = a;
      dd.textContent = b;
      div.append(dt, dd);
      el.append(div);
    }
  }

  function texts() {
    const t = T();
    document.documentElement.lang = lang;
    for (const el of document.querySelectorAll("[data-t]")) el.textContent = t[el.dataset.t];
    $("pauseBtn").setAttribute("aria-label", t.pause);
    $("how").textContent = "";
    for (const line of t.how) {
      const li = document.createElement("li");
      li.textContent = line;
      $("how").append(li);
    }
    $("gifts").textContent = "";
    for (const k of G.KINDS) {
      const li = document.createElement("li");
      const cv = document.createElement("canvas");
      Art.miniPiece(cv, k, 15, true);
      const div = document.createElement("div");
      const span = document.createElement("span");
      span.textContent = t.gifts[k][1];
      div.append(t.gifts[k][0] + ": ", span);
      li.append(cv, div);
      $("gifts").append(li);
    }
    rowsInto($("keys"), touch ? t.touch : t.keys);
    $("btnSound").textContent = muted ? t.soundOff : t.soundOn;
    $("btnLang").textContent = t.language;
    const saved = mode === "start" && s && s.tick > 0;
    $("ovTitle").textContent = mode === "pause" ? t.pause : mode === "over" ? t.over : "Tetris + Arkanoid";
    $("btnMain").textContent = mode === "pause" || saved ? t.resume : mode === "over" ? t.again : t.play;
    $("btnNew").textContent = t.newGame;
    $("btnNew").hidden = !(mode === "pause" || saved);
    const line = $("ovLine");
    line.hidden = !(mode === "over" || saved);
    if (mode === "over") line.textContent = t.overLine(num(s.score), s.round) + (newBest ? ". " + t.newBest + "!" : "");
    else if (saved) line.textContent = t.overLine(num(s.score), s.round);
    $("help").hidden = mode === "over";
    hud.key = "";
  }

  function setMode(m) {
    mode = m;
    $("overlay").hidden = m === "play";
    document.body.classList.toggle("menu", m !== "play");
    if (m !== "play") {
      input.keys.clear();
      input.dir = 0;
      input.soft = false;
    }
    texts();
    cursor();
  }

  function cursor() {
    document.body.classList.toggle("aiming", mode === "play" && !frozen && s.phase === "break");
    document.body.classList.toggle("breaking", s.phase === "break" || s.phase === "toBreak");
  }

  function save() {
    if (s && s.phase !== "over") store.set("run", Object.assign({}, s, { events: [] }));
    if (hooks.save) hooks.save();
  }

  // dev.js ovdje prikljuci zapis partija; na objavljenoj stranici ostaje prazno
  const hooks = { step: null, save: null };

  let newBest = false;

  function finish() {
    newBest = s.score > best;
    if (newBest) {
      best = s.score;
      store.set("best", best);
    }
    store.set("run", null);
    setTimeout(() => {
      if (s.phase === "over" && mode === "play") setMode("over");
    }, 1100);
  }

  function start(state) {
    s = state || G.newGame((Math.random() * 4294967296) >>> 0);
    clearFx();
    hud.shown = s.score;
    input.px = s.paddle.x;
    input.acts = [];
    input.launch = false;
    acc = 0;
    mark();
  }

  function begin(fresh) {
    Snd.wake();
    if (fresh || !s || s.phase === "over") start();
    grace = s.phase === "break" ? 0.6 : 0;
    setMode("play");
  }

  function pause() {
    if (mode !== "play" || s.phase === "over") return;
    save();
    setMode("pause");
  }

  // ---------- snimka za prijavu buga ----------

  // Pocetno stanje i svi potezi od pocetka prosle faze: iz toga se bug ponovi korak po korak.
  function mark() {
    record.push({ from: JSON.stringify(s), log: [] });
    if (record.length > 3) record.shift();
  }

  // ---------- petlja ----------

  let acc = 0;
  let lastTime = 0;
  let grace = 0;

  function tick() {
    const inp = { acts: input.acts.splice(0), soft: input.soft, launch: input.launch, px: null };
    input.launch = false;
    if (s.phase === "break") {
      if (input.dir) input.px += input.dir * 17 * TICK;
      input.px = clamp(input.px, s.paddle.w / 2, W - s.paddle.w / 2);
      inp.px = Math.round(input.px * 1000) / 1000;
    }
    const used = auto ? auto(s) : inp;
    for (const b of s.balls) {
      b.ox = b.x;
      b.oy = b.y;
    }
    record[record.length - 1].log.push([used.acts, used.soft ? 1 : 0, used.px, used.launch ? 1 : 0]);
    const phase = s.phase;
    const before = s.time;
    G.step(s, used);
    if (hooks.step) hooks.step(s);
    for (const e of s.events) onEvent(e);
    if (s.phase === "break" && s.time < 5.01 && Math.ceil(before) !== Math.ceil(s.time)) Snd.play("tick");
    if (!clunked && (s.phase === "toBreak" || s.phase === "toBuild") && 1 - s.wait / CFG.flipTicks > 0.7) {
      clunked = true;
      Snd.play("clunk");
      fx.trauma = Math.max(fx.trauma, 0.5);
    }
    if (phase !== s.phase) {
      if (s.phase === "break") input.px = s.paddle.x;
      if (s.phase === "break" || s.phase === "build") {
        input.acts = [];
        input.launch = false;
        mark();
      }
      cursor();
    }
  }

  function repeatKeys(now) {
    if (!s || s.phase !== "build" || !input.dir) return;
    // jedan pritisak = jedan pomak; niz krece tek kad se tipka drzi
    while (now >= input.next) {
      input.acts.push(input.dir < 0 ? "left" : "right");
      input.next += 42;
    }
  }

  function frame(now) {
    advance(Math.min((now - lastTime) / 1000, 0.05), now);
    lastTime = now;
    requestAnimationFrame(frame);
  }

  function advance(dt, now) {
    if (mode === "play" && !frozen) {
      if (grace > 0) grace -= dt;
      else if (fx.stop > 0) fx.stop -= dt;
      else {
        repeatKeys(now);
        acc += dt;
        while (acc >= TICK) {
          acc -= TICK;
          tick();
        }
      }
      updateFx(dt);
    } else if (mode === "over") updateFx(dt);
    updateHud(dt);
    render(acc / TICK);
  }

  // ---------- kontrole ----------

  const LEFT = ["ArrowLeft", "KeyA"];
  const RIGHT = ["ArrowRight", "KeyD"];
  const SOFT = ["ArrowDown", "KeyS"];

  function heldDir() {
    const held = [...input.keys].filter((k) => LEFT.includes(k) || RIGHT.includes(k));
    const k = held[held.length - 1];
    return !k ? 0 : LEFT.includes(k) ? -1 : 1;
  }

  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (mode !== "play") {
      if (e.code === "Escape" && mode === "pause") begin(false);
      // Razmak namjerno ne pokrece novu partiju: lako ga se stisne u zaru, tik nakon kraja
      if (e.code === "Enter" && e.target === document.body) begin(false);
      return;
    }
    if (frozen) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === "Escape" || e.code === "KeyP") return pause();
    input.keys.add(e.code);
    input.soft = SOFT.some((k) => input.keys.has(k));
    const act = {
      ArrowUp: "cw", KeyW: "cw", KeyX: "cw", KeyQ: "ccw", KeyE: "hold", KeyC: "hold", Space: "drop",
    }[e.code];
    if (LEFT.includes(e.code) || RIGHT.includes(e.code)) {
      input.dir = heldDir();
      if (s.phase === "build") input.acts.push(input.dir < 0 ? "left" : "right");
      input.next = performance.now() + 190;
    } else if (act && s.phase === "build") input.acts.push(act);
    if (e.code === "Space" && s.phase === "break") input.launch = true;
  });

  addEventListener("keyup", (e) => {
    input.keys.delete(e.code);
    const dir = heldDir();
    if (dir !== input.dir) {
      input.dir = dir;
      input.next = performance.now() + 190;
    }
    input.soft = SOFT.some((k) => input.keys.has(k));
  });

  const toBoard = (x, y) => [(x - view.bx) / view.cell, (y - view.by) / view.cell];
  let finger = null;

  canvas.addEventListener("pointerdown", (e) => {
    if (mode !== "play" || frozen) return;
    Snd.wake();
    if (e.pointerType === "mouse") {
      if (s.phase === "break" && e.button === 0) input.launch = true;
      return;
    }
    if (!touch) {
      touch = true;
      texts();
    }
    if (finger) return;
    canvas.setPointerCapture(e.pointerId);
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, down: 0, recent: [] };
  });

  addEventListener("pointermove", (e) => {
    if (mode !== "play" || frozen) return;
    if (e.pointerType === "mouse") {
      if (e.movementX || e.movementY) input.px = toBoard(e.clientX, 0)[0];
      return;
    }
    if (!finger || e.pointerId !== finger.id) return;
    const now = performance.now();
    finger.recent.push([now, e.clientY]);
    finger.recent = finger.recent.filter((q) => now - q[0] < 90);
    if (Math.hypot(e.clientX - finger.sx, e.clientY - finger.sy) > 10) finger.moved = true;
    if (s.phase === "break") {
      input.px = clamp(input.px + ((e.clientX - finger.x) / view.cell) * 1.3, 0, W);
      finger.x = e.clientX;
      return;
    }
    const step = view.cell * 0.85;
    while (Math.abs(e.clientX - finger.x) >= step) {
      const d = Math.sign(e.clientX - finger.x);
      if (s.phase === "build") input.acts.push(d < 0 ? "left" : "right");
      finger.x += d * step;
    }
    // sporo povlacenje prema dolje spusta blok dok prst ide dolje ili miruje dolje
    input.soft = e.clientY - finger.sy > view.cell * 1.5 && speedY() < 0.9 && now - finger.t > 160;
  });

  function speedY() {
    const r = finger.recent;
    if (r.length < 2) return 0;
    return (r[r.length - 1][1] - r[0][1]) / Math.max(1, r[r.length - 1][0] - r[0][0]);
  }

  function release(e) {
    if (!finger || e.pointerId !== finger.id) return;
    const f = finger;
    const quick = performance.now() - f.t < 260;
    const flick = speedY() > 0.7 && e.clientY - f.sy > view.cell * 1.2;
    finger = null;
    input.soft = false;
    if (mode !== "play" || frozen || e.type === "pointercancel") return;
    if (s.phase === "build") {
      if (!f.moved && quick) input.acts.push("cw");
      else if (flick) input.acts.push("drop");
    } else if (s.phase === "break" && !f.moved) input.launch = true;
  }
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  $("hold").addEventListener("click", (e) => {
    e.currentTarget.blur();
    if (mode === "play" && s.phase === "build") input.acts.push("hold");
  });
  $("pauseBtn").addEventListener("click", (e) => {
    e.currentTarget.blur();
    pause();
  });
  $("btnMain").addEventListener("click", () => begin(false));
  $("btnNew").addEventListener("click", () => begin(true));
  $("btnSound").addEventListener("click", () => {
    muted = !muted;
    store.set("muted", muted);
    Snd.wake();
    Snd.setMuted(muted);
    texts();
  });
  $("btnLang").addEventListener("click", () => {
    lang = lang === "hr" ? "en" : "hr";
    store.set("lang", lang);
    texts();
  });
  addEventListener("resize", layout);
  addEventListener("blur", pause);
  document.addEventListener("visibilitychange", () => document.hidden && pause());
  addEventListener("pagehide", save);

  // ---------- pocetak ----------

  if (LOCAL) {
    window.TAApp = {
      hooks,
      state: () => s,
      setState: (state) => {
        start(state);
        hud.key = "";
        if (mode !== "play") begin(false);
      },
      freeze: (on) => {
        frozen = on;
        cursor();
      },
      record: () => record,
      version: () => version,
      toBoard,
      auto: (fn) => (auto = fn),
      // Vodi igru bez cekanja na ekran, sliku po sliku, dok uvjet ne bude ispunjen ili ne istekne vrijeme.
      run: (sec, until) => {
        frozen = false;
        if (mode !== "play") setMode("play");
        let t = 0;
        for (; t < sec; t += 1 / 60) {
          advance(1 / 60, performance.now());
          if (until && until(s, fx)) break;
        }
        frozen = true;
        return `${s.phase} runda ${s.round} t=${s.time.toFixed(1)} wait=${s.wait} zid=${G.countBricks(s)} bodovi=${s.score}`;
      },
      mode: () => mode,
      fx,
    };
    const el = document.createElement("script");
    el.src = "dev.js";
    document.head.append(el);
  }

  Snd.setMuted(muted);
  layout();
  const saved = store.get("run", null);
  start(saved && saved.phase !== "over" ? G.upgrade(saved) : null);
  setMode("start");
  fetch("package.json")
    .then((r) => r.json())
    .then((p) => {
      version = p.version;
      $("version").textContent = version;
    })
    .catch(() => {});
  requestAnimationFrame((t) => {
    lastTime = t;
    frame(t);
  });
})();
