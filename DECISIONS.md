# Odluke

Najnovije na vrhu. Odluka, pa razlog.

## 2026-12-25 - 0.26.1, jezik prati preglednik
- Igra je na Vatrinu portfoliju, koji je na engleskom, a svima se otvarala na hrvatskom. **Prvi put se otvori na hrvatskom samo ako je
  hrvatski među jezicima preglednika, inače na engleskom** (Vatra: "Da, napravi to"). Tko je jezik sam odabrao, ostaje mu.

## 2026-12-25 - računalo je glavno, mobitel je sporedan
- Vatra: "Ma nije dobro na mobitelu. Na dnu iskoči Chrome upozorenje kako izaći iz full screen, tetris komande su pipljave... Bolje je
  na kompu."
- **Upozorenje je Chromeovo, ne igrino:** pokaže ga svaki put kad stranica prijeđe u cijeli ekran, radi sigurnosti korisnika.
- Što je točno pipljavo u kontrolama nije rekao, pa uzrok nije tražen. Mobitel ostaje kakav jest.

## 2026-12-25 - 0.26.0, Grandstander
- Vatra, nakon usporedbe pet fontova na tekstu iz igre: "Čini mi se da ovaj Grandstander najbolje odgovara." Predložio sam Rubik.
- **Isti font je svugdje,** na mobitelu i računalu, u izborniku, na ploči, na logu i ikoni. Bahnschrift i Archivo više se ne koriste.
- Font je u `fonts/` (OFL, 27 KB): osnovna latinica i hrvatska slova, debljine 500-900. Izvor je Google Fonts, smanjen `fontTools`-om.
- Fredoka i Lilita One otpali su jer nemaju veliko Č.

## 2026-12-25 - 0.25.0, mobitel: cijeli ekran i tekst iznad ploče
Vatra, uz sliku s mobitela: "Zašto nije full screen? I trebamo uljepšati tekst okolo.", pa "Treba bolji font."
- **Igraj i Nastavi na Androidu otvore cijeli ekran** (Vatra potvrdio na svom mobitelu). Trake preglednika uzimale su visinu, pa je ploča bila uža od ekrana. Izlazak iz
  cijelog ekrana pauzira igru. iPhone to stranici ne dopušta, a na iPadu ga gasi povlačenje prema dolje, dakle svako ispuštanje bloka.
- **Mobitel dosad nije imao font igre:** Bahnschrift postoji samo na Windowsima, pa je Android uzeo svoj. Sad dobije Archivo (OFL,
  19 KB, samo slova koja igra koristi). Na računalu je sve isto. Font još nije konačan, Vatra traži bolji.
- **Tekst je poravnat s rubovima ploče:** gore bodovi, runda i pauza, ispod zamjena, broj blokova i što slijedi. Prvi blok koji slijedi
  veći je od drugog, a zamjena ima okvir i dok je prazna, jer je gumb. Sat je u razbijanju krupan.
- Izrez kamere sad ulazi u račun: dotad bi se tekst na takvom mobitelu spustio na ploču.

## 2026-12-25 - javni repo
- Vatra: "Nema razloga zašto bi itko moju igru htio platiti. Tako da idemo napraviti public repo i gurnuti sve tamo." Sažeta
  verzija bez izvornog koda, koju sam predložio, time otpada.
- **Repo se zove `build-it-break-it`,** po igri. Tetris i Arkanoid su tuđi nazivi, a vlasnik Tetrisa na GitHubu i itchu prijavljuje
  igre poput Apotrisa. Lokalni folder ostaje `tetris-arkanoid`.
- **Provjereno prije objave:** u svih 48 commita nema tajni (gitleaks), poslovnih podataka ni tuđih slika i zvukova. Zapisi partija i
  prijave bugova nikad nisu bili u gitu.
- **Igra se na https://vatroslav.github.io/build-it-break-it/** (GitHub Pages, grana `main`). Ondje nema dev konzole ni zapisa partija:
  rekordi i započeta partija ostaju u pregledniku onoga tko igra, i odvojeni su od onih na localhostu.
- Licence nema, kao ni u većini Vatrinih javnih repoa: kod se smije gledati, a za ponovnu upotrebu treba pitati.

## 2026-12-25 - 0.24.1, za sve blokove uvijek ima mjesta
- Vatra o kraju u 38. rundi: "Stvar je u tome da sam napravio nekoliko grešaka i više se nisam uspio snaći." Na njegovoj slici je 11
  zatvorenih rupa, od toga oko 9 nastalih u toj rundi; izgubio je s 19. blokom od 22. Izgubio je dakle zbog grešaka, a ne samo zbog
  broja blokova.
- **Ta se runda ipak nije mogla složiti ni bez greške.** Ostalo je 51 polje i dvije rupe zatvorene od prije, dakle 87 slobodnih
  polja, a 22 bloka traže 88. To je greška iz 0.24.0, koja je granicu podigla na svih 140 polja.
- **Igra sad od mjesta ispod crte oduzme zatvorene rupe i još 8 polja** (`sealed`, `CFG.spare`). Za njegovu 38. rundu to je 19 blokova.
- Rupa koja je otvorena sa strane ne broji se kao zatvorena.
- Mijenja samo kasne runde: u simulaciji nijednu do 30., a poslije 4 od 165. Trajanje partije je isto, polovica do 23. runde.

## 2026-12-25 - zapis partije do 38. runde
Partija 712202647, počela na 0.21.0, završila na 0.24.0: 37,8 min, 59.780 bodova, kraj u slaganju 38. runde. Pravila 0.24.0 vrijede
od 33. runde, pa nova partija od početka po njima još nije odigrana.
- **Isti ostatak, drukčiji ishod:** iz 30. runde ostalo je 51 polje, dobio je 18 blokova i preživio. Iz 37. opet 51, po novom je
  dobio 22 i izgubio. Blokovi su tada i padali brže (30,7 prema 25,1 polja u sekundi), pa nije sve do broja blokova.
- **Do 22. runde nije bilo opasnosti:** ostatak u prosjeku 2,1 polje do 11. runde i 0,9 od 12. do 22. To je prvih dvadesetak minuta.
  0.24.0 mijenja tek runde nakon 12., pa prvih desetak minuta ostaje isto.
- Dvaput stranica nije doznala verziju (21.-22. i 28.-29. runda), pa pojačanja u tim rundama u zapisu nemaju verziju. Drugi put se
  već sama osvježila, popravkom iz 0.23.3.

## 2026-12-25 - 0.24.0, broj blokova raste i nakon 12. runde
- Vatra: "I opet ne umirem jer igra previše oprašta u Tetris dijelu - premalo blokova padne." Zapis (30 rundi, 0.21.0-0.23.5): od 12.
  runde svaki put točno 22 bloka, a ostatak zida od 20. do 29. runde 0-9 polja, jednom 30. Smanjenje nakon loše runde se od 12.
  runde nije nijednom uključilo, pa nije krivo ono nego granica od 22 bloka, uvedena da slaganje bude lakše.
- **Granica od 22 bloka od 13. runde raste za jedan po rundi** (`quotaFrom`, `quotaPerRound`), pa ih je u 20. rundi 30.
- **Ostatak i novi blokovi zajedno smiju ispuniti sve ispod crte** (`maxWallLate` 126 → 140, i dalje polje po rundi: 122 u 20., 140 u
  38.). Od 20. runde to je granica koja stvarno odlučuje, pa je zid svaki put gotovo do crte.
- **Partija je kraća:** polovica završi do 23. runde, prije do 40.; najdulja 28 (`tools/vatra.js`, 30 partija). Uz pola bloka po
  rundi bila bi do 27. Uzeo sam jače jer ovo prijavljuje drugi put.
- Partija u tijeku nastavi s 22 i raste za jedan ili dva po rundi, dok ne dostigne novu granicu.

## 2026-12-25 - 0.23.5, Tri lopte na isteku vremena i izgled lopte s pojačanjem
- Vatra: "Pokupio sam 3ball taman kad je vrijeme isteklo - u idućoj rundi ga nisam imao." U zapisu je to 26. runda: uhvaćene su
  kad je vrijeme već isteklo i lopta već pala, pa je po starim pravilima dobio dvije lopte umjesto tri. Zašto nije vidio ni drugu, ne
  znam; dvije lopte su se na početku runde u 30 % slučajeva gotovo preklapale.
- **Koliko je lopti u igri kad vrijeme istekne, toliko ih je u idućoj rundi,** i ako u zadnjem letu padnu. Dotad su se brojale samo
  one koje su pogodile blok ili reket, pa je u probi 42 % Tri lopte uhvaćenih netom prije isteka propalo. Uhvaćene nakon isteka dodaju dvije.
- **Više lopti na početku runde raspoređeno je po reketu,** da se vide i ne lete zajedno.
- **Tri lopte uhvaćene dok lopta pada mimo reketa kreću s reketa.** Dotad su nastajale uz loptu koja pada i pale s njom.
- **Lopta s Probojem je plava, a s Bombom žuta s prstenom koji pulsira i iskrama** (Vatra: "neka lopta bude plavija", "neka se jače
  ističe kad je Bomb"). Uz oboje je plava s prstenom.
- Trajanje partije je ostalo isto: polovica do 38. runde (`tools/vatra.js`, 50 partija).

## 2026-12-25 - 0.23.4, magnet i nakon isteka vremena
- Vatra: "Kad je Last shot, a ja umro i pada samo power up, taj power up ne poleti na mene." **Pojačanja u zadnjem letu polete na
  reket čim nijedna lopta više nije u zraku,** svejedno je li pala, pogodila blok ili stoji na reketu. Dok koja lopta još leti,
  padaju ravno i mogu se propustiti. Time ne vrijedi pravilo iz 0.23.0 da nakon isteka uvijek padaju ravno.
- Trajanje partije se nije promijenilo: polovica do 39. runde, prije 40. (`tools/vatra.js`, 50 partija).

## 2026-12-25 - 0.23.3, ritam slaganja i osvježavanje stranice
- Vatra: "Nije usklađeno. Sad je tetris prespor." Slušao je 0.23.1 (slaganje 150, razbijanje 200), jer mu se 0.23.2 nije učitala.
- **Zajednički tempo u 21. rundi je 175:** 200 mu je bilo prebrzo, 150 presporo. Dalje raste po jedan po rundi do 200 u 46. rundi.
- **Bubanj u slaganju udara na svaki udarac, kao i u razbijanju.** Do 20. runde udarao je na svaki drugi, pa je i uz isti tempo
  zvučao upola sporije.
- **Stranica koja pri učitavanju nije doznala svoju verziju nikad se više nije sama osvježila.** Sad se osvježi kad se prozor vrati u
  prvi plan. Zašto joj verzija nije stigla, ne znam: u 12 probnih učitavanja nije se ponovilo.

## 2026-12-25 - 0.23.2, isti tempo u slaganju i razbijanju
- Vatra: "Beat bi trebao biti iste brzine u obje igre." **Oba dijela iste runde sviraju istim tempom:** 82 udarca u minuti u prvoj
  rundi, 150 u 21., pa po jedan više do 180 u 51. Time ne vrijedi ni sporije razbijanje iz 0.21.1 ni brže iz 0.23.1.
- Početnih 82 je između dotadašnjih 88 (slaganje) i 78 (razbijanje).

## 2026-12-25 - 0.23.1, mirnija glazba slaganja u kasnim rundama
- Vatra: "Mjuza je na rundi 21 prebrza na tetrisu." **Slaganje u 21. rundi ima 150 udaraca u minuti umjesto 200,** pa dalje raste
  po jedan po rundi do 180 u 51. rundi. 150 je tempo koji je od 0.16.0 do 0.20.0 svirao od 30. runde, a nije mu smetao.
- **Razbijanje je ostalo isto** (200 od 21. runde), jer je spomenuo samo slaganje. Od 8. runde je zato brže od slaganja.

## 2026-12-25 - 0.23.0, magnet nakon očišćene ploče i Tri lopte s reketa
- **Nakon očišćene ploče pojačanja sve brže polete na reket,** gdje god on bio, i sva se uhvate (Vatra: "neka pohitaju prema meni -
  kao magnetom povučeni"). Ostavljaju trag u svojoj boji. Nakon isteka vremena i dalje padaju ravno i treba ih uhvatiti.
- **Nastavak bez odbrojavanja i kad je ploča upravo očišćena** (Vatra). Isto vrijedi dok se ploča okreće, u oba smjera: tada se
  ionako nema čime upravljati. Odbrojavanje ostaje u slaganju, dok lopta leti i dok pojačanje pada.
- **Tri lopte dok lopta stoji na reketu:** dvije nove krenu prema gore, svaka u svom nasumičnom smjeru (Vatra). Dotad su uvijek išle
  pod ista dva kuta. Kad lopta leti, nove se i dalje odvoje od nje lijevo i desno.
- **Partija je opet nešto dulja:** polovica završi do 40. runde, prema 34. u 0.22.0 i 33. prije nje (`tools/vatra.js`, 50 partija).
  Najdulja je 51. Težina nije dirana, čeka se Vatrin zapis.

## 2026-12-25 - 0.22.0, zadnji let i prijenos pojačanja
Vatra: "Da, uvedi da zadnji let vrijedi. I uvedi da se pokupljeni powerupovi prenose na iduću rundu. I da ako runda završi dok
padaju, da je isto zadnji let. Uključujući 'More time', ako napravim clear."
- **Kad sat dođe na nulu, svaka lopta u zraku dovrši let:** do prvog bloka od kojeg se odbije, do reketa ili do dna. Sat stoji, a lopta
  koja tad padne ne kažnjava i ne odnosi pojačanja. Pitao je za ubrzavanje praznog kraja; predložio sam ovo jer i ubrzano prazno ostaje prazno.
- **Pojačanja koja padaju čekaju se i nakon isteka i nakon očišćene ploče.** Dotad su nestajala.
- **Prenosi se sve nepotrošeno:** ostatak dugog reketa, redovi Proboja, ljepljivi hvatovi, bombe i lopte koje nisu pale. Gubitak zadnje
  lopte usred runde i dalje briše učinke.
- **Još vremena prelazi samo ako je ploča očišćena prije nego se potrošilo,** i to onoliko koliko ga je ostalo. Uhvaćeno u zadnjem
  letu vrijedi cijelih 5 s.
- **Munja uhvaćena kad zida više nema** čeka prvo ispucavanje u idućoj rundi. Moj dodatak, inače bi ulov bio bez učinka.
- **Trajanje partije:** polovica završi do 34. runde (prije 33.), ali dobre partije traju dulje: tri četvrtine do 43. umjesto 39., najdulja
  66 umjesto 50 (`tools/vatra.js`, 50 partija). Težina zato nije dirana.
- **Bez odbrojavanja kad lopta čeka na reketu** i ništa ne pada (Vatra: "stvari već stoje").
- Zadnji blok u slaganju piše "Zadnji blok" / "Last block" umjesto broja (Vatra).

## 2026-12-25 - 0.21.1, sporija glazba na početku i nasumičan smjer lopte
Vatra: "Mjuza u početku treba biti sporija. Sad je prebrza - pogotovo na arkanoidu." i "neka arkanoid starta s random
smjerom lopte - ne uvijek isti."
- **Prva runda je 88 udaraca u slaganju i 78 u razbijanju** (oboje je bilo 104). Peta je 97 i 87 umjesto 123, deseta 119 i 112
  umjesto 147. Raste sve jače i u 21. rundi je na 200, kao i dosad.
- **Šejker u razbijanju do 10. runde svira upola rjeđe,** jer razbijanje zvuči brže i na istom tempu.
- **Lopta kreće lijevo ili desno, 9 do 43 stupnja od okomice.** Vrijedi za svako ispucavanje, i nakon izgubljene lopte. Dotad je
  uvijek išla desno pod 22. Točkice i mjesto na reketu pokazuju smjer prije ispucavanja. Trajanje partije isto (`tools/vatra.js`).

## 2026-12-25 - 0.21.0, partija završi kad više ne stigneš
Vatra: "Treba još malo tweakati jer sam sad umro kad mi je dopizdilo, a ne kad nisam više uspio."
- **Zapis te partije:** 71 runda, 76 minuta, 120.760 bodova. Od 63. do 71. runde na punoj brzini ostajalo je 1-35 polja, a nakon
  prijašnjih 40 i više uvijek se izvukao. Brzina ga nije srušila: na bržoj lopti gubi 8 umjesto 4 lopte po rundi, ali i više sruši.
- **Puna brzina dolazi oko 21. runde umjesto 61.** Blok po rundi dobiva 0,8 polja/s umjesto 0,28, i dalje bez granice, a
  lopta 1 umjesto 0,7 pa je na 30 u 21. rundi. Glazba je na 200 udaraca u istoj rundi.
- **Loša runda s vremenom postaje opasna.** Granica ostatka i novih blokova do 10. runde je 112 polja kao dosad, a zatim raste za
  polje po rundi do 126 (`wallFrom`, `maxWallLate`). Kasni kraj tako dolazi iz lošeg razbijanja, ne iz umora.
- **Mjereno botom namještenim na njegov zapis** (`tools/vatra.js`): po 0.20.1 polovica partija traje dulje od 94 runde, sad
  je polovica gotova do 33., a devet od deset između 22. i 46. (120 partija, sve su završile, nijedna prije 15.). U 74 % je
  prije kraja ostalo 25 ili više polja. Na punoj brzini bot razbija nešto bolje od Vatre, pa on može završiti i ranije.
- **Cilj od tridesetak rundi je moj izbor,** Vatra trajanje nije zadao.
- Stari rekord (120.760 bodova) skupljen je po sporijim pravilima i više nije dostižan. Pitanje Vatri: popis ispočetka?

## 2026-12-22 - 0.20.1, glazba ubrzava do 61. runde, zapis duge partije
Vatra: "Da, neka i glazba nastavi ubrzavati. I napokon umro."
- **Tempo raste istim korakom i nakon 30. runde** (1,6 udarca po rundi), do 200 u 61. rundi. Tu staje, gotovo kad i lopta.
  Na 200 je oko 1 dB glasnija nego na 150, a udarci se i dalje odvajaju od pozadine (mjereno, Claude je ne čuje).
- **Od 0.20.0 partija ima kraj:** Vatra je umro prvu večer nakon ubrzanja, a dotad je partija trajala 62 runde.
- **Kraj te partije nije odmah stigao u zapis.** `keepalive` slanje preglednik drži najviše 64 KB odjednom, dok se odgovor ne
  pročita, a odgovor se nije čitao. Zapis od 62 runde ima 38 KB, pa je nakon prvog svako iduće slanje bilo odbijeno. Sad se odgovor čita,
  a odbijeno šalje ponovno bez `keepalive`. Neposlano čeka u pregledniku i ode kad se stranica idući put učita.

## 2026-12-22 - 0.20.0, blokovi i lopta ubrzavaju i nakon 30. runde
Vatra: "Da, uvedi ubrzavanje nakon 30. runde. I odmah ga skaliraj tako da meni ide full brzo i blokovi i lopta."
- **Blokovi: maknuta je granica, tempo ostaje isti** (0,28 po rundi). U 62. rundi, gdje je Vatra, padaju 18,2 polja/s umjesto
  9, dakle dvostruko brže. Predložio sam upola blaže; htio je punu brzinu odmah.
- **Lopta: od 30. do 60. runde s 20 na 30 polja/s**, uz ubrzanje unutar runde do 37,5. Granica
  od 30 je moj izbor, nije ugađana na Vatri; dalje ubrzavaju samo blokovi (`ballLateFrom`, `ballLatePerRound`, `ballMax`).
- **Partija sad ima kraj, a jedna loša runda još nije kraj.** Bot s ljudskom zadrškom (0,25 s da odluči, 0,09 s po pritisku) od 62.
  runde: po starom je 16 od 20 partija preživjelo još 30 rundi, sad nijedna, a u prosjeku izdrži desetak. Zid od 18 blokova
  na ostatku od 40 polja završi partiju u 16 od 60 slučajeva (prije 3), a na praznoj ploči u 2 od 60 (prije nijedan).
- **Brža lopta sama ne otežava:** isti bot izgubi 2,1 loptu po rundi umjesto 0,8, ali ostavi 5 polja umjesto 11. Vatra gubi više
  lopti od bota, pa kod njega može ispasti drukčije; gledati u zapisu.
- Glazba je u ovoj verziji ostala na najviše 150 udaraca; prati od 0.20.1.

## 2026-12-22 - zapis do 62. runde: partija se sama izvlači
Ista partija i dalje traje: 62 runde, 65 minuta, 110.480 bodova (0.12.0 do 0.19.2).
- **Nakon 30. runde šest puta je ostalo 40 i više polja** (runde 36, 43, 44, 55, 56, 58) i svaki put se izvukao. Prije
  pravila o 112 polja takva su ostatka bila tri (43, 51 i 41 polje), a dva su završila partiju.
- **Slaganje traje jednako** u rundama 31-42 i 43-62 (37-38 s), pa brzina padanja sama ne donosi kraj, kako se nadalo u 0.12.0.
- **Pojačanja (30-40 hvatanja po vrsti u ovoj partiji):** Proboj je najjači, ostala se međusobno ne razlikuju izvan šuma.
- Odluka: ubrzavanje i nakon 30. runde (0.20.0).

## 2026-12-22 - 0.19.1, zvuk, glazba i jezik bez riječi
Vatra: "Poboljšaj kako izgleda Sound i Music on/off te izbor jezika. Trenutno je zbunjujuće. Idemo to napraviti univerzalnije."
- **Zvučnik i nota umjesto natpisa.** Uključeno je svijetlo, isključeno tamnije i precrtano. "Zvukovi uključeni" se moglo
  čitati i kao stanje i kao ono što gumb radi.
- **Jezik je HR / EN, a odabrani je podcrtan.** Prije je pisao samo drugi jezik, pa se nije vidjelo da je to izbor.

## 2026-12-22 - 0.19.0, pojačanje ne ovisi o obliku bloka
Vatra: "Mislim da bi powerupovi trebali biti nasumično u različitim tetromino. Trenutno su uvijek isti u istima."
- **Bilo koji blok može nositi bilo koje pojačanje.** Nasumično se bira i koja dva od sedam blokova ga nose i koje je. Svako
  se i dalje pojavljuje podjednako često.
- **Pojačanje koje padne je u boji bloka iz kojeg je ispalo** (od 0.19.2). Vatra: "Zar nema više smisla da je boja powerupa
  ista kao blok koji ga je ispustio?" Boja tako uvijek znači blok, a vrstu govori samo znak. U 0.19.0 je svaka vrsta imala
  svoju boju, pa je ista boja značila dvije stvari. Natpis i iskre kod hvatanja prate boju bloka.
- **Pod Kako se igra su pojačanja boje drva,** da ne izgleda kao da boja nešto govori.
- Učinak ima stalnu boju (narančast dugi reket, tirkizni trag Proboja), jer po njoj vidiš što je trenutno uključeno.
- **Težina je ista:** bot (vještina 0,8, po 80 partija) očisti 10,4 % rundi prema 10,7 %, i uhvati 1,73 pojačanja po rundi
  prema 1,74.
- Partija koja traje zadrži pojačanja koja su već na blokovima; miješaju se tek novi blokovi.

## 2026-12-22 - 0.18.1, vrijeme dugog reketa
Vatra: "I odbrojavanje vremena koliko traje long paddle ne izgleda dovoljno dobro - lajna se jedva vidi."
- **Cijeli reket je narančast,** a boja se povlači prema sredini kako vrijeme istječe. Zadnje 3 sekunde trepće, jer se reket
  tada skrati. Prije je to bila tanka narančasta crta na svijetlom drvu.

## 2026-12-22 - 0.18.0, glazbeni prijelaz dok se ploča okreće
Vatra: "Prijelaz iz jednog u drugi mod treba imati bolji prijelaz mjuze. Možda neki efekt."
- **Prije je glazba utihnula,** a novi dio ušao na prvi udarac nakon 0,8 s, često usred takta i mimo udarca ploče. U
  okretu prema razbijanju bilo je oko 9 dB tiše nego u igri (izmjereno u 12. rundi).
- **Prema razbijanju napetost raste:** stara glazba gubi basove i ubrzava, marimba i bubnjevi se penju, a na slijetanju
  udari činela.
- **Prema slaganju popušta:** glazba se zaustavi kao gramofonska ploča, pa se marimba spusti u novi dio.
- **Novi dio krene točno kad ploča sjedne,** od početka fraze od 8 taktova. Trajanje okreta je ostalo isto.

## 2026-12-22 - 0.17.0, bot u izborniku igra kao čovjek
Vatra: "Doradi bota koji igra u main menu da nije nepogrešiv i da sticky ne pušta odmah."
- **Bot promaši 4-5 % lopti,** oko 0,65 po rundi (prije 4 od gotovo 10.000). Vatra ih gubi 1,1 po rundi. Greške dolaze iz
  kašnjenja i krive procjene, a reket ima ubrzanje, pa ne stoji stalno točno ispod lopte. Brojke su `HUMAN` u `bot.js`.
- **Loptu na reketu drži oko sekunde** (medijan je bio 0,15 s) i prvo je odnese tamo odakle ima što pogoditi.
- **Skuplja pojačanja** (0.17.1). Vatra: "I bot ignorira skupljanje powerupova. To bi trebao raditi." Hvata ih 73 % umjesto
  37 %, a Vatra 61 %. Lopta mu je važnija: po pojačanje ide samo ako procijeni da se stigne vratiti, i ponekad se prevari.
- **Bot za mjerenje je ostao isti,** da se nova mjerenja mogu uspoređivati sa starima.

## 2026-12-22 - 0.16.0, glazba, novi zvukovi i drvo
Vatra: "Ritmična je najbolja. Samo treba uskladiti zvukove, muziku i izgled.", pa nakon probe: "Mjuza i tempo su dobri. I novi
dizajn (kad fiksaš). Može u main game."
- **Glazba je Ritmična** (marimba, drvo, bubnjevi). Mirnu je odbio, a Arkadna mu je bila dobra samo za igru, ne i za izbornik.
- **Tempo prati rundu:** 104 udarca u minuti u prvoj, 150 od tridesete, kad i blokovi prestanu ubrzavati. Za svaku rundu se
  pjesma iznova izračuna brže, pa visina tonova ostaje ista. Od 10. i 20. runde ulazi još instrumenata.
- **Zvukovi igre su na istim instrumentima** i u istoj ljestvici kao glazba (C-dur pentatonika), a glasnoća svakog je
  izmjerena prema starom. Srce kod crte kuca na udarac glazbe.
- **Blokovi su obojeno drvo,** raspadaju se u iverje; okvir i reket su drveni. Pozadina ostaje crna.
- **Osovina se ne crta** (od 0.16.2). Prvo je bila par pločica koje su izgledale kao zalutali blokovi, pa balvan koji je Vatra
  sam predložio i nakon isprobavanja odbio: "Sad taj log izgleda weird dok stoji. [...] Ma zapravo, makni ga skroz."
- **Popravljen unutarnji kut bloka** (Vatra: "Imaš bug u crtanju blokova."): razmak i sjena nisu se sastajali, pa je na kutu
  virila stepenica. Ista greška bila je i u starom izgledu i na obrisu mjesta pada. Usput: znak pojačanja je imao tamnije
  mrlje gdje mu se potezi preklapaju, a godovi male petlje.
- **Glazba i zvukovi imaju odvojene prekidače.**

## 2026-12-22 - 0.15.0, puls crte i krhotine na logu
- **Crta kuca kad je zid blizu nje,** uz tihi otkucaj srca (Vatra: "Može, dodaj."). Počinje na 4 reda do crte, a na zadnjem
  je najbrže i najjače. Broji se položeni zid, ne blok koji pada, i samo u slaganju. Brojke su `BEATS` u `app.js`.
- Prag je izabran mjerenjem na botu: od 12. runde 4 reda ili manje do crte ima 28 % položenih blokova, do 5. runde 6 %.
  S pragom od 6 redova to bi bila polovica blokova i kucanje bi postalo pozadina.
- **Krhotine su ipak na logu:** Vatra ih je prvo odbio jer je mislio da blokovi otpadaju kao prije, pa vidio da se u igri
  raspadaju na sitne dijelove. Oblik je isti kao u igri, a boje su od slova A i K koja lopta pogađa.
- **Ikona BIBI ima boje početnih slova s loga** (Vatra: gornji BI nije odgovarao).

## 2026-12-22 - 0.14.0, ime, logo, izbornik, rekordi i odbrojavanje
Vatra: "idemo polish igru: novo ime, logo, main menu, highscore, način prikaza powerupa u nadolazećim blokovima".
- **Ime je Build It - Break It** (Vatrin prijedlog). Provjereno 22.12.2026. pretragom Steama, itcha, App Storea i
  Google Playa: nema igre s tim imenom. Registar žigova nije provjeren. Najsličnije je "Stack it & Break it" na itchu (2023.,
  mala igra s natjecanja), slično i po ideji. Repo i folder ostaju `tetris-arkanoid`.
- **BIBI je samo ikona, ne ime:** to ime drže dječje igre (Bibi.Pet, Bibi Blocksberg), a i Netanyahuov je nadimak.
- **Logo su slova u blokovima iz igre.** Lopta na njemu ima isti trag kao u igri; krhotine oko lopte Vatra je odbio
  (vraćene u 0.15.0).
- **Pojačanje u blokovima koji slijede: samo tamni znak, bez naziva.** Vatra: "prikaz powerupa u bloku je dobar. Naziv ispod
  mi je čudan." Znak na svijetlom polju je odbio: "Ne, ružno je." Naziv se vidi kad se pojačanje uhvati i pod Kako se igra.
- **Rekordi su popis deset najboljih partija na uređaju,** a partija koja traje je na njemu istaknuta i kad je niže
  (Vatra: "da i trenutna runda bude vidljiva na high score"). Na popis ide i partija prekinuta Novom partijom.
  Vatrine starije partije prepisane su iz `runs/partije.jsonl`.
- **Nastavi odbrojava 3 sekunde,** a u razbijanju tada pokazuje i kamo ide svaka lopta (Vatra). Reket se za to vrijeme
  smije namjestiti: na prvi korak ionako skoči tamo gdje je miš.
- **U pozadini početnog izbornika igra bot,** a pauza ploču skriva, da stanka ne služi za razmišljanje o slaganju.
- **Nova partija usred partije pita još jednom,** jer stoji tik ispod Nastavi. Moj dodatak.
- Predloženo, nije ugrađeno: bolji kraj partije, glazba, upute unutar prve partije.

## 2026-12-22 - osjećaj ruba smrti ostaje, brojke se ne diraju
Vatra: "u tetris dijelu stalno imam osjećaj da sam na rubu smrti pa se u arkanoid dijelu žurim uništiti što više
toga - i to je dobro."
- **To je ono što igra treba čuvati:** strah u slaganju daje razlog za žurbu u razbijanju. Promjena koja slaganje
  učini opuštenim ili ostatak zida nevažnim kvari igru, i kad je po brojkama uravnotežena.
- **Zapis (31 runda, partija još traje, od 10. runde na 0.13.0):** najbliže kraju bio je u 23. rundi, kad je od 112
  polja ostalo 43. S punih 22 bloka idući bi zid imao 131 od 140 polja; pravilo iz 0.12.0 dalo ih je 17, pa 111. Taj je zid
  očistio cijeli.
- **Od 0.13.0 ne hvata više pojačanja nego prije:** 4,0 po rundi na zidu od 80 polja naviše, prema 4,4 u 0.8.0.
- **Od 30. runde igra više ne postaje teža:** blokova je najviše od 13. runde, lopta je najbrža od 16., a blok od 30.
  Je li partija bez kraja, još se ne zna. Ako bude, prvo pustiti da padanje ubrzava i dalje (granica 9 u `gravity`).

## 2026-12-22 - 0.13.0, pojačanje je u jednom polju
Vatra: "Umjesto da powerup stalno 'bježi' u preostale nerazbijene blokove jednog tetromino, neka ostaje u tom
bloku u kojem se pojavio, pa da ga dobijem makar razbio samo njega."
- **Znak ostaje na polju na kojem je bio dok je blok padao**, i pojačanje ispadne čim se to polje razbije, ma
  koliko od bloka još stajalo. Prije je pripadalo cijelom bloku, pa se znak nakon svakog pogotka selio dalje.
- **Pojačanja je malo više i dolaze ranije:** bot ih uhvati 1,4-1,8 po rundi umjesto 1,2-1,7, a na kraju runde
  ostane prosječno 27 polja umjesto 30 (24 partije po vještini). Omjer dva od sedam zato nije mijenjan.
- Partija započeta u staroj verziji nastavlja se: znak ostaje ondje gdje se zadnji put vidio.

## 2026-12-22 - 0.12.0, manje blokova nakon loše runde
- **Ostatak zida i novi blokovi zajedno najviše 112 od 140 polja ispod crte** (`CFG.maxWall`), a najmanje 4 bloka.
  Kvota ispod toga raste dalje, pa se nakon dobre runde vrati puni broj.
- **Zašto.** Obje partije koje je Vatra odigrao do kraja izgubljene su već na razbijanju: ostalo je 51 polje pa je
  s 22 bloka trebao stati u 139 od 140, odnosno 41 polje pa u 121. Najpuniji zid koji je preživio imao je 123.
- **Rizik: partija bi mogla ostati bez kraja.** Bot s ovom granicom izdrži do 40. runde u 77 od 80 partija (prije u 2),
  ali on blokove spušta odmah pa mu brzina padanja ne smeta. Vatri bi kraj trebala donijeti brzina. Ako ne donese,
  podići granicu: sa 126 bot opet gubi (do 40. runde stigne 19 od 80), a najgori zid i dalje nije nemoguć.
- Iz istog zapisa: u 5 od 10 rundi ostalo je samo 1-2 polja. Koliko dugo lovi zadnje polje, zapis ne bilježi.

## 2026-12-22 - 0.11.0, lopta ubrzava iz runde u rundu
Vatra: "Tetris nastavlja brzinu iz levela u level. Arkanoid mi se čini da ne. Da lopta uvijek kreće sporo."
- Imao je pravo: lopta je po rundi dobivala samo 0,35 polja/s, a ubrzanje unutar runde (2 % po odbijanju) brisalo
  se na početku iduće, pa je svaka krenula sporije nego što je prethodna završila.
- **Sad po rundi dobiva 0,7 polja/s** (10 u prvoj, 16,3 u desetoj, najviše 20), a unutar runde 1 % po odbijanju,
  najviše 25 %. Brojke su u `CFG` (`ballStart`, `ballPerRound`, `ballTop`, `ballPerHit`, `ballHitTop`).
- **Brža lopta nije sama po sebi teža:** u istih 25 s više sruši. Bot, koji loptu gotovo nikad ne promaši,
  s njom dođe dalje (runda 16 umjesto 13). Vatri je teža samo koliko je promaši, a to pokazuje njegov zapis.
- Stanje prije promjene: partija od 0.8.0 završila je na slaganju u 19. rundi, nakon što je iz 18. ostalo 51 polje.

## 2026-12-22 - 0.10.0, zid se razleti pa tresne natrag
Vatra: "Efekt povlačenja retka gore mora biti zanimljiviji. Raniji efekt kad su blokovi padali dolje je bio
baš fun sam po sebi."
- **Pravila se ne mijenjaju, ovo je samo prikaz.** Zid je u pravilima već na novom mjestu; slika za njim
  kasni najviše 0,8 s.
- **Uzeto je ono što je pad činilo zabavnim: svaki blok za sebe, težina i udarac.** Eksplozija gurne blokove
  dolje valom od mjesta pogotka, oni se nagnu, pa "padnu" gore i tresnu jedan za drugim: bljesak, mrvice koje
  padaju, trzaj ploče i sve viši udarci.
- Stariji prikaz (cijeli zid jednako klizne za red) bio je uredan, ali bez težine.

## 2026-12-21 - 0.9.0, ništa više ne pada
Vatra: "Trenutno i dalje pada ako ostane neki blok nespojen s ostatkom. Bolje da taj blok 'pada' nazad gore."
- **Odvojeni komad se digne prema stropu** u cjelini, dok na nešto ne naleti, i ostane ondje. Vrijedi za
  svako razbijanje, ne samo za red s fitiljem. Zid se zato čisti samo loptom i pojačanjima.
- **Red koji se tako popuni dobije fitilj**, kao pri slaganju. Odvojeni red s fitiljem svoj fitilj zadrži.
- **Bodovi za pad su ukinuti** jer pada više nema.
- Lopta na koju se komad digne ostane ispod njega i krene dolje. U 3 milijuna koraka bota nijednom nije
  završila u bloku.
- Botu je težina ostala ista kao u 0.8.0, jer je i tada padalo samo 2 % polja.

## 2026-12-21 - 0.8.0, zid se zatvori umjesto da padne
Vatra: "Dosta je lagano" pa "ako utjeram loptu do retka s fitiljem, sve ostalo padne".
- **Red s fitiljem pukne cijeli, a sve ispod njega ode jedan red prema stropu**, kao kad u Tetrisu
  nestane red. Pada samo ono što ni nakon pomaka nema oslonca (kod bota 2 % polja, prije 19 %; do 0.9.0).
- **Zašto baš to.** U 0.7.0 mu je igra s rundama postajala lakša: runde 1-6 očistio 3 od 6, runde 7-12 sve,
  prosječno za 10 s. Pad je odnosio samo petinu polja, ali baš raštrkana, koja se inače gađaju jedno po jedno.
- Botu jak zid bez roka traje 47 s umjesto 24 s. Vrijeme nije dirano (25 s), podešava se po Vatrinim partijama.
- **Isprobano i nije uvedeno:** ništa ne pada pa ostatak visi u zraku (35 s); fitilj digne samo 5 polja
  (bot ne očisti ni za 90 s).
- **Vatra odbio: razine težine** (Lagano, Normalno, Teško). Traži uzrok u pravilu, ne u brojkama.
- Lopta u šupljini zida ide sa zidom. U 5 milijuna koraka bota nijednom nije završila u bloku.

## 2026-12-21 - 0.7.0, najviše 22 bloka i 25 sekundi
Vatra na prijedlog iz njegova zapisa (0.6.1 ispod): "Da, napravi to".
- **`maxQuota` 30 → 22, `breakTime` 40 → 25.** Cilj: slaganje lakše, razbijanje teže, i da ostatak zida
  ponekad stvarno dočeka iduću rundu. S 25 s ne bi stigao očistiti 4 od svojih 14 rundi.
- **Samo zajedno.** Bot (vještina 0,9): prije očisti 73 % rundi i stigne do 24. runde (medijan), sada 51 %
  i 25. runda. S 25 s, a i dalje 30 blokova, stane na 15. rundi.
- Slabijem igraču je teže nego prije (bot 0,6: 12. runda umjesto 15.).
- Runda započeta s više od 22 bloka skrati se pri učitavanju (`upgrade`).

## 2026-12-21 - 0.6.1, zapis partije stiže dok partija traje
Vatra: "Pogledaj sad zapise, dosta sam igrao." Zapis je bio prazan jer se slao tek na kraju partije.
- **Šalje se nakon svake runde i svake pauze.** Ista partija ima više redaka, vrijedi zadnji.
- **Prvi podaci o Vatrinom igranju** (jedna partija od 0.4.0 do 0.6.0, 14 rundi, još traje): zid očišćen
  u 14 od 14 rundi, prosječno za 22 s od 40. Botovih 54-60 % za njega ne vrijedi. Slaganje traje 33 s.
- **Puna su mu bila 84 od 115 mogućih redova.** Fitilj digne cijeli red jednim pogotkom, pa što bolje
  složi, to lakše razbije. Pravilo da ostatak zida čeka iduću rundu još mu se nije dogodilo.
- **Od runde 12 zid ima 120 polja, dakle najmanje 12 redova, a crta je na 14.** Zato je Tetris težak.
- Uhvaćena pojačanja: 1,1 po rundi do 8. runde, 4,8 od 9. runde (0.6.0, ali i gotovo dvostruko veći zid).

## 2026-12-21 - 0.6.0, pojačanje pada i kad blok padne
Vatra: "Nekad mi ne padne power up, a očekujem da hoće."
- **Označeni blok uvijek ispusti pojačanje kad ga više nema**, bilo da ga je lopta razbila ili je pao
  jer je ostao bez oslonca. Prije je pojačanje davala samo lopta, pa je kod bota 38-43 % označenih
  blokova nestalo bez ičega. Znak na bloku je obećanje, a iznimku nije bilo moguće vidjeti.
- **Omjer ostaje dva od sedam.** Bot (vještina 0,6) uhvati 1,7 umjesto 1,0 po rundi, a cijeli zid očisti
  u 60 % rundi umjesto 58 %.
- **I dalje propada** ono što pada u trenutku kad runda završi.

## 2026-12-21 - 0.5.0, Proboj prolazi i kroz fitilj
Vatra: "Proboj opet ništa ne radi. Trebao bi proći kroz 4 bloka, uključujući 4 reda."
- **Svaki red se broji isto, s fitiljem ili bez njega.** Red s fitiljem pritom pukne cijeli. Od 0.2.0
  se lopta od fitilja odbijala, a u dobro složenom zidu fitilj ima gotovo svaki drugi red, pa se Proboj
  nije ni vidio. To je bio moj strah od prejakog pojačanja, ne nešto što je Vatra tražio.
- Snaga prema botu (polja srušena u 8 s više nego bez pojačanja, vještina 0,4 / 0,8): Proboj
  14,6 / 14,8, Bomba 13,9 / 11,1. Najjače je, ali se sad pojavljuje rjeđe (0.4.0).

## 2026-12-21 - 0.4.0, pojačanje samo na dijelu blokova
Vatra: "Tetris je puno teži od arkanoida. Možda previše powerupova. Nemoj da svaki blok ima powerup."
Igrao je verziju prije 0.3.0 (stranicu nije osvježio).
- **Od svakih sedam blokova dva nose pojačanje** (`CFG.giftsPerBag`), ostali su bez znaka. Oblik i dalje
  određuje koje je to pojačanje. Bot (vještina 0,6) uhvati 0,9 po rundi umjesto 3,9, a cijeli zid
  očisti u 54 % rundi umjesto 75 %.
- **Nuspojava:** više zida ostane za slaganje (4,8 polja umjesto 1,8), pa Tetris postane malo teži i
  partija nešto kraća (runda 16,5 umjesto 18,4).
- **Jača poluga postoji, nije uključena:** 30 s umjesto 40 s za razbijanje spusti čišćenje na 35 %, a
  partiju na 13,5 rundi. Bez ijednog pojačanja je 48 %.
- **Stranica se sama osvježi** na novu verziju kad joj se vratiš, ali ne usred igre (samo localhost).

## 2026-12-21 - 0.3.0, Proboj po redovima i zapis partija
- **Proboj probija najviše 4 reda, bez vremenskog roka.** Vatra: "Proboj je sad preslab jer te 4s
  prođu prije nego stigne do blokova. Radije neka probija max 4 reda." Redovi se troše zajednički
  za sve lopte, a Proboj čeka dok se ne potroši.
- **Red s fitiljem i dalje zaustavi loptu** i ne troši Proboj. Moj izbor: kad je 4 reda vrijedilo i za
  fitilje, bot je dobio 15-20 polja više nego bez dara, gotovo kao kad je Proboj bio prejak (18-19).
  Ovako je 11-16, a Bomba 9-13.
- **Lokalni zapis partija.** Vatra: "Mislio sam da imaš metrike da možeš iz njih zaključivati koji su
  powerups prejaki, koji preslabi, itd." Zapisuje se samo na njegovom PC-u.
- **Mjerilo snage je Još vremena, ne prosjek partije.** Darovi se hvataju kad ima najviše zida, pa bi
  prema prosjeku i dar koji ništa ne ruši izgledao jak.

## 2026-12-21 - 0.2.0, nakon prvog igranja
Vatra: "Igra je fun! Ali Munja i Proboj su prejaki."
- **Uzrok:** oba su dosezala redove s fitiljem uz strop, pa je padalo i sve ispod njih. Munja je u
  prosjeku odmah rušila 28-35 polja od 44-51 (bot, `tools/gifts.js`).
- **Munja pogađa samo donji rub zida**, i dalje četiri polja. Sad odmah ruši oko 11 polja.
- **Proboj staje na redu s fitiljem:** digne ga i odbije se. Donosi 11-12 polja više nego bez dara
  (prije 18-19), kao Bomba.
- **Odbačeno: kraći Proboj.** Sa 4 na 2 s učinak ostaje gotovo isti, jer sve riješi jedan prolaz.
- Trajanje partije bota ostalo je gotovo isto (9-12 min).

## 2026-12-21 - prva igriva verzija
- **Računalo i mobitel od prve verzije** (Vatra).
- **Ploča se okrene, zid ostane.** To je spoj dviju igara u jednu: isti blokovi su prvo tvoj zid,
  pa tvoja meta. Izmjenjivanje dviju odvojenih igara dalo bi dvije poznate igre, ne novu.
- **Pun red ne nestaje, nego dobije fitilj.** Dobro slaganje se tako isplati tek pri razbijanju:
  jedan pogodak digne cijeli red. (Do 0.8.0 je i sve što je o njemu visjelo palo.)
- **Pojačanje je u bloku** (od 0.4.0 samo u nekima). Blok koji loptom razbiješ do kraja ispusti svoje pojačanje, pa pri slaganju
  biraš i kamo ćeš ga staviti. (Do 0.6.0 ono što padne nije davalo pojačanje.)
- **Bez života.** Vatri se životi ne sviđaju. Izgubljena zadnja lopta nosi -100 bodova, bodovi smiju
  ispod nule, a više lopti izgubljenih zaredom je jedna kazna.
- **Rok je vrijeme (40 s, od 0.7.0 25 s), a kazna je ostatak zida** koji te čeka u idućoj rundi. Sat kreće tek
  kad ispucaš loptu.
- **Kraj je kad blok stane iznad crte** (14. red), ne na vrhu, da ispod uvijek ostane mjesta za loptu.
- **Miš vuče reket 1:1.** U starom Arkanoidu je Vatri miš bio "nekad brz, nekad spor".
- **Razmak ne pokreće novu partiju**, samo Enter ili gumb, jer se razmak lako stisne tik nakon kraja.
- **Tempo nije ugađan na Vatri.** Bot je mjerio 10-12 minuta po partiji i 18-36 s po razbijanju;
  to je polazište, ne dokaz da je dobro.
- **Radni naslov.** Tetris je tuđi zaštićeni naziv, pa prije bilo kakve objave treba vlastito ime.
- **Nije objavljeno** (repo je javan od 25.12.2026.), nema GitHub repoa ni rada bez mreže na mobitelu. O tome odlučuje Vatra.
