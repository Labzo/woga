// Ga-Ag ügynök-hurok: képernyőkép → Claude (computer toolset) → egér/billentyű → újra.
// Függőségek injektálva (Deps), így Node-ban tesztelhető, Tauri nélkül.
import type Anthropic from '@anthropic-ai/sdk';
import { GENERIC, type GaagPlugin } from './plugins.ts';

type Msg = Anthropic.Beta.BetaMessage;
type Param = Anthropic.Beta.BetaMessageParam;
type Block = Anthropic.Beta.BetaContentBlockParam;

export type Lang = 'hu' | 'en';
export type ModelId = 'claude-opus-5-6' | 'claude-sonnet-5-6' | 'claude-haiku-5-5';
export type Effort = 'low' | 'medium' | 'high';

export interface GameProfile {
  name: string;
  kind: 'pc' | 'browser';
  /** Irányítás, cél, tudnivalók a felhasználótól (szabad szöveg). */
  notes: string;
  /** Szabad-e kézzel menteni a játékban. */
  allowSave: boolean;
}

export interface RunConfig {
  model: ModelId;
  effort: Effort;
  /** A napló és az összegzés nyelve. */
  lang: Lang;
  game: GameProfile;
  /** A képernyőkép hosszabbik oldala (px). */
  maxEdge: number;
  /** Ennyi kör után új beszélgetés indul a jegyzetből (kisebb költség). */
  turnsPerEpisode: number;
  maxTurns: number;
  budgetUsd: number;
  /** Párbeszédsor után ennyi másodpercet vár (felvételhez, olvasáshoz). */
  readPause: number;
  /** Korábbi jegyzet (folytatáshoz). */
  notes: string;
}

export interface Shot { data: string; width: number; height: number }

export interface Deps {
  call(req: Anthropic.Beta.MessageCreateParamsNonStreaming): Promise<Msg>;
  shot(maxEdge: number): Promise<Shot>;
  zoom(region: number[], maxEdge: number): Promise<Shot>;
  act(name: string, input: unknown): Promise<string>;
  stopped(): Promise<boolean>;
  log(e: LogEvent): void;
  notes?(text: string): void;
}

export type LogEvent =
  | { kind: 'think'; text: string }
  | { kind: 'say'; text: string }
  | { kind: 'act'; name: string; input: unknown; ok: boolean; out: string }
  | { kind: 'turn'; turn: number; episode: number; usd: number }
  | { kind: 'end'; reason: EndReason; text: string };

export type EndReason = 'kesz' | 'elakadtam' | 'veszely' | 'leallitva' | 'keret' | 'lepesek' | 'hiba' | 'elutasitas';

export interface Result { reason: EndReason; text: string; turns: number; usd: number; notes: string }

/** $ / 1M token (bemenet, kimenet) – platform.claude.com árlista, 2026-12. */
export const PRICES: Record<ModelId, [number, number]> = {
  'claude-opus-5-6': [4, 20],
  'claude-sonnet-5-6': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
};

export function costUsd(model: ModelId, u: Partial<Anthropic.Beta.BetaUsage> | undefined): number {
  if (!u) return 0;
  const [i, o] = PRICES[model];
  const inTok = (u.input_tokens ?? 0) + 1.25 * (u.cache_creation_input_tokens ?? 0) + 0.1 * (u.cache_read_input_tokens ?? 0);
  return (inTok * i + (u.output_tokens ?? 0) * o) / 1e6;
}

const TOOL_NOTES: Anthropic.Beta.BetaTool = {
  name: 'naplo',
  description: 'Replace your running notes for this playthrough. Write them in the language the system prompt names. Include: story so far (short), current objective, where you are, controls you have learned, anything that would help you continue after a restart. Call it at least every 10 turns and before calling megallas.',
  input_schema: { type: 'object', properties: { jegyzet: { type: 'string' } }, required: ['jegyzet'], additionalProperties: false },
  strict: true,
};
const TOOL_STOP: Anthropic.Beta.BetaTool = {
  name: 'megallas',
  description: 'Stop playing. ok="kesz": the game (or the requested part) is finished. ok="elakadtam": you are stuck after several real attempts. ok="veszely": the screen asks for something you must never do (purchase, login, online play, anything outside the game). uzenet: one or two sentences for the owner, in the language the system prompt names.',
  input_schema: {
    type: 'object',
    properties: { ok: { type: 'string', enum: ['kesz', 'elakadtam', 'veszely'] }, uzenet: { type: 'string' } },
    required: ['ok', 'uzenet'], additionalProperties: false,
  },
  strict: true,
};

export function systemPrompt(c: RunConfig, p: GaagPlugin = GENERIC): string {
  const extra = p.prompt?.(c)?.trim();
  const langName = c.lang === 'hu' ? 'Hungarian' : 'US English';
  return [
    `You are Ga-Ag, a gaming agent. You play a single-player video game on this computer for its owner, who bought the game and wants its story recorded on video (OBS is recording the screen). Your job is to make steady progress through the main story so the recording shows it well.`,
    ``,
    `Game: ${c.game.name || '(unnamed)'} (${c.game.kind === 'browser' ? 'runs in a web browser' : 'PC game'}).`,
    c.game.notes ? `Owner's notes about the game:\n${c.game.notes}` : `The owner gave no notes: learn the controls from the game's menus, tutorials and on-screen hints.`,
    ``,
    `How to play for a recording:`,
    `- Never skip cutscenes, intro videos or dialogue. When a new line of dialogue or story text appears, wait about ${c.readPause} seconds (the wait action) before advancing it, so a viewer can read it.`,
    `- Prefer the main story path. Explore only as much as progress needs.`,
    `- Do not change game settings, difficulty or graphics unless the owner's notes say so or the game cannot be played otherwise.`,
    c.game.allowSave ? `- Save the game when the game offers a manual save, at least at every new chapter or area.` : `- Do not use manual saves; the owner manages saves.`,
    `- Act like a calm, competent player. In real-time scenes, use hold_key for movement and short key presses; check the result with a screenshot.`,
    ``,
    `Hard limits (call megallas with ok="veszely" instead of doing any of these):`,
    `- No purchases or anything involving real money, no store pages.`,
    `- No sign-ins, passwords, account creation, or typing personal data.`,
    `- No online, multiplayer, co-op or chat features; no contact with other players.`,
    `- Do not leave the game: no other apps, no desktop, no system settings, no file manager. In a browser game, stay on the game's page.`,
    `- Never press Ctrl+Alt+End: that is the owner's emergency stop.`,
    ``,
    `Working method: after each group of actions, take a screenshot and check in one short sentence whether it worked. Group simple actions into one turn when you are confident. Keep your notes current with the naplo tool. Write notes and messages for the owner in ${langName}.`,
    ...(extra ? [``, `Game-specific knowledge (plugin "${p.id}"):`, extra] : []),
  ].join('\n');
}

function firstUser(c: RunConfig, notes: string, episode: number): Param {
  const parts = [
    episode === 1 && !notes ? 'Start playing. The game should already be on screen.' : 'Continue the playthrough. Your notes from before:',
  ];
  if (notes) parts.push(notes);
  parts.push('Take a screenshot first.');
  return { role: 'user', content: parts.join('\n\n') };
}

type ToolUse = { id: string; name: string; input: unknown; toolset_name?: string };

export async function play(c: RunConfig, d: Deps, p: GaagPlugin = GENERIC): Promise<Result> {
  const ptools = p.tools ?? [];
  const reserved = new Set(['naplo', 'megallas']);
  for (const t of ptools) {
    if (reserved.has(t.def.name)) throw new Error(`Plugin ${p.id}: tool name ${t.def.name} is taken.`);
    reserved.add(t.def.name);
  }
  if (await d.stopped()) return { reason: 'leallitva', text: '', turns: 0, usd: 0, notes: c.notes || '' };
  try {
    await p.start?.(c);
  } catch (err) {
    const text = `${p.id}: ${err instanceof Error ? err.message : String(err)}`;
    d.log({ kind: 'end', reason: 'hiba', text });
    return { reason: 'hiba', text, turns: 0, usd: 0, notes: c.notes || '' };
  }
  try {
    return await loop(c, d, p);
  } finally {
    try { await p.stop?.(); } catch (err) { d.log({ kind: 'say', text: `${p.id} stop: ${err instanceof Error ? err.message : String(err)}` }); }
  }
}

async function loop(c: RunConfig, d: Deps, p: GaagPlugin): Promise<Result> {
  const system = systemPrompt(c, p);
  const ptools = p.tools ?? [];
  const tools = [
    ...(p.computer !== false ? [{ type: 'computer_toolset_20260801' }] : []),
    TOOL_NOTES, TOOL_STOP, ...ptools.map((t) => t.def),
  ];
  let notes = c.notes || '';
  let usd = 0;
  let turn = 0;
  let episode = 0;

  const end = (reason: EndReason, text: string): Result => {
    d.log({ kind: 'end', reason, text });
    return { reason, text, turns: turn, usd, notes };
  };

  while (true) {
    episode++;
    const messages: Param[] = [firstUser(c, notes, episode)];
    let nudges = 0;
    for (let k = 0; k < c.turnsPerEpisode; k++) {
      if (await d.stopped()) return end('leallitva', '');
      if (turn >= c.maxTurns) return end('lepesek', '');
      if (usd >= c.budgetUsd) return end('keret', '');
      turn++;

      let msg: Msg;
      try {
        msg = await d.call({
          model: c.model,
          max_tokens: 16000,
          system,
          betas: ['server-side-fallback-2026-07-01', 'thinking-display-updates-2026-08-18'],
          fallbacks: 'default',
          thinking: { type: 'adaptive', display: 'updates' },
          output_config: { effort: c.effort },
          cache_control: { type: 'ephemeral' },
          tools,
          messages,
        } as Anthropic.Beta.MessageCreateParamsNonStreaming);
      } catch (err) {
        return end('hiba', err instanceof Error ? err.message : String(err));
      }
      usd += costUsd(c.model, msg.usage);
      d.log({ kind: 'turn', turn, episode, usd });
      messages.push({ role: 'assistant', content: msg.content as Block[] });

      for (const b of msg.content) {
        if (b.type === 'thinking' && b.thinking) d.log({ kind: 'think', text: b.thinking });
        if (b.type === 'text' && b.text.trim()) d.log({ kind: 'say', text: b.text });
      }
      if (msg.stop_reason === 'refusal') return end('elutasitas', String((msg.stop_details as { explanation?: string } | null)?.explanation ?? ''));
      if (msg.stop_reason === 'schema_enforcement_failed') {
        messages.pop();
        continue;
      }

      const uses = msg.content.filter((b) => b.type === 'tool_use') as unknown as ToolUse[];
      if (msg.stop_reason !== 'tool_use' || uses.length === 0) {
        if (++nudges > 2) return end('elakadtam', 'A modell nem adott több lépést.');
        messages.push({ role: 'user', content: 'Keep playing. Use the computer tools; if the game is finished or you cannot continue, call megallas.' });
        continue;
      }
      nudges = 0;

      const results: Block[] = [];
      let failed = false;
      let stop: { ok: EndReason; text: string } | null = null;
      for (const u of uses) {
        const comp = u.toolset_name === 'computer';
        const base = { type: 'tool_result' as const, tool_use_id: u.id, ...(comp ? { toolset_name: 'computer' } : {}) };
        if (failed) {
          results.push({ ...base, is_error: true, content: 'Not executed: an earlier computer action in this turn failed.' } as Block);
          continue;
        }
        if (!comp) {
          const inp = (u.input ?? {}) as Record<string, string>;
          if (u.name === 'naplo') {
            notes = String(inp.jegyzet ?? '');
            d.notes?.(notes);
            results.push({ ...base, content: 'OK' } as Block);
          } else if (u.name === 'megallas') {
            stop = { ok: (['kesz', 'elakadtam', 'veszely'].includes(inp.ok) ? inp.ok : 'elakadtam') as EndReason, text: String(inp.uzenet ?? '') };
            results.push({ ...base, content: 'OK' } as Block);
          } else {
            const pt = ptools.find((t) => t.def.name === u.name);
            if (!pt) {
              results.push({ ...base, is_error: true, content: `Unknown tool ${u.name}` } as Block);
            } else {
              try {
                const out = await pt.run(u.input);
                results.push({ ...base, content: out || 'OK' } as Block);
                d.log({ kind: 'act', name: u.name, input: u.input, ok: true, out });
              } catch (err) {
                const m = err instanceof Error ? err.message : String(err);
                results.push({ ...base, is_error: true, content: m } as Block);
                d.log({ kind: 'act', name: u.name, input: u.input, ok: false, out: m });
              }
            }
          }
          continue;
        }
        try {
          if (await d.stopped()) throw new Error('Stopped by the owner.');
          if (u.name === 'screenshot' || u.name === 'zoom') {
            const s = u.name === 'zoom'
              ? await d.zoom(((u.input as { region?: number[] })?.region) ?? [], c.maxEdge)
              : await d.shot(c.maxEdge);
            results.push({ ...base, content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: s.data } }] } as Block);
            d.log({ kind: 'act', name: u.name, input: u.input, ok: true, out: `${s.width}×${s.height}` });
          } else {
            const out = await d.act(u.name, u.input);
            results.push({ ...base, content: out || 'OK' } as Block);
            d.log({ kind: 'act', name: u.name, input: u.input, ok: true, out });
          }
        } catch (err) {
          failed = true;
          const m = err instanceof Error ? err.message : String(err);
          results.push({ ...base, is_error: true, content: m } as Block);
          d.log({ kind: 'act', name: u.name, input: u.input, ok: false, out: m });
        }
      }
      if (p.status) {
        try {
          const st = await p.status();
          if (st) results.push({ type: 'text', text: `[${p.id} status]\n${st}` });
        } catch (err) {
          d.log({ kind: 'say', text: `${p.id} status: ${err instanceof Error ? err.message : String(err)}` });
        }
      }
      messages.push({ role: 'user', content: results });
      if (stop) return end(stop.ok, stop.text);
      if (await d.stopped()) return end('leallitva', '');
    }
    // Új epizód: a hosszú beszélgetés helyett a jegyzetből folytatjuk.
  }
}
