// Runs the full create -> poll -> succeeded flow against the mock API (no key needed).
process.env.MOCK = '1';

import { test } from 'node:test';
import assert from 'node:assert/strict';

const { createVideoTask, waitForTask } = await import('../src/arkClient.js');

test('mock task goes from queued to succeeded and reports usage', async () => {
  const { id } = await createVideoTask({ prompt: 'test clip', resolution: '480p', duration: 5 });
  assert.match(id, /^cgt-mock-/);

  const seen = new Set();
  const task = await waitForTask(id, { intervalMs: 500, onUpdate: (t) => seen.add(t.status) });

  assert.equal(task.status, 'succeeded');
  assert.ok(seen.has('queued'));
  assert.ok(task.content.video_url);
  assert.ok(task.usage.total_tokens > 0);
});

test('empty prompt is rejected before calling the API', async () => {
  await assert.rejects(() => createVideoTask({ prompt: '   ' }), /Prompt is empty/);
});
