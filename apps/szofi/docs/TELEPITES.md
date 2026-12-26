# Szo-Fi telepítése (fejlesztői béta, v0.2.0)

A telepítők a GitHubon, a **Releases** alatt vannak: https://github.com/Labzo/woga/releases (a „Szo-Fi … (fejlesztői béta)” kiadás). A béta még nincs digitálisan aláírva, ezért a rendszer figyelmeztetést mutathat: ez ennél a kiadásnál várható.

## Windows 10/11
1. Töltsd le a `Szo-Fi_0.2.0_x64-setup.exe` fájlt (vagy a `Szo-Fi_0.2.0_x64_hu-HU.msi`-t, ha céges telepítést szeretnél; angolul `…_en-US.msi`).
2. Indítsd el. Ha a SmartScreen „A Windows megvédte a számítógépet” ablakot mutatja: **További információ → Futtatás mindenképp**.
3. A telepítő magyarul kérdez, rendszergazdai jog nem kell (a saját felhasználódhoz települ).
4. Indítás: Start menü → **Szo-Fi**.

## Android (telefon, tablet; arm64, Android 7 vagy újabb)
1. Töltsd le a telefonra: `Szo-Fi_0.2.0_android-arm64.apk`.
2. Nyisd meg. Ha a telefon rákérdez, engedélyezd a böngészőnek az **ismeretlen forrásból való telepítést**.
3. Play Protect-figyelmeztetésnél: **Telepítés mindenképp**. (A béta nem a Play Áruházból jön, ezért figyelmeztet.)

## Ubuntu / Moisend Zygota (x86-64)
**.deb (ajánlott):**
```
sudo apt install ./Szo-Fi_0.2.0_amd64.deb
```
Indítás: az alkalmazások között **Szo-Fi**.

**AppImage (telepítés nélkül):**
```
chmod +x Szo-Fi_0.2.0_amd64.AppImage
./Szo-Fi_0.2.0_amd64.AppImage
```

## Fedora / RHEL-alapú
```
sudo dnf install ./Szo-Fi-0.2.0-1.x86_64.rpm
```

## Eltávolítás
- Windows: Beállítások → Alkalmazások → Szo-Fi → Eltávolítás.
- Ubuntu: a Szoftverek alkalmazásban, vagy `apt list --installed | grep -i szo` után `sudo apt remove <a talált név>`.

Eltávolítás előtt mentsd el a listát (**Mentés fájlba**), mert az adatok a gépen, az app tárhelyén vannak.

## Hol vannak az adataim?
Csak a gépeden, a Szo-Fi saját webview-tárhelyén (Windows: `%LOCALAPPDATA%\eu.moisend.szofi`, Linux: `~/.local/share/eu.moisend.szofi`). A program nem kapcsolódik szerverhez, és nem küld adatot.

## Béta-kód (első indítás)
Első indításkor az app béta-kódot kér. Díjmentesen kapod: lépj be a https://moisend.eu/fiok/ oldalon (vagy regisztrálj), és a „Fejlesztői béta” résznél kattints a „Jelentkezem” gombra. Másold be a kódot, és kattints a „Kód megadása” gombra. A kód 30 napig érvényes, internet nélkül is működik.

A béta-kódot csak a hivatalos Moisend-telepítők kérik. Ha a nyílt forráskódból saját magad fordítod az appot (npm run tauri build), az kód nélkül, korlátlanul fut.
