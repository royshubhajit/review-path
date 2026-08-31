import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import {
  DEFAULT_TIME_ZONE,
  adaptiveReminderCopy,
  hasPracticedToday,
  isValidDeviceId,
  isValidPushSubscription,
  normalizeActivityPayload,
  reminderSlotAt,
  shouldSendReminder,
  zonedDateParts
} from "../server/notification-domain.js";

test("QStash reminder hours are interpreted in Asia/Kolkata", () => {
  assert.equal(DEFAULT_TIME_ZONE, "Asia/Kolkata");
  assert.equal(reminderSlotAt(new Date("2030-01-01T03:30:00Z")).id, "morning");
  assert.equal(reminderSlotAt(new Date("2030-01-01T10:30:00Z")).id, "afternoon");
  assert.equal(reminderSlotAt(new Date("2030-01-01T16:30:00Z")).id, "night");
  assert.equal(reminderSlotAt(new Date("2030-01-01T04:30:00Z")), null);
  assert.deepEqual(zonedDateParts(new Date("2030-01-01T20:00:00Z")), {
    dateKey: "2030-01-02",
    hour: 1,
    minute: 30
  });
});

test("a single practice stops the remaining server reminders for that day", () => {
  assert.equal(shouldSendReminder(null), true);
  assert.equal(shouldSendReminder({ practicedToday: false, practicedTopics: [] }), true);
  assert.equal(hasPracticedToday({ practicedTopics: ["Python basics"] }), true);
  assert.equal(shouldSendReminder({ practicedToday: true, practicedTopics: [] }), false);
});

test("activity sync stores only the compact adaptive reminder summary", () => {
  const activity = normalizeActivityPayload({
    practicedTopics: ["Loops", "Loops", "Space complexity"],
    currentLevel: 99,
    currentStep: "A".repeat(120),
    averageScore: 115,
    unrelatedProgress: { enormous: true }
  }, new Date("2030-01-01T00:00:00Z"));
  assert.deepEqual(activity.practicedTopics, ["Loops", "Space complexity"]);
  assert.equal(activity.practicedToday, true);
  assert.equal(activity.currentLevel, 10);
  assert.equal(activity.currentStep.length, 80);
  assert.equal(activity.averageScore, 100);
  assert.equal("unrelatedProgress" in activity, false);
});

test("push identifiers and subscriptions are validated before Redis writes", () => {
  assert.equal(isValidDeviceId("a".repeat(48)), true);
  assert.equal(isValidDeviceId("short"), false);
  assert.equal(isValidPushSubscription({
    endpoint: "https://push.example.test/device/1",
    keys: { auth: "12345678", p256dh: "1234567890123456" }
  }), true);
  assert.equal(isValidPushSubscription({
    endpoint: "http://push.example.test/device/1",
    keys: { auth: "12345678", p256dh: "1234567890123456" }
  }), false);
});

test("adaptive copy stays L6-specific and changes by reminder slot", () => {
  const activity = { currentStep: "Concurrency", averageScore: 82 };
  const morning = adaptiveReminderCopy({ id: "morning" }, activity);
  const afternoon = adaptiveReminderCopy({ id: "afternoon" }, activity);
  const night = adaptiveReminderCopy({ id: "night" }, activity);
  assert.match(morning.title, /L6/);
  assert.match(morning.body, /Concurrency/);
  assert.match(afternoon.body, /82\/100/);
  assert.match(night.title, /Final coach nudge/);
});

test("the checked-in QStash schedule is signed, timezone-aware, and retries", async () => {
  const script = await readFile(new URL("../scripts/configure-qstash.mjs", import.meta.url), "utf8");
  const receiver = await readFile(new URL("../server/qstash.js", import.meta.url), "utf8");
  assert.match(script, /CRON_TZ=Asia\/Kolkata 0 9,16,22 \* \* \*/);
  assert.match(script, /retries: 3/);
  assert.match(receiver, /Receiver/);
  assert.match(receiver, /upstash-signature/);
});

test("Redis accepts both direct Upstash and Vercel Marketplace variable names", async () => {
  const store = await readFile(new URL("../server/notification-store.js", import.meta.url), "utf8");
  assert.match(store, /UPSTASH_REDIS_REST_URL/);
  assert.match(store, /UPSTASH_REDIS_KV_REST_API_URL/);
  assert.match(store, /UPSTASH_REDIS_KV_REST_API_TOKEN/);
});

test("the complete offline client payload stays below one megabyte", async () => {
  const clientFiles = [
    "index.html", "styles.css", "app.js", "logic.js", "notifications.js",
    "levels.js", "question-additions.js", "assessments.js", "concept-articles.js",
    "concept-articles-foundations.js", "concept-articles-advanced.js", "sw.js",
    "question-expansion-foundations.js", "question-expansion-core.js",
    "question-expansion-advanced.js", "concept-articles-expansion-foundations.js",
    "concept-articles-expansion-core.js", "concept-articles-expansion-advanced.js",
    "manifest.webmanifest", "icon.svg"
  ];
  const sizes = await Promise.all(clientFiles.map(async (file) => (await stat(new URL(`../${file}`, import.meta.url))).size));
  const bytes = sizes.reduce((total, size) => total + size, 0);
  assert.ok(bytes < 1_000_000, `client payload is ${bytes} bytes`);
});
