import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cameraProblem, download, runCamera } from '../src/tracker.js';

const reply = (chunks, headers = {}, status = 200) =>
  new Response(new ReadableStream({ start: (c) => (chunks.forEach((n) => c.enqueue(new Uint8Array(n).fill(n))), c.close()) }), { headers, status });

test('a download reports how much has arrived and gives every byte', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => reply([2, 3, 5], { 'content-length': '10' }));
  const shares = [];
  const bytes = await download('x', { onShare: (s) => shares.push(s) });
  assert.deepEqual(shares, [0.2, 0.5, 1]);
  assert.deepEqual([...bytes], [2, 2, 3, 3, 3, 5, 5, 5, 5, 5]);
});

test('a download without a length never passes the end', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => reply([6, 6]));
  const shares = [];
  await download('x', { size: 8, onShare: (s) => shares.push(s) });
  assert.deepEqual(shares, [0.75, 1]);
});

test('a failed download is explained as one', async (t) => {
  for (const make of [async () => reply([1], {}, 503), async () => { throw new TypeError('Failed to fetch'); }]) {
    t.mock.method(globalThis, 'fetch', make);
    await assert.rejects(download('x'), (err) => /could not download/.test(cameraProblem(err)));
  }
});

test("a browser without a camera says where to go, and shows no code", async (t) => {
  t.mock.method(globalThis, 'fetch', async () => reply([1]));
  const video = { srcObject: null };
  await assert.rejects(runCamera(video, { onStatus() {}, onHands() {} }), (err) => /Safari or Chrome/.test(cameraProblem(err)));
  assert.doesNotMatch(cameraProblem(new TypeError("Cannot read properties of undefined (reading 'x')")), /undefined|properties/);
});
