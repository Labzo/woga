// Kölcsönző adatmodell és számítások. Tiszta függvények, DOM nélkül, hogy tesztelhetők legyenek.

export const KINDS = ['physical', 'digital'] as const;
export type Kind = (typeof KINDS)[number];

export const CATEGORIES = ['book', 'device', 'tool', 'sport', 'ebook', 'license', 'account', 'file', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Melyik kategória melyik fajtához tartozik alapból (a felület ezzel ajánl). */
export const DIGITAL_CATEGORIES: readonly Category[] = ['ebook', 'license', 'account', 'file'];

export interface Item {
  id: string;
  name: string;
  kind: Kind;
  category: Category;
  /** Fizikainál a példányok száma, digitálisnál az egyszerre kiadható hozzáférések száma. */
  copies: number;
  /** Leltári szám / azonosító, vagy üres. */
  code: string;
  note: string;
}

export interface Member {
  id: string;
  name: string;
  /** Elérhetőség szabad szövegként (e-mail, Viber stb.), vagy üres. */
  contact: string;
  note: string;
}

export interface Loan {
  id: string;
  itemId: string;
  memberId: string;
  /** ÉÉÉÉ-HH-NN */
  start: string;
  due: string;
  /** Visszahozás (vagy digitális lejárat) napja, üres, ha még kint van. */
  returned: string;
  /** Digitális kölcsönzés, amely a határidő elteltével magától lejárt. */
  expired: boolean;
}

export interface Data { v: 1; items: Item[]; members: Member[]; loans: Loan[] }

export const MAX_ITEMS = 2000;
export const MAX_MEMBERS = 2000;
export const MAX_LOANS = 20000;
export const MAX_COPIES = 999;
export const SOON_DAYS = 3;
export const DEFAULT_DAYS: Record<Kind, number> = { physical: 14, digital: 30 };

export const emptyData = (): Data => ({ v: 1, items: [], members: [], loans: [] });

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseDate(s: string): Date | null {
  if (!DATE_RE.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null;
}

/** A helyi naptári nap ÉÉÉÉ-HH-NN alakban. */
export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  if (!d) return s;
  return new Date(d.getTime() + n * 86400000).toISOString().slice(0, 10);
}

/** Napok a-tól b-ig (negatív, ha b korábbi), vagy null. */
export function daysBetween(a: string, b: string): number | null {
  const x = parseDate(a), y = parseDate(b);
  if (!x || !y) return null;
  return Math.round((y.getTime() - x.getTime()) / 86400000);
}

export const isOut = (l: Loan) => l.returned === '';

export type LoanStatus = 'out' | 'soon' | 'overdue' | 'returned' | 'expired';

export function loanStatus(l: Loan, todayStr: string): LoanStatus {
  if (!isOut(l)) return l.expired ? 'expired' : 'returned';
  const n = daysBetween(todayStr, l.due);
  if (n === null) return 'out';
  if (n < 0) return 'overdue';
  if (n <= SOON_DAYS) return 'soon';
  return 'out';
}

/** Szabad példányok / hozzáférések száma. */
export function available(item: Item, loans: Loan[]): number {
  let out = 0;
  for (const l of loans) if (l.itemId === item.id && isOut(l)) out++;
  return Math.max(0, item.copies - out);
}

/**
 * A lejárt digitális kölcsönzéseket lezárja (a hozzáférés visszajár).
 * A fizikaiak maradnak „késésben”, amíg vissza nem hozzák.
 */
export function expireDigital(data: Data, todayStr: string): { data: Data; changed: number } {
  const kinds = new Map(data.items.map(i => [i.id, i.kind]));
  let changed = 0;
  const loans = data.loans.map(l => {
    if (!isOut(l) || kinds.get(l.itemId) !== 'digital') return l;
    const n = daysBetween(todayStr, l.due);
    if (n === null || n >= 0) return l;
    changed++;
    return { ...l, returned: l.due, expired: true };
  });
  return { data: changed ? { ...data, loans } : data, changed };
}

export interface Counts { items: number; copies: number; out: number; overdue: number; members: number }

export function counts(data: Data, todayStr: string): Counts {
  let copies = 0, out = 0, overdue = 0;
  for (const i of data.items) copies += i.copies;
  for (const l of data.loans) {
    if (!isOut(l)) continue;
    out++;
    if (loanStatus(l, todayStr) === 'overdue') overdue++;
  }
  return { items: data.items.length, copies, out, overdue, members: data.members.length };
}

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, 'hu');
export const sortByName = <T extends { name: string }>(xs: T[]): T[] => [...xs].sort(byName);

/** Kint lévők: a legsürgősebb (legkorábbi határidő) elöl. */
export function activeLoans(loans: Loan[]): Loan[] {
  return loans.filter(isOut).sort((a, b) => a.due.localeCompare(b.due) || a.start.localeCompare(b.start));
}

/** Lezártak: a legutóbb visszahozott elöl. */
export function history(loans: Loan[], limit = 100): Loan[] {
  return loans.filter(l => !isOut(l)).sort((a, b) => b.returned.localeCompare(a.returned)).slice(0, limit);
}

// ---------- Ellenőrzés ----------

export type ItemError = 'name' | 'copies' | 'code' | 'note' | 'copiesLow' | 'full';
export interface ItemDraft { name: string; kind: string; category: string; copies: string; code: string; note: string }

export function validateItem(d: ItemDraft, data: Data, editingId: string | null): { ok: true; item: Omit<Item, 'id'> } | { ok: false; error: ItemError } {
  const name = d.name.trim();
  if (name.length < 2 || name.length > 80) return { ok: false, error: 'name' };
  const copies = Number(d.copies.trim());
  if (!Number.isInteger(copies) || copies < 1 || copies > MAX_COPIES) return { ok: false, error: 'copies' };
  const code = d.code.trim();
  if (code.length > 40) return { ok: false, error: 'code' };
  const note = d.note.trim();
  if (note.length > 300) return { ok: false, error: 'note' };
  if (editingId) {
    const out = data.loans.filter(l => l.itemId === editingId && isOut(l)).length;
    if (copies < out) return { ok: false, error: 'copiesLow' };
  } else if (data.items.length >= MAX_ITEMS) return { ok: false, error: 'full' };
  const kind: Kind = d.kind === 'digital' ? 'digital' : 'physical';
  const category = (CATEGORIES as readonly string[]).includes(d.category) ? (d.category as Category) : 'other';
  return { ok: true, item: { name, kind, category, copies, code, note } };
}

export type MemberError = 'name' | 'contact' | 'note' | 'full';
export interface MemberDraft { name: string; contact: string; note: string }

export function validateMember(d: MemberDraft, data: Data, editing: boolean): { ok: true; member: Omit<Member, 'id'> } | { ok: false; error: MemberError } {
  const name = d.name.trim();
  if (name.length < 2 || name.length > 80) return { ok: false, error: 'name' };
  const contact = d.contact.trim();
  if (contact.length > 100) return { ok: false, error: 'contact' };
  const note = d.note.trim();
  if (note.length > 300) return { ok: false, error: 'note' };
  if (!editing && data.members.length >= MAX_MEMBERS) return { ok: false, error: 'full' };
  return { ok: true, member: { name, contact, note } };
}

export type LoanError = 'item' | 'member' | 'start' | 'due' | 'none' | 'full';
export interface LoanDraft { itemId: string; memberId: string; start: string; due: string }

export function validateLoan(d: LoanDraft, data: Data): { ok: true; loan: Omit<Loan, 'id'> } | { ok: false; error: LoanError } {
  const item = data.items.find(i => i.id === d.itemId);
  if (!item) return { ok: false, error: 'item' };
  if (!data.members.some(m => m.id === d.memberId)) return { ok: false, error: 'member' };
  if (!parseDate(d.start)) return { ok: false, error: 'start' };
  const n = daysBetween(d.start, d.due);
  if (n === null || n < 0 || n > 3660) return { ok: false, error: 'due' };
  if (available(item, data.loans) < 1) return { ok: false, error: 'none' };
  if (data.loans.length >= MAX_LOANS) return { ok: false, error: 'full' };
  return { ok: true, loan: { itemId: item.id, memberId: d.memberId, start: d.start, due: d.due, returned: '', expired: false } };
}

// ---------- Beolvasás, mentés ----------

const ID_RE = /^[a-z0-9]{4,32}$/i;

export function newId(): string {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v));
const arr = (x: unknown, k: string): unknown[] => {
  const v = x && typeof x === 'object' ? (x as Record<string, unknown>)[k] : undefined;
  return Array.isArray(v) ? v : [];
};

/** Beolvasott vagy importált adat ellenőrzése; a hibás vagy gazdátlan tételeket eldobja. */
export function sanitize(x: unknown): Data {
  const out = emptyData();
  const seen = new Set<string>();
  const uid = (v: unknown) => {
    let id = typeof v === 'string' && ID_RE.test(v) ? v : newId();
    while (seen.has(id)) id = newId();
    seen.add(id);
    return id;
  };
  const itemIds = new Map<string, string>();
  for (const r of arr(x, 'items').slice(0, MAX_ITEMS) as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object') continue;
    const v = validateItem({ name: str(r.name), kind: str(r.kind), category: str(r.category), copies: str(r.copies), code: str(r.code), note: str(r.note) }, emptyData(), null);
    if (!v.ok) continue;
    const id = uid(r.id);
    itemIds.set(str(r.id), id);
    out.items.push({ id, ...v.item });
  }
  const memberIds = new Map<string, string>();
  for (const r of arr(x, 'members').slice(0, MAX_MEMBERS) as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object') continue;
    const v = validateMember({ name: str(r.name), contact: str(r.contact), note: str(r.note) }, emptyData(), false);
    if (!v.ok) continue;
    const id = uid(r.id);
    memberIds.set(str(r.id), id);
    out.members.push({ id, ...v.member });
  }
  const outCount = new Map<string, number>();
  for (const r of arr(x, 'loans').slice(0, MAX_LOANS) as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object') continue;
    const itemId = itemIds.get(str(r.itemId)), memberId = memberIds.get(str(r.memberId));
    if (!itemId || !memberId) continue;
    const start = str(r.start), due = str(r.due), returned = str(r.returned);
    const n = daysBetween(start, due);
    if (n === null || n < 0) continue;
    if (returned !== '' && !parseDate(returned)) continue;
    if (returned === '') {
      const item = out.items.find(i => i.id === itemId)!;
      const c = outCount.get(itemId) ?? 0;
      if (c >= item.copies) continue;
      outCount.set(itemId, c + 1);
    }
    out.loans.push({ id: uid(r.id), itemId, memberId, start, due, returned, expired: returned !== '' && r.expired === true });
  }
  return out;
}

// ---------- CSV ----------

/** CSV-mező; a táblázatkezelő-képletként értelmezhető kezdést semlegesíti. */
export function csvCell(v: string | number): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: (string | number)[][]): string {
  // Pontosvessző: a magyar Excel ezt várja. BOM: hogy az ékezetek jól jelenjenek meg.
  return '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
