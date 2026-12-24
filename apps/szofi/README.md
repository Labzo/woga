# Szo-Fi (Szolgáltatásfigyelő) – Digital Services Monitor

A WoGA app center appja. Minden havidíjas digitális szolgáltatás egy helyen: internet, mobil, streaming, felhő, szoftver-előfizetés, appok. Látod, mi mikor újul meg, és mennyibe kerül havonta és évente.

**Az adatok csak a saját gépeden maradnak.** Nincs fiók, nincs szerver, nincs adatküldés. Belépési adatot nem kér.

## v0.1 tudja
- Tétel felvétele, szerkesztése, törlése (név, típus, díj Ft-ban, havi/éves, következő megújulás, lemondási link)
- Havi és éves összesítés, típus szerinti szűrés
- „Hamarosan megújul”: a következő 7 nap, a sor kiemelve
- Elmúlt megújulási dátum automatikusan a következőre lép (a hónap utolsó napját helyesen kezeli)
- Mentés JSON-fájlba és visszatöltés (gépváltáshoz), alaphelyzetbe állítás
- Magyar és angol felület

## Futtatás
```
npm install
npm run dev          # böngészőben: http://localhost:5175
npm test             # számítások tesztje
npm run tauri dev    # asztali ablakban (Rust + Tauri előfeltételek kellenek)
npm run tauri build  # telepítőcsomag
```
A GitHub Actions („Szo-Fi build”) minden változásnál elkészíti a Linux (deb, AppImage, rpm) és a Windows (exe, msi) csomagot.

## Leírások
- [Telepítés](docs/TELEPITES.md) · [Használat](docs/HASZNALAT.md) · [Változásnapló](docs/CHANGELOG.md)

## Következő lépések
- Titkosított tárolás jelszóval (mint a webes változatban)
- Értesítés a megújulás előtt (Tauri notification)
- Importálás a webes Szo-Fi-ból

Licenc: GPL-3.0-or-later.
