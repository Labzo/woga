import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play, costUsd, systemPrompt, type Deps, type RunConfig } from './agent.ts';

const cfg: RunConfig = {
  model: 'claude-opus-5-6', effort: 'medium', lang: 'hu',
  game: { name: 'Teszt', kind: 'pc', notes: '', allowSave: true },
  maxEdge: 1366, turnsPerEpisode: 2, maxTurns: 10, budgetUsd: 5, readPause: 3, notes: '',
};
const usage = { input_tokens: 1000, output_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
const tu = (id: string, name: string, input: unknown, comp = true) => ({ type: 'tool_use', id, name, input, ...(comp ? { toolset_name: 'computer' } : {}) });
const msg = (content: unknown[], stop = 'tool_use') => ({ content, stop_reason: stop, usage });

function deps(script: unknown[], opts: { failAct?: string } = {}) {
  const reqs: any[] = [];
  const acts: string[] = [];
  let i = 0;
  const d: Deps = {
    async call(r) { reqs.push(JSON.parse(JSON.stringify(r))); return script[i++] as any; },
    async shot() { return { data: 'AAA', width: 1366, height: 768 }; },
    async zoom() { return { data: 'BBB', width: 800, height: 600 }; },
    async act(name) { acts.push(name); if (name === opts.failAct) throw new Error('hiba'); return 'OK'; },
    async stopped() { return false; },
    log() {},
  };
  return { d, reqs, acts };
}

test('kötegelt műveletek, toolset_name visszhang, megállás', async () => {
  const { d, reqs, acts } = deps([
    msg([tu('a', 'screenshot', {})]),
    msg([tu('b', 'left_click', { coordinate: [10, 10] }), tu('c', 'key', { text: 'Return' }), tu('d', 'screenshot', {})]),
    msg([tu('e', 'naplo', { jegyzet: 'Fejezet 1' }, false), tu('f', 'megallas', { ok: 'kesz', uzenet: 'Vége' }, false)]),
  ]);
  const r = await play({ ...cfg, turnsPerEpisode: 10 }, d);
  assert.equal(r.reason, 'kesz');
  assert.equal(r.notes, 'Fejezet 1');
  assert.deepEqual(acts, ['left_click', 'key']);
  const res = reqs[2].messages.at(-1).content;
  assert.equal(res.length, 3);
  assert.ok(res.every((x: any) => x.toolset_name === 'computer'));
  assert.equal(res[2].content[0].type, 'image');
  assert.deepEqual(reqs[0].tools[0], { type: 'computer_toolset_20260801' });
});

test('hiba után a további műveletek nem futnak', async () => {
  const { d, reqs, acts } = deps([
    msg([tu('a', 'left_click', {}), tu('b', 'key', { text: 'x' })]),
    msg([tu('c', 'megallas', { ok: 'elakadtam', uzenet: '' }, false)]),
  ], { failAct: 'left_click' });
  await play(cfg, d);
  assert.deepEqual(acts, ['left_click']);
  const res = reqs[1].messages.at(-1).content;
  assert.equal(res[0].is_error, true);
  assert.equal(res[1].content, 'Not executed: an earlier computer action in this turn failed.');
});

test('új epizód a jegyzetből indul, a lépésszám-korlát megállít', async () => {
  const script = [
    msg([tu('n', 'naplo', { jegyzet: 'Itt tartok' }, false)]),
    msg([tu('a', 'screenshot', {})]),
    msg([tu('b', 'screenshot', {})]),
  ];
  const { d, reqs } = deps(script);
  const r = await play({ ...cfg, maxTurns: 3 }, d);
  assert.equal(r.reason, 'lepesek');
  assert.equal(reqs[2].messages.length, 1);
  assert.match(reqs[2].messages[0].content, /Itt tartok/);
});

test('költség és keret', async () => {
  assert.equal(costUsd('claude-opus-5-6', usage), (1000 * 4 + 100 * 20) / 1e6);
  const { d } = deps([msg([tu('a', 'screenshot', {})]), msg([tu('b', 'screenshot', {})])]);
  const r = await play({ ...cfg, budgetUsd: 0.005 }, d);
  assert.equal(r.reason, 'keret');
});

test('rendszerprompt: tiltások és nyelv', () => {
  const p = systemPrompt({ ...cfg, lang: 'en' });
  assert.match(p, /No purchases/);
  assert.match(p, /US English/);
  assert.match(p, /Never skip cutscenes/);
});

test('bővítmény: saját eszköz, állapot, prompt, indítás és leállítás', async () => {
  const calls: string[] = [];
  const plugin = {
    id: 'proba', name: { hu: 'P', en: 'P' }, about: { hu: '', en: '' }, computer: false,
    prompt: () => 'Brake before red signals.',
    tools: [{
      def: { name: 'fek', description: 'Brake.', input_schema: { type: 'object' as const, properties: { szint: { type: 'number' } }, required: ['szint'], additionalProperties: false }, strict: true },
      run: async (i: unknown) => { calls.push(`fek ${(i as { szint: number }).szint}`); return 'fékezve'; },
    }],
    start: async () => { calls.push('start'); },
    status: async () => 'v=40 km/h, korlát 60',
    stop: async () => { calls.push('stop'); },
  };
  const { d, reqs } = deps([
    msg([tu('a', 'fek', { szint: 3 }, false)]),
    msg([tu('b', 'megallas', { ok: 'kesz', uzenet: '' }, false)]),
  ]);
  const r = await play({ ...cfg, turnsPerEpisode: 10 }, d, plugin);
  assert.equal(r.reason, 'kesz');
  assert.deepEqual(calls, ['start', 'fek 3', 'stop']);
  assert.ok(!reqs[0].tools.some((t: any) => t.type === 'computer_toolset_20260801'));
  assert.ok(reqs[0].tools.some((t: any) => t.name === 'fek'));
  assert.match(reqs[0].system, /plugin "proba"[\s\S]*Brake before red/);
  const last = reqs[1].messages.at(-1).content;
  assert.equal(last[0].content, 'fékezve');
  assert.match(last[1].text, /proba status[\s\S]*korlát 60/);
});

test('bővítmény: foglalt eszköznév és indítási hiba', async () => {
  const bad = { id: 'x', name: { hu: '', en: '' }, about: { hu: '', en: '' }, tools: [{ def: { name: 'naplo', description: '', input_schema: { type: 'object' as const } }, run: async () => '' }] };
  await assert.rejects(play(cfg, deps([]).d, bad), /taken/);
  const fail = { id: 'y', name: { hu: '', en: '' }, about: { hu: '', en: '' }, start: async () => { throw new Error('nincs kapcsolat'); } };
  const r = await play(cfg, deps([]).d, fail);
  assert.equal(r.reason, 'hiba');
  assert.match(r.text, /nincs kapcsolat/);
});
