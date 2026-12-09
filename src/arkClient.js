// Small client for the ModelArk video generation API.
//
// Video generation is asynchronous:
//   1. POST /contents/generations/tasks       -> returns a task id straight away
//   2. GET  /contents/generations/tasks/{id}  -> status: queued, running, succeeded, failed or expired
//   3. When it succeeds, download the MP4 from content.video_url
// Instead of polling (step 2) you can pass a callback_url and ModelArk will
// POST the task to your server every time its status changes (a webhook).

import { config } from './config.js';
import { createMockTask, getMockTask } from './mockArk.js';

export class ArkError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status; // HTTP status, e.g. 401, 429
    this.code = code;     // ModelArk error code, if it sent one
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One place for every HTTP call: adds the key, reads errors, retries when rate limited.
async function request(method, path, body, attempt = 1) {
  const res = await fetch(`${config.baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (res.ok) return data;

  // 429 = too many requests, 5xx = temporary server problem: wait and try again (up to 3 times).
  if ((res.status === 429 || res.status >= 500) && attempt < 3) {
    const waitMs = 2000 * attempt;
    console.warn(`ModelArk returned ${res.status}, retrying in ${waitMs / 1000}s...`);
    await sleep(waitMs);
    return request(method, path, body, attempt + 1);
  }

  const err = data.error || {};
  throw new ArkError(err.message || `HTTP ${res.status}`, res.status, err.code);
}

// Start a text-to-video task. Returns { id }.
export async function createVideoTask({ prompt, resolution = '720p', ratio = '16:9', duration = 5, callbackUrl }) {
  if (!prompt || !prompt.trim()) throw new Error('Prompt is empty');

  const body = {
    model: config.model,
    content: [{ type: 'text', text: prompt.trim() }],
    resolution,
    ratio,
    duration,
    watermark: false,
  };
  if (callbackUrl) body.callback_url = callbackUrl;

  if (config.mock) return createMockTask(body);
  return request('POST', '/contents/generations/tasks', body);
}

// Read a task's current status (and the video URL once it has succeeded).
export async function getTask(id) {
  if (config.mock) return getMockTask(id, config.model);
  return request('GET', `/contents/generations/tasks/${encodeURIComponent(id)}`);
}

// Poll until the task finishes. onUpdate is called on every check so the caller can show progress.
export async function waitForTask(id, { intervalMs = 10_000, timeoutMs = 15 * 60_000, onUpdate } = {}) {
  const started = Date.now();
  while (true) {
    const task = await getTask(id);
    onUpdate?.(task);
    if (['succeeded', 'failed', 'expired'].includes(task.status)) return task;
    if (Date.now() - started > timeoutMs) throw new Error(`Gave up after ${timeoutMs / 60000} minutes; task ${id} is still ${task.status}`);
    await sleep(intervalMs);
  }
}

// Plain-English explanation of common errors, for support conversations.
export function explainError(err) {
  if (!(err instanceof ArkError)) return err.message;
  switch (err.status) {
    case 400: return `The request was rejected (${err.message}). Check the prompt and parameters such as resolution, ratio and duration for this model.`;
    case 401: return 'The API key is missing or wrong. Create a new key in the ModelArk console and update .env.';
    case 403: return 'The key is valid but has no access to this model, or the account has no video quota. Check model activation and resource packs.';
    case 404: return 'Task or model not found. Check the model ID, and remember task IDs are only kept for 7 days.';
    case 429: return 'Rate limit or concurrency limit reached. Slow down, or ask for a higher limit.';
    default: return `ModelArk error ${err.status}: ${err.message}`;
  }
}
