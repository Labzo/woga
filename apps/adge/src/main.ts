import './style.css';
import { DICT } from './i18n';
import { PLATFORMS, asText, generate, validBrief, wrap, type Brief, type Lang, type Platform, type Tone } from './model';

const KEY = 'adge-v1';
const UI_LANG = 'adge-lang';

interface State extends Brief { color1: string; color2: string; variant: number }

let ui: Lang = (() => {
  try { const v = localStorage.getItem(UI_LANG); if (v === 'hu' || v === 'en') return v; } catch { /* */ }
  return navigator.language.toLowerCase().startsWith('hu') ? 'hu' : 'en';
})();
const t = () => DICT[ui];

const DEFAULTS: State = { brand: '', offer: '', audience: '', benefits: [], cta: '', extra: '', tone: 'friendly', platform: 'fbPost', lang: ui, color1: '#13202b', color2: '#e0761c', variant: 0 };
let s: State = load();
/** A logó csak a munkamenetben él (nem mentjük, hogy a tárhely kicsi maradjon). */
let logo: HTMLImageElement | null = null;

function load(): State {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!r || typeof r !== 'object') return { ...DEFAULTS };
    const x = { ...DEFAULTS, ...r } as State;
    if (!(x.platform in PLATFORMS)) x.platform = 'fbPost';
    if (!['friendly', 'formal', 'energetic'].includes(x.tone)) x.tone = 'friendly';
    if (x.lang !== 'hu' && x.lang !== 'en') x.lang = ui;
    if (!Array.isArray(x.benefits)) x.benefits = [];
    x.benefits = x.benefits.map(String).slice(0, 3);
    for (const k of ['brand', 'offer', 'audience', 'cta', 'extra'] as const) x[k] = String(x[k] ?? '').slice(0, 200);
    if (!/^#[0-9a-f]{6}$/i.test(x.color1)) x.color1 = DEFAULTS.color1;
    if (!/^#[0-9a-f]{6}$/i.test(x.color2)) x.color2 = DEFAULTS.color2;
    x.variant = Math.min(2, Math.max(0, Number(x.variant) || 0));
    return x;
  } catch { return { ...DEFAULTS }; }
}
function save(): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* */ } }

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e;
}
const msg = (m: string, err = false) => { const e = $('msg'); e.textContent = m; e.classList.toggle('err', err); };

function field(label: string, input: HTMLElement): HTMLElement {
  const w = el('div', 'f'); const l = el('label', '', label); l.htmlFor = input.id; w.append(l, input); return w;
}
function text(id: keyof State, ph = '', max = 80): HTMLInputElement {
  const i = el('input'); i.id = `f-${id}`; i.maxLength = max; i.placeholder = ph; i.value = String(s[id] ?? '');
  i.addEventListener('input', () => { (s as unknown as Record<string, string>)[id] = i.value; changed(); });
  return i;
}
function select<T extends string>(id: string, opts: Record<T, string>, val: T, on: (v: T) => void): HTMLSelectElement {
  const sel = el('select'); sel.id = id;
  for (const [k, v] of Object.entries(opts) as [T, string][]) { const o = el('option', '', v); o.value = k; sel.append(o); }
  sel.value = val; sel.addEventListener('change', () => { on(sel.value as T); changed(); }); return sel;
}

function renderForm(): void {
  const f = $<HTMLFormElement>('brief'); f.replaceChildren();
  f.onsubmit = e => e.preventDefault();
  const brand = text('brand', 'Moisend', 60);
  const offer = text('offer', t().fOfferPh, 80);
  const aud = text('audience', t().fAudiencePh, 60);
  const ben = el('textarea'); ben.id = 'f-benefits'; ben.rows = 3; ben.placeholder = t().fBenefitsPh; ben.value = s.benefits.join('\n');
  ben.addEventListener('input', () => { s.benefits = ben.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 3).map(x => x.slice(0, 60)); changed(); });
  const extra = text('extra', t().fExtraPh, 120);
  const cta = text('cta', '', 30);
  const tone = select<Tone>('f-tone', t().tone, s.tone, v => { s.tone = v; });
  const plat = select<Platform>('f-platform', t().platform, s.platform, v => { s.platform = v; });
  const lang = select<Lang>('f-lang', { hu: 'Magyar', en: 'English' }, s.lang, v => { s.lang = v; });
  const c1 = el('input'); c1.type = 'color'; c1.id = 'f-c1'; c1.value = s.color1; c1.addEventListener('input', () => { s.color1 = c1.value; changed(); });
  const c2 = el('input'); c2.type = 'color'; c2.id = 'f-c2'; c2.value = s.color2; c2.addEventListener('input', () => { s.color2 = c2.value; changed(); });
  const file = el('input'); file.type = 'file'; file.id = 'f-logo'; file.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
  file.addEventListener('change', () => {
    const fl = file.files?.[0]; if (!fl) return;
    const img = new Image(); const url = URL.createObjectURL(fl);
    img.onload = () => { logo = img; draw(); clear.hidden = false; };
    img.onerror = () => { URL.revokeObjectURL(url); msg(t().errImg, true); };
    img.src = url;
  });
  const clear = el('button', 'alt small', t().fLogoClear); clear.type = 'button'; clear.hidden = !logo;
  clear.onclick = () => { logo = null; file.value = ''; clear.hidden = true; draw(); };
  const r1 = el('div', 'row'); r1.append(field(t().fTone, tone), field(t().adLang, lang));
  const r2 = el('div', 'row'); r2.append(field(t().fColor1, c1), field(t().fColor2, c2));
  const lw = field(t().fLogo, file); lw.append(clear);
  f.append(field(t().fBrand, brand), field(t().fOffer, offer), field(t().fAudience, aud), field(t().fBenefits, ben), field(t().fExtra, extra), field(t().fCta, cta), r1, field(t().fPlatform, plat), r2, lw);
}

function current() {
  if (validBrief(s)) return null;
  return generate(s)[s.variant] ?? null;
}

function renderVariants(): void {
  const bar = $('variants'); bar.replaceChildren();
  for (let i = 0; i < 3; i++) {
    const b = el('button', 'chip', t().variant(i + 1)); b.type = 'button';
    b.setAttribute('aria-pressed', String(s.variant === i));
    b.onclick = () => { s.variant = i; changed(); };
    bar.append(b);
  }
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const onColor = (bg: string) => (luminance(bg) > 0.4 ? '#13202b' : '#ffffff');
const FONT = '"Inter", system-ui, "Segoe UI", Roboto, sans-serif';

function draw(): void {
  const cv = $<HTMLCanvasElement>('cv');
  const p = PLATFORMS[s.platform];
  cv.width = p.w; cv.height = p.h;
  const g = cv.getContext('2d')!;
  const ad = current();
  const unit = Math.min(p.w, p.h) / 1080;
  const pad = 72 * unit;
  g.fillStyle = s.color1; g.fillRect(0, 0, p.w, p.h);
  // díszítő sáv a kiemelő színnel
  g.fillStyle = s.color2; g.fillRect(0, p.h - 24 * unit, p.w, 24 * unit);
  g.globalAlpha = 0.14; g.beginPath(); g.arc(p.w - 40 * unit, 40 * unit, 360 * unit, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  const fg = onColor(s.color1);
  cv.setAttribute('aria-label', ad ? `${ad.headline}. ${ad.body}` : t().empty);
  $('txt').textContent = ad ? asText(ad) : t().empty;
  ($('png') as HTMLButtonElement).disabled = !ad; ($('copy') as HTMLButtonElement).disabled = !ad;
  if (!ad) return;
  let y = pad;
  if (logo) {
    const lh = 120 * unit, lw = Math.min(p.w * 0.4, (logo.naturalWidth / Math.max(1, logo.naturalHeight)) * lh);
    g.drawImage(logo, pad, y, lw, lw * (logo.naturalHeight / Math.max(1, logo.naturalWidth)));
    y += lh + 32 * unit;
  } else {
    g.fillStyle = s.color2; g.font = `700 ${40 * unit}px ${FONT}`; g.textBaseline = 'top';
    g.fillText(s.brand.toLocaleUpperCase(), pad, y); y += 80 * unit;
  }
  const maxW = p.w - pad * 2;
  const tall = p.h > p.w;
  const hs = (tall ? 104 : p.w > p.h * 1.5 ? 76 : 92) * unit;
  if (tall) y = Math.max(y, p.h * 0.24);
  g.fillStyle = fg; g.textBaseline = 'top'; g.font = `800 ${hs}px ${FONT}`;
  for (const line of wrap(ad.headline, maxW, x => g.measureText(x).width, 3)) { g.fillText(line, pad, y); y += hs * 1.12; }
  y += 32 * unit;
  const bs = (tall ? 56 : 42) * unit;
  const lines: { text: string; bold?: boolean }[] = [];
  // a kép a fő üzenetet mutatja: előnyök pipával, majd az akció; ha nincs előny, a törzsszöveg
  if (ad.points.length) for (const pt of ad.points) lines.push({ text: `✓ ${pt}` });
  else for (const l of wrap(ad.body, maxW, x => (g.font = `500 ${bs}px ${FONT}`, g.measureText(x).width), tall ? 6 : 3)) lines.push({ text: l });
  if (ad.extra) { g.font = `700 ${bs}px ${FONT}`; for (const l of wrap(ad.extra, maxW, x => g.measureText(x).width, 2)) lines.push({ text: l, bold: true }); }
  for (const ln of lines) {
    g.font = `${ln.bold ? 700 : 500} ${bs}px ${FONT}`;
    g.fillStyle = ln.bold ? s.color2 : fg;
    if (ln.bold && luminance(s.color2) < 0.05 && luminance(s.color1) < 0.05) g.fillStyle = fg;
    if (y + bs * 1.4 > p.h - pad - 160 * unit) break;
    g.fillText(ln.text, pad, y); y += bs * 1.45;
  }
  g.fillStyle = fg;
  // gomb
  const cs = 40 * unit; g.font = `700 ${cs}px ${FONT}`;
  const bw = g.measureText(ad.cta).width + 64 * unit, bh = cs + 44 * unit;
  const by = p.h - pad - bh - 24 * unit;
  g.fillStyle = s.color2; g.beginPath(); g.roundRect(pad, by, bw, bh, 18 * unit); g.fill();
  g.fillStyle = onColor(s.color2); g.textBaseline = 'middle'; g.fillText(ad.cta, pad + 32 * unit, by + bh / 2 + 2 * unit);
}

function renderStatic(): void {
  document.documentElement.lang = ui;
  document.querySelectorAll<HTMLElement>('[data-t]').forEach(n => { const v = (t() as Record<string, unknown>)[n.dataset.t!]; if (typeof v === 'string') n.textContent = v; });
  $('lang').textContent = t().langButton; $('png').textContent = t().png; $('copy').textContent = t().copy;
}

let pending = 0;
function changed(): void {
  save(); renderVariants();
  const err = validBrief(s);
  if (err && (s.brand || s.offer)) msg(err === 'brand' ? t().errBrand : t().errOffer, true); else msg('');
  cancelAnimationFrame(pending); pending = requestAnimationFrame(draw);
}
function render(): void { renderStatic(); renderForm(); changed(); }

$('lang').addEventListener('click', () => { ui = ui === 'hu' ? 'en' : 'hu'; try { localStorage.setItem(UI_LANG, ui); } catch { /* */ } render(); });
$('png').addEventListener('click', () => {
  const cv = $<HTMLCanvasElement>('cv');
  const name = `adge-${(s.brand || 'hirdetes').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}-${s.platform}-${s.variant + 1}.png`;
  cv.toBlob(b => {
    if (!b) return;
    const a = el('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000); msg(t().saved(name));
  }, 'image/png');
});
$('copy').addEventListener('click', async () => {
  const ad = current(); if (!ad) return;
  try { await navigator.clipboard.writeText(asText(ad)); msg(t().copied); } catch { msg(t().copyFail, true); }
});
document.fonts?.ready.then(draw);
render();
