// Fake ModelArk for MOCK=1, so the demo runs without an API key or quota.
// Each task moves queued -> running -> succeeded over about 6 seconds and returns
// the same response shape as the real API, including usage.total_tokens.
//
// The task details are packed into the task ID itself, so no state is stored.
// That keeps mock mode working on serverless hosting (Vercel), where each
// request may run on a different instance.

import { randomUUID } from 'node:crypto';
import { estimateTokens } from './cost.js';

const RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'];

export function createMockTask(body) {
  const ratioIndex = Math.max(0, RATIOS.indexOf(body.ratio));
  const id = `cgt-mock-${Date.now()}-${body.resolution}-${body.duration}-${ratioIndex}-${randomUUID().slice(0, 6)}`;

  // Simulate the webhook: call callback_url when the status changes.
  // Skipped on Vercel, where work after the response is not guaranteed to run.
  if (body.callback_url && !process.env.VERCEL) {
    for (const delay of [2000, 6500]) {
      setTimeout(() => {
        fetch(body.callback_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(getMockTask(id, body.model)),
        }).catch(() => {});
      }, delay);
    }
  }
  return { id };
}

export function getMockTask(id, model = 'mock-model') {
  const m = /^cgt-mock-(\d+)-(\w+)-(\d+)-(\d+)-\w+$/.exec(id);
  if (!m) {
    const err = new Error('Task not found');
    err.status = 404;
    throw err;
  }
  const createdAt = Number(m[1]);
  const resolution = m[2];
  const duration = Number(m[3]);
  const ratio = RATIOS[Number(m[4])] || '16:9';

  const age = Date.now() - createdAt;
  const status = age < 2000 ? 'queued' : age < 6000 ? 'running' : 'succeeded';
  const task = {
    id,
    model,
    status,
    created_at: Math.floor(createdAt / 1000),
    updated_at: Math.floor(Date.now() / 1000),
  };
  if (status === 'succeeded') {
    const tokens = estimateTokens(resolution, duration);
    task.content = { video_url: 'https://example.com/mock-video.mp4' };
    task.usage = { completion_tokens: tokens, total_tokens: tokens };
    task.resolution = resolution;
    task.ratio = ratio;
    task.duration = duration;
    task.mock = true;
  }
  return task;
}
