# Változásnapló

## v0.2.0 (fejlesztés alatt)
- Bővítményfelület (`src/plugins.ts`): alap Ga-Ag + játékonkénti bővítmények (saját parancsok, állapotadat, játékspecifikus tudás, indítás/leállítás). Leírás: docs/BOVITMENYEK.md.
- Bővítményválasztó a „Játék” részben. Első bővítmény: Általános (a v0.1 működése).
- openBVE-bővítmény: GaagObve.dll vonat-bővítmény (gyors helyi vezérlő: célsebesség, piros jelzőnél és állomáson megáll, ajtó, menetrend szerinti indulás, emberi átvétel karral) + Ga-Ag oldali parancsok (obve_cel, obve_indulj, obve_allj, obve_veszfek, obve_auto_indulas). Leírás: docs/OPENBVE.md.

## 0.1.0 (2026-12-30) – első fejlesztői béta
- Ügynök-hurok a Claude computer use eszközkészlettel (Opus 5.6 / Sonnet 5.6 / Haiku 5.5), kötegelt műveletek, hiba után megáll a köteg.
- Képernyőkép (fő kijelző, 1280/1366/1920 px), egér és billentyű, nagyítás.
- Vészleállítás: Ctrl+Alt+End.
- Jegyzet és epizódok: N lépésenként új beszélgetés a jegyzetből; folytatás játéknév szerint.
- OBS felvétel automatikus indítása/leállítása (obs-websocket 5).
- Költségkijelzés és -keret, lépésszám-korlát, olvasási szünet.
- Magyar és angol (US) felület.
