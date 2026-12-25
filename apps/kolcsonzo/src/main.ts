import './style.css';
import qrcode from 'qrcode-generator';
import { DICT, type Lang } from './i18n';
import {
  CATEGORIES, DEFAULT_DAYS, DIGITAL_CATEGORIES, KINDS, activeLoans, addDays, available, counts, daysBetween, emptyData,
  expireDigital, history, isOut, loanStatus, newId, sanitize, sortByName, toCsv, today, validateItem, validateLoan, validateMember,
  type Data, type Item, type Kind, type Loan, type Member,
} from './model';

const KEY = 'kolcsonzo-v1';
const LANG_KEY = 'kolcsonzo-lang';
type Tab = 'loans' | 'items' | 'members' | 'history';
const TABS: Tab[] = ['loans', 'items', 'members', 'history'];

let lang: Lang = (() => {
  try { const v = localStorage.getItem(LANG_KEY); if (v === 'hu' || v === 'en') return v; } catch { /* */ }
  return navigator.language.toLowerCase().startsWith('hu') ? 'hu' : 'en';
})();
const t = () => DICT[lang];

let data: Data = load();
let tab: Tab = 'loans';
let editingItem: string | null = null;
let editingMember: string | null = null;
let query = '';

function load(): Data {
  try { const r = localStorage.getItem(KEY); return r ? sanitize(JSON.parse(r)) : emptyData(); } catch { return emptyData(); }
}
function save(): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { showErr(t().storeErr); return false; }
}

/** Lejárt digitális kölcsönzések lezárása (indításkor és naponta). */
function expire(): void {
  const r = expireDigital(data, today());
  if (r.changed) { data = r.data; save(); showErr(t().expiredNote(r.changed), true); }
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function btn(text: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', cls, text); b.type = 'button'; b.onclick = onClick; return b;
}
function showErr(msg: string, ok = false): void { const e = $('err'); e.textContent = msg; e.classList.toggle('ok', ok); }

const itemById = (id: string) => data.items.find(i => i.id === id);
const memberById = (id: string) => data.members.find(m => m.id === id);
const match = (...xs: string[]) => !query || xs.some(x => x.toLowerCase().includes(query.toLowerCase()));

/** Saját megerősítő ablak (a Tauri-webview nem minden rendszeren mutatja a window.confirm-ot). */
function ask(question: string, yes: string, danger = true): Promise<boolean> {
  return new Promise(resolve => {
    const d = el('dialog', 'ask');
    const row = el('div', 'row');
    const done = (v: boolean) => { d.close(); d.remove(); resolve(v); };
    const ok = btn(yes, danger ? 'danger' : '', () => done(true));
    const no = btn(t().cancel, 'alt', () => done(false));
    d.addEventListener('cancel', e => { e.preventDefault(); done(false); });
    row.append(ok, no); d.append(el('p', '', question), row); document.body.append(d); d.showModal(); no.focus();
  });
}

function field(label: string, input: HTMLElement, cls = ''): HTMLElement {
  const w = el('div', `f ${cls}`.trim());
  const l = el('label', '', label); l.htmlFor = input.id;
  w.append(l, input); return w;
}
function input(id: string, value = '', type = 'text', max?: number): HTMLInputElement {
  const i = el('input'); i.id = id; i.type = type; i.value = value; if (max) i.maxLength = max; return i;
}
function select(id: string, opts: [string, string][], value: string): HTMLSelectElement {
  const s = el('select'); s.id = id;
  for (const [v, l] of opts) { const o = el('option', '', l); o.value = v; s.append(o); }
  s.value = value; return s;
}

function table(heads: string[], rows: HTMLTableRowElement[]): HTMLElement {
  const wrap = el('div', 'table-wrap');
  const tbl = wrap.appendChild(el('table'));
  const h = el('tr'); for (const x of heads) h.append(el('th', '', x));
  tbl.appendChild(el('thead')).append(h);
  tbl.appendChild(el('tbody')).append(...rows);
  return wrap;
}
function tr(...cells: (string | HTMLElement)[]): HTMLTableRowElement {
  const r = el('tr');
  for (const c of cells) { const td = el('td'); if (typeof c === 'string') td.textContent = c; else td.append(c); r.append(td); }
  return r;
}

function statusCell(l: Loan): HTMLElement {
  const s = loanStatus(l, today());
  const span = el('span', `st st-${s}`, t().status[s]);
  const w = el('span'); w.append(span);
  if (s === 'overdue') w.append(el('br'), el('span', 'meta', t().daysLate(-(daysBetween(today(), l.due) ?? 0))));
  if (s === 'soon') w.append(el('br'), el('span', 'meta', t().dueIn(daysBetween(today(), l.due) ?? 0)));
  return w;
}

// ---------- Fejléc, összesítő, figyelmeztetés ----------

function renderStatic(): void {
  document.documentElement.lang = lang;
  document.querySelectorAll<HTMLElement>('[data-t]').forEach(n => {
    const v = (t() as Record<string, unknown>)[n.dataset.t!];
    if (typeof v === 'string') n.textContent = v;
  });
  $('lang').textContent = t().langButton;
  $('export').textContent = t().export;
  $('importLabel').querySelector('span')!.textContent = t().import;
  $('csvItems').textContent = t().csvItems;
  $('csvLoans').textContent = t().csvLoans;
  $('reset').textContent = t().reset;
}

function renderSum(): void {
  const c = counts(data, today());
  const box = $('sum'); box.replaceChildren();
  for (const k of ['items', 'out', 'overdue', 'members'] as const) {
    const s = el('div', `stat${k === 'overdue' && c.overdue ? ' bad' : ''}`);
    s.append(el('span', 'meta', t().stat[k]), el('b', '', String(c[k])));
    box.append(s);
  }
}

function renderAttn(): void {
  const d = today();
  const list = activeLoans(data.loans).filter(l => { const s = loanStatus(l, d); return s === 'overdue' || s === 'soon'; });
  const box = $('attn'); box.replaceChildren(el('h2', '', `⏰ ${t().attnTitle}`));
  if (!list.length) { box.append(el('p', 'meta', t().attnNone)); return; }
  const ul = el('ul');
  for (const l of list) {
    const s = loanStatus(l, d), n = daysBetween(d, l.due) ?? 0;
    const li = el('li', s === 'overdue' ? 'late' : '');
    li.textContent = `${itemById(l.itemId)?.name ?? '?'} · ${memberById(l.memberId)?.name ?? '?'} · ${s === 'overdue' ? t().daysLate(-n) : t().dueIn(n)}`;
    ul.append(li);
  }
  box.append(ul);
}

function renderTabs(): void {
  const bar = $('tabs'); bar.replaceChildren();
  for (const k of TABS) {
    const b = btn(t().tabs[k], 'chip', () => { tab = k; query = ''; showErr(''); render(); });
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(tab === k)); b.setAttribute('aria-pressed', String(tab === k));
    bar.append(b);
  }
}

function searchBox(): HTMLElement {
  const s = input('q', query, 'search', 60); s.placeholder = t().search; s.className = 'search';
  s.oninput = () => { query = s.value; const pos = s.selectionStart; renderView(); const n = $<HTMLInputElement>('q'); n.focus(); n.setSelectionRange(pos, pos); };
  return s;
}

// ---------- Kölcsönzések ----------

function giveForm(): HTMLElement {
  const f = el('form', 'card'); f.noValidate = true;
  f.append(el('h2', '', t().give), el('p', 'meta', t().giveHelp));
  if (!data.items.length || !data.members.length) { f.append(el('p', '', t().noItems)); return f; }
  const items = sortByName(data.items);
  const itemSel = select('gItem', items.map(i => {
    const a = available(i, data.loans);
    return [i.id, `${i.name}${i.code ? ` (${i.code})` : ''} · ${a > 0 ? t().ofCopies(a, i.copies) : t().noneFree}`];
  }), (items.find(i => available(i, data.loans) > 0) ?? items[0]).id);
  const memSel = select('gMember', sortByName(data.members).map(m => [m.id, m.name]), sortByName(data.members)[0].id);
  const start = input('gStart', today(), 'date');
  const due = input('gDue', '', 'date');
  const setDue = () => { const k: Kind = itemById(itemSel.value)?.kind ?? 'physical'; due.value = addDays(start.value || today(), DEFAULT_DAYS[k]); };
  setDue();
  itemSel.onchange = setDue; start.onchange = setDue;
  const r1 = el('div', 'row'); r1.append(field(t().fItem, itemSel, 'grow'), field(t().fMember, memSel, 'grow'));
  const r2 = el('div', 'row'); r2.append(field(t().fStart, start), field(t().fDue, due));
  const sub = el('button', '', t().giveBtn); sub.type = 'submit'; r2.append(sub);
  f.append(r1, r2);
  f.onsubmit = ev => {
    ev.preventDefault();
    const v = validateLoan({ itemId: itemSel.value, memberId: memSel.value, start: start.value, due: due.value }, data);
    if (!v.ok) { showErr(t().loanErr[v.error]); return; }
    data.loans = [...data.loans, { id: newId(), ...v.loan }];
    showErr('');
    if (save()) render();
  };
  return f;
}

function viewLoans(): HTMLElement[] {
  const out: HTMLElement[] = [giveForm()];
  const list = activeLoans(data.loans).filter(l => match(itemById(l.itemId)?.name ?? '', memberById(l.memberId)?.name ?? '', itemById(l.itemId)?.code ?? ''));
  out.push(searchBox());
  if (!list.length) { out.push(el('p', 'empty', t().emptyLoans)); return out; }
  out.push(table([t().th.item, t().th.member, t().th.start, t().th.due, t().th.status, t().th.act], list.map(l => {
    const i = itemById(l.itemId), m = memberById(l.memberId);
    const act = el('span', 'act');
    act.append(
      btn(t().extend, 'alt small', () => { data.loans = data.loans.map(x => x.id === l.id ? { ...x, due: addDays(x.due, 7) } : x); if (save()) render(); }),
      btn(t().back, 'small', async () => {
        if (!(await ask(t().backAsk(i?.name ?? '?', m?.name ?? '?'), t().back, false))) return;
        data.loans = data.loans.map(x => x.id === l.id ? { ...x, returned: today() } : x);
        if (save()) render();
      }),
    );
    const row = tr(i?.name ?? '?', m?.name ?? '?', l.start, l.due, statusCell(l), act);
    const s = loanStatus(l, today());
    if (s === 'overdue') row.className = 'late-row'; else if (s === 'soon') row.className = 'soon-row';
    return row;
  })));
  return out;
}

// ---------- Tárgyak ----------

function itemForm(): HTMLElement {
  const f = el('form', 'card'); f.noValidate = true;
  const cur = editingItem ? itemById(editingItem) ?? null : null;
  if (editingItem && !cur) editingItem = null;
  f.append(el('h2', '', cur ? t().itemEdit : t().itemAdd));
  const name = input('iName', cur?.name ?? '', 'text', 80);
  const kind = select('iKind', KINDS.map(k => [k, t().kind[k]]), cur?.kind ?? 'physical');
  const cat = select('iCat', CATEGORIES.map(c => [c, t().cat[c]]), cur?.category ?? 'book');
  const copies = input('iCopies', String(cur?.copies ?? 1), 'number'); copies.min = '1'; copies.max = '999'; copies.step = '1'; copies.inputMode = 'numeric';
  const code = input('iCode', cur?.code ?? '', 'text', 40);
  const note = input('iNote', cur?.note ?? '', 'text', 300);
  // A kategória választása a fajtát is ajánlja (e-könyv, licenc → digitális).
  cat.onchange = () => { kind.value = DIGITAL_CATEGORIES.includes(cat.value as never) ? 'digital' : 'physical'; };
  const r1 = el('div', 'row'); r1.append(field(t().fName, name, 'grow'), field(t().fCat, cat), field(t().fKind, kind));
  const r2 = el('div', 'row'); r2.append(field(t().fCopies, copies), field(t().fCode, code, 'grow'));
  const r3 = el('div', 'row'); r3.append(field(t().fNote, note, 'grow'));
  const b = el('div', 'row');
  const sub = el('button', '', cur ? t().saveEdit : t().save); sub.type = 'submit'; b.append(sub);
  if (cur) b.append(btn(t().cancel, 'alt', () => { editingItem = null; showErr(''); render(); }));
  f.append(r1, r2, r3, b);
  f.onsubmit = ev => {
    ev.preventDefault();
    const v = validateItem({ name: name.value, kind: kind.value, category: cat.value, copies: copies.value, code: code.value, note: note.value }, data, cur?.id ?? null);
    if (!v.ok) { showErr(t().itemErr[v.error]); ({ name, copies, copiesLow: copies, code, note } as Record<string, HTMLElement>)[v.error]?.focus(); return; }
    const item: Item = { id: cur?.id ?? newId(), ...v.item };
    data.items = cur ? data.items.map(i => (i.id === cur.id ? item : i)) : [...data.items, item];
    editingItem = null; showErr('');
    if (save()) render();
  };
  return f;
}

function viewItems(): HTMLElement[] {
  const out: HTMLElement[] = [searchBox()];
  const list = sortByName(data.items).filter(i => match(i.name, i.code, i.note, t().cat[i.category]));
  if (!data.items.length) out.push(el('p', 'empty', t().emptyItems));
  else if (list.length) {
    out.push(table([t().th.name, t().th.cat, t().th.avail, t().th.code, t().th.act], list.map(i => {
      const nm = el('span'); nm.append(el('b', '', i.name), el('br'), el('span', 'meta', t().kind[i.kind]));
      if (i.note) nm.append(el('span', 'meta', ` · ${i.note}`));
      const act = el('span', 'act');
      act.append(
        btn(t().label, 'alt small', () => showLabels([i])),
        btn(t().edit, 'alt small', () => { editingItem = i.id; showErr(''); render(); $('iName').scrollIntoView({ block: 'center' }); $('iName').focus({ preventScroll: true }); }),
        btn(t().del, 'alt small', async () => {
          if (data.loans.some(l => l.itemId === i.id && isOut(l))) { showErr(t().delBlocked); return; }
          if (!(await ask(t().delItemAsk(i.name), t().del))) return;
          data.items = data.items.filter(x => x.id !== i.id);
          data.loans = data.loans.filter(l => l.itemId !== i.id);
          if (editingItem === i.id) editingItem = null;
          if (save()) render();
        }),
      );
      return tr(nm, t().cat[i.category], t().ofCopies(available(i, data.loans), i.copies), i.code || '–', act);
    })));
    const lb = el('div', 'row'); lb.append(btn(t().labelsAll, 'alt', () => showLabels(sortByName(data.items)))); out.push(lb);
  }
  out.push(itemForm());
  return out;
}

// ---------- Tagok ----------

function memberForm(): HTMLElement {
  const f = el('form', 'card'); f.noValidate = true;
  const cur = editingMember ? memberById(editingMember) ?? null : null;
  if (editingMember && !cur) editingMember = null;
  f.append(el('h2', '', cur ? t().memberEdit : t().memberAdd));
  const name = input('mName', cur?.name ?? '', 'text', 80);
  const contact = input('mContact', cur?.contact ?? '', 'text', 100);
  const note = input('mNote', cur?.note ?? '', 'text', 300);
  const r1 = el('div', 'row'); r1.append(field(t().fName, name, 'grow'), field(t().fContact, contact, 'grow'));
  const r2 = el('div', 'row'); r2.append(field(t().fNote, note, 'grow'));
  const b = el('div', 'row');
  const sub = el('button', '', cur ? t().saveEdit : t().save); sub.type = 'submit'; b.append(sub);
  if (cur) b.append(btn(t().cancel, 'alt', () => { editingMember = null; showErr(''); render(); }));
  f.append(r1, r2, b);
  f.onsubmit = ev => {
    ev.preventDefault();
    const v = validateMember({ name: name.value, contact: contact.value, note: note.value }, data, !!cur);
    if (!v.ok) { showErr(t().memberErr[v.error]); ({ name, contact, note } as Record<string, HTMLElement>)[v.error]?.focus(); return; }
    const m: Member = { id: cur?.id ?? newId(), ...v.member };
    data.members = cur ? data.members.map(x => (x.id === cur.id ? m : x)) : [...data.members, m];
    editingMember = null; showErr('');
    if (save()) render();
  };
  return f;
}

function viewMembers(): HTMLElement[] {
  const out: HTMLElement[] = [searchBox()];
  const list = sortByName(data.members).filter(m => match(m.name, m.contact, m.note));
  if (!data.members.length) out.push(el('p', 'empty', t().emptyMembers));
  else if (list.length) {
    out.push(table([t().th.name, t().th.contact, t().th.out, t().th.act], list.map(m => {
      const has = data.loans.filter(l => l.memberId === m.id && isOut(l)).map(l => itemById(l.itemId)?.name ?? '?');
      const nm = el('span'); nm.append(el('b', '', m.name)); if (m.note) nm.append(el('br'), el('span', 'meta', m.note));
      const act = el('span', 'act');
      act.append(
        btn(t().edit, 'alt small', () => { editingMember = m.id; showErr(''); render(); $('mName').scrollIntoView({ block: 'center' }); $('mName').focus({ preventScroll: true }); }),
        btn(t().del, 'alt small', async () => {
          if (has.length) { showErr(t().delBlocked); return; }
          if (!(await ask(t().delMemberAsk(m.name), t().del))) return;
          data.members = data.members.filter(x => x.id !== m.id);
          data.loans = data.loans.filter(l => l.memberId !== m.id);
          if (editingMember === m.id) editingMember = null;
          if (save()) render();
        }),
      );
      return tr(nm, m.contact || '–', has.join(', ') || '–', act);
    })));
  }
  out.push(memberForm());
  return out;
}

// ---------- Előzmények ----------

function viewHistory(): HTMLElement[] {
  const out: HTMLElement[] = [searchBox()];
  const list = history(data.loans, 500).filter(l => match(itemById(l.itemId)?.name ?? '', memberById(l.memberId)?.name ?? ''));
  if (!list.length) { out.push(el('p', 'empty', t().emptyHistory)); return out; }
  out.push(table([t().th.item, t().th.member, t().th.start, t().th.due, t().th.returned, t().th.status],
    list.map(l => tr(itemById(l.itemId)?.name ?? '?', memberById(l.memberId)?.name ?? '?', l.start, l.due, l.returned, statusCell(l)))));
  return out;
}

// ---------- QR-címkék ----------

function qrSvg(text: string): SVGSVGElement {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 2, size = n + m * 2;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`); svg.setAttribute('class', 'qr'); svg.setAttribute('shape-rendering', 'crispEdges');
  const bg = document.createElementNS(NS, 'rect'); bg.setAttribute('width', String(size)); bg.setAttribute('height', String(size)); bg.setAttribute('fill', '#fff');
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', '#000');
  svg.append(bg, p);
  return svg;
}

function showLabels(items: Item[]): void {
  const box = $('labels'); box.replaceChildren();
  const head = el('div', 'labels-head no-print');
  head.append(el('h2', '', t().labelsTitle), el('p', 'meta', t().labelsHelp),
    btn(t().print, '', () => window.print()), btn(t().close, 'alt', () => { box.hidden = true; document.body.classList.remove('printing'); }));
  const grid = el('div', 'label-grid');
  for (const i of items) {
    const c = el('div', 'label');
    c.append(qrSvg(`KOLCSONZO:${i.id}`), el('b', '', i.name), el('span', '', i.code || i.id));
    grid.append(c);
  }
  box.append(head, grid); box.hidden = false; document.body.classList.add('printing');
  box.scrollTop = 0;
}

// ---------- Fő renderelés ----------

function renderView(): void {
  const v = $('view');
  v.replaceChildren(...(tab === 'loans' ? viewLoans() : tab === 'items' ? viewItems() : tab === 'members' ? viewMembers() : viewHistory()));
}

function render(): void { renderStatic(); renderSum(); renderAttn(); renderTabs(); renderView(); }

function download(name: string, content: string, type: string): void {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$('lang').addEventListener('click', () => {
  lang = lang === 'hu' ? 'en' : 'hu';
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* */ }
  render();
});

$('export').addEventListener('click', () => download(`kolcsonzo-mentes-${today()}.json`, JSON.stringify({ app: 'Kölcsönző', ...data }, null, 2), 'application/json'));

$('csvItems').addEventListener('click', () => download(`kolcsonzo-targyak-${today()}.csv`, toCsv([t().csvItemsHead,
  ...sortByName(data.items).map(i => [i.name, t().kind[i.kind], t().cat[i.category], i.copies, available(i, data.loans), i.code, i.note])]), 'text/csv'));

$('csvLoans').addEventListener('click', () => download(`kolcsonzo-kolcsonzesek-${today()}.csv`, toCsv([t().csvLoansHead,
  ...[...data.loans].sort((a, b) => b.start.localeCompare(a.start)).map(l => [itemById(l.itemId)?.name ?? '?', memberById(l.memberId)?.name ?? '?', l.start, l.due, l.returned, t().status[loanStatus(l, today())]])]), 'text/csv'));

$<HTMLInputElement>('import').addEventListener('change', async ev => {
  const inp = ev.target as HTMLInputElement;
  const file = inp.files?.[0]; inp.value = '';
  if (!file) return;
  let parsed: Data;
  try { parsed = sanitize(JSON.parse(await file.text())); } catch { parsed = emptyData(); }
  const n = parsed.items.length + parsed.members.length + parsed.loans.length;
  if (!n) { showErr(t().importBad); return; }
  const have = data.items.length + data.members.length + data.loans.length;
  if (have && !(await ask(t().importAsk(n), t().import))) return;
  data = parsed; editingItem = editingMember = null; query = '';
  if (save()) { expire(); render(); showErr(t().importOk(n), true); }
});

$('reset').addEventListener('click', async () => {
  if (!(data.items.length + data.members.length + data.loans.length) || !(await ask(t().resetAsk, t().reset))) return;
  data = emptyData(); editingItem = editingMember = null; query = ''; save(); render();
});

// Ha az app napokig nyitva marad, a határidők és a figyelmeztetések frissüljenek.
let lastDay = today();
setInterval(() => { if (today() !== lastDay) { lastDay = today(); expire(); render(); } }, 60_000);

expire();
render();
