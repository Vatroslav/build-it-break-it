// Prikaz, kontrole i petlja. Pravila su u game.js; ovdje se stanje samo crta i hrani potezima.
(function () {
  "use strict";
  const G = window.TAGame;
  const Art = window.TAArt;
  const Snd = window.TAAudio;
  const Music = window.TAMusic;
  const Scores = window.TAScores;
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

  // Dok igrac sam ne odabere: hrvatski ako mu je medu jezicima preglednika, inace engleski.
  const croatian = (navigator.languages || [navigator.language]).some((l) => l.toLowerCase().split("-")[0] === "hr");
  let lang = store.get("lang", croatian ? "hr" : "en") === "hr" ? "hr" : "en";
  let muted = store.get("muted", false) === true;
  let musicOn = store.get("music", true) === true;
  // Do 0.14.0 se pamtio samo najbolji broj bodova.
  const oldBest = Number(store.get("best", 0)) || 0;
  let scores = store.get("scores", null) || (oldBest ? [{ id: "old", score: oldBest }] : []);
  let version = "";
  const T = () => window.TAStrings[lang];
  const num = (n) => n.toLocaleString(lang === "hr" ? "hr-HR" : "en-US", { useGrouping: "always" });

  // ---------- stanje sucelja ----------

  let s = null;
  let mode = "start"; // start | play | pause | over
  let page = "menu"; // menu | scores | help, dok se ne igra
  let sure = false; // prvi klik na Novu partiju samo pita, da partija ne propadne na krivi klik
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
    pulse: 0, beat: 0, count: null, since: 9,
    slide: new Map(), hit: [0, 0], landed: 0, bump: 0, bumpV: 0, lit: Array(H).fill(false),
  };
  // Eksplozija komad gurne dolje (KICK), a on onda "padne" natrag gore (PULL), sve u celijama i sekundama.
  const PULL = 60;
  const KICK = 6.5;

  function clearFx() {
    for (const k of ["shards", "pending", "rings", "texts", "bolts", "sparks", "lockFlash"]) fx[k] = [];
    fx.trails.clear();
    fx.slide.clear();
    fx.trauma = fx.stop = fx.landed = fx.bump = fx.bumpV = fx.pulse = fx.beat = 0;
    fx.banner = null;
  }

  function layout() {
    view.w = innerWidth;
    view.h = innerHeight;
    view.dpr = Math.min(devicePixelRatio || 1, 2);
    view.narrow = view.w < view.h * 0.95;
    const safe = getComputedStyle(document.body);
    const strip = 98; // visina teksta iznad ploce na mobitelu
    const top = view.narrow ? strip + 20 + (parseFloat(safe.paddingTop) || 0) : 28;
    const bottom = view.narrow ? 10 + (parseFloat(safe.paddingBottom) || 0) : 28;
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
    const free = (view.w - (W + 1.5) * view.cell) / 2;
    view.shift = view.narrow ? 0 : clamp(view.w * 0.22, 0, Math.max(0, free - 24));
    const st = document.documentElement.style;
    st.setProperty("--bx", view.bx + "px");
    st.setProperty("--by", view.by + "px");
    st.setProperty("--cell", view.cell + "px");
    st.setProperty("--shift", view.shift + "px");
    // Tekst je sirok kao ploca s okvirom, osim kad je ona preuska za njega.
    const wide = Math.max((W + 2 * RIM) * view.cell, Math.min(view.w - 24, 350));
    st.setProperty("--hud-x", (view.w - wide) / 2 + "px");
    st.setProperty("--hud-y", view.by - RIM * view.cell - 10 - strip + "px");
    st.setProperty("--hud-h", strip + "px");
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
    g.fillStyle = Art.BOARD.frame;
    g.beginPath();
    g.roundRect(-RIM, -RIM, W + 2 * RIM, H + 2 * RIM, 0.3);
    g.fill();
    drawGrain(g);
    g.fillStyle = Art.BOARD.top;
    g.fillRect(-RIM + 0.3, -RIM, W + 2 * RIM - 0.6, 0.05);
    g.fillStyle = "#101012";
    g.fillRect(0, 0, W, H);

    if (up) {
      g.fillStyle = "#1a1a1d";
      for (let x = 1; x < W; x++) g.fillRect(x - 0.015, 0, 0.03, H);
      const y = H - LIMIT;
      const p = fx.pulse;
      if (p > 0.01) {
        g.fillStyle = `rgba(255,84,62,${0.09 * p})`;
        g.fillRect(0, 0, W, y);
      }
      const thick = 0.05 + 0.1 * p;
      g.fillStyle = Art.mix("#6d3a34", "#ff6a52", Math.min(1, p * 1.2));
      for (let x = 0.1; x < W; x += 0.5) g.fillRect(x, y - thick / 2, 0.3, thick);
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

  // Godovi na okviru ploce
  function drawGrain(g) {
    g.strokeStyle = "rgba(12,6,2,0.35)";
    g.lineWidth = 0.025;
    g.beginPath();
    for (const d of [0.09, 0.17, 0.24]) {
      g.moveTo(-RIM + d, -RIM + d * 1.4);
      g.lineTo(-RIM + d, H + RIM - d);
      g.moveTo(W + d, -RIM + d);
      g.lineTo(W + d, H + RIM - d * 1.4);
      g.moveTo(0, -RIM + d);
      g.lineTo(W, -RIM + d);
      g.moveTo(0, H + d);
      g.lineTo(W, H + d);
    }
    g.stroke();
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
    const flying = [];
    const same = (r, col, id) => r >= 0 && r < H && col >= 0 && col < W && s.grid[r][col] && s.grid[r][col].id === id;
    for (let r = 0; r < H; r++) {
      for (let col = 0; col < W; col++) {
        const cell = s.grid[r][col];
        if (!cell) continue;
        const mask = Art.maskOf((dx, dy) => same(up ? r + dy : r - dy, col + dx, cell.id));
        const img = Art.brick(cell.k, mask, px, (cell.id * 3 + col + r * 2) % 4);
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
        if (!cell || !cell.gift) continue;
        g.save();
        if (fx.slide.has(cell)) pose(g, fx.slide.get(cell));
        g.translate(col + 0.5, rowY(r, up) + 0.5);
        if (fuseLit(r)) {
          g.fillStyle = Art.paint(cell.k);
          g.beginPath();
          g.arc(0, 0, 0.4, 0, 7);
          g.fill();
        }
        g.scale(0.68, 0.68);
        g.fillStyle = g.strokeStyle = Art.ink(cell.k);
        Art.glyph(g, cell.gift);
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
      // u unutarnjem kutu crta ide jos malo dalje, do crte susjedne celije
      const past = (dx, dy) => (has(x + dx, y + dy) ? e : 0);
      if (!has(x, y + 1)) { g.moveTo(x0 - past(-1, 1), y0); g.lineTo(x1 + past(1, 1), y0); }
      if (!has(x, y - 1)) { g.moveTo(x0 - past(-1, -1), y1); g.lineTo(x1 + past(1, -1), y1); }
      if (!has(x - 1, y)) { g.moveTo(x0, y0 - past(-1, 1)); g.lineTo(x0, y1 + past(-1, -1)); }
      if (!has(x + 1, y)) { g.moveTo(x1, y0 - past(1, 1)); g.lineTo(x1, y1 + past(1, -1)); }
      g.stroke();
    }
    g.globalAlpha = 1;
    for (const [i, [x, y]] of cells.entries()) {
      if (y >= H) continue;
      const mask = Art.maskOf((dx, dy) => has(x + dx, y + dy));
      g.drawImage(Art.brick(p.k, mask, px, i), x, rowY(y, true), 1, 1);
    }
    if (!p.gift) return;
    g.save();
    g.translate(p.x + 0.5, rowY(p.y, true) + 0.5);
    g.scale(0.68, 0.68);
    g.fillStyle = g.strokeStyle = Art.ink(p.k);
    Art.glyph(g, p.gift);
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
    g.fillStyle = Art.BOARD.edge;
    g.fillRect(cx - hw * near.k, flipped ? edgeY - thick : edgeY, 2 * hw * near.k, thick);
  }

  const LANDED = 0.7; // dio okretanja nakon kojeg ploca sjedne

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
    const mid = p.x + lead();
    const x = mid - p.w / 2;
    const body = (top, side) => {
      g.fillStyle = side;
      g.beginPath();
      g.roundRect(x, y + 0.06, p.w, 0.44, 0.22);
      g.fill();
      g.fillStyle = top;
      g.beginPath();
      g.roundRect(x, y, p.w, 0.36, 0.18);
      g.fill();
    };
    body(Art.BOARD.paddle, Art.BOARD.paddleSide);
    // Dugi reket je obojen, a boja se povlaci prema sredini kako mu istjece vrijeme. Zadnje 3 sekunde trepce.
    const left = s.fx.long;
    if (left > 0 && (left > 3 || Math.floor(left * 6) % 2)) {
      const half = (p.w / 2) * clamp(left / CFG.longTime, 0, 1);
      g.save();
      g.beginPath();
      g.rect(mid - half, y - 0.1, half * 2, 0.8);
      g.clip();
      body(Art.COLORS.L, "#a4500f");
      g.restore();
    }
    g.strokeStyle = "rgba(90,48,14,0.35)";
    g.lineWidth = 0.03;
    g.beginPath();
    g.moveTo(x + 0.2, y + 0.1);
    g.lineTo(x + p.w - 0.35, y + 0.1);
    g.moveTo(x + 0.4, y + 0.26);
    g.lineTo(x + p.w - 0.2, y + 0.26);
    g.stroke();
    if (s.fx.sticky > 0) {
      g.fillStyle = Art.COLORS.S;
      for (let i = 0; i < s.fx.sticky; i++) {
        g.beginPath();
        g.arc(mid + (i - (s.fx.sticky - 1) / 2) * 0.4, y - 0.02, 0.11, Math.PI, 0);
        g.fill();
      }
    }
  }

  // Lopta s Probojem je plava, a s Bombom zuta s prstenom koji pulsira. Uz oboje je plava s prstenom.
  const PIERCE = "#2b9dff";
  function drawBalls(g, a) {
    const pierce = s.fx.pierce > 0;
    const bomb = s.fx.bomb > 0;
    const body = pierce ? PIERCE : bomb ? Art.COLORS.O : Art.INK;
    const beat = 0.5 + 0.5 * Math.sin(performance.now() / 70);
    for (const b of s.balls) {
      const x = (b.ox === undefined ? b.x : b.ox + (b.x - b.ox) * a) + (b.stuck ? lead() : 0);
      const y = b.oy === undefined ? b.y : b.oy + (b.y - b.oy) * a;
      const trail = fx.trails.get(b) || [];
      trail.forEach((t, i) => {
        const f = (i + 1) / trail.length;
        g.globalAlpha = f * (pierce ? 0.7 : bomb ? 0.45 : 0.22);
        g.fillStyle = body;
        g.beginPath();
        g.arc(t[0], t[1], 0.26 * f, 0, 7);
        g.fill();
      });
      g.globalAlpha = 1;
      g.fillStyle = body;
      g.beginPath();
      g.arc(x, y, 0.28, 0, 7);
      g.fill();
      if (bomb) {
        g.strokeStyle = Art.COLORS.O;
        g.lineWidth = 0.09;
        g.beginPath();
        g.arc(x, y, 0.42 + 0.1 * beat, 0, 7);
        g.stroke();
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
      Art.capsule(g, q.k, q.from);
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
      Art.splinter(g, q.d);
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
    g.font = `700 ${size}px Grandstander, system-ui, sans-serif`;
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
    if (wait > 0) drawWait(g);
    if (s.phase === "build") drawPiece(g);
    drawFx(g); // krhotine idu ispod dara, lopte i reketa, da ih ne prekriju
    if (s.phase === "break") {
      drawTimer(g);
      g.save();
      g.beginPath();
      g.rect(0, 0, W, H);
      g.clip();
      drawGifts(g);
      if (wait > 0) drawCourse(g);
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

  // ---------- odbrojavanje kod nastavka ----------

  let wait = 0; // sekundi do nastavka

  // Reket vec slusa igraca, a pravila stoje: na prvi korak ionako skoci tamo gdje je mis.
  const lead = () => (wait > 0 && s.phase === "break" ? clamp(input.px, s.paddle.w / 2, W - s.paddle.w / 2) - s.paddle.x : 0);

  function countdown(dt) {
    const before = Math.ceil(wait);
    wait -= dt;
    if (wait > 0 && Math.ceil(wait) !== before) sound("tick");
    if (wait <= 0) Music.muffle(false);
    if (input.dir) input.px = clamp(input.px + input.dir * 17 * dt, 0, W);
    input.acts = [];
    input.launch = false;
  }

  function drawWait(g) {
    const part = wait - Math.floor(wait);
    inPixels(g, W / 2, H / 2, () => {
      g.globalAlpha = 0.3 + 0.5 * part;
      g.fillStyle = Art.INK;
      g.textAlign = "center";
      g.textBaseline = "middle";
      setFont(g, view.cell * (4 + part * 0.6));
      g.fillText(Math.ceil(wait), 0, 0);
      g.globalAlpha = 1;
    });
  }

  // Kamo svaka lopta krece: tockice teku smjerom leta i odbiju se od ruba ploce, strelica je na kraju.
  function drawCourse(g) {
    const R = CFG.ballBox;
    const STEP = 0.05;
    g.fillStyle = Art.INK;
    for (const b of s.balls) {
      if (b.stuck) continue;
      let { x, y, vx, vy } = b;
      const path = [];
      for (let d = 0; d < 4; d += STEP) {
        x += vx * STEP;
        y += vy * STEP;
        if ((x < R && vx < 0) || (x > W - R && vx > 0)) vx = -vx;
        if (y < R && vy < 0) vy = -vy;
        const row = s.grid[Math.floor(y)];
        // tik uz blok ostane kratka strelica preko njega, da se smjer uvijek vidi
        if (d > 1 && (y > H || (row && row[Math.floor(x)]))) break;
        path.push([x, y]);
      }
      const flow = Math.floor(((performance.now() / 450) % 1) * 10);
      for (let i = 8 + flow; i < path.length - 6; i += 10) {
        g.beginPath();
        g.arc(path[i][0], path[i][1], 0.075, 0, 7);
        g.fill();
      }
      const [ex, ey] = path[path.length - 1];
      g.save();
      g.translate(ex, ey);
      g.rotate(Math.atan2(vy, vx));
      g.beginPath();
      g.moveTo(0.28, 0);
      g.lineTo(-0.2, -0.26);
      g.lineTo(-0.2, 0.26);
      g.fill();
      g.restore();
    }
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
    const base = Art.paint(k);
    for (let i = 0; i < n; i++) {
      fx.shards.push({
        x: x + rnd(0.15, 0.85), y: y + rnd(0.15, 0.85),
        vx: rnd(-1, 1) * power, vy: rnd(-1.1, 0.7) * power,
        a: rnd(0, 6), va: rnd(-12, 12), d: rnd(0.08, 0.22), life: rnd(0.35, 0.8),
        color: i % 3 ? base : Art.WOOD,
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
    if (!quiet) fx.banner = { text, life: sec, max: sec };
  }

  function onEvent(e) {
    if (e.type === "move") sound("move");
    if (e.type === "rotate") sound("rotate");
    if (e.type === "hold") sound("hold");
    if (e.type === "drop") {
      fx.trauma = Math.max(fx.trauma, 0.22);
      for (const [x, y] of e.cells)
        for (let i = 0; i < Math.min(e.dist, 5); i++)
          fx.sparks.push({ x: x + rnd(0.1, 0.9), y: H - y - rnd(0, 1), vx: 0, vy: rnd(8, 22), life: rnd(0.08, 0.2), color: Art.COLORS[e.kind] });
    }
    if (e.type === "lock") {
      sound("lock", e.hard);
      for (const [x, y] of e.cells) fx.lockFlash.push({ x, y: H - 1 - y, life: 0.12 });
    }
    if (e.type === "hot") {
      sound("hot", e.rows.length);
      for (const r of e.rows)
        for (let x = 0; x <= W; x += 0.5) sparks(x, s.phase === "break" ? r + 0.5 : H - 0.5 - r, 2, Art.FUSE, 6);
    }
    if (e.type === "flip") {
      fx.slide.clear();
      clunked = false;
      if (e.to === "break") banner(T().roundN(s.round), 1.1);
      // Sve do slijetanja je zakazano odjednom, da udarac ploce i novi dio glazbe padnu u isti tren.
      // Broj runde se povecava tek na kraju okretanja.
      const round = s.round + (e.to === "build" ? 1 : 0);
      const land = LANDED * CFG.flipTicks * TICK + Math.max(0, fx.stop);
      sound("flip", { land, step: 15 / Music.tempo(e.to, round), up: e.to === "break" });
      if (!quiet) Music.turn(e.to, round, land);
    }
    if (e.type === "launch") sound("launch");
    if (e.type === "wall") sound("wall");
    if (e.type === "paddle") {
      sound("paddle", e.off);
      fx.paddleHit = 1;
      sparks(e.x, CFG.paddleY, 4, Art.INK, 5);
    }
    if (e.type === "break") {
      fx.hit = e.at;
      if (e.cause === "ball" || e.cause === "pierce") sound("brick", e.chain);
      const wide = e.cells.length > 3;
      for (const c of e.cells) {
        const dist = Math.abs(c.c - e.at[1]) + Math.abs(c.r - e.at[0]);
        if (wide && dist > 0) fx.pending.push({ k: c.k, x: c.c, y: c.r, t: dist * 0.024 });
        else shatter(c.k, c.c, c.r, 9, 7);
      }
    }
    if (e.type === "row") {
      sound("row");
      fx.trauma = Math.min(1, fx.trauma + 0.4);
      fx.stop = Math.max(fx.stop, 0.06);
    }
    if (e.type === "settle") toss(e);
    if (e.type === "bomb") {
      sound("bomb");
      fx.trauma = Math.min(1, fx.trauma + 0.55);
      fx.stop = Math.max(fx.stop, 0.07);
      fx.rings.push({ x: e.c + 0.5, y: e.r + 0.5, r: 3.4, life: 0.4, max: 0.4, color: Art.COLORS.O });
    }
    if (e.type === "zap") {
      sound("zap");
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
      sound("gift");
      sparks(e.x, CFG.paddleY, 16, Art.COLORS[e.from], 9);
      // dva dara odjednom: drugi natpis ide iznad prvoga
      const above = fx.texts.filter((q) => q.name).reduce((y, q) => Math.min(y, q.y - 1), CFG.paddleY - 1.2);
      fx.texts.push({ name: true, x: e.x, y: above, vy: -1.4, life: 1.2, size: 0.78, color: Art.COLORS[e.from], text: T().gifts[e.kind][0] });
    }
    if (e.type === "lost") {
      sound("lost");
      fx.trauma = Math.max(fx.trauma, 0.35);
      fx.texts.push({ x: s.paddle.x, y: CFG.paddleY - 1.4, vy: -0.8, life: 1.1, size: 0.8, color: "#ff6a52", text: "\u2212" + -e.pts });
    }
    if (e.type === "last") sound(e.clean ? "clean" : "timeUp");
    if (e.type === "landed") sparks(e.x, e.y, 14, Art.INK, 8);
    if (e.type === "roundEnd") {
      banner(e.clean ? T().clean(e.bonus) : T().rest(e.rest), 1.7);
      if (!quiet) save();
    }
    if (e.type === "over" && !quiet) {
      sound("over");
      Music.stop(0.25);
      finish();
    }
  }

  let clunked = true;
  let quiet = false; // igra u pozadini izbornika je bez zvuka i natpisa

  function sound(name, arg) {
    if (!quiet) Snd.play(name, arg);
  }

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
    sound("pull", e.rows);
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
    sound("slam", fx.landed);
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
        sound("shut");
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

  // Crta kuca kad je zid blizu nje, sve jace i brze. Broji se polozeni zid, ne blok koji pada.
  // Po redovima do crte: [udaraca glazbe izmedu otkucaja, jacina]
  const BEATS = [[1, 1], [1, 1], [2, 0.8], [2, 0.55], [2, 0.35]];

  function updatePulse(dt) {
    const beat = s.phase === "build" && BEATS[Math.max(0, G.room(s))];
    if (!beat) {
      fx.pulse = fx.beat = 0;
      fx.count = null;
      return;
    }
    fx.since += dt;
    // srce kuca na udarac glazbe; dok je nema, u istom tempu na svoju ruku
    const now = Music.beat();
    let due;
    if (now !== null && !quiet) {
      const count = Math.floor(now);
      due = fx.count !== null && count !== fx.count && count % beat[0] === 0;
      fx.count = count;
    } else {
      fx.beat -= dt;
      due = fx.beat <= 0;
      if (due) fx.beat = (beat[0] * 60) / Music.tempo("build", s.round);
    }
    if (due) {
      fx.since = 0;
      sound("heart", beat[1]);
    }
    // dva udarca, drugi slabiji, u istom trenutku kad i zvuk
    const hit = (at) => (fx.since < at ? 0 : Math.exp(-9 * (fx.since - at)));
    fx.pulse = beat[1] * Math.min(1, 0.2 + hit(0) + 0.7 * hit(0.17));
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
    updatePulse(dt);
    fx.trauma = Math.max(0, fx.trauma - 1.7 * dt);
    fx.paddleHit = Math.max(0, fx.paddleHit - 8 * dt);
    if (fx.banner && (fx.banner.life -= dt) <= 0) fx.banner = null;
    if (G.homing(s)) for (const q of s.gifts) sparks(q.x, q.y, 2, Art.COLORS[q.from], 3); // trag dok lete na reket
    for (const b of fx.trails.keys()) if (!s.balls.includes(b)) fx.trails.delete(b);
    for (const b of s.balls) {
      const t = fx.trails.get(b) || [];
      if (b.stuck) t.length = 0;
      else t.push([b.x, b.y]);
      if (s.fx.bomb > 0 && !b.stuck) sparks(b.x, b.y, 1, Art.COLORS.O, 4);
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
    $("best").textContent = num(Math.max(best(), s.score));
    const breaking = s.phase === "break" || s.phase === "toBreak";
    const sec = Math.ceil(s.phase === "break" ? s.time : CFG.breakTime);
    const count = $("count");
    count.textContent = s.phase === "break" && s.last ? T().lastShot : breaking ? T().seconds(sec) : s.phase === "build" ? T().blocksLeft(s.left) : "";
    count.classList.toggle("hurry", s.phase === "break" && s.time < 6);
    const key = [JSON.stringify([s.queue, s.hold]), s.held, s.round, lang, view.cell, view.narrow, s.phase === "build"].join("|");
    if (key === hud.key) return;
    hud.key = key;
    $("round").textContent = s.round;
    $("hold").classList.toggle("used", s.held);
    const mini = view.narrow ? 15 : clamp(Math.round(view.cell * 0.62), 14, 24);
    Art.miniPiece($("holdCanvas"), s.hold && s.hold.k, mini, s.hold && s.hold.gift, view.narrow);
    const list = $("next");
    list.textContent = "";
    s.queue.slice(0, 4).forEach(({ k, gift }, i) => {
      const li = document.createElement("li");
      const cv = document.createElement("canvas");
      const size = view.narrow ? (i ? 11 : mini) : i ? mini : Math.round(mini * 1.3);
      Art.miniPiece(cv, k, size, gift, view.narrow);
      li.append(cv);
      list.append(li);
    });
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

  const running = () => s && s.tick > 0 && s.phase !== "over";

  function scoreRows() {
    const list = running() ? Scores.add(scores, Scores.entry(s, Date.now())) : scores;
    const rows = Scores.view(list, s && s.tick > 0 ? s.seed : null, 10);
    $("scoreRows").textContent = "";
    for (const r of rows) {
      const tr = document.createElement("tr");
      tr.classList.toggle("now", r.now);
      const date = r.at ? new Date(r.at).toLocaleDateString(lang === "hr" ? "hr-HR" : "en-GB") : "";
      const known = r.round !== undefined;
      for (const v of [r.rank + ".", num(r.score), known ? r.round : "", known ? r.clean : "", r.now && running() ? T().running : date]) {
        const td = document.createElement("td");
        td.textContent = v;
        tr.append(td);
      }
      $("scoreRows").append(tr);
    }
    document.querySelector("#scores table").hidden = !rows.length;
    $("noScores").hidden = rows.length > 0;
  }

  function open(name) {
    page = name;
    sure = false;
    texts();
    $("overlay").scrollTop = 0;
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
      Art.capsuleIcon(cv, k, 26);
      const div = document.createElement("div");
      const span = document.createElement("span");
      span.textContent = t.gifts[k][1];
      div.append(t.gifts[k][0] + ": ", span);
      li.append(cv, div);
      $("gifts").append(li);
    }
    rowsInto($("keys"), touch ? t.touch : t.keys);
    for (const [id, name, on] of [["btnSound", t.sounds, !muted], ["btnMusic", t.music, musicOn]]) {
      $(id).title = name;
      $(id).setAttribute("aria-label", name);
      $(id).setAttribute("aria-pressed", on);
    }
    for (const b of document.querySelectorAll("#langs button")) b.setAttribute("aria-pressed", b.dataset.lang === lang);
    if (!$("logo").style.width) Art.logo($("logo"), view.narrow ? Math.min(440, view.w - 44) : clamp(view.w * 0.34, 240, 440));
    const menu = page === "menu";
    const brand = menu && mode === "start";
    const heading = { scores: t.scores, help: t.help }[page] || { pause: t.pause, over: t.over }[mode] || "";
    $("logo").hidden = !brand;
    $("ovTitle").textContent = heading;
    $("ovLine").hidden = !(menu && mode === "over");
    $("ovLine").textContent = t.overLine(num(s.score), s.round) + (newBest ? ". " + t.newBest + "!" : "");
    $("btnBack").hidden = menu;
    $("menu").hidden = !menu;
    $("mainText").textContent = running() ? t.resume : mode === "over" ? t.again : t.play;
    $("mainInfo").textContent = running() ? t.overLine(num(s.score), s.round) : "";
    $("btnNew").hidden = !running();
    $("btnNew").textContent = sure ? t.newGameSure : t.newGame;
    $("btnScores").hidden = mode === "over";
    const list = page === "scores" || (menu && mode === "over");
    $("scores").hidden = !list;
    if (list) scoreRows();
    $("help").hidden = page !== "help";
    $("overlay").className = mode + " " + page;
    hud.key = "";
  }

  function setMode(m) {
    mode = m;
    page = "menu";
    sure = false;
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
  const best = () => (scores.length ? scores[0].score : 0);

  // Partija ide na popis kad zavrsi i kad je igrac prekine Novom partijom.
  function keep() {
    if (auto || !s.score) return;
    scores = Scores.add(scores, Scores.entry(s, Date.now()));
    store.set("scores", scores);
  }

  function finish() {
    newBest = s.score > best();
    keep();
    store.set("run", null);
    setTimeout(() => {
      if (s.phase === "over" && mode === "play") setMode("over");
    }, 1100);
    setTimeout(() => mode === "over" && Music.scene("menu", 1), 3200);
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

  // Nema se za sto pripremiti, pa se nastavlja bez odbrojavanja: runda je gotova ili se ploca okrece,
  // ili lopta ceka na reketu i nista ne pada.
  function resting() {
    if (s.phase === "toBuild" || s.phase === "toBreak") return true;
    return s.phase === "break" && (G.homing(s) || (!s.gifts.length && s.balls.every((b) => b.stuck)));
  }

  // Na Androidu igra ide preko cijelog ekrana. iPhone to stranici ne dopusta, a na iPadu cijeli ekran ugasi
  // povlacenje prema dolje, dakle svako ispustanje bloka.
  function fillScreen() {
    if (!/Android/.test(navigator.userAgent) || document.fullscreenElement) return;
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  }

  function begin(fresh) {
    Snd.wake();
    fillScreen();
    const goOn = running() && !fresh;
    if (running() && fresh) keep();
    if (mode === "start") clearFx();
    demo = null;
    if (fresh || !s || s.phase === "over") start();
    wait = goOn && !resting() ? 3 : 0;
    if (wait) sound("tick");
    input.acts = [];
    input.launch = false;
    playMusic();
    Music.muffle(wait > 0);
    document.body.classList.add("slide");
    setMode("play");
  }

  // Dio pjesme i tempo za trenutno mjesto u partiji; sljedeci dio se izracuna unaprijed.
  function playMusic() {
    const building = s.phase === "build" || s.phase === "toBuild";
    const round = s.round + (s.phase === "toBuild" ? 1 : 0);
    Music.scene(building ? "build" : "break", round);
    nextMusic();
  }

  function nextMusic() {
    if (s.phase === "break" || s.phase === "toBreak") Music.prepare("build", s.round + 1, mode === "play");
    else Music.prepare("break", s.round, mode === "play");
  }

  function pause() {
    if (mode !== "play" || s.phase === "over") return;
    Music.muffle(true);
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
    if (s.phase === "break" && s.time < 5.01 && Math.ceil(before) !== Math.ceil(s.time)) sound("tick");
    if (!clunked && (s.phase === "toBreak" || s.phase === "toBuild") && 1 - s.wait / CFG.flipTicks > LANDED) {
      clunked = true;
      fx.trauma = Math.max(fx.trauma, 0.5);
    }
    if (phase !== s.phase) {
      if (s.phase === "break") input.px = s.paddle.x;
      if (s.phase === "break" || s.phase === "build") {
        input.acts = [];
        input.launch = false;
        mark();
        nextMusic();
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

  // ---------- igra u pozadini izbornika ----------

  // Na pocetnom izborniku bot igra svoju partiju. Ona je `s` samo dok traje playDemo, pa je spremanje,
  // popis rekorda i zapis partija nikad ne vide.
  let demo = null;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function newDemo() {
    const seed = (Math.random() * 4294967296) >>> 0;
    demo = { s: G.newGame(seed), bot: window.TABot.makeDemoBot(seed), acc: 0 };
    // krece od drugog razbijanja, da se odmah ima sto vidjeti
    for (let i = 0; i < 20000 && !(demo.s.phase === "break" && demo.s.round === 2); i++) G.step(demo.s, demo.bot(demo.s));
  }

  function playDemo(dt) {
    const real = s;
    s = demo.s;
    quiet = true;
    if (fx.stop > 0) fx.stop -= dt;
    else if (!still) demo.acc += dt;
    while (demo.acc >= TICK) {
      demo.acc -= TICK;
      for (const b of s.balls) {
        b.ox = b.x;
        b.oy = b.y;
      }
      // bot slaze brze od covjeka, pa u slaganju odigra tek svaki treci potez
      G.step(s, s.phase === "build" && s.tick % 24 ? { acts: [] } : demo.bot(s));
      for (const e of s.events) onEvent(e);
    }
    if (!still) updateFx(dt);
    render(demo.acc / TICK);
    if (s.phase === "over") {
      clearFx();
      newDemo();
    }
    quiet = false;
    s = real;
  }

  function advance(dt, now) {
    if (mode === "start" && demo) return playDemo(dt);
    if (mode === "play" && !frozen && wait > 0) countdown(dt);
    else if (mode === "play" && !frozen) {
      if (fx.stop > 0) fx.stop -= dt;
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
      if (e.code === "Escape" && page !== "menu") open("menu");
      else if (e.code === "Escape" && mode === "pause") begin(false);
      if (page !== "menu") return;
      const step = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[e.code];
      if (step) {
        const list = [...document.querySelectorAll("#menu button:not([hidden])")];
        const i = list.indexOf(document.activeElement);
        list[i < 0 ? (step > 0 ? 0 : list.length - 1) : (i + step + list.length) % list.length].focus();
        e.preventDefault();
      }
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
  $("btnNew").addEventListener("click", () => {
    if (sure || !s.score) return begin(true);
    sure = true;
    texts();
  });
  $("btnScores").addEventListener("click", () => open("scores"));
  $("btnHelp").addEventListener("click", () => open("help"));
  $("btnBack").addEventListener("click", () => open("menu"));
  $("btnSound").addEventListener("click", () => {
    muted = !muted;
    store.set("muted", muted);
    Snd.wake();
    Snd.setMuted(muted);
    texts();
  });
  $("btnMusic").addEventListener("click", () => {
    musicOn = !musicOn;
    store.set("music", musicOn);
    Music.setOn(musicOn);
    texts();
  });
  for (const b of document.querySelectorAll("#langs button"))
    b.addEventListener("click", () => {
      lang = b.dataset.lang;
      store.set("lang", lang);
      texts();
    });
  addEventListener("resize", layout);
  addEventListener("blur", pause);
  document.addEventListener("fullscreenchange", () => {
    layout();
    if (!document.fullscreenElement) pause();
  });
  // Font stigne nakon prvog crtanja, a logo i ikona crtaju se samo jednom.
  document.fonts.addEventListener("loadingdone", () => {
    $("logo").style.width = "";
    $("icon").href = Art.icon(64);
    texts();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
    Music.setHidden(document.hidden);
  });
  // Preglednik ne pusta zvuk prije prvog klika ili tipke, pa glazba izbornika krene tada.
  for (const type of ["pointerdown", "keydown"])
    addEventListener(type, () => {
      Snd.wake();
      if (mode === "start") Music.scene("menu", 1);
    }, { once: true, capture: true });
  addEventListener("pagehide", save);

  // ---------- pocetak ----------

  if (LOCAL) {
    window.TAApp = {
      hooks,
      state: () => s,
      setState: (state) => {
        demo = null;
        start(state);
        wait = 0;
        hud.key = "";
        if (mode !== "play") setMode("play");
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
        demo = null;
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
      // dev.js jednom prepise partije iz zapisa u popis rekorda; ona koja jos traje nije na popisu
      addScores: (runs) => {
        for (const r of runs) if (!running() || r.id !== s.seed) scores = Scores.add(scores, r);
        store.set("scores", scores);
        texts();
      },
      fx,
    };
    const el = document.createElement("script");
    el.src = "dev.js";
    document.head.append(el);
  }

  Snd.setMuted(muted);
  Music.setOn(musicOn);
  $("icon").href = Art.icon(64);
  layout();
  const saved = store.get("run", null);
  start(saved && saved.phase !== "over" ? G.upgrade(saved) : null);
  newDemo();
  setMode("start");
  Music.prepare("menu", 1).then(() => Music.prepare(s.phase === "break" ? "break" : "build", s.round)).then(nextMusic);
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
