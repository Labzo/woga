import './style.css';
import { DICT } from './i18n';
import { EMPTY, FILENAME, OUTPUTS, faqText, lines, missing, parseFaq, render, sanitize, type Lang, type Output, type Profile, type Tone } from './model';

const KEY = 'diasge-v1';
const UI_LANG = 'diasge-lang';

let ui: Lang = (() => {
  try { const v = localStorage.getItem(UI_LANG); if (v === 'hu' || v === 'en') return v; } catch { /* */ }
  return navigator.language.toLowerCase().startsWith('hu') ? 'hu' : 'en';
})();
const t = () => DICT[ui];

let p: Profile = load();
let out: Output = 'prompt';

function load(): Profile {
  try { const r = localStorage.getItem(KEY); return r ? sanitize(JSON.parse(r)) : { ...EMPTY, lang: ui }; } catch { return { ...EMPTY, lang: ui }; }
}
function save(): void { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* */ } }

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e;
}
const msg = (m: string, err = false) => { const e = $('msg'); e.textContent = m; e.classList.toggle('err', err); };

function field(label: string, input: HTMLElement): HTMLElement {
  const w = el('div', 'f'); const l = el('label', '', label); l.htmlFor = input.id; w.append(l, input); return w;
}
type TextKey = 'assistant' | 'owner' | 'role' | 'audience' | 'contact' | 'model';
function input(k: TextKey, ph: string, max: number): HTMLInputElement {
  const i = el('input'); i.id = `f-${k}`; i.maxLength = max; i.placeholder = ph; i.value = p[k];
  i.addEventListener('input', () => { p[k] = i.value; changed(); }); return i;
}
function area(id: string, ph: string, rows: number, value: string, on: (v: string) => void, max = 20000): HTMLTextAreaElement {
  const a = el('textarea'); a.id = id; a.rows = rows; a.placeholder = ph; a.value = value; a.maxLength = max;
  a.addEventListener('input', () => { on(a.value); changed(); }); return a;
}
function select<T extends string>(id: string, opts: Record<T, string>, val: T, on: (v: T) => void): HTMLSelectElement {
  const s = el('select'); s.id = id;
  for (const [k, v] of Object.entries(opts) as [T, string][]) { const o = el('option', '', v); o.value = k; s.append(o); }
  s.value = val; s.addEventListener('change', () => { on(s.value as T); changed(); }); return s;
}

function renderForm(): void {
  const f = $<HTMLFormElement>('profile'); f.replaceChildren(); f.onsubmit = e => e.preventDefault();
  const sec = (title: string, ...kids: HTMLElement[]) => { const d = el('fieldset'); d.append(el('legend', '', title), ...kids); f.append(d); };
  const r1 = el('div', 'row');
  r1.append(
    field(t().fTone, select<Tone>('f-tone', t().tone, p.tone, v => { p.tone = v; })),
    field(t().fLang, select<Lang>('f-lang', { hu: 'Magyar', en: 'English' }, p.lang, v => { p.lang = v; })),
  );
  sec(t().sWho,
    field(t().fAssistant, input('assistant', t().fAssistantPh, 80)),
    field(t().fOwner, input('owner', t().fOwnerPh, 80)),
    field(t().fRole, input('role', t().fRolePh, 160)), r1);
  sec(t().sWhat,
    field(t().fPurpose, area('f-purpose', t().fPurposePh, 3, p.purpose, v => { p.purpose = v.trim(); }, 400)),
    field(t().fAudience, input('audience', t().fAudiencePh, 160)),
    field(t().fExpertise, area('f-expertise', 'Linux\nWindows', 3, p.expertise.join('\n'), v => { p.expertise = lines(v); }, 2000)));
  sec(t().sRules,
    field(t().fDos, area('f-dos', t().fDosPh, 3, p.dos.join('\n'), v => { p.dos = lines(v); }, 2000)),
    field(t().fDonts, area('f-donts', t().fDontsPh, 3, p.donts.join('\n'), v => { p.donts = lines(v); }, 2000)),
    field(t().fContact, input('contact', t().fContactPh, 160)));
  sec(t().sKnow,
    field(t().fKnowledge, area('f-knowledge', '', 6, p.knowledge, v => { p.knowledge = v.trim(); })),
    field(t().fFaq, area('f-faq', t().fFaqPh, 6, faqText(p.faq, p.lang), v => { p.faq = parseFaq(v); }, 30000)),
    field(t().fModel, input('model', 'llama3.2', 60)));
}

function renderOutputs(): void {
  const bar = $('outputs'); bar.replaceChildren();
  for (const o of OUTPUTS) {
    const b = el('button', 'chip', t().out[o]); b.type = 'button'; b.setAttribute('aria-pressed', String(out === o));
    b.onclick = () => { out = o; changed(); }; bar.append(b);
  }
  $('hint').textContent = t().hint[out];
}

function renderOut(): void {
  const m = missing(p);
  const pre = $('out');
  pre.textContent = m ? t().miss[m] : render(sanitize(p), out);
  pre.classList.toggle('muted', !!m);
  ($('dl') as HTMLButtonElement).disabled = !!m; ($('copy') as HTMLButtonElement).disabled = !!m;
}

function renderStatic(): void {
  document.documentElement.lang = ui;
  document.querySelectorAll<HTMLElement>('[data-t]').forEach(n => { const v = (t() as Record<string, unknown>)[n.dataset.t!]; if (typeof v === 'string') n.textContent = v; });
  $('lang').textContent = t().langButton; $('dl').textContent = t().dl; $('copy').textContent = t().copy;
  $('export').textContent = t().export; $('importLabel').querySelector('span')!.textContent = t().import; $('reset').textContent = t().reset;
}

function changed(): void { save(); renderOutputs(); renderOut(); }
function all(): void { renderStatic(); renderForm(); changed(); }

function download(name: string, text: string, type = 'text/plain'): void {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); msg(t().saved(name));
}

function ask(question: string): Promise<boolean> {
  return new Promise(resolve => {
    const d = el('dialog', 'ask'); const row = el('div', 'row');
    const ok = el('button', 'danger', t().yes); ok.type = 'button';
    const no = el('button', 'alt', t().cancel); no.type = 'button';
    const done = (v: boolean) => { d.close(); d.remove(); resolve(v); };
    ok.onclick = () => done(true); no.onclick = () => done(false);
    d.addEventListener('cancel', e => { e.preventDefault(); done(false); });
    row.append(ok, no); d.append(el('p', '', question), row); document.body.append(d); d.showModal(); no.focus();
  });
}

$('lang').addEventListener('click', () => { ui = ui === 'hu' ? 'en' : 'hu'; try { localStorage.setItem(UI_LANG, ui); } catch { /* */ } all(); });
$('dl').addEventListener('click', () => { const q = sanitize(p); download(FILENAME[out](q), render(q, out), out === 'json' ? 'application/json' : 'text/markdown'); });
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(render(sanitize(p), out)); msg(t().copied); } catch { msg(t().copyFail, true); } });
$('export').addEventListener('click', () => { const q = sanitize(p); download(FILENAME.json(q), JSON.stringify({ app: 'DiAsGe', profile: q }, null, 2), 'application/json'); });
$<HTMLInputElement>('import').addEventListener('change', async ev => {
  const inp = ev.target as HTMLInputElement; const file = inp.files?.[0]; inp.value = ''; if (!file) return;
  try {
    const j = JSON.parse(await file.text());
    if (j?.app !== 'DiAsGe' || !j.profile) throw new Error('not diasge');
    p = sanitize(j.profile); all(); msg(t().importOk);
  } catch { msg(t().importBad, true); }
});
$('reset').addEventListener('click', async () => { if (await ask(t().resetAsk)) { p = { ...EMPTY, lang: ui }; all(); } });

all();
