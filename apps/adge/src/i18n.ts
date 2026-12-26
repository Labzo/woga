import type { Lang, Platform, Tone } from './model';
const hu = {
  tagline: 'Hirdetésgenerátor bárkinek · szöveg és kép',
  local: '🔒 Minden a gépeden készül: nincs fiók, nincs szerver, nincs AI-szolgáltatás. A képet és a szöveget te töltöd le.',
  fBrand: 'Márka / cégnév', fOffer: 'Mit kínálsz?', fOfferPh: 'pl. Gépbeállítás távolról',
  fAudience: 'Kinek szól? (nem kötelező)', fAudiencePh: 'pl. kisvállalkozók',
  fBenefits: 'Előnyök (soronként egy, max. 3)', fBenefitsPh: 'gyors\nmegbízható\nhétvégén is',
  fCta: 'Felhívás a gombon (üresen hagyva ajánlunk)', fExtra: 'Kiegészítés (ár, akció, határidő)', fExtraPh: 'pl. December 31-ig 20% kedvezmény',
  fTone: 'Hangnem', fPlatform: 'Hol jelenik meg?', fColor1: 'Fő szín', fColor2: 'Kiemelő szín', fLogo: 'Logó vagy kép (nem kötelező)', fLogoClear: 'Kép eltávolítása',
  tone: { friendly: 'Barátságos', formal: 'Hivatalos', energetic: 'Lendületes' } as Record<Tone, string>,
  platform: { fbPost: 'Facebook / Instagram poszt (1080×1080)', igStory: 'Instagram / Facebook story (1080×1920)', fbAd: 'Facebook hirdetés (1200×628)', googleDisplay: 'Google display (1200×628)', xPost: 'X poszt (1600×900)' } as Record<Platform, string>,
  adLang: 'A hirdetés nyelve', variant: (n: number) => `${n}. változat`,
  png: '⬇️ Kép letöltése (PNG)', copy: '📋 Szöveg másolása', copied: 'Szöveg a vágólapon.', copyFail: 'A másolás nem sikerült: jelöld ki a szöveget kézzel.',
  saved: (f: string) => `Mentve: ${f}`,
  errBrand: 'Add meg a márkát (min. 2 karakter).', errOffer: 'Írd be, mit kínálsz (min. 2 karakter).', errImg: 'Ezt a képet nem sikerült beolvasni.',
  empty: 'Töltsd ki bal oldalt a márkát és az ajánlatot, és itt megjelenik a hirdetés.',
  footer: 'AdGe v0.1 fejlesztői béta · a WoGA app centerhez · Moisend · GPL-3.0',
  langButton: 'EN',
};
type Dict = typeof hu;
const en: Dict = {
  tagline: 'Ad generator for everyone · text and image',
  local: '🔒 Everything is made on your computer: no account, no server, no AI service. You download the image and the text.',
  fBrand: 'Brand / company', fOffer: 'What do you offer?', fOfferPh: 'e.g. Remote PC setup',
  fAudience: 'Who is it for? (optional)', fAudiencePh: 'e.g. small businesses',
  fBenefits: 'Benefits (one per line, max 3)', fBenefitsPh: 'fast\nreliable\nweekends too',
  fCta: 'Button text (leave empty for a suggestion)', fExtra: 'Extra (price, offer, deadline)', fExtraPh: 'e.g. 20% off until 31 December',
  fTone: 'Tone', fPlatform: 'Where will it run?', fColor1: 'Main colour', fColor2: 'Accent colour', fLogo: 'Logo or picture (optional)', fLogoClear: 'Remove picture',
  tone: { friendly: 'Friendly', formal: 'Formal', energetic: 'Energetic' },
  platform: { fbPost: 'Facebook / Instagram post (1080×1080)', igStory: 'Instagram / Facebook story (1080×1920)', fbAd: 'Facebook ad (1200×628)', googleDisplay: 'Google display (1200×628)', xPost: 'X post (1600×900)' },
  adLang: 'Ad language', variant: (n: number) => `Variant ${n}`,
  png: '⬇️ Download image (PNG)', copy: '📋 Copy text', copied: 'Text copied.', copyFail: 'Copy failed: select the text by hand.',
  saved: (f: string) => `Saved: ${f}`,
  errBrand: 'Enter the brand (at least 2 characters).', errOffer: 'Say what you offer (at least 2 characters).', errImg: 'This picture could not be read.',
  empty: 'Fill in the brand and the offer on the left, and your ad appears here.',
  footer: 'AdGe v0.1 developer beta · for the WoGA app center · Moisend · GPL-3.0',
  langButton: 'HU',
};
export const DICT: Record<Lang, Dict> = { hu, en };
