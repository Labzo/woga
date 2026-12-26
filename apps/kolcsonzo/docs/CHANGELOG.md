# Kölcsönző változásnapló


## Nyílt forráskódú változat (pályázati ág)
- Nincs béta-kód és regisztráció: az app kód nélkül, korlátlanul fut.

## 0.1.0 – fejlesztői béta (2026-12-25)
Első kiadás, Tauri 2 app (Windows, Linux, Android).
- Fejlesztői béta-kód: a telepített app első indításkor személyre szóló, 30 napos béta-kódot kér (moisend.eu ügyfélfiók, „Fejlesztői béta”), internet nélkül is működik (Ed25519-aláírás); böngészőben nincs kódkérés
- Android: kis méretű, aláírt release APK
- Fizikai és digitális tárgyak (autók nélkül), példányszám / egyszerre kiadható hozzáférés
- Tagok, kölcsönadás, hosszabbítás, visszavétel, előzmények
- Késés és 3 napon belüli lejárat kiemelése; digitális kölcsönzés automatikus lejárata
- Keresés minden listában
- QR-címkék nyomtatása
- Mentés JSON-ba, visszatöltés, CSV-export (Excel-barát, képlet-befecskendezés ellen védve)
- Magyar és angol felület; adatok csak a gépen, hálózati kapcsolat nélkül (szigorú CSP)

Ismert korlátok: QR-kód beolvasása még nincs (csak nyomtatás); nincs értesítés; nincs titkosítás; a telepítők nincsenek aláírva; nincs szinkron a gépek között; Szo-Fi-összekötés később.
