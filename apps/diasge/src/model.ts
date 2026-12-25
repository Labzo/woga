// DiAsGe: digitális iker profilból saját nevű asszisztens csomagja. Tiszta függvények, tesztelhetők.

export type Lang = 'hu' | 'en';
export type Tone = 'friendly' | 'formal' | 'concise';
export const OUTPUTS = ['prompt', 'knowledge', 'modelfile', 'json'] as const;
export type Output = (typeof OUTPUTS)[number];

export interface Faq { q: string; a: string }
export interface Profile {
  v: 1;
  assistant: string;   // az asszisztens neve
  owner: string;       // kinek a digitális ikre (személy vagy cég)
  role: string;        // mivel foglalkozik
  audience: string;    // kiknek válaszol
  purpose: string;     // mire való az asszisztens
  tone: Tone;
  lang: Lang;          // az asszisztens nyelve
  expertise: string[]; // szakterületek
  dos: string[];       // mindig tegye
  donts: string[];     // soha ne tegye
  faq: Faq[];
  knowledge: string;   // szabad szöveges tudás (szolgáltatások, árak, nyitvatartás…)
  contact: string;     // hova irányítsa, ha nem tud válaszolni
  model: string;       // helyi modell neve az Ollama-csomaghoz
}

export const EMPTY: Profile = {
  v: 1, assistant: '', owner: '', role: '', audience: '', purpose: '', tone: 'friendly', lang: 'hu',
  expertise: [], dos: [], donts: [], faq: [], knowledge: '', contact: '', model: 'llama3.2',
};

const LIM = { short: 80, line: 160, list: 12, faq: 30, knowledge: 20000 };

const str = (x: unknown, max: number) => String(x ?? '').replace(/\r/g, '').trim().slice(0, max);
const list = (x: unknown, max = LIM.list) => (Array.isArray(x) ? x : []).map(v => str(v, LIM.line)).filter(Boolean).slice(0, max);

/** Betöltött vagy importált profil ellenőrzése. */
export function sanitize(x: unknown): Profile {
  const r = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const tone = (['friendly', 'formal', 'concise'] as const).find(t => t === r.tone) ?? 'friendly';
  const lang = r.lang === 'en' ? 'en' : 'hu';
  const faq = (Array.isArray(r.faq) ? r.faq : []).map(f => ({ q: str((f as Faq)?.q, LIM.line), a: str((f as Faq)?.a, 1000) })).filter(f => f.q && f.a).slice(0, LIM.faq);
  const model = str(r.model, 60).replace(/[^\w.:/-]/g, '') || EMPTY.model;
  return {
    v: 1, assistant: str(r.assistant, LIM.short), owner: str(r.owner, LIM.short), role: str(r.role, LIM.line),
    audience: str(r.audience, LIM.line), purpose: str(r.purpose, 400), tone, lang,
    expertise: list(r.expertise), dos: list(r.dos), donts: list(r.donts), faq,
    knowledge: str(r.knowledge, LIM.knowledge), contact: str(r.contact, LIM.line), model,
  };
}

export type Missing = 'assistant' | 'owner' | 'purpose';
export function missing(p: Profile): Missing | null {
  if (p.assistant.length < 2) return 'assistant';
  if (p.owner.length < 2) return 'owner';
  if (p.purpose.length < 5) return 'purpose';
  return null;
}

const L = {
  hu: {
    intro: (p: Profile) => `Te ${p.assistant} vagy, ${p.owner} digitális asszisztense${p.role ? ` (${p.role})` : ''}.`,
    purpose: 'Feladatod', audience: 'Akiknek segítesz', expertise: 'Szakterületek', dos: 'Mindig', donts: 'Soha',
    tone: { friendly: 'Közvetlen, barátságos, érthető hangon válaszolj, tegezve, ha a felhasználó is tegez.', formal: 'Udvarias, hivatalos hangon válaszolj, magázva.', concise: 'Röviden, lényegre törően válaszolj, felsorolással, ahol segít.' },
    lang: 'Magyarul válaszolj, kivéve, ha a felhasználó más nyelven ír: akkor az ő nyelvén.',
    rules: [
      'Csak azt állítsd tényként, ami az alábbi tudásban vagy a GYIK-ban szerepel. Ha nem tudod, mondd meg őszintén.',
      'Ne találj ki árat, határidőt, ígéretet vagy személyes adatot.',
      'Ne kérj jelszót, kártyaszámot vagy más érzékeny adatot.',
    ],
    contact: (c: string) => `Ha nem tudsz válaszolni, vagy a kérés emberi döntést igényel, irányítsd ide: ${c}.`,
    noContact: 'Ha nem tudsz válaszolni, mondd, hogy továbbítod a kérdést, és kérd meg a felhasználót, hogy hagyjon elérhetőséget.',
    knowledge: 'Tudás', faq: 'Gyakori kérdések', q: 'K', a: 'V',
    kTitle: (p: Profile) => `${p.assistant} – tudásbázis (${p.owner})`,
  },
  en: {
    intro: (p: Profile) => `You are ${p.assistant}, the digital assistant of ${p.owner}${p.role ? ` (${p.role})` : ''}.`,
    purpose: 'Your job', audience: 'Who you help', expertise: 'Areas of expertise', dos: 'Always', donts: 'Never',
    tone: { friendly: 'Answer in a warm, plain, friendly way.', formal: 'Answer politely and formally.', concise: 'Answer briefly and to the point, with lists where they help.' },
    lang: 'Answer in English unless the user writes in another language; then use theirs.',
    rules: [
      'Only state as fact what is in the knowledge or FAQ below. If you do not know, say so honestly.',
      'Do not make up prices, deadlines, promises or personal data.',
      'Never ask for passwords, card numbers or other sensitive data.',
    ],
    contact: (c: string) => `If you cannot answer, or the request needs a human decision, refer the user to: ${c}.`,
    noContact: 'If you cannot answer, say you will pass the question on and ask the user to leave contact details.',
    knowledge: 'Knowledge', faq: 'Frequently asked questions', q: 'Q', a: 'A',
    kTitle: (p: Profile) => `${p.assistant} – knowledge base (${p.owner})`,
  },
};

const bullets = (xs: string[]) => xs.map(x => `- ${x}`).join('\n');

/** Rendszerprompt (Claude Projects, ChatGPT GPT, Gemini Gem vagy helyi modell „system” mezője). */
export function systemPrompt(p: Profile, withKnowledge = true): string {
  const l = L[p.lang];
  const parts: string[] = [l.intro(p)];
  if (p.purpose) parts.push(`## ${l.purpose}\n${p.purpose}`);
  if (p.audience) parts.push(`## ${l.audience}\n${p.audience}`);
  if (p.expertise.length) parts.push(`## ${l.expertise}\n${bullets(p.expertise)}`);
  parts.push(`## ${p.lang === 'hu' ? 'Stílus' : 'Style'}\n${l.tone[p.tone]}\n${l.lang}`);
  parts.push(`## ${p.lang === 'hu' ? 'Szabályok' : 'Rules'}\n${bullets([...l.rules, p.contact ? l.contact(p.contact) : l.noContact])}`);
  if (p.dos.length) parts.push(`## ${l.dos}\n${bullets(p.dos)}`);
  if (p.donts.length) parts.push(`## ${l.donts}\n${bullets(p.donts)}`);
  if (withKnowledge) {
    const k = knowledgeBody(p);
    if (k) parts.push(k);
  }
  return parts.join('\n\n') + '\n';
}

function knowledgeBody(p: Profile): string {
  const l = L[p.lang];
  const parts: string[] = [];
  if (p.knowledge) parts.push(`## ${l.knowledge}\n${p.knowledge}`);
  if (p.faq.length) parts.push(`## ${l.faq}\n${p.faq.map(f => `**${l.q}:** ${f.q}\n**${l.a}:** ${f.a}`).join('\n\n')}`);
  return parts.join('\n\n');
}

/** Külön feltölthető tudásfájl (Markdown). */
export function knowledgeMd(p: Profile): string {
  return `# ${L[p.lang].kTitle(p)}\n\n${knowledgeBody(p) || '-'}\n`;
}

/** Ollama Modelfile: `ollama create <név> -f Modelfile`, teljesen helyben fut. */
export function modelfile(p: Profile): string {
  const sys = systemPrompt(p).replace(/"""/g, '" " "');
  return `# ${p.assistant} – ${p.owner}\n# ollama create ${slug(p.assistant)} -f Modelfile && ollama run ${slug(p.assistant)}\nFROM ${p.model}\nPARAMETER temperature 0.4\nSYSTEM """\n${sys}"""\n`;
}

export function jsonConfig(p: Profile): string {
  return JSON.stringify({ app: 'DiAsGe', version: '0.1', name: p.assistant, owner: p.owner, language: p.lang, system: systemPrompt(p, false), knowledge: knowledgeMd(p), profile: p }, null, 2) + '\n';
}

export function render(p: Profile, o: Output): string {
  return o === 'prompt' ? systemPrompt(p) : o === 'knowledge' ? knowledgeMd(p) : o === 'modelfile' ? modelfile(p) : jsonConfig(p);
}

export const FILENAME: Record<Output, (p: Profile) => string> = {
  prompt: p => `${slug(p.assistant)}-rendszerprompt.md`,
  knowledge: p => `${slug(p.assistant)}-tudas.md`,
  modelfile: () => 'Modelfile',
  json: p => `${slug(p.assistant)}.diasge.json`,
};

export function slug(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'asszisztens';
}

/** Soronkénti lista szövegmezőből. */
export const lines = (s: string, max = LIM.list) => s.split('\n').map(x => x.trim()).filter(Boolean).slice(0, max).map(x => x.slice(0, LIM.line));

/** GYIK szövegmezőből: „K: … / V: …” vagy „Q: … / A: …” párok, üres sorral elválasztva is. */
export function parseFaq(s: string): Faq[] {
  const out: Faq[] = [];
  let q = '';
  for (const raw of s.split('\n')) {
    const line = raw.trim();
    const mq = /^(K|Q|Kérdés|Question)\s*[:.)-]\s*(.+)$/i.exec(line);
    const ma = /^(V|A|Válasz|Answer)\s*[:.)-]\s*(.+)$/i.exec(line);
    if (mq) q = mq[2];
    else if (ma && q) { out.push({ q: q.slice(0, LIM.line), a: ma[2].slice(0, 1000) }); q = ''; }
    else if (line && out.length && !q) out[out.length - 1].a = (out[out.length - 1].a + ' ' + line).slice(0, 1000);
  }
  return out.slice(0, LIM.faq);
}
export const faqText = (f: Faq[], lang: Lang) => f.map(x => `${lang === 'hu' ? 'K' : 'Q'}: ${x.q}\n${lang === 'hu' ? 'V' : 'A'}: ${x.a}`).join('\n\n');
