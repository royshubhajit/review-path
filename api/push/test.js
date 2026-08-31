import { adaptiveReminderCopy, isValidDeviceId } from "../../server/notification-domain.js";
import { getInstallation, isRedisConfigured, removeInstallation } from "../../server/notification-store.js";
import { isExpiredSubscriptionError, isWebPushConfigured, sendWebPush } from "../../server/web-push.js";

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
  if (!isValidDeviceId(payload?.deviceId)) {
    return Response.json({ error: "Invalid device" }, { status: 400 });
  }
  const installation = await getInstallation(payload.deviceId);
  if (!installation?.subscription) {
    return Response.json({ error: "No server push subscription found" }, { status: 404 });
  }
  const copy = adaptiveReminderCopy({ id: "morning" }, installation);
  try {
    await sendWebPush(installation.subscription, {
      title: "Review Path server push works",
      body: `${copy.body} This test came from the server, so the app may be closed.`,
      slot: "test",
      date: "today",
      url: "/"
    }, { TTL: 60 * 10 });
    return Response.json({ sent: true });
  } catch (error) {
    if (isExpiredSubscriptionError(error)) {
      await removeInstallation(payload.deviceId);
      return Response.json({ error: "Subscription expired; enable reminders again" }, { status: 410 });
    }
    return Response.json({ error: "Server push failed" }, { status: 502 });
  }
}
