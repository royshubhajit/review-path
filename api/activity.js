import {
  DEFAULT_TIME_ZONE,
  isValidDeviceId,
  normalizeActivityPayload,
  zonedDateParts
} from "../server/notification-domain.js";
import { isRedisConfigured, saveDailyActivity } from "../server/notification-store.js";

export async function POST(request) {
  if (!isRedisConfigured()) {
    return Response.json({ error: "Activity sync is not configured" }, { status: 503 });
  }
  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!isValidDeviceId(payload?.deviceId)) {
    return Response.json({ error: "Invalid device" }, { status: 400 });
  }
  const now = new Date();
  const dateKey = zonedDateParts(now, DEFAULT_TIME_ZONE).dateKey;
  const activity = normalizeActivityPayload(payload, now);
  await saveDailyActivity(payload.deviceId, dateKey, activity);
  return Response.json({ saved: true, dateKey, practicedToday: activity.practicedToday });
}
