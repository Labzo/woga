# AdGe telepítése (fejlesztői béta, v0.2.0)

A telepítők a GitHubon, a **Releases** alatt vannak: https://github.com/Labzo/woga/releases (az „AdGe … (fejlesztői béta)” kiadás). A béta nincs digitálisan aláírva, a rendszer figyelmeztethet.

## Windows 10/11
1. Töltsd le: `AdGe_0.2.0_x64-setup.exe` (vagy `AdGe_0.2.0_x64_hu-HU.msi`).
2. SmartScreen-figyelmeztetésnél: **További információ → Futtatás mindenképp**.
3. Rendszergazdai jog nem kell. Indítás: Start menü → **AdGe**.

## Android (telefon, tablet; arm64, Android 7 vagy újabb)
1. Töltsd le a telefonra: `AdGe_0.2.0_android-arm64.apk`.
2. Nyisd meg. Ha a telefon rákérdez, engedélyezd a böngészőnek az **ismeretlen forrásból való telepítést**.
3. Play Protect-figyelmeztetésnél: **Telepítés mindenképp**. (A béta nem a Play Áruházból jön, ezért figyelmeztet.)

## Ubuntu / Moisend Zygota (x86-64)
```
sudo apt install ./AdGe_0.2.0_amd64.deb
```
vagy telepítés nélkül: `chmod +x AdGe_0.2.0_amd64.AppImage && ./AdGe_0.2.0_amd64.AppImage`

## Fedora
```
sudo dnf install ./AdGe-0.2.0-1.x86_64.rpm
```

Az AdGe nem kapcsolódik szerverhez, és nem küld adatot. Az utolsó kitöltött adatokat (a kép nélkül) a gépen megjegyzi.

## Béta-kód (első indítás)
Első indításkor az app béta-kódot kér. Díjmentesen kapod: lépj be a https://moisend.eu/fiok/ oldalon (vagy regisztrálj), és a „Fejlesztői béta” résznél kattints a „Jelentkezem” gombra. Másold be a kódot, és kattints a „Kód megadása” gombra. A kód 30 napig érvényes, internet nélkül is működik.

A béta-kódot csak a hivatalos Moisend-telepítők kérik. Ha a nyílt forráskódból saját magad fordítod az appot (npm run tauri build), az kód nélkül, korlátlanul fut.
