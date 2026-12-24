# DiAsGe használati útmutató

A DiAsGe (digitális asszisztens generátor) a **digitális ikredből** (ki vagy, mit csinálsz, hogyan beszélsz, mit tudsz) **saját nevű asszisztenst** készít: kész rendszerpromptot, tudásfájlt és helyi modellhez való csomagot.

## 1. Töltsd ki a profilt (bal oldal)
1. **Ki az asszisztens?** Név (pl. Moira), kinek a digitális ikre (te vagy a céged), mivel foglalkozol, hangnem, nyelv.
2. **Mit csinál?** Mire való, kiknek válaszol, szakterületek (soronként egy).
3. **Szabályok:** mit tegyen mindig, mit soha, és hova irányítson, ha nem tud válaszolni.
4. **Tudás:** szolgáltatások, árak, nyitvatartás, szabályok szabad szövegben, plusz gyakori kérdések `K:` / `V:` sorokkal.

Kötelező: név, kinek az ikre, mire való. A DiAsGe mindig beleírja a biztonsági alapszabályokat: csak a megadott tudásból állítson tényt, ne találjon ki árat vagy határidőt, ne kérjen jelszót vagy kártyaszámot.

## 2. Válaszd ki, mit kérsz (jobb oldal)
- **Rendszerprompt:** Claude Projekt „Project instructions”, ChatGPT GPT „Instructions”, Gemini Gem utasítás mezőjébe.
- **Tudásfájl:** külön feltölthető Markdown (Claude „Project knowledge”, GPT „Knowledge”).
- **Ollama Modelfile:** teljesen a saját gépeden futó asszisztens (lásd a telepítési leírást).
- **Teljes csomag (JSON):** minden egy fájlban, későbbi szerveres DiAsGe-hez is.

**Letöltés fájlként** vagy **Másolás**.

## 3. Mentés
A profil automatikusan megmarad a gépen. **Profil mentése** JSON-fájlba, **Profil betöltése** másik gépen, **Új profil** törli a mostanit.

Tipp: ne írj a tudásba olyat, amit nem mondanál el egy ügyfélnek, mert az asszisztens bárkinek elmondhatja.

Hiba esetén: https://github.com/Labzo/woga/issues vagy info@moisend.eu.
