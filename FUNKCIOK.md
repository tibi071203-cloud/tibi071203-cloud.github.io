# Napi Hírek – új funkciók és használatuk

## Első lépés: szinkronizálás (egyszer kell, kb. 3 perc)
Az értesítéseket a GitHub küldi. Ahhoz, hogy a telefonon beállított **szűrők, csendes idő, kulcsszavak, árfolyam-riasztások és a figyelőlista** hassanak az értesítésekre, a telefonnak fel kell tudnia tölteni őket a repódba. Ehhez kell egy GitHub-kulcs:

1. Gépen nyisd meg: **github.com/settings/personal-access-tokens/new**
2. **Token name:** `Napi Hírek` · **Expiration:** a leghosszabb, amit enged
3. **Repository access:** *Only select repositories* → válaszd ki a `….github.io` repódat
4. **Permissions → Repository permissions → Contents:** *Read and write*
5. **Generate token** → másold ki (`github_pat_…` kezdetű)
6. Küldd át a telefonodra (pl. e-mailben), és az alkalmazásban: **☰ Több → ☁️ Szinkronizálás** → illeszd be → **Mentés és próba**

Ha azt írja ki, hogy „✓ Szinkronizálva”, kész. Innentől minden beállítás magától, titkosítva feltöltődik: a nyilvános repóban senki más nem tudja elolvasni.
Ha a kulcs lejár, készíts egy újat, és illeszd be ugyanide.

---

## A funkciók

| Hol találod | Mit tud | Mire figyelj |
|---|---|---|
| **☰ Több → 🔔 Értesítések és szűrők** | Ki- és bekapcsolhatod az új hírek és az összefoglaló értesítéseit, rovatonként (magyar politika, világ, magyar tőzsde, világtőzsde) és lapanként. | 1–5 percen belül hat. |
| ugyanitt: **🌙 Csendes idő** | A megadott órák között csak a kulcsszavas hírek és az árfolyam-riasztások jönnek. | Pl. 23:00–07:00. |
| **(magától)** Egy esemény, egy értesítés | Ha több lap ugyanarról ír, egy értesítés jön, pl. „Telex +2 (Index, HVG)”. 3 órán belül ugyanarról nem szól újra. | Nem kell beállítani. |
| **☰ Több → 🔑 Kulcsszavak** | Pl. `OTP`, `kamatdöntés`, `MNB`. Ha egy hír tartalmazza, 🔔 jelöléssel kiemelt értesítés jön, csendes időben és kikapcsolt rovatnál is. A Friss fülön kékkel kiemelve látszik. | Kis- és nagybetű, ékezet mindegy. Több szót vesszővel is beírhatsz. |
| **☰ Több → 🚨 Árfolyam-riasztás** | Válaszd ki az árfolyamot (pl. OTP, EUR/HUF, Bitcoin vagy a figyelőlistád elemét), majd: *fölé megy*, *alá esik* vagy *napi mozgás legalább X%*. | Percenként ellenőrzi. A „fölé/alá” újra jelez, ha az ár visszament, majd megint átlépi a határt. A napi mozgás naponta egyszer jelez. |
| **☰ Több → ⭐ Figyelőlista** | Bármilyen részvény, deviza vagy kripto a Yahoo Finance jelölésével: `TSLA`, `AAPL`, `NVDA`, `OPUS.BD`, `4IG.BD`, `RHM.DE`, `EURUSD=X`, `ETH-USD`… Az Árfolyamok fül tetején jelenik meg, és riasztás is állítható rá. | Az első adat 1–5 perc múlva érkezik. Jelölést a finance.yahoo.com keresőjében találsz. |
| **⚡ Friss → Lapok összehasonlítása** | Ha több lap is írt ugyanarról, egymás alatt látod, melyik lap milyen címmel hozta. | |
| **🔍 (fent)** Keresés | A friss hírekben (kb. az utolsó 1–2 nap), a mai összefoglalóban és az archívumban keres. | |
| **☆ csillag** a Friss fülön → **🔖 Mentett** | Elmentheted a hírt későbbre. | Csak ezen a telefonon tárolódik. |
| **☰ Több → 💱 Pénzváltó** | Forint, euró, dollár, font, frank és bitcoin között vált, élő középárfolyammal. | A bankok ennél rosszabb árfolyamon váltanak. |
| **☰ Több → 📅 Gazdasági naptár** | Fontos amerikai, európai, brit, kínai, japán és svájci események: kamatdöntések, infláció, munkaerőpiac. Budapesti idő szerint, a várt és az előző értékkel. | Félóránként frissül. A magyar (MNB) eseményeket a forrás nem tartalmazza. |
| **☰ Több → 🗂️ Archívum** | A korábbi összefoglalók (a régi Archívum gomb ide került). | |
| **☰ Több → 📲 Telepítés, értesítés be** | Az értesítések bekapcsolása és a PUSH_CONFIG szöveg (a régi Beállítások ide került). | |

Új az árfolyamoknál: **GBP/HUF** és **CHF/HUF** is.

---

## Újabb funkciók (2. kör)

| Hol találod | Mit tud | Mire figyelj |
|---|---|---|
| **☰ Több → 💼 Portfólióm** | Add meg, miből mennyi van (pl. 50 OTP, 1000 EUR, 0,1 Bitcoin, figyelőlistás részvények), opcionálisan a vételárral. Mutatja az értékét forintban, a mai és az összes nyereséget/veszteséget. Az **Árfolyamok** fül tetején zöld kártyán is látszik. | Csak ezen a telefonon tárolódik. Ami nincs a listában, előbb tedd fel a ⭐ Figyelőlistára. |
| **Árfolyamok → koppints egy kártyára** | Részletes grafikon: 1 nap / 1 hét / 1 hónap / 1 év / 5 év. Ujjal végighúzva látod az árat az adott időpontban. | Az 1 napos és 1 hetes grafikon 10 percenként, a hosszabbak 6 óránként frissülnek. Új figyelőlistás elemnél pár perc, mire megjelenik. |
| **☰ Több → 🇭🇺 Gazdasági mutatók** | Infláció (éves), 3 hónapos bankközi kamat (BUBOR), 10 éves állampapír-hozam, munkanélküliség, mini grafikonnal, valamint az euró és a dollár árfolyama. | Havi adatok (OECD/Eurostat), 1–2 hónapos késéssel jelennek meg. Az MNB alapkamatát a forrás nem közli; a BUBOR jellemzően annak közelében mozog. |
| **☰ Több → 🗳️ Közvélemény-kutatások** | A pártok támogatottsága grafikonon és táblázatban, intézetenként, a nyilvánosan közzétett felmérések alapján (Wikipédia-összesítés). | Az intézetek eredményei eltérhetnek egymástól; az alkalmazás nem átlagol és nem kommentál. |
| **☰ Több → 🏛️ Parlament** | Az Országgyűlésről, törvényjavaslatokról és szavazásokról szóló friss hírek. | A hivatalos napirend a parlament.hu oldalon van; ez a lista a lapok híreiből válogat. |
| **Hírek → 🔊 Felolvasás** | A telefon hangosan felolvassa az összefoglalót. Még egy koppintás: leállítás. | Ha nincs magyar hang, a telefon Beállítások → Szövegfelolvasás (Google szövegfelolvasó) menüjében telepíthető. |
| **Hírek → 📅 Heti összefoglaló** | Vasárnap este a hét legfontosabb eseményei, értesítéssel. A Hírek oldalon 4 napig kártyán látszik, utána az Archívumban. | Claude-kulccsal valódi összefoglaló; kulcs nélkül a hét napi összefoglalóiból válogat. |
| **📤 gomb** | Megosztás: egy hír (Friss fül) vagy az egész összefoglaló (Hírek fül) elküldése Messengeren, Viberen, e-mailben stb. | |
| **☰ Több → 🔤 Megjelenés** | Téma (automatikus / világos / sötét) és betűméret (kicsi – nagyon nagy). | Csak ezen a telefonon. |
| **☰ Több → 🧠 Napi kvíz** | Claude-kulccsal este 5 kérdés a nap híreiből, magyarázattal. Kulcs nélkül: „Melyik lap hozta ezt a hírt?” kérdések a friss hírekből. | Az „Új kör” gombbal újrakezdheted. |

## Újabb funkciók (3. kör) + új kezdőlap

| Hol találod | Mit tud | Mire figyelj |
|---|---|---|
| **Hírek → Mind (kezdőlap)** | Köszönés és dátum, időjárás, mini piaci sáv (BUX, EUR/HUF, Bitcoin), a portfóliód értéke, „Neked szóló hírek”, „Most a legfontosabb” top 3, alatta a napi összefoglaló. A kártyákra koppintva a megfelelő oldalra ugrik. | |
| **Friss → 🔥 Legfontosabb** | Az elmúlt 24 óra eseményei aszerint, hány lap írt róluk (a szám a jobb oldalon). A kulcsszavas események előrébb kerülnek. | |
| **Friss → trendek (a lista tetején)** | 🔥 = most hirtelen sokat emlegetett szavak, a többi = a nap leggyakoribb témái. Koppintásra rákeres. | Kevés hír esetén üres lehet. |
| **🎯 Neked szóló hírek** | Azok a friss hírek, amelyekben szerepel a kulcsszavad, a figyelőlistád vagy a portfóliód valamelyik eleme (pl. „OTP”). | Kulcsszó / figyelőlista / portfólió nélkül nem jelenik meg. |
| **☰ Több → ➕ Saját források** | Bármelyik oldal RSS-hírfolyamát hozzáadhatod. Hírei ⭐ jellel a Friss fülön jelennek meg, és értesítést kapsz róluk (témaszűrés nélkül). A listában látszik, működik-e. | Kell hozzá a ☁️ Szinkronizálás. Az első hírek 1–5 perc múlva jönnek. A hírek a nyilvános repóba is bekerülnek, de csak nálad látszanak. |
| **🔔 Tőzsdezárás-összegzés** | Hétköznap kb. 17:10 és 18:00 között egy értesítés: BUX, OTP, MOL, Richter, Telekom, EUR/HUF napi változása és a portfóliód mai eredménye forintban. | Ki-be kapcsolható: ☰ Több → 🔔 Értesítések. Ünnepnapon (nincs kereskedés) nem jön. A portfólió szinkronizálva kerül át. |
| **Árfolyamok → 🔒 zárva** | Ha egy piacon nincs kereskedés (hétvége, ünnep), a kártyán látszik, mikor volt az utolsó kötés. | |
| **☰ Több → 🌤️ Időjárás** | Keresd meg a településed; a kezdőlapon látszik a hőmérséklet, az időjárás, a napi min/max és az eső esélye. | Ingyenes Open-Meteo adat, 20 percenként frissül. |
| **☰ Több → 🩺 Állapot** | Megmutatja, mikor futott utoljára a frissítés, melyik hírforrás és árfolyam működik, hány értesítés ment ki ma, és a legutóbbi hibákat. Ha 30 percnél régebben nem volt frissítés, a fejlécben piros ⚠️ jelzés jelenik meg (koppintásra ide visz). | Ha tartósan ⚠️, nézd meg a GitHubon az Actions fület, vagy küldj képet. |

## 4. kör

| Hol találod | Mit tud | Mire figyelj |
|---|---|---|
| **Kezdőlap** | Időjárás-riasztás sáv, **📖 A nap 10 híre** (lapozható sztori), **🎧 Hallgasd meg** (hangos brief: időjárás, BUX, euró, portfólió, top 5 hír), közlekedési és élő meccs mini-kártyák, MNB-döntés emlékeztető 3 nappal előtte. | |
| **☰ Több → 🚗 Közlekedés** | Friss hírek balesetről, dugóról, lezárásról, határról, vonatkésésről a figyelt helyeken (alap: M1, M85, M86, Hegyeshalom, Mosonmagyaróvár, Győr, Rajka, Bécs) + gyorslinkek (Útinform, Waze élő térkép, határátkelők, MÁV). Értesítést is küld. | Google Hírek alapján, 10 percenként – nem élő szenzoradat. |
| **☰ Több → 💸 Pénztárca** | Következő MNB kamatdöntés visszaszámlálóval, benzinár-hírek (ha a hírben van átlagár, kiírja), kamat- és inflációs hírek. Értesítés: benzinár-változás, kamatdöntés napján 14 óra után, friss infláció. | |
| **☰ Több → ⚽ Sport** | Meccsek, élő eredmények bajnokságonként (NB I, BL, EL, KL, angol, spanyol, német, olasz, francia, válogatott), kedvenc csapatok, Forma–1 következő futam és legutóbbi eredmény. Értesítés a kedvenc csapatról: kezdés, gól, vége; F1: rajt előtt 1 órával + eredmény. | Becenevek is jók (Fradi, Loki, Vidi, Barca…). Az eredmény 10 percenként frissül. |
| **🌤️ Időjárás → riasztás** | Viharos szél, ónos eső, zivatar, sok hó/eső, hőség, erős fagy a következő 24 órában. | A kezdőlapon mindig látszik; értesítésben a ☁️ Szinkronizálás után jön. |
| **💼 Portfólióm → grafikon** | 5 nap / 1 hónap / 1 év / saját napló grafikon a portfólió értékéről. | Becslés a mai darabszámmal és árfolyammal. |
| **☰ Több → 💻 Gépre telepítés** | Útmutató a laptopra telepítéshez (Chrome/Edge), széles gépes nézet. | |
| **🔁 Automatikus értesítés-frissítés** | Ha a telefon értesítési kódja megváltozik, az app újra feliratkozik, és (GitHub-kulccsal) feltölti az újat – nem kell a PUSH_CONFIG-ot cserélni. Kulcs nélkül figyelmeztet és egy gombbal kimásolja az új kódot. Értesítések panel: „🔁 Értesítések újraindítása”. | A ☁️ Szinkronizálásnál add meg a GitHub-kulcsot. |

## 5. kör – csoportosítás, testreszabás

| Hol | Mit tud |
|---|---|
| **☰ Több** | Csoportokba rendezve: ⭐ Kedvencek, 📰 Hírek, 💰 Pénz, 🌍 Mindennapok, ⚙️ Beállítások. Felül kereső (pl. „benzin” → Pénztárca, „foci” → Sport). **Tartsd lenyomva** a csempét (gépen jobb klikk), hogy kedvenc legyen. |
| **☰ Több → 🏠 Kezdőlap és sáv** (vagy ✏️ a kezdőlapon a köszönés mellett) | Kezdőlap kártyáinak ki-be kapcsolása és sorrendje (▲▼), a napi összefoglaló is elrejthető. Az alsó sáv 4. gombja („Mentett”) lecserélhető bármelyik menüpontra (pl. Sport, Portfólió). |

## 6. kör

| Hol | Mit tud | Mire figyelj |
|---|---|---|
| **🎂 Névnapok** (Több → Mindennapok, + kezdőlap) | Mai és a következő 7 nap névnapjai; ismerősök listája – reggel 7:30 után értesítés, ha valamelyiküknek névnapja van. | Forrás: magyar Wikipédia. Az értesítéshez ☁️ Szinkronizálás kell. |
| **🏖️ Ünnepek** (+ kezdőlap) | Munkaszüneti napok visszaszámlálóval, hosszú hétvégék, ledolgozós szombatok. | A következő évi áthelyezéseket a rendelet megjelenése után kell frissíteni. |
| **🎰 Lottó** (+ kezdőlap a sorsolás után) | Ötöslottó, Hatoslottó, Eurojackpot nyerőszámai, saját számaid találatai (zöld golyó), értesítés a sorsolás után. | Forrás: Szerencsejáték Zrt. eredményfájljai. Alapból csak az Ötöslottó értesítés van bekapcsolva. |
| **📅 Naptárba** | Meccsek, F1, MNB-döntés, ünnepek, ismerősök névnapja mellett 📅 gomb: Google Naptár vagy .ics fájl (iPhone, Samsung, Outlook). | |
| **🖼️ Megosztás képként** | A sztori nézetben és a „Legfontosabb” listában: szép képkártya a hírről, Messengerre/Instára küldhető. | |
| **📜 Ma történt** (+ kezdőlap) | Történelmi események az adott napon, magyar vonatkozásúak előre. | Forrás: magyar Wikipédia. |
| **🤖 Magyarázd el** | A legfontosabb eseményekhez 3–4 mondatos háttér-magyarázat (sztori nézet, Legfontosabb lista). | Csak Claude API-kulccsal működik (ANTHROPIC_API_KEY titok + 1 sor a friss.yml-be). Kb. 1–2 Ft hírenként. |

## 7. kör – okosabb értesítések

**☰ Több → 🔔 Értesítések és szűrők → „Mennyi értesítés jöjjön?”**
- **📣 Minden új hír** – az eddigi működés.
- **🔥 Csak a fontosak** – csak ha legalább 2/3/4 különböző lap ír ugyanarról az eseményről (12 órán belül), egyszer.
- **🕐 Óránkénti összesítő** – óránként 1 értesítés („12 új hír az elmúlt órában” + 4 cím).
- **Napi korlát** – ennyi hír-értesítés után csak a kulcsszavasak jönnek (egyszer szól, ha elérted).
A kulcsszavas hírek, árfolyam-riasztások, sport, lottó, időjárás minden módban jönnek. Kell hozzá a ☁️ Szinkronizálás.

## 8. kör

| Hol | Mit tud |
|---|---|
| **☰ Több → 🚫 Tiltólista** | Az itt megadott szavakat tartalmazó hírekről nem jön értesítés, és a Friss / Legfontosabb listákban sem látszanak (a kulcsszavas hírek ettől függetlenül jönnek). |
| **Olvasottnak jelölés** | A megnyitott hírek halványak lesznek; a Friss gombon piros szám mutatja az elmúlt 24 óra olvasatlan híreit, a Friss fül tetején „Mind olvasott” gomb. |
| **☰ Több → 💾 Mentés, visszatöltés** | Minden beállítás egy fájlba (opcionálisan a GitHub- és értesítési kulcsokkal együtt – akkor a fájl titkos!), és visszatöltés egy gombbal. |
| **☰ Több → 🔤 Megjelenés** | 🌗 Napszak téma: 19–7 óra között sötét, nappal világos. Éjszakai csend 22–7 egy kapcsolóval. |

## 9. kör
- **❓ Bemutató:** az első indításkor 5 lépéses bemutató; később a ☰ Több → ❓ Súgó csempével újranézhető, ott gyakori kérdések is vannak.
- **🔴 Számláló az app ikonján:** az olvasatlan hírek száma (iPhone-on és gépen szám, Androidon az értesítéseknél pötty). Kikapcsolható: ☰ Több → 🔤 Megjelenés.

## 10. kör
- **📊 Heti statisztika** (☰ Több → Hírek, vasárnap 17 órától hétfő estig a kezdőlapon is): elolvasott hírek naponta, kedvenc rovat, a hét témái, a portfólió heti változása, piacok 5 napos mozgása. A telefonon gyűlik, a mai naptól.
- **🗑️ Menü testreszabása** (☰ Több → Beállítások): bármelyik menüpont elrejthető (a „Rejtett menüpontok” alá kerül). 2 hét használat után az app felajánlja, hogy elrejtse a sosem megnyitottakat.

## 11. kör
- **❓ Miért mozdult?** – az Árfolyamok fülön a nagyot mozduló papíroknál (pl. BUX ±1,3%, részvény ±3%, forint ±0,6%) „❓ Miért?” gomb: a kapcsolódó friss hírek.
- **🗳️ Választási becslés** (☰ Több → Hírek): az utolsó kutatások átlaga + egyszerű mandátumbecslés félkör-ábrán (figyelmeztetéssel: a valódi rendszer vegyes, az eredmény ettől eltérhet).
- **🏠 Lakáspiac** (☰ Több → Pénz): országos lakásárindex és éves változás (BIS, negyedéves), régiós (Győr–Moson–Sopron), lakásár- és hitelhírek.
- **📺 Ma a tévében** (☰ Több → Mindennapok, 16 órától a kezdőlapon is): ajánlott esti műsorok (sport, élő, show, a kedvenc csapatod), minden csatorna esti műsora, 📅 naptárba. Forrás: PORT.hu.
- **Telex tartalék**: ha a Telex letiltja a lekérést, a cikkei a Google Hírekből jönnek.

## 12. kör
- **🌧️ Esőradar** (🌤️ Időjárás panel): az elmúlt 2 óra csapadéka animálva a városod körül (RainViewer + OpenStreetMap).
- **🌬️ Levegőminőség és pollen** (🌤️ Időjárás panel + a kezdőlapon, ha rossz): európai levegőminőség-index, PM10/PM2,5, pollen (nyírfa, fűfélék, parlagfű, éger, üröm). Értesítés rossz levegőnél vagy erős pollennél (naponta legfeljebb egyszer, ☁️ szinkronnal).
- **🏆 Tabellák** (⚽ Sport panel teteje): a követett bajnokságok állása, a kedvenc csapat kiemelve. Az NB I-ből az ingyenes forrás csak az első 5 helyet adja.

## 13. kör
- **☀️ Napindító** (reggel 7 és 9 között egyszer): egy értesítés a napról – időjárás (ha megadtad a várost), névnap (az ismerőseidé kiemelve), a kedvenc csapatod mai meccse, F1, MNB-döntés napja, euróárfolyam, friss közlekedési gond. Kikapcsolható: ☰ Több → 🔔 Értesítések.
- **📍 Helyi hírek** (☰ Több → Hírek, + kezdőlap): friss hírek a figyelt településekről (alap: Mosonmagyaróvár, Moson, Győr, Hegyeshalom, Szigetköz – bővíthető) és a Kisalföldből, értesítéssel.

## 14. kör
- **📅 7 napos előrejelzés** (🌤️ Időjárás panel): napok ikonokkal, eső esélye és mennyisége, szél, min/max hőmérséklet grafikonon.
- **🎉 Születésnapok** (☰ Több → Névnap, szülinap): név + dátum (évszámmal kiírja, hány éves lesz). Előző este 19 órakor és aznap reggel (a napindítóban) emlékeztet; a kezdőlapon is megjelenik aznap és előtte. ☁️ szinkron kell az értesítéshez.

## 15. kör
- **🏙️ Városom** (☰ Több → Beállítások, és a bemutató első lépése): bármelyik település kiválasztható. Az app hozzáigazítja az időjárást, a levegőminőséget, a helyi híreket, a közlekedési figyelést, a programokat és a bejelentéseket.
- **🎭 Helyi programok** (☰ Több → Mindennapok, péntektől vasárnapig a kezdőlapon is): koncertek, vásárok, rendezvények a településedről (a helyi hírekből). Pénteken 16 óra után értesítés a hétvégi programokról.
- **📣 Bejelentés** (☰ Több → Mindennapok, + kezdőlap): dugó, baleset, útlezárás, áramszünet, vízszünet, csúszós út, köd. A környékeden élők értesítést kapnak róla, 6 óra után eltűnik. Küldeni csak ☁️ szinkronnal (GitHub-kulccsal) lehet.
- **🌍 Nyelv** (☰ Több → 🔤 Megjelenés): magyar, angol, német felület. A menük, gombok, címek fordítódnak, a hírek és a hosszabb leírások magyarul maradnak.
- **📱 Androidos widget** (csak a telepített Android-appban): euró, BUX, bitcoin és a 3 legfrissebb hír a kezdőképernyőn, félóránként frissül, a ⟳ jellel azonnal. Hozzáadás: a kezdőképernyőn hosszan nyomva → Widgetek → Napi Hírek.

## 16. kör – 📮 Postaláda (automatikus értesítés bárkinek)
- Aki megkapja az app linkjét vagy az APK-t, csak megnyomja az **🔔 Értesítések bekapcsolása** gombot, és onnantól kap értesítést a saját beállításai szerint (város, csapat, kulcsszavak…). Nem kell PUSH_CONFIG-ba másolni semmit, és GitHub-kulcs sem kell.
- A beállítások maguktól mentődnek a postaládába (Cloudflare Worker), a 📣 bejelentést is bárki küldheti (2 percenként egyet).
- A régi telefonok (a régi saját kulcsos értesítéssel) az app következő megnyitásakor maguktól átállnak.
- Beállítás: `postalada-worker.js` a Cloudflare-en, a GitHub PUSH_CONFIG titokba pedig: `{"postalada":"https://….workers.dev","kulcs":"…"}`.
