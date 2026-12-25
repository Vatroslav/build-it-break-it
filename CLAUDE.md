# Build It - Break It (lokalni folder: `tetris-arkanoid`)

Web igra: složiš zid blokovima, ploča se okrene i taj isti zid razbijaš loptom. Test mogu li
Claudeove igre biti igre koje Vatra želi igrati (21.12.2026.). Čisti JavaScript, bez builda i bez
paketa. Zašto je što odlučeno: `DECISIONS.md` - pročitati prije izmjene pravila igre.

## Uvjeti rada
- Vatra, 21.12.2026.: "Ti meni smiješ raditi samo unutar mog Max plana. I nećeš raditi dok mene
  nema za kompom." Dakle bez API troška, bez noćnih i zakazanih poslova.
- Je li igra zabavna, odlučuje samo Vatra. Dok ne odigra zadnju verziju, ništa se ne dodaje;
  popravljaju se bugovi i ono što je sam prijavio.
- Bez oglasa, računa i mreže. Zapis partija ostaje na Vatrinom PC-u i radi samo na localhostu. Tekst na hrvatskom i engleskom (`strings.js`).
- Repo je javan (`Vatroslav/build-it-break-it`): sve što se commita vide svi.
- **Push na `main` odmah objavljuje igru** (GitHub Pages): https://vatroslav.github.io/build-it-break-it/
- Bez slika i zvukova iz AI generatora: sve se crta i svira u kodu.

## Gdje je što
| File | Sadržaj |
|---|---|
| `game.js` | pravila, bez ijednog dodira sa stranicom; isti seed i isti potezi daju istu partiju. Brojke za ugađanje su u `CFG` |
| `app.js` | crtanje, izbornik, kontrole, pauza, spremanje |
| `art.js` | izgled blokova, logo i ikona |
| `synth.js` | instrumenti; na njima sviraju i glazba i zvukovi igre |
| `audio.js`, `music.js` | zvukovi igre; glazba (note, tempo po rundi, prijelazi) |
| `scores.js` | popis rekorda |
| `strings.js` | sav tekst, oba jezika |
| `fonts/` | font za uređaje bez Bahnschrifta (Android); samo slova iz `strings.js`, pa novo slovo treba dodati i ovdje |
| `dev.js` | dev konzola, prijava buga i slanje zapisa partija, samo na localhostu |
| `stats.js` | što se o partiji zapisuje |
| `bot.js`, `tools/measure.js` | bot za mjerenje (`makeBot`), bot u pozadini izbornika (`makeDemoBot`) i mjerenje tempa (`npm run measure`; proba drugih brojki: `node tools/measure.js 40 giftsPerBag=3`) |
| `tools/vatra.js` | koliko rundi traje partija igrača koji igra približno kao Vatra; proba drugih brojki: `node tools/vatra.js 40 fallPerRound=0.6` |
| `tools/gifts.js` | koliko koje pojačanje sruši; proba drugih brojki: `node tools/gifts.js 40 pierceRows=3` |
| `tools/replay.js` | ponavljanje prijave buga |

## Pokretanje i provjera
- `python serve.py 8811` pa http://localhost:8811. Testovi: `npm test`.
- Za Vatru server pokrenuti u Terminal panelu (`run_in_terminal`): onaj iz `preview_start` app sam ugasi.
- Verzija je u `package.json`.
- Mobitel: Vatra ga isprobava preko javnog linka (objavljeno 25.12.2026.). Dok ne javi kako radi, provjeren je samo u emulaciji.
- Nakon izmjene: testovi, partija u pregledniku na širini desktopa i mobitela, konzola bez grešaka.

## Prijava buga
F2 u igri zamrzne igru; Vatra klikne mjesto, upiše što ne valja i dobije ID. Prijava je u
`reports/<ID>.json` i `.png` (ne ide u git): komentar, mjesto na ploči, verzija, stanje i svi potezi
od početka prošle faze.
1. Prvo ponoviti: `node tools/replay.js reports/<ID>.json`.
2. Zatim test koji na starom kodu pada, pa popravak.

## Zapis partija
Partija ide u `runs/partije.jsonl` (ne ide u git) nakon svake runde i pauze, pa ista partija ima više
redaka, a vrijedi zadnji (`tools/runs.js` to rješava). Partije koje je dirao
bot ili konzola ne idu. `npm run runs` ispiše tablicu, `node tools/runs.js 0.3.0` samo jednu verziju,
`node tools/runs.js bot` istu tablicu za bota.
- Ako je prazan, prvo pogledati u ispisu servera je li Vatra uopće učitao novu verziju.
- Probnu partiju u pregledniku voditi na kopiji foldera i drugom portu (`tmp/`, `python serve.py 8812`): stranica zapis šalje čim se učita,
  pa bi izmišljena partija završila među Vatrinima.
- Prije odgovora o snazi pojačanja ili tempu pogledati ovaj zapis, ne samo bota.
- Stupac "vise od Jos vremena" je snaga dara. S manje od dvadesetak hvatanja po daru je to šum.

## Dev konzola (localhost)
`await TADev.bot(0.8)` pušta bota, `TADev.bot(false)` ga gasi. `TADev.run(sekunde, (s, fx) => uvjet)`
vodi igru bez čekanja na ekran i stane na uvjetu, `TADev.go()` je opet pušta. Ostalo:
`state()`, `load(json)`, `fill(redova)`, `toBreak()`, `give("T")`, `time(sekunde)`, `report("opis")`.

## Zamke i pouke
- U početnom izborniku na ekranu je botova partija, a `s` je i dalje Vatrina. Botova je `s` samo unutar `playDemo`, da je
  spremanje i rekordi nikad ne vide. `TADev.load` i `TADev.run` preskaču izbornik i odbrojavanje.
- `makeBot` igra drukčije od Vatre, pa njime samo uspoređivati dvije inačice. Za težinu i trajanje partije koristiti `tools/vatra.js`,
  a sud donijeti po Vatrinu zapisu.
- Vatrina stranica se sama osvježi čim se promijeni verzija u `package.json`: dizati je zadnju, a stara
  pravila za usporedbu vrtjeti u kopiji pod `tmp/`, nikad u ovom folderu.
- Izmjena oblika stanja: povećati `v` i dopuniti `upgrade` u `game.js`, inače Vatri propadne započeta partija.
- Usporedbu dviju inačica gledati na zbroju svih rundi. Po jednoj rundi, na 16 partija, razlike su šum.
- Nakon izmjene `serve.py` treba ponovno pokrenuti server, osvježavanje stranice nije dovoljno.
- Izgled mobitela na Windowsima: iz `font-family` maknuti Bahnschrift, inače se vidi font s računala. Cijeli ekran ne radi ni u
  ugrađenom ni u skrivenom Chromeu, pa ga može potvrditi samo pravi mobitel.
- Skriveni preglednik uspori ili zaustavi animaciju, pa čekanje na stanje igre visi. Za provjeru
  koristiti `TADev.run`, ne `setTimeout` ni `requestAnimationFrame`.
- Ćelija mora biti cijeli broj piksela ekrana, inače se unutar bloka vide savovi.
- Font manji od 1 px ne radi: tekst se crta kroz `inPixels`, ne izravno u mjerilu ćelija.
- Novi zvuk ili instrument: glasnoću izmjeriti pa upisati u `GAIN` (`audio.js`) ili `MIX` (`music.js`). Claude zvuk ne čuje.
- Glazba za sljedeći dio računa se unaprijed, na početku prethodnog (`nextMusic`), jer izračun traje dulje od okretanja ploče.
- Sve što se čuje tijekom okreta (prijelaz, bubnjevi, udarac ploče, novi dio) zakaže se odjednom na početku okreta, po satu
  zvuka. Trenutak slijetanja je `LANDED` u `app.js`; mijenja li se okret, zvuk ga prati sam.
- Prijelaz se mjeri bez slušanja tako da se `synth.js`, `audio.js` i `music.js` puste nad `OfflineAudioContext`-om, a okret
  pozove iz `suspend()`.
- Kompresor zvuka prvih par desetaka milisekundi stišava; glasnoću mjeriti nakon toga.
