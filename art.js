// Izgled blokova i znakova. Sve se crta u kodu; boje postoje samo ovdje i u style.css.
(function (root) {
  "use strict";
  const COLORS = {
    I: "#3fb6c6",
    O: "#ecc04a",
    T: "#b565b0",
    S: "#6aae52",
    Z: "#d8443c",
    L: "#ef8a3c",
    J: "#4672d6",
  };
  const INK = "#ece9e2";
  const FUSE = "#fff1d0";
  const WOOD = "#dcb27a"; // golo drvo: iverje, izlizani rubovi, reket
  const BOARD = { frame: "#35271b", top: "#54402c", edge: "#5a432d", paddle: "#e8c795", paddleSide: "#8d6538" };

  function mix(hex, to, t) {
    const a = parseInt(hex.slice(1), 16);
    const b = parseInt(to.slice(1), 16);
    const ch = (sh) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t);
    return "#" + [16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, "0")).join("");
  }

  // mask: s kojih strana je susjed istog bloka (1 gore, 2 desno, 4 dolje, 8 lijevo, zatim dijagonale
  // 16 gore desno, 32 dolje desno, 64 dolje lijevo, 128 gore lijevo)
  const AROUND = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, -1], [-1, 1]];
  const maskOf = (has) => AROUND.reduce((m, [x, y], i) => m | (has(x, y) ? 1 << i : 0), 0);

  // Unutarnji kut bloka: razmak i rubovi susjednih celija moraju se sastati i u ovoj celiji.
  function innerCorners(g, mask, px, gap, top, side, colors) {
    for (const [bit, need, right, low] of [[16, 3, 1, 0], [32, 6, 1, 1], [64, 12, 0, 1], [128, 9, 0, 0]]) {
      if ((mask & need) !== need || mask & bit) continue;
      const x = right ? px - gap : 0;
      const y = low ? px - gap : 0;
      const h = low ? px * 0.13 : top;
      g.fillStyle = low ? colors[1] : colors[0];
      g.fillRect(x, low ? px - gap - h : gap, gap, h);
      g.fillStyle = right ? colors[3] : colors[2];
      g.fillRect(right ? px - gap - side : gap, y, side, gap);
      g.clearRect(x, y, gap, gap);
    }
  }

  const cache = new Map();
  let cacheSize = 0;

  // v: 0-3, raspored godova, da susjedne celije ne budu preslika
  function brick(kind, mask, px, v) {
    if (px !== cacheSize) {
      cache.clear();
      cacheSize = px;
    }
    const key = kind + mask + "/" + (v || 0);
    let cv = cache.get(key);
    if (!cv) {
      cv = drawBrick(kind, mask, px, v || 0);
      cache.set(key, cv);
    }
    return cv;
  }

  // Boja bloka: malo toplija od osnovne, kao boja na drvu
  const paint = (kind) => mix(COLORS[kind], WOOD, 0.1);

  // Obojena drvena kocka: godovi se vide kroz boju, a na rubovima se boja izlizala.
  function drawBrick(kind, mask, px, v) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = px;
    const g = cv.getContext("2d");
    const gap = Math.max(1, px * 0.035);
    const rad = px * 0.13;
    const up = mask & 1;
    const right = mask & 2;
    const down = mask & 4;
    const left = mask & 8;
    const x0 = left ? 0 : gap;
    const x1 = right ? px : px - gap;
    const y0 = up ? 0 : gap;
    const y1 = down ? px : px - gap;
    g.beginPath();
    g.roundRect(x0, y0, x1 - x0, y1 - y0, [up || left ? 0 : rad, up || right ? 0 : rad, down || right ? 0 : rad, down || left ? 0 : rad]);
    g.clip();
    const base = paint(kind);
    g.fillStyle = base;
    g.fillRect(0, 0, px, px);

    const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // polozaj goda ovisi samo o vrsti bloka, pa se linije nastavljaju iz celije u celiju; val ovisi i o v
    const place = random(kind.charCodeAt(0) * 9973);
    const wave = random(kind.charCodeAt(0) * 131 + v * 7919 + 17);
    for (let i = 0; i < 9; i++) place();
    for (let i = 0; i < 9; i++) wave();
    const N = 8;
    for (let i = 0; i < N; i++) {
      const y = ((i + 0.2 + 0.6 * place()) / N) * px;
      const amp = (wave() - 0.5) * 0.16 * px;
      const soft = 0.16 + wave() * 0.1; // oba kraja vala legnu vodoravno, inace god dobije siljak ili petlju
      g.strokeStyle = i % 3 === 1 ? `rgba(255,240,215,${0.1 + 0.1 * place()})` : `rgba(38,16,4,${0.12 + 0.16 * place()})`;
      g.lineWidth = px * (0.012 + 0.026 * place());
      g.beginPath();
      g.moveTo(-1, y);
      g.lineTo(0, y);
      g.bezierCurveTo(px * soft, y, px * (0.5 - soft), y + amp, px * 0.5, y + amp);
      g.bezierCurveTo(px * (0.5 + soft), y + amp, px * (1 - soft), y, px, y);
      g.lineTo(px + 1, y);
      g.stroke();
    }

    // svjetlo uvijek dolazi odozgo na ekranu
    if (!up) {
      g.fillStyle = mix(base, "#fff4dc", 0.42);
      g.fillRect(0, y0, px, px * 0.06);
    }
    if (!down) {
      g.fillStyle = mix(base, "#1c0d04", 0.5);
      g.fillRect(0, y1 - px * 0.13, px, px * 0.13);
    }
    if (!left) {
      g.fillStyle = "rgba(255,244,220,0.14)";
      g.fillRect(x0, 0, px * 0.045, px);
    }
    if (!right) {
      g.fillStyle = "rgba(20,8,2,0.2)";
      g.fillRect(x1 - px * 0.045, 0, px * 0.045, px);
    }
    innerCorners(g, mask, px, gap, px * 0.06, px * 0.045, [
      mix(base, "#fff4dc", 0.42), mix(base, "#1c0d04", 0.5), "rgba(255,244,220,0.14)", "rgba(20,8,2,0.2)",
    ]);
    // izlizana boja: golo drvo na gornjem rubu i na uglovima
    g.fillStyle = WOOD;
    g.globalAlpha = 0.85;
    if (!up) {
      for (let i = 0; i < 2; i++) {
        const w = (0.06 + 0.16 * wave()) * px;
        g.fillRect((0.12 + 0.7 * wave()) * px, y0, w, px * (0.022 + 0.022 * wave()));
      }
    }
    const worn = (x, y) => {
      if (wave() < 0.45) return;
      g.beginPath();
      g.ellipse(x, y, px * (0.06 + 0.06 * wave()), px * (0.05 + 0.04 * wave()), 0, 0, 7);
      g.fill();
    };
    if (!up && !left) worn(x0 + px * 0.02, y0 + px * 0.02);
    if (!up && !right) worn(x1 - px * 0.02, y0 + px * 0.02);
    g.globalAlpha = 1;
    return cv;
  }

  // Balvan oko kojeg se ploca okrece; w i h u pikselima ekrana
  let trunk = null;
  function log(w, h) {
    w = Math.round(w);
    h = Math.round(h);
    if (trunk && trunk.width === w && trunk.height === h) return trunk;
    const cv = (trunk = document.createElement("canvas"));
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d");
    let seed = 4711;
    const rnd = (a, b) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
    // obris: malo neravan valjak
    const wave = (x) => h * (0.03 + 0.018 * Math.sin(x / h * 1.7) + 0.012 * Math.sin(x / h * 4.1 + 1));
    const cut = h * 0.17; // polumjer presjeka na kraju
    g.beginPath();
    g.moveTo(cut, wave(0));
    for (let x = cut; x <= w - cut; x += 2) g.lineTo(x, wave(x));
    g.ellipse(w - cut, h / 2, cut, h * 0.47, 0, -Math.PI / 2, Math.PI / 2);
    for (let x = w - cut; x >= cut; x -= 2) g.lineTo(x, h - wave(x + 40));
    g.ellipse(cut, h / 2, cut, h * 0.47, 0, Math.PI / 2, Math.PI * 1.5);
    g.save();
    g.clip();
    g.fillStyle = "#6a4c32";
    g.fillRect(0, 0, w, h);
    // ispucala kora: kratke pukotine uzduz debla
    for (let i = 0; i < (w / h) * 34; i++) {
      const x = rnd(-0.3, w / h) * h;
      const y = rnd(0.04, 0.96) * h;
      const len = rnd(0.25, 0.95) * h;
      const thick = rnd(0.015, 0.05) * h;
      g.fillStyle = i % 3 ? "rgba(26,14,6,0.5)" : "rgba(214,170,118,0.2)";
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len / 2, y - thick + rnd(-0.03, 0.03) * h, x + len, y);
      g.quadraticCurveTo(x + len / 2, y + thick, x, y);
      g.fill();
    }
    // oblina: svjetlo odozgo
    const round = g.createLinearGradient(0, 0, 0, h);
    round.addColorStop(0, "rgba(255,226,180,0.05)");
    round.addColorStop(0.22, "rgba(255,226,180,0.24)");
    round.addColorStop(0.5, "rgba(20,10,4,0)");
    round.addColorStop(1, "rgba(14,7,2,0.72)");
    g.fillStyle = round;
    g.fillRect(0, 0, w, h);
    g.restore();
    // presjek s godovima na oba kraja
    const rings = (x, y, rx, ry) => {
      g.fillStyle = "#2c1b0e";
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, 7);
      g.fill();
      g.fillStyle = WOOD;
      g.beginPath();
      g.ellipse(x, y, rx * 0.86, ry * 0.9, 0, 0, 7);
      g.fill();
      g.strokeStyle = "rgba(110,64,24,0.65)";
      g.lineWidth = Math.max(1, h * 0.022);
      for (const r of [0.62, 0.38, 0.14]) {
        g.beginPath();
        g.ellipse(x, y, rx * r, ry * r, 0, 0, 7);
        g.stroke();
      }
    };
    rings(cut, h / 2, cut, h * 0.47);
    rings(w - cut, h / 2, cut, h * 0.47);
    return cv;
  }

  // Komadic koji odleti kad blok pukne: iver uzduz goda
  function splinter(g, d) {
    g.beginPath();
    g.moveTo(-d * 1.9, -d * 0.12);
    g.lineTo(-d * 0.3, -d * 0.34);
    g.lineTo(d * 1.9, d * 0.02);
    g.lineTo(d * 0.2, d * 0.32);
    g.fill();
  }

  // Boja znaka na bloku. Neprozirna je, jer se potezi znaka preklapaju pa bi preklop bio tamniji.
  const ink = (kind) => mix(paint(kind), "#0a0a0b", 0.74);

  // Znak pojacanja u kvadratu stranice 1 oko (0, 0)
  function glyph(g, kind) {
    g.lineWidth = 0.13;
    g.lineCap = "round";
    g.lineJoin = "round";
    const line = (pts) => {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    };
    const dot = (x, y, r) => {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    };
    if (kind === "I") {
      line([[0, 0.36], [0, -0.34]]);
      line([[-0.22, -0.12], [0, -0.36], [0.22, -0.12]]);
    } else if (kind === "O") {
      dot(-0.04, 0.08, 0.26);
      line([[0.12, -0.14], [0.24, -0.32]]);
    } else if (kind === "T") {
      dot(-0.24, 0.16, 0.14);
      dot(0.24, 0.16, 0.14);
      dot(0, -0.22, 0.14);
    } else if (kind === "S") {
      line([[-0.32, 0.24], [0.32, 0.24]]);
      dot(0, -0.02, 0.17);
    } else if (kind === "Z") {
      line([[0.12, -0.36], [-0.16, 0.02], [0.14, 0.02], [-0.12, 0.36]]);
    } else if (kind === "L") {
      line([[-0.36, 0], [0.36, 0]]);
      line([[-0.2, -0.16], [-0.36, 0], [-0.2, 0.16]]);
      line([[0.2, -0.16], [0.36, 0], [0.2, 0.16]]);
    } else if (kind === "J") {
      g.beginPath();
      g.arc(0, 0, 0.33, 0, 7);
      g.stroke();
      line([[0, -0.17], [0, 0.02], [0.13, 0.1]]);
    }
  }

  // ---------- logo ----------

  // Slovo upisano u blok. Obje rijeci imaju sedam slova, koliko ima i blokova.
  function tile(g, kind, ch, x, y, px, angle) {
    g.save();
    g.translate(x, y);
    g.rotate(angle || 0);
    g.drawImage(drawBrick(kind, 0, px, ch.charCodeAt(0) % 4), -px / 2, -px / 2);
    g.fillStyle = "#1a0e07";
    g.font = `700 ${px * 0.84}px Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", system-ui, sans-serif`;
    g.textAlign = "center";
    g.fillText(ch, 0, px * 0.27);
    g.restore();
  }

  // Gornji red je slozen, a donji upravo razbija lopta; lopta, trag i krhotine su kao u igri.
  function logo(cv, width) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const gap = 0.42; // razmak medu rijecima, u blokovima
    const px = Math.floor((width * dpr) / (7 + gap));
    cv.width = Math.ceil((7 + gap) * px);
    cv.height = Math.ceil(3.05 * px);
    cv.style.width = cv.width / dpr + "px";
    const g = cv.getContext("2d");
    const at = (i) => i + (i > 4 ? gap : 0) + 0.5;
    [..."BUILDIT"].forEach((ch, i) => tile(g, "IOTSJLZ"[i], ch, at(i) * px, 0.5 * px, px));
    // pomak x, pomak y, kut
    const moved = [[0, 0, 0], [0, 0, 0], [-0.03, 0.03, -0.05], [-0.07, 0.13, -0.2], [0.13, 0.2, 0.24], [0.04, 0.02, 0.05], [0, 0, 0]];
    [..."BREAKIT"].forEach((ch, i) => {
      const [x, y, a] = moved[i];
      tile(g, "ZLOTIJS"[i], ch, (at(i) + x) * px, (1.56 + y) * px, px, a);
    });
    const x = 4.03 * px;
    const y = 2.42 * px;
    const u = px * 0.6; // celija igre u mjerilu loga
    // krhotine od A i K, istog oblika kao kad u igri pukne blok; raspored je uvijek isti
    let seed = 911;
    const rnd = (a, b) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
    for (let i = 0; i < 26; i++) {
      const kind = i % 2 ? "T" : "I";
      const angle = kind === "T" ? rnd(1.7, 3.3) : rnd(-0.15, 1.45);
      const far = rnd(0.35, 1.25) * px;
      const d = rnd(0.08, 0.2) * u;
      g.save();
      g.translate(x + Math.cos(angle) * far, y - 0.08 * px + Math.sin(angle) * far * 0.5);
      g.rotate(rnd(0, 6));
      g.fillStyle = i % 3 ? paint(kind) : WOOD;
      splinter(g, d);
      g.restore();
    }
    g.fillStyle = INK;
    for (let i = 1; i <= 10; i++) {
      const f = i / 10;
      const back = (10 - i) * 0.15 * u;
      g.globalAlpha = i < 10 ? f * 0.22 : 1;
      g.beginPath();
      g.arc(x - back * 0.42, y + back * 0.9, (i < 10 ? 0.26 * f : 0.28) * u, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  // BIBI: kratica imena, za karticu preglednika. Slova su u istim bojama kao pocetna slova rijeci na logu.
  function icon(size) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const g = cv.getContext("2d");
    const px = size / 2;
    [["I", "B", 0, 0], ["L", "I", 1, 0], ["Z", "B", 0, 1], ["J", "I", 1, 1]].forEach(([k, ch, x, y]) =>
      tile(g, k, ch, (x + 0.5) * px, (y + 0.5) * px, px)
    );
    return cv.toDataURL();
  }

  // Cijeli blok u malom canvasu, za Slijedi, Zamjenu i pomoc
  function miniPiece(cv, kind, cell, withGlyph) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cells = kind ? root.TAGame.shapeCells(kind, 0) : [];
    const w = 4 * cell;
    const h = 2 * cell;
    cv.width = w * dpr;
    cv.height = h * dpr;
    cv.style.width = w + "px";
    cv.style.height = h + "px";
    if (!kind) return;
    const g = cv.getContext("2d");
    const xs = cells.map((c) => c[0]);
    const ys = cells.map((c) => c[1]);
    const minX = Math.min(...xs);
    const maxY = Math.max(...ys);
    const px = Math.round(cell * dpr);
    const has = (x, y) => cells.some((c) => c[0] === x && c[1] === y);
    for (const [i, [x, y]] of cells.entries()) {
      const mask = maskOf((dx, dy) => has(x + dx, y + dy));
      g.drawImage(drawBrick(kind, mask, px, i), (x - minX) * px, (maxY - y) * px);
    }
    if (withGlyph) {
      g.save();
      g.translate((0 - minX + 0.5) * px, (maxY + 0.5) * px);
      g.scale(px * 0.72, px * 0.72);
      g.fillStyle = g.strokeStyle = ink(kind);
      glyph(g, kind);
      g.restore();
    }
  }

  root.TAArt = { COLORS, INK, FUSE, WOOD, BOARD, brick, maskOf, ink, log, glyph, miniPiece, mix, logo, icon, splinter, paint };
})(window);
