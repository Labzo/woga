// openBVE-bővítmény: a Ga-Ag openBVE-híd (bovitmenyek/openbve, GaagObve.dll) vezeti a vonatot képkockánként,
// a Claude irányít: célsebesség, indulás, megállás, vészfék, átvétel/átadás. Csak 127.0.0.1:47800.
import type { GaagPlugin, PluginTool } from '../plugins.ts';

export const OBVE_URL = 'http://127.0.0.1:47800';
type Fetch = (url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

async function call(f: Fetch, path: string, body?: unknown): Promise<string> {
  const r = await f(OBVE_URL + path, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`openBVE-híd: HTTP ${r.status} ${t}`);
  let j: unknown;
  try { j = JSON.parse(t); } catch { throw new Error(`openBVE-híd: érvénytelen válasz: ${t.slice(0, 200)}`); }
  if (j && typeof j === 'object' && 'error' in j) throw new Error(`openBVE-híd: ${(j as { error: string }).error}`);
  return t;
}

const obj = (props: Record<string, unknown>, req: string[]) => ({ type: 'object' as const, properties: props, required: req, additionalProperties: false });

export function obvePlugin(f: Fetch = (u, i) => fetch(u, i)): GaagPlugin {
  const cmd = (body: Record<string, unknown>) => call(f, '/parancs', body);
  const tools: PluginTool[] = [
    {
      def: { name: 'obve_cel', description: 'Set the cruising speed (km/h) the autopilot holds when the line is clear. Never above the line speed limit you see on screen or in the owner\'s notes.', input_schema: obj({ kmh: { type: 'number' } }, ['kmh']), strict: true },
      run: (i) => cmd({ cmd: 'cel', kmh: (i as { kmh: number }).kmh }),
    },
    {
      def: { name: 'obve_indulj', description: 'Depart / continue: the autopilot accelerates to the cruising speed and stops by itself at red signals and at the next scheduled station.', input_schema: obj({}, []), strict: true },
      run: () => cmd({ cmd: 'indulj' }),
    },
    {
      def: { name: 'obve_allj', description: 'Normal (service brake) stop as soon as possible. Use obve_indulj to continue.', input_schema: obj({}, []), strict: true },
      run: () => cmd({ cmd: 'allj' }),
    },
    {
      def: { name: 'obve_veszfek', description: 'Emergency brake. Only for real danger (obstacle, passed a red signal, wrong direction).', input_schema: obj({}, []), strict: true },
      run: () => cmd({ cmd: 'veszfek' }),
    },
    {
      def: { name: 'obve_auto_indulas', description: 'be=true: after the dwell time the train departs from stations by itself (default). be=false: it waits for obve_indulj.', input_schema: obj({ be: { type: 'boolean' } }, ['be']), strict: true },
      run: (i) => cmd({ cmd: 'auto_indulas', be: (i as { be: boolean }).be }),
    },
  ];
  return {
    id: 'openbve',
    name: { hu: 'openBVE (vonat)', en: 'openBVE (train)' },
    about: {
      hu: 'A Ga-Ag openBVE-híd (vonat-bővítmény) vezeti a vonatot: jelzőnél és állomáson magától áll meg, ajtót nyit-zár. A Claude a sebességet és a menetet irányítja. Telepítés: docs/OPENBVE.md',
      en: 'The Ga-Ag openBVE bridge (train plugin) drives: it stops by itself at red signals and stations and works the doors. Claude sets speed and manages the run. Setup: docs/OPENBVE.md',
    },
    computer: true,
    tools,
    prompt: () => [
      'You are driving a train in openBVE. The Ga-Ag bridge plugin in the train is the autopilot: every frame it works the power and brake handles, holds your cruising speed, stops before red signals (aspect 0) and at the stopping point of each scheduled station, opens and closes the doors, and departs when the timetable allows.',
      'Your role: the driver in charge. Read the state block after each turn. Set the cruising speed with obve_cel to respect the line speed limits shown on screen, on signs, in the timetable or in the owner\'s notes; lower it before curves and limits ahead. Use obve_allj or obve_veszfek if something is wrong.',
      'Do NOT press the power, brake or reverser keys yourself: the bridge hands control back to the human the moment a handle moves. Use the keyboard only for menus, camera views and in-game messages.',
      'If "vezet" is "ember", the owner has taken over: do not drive; watch, keep notes, and call megallas with ok="kesz" if they want to continue alone.',
      'For a good recording: depart smoothly, keep a steady speed, and mention each station in your notes.',
    ].join('\n'),
    async start() {
      await call(f, '/allapot');
      await cmd({ cmd: 'atvesz' });
    },
    async status() {
      return await call(f, '/allapot');
    },
    async stop() {
      // Leálláskor (vészleállításkor is) normál fékezéssel megáll, és állva tartja a vonatot.
      // Az ember bármelyik kar megmozdításával visszakapja a vezetést.
      await cmd({ cmd: 'allj' });
    },
  };
}
