// Fake ModelArk for MOCK=1, so the demo runs without an API key or quota.
// Each task moves queued -> running -> succeeded over about 6 seconds and returns
// the same response shape as the real API, including usage.total_tokens.

import { randomUUID } from 'node:crypto';
import { estimateTokens } from './cost.js';

const tasks = new Map();

export function createMockTask(body) {
  const id = `cgt-mock-${randomUUID().slice(0, 8)}`;
  tasks.set(id, { body, createdAt: Date.now() });

  // Simulate the webhook: call callback_url when the status changes.
  if (body.callback_url) {
    for (const delay of [2000, 6500]) {
      setTimeout(() => {
        fetch(body.callback_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(getMockTask(id)),
        }).catch(() => {});
      }, delay);
    }
  }
  return { id };
}

export function getMockTask(id) {
  const t = tasks.get(id);
  if (!t) {
    const err = new Error('Task not found');
    err.status = 404;
    throw err;
  }
  const age = Date.now() - t.createdAt;
  const status = age < 2000 ? 'queued' : age < 6000 ? 'running' : 'succeeded';
  const created = Math.floor(t.createdAt / 1000);
  const task = {
    id,
    model: t.body.model,
    status,
    created_at: created,
    updated_at: Math.floor(Date.now() / 1000),
  };
  if (status === 'succeeded') {
    const tokens = estimateTokens(t.body.resolution, t.body.duration);
    task.content = { video_url: 'https://example.com/mock-video.mp4' };
    task.usage = { completion_tokens: tokens, total_tokens: tokens };
    task.resolution = t.body.resolution;
    task.ratio = t.body.ratio;
    task.duration = t.body.duration;
  }
  return task;
}
