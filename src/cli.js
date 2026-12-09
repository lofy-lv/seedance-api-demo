// Command-line demo: shows the estimated cost, creates a task, polls until done,
// then prints the video link and the actual cost.
//
// Usage:
//   npm run generate -- "A paper boat sailing down a rainy Dubai street" --res 720p --dur 5 --ratio 16:9

import { config, checkConfig } from './config.js';
import { createVideoTask, waitForTask, explainError } from './arkClient.js';
import { estimateTokens, tokensToUsd, formatMoney } from './cost.js';

function parseArgs(argv) {
  const opts = { resolution: '720p', duration: 5, ratio: '16:9', prompt: '' };
  const words = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--res') opts.resolution = argv[++i];
    else if (argv[i] === '--dur') opts.duration = Number(argv[++i]);
    else if (argv[i] === '--ratio') opts.ratio = argv[++i];
    else words.push(argv[i]);
  }
  opts.prompt = words.join(' ');
  return opts;
}

async function main() {
  checkConfig();
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.prompt) {
    console.log('Usage: npm run generate -- "your prompt" [--res 720p] [--dur 5] [--ratio 16:9]');
    process.exit(1);
  }

  const estTokens = estimateTokens(opts.resolution, opts.duration);
  console.log(`Model:     ${config.model}${config.mock ? ' (MOCK mode, nothing is billed)' : ''}`);
  console.log(`Video:     ${opts.duration}s, ${opts.resolution}, ${opts.ratio}`);
  console.log(`Estimate:  ~${estTokens.toLocaleString()} tokens ≈ ${formatMoney(tokensToUsd(estTokens, config.pricePerMillionTokens))}\n`);

  const { id } = await createVideoTask(opts);
  console.log(`Task created: ${id}`);

  let lastStatus = '';
  const task = await waitForTask(id, {
    intervalMs: config.mock ? 1000 : 10_000,
    onUpdate: (t) => {
      if (t.status !== lastStatus) {
        console.log(`  ${new Date().toLocaleTimeString()}  ${t.status}`);
        lastStatus = t.status;
      }
    },
  });

  if (task.status !== 'succeeded') {
    console.error(`\nTask ended with status "${task.status}". ${task.error?.message || ''}`);
    process.exit(1);
  }

  const used = task.usage?.total_tokens ?? 0;
  console.log(`\nVideo:     ${task.content.video_url}`);
  console.log(`Billed:    ${used.toLocaleString()} tokens = ${formatMoney(tokensToUsd(used, config.pricePerMillionTokens))}`);
  console.log('Note: the video link expires, so download it soon.');
}

main().catch((err) => {
  console.error(`\nError: ${explainError(err)}`);
  process.exit(1);
});
