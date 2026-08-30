# Review Path

An offline-first, single-user Python code-review PWA designed for three-minute practice on an iPhone 14 Pro.

## What is included

- Ten named Python topics with twelve curated reviews each
- Ten-question coaching practice sets for every topic (nine core reviews plus one dedicated drill)
- Four plausible choices per question, each with question-specific near-miss feedback
- Plain-language choices without review-severity shorthand
- Balanced correct-answer positions and answer lengths to prevent guessing shortcuts
- Fixed local scoring with no AI, API, or subjective grading
- Coach hints recorded separately without changing the try-based score
- Dedicated answer explanations gated by an `I understand` action
- A clickable explanation for every incorrect alternative after the right answer is found
- An Original/Improved code switch on every post-answer explanation
- Question-specific Read More concept guides with two key ideas, a Python example, and a review lens
- Post-test answer review with Read More access only after the timed assessment is submitted
- Rounded, larger mobile typography tuned at the iPhone 14 Pro 393 × 852 CSS-pixel viewport
- A fresh randomized order for unfinished questions whenever a topic is reopened
- Try-based lesson scoring: 100, 50, 25, or 0 from the first through fourth distinct choice
- Three cumulative 30-minute curriculum tests after topics 3, 6, and 10
- Fifteen randomly selected unseen assessment questions with 70% required to advance
- Resumable in-progress tests whose timer continues from the original start time
- Two-sentence reusable principles that explain both the rule and when it matters
- A full-screen topic Coach debrief with thumb rules and spot/fix guidance
- First-attempt accuracy, top-five issue diagnosis, streaks, and lifetime stats
- Coaching practice launched directly from a missed topic in Insights, with ten randomized drills
- Local reminder module checks untouched topics at 9am, 4pm, and 10pm when the app is open (closed-app iPhone delivery requires a future push service)
- Curriculum gates are shown inline in the home path after topics 3, 6, and 10, with the next required gate highlighted
- Home reminders include a “Send test” action that verifies device notification permission without consuming a scheduled reminder slot
- Checkpoints at Levels 3, 6, and 10, aligned with curriculum gates
- Seven-day inactivity recovery from the last completed checkpoint
- Local-only persistence with no API, account, or remote database
- Installable manifest and offline app-shell cache

## Run locally

```sh
npm run serve
```

Then open `http://localhost:4173`.

## Verify

```sh
npm test
```

Progress is stored in browser `localStorage` under `review-path-progress-v2`; reminder slots use `review-path-notifications-v1`.

## Content authoring policy

Question prompts, answer choices, explanations, and question-specific Read More lessons require a frontier-model content pass and deterministic validation before release. UI-only implementation may use a lighter model. The shipped PWA never calls a model or external scoring API at runtime.
