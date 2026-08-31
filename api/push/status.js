import { DEFAULT_TIME_ZONE, isValidDeviceId, zonedDateParts } from "../../server/notification-domain.js";
import {
  getDailyActivity,
  getInstallation,
  isRedisConfigured
} from "../../server/notification-store.js";
import { isWebPushConfigured } from "../../server/web-push.js";

export async function GET(request) {
  const configured = isRedisConfigured() && isWebPushConfigured();
  if (!configured) return Response.json({ configured: false, subscribed: false });
  const deviceId = new URL(request.url).searchParams.get("deviceId");
  if (!isValidDeviceId(deviceId)) {
    return Response.json({ error: "Invalid device" }, { status: 400 });
  }
  const installation = await getInstallation(deviceId);
  const dateKey = zonedDateParts(new Date(), DEFAULT_TIME_ZONE).dateKey;
  const activity = installation ? await getDailyActivity(deviceId, dateKey) : null;
  return Response.json({
    configured: true,
    subscribed: Boolean(installation?.subscription),
    practicedToday: Boolean(activity?.practicedToday),
    practicedTopics: activity?.practicedTopics ?? [],
    dateKey,
    timeZone: DEFAULT_TIME_ZONE
  });
}
