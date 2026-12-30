# Ga-Ag – Gamer-Agent (Játékos Ügynök)

A WoGA app center appja. AI-ügynök, amely a felhasználó helyett végigjátssza a megvásárolt **egyjátékos** PC-s vagy böngészős játékot, hogy a történetet OBS-szel fel lehessen venni (végigjátszás-videó nézése helyett). Magyar és angol (US) felület.

*EN: An AI agent that plays through a single-player game you own, so you can record the story with OBS. Hungarian and US English UI.*

## Hogyan működik
1. Képernyőkép a fő kijelzőről (Rust, `xcap`).
2. A kép a Claude API-hoz megy (computer use, `computer_toolset_20260801`), a modell eldönti, mit nyomjon.
3. Egér- és billentyűművelet (Rust, `enigo`), aztán újra képernyőkép.
4. A modell jegyzetet vezet (sztori, cél, irányítás). Ennyi lépésenként új beszélgetés indul a jegyzetből, így a költség nem nő a végtelenig, és később folytatható.
5. OBS: az obs-websocket 5-ön keresztül indítja és leállítja a felvételt.

Vészleállítás bármikor: **Ctrl+Alt+End**.

## Korlátok (őszintén)
- Egy lépés néhány másodperc (kép → modell → művelet). Körökre osztott, kattintós, kalandjátékok, vizuális regények, RPG-párbeszédek jól mennek; gyors akció, ritmus- és lövöldözős játék nem.
- Online/többjátékos játékra tilos: sérti a felhasználási feltételeket, kitiltást hozhat. A rendszerprompt is tiltja a vásárlást, a belépést és az online funkciókat.
- Saját Claude API-kulcs kell; a díjat az Anthropic számlázza. Költségkeret állítható.
- Fő kijelző; a játék legyen előtérben. Linuxon Wayland alatt a bemenet-szimuláció korlátozott lehet (X11 ajánlott).

## Futtatás
```
npm install
npm test             # ügynök-hurok és OBS-hitelesítés tesztje
npm run tauri dev    # asztali ablakban
npm run tauri build  # telepítőcsomag
(cd src-tauri && cargo test)   # billentyűnevek, koordináta-átváltás
```
A GitHub Actions („Ga-Ag build”) minden változásnál elkészíti a Linux és a Windows csomagot.

## Leírások
- [Telepítés](docs/TELEPITES.md) · [Használat és tesztterv](docs/HASZNALAT.md) · [Változásnapló](docs/CHANGELOG.md)

Licenc: GPL-3.0-or-later.
