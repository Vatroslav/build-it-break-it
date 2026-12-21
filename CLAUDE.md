# Tetris + Arkanoid

Web igra: složiš zid blokovima, ploča se okrene i taj isti zid razbijaš loptom. Test mogu li
Claudeove igre biti igre koje Vatra želi igrati (21.12.2026.). Čisti JavaScript, bez builda i bez
paketa. Zašto je što odlučeno: `DECISIONS.md` - pročitati prije izmjene pravila igre.

## Uvjeti rada
- Vatra, 21.12.2026.: "Ti meni smiješ raditi samo unutar mog Max plana. I nećeš raditi dok mene
  nema za kompom." Dakle bez API troška, bez noćnih i zakazanih poslova.
- Je li igra zabavna, odlučuje samo Vatra. Dok ne odigra zadnju verziju, ništa se ne dodaje;
  popravljaju se bugovi i ono što je sam prijavio.
- Bez oglasa, praćenja, računa i mreže. Tekst na hrvatskom i engleskom (`strings.js`).
- Bez slika i zvukova iz AI generatora: sve se crta i svira u kodu.

## Gdje je što
| File | Sadržaj |
|---|---|
| `game.js` | pravila, bez ijednog dodira sa stranicom; isti seed i isti potezi daju istu partiju. Brojke za ugađanje su u `CFG` |
| `app.js` | crtanje, kontrole, pauza, spremanje |
| `art.js`, `audio.js` | izgled blokova, zvukovi |
| `strings.js` | sav tekst, oba jezika |
| `dev.js` | dev konzola i prijava buga, samo na localhostu |
| `tools/bot.js`, `tools/measure.js` | bot i mjerenje tempa (`npm run measure`) |
| `tools/gifts.js` | koliko koje pojačanje sruši; proba drugih brojki: `node tools/gifts.js 40 pierceTime=2` |
| `tools/replay.js` | ponavljanje prijave buga |

## Pokretanje i provjera
- `python serve.py 8811` pa http://localhost:8811. Testovi: `npm test`.
- Verzija je u `package.json`.
- Nakon izmjene: testovi, partija u pregledniku na širini desktopa i mobitela, konzola bez grešaka.

## Prijava buga
F2 u igri zamrzne igru; Vatra klikne mjesto, upiše što ne valja i dobije ID. Prijava je u
`reports/<ID>.json` i `.png` (ne ide u git): komentar, mjesto na ploči, verzija, stanje i svi potezi
od početka prošle faze.
1. Prvo ponoviti: `node tools/replay.js reports/<ID>.json`.
2. Zatim test koji na starom kodu pada, pa popravak.

## Dev konzola (localhost)
`await TADev.bot(0.8)` pušta bota, `TADev.bot(false)` ga gasi. `TADev.run(sekunde, (s, fx) => uvjet)`
vodi igru bez čekanja na ekran i stane na uvjetu, `TADev.go()` je opet pušta. Ostalo:
`state()`, `load(json)`, `fill(redova)`, `toBreak()`, `give("T")`, `time(sekunde)`, `report("opis")`.

## Zamke i pouke
- Skriveni preglednik uspori ili zaustavi animaciju, pa čekanje na stanje igre visi. Za provjeru
  koristiti `TADev.run`, ne `setTimeout` ni `requestAnimationFrame`.
- Ćelija mora biti cijeli broj piksela ekrana, inače se unutar bloka vide savovi.
- Font manji od 1 px ne radi: tekst se crta kroz `inPixels`, ne izravno u mjerilu ćelija.
- Kompresor zvuka prvih par desetaka milisekundi stišava; glasnoću mjeriti nakon toga.
