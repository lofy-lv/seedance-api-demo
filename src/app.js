// Express app (shared by the local server and the Vercel function).
// Web demo: a form to create videos, plus a webhook endpoint that ModelArk calls
// when a task changes status. Task status is kept in memory (a real product would use a database).

import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, checkConfig } from './config.js';
import { createVideoTask, getTask, explainError } from './arkClient.js';
import { estimateTokens, tokensToUsd, usdToAed } from './cost.js';

checkConfig();

const app = express();
app.use(express.json({ limit: '1mb' }));
const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
app.use(express.static(publicDir));

// Lets the page show a "mock mode" note.
app.get('/api/info', (req, res) => res.json({ mock: config.mock, model: config.model, pricePerMillionTokens: config.pricePerMillionTokens }));

const tasks = new Map(); // task id -> latest task data we have seen

// In local mock mode the "public" URL is just this server. On Vercel, mock mode uses polling only.
const publicBase = config.publicBaseUrl || (config.mock && !process.env.VERCEL ? `http://localhost:${config.port}` : '');

function costSummary(task) {
  const tokens = task.usage?.total_tokens;
  if (!tokens) return null;
  const usd = tokensToUsd(tokens, config.pricePerMillionTokens);
  return { tokens, usd: +usd.toFixed(4), aed: +usdToAed(usd).toFixed(2) };
}

// Estimate before creating, so the customer sees the price first.
app.get('/api/estimate', (req, res) => {
  try {
    const tokens = estimateTokens(req.query.resolution || '720p', Number(req.query.duration || 5));
    const usd = tokensToUsd(tokens, config.pricePerMillionTokens);
    res.json({ tokens, usd: +usd.toFixed(4), aed: +usdToAed(usd).toFixed(2) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Create a video task.
app.post('/api/videos', async (req, res) => {
  try {
    const { prompt, resolution = '720p', ratio = '16:9', duration = 5 } = req.body;
    const callbackUrl = publicBase ? `${publicBase}/webhooks/ark` : undefined;
    const { id } = await createVideoTask({ prompt, resolution, ratio, duration: Number(duration), callbackUrl });
    tasks.set(id, { id, status: 'queued' });
    res.status(201).json({ id, webhook: Boolean(callbackUrl) });
  } catch (err) {
    res.status(err.status || 400).json({ error: explainError(err) });
  }
});

// Read a task. Uses webhook data if we have a final result, otherwise asks ModelArk (polling fallback).
app.get('/api/videos/:id', async (req, res) => {
  try {
    let task = tasks.get(req.params.id);
    if (!task || !['succeeded', 'failed', 'expired'].includes(task.status)) {
      task = await getTask(req.params.id);
      tasks.set(task.id, task);
    }
    res.json({ ...task, cost: costSummary(task) });
  } catch (err) {
    res.status(err.status || 500).json({ error: explainError(err) });
  }
});

// Webhook: ModelArk POSTs the task here on every status change.
// Reply 200 quickly: ModelArk retries up to 3 times if it gets no answer within 5 seconds.
app.post('/webhooks/ark', (req, res) => {
  const task = req.body;
  if (!task?.id || !task?.status) return res.status(400).json({ error: 'Not a task payload' });

  const previous = tasks.get(task.id)?.status;
  tasks.set(task.id, task);
  console.log(`[webhook] ${task.id}: ${previous || 'new'} -> ${task.status}`);
  res.sendStatus(200);
});

export default app;
