# Ga-Ag bővítmények (pluginok)

Az **alap Ga-Ag** minden játékkal működik: képernyőképet néz, egérrel és billentyűvel játszik, jegyzetet vezet, OBS-t indít, és Ctrl+Alt+End-re megáll. Bővítmény csak ott kell, ahol a játék többet kíván.

## Mit adhat egy bővítmény (`src/plugins.ts`, `GaagPlugin`)

| Mező | Mire jó | Példa |
|---|---|---|
| `prompt(c)` | játékspecifikus tudás a Ga-Ag gondolkodó motorjának | KRESZ, vasúti jelzők jelentése |
| `tools` | saját parancsok (strict JSON-séma + `run`) | „tartsd a 80 km/h-t”, „állj meg az állomáson” |
| `status()` | minden kör végén friss adat szövegesen | sebesség, korlát, következő jelző, cél távolsága |
| `start(c)` / `stop()` | kapcsolódás adatforráshoz, gyors helyi vezérlő indítása és megállítása (vészleállításkor is) | telemetria-plugin, ETS2LA-híd |
| `computer` | kell-e a képernyős eszköztár (alapból igen) | szimulátorban is kell: menük, kép, felvétel |

Szabályok:
- Az eszközök neve egyedi; a `naplo` és a `megallas` foglalt.
- Futás közben a bővítmény eszközlistája nem változik (a gondolkodó motor gyorsítótára miatt).
- Gyors (másodpercenként sokszori) vezérlés a bővítményben fut, helyben; a Ga-Ag csak irányít (2–10 mp / lépés).
- Csak egyjátékos, offline játékhoz.

## Új bővítmény

1. Fájl: `src/plugins/<azonosito>.ts`, egy `GaagPlugin` objektummal.
2. Felvétel a `PLUGINS` listába (`src/plugins.ts`).
3. Teszt a `src/agent.test.ts` mintájára (álfüggőségekkel, Tauri nélkül).

## Tervezett bővítmények

1. **openBVE (vonat)** – KÉSZ (v0.2): `bovitmenyek/openbve` (GaagObve.dll, a vonatban futó híd + gyors vezérlő) és `src/plugins/obve.ts`. Leírás: [OPENBVE.md](OPENBVE.md).
2. **ETS2 / ATS (kamion)** – ETS2LA-ra épül (sávtartás, előtte haladó jármű), mellé SCS telemetria (sebesség, korlát, navigáció) és pályaadat (ts-map, MIT). A Ga-Ag: fuvarválasztás, útvonal, kereszteződés, lámpa, pihenő, tankolás, büntetésnapló. *Az ETS2LA licencét átvétel előtt ellenőrizni kell.*
3. **Android (telefonos játék)** – a Ga-Ag a PC-n fut, a telefon ADB-n (USB vagy Wi-Fi) adja a képet és kapja az érintést; az OBS a PC-n rögzít. *Ellenőrizendő.*

Források: [SCS telemetria SDK](https://blog.scssoft.com/2015/02/a-look-on-technical-side-telemetry-sdk.html?m=1), [scs-sdk-plugin](https://github.com/Spedcord/scs-sdk-plugin), [ts-map](https://github.com/dariowouters/ts-map), [ETS2LA wiki](https://wiki.ets2la.com).
