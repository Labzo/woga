import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitize, missing, systemPrompt, modelfile, jsonConfig, knowledgeMd, parseFaq, faqText, slug, EMPTY, type Profile } from './model.ts';

const p: Profile = { ...EMPTY, assistant: 'Moira', owner: 'Moisend', role: 'IT-szolgáltató', purpose: 'Válaszol az ügyfelek kérdéseire.', expertise: ['Linux', 'Windows'], dos: ['Ajánld a konzultációt'], donts: ['Ne ígérj határidőt'], faq: [{ q: 'Mennyi a konzultáció?', a: 'Lásd az árlapot.' }], knowledge: 'Nyitvatartás: H–P 8–17.', contact: 'info@moisend.eu' };

test('system prompt contains the profile and the safety rules', () => {
  const s = systemPrompt(p);
  assert.match(s, /^Te Moira vagy, Moisend digitális asszisztense \(IT-szolgáltató\)\./);
  assert.match(s, /- Linux\n- Windows/);
  assert.match(s, /info@moisend\.eu/);
  assert.match(s, /Ne kérj jelszót/);
  assert.match(s, /Nyitvatartás/);
  assert.match(systemPrompt({ ...p, lang: 'en' }), /^You are Moira, the digital assistant of Moisend/);
  assert.doesNotMatch(systemPrompt(p, false), /Nyitvatartás/);
});
test('modelfile is safe and runnable', () => {
  const m = modelfile({ ...p, knowledge: 'tricky """ quotes' });
  assert.match(m, /^# Moira/); assert.match(m, /FROM llama3\.2/);
  assert.equal(m.split('"""').length, 3);
});
test('json config round-trips through sanitize', () => {
  const j = JSON.parse(jsonConfig(p));
  assert.deepEqual(sanitize(j.profile), p);
});
test('sanitize clamps junk', () => {
  const s = sanitize({ tone: 'evil', lang: 'xx', expertise: 'notarray', faq: [{ q: 'x' }], model: 'llama3; rm -rf /' });
  assert.equal(s.tone, 'friendly'); assert.equal(s.lang, 'hu'); assert.deepEqual(s.expertise, []); assert.deepEqual(s.faq, []);
  assert.equal(s.model, 'llama3rm-rf/');
});
test('missing fields', () => { assert.equal(missing(EMPTY), 'assistant'); assert.equal(missing(p), null); });
test('faq parse and print round-trip', () => {
  const f = parseFaq('K: Egy?\nV: Kettő.\nfolytatás\n\nQ: Three?\nA: Four.');
  assert.deepEqual(f, [{ q: 'Egy?', a: 'Kettő. folytatás' }, { q: 'Three?', a: 'Four.' }]);
  assert.deepEqual(parseFaq(faqText(f, 'hu')), f);
});
test('slug and knowledge', () => { assert.equal(slug('Ügyfél Ágnes!'), 'ugyfel-agnes'); assert.match(knowledgeMd(p), /^# Moira – tudásbázis/); });
