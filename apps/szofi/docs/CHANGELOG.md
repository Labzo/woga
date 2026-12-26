# Szo-Fi változásnapló


## Nyílt forráskódú változat (pályázati ág)
- Nincs béta-kód és regisztráció: az app kód nélkül, korlátlanul fut.

## 0.2.0 – 2026-12-25
- Fejlesztői béta-kód: a telepített app első indításkor személyre szóló béta-kódot kér, amely a moisend.eu ügyfélfiókban, a „Fejlesztői béta” résznél igényelhető díjmentesen. A kód 30 napig érvényes, internet nélkül is működik (Ed25519-aláírás).
- Lejáratkor, vagy ha a gép óráját visszaállítják, az app újra kódot kér.
- Böngészőben (bemutató) nincs kódkérés.

## 0.1.0 – fejlesztői béta (2026-12-24)
Első kiadás, Tauri 2 asztali app (Windows, Linux).
- Szolgáltatások felvétele, szerkesztése, törlése (név, típus, díj, havi/éves, megújulás, lemondási link)
- Havi és éves összesítés, típusszűrő
- „Hamarosan megújul” (7 nap), kiemelt sorok
- Elmúlt megújulási dátum automatikus léptetése
- Mentés JSON-fájlba, visszatöltés, alaphelyzetbe állítás
- Magyar és angol felület, világos és sötét téma
- Adatok csak a gépen; nincs hálózati kapcsolat (szigorú CSP)

Ismert korlátok: a helyi lista nincs jelszóval titkosítva; nincs értesítés a megújulás előtt; a telepítők nincsenek aláírva; macOS-csomag még nincs.
