export const NOTIFICATION_STORAGE_KEY = "review-path-notifications-v1";

export const NOTIFICATION_SLOTS = [
  { id: "morning", label: "Morning", hour: 9 },
  { id: "afternoon", label: "Afternoon", hour: 16 },
  { id: "night", label: "Night", hour: 22 }
];

export function freshNotificationState() {
  return {
    version: 1,
    badgeCount: 0,
    sentSlots: {},
    lastOpenedDate: null
  };
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function normalizeNotificationState(value) {
  if (!value || typeof value !== "object" || value.version !== 1) {
    return freshNotificationState();
  }
  return {
    ...freshNotificationState(),
    ...value,
    sentSlots: value.sentSlots && typeof value.sentSlots === "object" ? value.sentSlots : {},
    badgeCount: Math.max(0, Number(value.badgeCount) || 0)
  };
}

export function resetNotificationBadge(state, date = new Date()) {
  return {
    ...state,
    badgeCount: 0,
    lastOpenedDate: localDateKey(date)
  };
}

export function missingTopics(progress, levels, today = localDateKey()) {
  return levels
    .filter((level) => progress.topicActivity?.[level.topic] !== today)
    .map((level) => level.topic);
}

export function notificationSlotsDue(state, date = new Date()) {
  const today = localDateKey(date);
  const minutes = date.getHours() * 60 + date.getMinutes();
  return NOTIFICATION_SLOTS.filter(
    (slot) =>
      minutes >= slot.hour * 60 &&
      minutes < slot.hour * 60 + 90 &&
      !state.sentSlots[`${today}:${slot.id}`]
  );
}

export function markNotificationSent(state, slotId, date = new Date()) {
  const today = localDateKey(date);
  return {
    ...state,
    badgeCount: state.badgeCount + 1,
    sentSlots: {
      ...state.sentSlots,
      [`${today}:${slotId}`]: true
    }
  };
}

export function pruneNotificationState(state, date = new Date()) {
  const cutoff = new Date(date);
  cutoff.setDate(cutoff.getDate() - 14);
  cutoff.setHours(0, 0, 0, 0);
  const sentSlots = Object.fromEntries(
    Object.entries(state.sentSlots).filter(([key]) => {
      const day = new Date(`${key.slice(0, 10)}T00:00:00`);
      return !Number.isNaN(day.getTime()) && day >= cutoff;
    })
  );
  return { ...state, sentSlots };
}

export function reminderCopy(topics) {
  if (!topics.length) return null;
  if (topics.length === 1) {
    return {
      title: "Your coach is nudging you",
      body: `You have not practiced ${topics[0]} today. One focused review keeps the streak alive.`
    };
  }
  const preview = topics.slice(0, 2).join(" and ");
  return {
    title: "Your coach is nudging you",
    body: `You still have ${topics.length} topics to practice today, including ${preview}. Start with one review.`
  };
}
