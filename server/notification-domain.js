export const DEFAULT_TIME_ZONE = "Asia/Kolkata";

export const SERVER_REMINDER_SLOTS = Object.freeze([
  { id: "morning", hour: 9, label: "9:00 AM" },
  { id: "afternoon", hour: 16, label: "4:00 PM" },
  { id: "night", hour: 22, label: "10:00 PM" }
]);

const SLOT_BY_HOUR = new Map(SERVER_REMINDER_SLOTS.map((slot) => [slot.hour, slot]));

export function zonedDateParts(date = new Date(), timeZone = DEFAULT_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    dateKey: `${values.year}-${values.month}-${values.day}`,
    hour: Number(values.hour),
    minute: Number(values.minute)
  };
}

export function reminderSlotAt(date = new Date(), timeZone = DEFAULT_TIME_ZONE) {
  const parts = zonedDateParts(date, timeZone);
  return SLOT_BY_HOUR.get(parts.hour) ?? null;
}

export function hasPracticedToday(activity) {
  return Boolean(
    activity?.practicedToday ||
      (Array.isArray(activity?.practicedTopics) && activity.practicedTopics.length > 0)
  );
}

export function shouldSendReminder(activity) {
  return !hasPracticedToday(activity);
}

export function normalizeActivityPayload(value, now = new Date()) {
  const source = value && typeof value === "object" ? value : {};
  const practicedTopics = Array.isArray(source.practicedTopics)
    ? [...new Set(source.practicedTopics.filter((topic) => typeof topic === "string" && topic.trim()).map((topic) => topic.trim()))].slice(0, 10)
    : [];
  const currentLevel = Math.max(1, Math.min(10, Number(source.currentLevel) || 1));
  const averageScore = Math.max(0, Math.min(100, Number(source.averageScore) || 0));
  return {
    practicedToday: Boolean(source.practicedToday || practicedTopics.length),
    practicedTopics,
    currentLevel,
    currentStep: typeof source.currentStep === "string" ? source.currentStep.trim().slice(0, 80) : "your next review",
    averageScore,
    syncedAt: now.toISOString()
  };
}

export function adaptiveReminderCopy(slot, activity) {
  const currentStep = activity?.currentStep || "your next review";
  const score = Math.max(0, Math.min(100, Number(activity?.averageScore) || 0));
  if (slot?.id === "morning") {
    return {
      title: "Start with one L6 review",
      body: `Three focused minutes on ${currentStep} keeps senior review judgment moving. Your reminders stop after you practise today.`
    };
  }
  if (slot?.id === "afternoon") {
    return {
      title: "Your Review Path is still waiting",
      body: score >= 70
        ? `Protect your ${score}/100 review score with one short ${currentStep} exercise. No practice is recorded yet today.`
        : `Build signal recognition with one short ${currentStep} exercise. No practice is recorded yet today.`
    };
  }
  return {
    title: "Final coach nudge for today",
    body: `Complete one ${currentStep} review before the day closes. A single attempt is enough to silence today’s reminders.`
  };
}

export function isValidDeviceId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{20,96}$/.test(value);
}

export function isValidPushSubscription(value) {
  if (!value || typeof value !== "object") return false;
  try {
    const endpoint = new URL(value.endpoint);
    return endpoint.protocol === "https:" &&
      typeof value.keys?.auth === "string" && value.keys.auth.length >= 8 &&
      typeof value.keys?.p256dh === "string" && value.keys.p256dh.length >= 16;
  } catch {
    return false;
  }
}
