# Kölcsönző – univerzális kölcsönzéskezelő (Lending Manager)

A WoGA app center appja. Bármit kezel, amit kölcsönadsz: **fizikai** tárgyakat (könyv, laptop, projektor, szerszám, sporteszköz) és **digitális** hozzáféréseket (e-könyv, szoftverlicenc, fiók, fájl). Járművekhez, autókhoz nem készült.

**Az adatok csak a saját gépeden maradnak.** Nincs fiók, nincs szerver, nincs adatküldés.

## Min alapszik
Az ötlet az [edmt/gutenberg](https://github.com/edmt/gutenberg) (Ruby on Rails, Apache-2.0, 2013) kis könyvtári kölcsönzéskezelőből jön. Kódot nem vettünk át belőle: a Kölcsönző új, általánosabb (digitális + fizikai) Tauri 2 app. A QR-kódot a [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) készíti.

## v0.1 tudja
- Tárgyak (fajta, kategória, példányszám / egyszerre kiadható, azonosító), tagok
- Kölcsönadás határidővel, +7 nap hosszabbítás, visszavétel, előzmények
- Késés és 3 napon belüli lejárat kiemelése; a digitális kölcsönzés a határidő után magától lezárul
- Keresés, QR-címkék nyomtatása
- JSON-mentés és visszatöltés, CSV-export
- Magyar és angol felület

## Futtatás
```
npm install
npm run dev          # böngészőben: http://localhost:5180
npm test             # modell-tesztek
npm run tauri dev    # asztali ablakban
npm run tauri build  # telepítőcsomag
```
A GitHub Actions („Kölcsönző build”) elkészíti a Linux (deb, AppImage, rpm), Windows (exe, msi) és Android (APK) csomagot.

## Leírások
[Telepítés](docs/TELEPITES.md) · [Használat](docs/HASZNALAT.md) · [Változásnapló](docs/CHANGELOG.md)

## Következő lépések
- QR-kód beolvasása kamerával (telefonon)
- Értesítés a határidő előtt
- Összekötés a Szo-Fi-val (közös tag- és eszközlista)

Licenc: GPL-3.0-or-later.
