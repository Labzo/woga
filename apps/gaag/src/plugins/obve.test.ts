import { test } from 'node:test';
import assert from 'node:assert/strict';
import { obvePlugin, OBVE_URL } from './obve.ts';
import { play, type RunConfig } from '../agent.ts';

function fakeBridge() {
  const sent: any[] = [];
  let state = { vezet: 'ember', fazis: 'kezi', sebesseg_kmh: 0, cel_kmh: 40 };
  const f = async (url: string, init?: { method?: string; body?: string }) => {
    assert.ok(url.startsWith(OBVE_URL));
    if (init?.body) {
      const b = JSON.parse(init.body); sent.push(b);
      if (b.cmd === 'atvesz') state = { ...state, vezet: 'ga-ag', fazis: 'var' };
      if (b.cmd === 'cel') { if (b.kmh > 400) return { ok: true, status: 200, text: async () => '{"error":"kmh 0–400 kell"}' }; state = { ...state, cel_kmh: b.kmh }; }
      if (b.cmd === 'indulj') state = { ...state, fazis: 'megy' };
      if (b.cmd === 'allj') state = { ...state, fazis: 'allj' };
    }
    return { ok: true, status: 200, text: async () => JSON.stringify(state) };
  };
  return { f, sent };
}

const cfg: RunConfig = {
  model: 'claude-opus-5-6', effort: 'medium', lang: 'hu',
  game: { name: 'openBVE', kind: 'pc', notes: '', allowSave: false },
  maxEdge: 1366, turnsPerEpisode: 10, maxTurns: 10, budgetUsd: 5, readPause: 3, notes: '',
};
const usage = { input_tokens: 10, output_tokens: 10 };
const tu = (id: string, name: string, input: unknown) => ({ type: 'tool_use', id, name, input });

test('openBVE: átvétel, célsebesség, indulás, állapot a körök végén, leálláskor megáll', async () => {
  const { f, sent } = fakeBridge();
  const script = [
    { content: [tu('a', 'obve_cel', { kmh: 80 }), tu('b', 'obve_indulj', {})], stop_reason: 'tool_use', usage },
    { content: [tu('c', 'obve_cel', { kmh: 999 })], stop_reason: 'tool_use', usage },
    { content: [tu('d', 'megallas', { ok: 'kesz', uzenet: '' })], stop_reason: 'tool_use', usage },
  ];
  const reqs: any[] = []; let i = 0;
  const r = await play(cfg, {
    async call(q) { reqs.push(JSON.parse(JSON.stringify(q))); return script[i++] as any; },
    async shot() { return { data: '', width: 1, height: 1 }; }, async zoom() { return { data: '', width: 1, height: 1 }; },
    async act() { return 'OK'; }, async stopped() { return false; }, log() {},
  }, obvePlugin(f));
  assert.equal(r.reason, 'kesz');
  assert.deepEqual(sent.map((s) => s.cmd), ['atvesz', 'cel', 'indulj', 'cel', 'allj']);
  const t1 = reqs[1].messages.at(-1).content;
  assert.match(t1.at(-1).text, /openbve status[\s\S]*"fazis":"megy"[\s\S]*"cel_kmh":80/);
  const t2 = reqs[2].messages.at(-1).content;
  assert.equal(t2[0].is_error, true);
  assert.match(t2[0].content, /kmh 0–400/);
  assert.ok(reqs[0].tools.some((t: any) => t.type === 'computer_toolset_20260801'));
  assert.match(reqs[0].system, /Do NOT press the power, brake or reverser keys/);
});

test('openBVE: ha a híd nem fut, érthető hibával áll meg', async () => {
  const f = async () => { throw new Error('connection refused'); };
  const r = await play(cfg, {
    async call() { throw new Error('nem hívható'); }, async shot() { return { data: '', width: 1, height: 1 }; },
    async zoom() { return { data: '', width: 1, height: 1 }; }, async act() { return ''; }, async stopped() { return false; }, log() {},
  }, obvePlugin(f as any));
  assert.equal(r.reason, 'hiba');
  assert.match(r.text, /openbve: connection refused/);
});
