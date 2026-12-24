// Szo-Fi adatmodell és számítások. Tiszta függvények, DOM nélkül, hogy tesztelhetők legyenek.

export const CATEGORIES = ['internet', 'mobile', 'streaming', 'cloud', 'software', 'app', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Period = 'month' | 'year';

export interface Item {
  id: string;
  name: string;
  category: Category;
  /** Díj forintban, a megadott időszakra. */
  price: number;
  period: Period;
  /** Következő megújulás, ÉÉÉÉ-HH-NN, vagy üres. */
  renews: string;
  /** Lemondási / kezelési link (https://), vagy üres. */
  link: string;
}

export interface Data { v: 1; items: Item[] }

export const MAX_ITEMS = 200;
export const SOON_DAYS = 7;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function monthly(i: Pick<Item, 'price' | 'period'>): number {
  return i.period === 'year' ? i.price / 12 : i.price;
}

export function totals(items: Item[]): { month: number; year: number; byCategory: Partial<Record<Category, number>> } {
  const byCategory: Partial<Record<Category, number>> = {};
  let month = 0;
  for (const i of items) {
    const m = monthly(i);
    month += m;
    byCategory[i.category] = (byCategory[i.category] ?? 0) + m;
  }
  return { month, year: month * 12, byCategory };
}

function parseDate(s: string): Date | null {
  if (!DATE_RE.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null;
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** A helyi naptári nap ÉÉÉÉ-HH-NN alakban. */
export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Napok a mai naptól a megújulásig (negatív: elmúlt), vagy null, ha nincs dátum. */
export function daysUntil(renews: string, todayStr: string): number | null {
  const a = parseDate(renews), b = parseDate(todayStr);
  if (!a || !b) return null;
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}

/** Egy időszakkal léptet, a hónap végét levágva (jan. 31. → feb. 28.). */
function addPeriod(d: Date, period: Period): Date {
  const y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate();
  const ty = period === 'year' ? y + 1 : y + Math.floor((m + 1) / 12);
  const tm = period === 'year' ? m : (m + 1) % 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ty, tm, Math.min(day, last)));
}

/**
 * Az elmúlt megújulási dátumot a következő jövőbeli (vagy mai) időpontra lépteti.
 * Az eredeti napot tartja (jan. 31. → feb. 28. → márc. 31.), nem csúszik.
 */
export function rollForward(renews: string, period: Period, todayStr: string): string {
  const start = parseDate(renews), t = parseDate(todayStr);
  if (!start || !t || start >= t) return renews;
  const y = start.getUTCFullYear(), m = start.getUTCMonth(), day = start.getUTCDate();
  for (let k = 1; k < 1200; k++) {
    const months = period === 'year' ? 12 * k : k;
    const ty = y + Math.floor((m + months) / 12), tm = (m + months) % 12;
    const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
    const next = new Date(Date.UTC(ty, tm, Math.min(day, last)));
    if (next >= t) return fmt(next);
  }
  return fmt(addPeriod(t, period));
}

export function sortItems(items: Item[]): Item[] {
  return [...items].sort((a, b) => (a.renews || '9999').localeCompare(b.renews || '9999') || a.name.localeCompare(b.name));
}

export type FieldError = 'name' | 'price' | 'renews' | 'link' | 'full';

export interface Draft { name: string; category: string; price: string; period: string; renews: string; link: string }

/** Űrlapadat ellenőrzése; hibánál a hibás mező kulcsát adja vissza. */
export function validate(d: Draft, count: number, editing: boolean): { ok: true; item: Omit<Item, 'id'> } | { ok: false; error: FieldError } {
  const name = d.name.trim();
  if (name.length < 2 || name.length > 60) return { ok: false, error: 'name' };
  const price = Number(d.price.replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(price) || price < 0 || price > 10_000_000) return { ok: false, error: 'price' };
  const renews = d.renews.trim();
  if (renews !== '' && !parseDate(renews)) return { ok: false, error: 'renews' };
  const link = d.link.trim();
  if (link !== '' && (!/^https:\/\/\S+$/i.test(link) || link.length > 200)) return { ok: false, error: 'link' };
  if (!editing && count >= MAX_ITEMS) return { ok: false, error: 'full' };
  const category = (CATEGORIES as readonly string[]).includes(d.category) ? (d.category as Category) : 'other';
  return { ok: true, item: { name, category, price: Math.round(price * 100) / 100, period: d.period === 'year' ? 'year' : 'month', renews, link } };
}

/** Beolvasott vagy importált adat ellenőrzése; a hibás tételeket eldobja. */
export function sanitize(x: unknown): Data {
  const raw = (x && typeof x === 'object' && Array.isArray((x as Data).items)) ? (x as Data).items : [];
  const items: Item[] = [];
  const seen = new Set<string>();
  for (const r of raw.slice(0, MAX_ITEMS)) {
    if (!r || typeof r !== 'object') continue;
    const v = validate({
      name: String(r.name ?? ''), category: String(r.category ?? ''), price: String(r.price ?? ''),
      period: String(r.period ?? ''), renews: String(r.renews ?? ''), link: String(r.link ?? ''),
    }, 0, true);
    if (!v.ok) continue;
    let id = typeof r.id === 'string' && /^[a-z0-9]{4,32}$/i.test(r.id) ? r.id : newId();
    while (seen.has(id)) id = newId();
    seen.add(id);
    items.push({ id, ...v.item });
  }
  return { v: 1, items };
}

export function newId(): string {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}
