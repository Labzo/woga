# Ga-Ag openBVE-bővítmény (vonat)

## Hogyan működik
- **GaagObve.dll** egy openBVE vonat-bővítmény (train plugin). A vonatban fut, minden képkockán ő kezeli a teljesítmény- és fékkart: tartja a célsebességet, megáll a piros jelző előtt és az állomás megállási pontján, ajtót nyit és zár, majd menetrend szerint indul.
- A **Ga-Ag** (Claude) a vezető: helyi kapcsolaton (csak `127.0.0.1:47800`) beállítja a célsebességet, indít, megállít, vészfékez, és minden kör végén megkapja az állapotot (sebesség, következő állomás és távolsága, jelzők, előtte haladó vonat).
- **Az ember bármikor átveheti:** ha megmozdítod a teljesítmény-, fék- vagy irányváltó kart, a híd azonnal átadja neked a vezetést. A Ga-Ag leállításakor (Ctrl+Alt+End is) a vonat normál fékezéssel megáll, és áll, amíg át nem veszed.

## Telepítés (egyszer)
1. Töltsd le a `GaagObve.dll`-t (Ga-Ag kiadás, „gaag-openbve-hid”).
2. Készíts **másolatot** egy vonatról: másold le a vonat teljes mappáját (ahol a `train.dat` van) új néven, pl. `…\Train\<vonat>_GaAg`.
3. Tedd a `GaagObve.dll`-t a másolt vonat mappájába.
4. A másolt mappában az `ats.cfg` fájl tartalma legyen egyetlen sor: `GaagObve.dll` (ha nincs ilyen fájl, hozd létre).
   - Figyelem: ez a vonat saját biztonsági bővítményét (ha volt) kiváltja. Ezért kell másolat.
5. Indítsd az openBVE-t, válassz pályát és a `_GaAg` vonatot.

## Futtatás
1. openBVE: a vonat álljon a kiinduló állomáson, a játék fusson (ne a menüben).
2. Ga-Ag: Játék → Bővítmény: **openBVE (vonat)**. A „Tudnivalók” mezőbe írd be a vonal sebességkorlátait, ha tudod (pl. „Végig 80 km/h, X és Y között 40”).
3. Indítás → 5 mp alatt kattints az openBVE ablakára.

## Korlátok (v0.2)
- A vonal sebességkorlátját a bővítmény-felület nem adja meg: a Claude a képernyőről, a táblákból és a jegyzetedből állítja a célsebességet. A pályafájlból (`.Limit`) kiolvasás a következő lépés.
- A jelzőknél a 0-s jelzésképet tekinti „piros”-nak (az openBVE-pályák szokása szerint).
- Az ajtónyitás az openBVE újabb verzióiban elérhető bővítmény-funkció; régebbin az ajtót kézzel kell kezelni.
- Csak Windows-on próbálandó (az openBVE .NET Framework 4.8-on fut).

Források: [openBVE vonat-bővítmény API (IRuntime)](https://openbve-project.net/documentation_hugo/en/plugins/iruntime.html), [openBVE licenc (közkincs)](https://openbve-project.net/copyright/).
