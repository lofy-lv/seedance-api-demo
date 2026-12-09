# Seedance Video API Demo

A small Node.js project that turns a text prompt into a video using the **BytePlus ModelArk Seedance API**, and shows what each clip costs.

It covers the parts of an AI API integration that customers usually ask about:

- **Async tasks:** video generation takes minutes, so the API returns a task ID first and the video later.
- **Polling vs webhooks:** checking the task status on a timer, or letting ModelArk call your server when the status changes.
- **Errors:** clear, plain-English messages for 401, 403, 404 and 429, with automatic retries for rate limits and server errors.
- **Cost:** an estimate before you generate, the real billed tokens after, and a price sheet with margin for resellers.

There is also a **mock mode**, so you can run the whole flow without an API key or quota.

**Live demo (mock mode):** [sebin-seedance-demo.vercel.app](https://sebin-seedance-demo.vercel.app). The public site simulates the API so visitors can try the flow without being billed; run it locally with a key for real videos.

## Quick start

```bash
git clone https://github.com/lofy-lv/seedance-api-demo.git
cd seedance-api-demo
npm install
cp .env.example .env

# Try it without a key
MOCK=1 npm run generate -- "A paper boat sailing down a rainy street at night"
MOCK=1 npm start          # then open http://localhost:3000
```

To use the real API, put your key in `.env` as `ARK_API_KEY` and check `ARK_MODEL` matches a model enabled on your account. Seedance needs an active video resource pack on the ModelArk account.

## Commands

| Command | What it does |
|---|---|
| `npm run generate -- "prompt" --res 720p --dur 5 --ratio 16:9` | Estimate, create a task, poll until done, print the video link and the billed cost |
| `npm start` | Web page with a form, plus the webhook endpoint `POST /webhooks/ark` |
| `npm run quote -- 30` | Price sheet: our cost, customer price and margin at a 30% markup |
| `npm test` | Cost maths and the full mock flow |

## How it works

```
Your app                         ModelArk
   |  POST /contents/generations/tasks  |
   |----------------------------------->|   returns { id } straight away
   |                                    |
   |  GET /contents/generations/tasks/id|   status: queued -> running -> succeeded
   |----------------------------------->|   (polling, every 10 s)
   |                                    |
   |   POST /webhooks/ark  (optional)   |   or ModelArk calls you on every change
   |<-----------------------------------|   (needs a public URL, e.g. ngrok)
   |                                    |
   download content.video_url (the link expires, so save the file)
```

| File | Purpose |
|---|---|
| `src/arkClient.js` | All API calls: create task, get task, wait for task, retries, error messages |
| `src/app.js` | Express app: create/read endpoints and the webhook receiver |
| `src/server.js` | Starts the app locally (`npm start`) |
| `api/index.js`, `vercel.json` | Runs the same app as a Vercel function |
| `src/cost.js` | Token estimate, USD/AED cost and margin |
| `src/cli.js` | Command-line demo |
| `src/quote.js` | Reseller price sheet |
| `src/mockArk.js` | Fake API for mock mode, same response shape as the real one |

**Webhook notes:** ModelArk retries a callback up to 3 times if it gets no reply within 5 seconds, so the endpoint stores the update and returns `200` right away. The same status can arrive more than once, so saving it must be safe to repeat. The server still falls back to polling if a webhook never arrives.

## What it costs, in plain words

ModelArk charges for video by **tokens**, a unit of work based on the size and length of the video, not by the second. Roughly:

> tokens ≈ width × height × 24 frames per second × seconds ÷ 1024

So a bigger picture or a longer clip costs more, in a straight line: twice as long costs twice as much.

At the list price for Seedance 2.5 (480p/720p, no video input) of **$10.70 per million tokens**:

| Clip | Tokens (approx.) | Cost |
|---|---|---|
| 5 s, 480p | 48,000 | about $0.51 (AED 1.89) |
| 5 s, 720p | 108,000 | about $1.16 (AED 4.24) |
| 10 s, 720p | 216,000 | about $2.31 (AED 8.49) |

What to tell a customer:

- **Test at 480p, deliver at 720p.** Drafts at 480p cost less than half as much.
- **Every retry of a prompt is a new clip.** Get the prompt right on short 480p clips before making the final version.
- **The bill uses the real number.** The estimate is for quoting; the task result returns `usage.total_tokens`, and that is what is charged.
- **Prices change.** Check the ModelArk pricing page before quoting; `PRICE_PER_M_TOKENS` in `.env` keeps the demo in line.

## Deploying to Vercel

Import the repo in Vercel and set the environment variable `MOCK=1`. Every request is routed to `api/index.js`, which runs the same Express app. Mock tasks keep their details in the task ID, so they work across serverless instances.

Don't put a real `ARK_API_KEY` on a public deployment: anyone with the link could generate videos billed to your account. If you need real calls online, add authentication first.

## Troubleshooting

| Error | Likely cause | Fix |
|---|---|---|
| 401 | Wrong or missing API key | Create a new key in the console, update `.env` |
| 403 | Model not activated, or no video quota | Activate the model, check the resource pack |
| 404 | Wrong model ID, or task older than 7 days | Check the model list; task IDs expire after 7 days |
| 429 | Too many requests at once | The client retries; for steady traffic, ask for a higher limit |
| Status `expired` | Task waited too long in the queue | Retry, or raise `execution_expires_after` |

## Sources

- [Create a video generation task](https://docs.byteplus.com/docs/en/modelark/create-video-generation-task-api.md)
- [Video generation tutorial (polling and webhooks)](https://docs.byteplus.com/docs/en/modelark/video-generation-tutorial.md)
- [ModelArk model pricing](https://docs.byteplus.com/docs/en/modelark/model-pricing.md)

Built by [Sebin Mathew](https://sebin-mathew-portfolio.vercel.app).
