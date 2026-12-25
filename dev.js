// Dev alati. Ucitavaju se samo na localhostu (app.js); objavljena stranica ih ne trazi.
// Konzola: TADev.state(), TADev.load(json), TADev.fill(redova), TADev.toBreak(), TADev.give("T"),
//          TADev.run(sekundi, uvjet) - vodi igru bez cekanja na ekran, pa stane,
//          TADev.time(sekundi), TADev.bot(vjestina 0-1 ili false), TADev.report("opis")
// F2 u igri: zamrzne igru, klik oznaci mjesto, upises sto ne valja, dobijes ID prijave.
(function (root) {
  "use strict";
  const A = root.TAApp;
  const G = root.TAGame;

  // ---------- zapis partija ----------
  // Partija ide u runs/partije.jsonl (serve.py) nakon svake runde i pauze, ne tek na kraju; ista partija
  // tako ima vise redaka, a vrijedi zadnji. Partije koje je dirao bot ili konzola se ne salju.
  // Dok server ne potvrdi primitak, zapis ceka u pregledniku.

  const box = {
    get: (key, def) => JSON.parse(localStorage.getItem("ta:" + key) || "null") || def,
    set: (key, v) => localStorage.setItem("ta:" + key, JSON.stringify(v)),
  };
  let log = box.get("log", null);
  let touched = false;
  let botOn = false;
  let sending = false;
  let sentTick = -1;

  // S keepalive slanje prezivi zatvaranje stranice, ali ih preglednik drzi najvise 64 KB odjednom, i to dok
  // se odgovor ne procita. Zato se odgovor cita do kraja, a sto preglednik odbije ide jos jednom bez njega.
  async function deliver(body) {
    const go = async (keepalive) => {
      const res = await fetch("run", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive });
      await res.text();
      return res.ok;
    };
    try {
      if (body.length < 60000) return await go(true);
    } catch {
      // prevelik, ili server ne radi
    }
    return go(false).catch(() => false);
  }

  async function flush() {
    const waiting = box.get("unsent", []);
    if (!waiting.length || sending) return;
    sending = true;
    const ok = await deliver(JSON.stringify(waiting));
    sending = false;
    if (!ok) return; // server ne radi: salje se iduci put
    // Dok je slanje trajalo, mogao je stici noviji zapis iste partije: on ostaje u redu.
    const sent = (r) => waiting.some((w) => w.seed === r.seed && w.tick === r.tick && w.end === r.end);
    box.set("unsent", box.get("unsent", []).filter((r) => !sent(r)));
    flush();
  }

  function post(end) {
    if (log.dev || !log.rounds.length || (!end && log.tick === sentTick)) return;
    sentTick = log.tick;
    const now = Object.assign({}, log, { end, date: new Date().toISOString() });
    box.set("unsent", box.get("unsent", []).filter((r) => r.seed !== now.seed).concat(now));
    flush();
  }

  function save() {
    if (!log) return;
    box.set("log", log);
    post(null);
  }

  function close(end) {
    post(end);
    log = null;
    box.set("log", null);
  }

  function watch(s) {
    if (log && log.seed !== s.seed) close("prekinuta");
    if (!log && s.phase === "over" && !s.events.length) return; // partija je vec zapisana
    if (!log) log = root.TAStats.make(s, A.version());
    if (touched || botOn) log.dev = true;
    touched = false;
    root.TAStats.note(log, s, A.version());
    if (log.end) close(log.end);
  }

  const statsJs = document.createElement("script");
  statsJs.src = "stats.js";
  statsJs.onload = () => {
    A.hooks.step = watch;
    A.hooks.save = save;
    save();
    flush();
  };
  document.head.append(statsJs);

  // Partije odigrane prije nego sto je popis rekorda postojao (0.14.0) prepisu se iz zapisa, jednom.
  async function oldScores() {
    if (box.get("scoresFromLog", false)) return;
    const res = await fetch("runs/partije.jsonl");
    if (!res.ok) return;
    const last = new Map();
    for (const line of (await res.text()).trim().split("\n")) {
      const run = JSON.parse(line);
      last.set(run.seed, run);
    }
    A.addScores(
      [...last.values()]
        .filter((r) => !r.dev && r.rounds.length)
        .map((r) => ({
          id: r.seed,
          score: r.score,
          round: r.rounds[r.rounds.length - 1].n + (r.end === "kraj" ? 1 : 0),
          clean: r.rounds.filter((q) => q.clean).length,
          at: Date.parse(r.date),
        }))
    );
    box.set("scoresFromLog", true);
  }
  oldScores();

  function put(change) {
    touched = true;
    const s = JSON.parse(JSON.stringify(A.state()));
    change(s);
    A.setState(s);
  }

  async function send(comment, at) {
    const body = {
      comment,
      at,
      version: A.version(),
      agent: navigator.userAgent,
      size: [innerWidth, innerHeight],
      record: A.record(),
      state: A.state(),
      png: document.getElementById("c").toDataURL("image/png"),
    };
    const res = await fetch("report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await res.json()).id;
  }

  function openReport() {
    if (document.getElementById("bug")) return;
    A.freeze(true);
    let at = null;
    const box = document.createElement("div");
    box.id = "bug";
    box.style.cssText = "position:fixed;inset:0;z-index:9;cursor:crosshair";
    box.innerHTML =
      '<form style="position:absolute;left:16px;bottom:16px;width:320px;padding:14px;background:#ece9e2;color:#0a0a0b;border-radius:6px;display:grid;gap:10px">' +
      "<label>Klikni mjesto na ekranu i napiši što ne valja</label>" +
      '<textarea rows="4" style="font:inherit;width:100%"></textarea>' +
      '<div style="display:flex;gap:18px"><button type="submit" style="font-weight:600">Spremi prijavu</button><button type="button">Odustani</button></div></form>' +
      '<i style="position:absolute;width:26px;height:26px;margin:-13px;border:3px solid #ff6a52;border-radius:50%;display:none"></i>';
    document.body.append(box);
    const form = box.querySelector("form");
    const mark = box.querySelector("i");
    const text = box.querySelector("textarea");
    const close = () => {
      box.remove();
      A.freeze(false);
    };
    text.focus();
    box.addEventListener("pointerdown", (e) => {
      if (form.contains(e.target)) return;
      at = A.toBoard(e.clientX, e.clientY);
      mark.style.cssText += `;display:block;left:${e.clientX}px;top:${e.clientY}px`;
      e.preventDefault();
    });
    box.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") close();
    });
    form.querySelector('[type="button"]').onclick = close;
    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const id = await send(text.value, at);
        form.innerHTML = `<div>Prijava je spremljena: <b style="user-select:text">${id}</b></div><button type="button">Natrag u igru</button>`;
        form.querySelector("button").onclick = close;
      } catch {
        form.querySelector("label").textContent = "Prijava nije spremljena. Radi li serve.py?";
      }
    };
  }

  // Nova verzija na disku: cim se prozor vrati u prvi plan, stranica se sama osvjezi. Partija je tada
  // vec spremljena, jer gubitak fokusa uvijek pauzira igru.
  // Stranica koja pri ucitavanju nije doznala svoju verziju isto se osvjezi, inace bi zauvijek ostala na staroj.
  window.addEventListener("focus", async () => {
    if (A.mode() === "play") return;
    const now = await fetch("package.json").then((r) => r.json()).catch(() => null);
    if (now && now.version !== A.version() && A.mode() !== "play") location.reload();
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "F2") {
      e.preventDefault();
      openReport();
    }
  });

  root.TADev = {
    state: () => JSON.stringify(A.state()),
    load: (json) => {
      touched = true;
      A.setState(typeof json === "string" ? JSON.parse(json) : json);
    },
    log: () => log,
    report: (comment) => send(comment, null),
    run: (sec, until) => A.run(sec, until),
    go: () => A.freeze(false),
    bot: (skill) => {
      botOn = skill !== false;
      if (!botOn) return A.auto(null);
      return A.auto(root.TABot.makeBot(Date.now(), skill));
    },
    time: (sec) => put((s) => (s.time = sec)),
    give: (kind) => put((s) => s.gifts.push({ k: kind, from: kind, x: s.paddle.x, y: 15 })),
    toBreak: () =>
      put((s) => {
        s.piece = null;
        G.startBreak(s);
      }),
    // Zid od n redova: svaki drugi pun, ostali s jednom rupom
    fill: (n) =>
      put((s) => {
        for (let r = 0; r < n; r++)
          for (let c = 0; c < G.W; c++) {
            const hole = r % 2 === 1 && c === (r * 3) % G.W;
            const id = 10000 + r * 10 + Math.floor(c / 2);
            s.grid[r][c] = hole ? null : { k: G.KINDS[(r + Math.floor(c / 2)) % 7], id, gift: c % 2 ? null : G.KINDS[(r * 3 + c) % 7] };
            s.hot[r] = r % 2 === 0;
          }
      }),
  };
})(window);
