// Glazba igre. Note su dolje, zvuk se izracuna u petlju, a petlja se vrti. Tempo prati rundu: za svaku se
// ista pjesma izracuna brze, pa se ubrza ritam, a ne visina tonova.
// Sve je u C-duru / a-molu, jer su u njemu i tonovi razbijenih blokova (audio.js).
(function (root) {
  "use strict";
  const { kit, midi } = root.TASynth;
  const RATE = 32000;
  const TAIL = 4; // sekundi odjeka koje se s kraja petlje vrate na pocetak
  const SLICE = 4; // taktova u jednom odsjecku racunanja
  const BARS = 32;
  const SWING = 0.08;

  // Prve runde su spore, razbijanje jos sporije jer u njemu svira vise toga. Ubrzava sve jace do 21. runde, kad i
  // lopta dode do najvece brzine. Slaganje tad ostane mirnije, pa dalje raste po jedan udarac po rundi, kao i blokovi.
  const START = { build: 88, break: 78 };
  const FULL = { build: 150, break: 200 };
  const TOP = { build: 180, break: 200 };
  function tempo(part, round) {
    if (part === "menu") return 112;
    const far = Math.min((round - 1) / 20, 1);
    const late = Math.max(0, round - 21);
    return Math.min(TOP[part], Math.round(START[part] + (FULL[part] - START[part]) * Math.pow(far, 1.6)) + late);
  }
  // Uz tempo se u rundi 10 i 20 pridruzi jos instrumenata.
  const layer = (part, round) => (part === "menu" ? 0 : round >= 20 ? 2 : round >= 10 ? 1 : 0);

  // Glasnoca instrumenata u dB, izmjerena da nitko ne nadglasa melodiju. master: cijeli dio.
  const MIX = {
    menu: { master: -9, mallet: 5.5, pluck: 4.5, bass: -2.5, shaker: 11.5, conga: 11, kick: 10 },
    build: { master: -12.5, mallet: 10, bass: -2, wood: 13, shaker: 13, kick: 8, conga: 17.5 },
    break: { master: -11, mallet: 7, bass: -5.5, kick: 2.5, clap: 19.5, shaker: 10.5, conga: 5.5, pluck: 8 },
    turn: { master: -11, mallet: 7 },
  };

  // ---------- note ----------
  // Zajednicki motiv: tri note penju se (build it), pa se spustaju (break it).

  const T = {
    Am: ["A2", "A3 E4 A4 C5 E5"], F: ["F2", "F3 C4 F4 A4 C5"], C: ["C3", "G3 C4 E4 G4 C5"],
    G: ["G2", "G3 D4 G4 B4 D5"], Em: ["E2", "E3 B3 E4 G4 B4"],
  };
  const names = "Am Am F F C C Em Em Am Am F F C C G G F G Am Am F G C Em Am Am F F C G Am Am".split(" ");
  // melodija po sesnaestinkama: korak, nota
  const tune = {
    0: "0 A4 3 C5 6 E5 12 D5 14 C5", 1: "0 A4",
    2: "0 A4 3 C5 6 F5 12 E5 14 C5", 3: "0 A4",
    4: "0 G4 3 C5 6 E5 12 G5 14 E5", 5: "0 D5 6 C5",
    6: "0 B4 3 D5 6 E5 12 D5 14 B4", 7: "0 G4",
    8: "0 A4 3 C5 6 E5 12 D5 14 C5", 9: "0 A4 8 C5 11 D5 14 E5",
    10: "0 F5 6 E5 12 C5", 11: "0 A4",
    12: "0 G4 3 C5 6 E5 12 G5 14 E5", 13: "0 C5",
    14: "0 D5 3 E5 6 G5 12 E5 14 D5", 15: "0 B4",
    16: "0 C5 6 A4 12 C5", 17: "0 D5 6 B4 12 D5", 18: "0 E5 6 C5 8 E5 14 G5", 19: "0 A5",
    20: "0 A5 6 G5 12 F5", 21: "0 D5 6 E5 12 D5", 22: "0 C5 3 E5 6 G5", 23: "0 E5 8 D5 14 B4",
    24: "0 A4 3 C5 6 E5 12 D5 14 C5", 25: "0 A4",
    26: "0 A4 3 C5 6 F5 12 E5 14 C5", 27: "0 A4",
    28: "0 G5 3 E5 6 C5 12 E5", 29: "0 D5 3 B4 6 G4 12 B4", 30: "0 A4",
  };

  // Koraci su sesnaestinke. Broj je redni broj tona u akordu.
  const line = [0, null, null, 1, null, null, 2, null, 3, null, null, 2, null, null, 1, null];
  const fill = [null, 2, null, null, 2, null, null, 3, null, 2, null, null, 3, null, 2, null];

  // at(takt, korak) je vrijeme u sekundama
  function write(part, hot, k, at) {
    names.forEach((n, bar) => {
      const b = midi(T[n][0]);
      const v = T[n][1].split(" ").map(midi);
      const last = bar % 8 === 7;
      const play = (pat, vol, up, pan) =>
        pat.forEach((i, s) => i !== null && k.mallet(at(bar, s), v[i] + up, vol * (s % 8 ? k.rnd(0.7, 0.9) : 1), pan));
      const words = (tune[bar] || "").split(" ");
      const lead = (vol) => {
        for (let i = 0; i + 1 < words.length; i += 2) {
          const s = Number(words[i]);
          const next = i + 2 < words.length ? Number(words[i + 2]) : 16;
          k.pluck(at(bar, s), midi(words[i + 1]), Math.min(8, next - s) * k.step, vol, 0.12);
        }
      };
      if (part === "menu") {
        play(line, 0.15, 0, -0.3);
        play(fill, 0.06, 0, 0.35);
        lead(0.17);
        k.bass(at(bar, 0), b, 5 * k.step, 0.27);
        k.bass(at(bar, 6), b, 4 * k.step, 0.2);
        for (let s = 0; s < 16; s += 2) k.shaker(at(bar, s), s % 4 ? 0.06 : 0.03);
        k.conga(at(bar, 4), 220, 0.09, 0.3);
        k.conga(at(bar, 10), 220, 0.07, 0.3);
        k.conga(at(bar, 14), 147, 0.13, -0.2);
        k.kick(at(bar, 0), 0.24, true);
      }
      // slaganje: bez melodije, da ne smeta razmisljanju
      if (part === "build") {
        play(line, 0.12, 0, -0.25);
        if (hot > 0) play(fill, 0.05, 0, 0.35);
        k.bass(at(bar, 0), b, 5 * k.step, 0.27);
        k.bass(at(bar, 6), b, 3 * k.step, 0.2);
        k.bass(at(bar, 12), b, 2 * k.step, 0.16);
        // cekici: ritam 3-3-4-2-4
        [0, 3, 6, 10, 12].forEach((s, i) => k.wood(at(bar, s), i ? 0.045 : 0.07, i % 2 === 0, 0.35));
        for (let s = 0; s < 16; s += hot > 1 ? 1 : 2) k.shaker(at(bar, s), s % 4 === 2 ? 0.05 : 0.025);
        k.kick(at(bar, 0), 0.3, true);
        k.kick(at(bar, 8), 0.2, true);
        if (hot > 0) [[6, 147], [14, 147], [15, 175]].forEach(([s, f]) => k.conga(at(bar, s), f, 0.05, -0.2));
        if (hot > 1) [4, 12].forEach((s) => k.kick(at(bar, s), 0.16, true));
        if (last) [12, 13, 14, 15].forEach((s, i) => k.conga(at(bar, s), [220, 220, 175, 147][i], 0.08, 0.2));
      }
      if (part === "break") {
        play(line, 0.12, 0, -0.35);
        play(fill, 0.075, 12, 0.4);
        if (bar >= 16 || hot > 1) lead(0.1);
        [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]].forEach(([s, len], i) =>
          k.bass(at(bar, s), b + (i % 3 === 2 ? 12 : 0), len * 0.85 * k.step, i % 3 === 2 ? 0.17 : 0.27, 620));
        [0, 4, 8, 12].forEach((s) => k.kick(at(bar, s), 0.42));
        if (hot > 0) [7, 15].forEach((s) => k.kick(at(bar, s), 0.22));
        [4, 12].forEach((s) => k.clap(at(bar, s), 0.1));
        for (let s = 0; s < 16; s += hot > 0 ? 1 : 2) k.shaker(at(bar, s), s % 4 === 2 ? 0.075 : 0.03);
        [[2, 220], [3, 220], [6, 147], [7, 175], [10, 220], [11, 220], [14, 147], [15, 147]].forEach(([s, f]) =>
          k.conga(at(bar, s), f, f > 200 ? 0.1 : 0.17, f > 200 ? 0.3 : -0.3));
        if (last)
          [8, 9, 10, 11, 12, 13, 14, 15].forEach((s, i) =>
            k.conga(at(bar, s), [294, 294, 220, 220, 175, 175, 131, 131][i], 0.16 + i * 0.01, 0.4 - i * 0.1));
      }
    });
  }

  // ---------- racunanje ----------

  // Odsjecak od nekoliko taktova, sa svojim odjekom. Preglednik ga racuna izvan glavne dretve.
  function slice(part, bpm, hot, from) {
    const step = 60 / bpm / 4;
    const a = from * 16 * step;
    const b = a + SLICE * 16 * step;
    const ctx = new OfflineAudioContext(2, Math.ceil((b - a + TAIL) * RATE), RATE);
    const to = ctx.createGain();
    to.gain.value = Math.pow(10, MIX[part].master / 20);
    to.connect(ctx.destination);
    const all = kit(ctx, { to, step, room: 1.1, seed: 77 + from * 13, mixer: MIX[part] });
    const k = {};
    for (const n in all) k[n] = typeof all[n] !== "function" || n === "rnd" ? all[n] : (t, ...rest) => {
      if (t < a - 1e-6 || t >= b - 1e-6) return;
      all.as(n);
      all[n](Math.max(0, t - a), ...rest);
    };
    write(part, hot, k, (bar, s) => (bar * 16 + s + (s % 4 === 2 ? SWING * 2 : s % 2 ? SWING : 0)) * step);
    return ctx.startRendering().then((raw) => ({ raw, at: Math.round(a * RATE) }));
  }

  const breathe = () => new Promise((done) => setTimeout(done, 30));

  // Usred igre odsjecci idu jedan po jedan s predahom, da slika ne zastane; inace svi odjednom.
  async function render(part, bpm, hot, calm) {
    const len = Math.round(((BARS * 240) / bpm) * RATE);
    const buf = new AudioBuffer({ numberOfChannels: 2, length: len, sampleRate: RATE });
    const jobs = [];
    for (let from = 0; from < BARS; from += SLICE) jobs.push(calm ? from : slice(part, bpm, hot, from));
    for (const job of jobs) {
      const { raw, at } = await (calm ? slice(part, bpm, hot, job) : job);
      for (let c = 0; c < 2; c++) {
        const a = raw.getChannelData(c);
        const b = buf.getChannelData(c);
        for (let i = 0, j = at; i < a.length; i++) {
          b[j] += a[i];
          if (++j === len) j = 0; // odjek s kraja ide na pocetak, pa se spoj petlje ne cuje
        }
      }
      if (calm) await breathe();
    }
    return buf;
  }

  // ---------- sviranje ----------

  let ac = null;
  let out = null;
  let tone = null;
  let live = null; // instrumenti koji sviraju uzivo, samo za prijelaz
  let on = true;
  let hidden = false;
  let now = null; // {key, src, cut, g, bpm, t0, beat0}
  let ask = 0;
  const done = new Map();

  function prepare(part, round, calm) {
    const bpm = tempo(part, round);
    const key = part + bpm + "/" + layer(part, round);
    let job = done.get(key);
    if (!job) job = render(part, bpm, layer(part, round), calm);
    done.delete(key);
    done.set(key, job); // zadnje trazeni je na kraju
    // u memoriji ostaju samo oni koji uskoro trebaju
    for (const old of [...done.keys()].slice(0, -5)) done.delete(old);
    return job.then((buf) => ({ key, bpm, buf }));
  }

  const beatAt = (t) => now.beat0 + ((t - now.t0) * now.bpm) / 60;

  function level() {
    if (out) out.gain.setTargetAtTime(on && !hidden ? 1 : 0, ac.currentTime, 0.08);
  }

  function fade(tau) {
    if (!now) return;
    now.g.gain.cancelScheduledValues(ac.currentTime);
    now.g.gain.setTargetAtTime(0, ac.currentTime, tau);
    now.src.stop(ac.currentTime + tau * 8);
  }

  function open() {
    ac = root.TAAudio.context();
    if (!ac || out) return !!ac;
    out = ac.createGain();
    out.gain.value = on ? 1 : 0;
    tone = ac.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 16000;
    tone.connect(out).connect(ac.destination);
    const to = ac.createGain();
    to.gain.value = Math.pow(10, MIX.turn.master / 20);
    to.connect(tone);
    live = kit(ac, { to, step: 0.13, room: 1.1, seed: 9, mixer: MIX.turn });
    return true;
  }

  // attack: koliko brzo se dio otvori
  function enter(song, t, beat, attack) {
    beat = ((beat % (BARS * 4)) + BARS * 4) % (BARS * 4);
    const src = ac.createBufferSource();
    const cut = ac.createBiquadFilter(); // ne cuje se dok ga prijelaz ne podigne
    const g = ac.createGain();
    src.buffer = song.buf;
    src.loop = true;
    cut.type = "highpass";
    cut.frequency.value = 10;
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + attack);
    src.connect(cut).connect(g).connect(tone);
    src.start(t, (beat * 60) / song.bpm);
    now = { key: song.key, src, cut, g, bpm: song.bpm, t0: t, beat0: beat };
  }

  // Pjesma se na novom dijelu ili tempu nastavlja s istog mjesta, na prvom udarcu.
  async function scene(part, round) {
    if (!open()) return;
    const my = ++ask;
    const song = await prepare(part, round);
    if (my !== ask || (now && now.key === song.key)) return;
    let t = ac.currentTime + 0.04;
    let beat = 0;
    if (now) {
      beat = Math.ceil(beatAt(t) - 0.02);
      t = Math.max(t, now.t0 + ((beat - now.beat0) * 60) / now.bpm);
      fade(0.12);
    }
    enter(song, t, beat, 0.03);
  }

  // ---------- prijelaz dok se ploca okrece ----------

  const PENTA = [0, 2, 4, 7, 9]; // C-dur pentatonika, ista kao u zvukovima igre
  const ladder = (n) => 60 + 12 * Math.floor(n / 5) + PENTA[((n % 5) + 5) % 5]; // n ide i ispod nule

  // Prema razbijanju stara glazba gubi basove i ubrzava, tocno toliko da joj udarac padne na slijetanje.
  function windUp(t0, t) {
    const { src, cut, g } = now;
    const beat = beatAt(t0);
    const left = ((t - t0) * now.bpm) / 60;
    const want = Math.ceil((beat + left * 1.12) * 2) / 2 - beat;
    src.playbackRate.setValueAtTime(1, t0);
    src.playbackRate.linearRampToValueAtTime((2 * want) / left - 1, t);
    cut.frequency.setValueAtTime(20, t0);
    cut.frequency.exponentialRampToValueAtTime(900, t);
    g.gain.linearRampToValueAtTime(0.55, t);
    g.gain.linearRampToValueAtTime(0, t + 0.02);
    src.stop(t + 0.05);
  }

  // Prema slaganju se zaustavi kao ploca na gramofonu.
  function windDown(t0, t) {
    const { src, g } = now;
    const end = t0 + (t - t0) * 0.75;
    src.playbackRate.setValueAtTime(1, t0);
    src.playbackRate.linearRampToValueAtTime(0.05, end);
    g.gain.setValueAtTime(1, t0 + (end - t0) * 0.7);
    g.gain.linearRampToValueAtTime(0, end);
    src.stop(end + 0.05);
  }

  // Niz preko marimbe vodi do slijetanja, vec u tempu dijela koji dolazi.
  function bridge(part, t0, t, step) {
    const up = part === "break";
    const n = up ? Math.floor((t - t0 - 0.05) / step) : 4;
    live.as("mallet");
    for (let i = n; i > 0; i--)
      live.mallet(t - i * step, ladder(up ? 9 - i : 4 + i), 0.12 + 0.08 * (1 - i / n), (up ? -0.4 : 0.4) * (i / n));
    for (const m of up ? [57, 69, 76, 81] : [57, 69]) live.mallet(t, m, 0.16, 0);
    if (!up) return;
    live.as("whoosh");
    live.whoosh(t0, t - t0, 0.22, 500, 6500, 1.1, (t - t0) * 0.96);
    live.whoosh(t, 1.5, 0.18, 5200, 3000, 0.5, 0.002, "highpass"); // cinela
  }

  // Ploca se okrece i sjedne za `land` sekundi. Tad novi dio krene od pocetka svoje sljedece fraze.
  async function turn(part, round, land) {
    if (!open()) return;
    const my = ++ask;
    const bpm = tempo(part, round);
    const t0 = ac.currentTime;
    const t = t0 + land;
    const phrase = now ? (Math.floor(Math.max(0, beatAt(t0)) / 32) + 1) * 32 : 0;
    if (now) {
      now.g.gain.cancelScheduledValues(t0);
      now.g.gain.setValueAtTime(1, t0);
      if (part === "break") windUp(t0, t);
      else windDown(t0, t);
    }
    bridge(part, t0, t, 15 / bpm);
    const song = await prepare(part, round);
    if (my !== ask) return;
    // dio koji jos nije bio izracunat ude na prvi sljedeci takt
    const late = Math.max(0, Math.ceil(((ac.currentTime + 0.02 - t) * bpm) / 240));
    enter(song, t + (late * 240) / bpm, phrase + late * 4, 0.004);
  }

  root.TAMusic = {
    scene, turn, prepare, tempo, render, layer,
    stop(tau) {
      ask++;
      fade(tau || 0.5);
      now = null;
    },
    // u pauzi i odbrojavanju glazba zvuci kao iza zida
    muffle(yes) {
      if (tone) tone.frequency.setTargetAtTime(yes ? 380 : 16000, ac.currentTime, yes ? 0.08 : 0.2);
    },
    setOn(v) {
      on = v;
      level();
    },
    setHidden(v) {
      hidden = v;
      level();
    },
    // trenutni udarac, za sve sto kuca u ritmu; null dok glazba ne krene
    beat: () => (now && ac.state === "running" && ac.currentTime >= now.t0 ? beatAt(ac.currentTime) : null),
  };
})(window);
