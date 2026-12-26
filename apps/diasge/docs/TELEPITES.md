# DiAsGe telepítése (fejlesztői béta, v0.2.0)

A telepítők a GitHubon, a **Releases** alatt vannak: https://github.com/Labzo/woga/releases (a „DiAsGe … (fejlesztői béta)” kiadás). A béta nincs digitálisan aláírva, a rendszer figyelmeztethet.

## Windows 10/11
1. Töltsd le: `DiAsGe_0.2.0_x64-setup.exe` (vagy `DiAsGe_0.2.0_x64_hu-HU.msi`).
2. SmartScreen-figyelmeztetésnél: **További információ → Futtatás mindenképp**.
3. Rendszergazdai jog nem kell. Indítás: Start menü → **DiAsGe**.

## Android (telefon, tablet; arm64, Android 7 vagy újabb)
1. Töltsd le a telefonra: `DiAsGe_0.2.0_android-arm64.apk`.
2. Nyisd meg. Ha a telefon rákérdez, engedélyezd a böngészőnek az **ismeretlen forrásból való telepítést**.
3. Play Protect-figyelmeztetésnél: **Telepítés mindenképp**. (A béta nem a Play Áruházból jön, ezért figyelmeztet.)

## Ubuntu / Moisend Zygota (x86-64)
```
sudo apt install ./DiAsGe_0.2.0_amd64.deb
```
vagy telepítés nélkül: `chmod +x DiAsGe_0.2.0_amd64.AppImage && ./DiAsGe_0.2.0_amd64.AppImage`

## Fedora
```
sudo dnf install ./DiAsGe-0.2.0-1.x86_64.rpm
```

## Ha az asszisztenst teljesen a saját gépeden akarod futtatni (nem kötelező)
1. Telepítsd az Ollamát: https://ollama.com/download
2. Töltsd le a modellt: `ollama pull llama3.2` (vagy amit a DiAsGe-ben megadtál).
3. A DiAsGe-ből letöltött `Modelfile` mappájában: `ollama create <név> -f Modelfile`, majd `ollama run <név>`.

A DiAsGe maga nem kapcsolódik szerverhez, és nem küld adatot.

## Béta-kód (első indítás)
Első indításkor az app béta-kódot kér. Díjmentesen kapod: lépj be a https://moisend.eu/fiok/ oldalon (vagy regisztrálj), és a „Fejlesztői béta” résznél kattints a „Jelentkezem” gombra. Másold be a kódot, és kattints a „Kód megadása” gombra. A kód 30 napig érvényes, internet nélkül is működik.

A béta-kódot csak a hivatalos Moisend-telepítők kérik. Ha a nyílt forráskódból saját magad fordítod az appot (npm run tauri build), az kód nélkül, korlátlanul fut.
