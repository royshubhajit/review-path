import {
  DEFAULT_TIME_ZONE,
  isValidDeviceId,
  isValidPushSubscription
} from "../../server/notification-domain.js";
import { isRedisConfigured, saveInstallation } from "../../server/notification-store.js";
import { isWebPushConfigured } from "../../server/web-push.js";

export async function POST(request) {
  if (!isRedisConfigured() || !isWebPushConfigured()) {
    return Response.json({ error: "Server push is not configured" }, { status: 503 });
  }
  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!isValidDeviceId(payload?.deviceId) || !isValidPushSubscription(payload?.subscription)) {
    return Response.json({ error: "Invalid push subscription" }, { status: 400 });
  }
  await saveInstallation(payload.deviceId, payload.subscription, {
    timeZone: DEFAULT_TIME_ZONE,
    currentLevel: Math.max(1, Math.min(10, Number(payload.currentLevel) || 1)),
    currentStep: typeof payload.currentStep === "string" ? payload.currentStep.slice(0, 80) : "your next review",
    averageScore: Math.max(0, Math.min(100, Number(payload.averageScore) || 0))
  });
  return Response.json({ subscribed: true, schedule: ["09:00", "16:00", "22:00"], timeZone: DEFAULT_TIME_ZONE });
}
