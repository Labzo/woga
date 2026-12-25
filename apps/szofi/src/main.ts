import './style.css';
import { DICT, type Lang } from './i18n';
import {
  CATEGORIES, SOON_DAYS, daysUntil, newId, rollForward, sanitize, sortItems, today, totals, validate,
  type Category, type Data, type Item,
} from './model';

const KEY = 'szofi-v1';
const LANG_KEY = 'szofi-lang';

let lang: Lang = (() => {
  try { const v = localStorage.getItem(LANG_KEY); if (v === 'hu' || v === 'en') return v; } catch { /* */ }
  return navigator.language.toLowerCase().startsWith('hu') ? 'hu' : 'en';
})();
const t = () => DICT[lang];

let data: Data = load();
let filter: 'all' | Category = 'all';
let editing: string | null = null;

function load(): Data {
  try { const r = localStorage.getItem(KEY); return r ? sanitize(JSON.parse(r)) : { v: 1, items: [] }; } catch { return { v: 1, items: [] }; }
}
function save(): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { showErr(t().storeErr); return false; }
}

/** Elmúlt megújulási dátumokat a következőre léptet (indításkor és naponta). */
function roll(): void {
  const d = today();
  let changed = false;
  data.items = data.items.map(i => {
    const r = i.renews ? rollForward(i.renews, i.period, d) : i.renews;
    if (r !== i.renews) changed = true;
    return r === i.renews ? i : { ...i, renews: r };
  });
  if (changed) save();
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const money = (n: number) => new Intl.NumberFormat(lang === 'hu' ? 'hu-HU' : 'en-US', { maximumFractionDigits: 0 }).format(Math.round(n));
function showErr(msg: string, ok = false): void { const e = $('err'); e.textContent = msg; e.classList.toggle('ok', ok); }

/** Saját megerősítő ablak (a Tauri-webview nem minden rendszeren mutatja a window.confirm-ot). */
function ask(question: string, yes: string): Promise<boolean> {
  return new Promise(resolve => {
    const d = el('dialog', 'ask');
    const p = el('p', '', question);
    const row = el('div', 'row');
    const ok = el('button', 'danger', yes); ok.type = 'button';
    const no = el('button', 'alt', t().cancel); no.type = 'button';
    const done = (v: boolean) => { d.close(); d.remove(); resolve(v); };
    ok.onclick = () => done(true); no.onclick = () => done(false);
    d.addEventListener('cancel', e => { e.preventDefault(); done(false); });
    row.append(ok, no); d.append(p, row); document.body.append(d); d.showModal(); no.focus();
  });
}

function renderStatic(): void {
  document.documentElement.lang = lang;
  document.querySelectorAll<HTMLElement>('[data-t]').forEach(n => {
    const v = (t() as Record<string, unknown>)[n.dataset.t!];
    if (typeof v === 'string') n.textContent = v;
  });
  $('lang').textContent = t().langButton;
  $('export').textContent = t().export;
  $('importLabel').querySelector('span')!.textContent = t().import;
  $('reset').textContent = t().reset;
}

function renderSum(): void {
  const s = totals(data.items);
  const box = $('sum'); box.replaceChildren();
  for (const [label, val] of [[t().monthTotal, `${money(s.month)} Ft`], [t().yearTotal, `${money(s.year)} Ft`], [t().count, String(data.items.length)]]) {
    const c = el('div', 'stat'); c.append(el('span', 'meta', label), el('b', '', val)); box.append(c);
  }
}

function renderSoon(): void {
  const d = today();
  const soon = sortItems(data.items).filter(i => { const n = daysUntil(i.renews, d); return n !== null && n >= 0 && n <= SOON_DAYS; });
  const box = $('soon'); box.replaceChildren(el('h2', '', `⏰ ${t().soonTitle}`));
  if (!soon.length) { box.append(el('p', 'meta', t().soonNone)); return; }
  const ul = el('ul');
  for (const i of soon) ul.append(el('li', '', `${i.name} · ${money(i.price)} ${i.period === 'year' ? t().perYear : t().perMonth} · ${t().inDays(daysUntil(i.renews, d)!)}`));
  box.append(ul);
}

function renderFilters(): void {
  const bar = $('filters'); bar.replaceChildren();
  const present = new Set(data.items.map(i => i.category));
  if (filter !== 'all' && !present.has(filter)) filter = 'all';
  const keys: ('all' | Category)[] = ['all', ...CATEGORIES.filter(c => present.has(c))];
  if (keys.length <= 2) { bar.hidden = true; return; }
  bar.hidden = false;
  for (const k of keys) {
    const b = el('button', 'chip', k === 'all' ? t().all : t().cat[k]); b.type = 'button';
    b.setAttribute('aria-pressed', String(filter === k));
    b.onclick = () => { filter = k; render(); };
    bar.append(b);
  }
}

function renderList(): void {
  const tbl = $<HTMLTableElement>('list'); tbl.replaceChildren();
  const d = today();
  const rows = sortItems(data.items).filter(i => filter === 'all' || i.category === filter);
  const empty = $('empty');
  empty.hidden = rows.length > 0;
  empty.textContent = data.items.length ? t().emptyFilter : t().empty;
  if (!rows.length) return;
  const head = el('tr');
  for (const k of ['name', 'cat', 'price', 'renews', 'act'] as const) head.append(el('th', '', t().th[k]));
  tbl.appendChild(el('thead')).append(head);
  const body = tbl.appendChild(el('tbody'));
  for (const i of rows) {
    const tr = el('tr');
    const name = el('td'); name.append(el('b', '', i.name));
    if (i.link) {
      const a = el('a', 'meta', t().manage); a.href = i.link; a.target = '_blank'; a.rel = 'noopener noreferrer';
      name.append(el('br'), a);
    }
    const price = el('td', 'num', `${money(i.price)} ${i.period === 'year' ? t().perYear : t().perMonth}`);
    if (i.period === 'year') price.append(el('br'), el('span', 'meta', t().aboutMonth(money(i.price / 12))));
    const ren = el('td', '', i.renews || '–');
    const n = daysUntil(i.renews, d);
    if (n !== null && n >= 0 && n <= SOON_DAYS) { ren.append(el('br'), el('span', 'hamar', `⏰ ${t().inDays(n)}`)); tr.className = 'soon-row'; }
    const act = el('td', 'act');
    const e = el('button', 'alt small', t().edit); e.type = 'button'; e.onclick = () => startEdit(i);
    const x = el('button', 'alt small', t().del); x.type = 'button';
    x.onclick = async () => { if (await ask(t().delAsk(i.name), t().del)) { data.items = data.items.filter(z => z.id !== i.id); if (editing === i.id) editing = null; save(); render(); } };
    act.append(e, x);
    tr.append(name, el('td', '', t().cat[i.category]), price, ren, act);
    body.append(tr);
  }
}

function field(label: string, input: HTMLElement, cls = ''): HTMLElement {
  const w = el('div', `f ${cls}`.trim());
  const l = el('label', '', label); l.htmlFor = input.id;
  w.append(l, input); return w;
}

function renderForm(): void {
  const f = $<HTMLFormElement>('form'); f.replaceChildren();
  const cur = editing ? data.items.find(i => i.id === editing) ?? null : null;
  if (editing && !cur) editing = null;
  f.append(el('h2', '', cur ? t().formEdit : t().formAdd));
  const name = el('input'); name.id = 'fName'; name.name = 'name'; name.required = true; name.maxLength = 60; name.value = cur?.name ?? '';
  const cat = el('select'); cat.id = 'fCat'; cat.name = 'category';
  for (const c of CATEGORIES) { const o = el('option', '', t().cat[c]); o.value = c; cat.append(o); }
  cat.value = cur?.category ?? (filter !== 'all' ? filter : 'streaming');
  const price = el('input'); price.id = 'fPrice'; price.name = 'price'; price.type = 'number'; price.min = '0'; price.step = '1'; price.inputMode = 'numeric'; price.value = cur ? String(cur.price) : '';
  const per = el('select'); per.id = 'fPeriod'; per.name = 'period';
  for (const [v, l] of [['month', t().month], ['year', t().year]]) { const o = el('option', '', l); o.value = v; per.append(o); }
  per.value = cur?.period ?? 'month';
  const ren = el('input'); ren.id = 'fRenews'; ren.name = 'renews'; ren.type = 'date'; ren.value = cur?.renews ?? '';
  const link = el('input'); link.id = 'fLink'; link.name = 'link'; link.type = 'url'; link.maxLength = 200; link.placeholder = 'https://…'; link.value = cur?.link ?? '';
  const row1 = el('div', 'row'); row1.append(field(t().fName, name, 'grow'), field(t().fCat, cat));
  const row2 = el('div', 'row'); row2.append(field(t().fPrice, price), field(t().fPeriod, per), field(t().fRenews, ren));
  const btns = el('div', 'row');
  const sub = el('button', '', cur ? t().saveEdit : t().save); sub.type = 'submit';
  btns.append(sub);
  if (cur) { const c = el('button', 'alt', t().cancel); c.type = 'button'; c.onclick = () => { editing = null; showErr(''); render(); }; btns.append(c); }
  f.append(row1, row2, field(t().fLink, link, 'grow'), btns);
  f.onsubmit = ev => {
    ev.preventDefault();
    const v = validate({ name: name.value, category: cat.value, price: price.value || '0', period: per.value, renews: ren.value, link: link.value }, data.items.length, !!cur);
    if (!v.ok) {
      showErr(t().err[v.error]);
      ({ name, price, renews: ren, link } as Record<string, HTMLElement | undefined>)[v.error]?.focus();
      return;
    }
    const item: Item = { id: cur?.id ?? newId(), ...v.item, renews: v.item.renews ? rollForward(v.item.renews, v.item.period, today()) : '' };
    data.items = cur ? data.items.map(i => (i.id === cur.id ? item : i)) : [...data.items, item];
    editing = null; showErr('');
    if (save()) render();
  };
}

function startEdit(i: Item): void {
  editing = i.id; showErr(''); renderForm();
  $('form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('fName').focus({ preventScroll: true });
}

function render(): void { renderStatic(); renderSum(); renderSoon(); renderFilters(); renderList(); renderForm(); }

$('lang').addEventListener('click', () => {
  lang = lang === 'hu' ? 'en' : 'hu';
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* */ }
  render();
});

$('export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ app: 'Szo-Fi', ...data }, null, 2)], { type: 'application/json' });
  const a = el('a'); a.href = URL.createObjectURL(blob); a.download = `szofi-mentes-${today()}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$<HTMLInputElement>('import').addEventListener('change', async ev => {
  const inp = ev.target as HTMLInputElement;
  const file = inp.files?.[0]; inp.value = '';
  if (!file) return;
  let parsed: Data;
  try { parsed = sanitize(JSON.parse(await file.text())); } catch { parsed = { v: 1, items: [] }; }
  if (!parsed.items.length) { showErr(t().importBad); return; }
  if (data.items.length && !(await ask(t().importAsk(parsed.items.length), t().import))) return;
  data = parsed; editing = null; filter = 'all'; roll();
  if (save()) { render(); showErr(t().importOk(parsed.items.length), true); }
});

$('reset').addEventListener('click', async () => {
  if (!data.items.length || !(await ask(t().resetAsk, t().reset))) return;
  data = { v: 1, items: [] }; editing = null; filter = 'all'; save(); render();
});

// Ha az app napokig nyitva marad, a dátumok és a „hamarosan” lista frissüljön.
let lastDay = today();
setInterval(() => { if (today() !== lastDay) { lastDay = today(); roll(); render(); } }, 60_000);

roll();
render();
