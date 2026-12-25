# Kölcsönző telepítése (fejlesztői béta, v0.1.0)

A telepítők a Google Drive-on, a „Moisend fejlesztői béták / Kölcsönző v0.1.x” mappában vannak. A béta még nincs digitálisan aláírva, ezért a rendszer figyelmeztetést mutathat: ez ennél a kiadásnál várható.

## Windows 10/11
1. Töltsd le a `Kolcsonzo_0.1.0_x64-setup.exe` fájlt (vagy a `Kolcsonzo_0.1.0_x64_hu-HU.msi`-t céges telepítéshez; angolul `…_en-US.msi`).
2. Indítsd el. Ha a SmartScreen „A Windows megvédte a számítógépet” ablakot mutatja: **További információ → Futtatás mindenképp**.
3. A telepítő magyarul kérdez, rendszergazdai jog nem kell.
4. Indítás: Start menü → **Kolcsonzo**.

## Android (telefon, tablet; arm64, Android 7 vagy újabb)
1. Töltsd le a telefonra: `Kolcsonzo_0.1.0_android-arm64.apk`.
2. Nyisd meg, és ha a telefon kéri, engedélyezd az **ismeretlen forrásból való telepítést**.
3. Play Protect-figyelmeztetésnél: **Telepítés mindenképp**.

## Ubuntu / Moisend Zygota (x86-64)
```
sudo apt install ./Kolcsonzo_0.1.0_amd64.deb
```
Telepítés nélkül (AppImage):
```
chmod +x Kolcsonzo_0.1.0_amd64.AppImage
./Kolcsonzo_0.1.0_amd64.AppImage
```

## Fedora / RHEL-alapú
```
sudo dnf install ./Kolcsonzo-0.1.0-1.x86_64.rpm
```

## Béta-kód (első indítás)
Első indításkor az app béta-kódot kér. Díjmentesen kapod: lépj be a https://moisend.eu/fiok/ oldalon (vagy regisztrálj), és a „Fejlesztői béta” résznél kattints a „Jelentkezem” gombra. Másold be a kódot, és kattints a „Kód megadása” gombra. A kód 30 napig érvényes, internet nélkül is működik.

## Eltávolítás
- Windows: Beállítások → Alkalmazások → Kolcsonzo → Eltávolítás.
- Ubuntu: `sudo apt remove kolcsonzo`

Eltávolítás előtt mentsd el az adatokat (**Mentés fájlba**), mert csak a gépen, az app tárhelyén vannak.

## Hol vannak az adataim?
Csak a gépeden, az app saját webview-tárhelyén (Windows: `%LOCALAPPDATA%\eu.moisend.kolcsonzo`, Linux: `~/.local/share/eu.moisend.kolcsonzo`). A program nem kapcsolódik szerverhez, és nem küld adatot.
