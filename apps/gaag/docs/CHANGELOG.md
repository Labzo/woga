# Változásnapló

## v0.2.0 (fejlesztés alatt)
- Bővítményfelület (`src/plugins.ts`): alap Ga-Ag + játékonkénti bővítmények (saját parancsok, állapotadat, játékspecifikus tudás, indítás/leállítás). Leírás: docs/BOVITMENYEK.md.
- Bővítményválasztó a „Játék” részben. Első bővítmény: Általános (a v0.1 működése).

## 0.1.0 (2026-12-30) – első fejlesztői béta
- Ügynök-hurok a Claude computer use eszközkészlettel (Opus 5.6 / Sonnet 5.6 / Haiku 5.5), kötegelt műveletek, hiba után megáll a köteg.
- Képernyőkép (fő kijelző, 1280/1366/1920 px), egér és billentyű, nagyítás.
- Vészleállítás: Ctrl+Alt+End.
- Jegyzet és epizódok: N lépésenként új beszélgetés a jegyzetből; folytatás játéknév szerint.
- OBS felvétel automatikus indítása/leállítása (obs-websocket 5).
- Költségkijelzés és -keret, lépésszám-korlát, olvasási szünet.
- Magyar és angol (US) felület.
