import './style.css';
import Anthropic from '@anthropic-ai/sdk';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { DICT } from './i18n';
import { play, type Effort, type Lang, type LogEvent, type ModelId, type RunConfig, type Shot } from './agent';
import { Obs } from './obs';
import { PLUGINS, pluginById } from './plugins';

const KEY = 'gaag-v1';
const UI_LANG = 'gaag-lang';
const IN_TAURI = '__TAURI_INTERNALS__' in window;

interface Saved {
  apiKey: string; model: ModelId; effort: Effort; maxEdge: number;
  obsUrl: string; obsPass: string; obsAuto: boolean;
  gName: string; gKind: 'pc' | 'browser'; gNotes: string; gSave: boolean;
  /** bővítmény azonosítója (plugins.ts) */
  plugin: string;
  readPause: number; maxTurns: number; budget: number; perEpisode: number;
  /** játéknév → ügynök-jegyzet */
  notes: Record<string, string>;
}
const DEF: Saved = {
  apiKey: '', model: 'claude-opus-5-6', effort: 'medium', maxEdge: 1366,
  obsUrl: 'ws://127.0.0.1:4455', obsPass: '', obsAuto: true,
  gName: '', gKind: 'pc', gNotes: '', gSave: true, plugin: 'altalanos',
  readPause: 3, maxTurns: 300, budget: 5, perEpisode: 25, notes: {},
};

let ui: Lang = (() => {
  try { const v = localStorage.getItem(UI_LANG); if (v === 'hu' || v === 'en') return v; } catch { /* */ }
  return navigator.language.toLowerCase().startsWith('hu') ? 'hu' : 'en';
})();
const t = () => DICT[ui];
let s: Saved = load();
let running = false;
let solo = false;
const obs = new Obs();

function load(): Saved {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null');
    const x = { ...DEF, ...(r && typeof r === 'object' ? r : {}) } as Saved;
    if (!['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5'].includes(x.model)) x.model = DEF.model;
    if (!['low', 'medium', 'high'].includes(x.effort)) x.effort = DEF.effort;
    if (!x.notes || typeof x.notes !== 'object') x.notes = {};
    x.plugin = pluginById(x.plugin).id;
    return x;
  } catch { return { ...DEF }; }
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* */ } };

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e;
}
const msg = (m: string, err = false) => { const e = $('msg'); e.textContent = m; e.classList.toggle('err', err); };

type K = keyof Saved;
function field(label: string, input: HTMLElement, help?: string): HTMLElement {
  const w = el('div', 'f'); const l = el('label', '', label); l.htmlFor = input.id; w.append(l, input);
  if (help) w.append(el('small', 'help', help));
  return w;
}
function inp(id: K, type = 'text', ph = ''): HTMLInputElement {
  const i = el('input'); i.id = `f-${id}`; i.type = type; i.placeholder = ph; i.value = String(s[id] ?? '');
  i.addEventListener('input', () => { (s as any)[id] = type === 'number' ? Number(i.value) : i.value; save(); });
  return i;
}
function check(id: K | null, label: string, val: boolean, on: (v: boolean) => void): HTMLElement {
  const w = el('label', 'chk'); const c = el('input'); c.type = 'checkbox'; c.checked = val; if (id) c.id = `f-${id}`;
  c.addEventListener('change', () => { on(c.checked); save(); }); w.append(c, document.createTextNode(' ' + label)); return w;
}
function select<T extends string | number>(id: K, opts: [T, string][], on: (v: string) => void): HTMLSelectElement {
  const sel = el('select'); sel.id = `f-${id}`;
  for (const [k, v] of opts) { const o = el('option', '', v); o.value = String(k); sel.append(o); }
  sel.value = String(s[id]); sel.addEventListener('change', () => { on(sel.value); save(); }); return sel;
}

function render(): void {
  document.documentElement.lang = ui;
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => { e.textContent = String((t() as any)[e.dataset.t!]); });
  $('lang').textContent = t().langButton;

  const a = $('settings'); a.replaceChildren(el('h2', '', t().sSettings));
  a.append(field(t().apiKey, inp('apiKey', 'password', 'sk-ant-…'), t().apiKeyHelp));
  const r1 = el('div', 'row');
  r1.append(
    field(t().model, select('model', Object.entries(t().modelOpt) as [string, string][], (v) => { s.model = v as ModelId; })),
    field(t().effort, select('effort', Object.entries(t().effortOpt) as [string, string][], (v) => { s.effort = v as Effort; })),
    field(t().maxEdge, select('maxEdge', [[1280, '1280 px'], [1366, '1366 px'], [1920, '1920 px']], (v) => { s.maxEdge = Number(v); })),
  );
  a.append(r1);
  const r2 = el('div', 'row');
  r2.append(field(t().obsUrl, inp('obsUrl')), field(t().obsPass, inp('obsPass', 'password')));
  const ob = el('button', 'alt', t().obsTest); ob.type = 'button';
  ob.onclick = async () => { try { await obs.connect(s.obsUrl, s.obsPass); msg(t().obsOk); } catch (e) { msg((e as Error).message, true); } };
  r2.append(ob);
  a.append(r2, check('obsAuto', t().obsAuto, s.obsAuto, (v) => { s.obsAuto = v; }));

  const g = $('game'); g.replaceChildren(el('h2', '', t().sGame));
  const r3 = el('div', 'row');
  const name = inp('gName'); name.addEventListener('input', renderNotes);
  r3.append(field(t().gName, name), field(t().gKind, select('gKind', Object.entries(t().gKindOpt) as [string, string][], (v) => { s.gKind = v as 'pc' | 'browser'; })));
  const pl = el('p', 'help', pluginById(s.plugin).about[ui]);
  const r3b = el('div', 'row');
  r3b.append(field(t().plugin, select('plugin', PLUGINS.map((p) => [p.id, p.name[ui]] as [string, string]), (v) => { s.plugin = v; pl.textContent = pluginById(v).about[ui]; })));
  const ta = el('textarea'); ta.id = 'f-gNotes'; ta.rows = 4; ta.placeholder = t().gNotesPh; ta.value = s.gNotes;
  ta.addEventListener('input', () => { s.gNotes = ta.value; save(); });
  g.append(r3, r3b, pl, field(t().gNotes, ta), check('gSave', t().gSave, s.gSave, (v) => { s.gSave = v; }), check(null, t().gSolo, solo, (v) => { solo = v; }));

  const r = $('run'); r.replaceChildren(el('h2', '', t().sRun));
  const r4 = el('div', 'row');
  r4.append(field(t().readPause, inp('readPause', 'number')), field(t().maxTurns, inp('maxTurns', 'number')), field(t().budget, inp('budget', 'number')), field(t().perEpisode, inp('perEpisode', 'number')));
  const go = el('button', '', t().start); go.id = 'go'; go.type = 'button'; go.onclick = start;
  const st = el('button', 'danger', t().stop); st.id = 'st'; st.type = 'button'; st.onclick = () => stopNow();
  const bar = el('div', 'row'); bar.append(go, st);
  r.append(r4, bar, el('p', 'status', ''));
  renderNotes();
  sync();
}

function renderNotes(): void {
  const n = $('notes'); n.replaceChildren(el('h2', '', t().notes));
  const pre = el('pre', 'notes', s.notes[s.gName] ?? ''); pre.id = 'notesText';
  const clr = el('button', 'alt small', t().notesClear); clr.type = 'button';
  clr.onclick = () => { delete s.notes[s.gName]; save(); renderNotes(); };
  const dl = el('button', 'alt small', t().notesSave); dl.type = 'button';
  dl.onclick = () => {
    const b = new Blob([`# ${s.gName}\n\n${s.notes[s.gName] ?? ''}\n`], { type: 'text/markdown' });
    const a = el('a'); a.href = URL.createObjectURL(b); a.download = `Ga-Ag_${s.gName.replace(/[^\p{L}\p{N}_-]+/gu, '_')}.md`; a.click();
  };
  const row = el('div', 'row'); row.append(clr, dl);
  n.append(pre, row);
}

function sync(): void {
  const go = $<HTMLButtonElement>('go'); const st = $<HTMLButtonElement>('st');
  if (go) go.disabled = running || !IN_TAURI;
  if (st) st.disabled = !running;
}

function logLine(e: LogEvent): void {
  const box = $('log');
  let line = '';
  if (e.kind === 'think') line = `💭 ${e.text}`;
  else if (e.kind === 'say') line = `💬 ${e.text}`;
  else if (e.kind === 'act') line = `${e.ok ? '🎮' : '❌'} ${e.name} ${e.input && Object.keys(e.input as object).length ? JSON.stringify(e.input) : ''} ${e.ok ? '' : e.out}`;
  else if (e.kind === 'turn') { document.querySelector('.status')!.textContent = t().status(e.turn, e.episode, e.usd); return; }
  else if (e.kind === 'end') line = `${t().end[e.reason]}${e.text ? ': ' + e.text : ''}`;
  const p = el('div', `l-${e.kind}`, line); box.append(p);
  while (box.childElementCount > 400) box.firstElementChild?.remove();
  box.scrollTop = box.scrollHeight;
}

async function stopNow(): Promise<void> { if (IN_TAURI) await invoke('leallitas', { ki: true }); }

async function start(): Promise<void> {
  if (!s.apiKey.trim()) return msg(t().errKey, true);
  if (!s.gName.trim()) return msg(t().errName, true);
  if (!solo) return msg(t().errSolo, true);
  msg('');
  running = true; sync();
  $('log').replaceChildren();
  await invoke('leallitas', { ki: false });

  const win = getCurrentWindow();
  for (let n = 5; n > 0; n--) { msg(t().countdown(n)); await new Promise((r) => setTimeout(r, 1000)); }
  msg('');
  await win.minimize();

  let recording = false;
  if (s.obsAuto) {
    try { if (!obs.connected) await obs.connect(s.obsUrl, s.obsPass); await obs.startRecord(); recording = true; }
    catch (e) { logLine({ kind: 'say', text: (e as Error).message }); }
  }

  const client = new Anthropic({ apiKey: s.apiKey.trim(), dangerouslyAllowBrowser: true });
  const cfg: RunConfig = {
    model: s.model, effort: s.effort, lang: ui,
    game: { name: s.gName.trim(), kind: s.gKind, notes: s.gNotes.trim(), allowSave: s.gSave },
    maxEdge: s.maxEdge, turnsPerEpisode: Math.max(5, s.perEpisode || 25), maxTurns: Math.max(1, s.maxTurns || 300),
    budgetUsd: Math.max(0.1, s.budget || 5), readPause: Math.min(15, Math.max(0, s.readPause ?? 3)), notes: s.notes[s.gName] ?? '',
  };
  const res = await play(cfg, {
    call: (req) => client.beta.messages.create(req),
    shot: (maxEdge) => invoke<Shot>('kepernyo', { maxEdge }),
    zoom: (region, maxEdge) => invoke<Shot>('nagyitas', { region, maxEdge }),
    act: (name, input) => invoke<string>('muvelet', { name, input }),
    stopped: () => invoke<boolean>('leallitva'),
    log: logLine,
    notes: (n) => { s.notes[cfg.game.name] = n; save(); const p = document.getElementById('notesText'); if (p) p.textContent = n; },
  }, pluginById(s.plugin));

  if (recording) { try { const f = await obs.stopRecord(); if (f) logLine({ kind: 'say', text: `OBS: ${f}` }); } catch (e) { logLine({ kind: 'say', text: (e as Error).message }); } }
  await win.unminimize(); await win.setFocus();
  running = false; sync();
  msg(`${t().end[res.reason]} · ${t().status(res.turns, 0, res.usd).split(' · ').filter((_, i) => i !== 1).join(' · ')}`, res.reason === 'hiba');
}

$('lang').addEventListener('click', () => { ui = ui === 'hu' ? 'en' : 'hu'; try { localStorage.setItem(UI_LANG, ui); } catch { /* */ } render(); });
if (IN_TAURI) listen('gaag-stop', () => logLine({ kind: 'end', reason: 'leallitva', text: 'Ctrl+Alt+End' }));
render();
if (!IN_TAURI) msg(t().web, true);
