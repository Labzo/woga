import type { Category, FieldError } from './model';

export type Lang = 'hu' | 'en';

const hu = {
  tagline: 'Szolgáltatásfigyelő · Digital Services Monitor',
  local: '🔒 Minden adat csak ezen a gépen marad. Nem kell megbíznod bennünk: nincs fiók, nincs szerver, nincs adatküldés. Belépési adatot (jelszót) ne írj ide.',
  monthTotal: 'Havonta összesen', yearTotal: 'Évente összesen', count: 'Figyelt szolgáltatás',
  soonTitle: 'Hamarosan megújul', soonNone: 'A következő 7 napban semmi sem újul meg.',
  inDays: (n: number) => (n === 0 ? 'ma' : n === 1 ? 'holnap' : `${n} nap múlva`),
  all: 'Mind',
  cat: { internet: 'Internet', mobile: 'Mobil', streaming: 'Streaming', cloud: 'Felhő', software: 'Szoftver-előfizetés', app: 'App', other: 'Egyéb' } as Record<Category, string>,
  th: { name: 'Szolgáltatás', cat: 'Típus', price: 'Díj', renews: 'Megújul', act: '' },
  perMonth: 'Ft/hó', perYear: 'Ft/év', aboutMonth: (n: string) => `≈ ${n} Ft/hó`,
  manage: 'lemondás / kezelés',
  edit: 'Szerkesztés', del: 'Törlés', delAsk: (n: string) => `Biztosan törlöd: ${n}?`,
  empty: 'Még nincs felvett szolgáltatás. Vedd fel lent az elsőt: internet, mobil, streaming, felhő, bármi, amiért rendszeresen fizetsz.',
  emptyFilter: 'Ebben a típusban nincs szolgáltatás.',
  formAdd: 'Új szolgáltatás', formEdit: 'Szolgáltatás szerkesztése',
  fName: 'Név', fCat: 'Típus', fPrice: 'Díj (Ft)', fPeriod: 'Időszak', fRenews: 'Következő megújulás', fLink: 'Lemondási / kezelési link (ha tudod)',
  month: 'havonta', year: 'évente',
  save: 'Hozzáadom', saveEdit: 'Mentés', cancel: 'Mégse',
  err: {
    name: 'Add meg a nevét (2–60 karakter).', price: 'A díj 0 vagy pozitív szám legyen.', renews: 'A dátum nem érvényes.',
    link: 'A link https://-sel kezdődjön.', full: 'Elérted a 200 tételes határt.',
  } as Record<FieldError, string>,
  backup: 'Mentés és visszatöltés',
  backupHelp: 'A listát JSON-fájlba mentheted, és másik gépen visszatöltheted. A fájl nincs titkosítva: úgy őrizd, mint egy személyes iratot.',
  export: '⬇️ Mentés fájlba', import: '⬆️ Visszatöltés fájlból',
  importAsk: (n: number) => `A fájlban ${n} tétel van. Lecseréled vele a mostani listát?`,
  importBad: 'Ez a fájl nem Szo-Fi-mentés, vagy nincs benne érvényes tétel.',
  importOk: (n: number) => `${n} tétel visszatöltve.`,
  reset: '🗑️ Alaphelyzetbe állítás', resetAsk: 'Biztosan törlöd a teljes listát? Ez nem vonható vissza.',
  storeErr: 'A listát nem sikerült menteni ezen a gépen.',
  footer: 'Szo-Fi v0.1 fejlesztői béta · a WoGA app centerhez · Moisend · GPL-3.0',
  langButton: 'EN',
};
type Dict = typeof hu;

const en: Dict = {
  tagline: 'Digital Services Monitor',
  local: '🔒 All data stays on this computer. You don’t have to trust us: no account, no server, nothing is sent. Don’t enter login details (passwords) here.',
  monthTotal: 'Total per month', yearTotal: 'Total per year', count: 'Services tracked',
  soonTitle: 'Renewing soon', soonNone: 'Nothing renews in the next 7 days.',
  inDays: (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`),
  all: 'All',
  cat: { internet: 'Internet', mobile: 'Mobile', streaming: 'Streaming', cloud: 'Cloud', software: 'Software subscription', app: 'App', other: 'Other' },
  th: { name: 'Service', cat: 'Type', price: 'Price', renews: 'Renews', act: '' },
  perMonth: 'HUF/mo', perYear: 'HUF/yr', aboutMonth: (n: string) => `≈ ${n} HUF/mo`,
  manage: 'cancel / manage',
  edit: 'Edit', del: 'Delete', delAsk: (n: string) => `Delete ${n}?`,
  empty: 'No services yet. Add your first one below: internet, mobile, streaming, cloud, anything you pay for regularly.',
  emptyFilter: 'No services of this type.',
  formAdd: 'New service', formEdit: 'Edit service',
  fName: 'Name', fCat: 'Type', fPrice: 'Price (HUF)', fPeriod: 'Billing', fRenews: 'Next renewal', fLink: 'Cancel / manage link (if you know it)',
  month: 'monthly', year: 'yearly',
  save: 'Add', saveEdit: 'Save', cancel: 'Cancel',
  err: {
    name: 'Enter a name (2–60 characters).', price: 'The price must be 0 or a positive number.', renews: 'That date is not valid.',
    link: 'The link must start with https://.', full: 'You have reached the 200-item limit.',
  },
  backup: 'Backup and restore',
  backupHelp: 'Save the list to a JSON file and restore it on another computer. The file is not encrypted: keep it like a personal document.',
  export: '⬇️ Save to file', import: '⬆️ Restore from file',
  importAsk: (n: number) => `The file has ${n} items. Replace your current list with it?`,
  importBad: 'This is not a Szo-Fi backup, or it has no valid items.',
  importOk: (n: number) => `${n} items restored.`,
  reset: '🗑️ Reset', resetAsk: 'Delete the whole list? This cannot be undone.',
  storeErr: 'The list could not be saved on this computer.',
  footer: 'Szo-Fi v0.1 developer beta · for the WoGA app center · Moisend · GPL-3.0',
  langButton: 'HU',
};

export const DICT: Record<Lang, Dict> = { hu, en };
