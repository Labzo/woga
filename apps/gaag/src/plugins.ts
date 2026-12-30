// Ga-Ag bővítmények (pluginok). Az alap Ga-Ag minden játékkal megy (képernyőkép + egér/billentyű);
// bővítmény csak ott kell, ahol a játék többet kíván: saját adatforrás (telemetria, pályaadat),
// saját parancsok a Ga-Ag gondolkodó motorjának, gyors helyi vezérlő, játékspecifikus tudás (KRESZ, vasúti jelzők).
// Leírás és minta: docs/BOVITMENYEK.md
import type Anthropic from '@anthropic-ai/sdk';
import type { Lang, RunConfig } from './agent.ts';
import { obvePlugin } from './plugins/obve.ts';

export interface PluginTool {
  /** A Claude-nak adott eszköz (strict JSON-séma). A név egyedi legyen, pl. „obve_fek”. */
  def: Anthropic.Beta.BetaTool;
  /** Lefuttatja a hívást, és a Claude-nak visszaadott szöveget adja. Hibánál dobjon. */
  run(input: unknown): Promise<string>;
}

export interface GaagPlugin {
  /** Rövid, állandó azonosító (beállításokban, jegyzetben tároljuk). */
  id: string;
  name: Record<Lang, string>;
  about: Record<Lang, string>;
  /** Játékspecifikus tudás a rendszerpromptba (angolul; a modell így követi legjobban). */
  prompt?(c: RunConfig): string;
  /** Saját parancsok a Claude-nak. Futás közben a lista nem változhat (gyorsítótár). */
  tools?: PluginTool[];
  /** Kell-e a képernyőképes computer eszköztár (szimulátorban is kell: menük, kép, felvétel). */
  computer?: boolean;
  /** Indításkor: kapcsolódás adatforráshoz, helyi vezérlő indítása. Hibánál dobjon. */
  start?(c: RunConfig): Promise<void>;
  /** Minden kör végén friss állapot szövegesen (pl. sebesség, korlát, következő jelző). null = nincs. */
  status?(): Promise<string | null>;
  /** Leálláskor (vészleállításkor is): helyi vezérlő megállítása, jármű megfékezése. */
  stop?(): Promise<void>;
}

/** Az alap mód: nincs külön adat, csak a képernyő. Körökre osztott, kalandjáték, sztoris játék. */
export const GENERIC: GaagPlugin = {
  id: 'altalanos',
  name: { hu: 'Általános (bármely játék)', en: 'General (any game)' },
  about: {
    hu: 'Képernyőkép + egér és billentyű. Kalandjáték, vizuális regény, körökre osztott és lassabb sztoris játék.',
    en: 'Screenshot + mouse and keyboard. Adventure, visual novel, turn-based and slower story games.',
  },
  computer: true,
};

/** A telepített bővítmények. Új bővítmény: fájl a src/plugins/ alá, és ide egy sor. */
export const PLUGINS: GaagPlugin[] = [GENERIC, obvePlugin()];

export function pluginById(id: string | undefined): GaagPlugin {
  return PLUGINS.find((p) => p.id === id) ?? GENERIC;
}
