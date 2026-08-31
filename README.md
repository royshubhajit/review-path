# Review Path

An offline-first, single-user Python code-review PWA designed for three-minute practice on an iPhone 14 Pro.

## What is included

- Ten named Python topics with a curated 20-question pool each; every learning round draws 12
- Ten-question coaching practice sets for every topic (nine core reviews plus one dedicated drill)
- Four plausible choices per question, each with question-specific near-miss feedback
- Plain-language choices without review-severity shorthand
- Balanced correct-answer positions and answer lengths to prevent guessing shortcuts
- Fixed local scoring with no AI, API, or subjective grading
- Coach hints recorded separately without changing the try-based score
- Dedicated answer explanations gated by an `I understand` action
- A clickable explanation for every incorrect alternative after the right answer is found
- An Original/Improved code switch on every post-answer explanation
- Longer end-to-end Read More guides with key ideas, production impact, an example, a strong review comment, a review lens, and a reusable L6 thumb rule
- Post-test answer review with Read More access only after the timed assessment is submitted
- Rounded, larger mobile typography tuned at the iPhone 14 Pro 393 × 852 CSS-pixel viewport
- A persistent randomized 12-question round for unfinished topics, so progress never shifts mid-round
- Fresh 12-question replays after mastery, prioritizing reviews the learner has not seen before
- Try-based lesson scoring: 100, 50, 25, or 0 from the first through fourth distinct choice
- Three cumulative 30-minute curriculum tests after topics 3, 6, and 10
- Fifteen randomly selected unseen assessment questions with 70% required to advance
- Resumable in-progress tests whose timer continues from the original start time
- Two-sentence reusable principles that explain both the rule and when it matters
- A full-screen topic Coach debrief with thumb rules and spot/fix guidance
- First-attempt accuracy, top-five issue diagnosis, streaks, and lifetime stats
- Coaching practice launched directly from a missed topic in Insights, with ten randomized drills
- Standards-based Web Push that can reach an installed iPhone PWA while it is backgrounded or closed
- Upstash Redis stores only the push subscription and compact daily practice summary; QStash calls the signed reminder endpoint at 9am, 4pm, and 10pm IST
- Adaptive reminders stop for the rest of the day after the first recorded practice attempt
- Curriculum gates are shown inline in the home path after topics 3, 6, and 10, with the next required gate highlighted
- Home reminders include a server-side “Send test” action without consuming a scheduled reminder slot
- Checkpoints at Levels 3, 6, and 10, aligned with curriculum gates
- Seven-day inactivity recovery from the last completed checkpoint
- Full learning progress stays in local storage; only a small reminder summary is synced to Redis
- Installable manifest and offline app-shell cache
- A deterministic test keeps the complete offline client payload below 1 MB

## Run locally

```sh
npm run serve
```

Then open `http://localhost:4173`. Static learning works locally; Vercel Functions are required to exercise server push.

## Verify

```sh
npm test
```

Progress is stored in browser `localStorage` under `review-path-progress-v2`. The server receives only the installation ID, push subscription, current curriculum step, average score, and whether any topic was practised today.

## Server push configuration

1. Create and connect Upstash Redis and QStash to the Vercel project. The server accepts the direct Upstash names and Vercel Marketplace's `UPSTASH_REDIS_KV_REST_API_*` names.
2. Add the variables shown in `.env.example` to Vercel Production, Preview, and Development.
3. Generate one VAPID key pair with `npx web-push generate-vapid-keys --json`; keep the private key server-side.
4. Create one QStash schedule for `/api/cron/reminders` at 9am, 4pm, and 10pm in `Asia/Kolkata`. As a CLI alternative, run `npm run configure:qstash` with `QSTASH_TOKEN` and `APP_ORIGIN` available; do not use both methods or you will create duplicate schedules.
5. Redeploy after environment variables are connected.

On iPhone, Web Push requires iOS 16.4 or later, installation through Safari’s Add to Home Screen action, and a user tap on Enable before permission can be requested. Delivery is handled by the operating system and push service, so no web application can promise delivery through Focus modes, disabled notifications, loss of connectivity, or an expired subscription.

## Content authoring policy

Question prompts, answer choices, explanations, and question-specific Read More lessons require a frontier-model content pass and deterministic validation before release. UI-only implementation may use a lighter model. The shipped PWA never calls a model or external scoring API at runtime.
