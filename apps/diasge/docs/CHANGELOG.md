# DiAsGe változásnapló


## Nyílt forráskódú változat (pályázati ág)
- Nincs béta-kód és regisztráció: az app kód nélkül, korlátlanul fut.

## 0.2.0 – 2026-12-25
- Fejlesztői béta-kód: a telepített app első indításkor személyre szóló béta-kódot kér, amely a moisend.eu ügyfélfiókban, a „Fejlesztői béta” résznél igényelhető díjmentesen. A kód 30 napig érvényes, internet nélkül is működik (Ed25519-aláírás).
- Lejáratkor, vagy ha a gép óráját visszaállítják, az app újra kódot kér.
- Böngészőben (bemutató) nincs kódkérés.

## 0.1.0 – fejlesztői béta (2026-12-24)
Első kiadás, Tauri 2 asztali app (Windows, Linux).
- Digitális iker profil 4 lépésben (ki, mit, szabályok, tudás + GYIK)
- Kimenetek: rendszerprompt, tudásfájl (Markdown), Ollama Modelfile, teljes JSON-csomag; magyar és angol asszisztens
- Beépített biztonsági alapszabályok az asszisztensnek
- Letöltés, másolás, profil mentése/betöltése; adatok csak a gépen

Ismert korlátok: a szerveres mód (asszisztens futtatása a saját szerveren, böngészőből elérve) még nincs, ez a következő nagy lépés; a DiAsGe maga nem beszélget, csak a csomagot készíti; nincs aláírt telepítő; macOS még nincs.
