# DiAsGe – digitális asszisztens generátor

A WoGA app center appja. Digitális iker profilból saját nevű asszisztens: rendszerprompt (Claude, ChatGPT, Gemini), tudásfájl, Ollama Modelfile a teljesen helyi futáshoz, és teljes JSON-csomag. A profil csak a gépen marad.

## Futtatás
```
npm install
npm run dev          # böngészőben: http://localhost:5177
npm test             # csomagkészítés tesztje
npm run tauri dev    # asztali ablakban
npm run tauri build  # telepítőcsomag
```
A GitHub Actions („DiAsGe build”) minden változásnál elkészíti a Linux és a Windows csomagot.

## Leírások
- [Telepítés](docs/TELEPITES.md) · [Használat](docs/HASZNALAT.md) · [Változásnapló](docs/CHANGELOG.md)

Licenc: GPL-3.0-or-later.
