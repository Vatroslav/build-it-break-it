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

  function mix(hex, to, t) {
    const a = parseInt(hex.slice(1), 16);
    const b = parseInt(to.slice(1), 16);
    const ch = (sh) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }

  // mask: s kojih strana je susjed istog bloka (1 gore, 2 desno, 4 dolje, 8 lijevo)
  const cache = new Map();
  let cacheSize = 0;

  function brick(kind, mask, px) {
    if (px !== cacheSize) {
      cache.clear();
      cacheSize = px;
    }
    const key = kind + mask;
    let cv = cache.get(key);
    if (!cv) {
      cv = drawBrick(kind, mask, px);
      cache.set(key, cv);
    }
    return cv;
  }

  function drawBrick(kind, mask, px) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = px;
    const g = cv.getContext("2d");
    const gap = Math.max(1, px * 0.035);
    const rad = px * 0.17;
    const up = mask & 1;
    const right = mask & 2;
    const down = mask & 4;
    const left = mask & 8;
    const x0 = left ? 0 : gap;
    const x1 = right ? px : px - gap;
    const y0 = up ? 0 : gap;
    const y1 = down ? px : px - gap;
    g.beginPath();
    g.roundRect(x0, y0, x1 - x0, y1 - y0, [
      up || left ? 0 : rad,
      up || right ? 0 : rad,
      down || right ? 0 : rad,
      down || left ? 0 : rad,
    ]);
    g.clip();
    const base = COLORS[kind];
    g.fillStyle = base;
    g.fillRect(0, 0, px, px);
    // glazura: sitne tockice, iste za isti oblik
    let seed = kind.charCodeAt(0) * 97 + mask * 13;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) {
      g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
      const d = px * (0.02 + rnd() * 0.035);
      g.fillRect(rnd() * px, rnd() * px, d, d);
    }
    // svjetlo uvijek dolazi odozgo na ekranu
    if (!up) {
      g.fillStyle = mix(base, "#ffffff", 0.42);
      g.fillRect(0, y0, px, px * 0.075);
    }
    if (!down) {
      g.fillStyle = mix(base, "#000000", 0.42);
      g.fillRect(0, y1 - px * 0.13, px, px * 0.13);
    }
    if (!left) {
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.fillRect(x0, 0, px * 0.05, px);
    }
    if (!right) {
      g.fillStyle = "rgba(0,0,0,0.16)";
      g.fillRect(x1 - px * 0.05, 0, px * 0.05, px);
    }
    return cv;
  }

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
    for (const [x, y] of cells) {
      const mask = (has(x, y + 1) ? 1 : 0) | (has(x + 1, y) ? 2 : 0) | (has(x, y - 1) ? 4 : 0) | (has(x - 1, y) ? 8 : 0);
      g.drawImage(drawBrick(kind, mask, px), (x - minX) * px, (maxY - y) * px);
    }
    if (withGlyph) {
      g.save();
      g.translate((0 - minX + 0.5) * px, (maxY + 0.5) * px);
      g.scale(px * 0.72, px * 0.72);
      g.fillStyle = g.strokeStyle = "rgba(10,10,11,0.75)";
      glyph(g, kind);
      g.restore();
    }
  }

  root.TAArt = { COLORS, INK, FUSE, brick, glyph, miniPiece, mix };
})(window);
