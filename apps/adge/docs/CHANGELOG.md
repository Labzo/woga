# AdGe változásnapló


## Nyílt forráskódú változat (pályázati ág)
- Nincs béta-kód és regisztráció: az app kód nélkül, korlátlanul fut.

## 0.2.0 – 2026-12-25
- Fejlesztői béta-kód: a telepített app első indításkor személyre szóló béta-kódot kér, amely a moisend.eu ügyfélfiókban, a „Fejlesztői béta” résznél igényelhető díjmentesen. A kód 30 napig érvényes, internet nélkül is működik (Ed25519-aláírás).
- Lejáratkor, vagy ha a gép óráját visszaállítják, az app újra kódot kér.
- Böngészőben (bemutató) nincs kódkérés.

## 0.1.0 – fejlesztői béta (2026-12-24)
Első kiadás, Tauri 2 asztali app (Windows, Linux).
- Hirdetésszöveg sablonokból: 3 változat × 3 hangnem, magyar és angol
- Kép 5 felületméretben, márkaszínekkel, logóval, olvasható kontraszttal
- Hosszkorlátok felületenként, szóhatáron rövidítés
- PNG-letöltés, szövegmásolás hashtagekkel
- Adatok csak a gépen, nincs hálózati kapcsolat

Ismert korlátok: nincs AI-szövegírás (szándékosan helyi); a logót nem menti; egy képsablon; nincs aláírt telepítő; macOS még nincs.
