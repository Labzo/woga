# AdGe – hirdetésgenerátor bárkinek (szöveg és kép)

A WoGA app center appja. Pár mezőből (márka, ajánlat, előnyök, akció) 3 hirdetésszöveg-változat és kész kép Facebook, Instagram, Google display és X méretekben. Sablonokból dolgozik, hálózat és AI-szolgáltatás nélkül: minden a gépen marad.

## Futtatás
```
npm install
npm run dev          # böngészőben: http://localhost:5176
npm test             # szöveggenerálás és tördelés tesztje
npm run tauri dev    # asztali ablakban
npm run tauri build  # telepítőcsomag
```
A GitHub Actions („AdGe build”) minden változásnál elkészíti a Linux és a Windows csomagot.

## Leírások
- [Telepítés](docs/TELEPITES.md) · [Használat](docs/HASZNALAT.md) · [Változásnapló](docs/CHANGELOG.md)

Licenc: GPL-3.0-or-later.
