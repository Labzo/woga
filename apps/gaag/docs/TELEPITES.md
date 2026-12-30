# Ga-Ag telepítése

## Windows 10/11
1. Töltsd le a `Ga-Ag_0.1.0_x64-setup.exe` (vagy `.msi`) fájlt.
2. Futtasd. Aláíratlan fejlesztői béta: ha a SmartScreen szól, „További információ” → „Futtatás mindenképp”.
3. Ha a játék rendszergazdaként fut, a Ga-Ag-ot is rendszergazdaként indítsd, különben a Windows nem engedi a bemenetet a játékba.

## Linux
- `.deb` (Ubuntu, Debian, Mint, Pop!_OS): `sudo apt install ./Ga-Ag_0.1.0_amd64.deb`
- `.rpm` (Fedora): `sudo dnf install ./Ga-Ag-0.1.0-1.x86_64.rpm`
- Ubuntu 24.04 vagy újabb alap kell (Pop!_OS 24.04, Mint 22, Debian 13, Fedora 40+): a képernyőkép-könyvtár újabb PipeWire-t igényel.
- X11-munkamenet ajánlott. Waylandon a képernyőkép engedélyt kér, a bemenet-szimuláció korlátozott lehet.

## Ami még kell
- **Claude API-kulcs**: platform.claude.com → API Keys (a Claude.ai-előfizetés nem ugyanaz, az API külön fizetős).
- **OBS Studio 28+** (nem kötelező): Eszközök → WebSocket-kiszolgáló beállításai → „WebSocket-kiszolgáló engedélyezése”, port 4455, jelszó. Ezt a jelszót írd be a Ga-Ag-ba.
