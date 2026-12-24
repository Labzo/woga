// AdGe hirdetésszöveg-generátor: sablonokból, hálózat és AI nélkül. Tiszta függvények, tesztelhetők.

export type Lang = 'hu' | 'en';
export type Tone = 'friendly' | 'formal' | 'energetic';
export const PLATFORMS = {
  fbPost: { w: 1080, h: 1080, head: 40, body: 125 },
  igStory: { w: 1080, h: 1920, head: 40, body: 90 },
  fbAd: { w: 1200, h: 628, head: 40, body: 125 },
  googleDisplay: { w: 1200, h: 628, head: 30, body: 90 },
  xPost: { w: 1600, h: 900, head: 50, body: 230 },
} as const;
export type Platform = keyof typeof PLATFORMS;

export interface Brief {
  brand: string;
  offer: string;
  audience: string;
  benefits: string[];
  cta: string;
  extra: string;
  tone: Tone;
  platform: Platform;
  lang: Lang;
}

export interface AdText {
  headline: string; body: string; cta: string; hashtags: string[];
  /** A képre: előnyök külön sorban és a kiegészítés, platformkorlát nélkül (de rövidítve). */
  points: string[]; extra: string;
}

const CTA_DEFAULT: Record<Lang, Record<Tone, string>> = {
  hu: { friendly: 'Nézz be hozzánk!', formal: 'Kérjen ajánlatot', energetic: 'Vágj bele most!' },
  en: { friendly: 'Come and see us!', formal: 'Request a quote', energetic: 'Start now!' },
};

type Tpl = (b: Brief, ben: string) => { headline: string; body: string };
const T: Record<Lang, Record<Tone, Tpl[]>> = {
  hu: {
    friendly: [
      (b, ben) => ({ headline: `${b.offer} – ${b.brand}`, body: `${aud(b, 'hu')}${ben}` }),
      (b, ben) => ({ headline: `Keresed: ${lc(b.offer)}?`, body: `${az(b.brand)} ${b.brand} segít. ${ben}` }),
      (b, ben) => ({ headline: `${b.brand}: ${lc(first(b))}`, body: `${b.offer}${b.audience ? ` ${b.audience} számára` : ''}. ${ben}` }),
    ],
    formal: [
      (b, ben) => ({ headline: `${b.offer} | ${b.brand}`, body: `Megbízható megoldás${b.audience ? ` ${b.audience} számára` : ''}. ${ben}` }),
      (b, ben) => ({ headline: `${b.brand} – ${b.offer}`, body: `${ben}` }),
      (b, ben) => ({ headline: `Professzionális ${lc(b.offer)}`, body: `${az(b.brand)} ${b.brand} ajánlata. ${ben}` }),
    ],
    energetic: [
      (b, ben) => ({ headline: `${b.offer}? Megvan!`, body: `${b.brand}: ${ben}` }),
      (b, ben) => ({ headline: `Itt az idő: ${lc(b.offer)}!`, body: `${aud(b, 'hu')}${ben}` }),
      (b, ben) => ({ headline: `${up(first(b))}!`, body: `${b.offer} – ${b.brand}. ${ben}` }),
    ],
  },
  en: {
    friendly: [
      (b, ben) => ({ headline: `${b.offer} – ${b.brand}`, body: `${aud(b, 'en')}${ben}` }),
      (b, ben) => ({ headline: `Looking for ${lc(b.offer)}?`, body: `${b.brand} can help. ${ben}` }),
      (b, ben) => ({ headline: `${b.brand}: ${lc(first(b))}`, body: `${b.offer}${b.audience ? ` for ${b.audience}` : ''}. ${ben}` }),
    ],
    formal: [
      (b, ben) => ({ headline: `${b.offer} | ${b.brand}`, body: `A reliable solution${b.audience ? ` for ${b.audience}` : ''}. ${ben}` }),
      (b, ben) => ({ headline: `${b.brand} – ${b.offer}`, body: `${ben}` }),
      (b, ben) => ({ headline: `Professional ${lc(b.offer)}`, body: `Offered by ${b.brand}. ${ben}` }),
    ],
    energetic: [
      (b, ben) => ({ headline: `${b.offer}? Done!`, body: `${b.brand}: ${ben}` }),
      (b, ben) => ({ headline: `Now is the time: ${lc(b.offer)}!`, body: `${aud(b, 'en')}${ben}` }),
      (b, ben) => ({ headline: `${up(first(b))}!`, body: `${b.offer} from ${b.brand}. ${ben}` }),
    ],
  },
};

const lc = (s: string) => (s && !/^[A-ZÁÉÍÓÖŐÚÜŰ]{2}/.test(s) ? s[0].toLocaleLowerCase() + s.slice(1) : s);
const up = (s: string) => (s ? s[0].toLocaleUpperCase() + s.slice(1) : s);
/** Magyar névelő nagy kezdőbetűvel: Az + magánhangzó, különben A. */
export const az = (w: string) => (/^[aáeéiíoóöőuúüű]/i.test(w.trim()) ? 'Az' : 'A');
const first = (b: Brief) => b.benefits[0] || b.offer;
const aud = (b: Brief, l: Lang) => (b.audience ? (l === 'hu' ? `${up(b.audience)}, nektek szól! ` : `Hey ${b.audience}! `) : '');

function benefitsLine(b: Brief): string {
  const bs = b.benefits.map(s => s.trim().replace(/[.!]+$/, '')).filter(Boolean);
  if (!bs.length) return '';
  return bs.map(s => `✓ ${up(s)}`).join(' ') + '.';
}

/** Szóhatáron vág, „…”-tal, ha hosszabb a platform korlátjánál. */
export function clip(s: string, max: number): string {
  const t = s.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:–-]+$/, '') + '…';
}

export function hashtags(b: Brief): string[] {
  const words = [b.brand, ...b.offer.split(/[\s,]+/)].map(w => w.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '')).filter(w => w.length >= 3);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) { const k = w.toLocaleLowerCase(); if (!seen.has(k)) { seen.add(k); out.push('#' + w); } }
  return out.slice(0, 4);
}

export function generate(b: Brief): AdText[] {
  const lim = PLATFORMS[b.platform];
  const ben = [benefitsLine(b), b.extra.trim()].filter(Boolean).join(' ');
  const cta = clip(b.cta.trim() || CTA_DEFAULT[b.lang][b.tone], 30);
  const tags = hashtags(b);
  return T[b.lang][b.tone].map(f => {
    const r = f(b, ben);
    const points = b.benefits.map(x => x.trim().replace(/[.!]+$/, '')).filter(Boolean).slice(0, 3).map(x => clip(up(x), 40));
    return { headline: clip(r.headline, lim.head), body: clip(r.body.replace(/\s+\./g, '.'), lim.body), cta, hashtags: tags, points, extra: clip(b.extra, 80) };
  });
}

export function asText(a: AdText): string {
  return [a.headline, a.body, a.cta, a.hashtags.join(' ')].filter(Boolean).join('\n\n');
}

/** Szövegtördelés egy mérőfüggvénnyel (a vásznon a measureText adja). */
export function wrap(text: string, maxWidth: number, measure: (s: string) => number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (measure(next) <= maxWidth || !cur) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last && measure(last + '…') > maxWidth) last = last.split(' ').slice(0, -1).join(' ');
    kept[maxLines - 1] = (last || kept[maxLines - 1]) + '…';
    return kept;
  }
  return lines;
}

export function validBrief(b: Brief): 'brand' | 'offer' | null {
  if (b.brand.trim().length < 2) return 'brand';
  if (b.offer.trim().length < 2) return 'offer';
  return null;
}
