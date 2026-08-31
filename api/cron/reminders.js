import {
  DEFAULT_TIME_ZONE,
  adaptiveReminderCopy,
  reminderSlotAt,
  shouldSendReminder,
  zonedDateParts
} from "../../server/notification-domain.js";
import {
  claimReminder,
  getDailyActivity,
  getInstallation,
  isRedisConfigured,
  listDeviceIds,
  releaseReminder,
  removeInstallation
} from "../../server/notification-store.js";
import { verifySchedulerRequest } from "../../server/qstash.js";
import { isExpiredSubscriptionError, isWebPushConfigured, sendWebPush } from "../../server/web-push.js";

export async function POST(request) {
  const body = await request.text();
  if (!(await verifySchedulerRequest(request, body))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isRedisConfigured() || !isWebPushConfigured()) {
    return Response.json({ error: "Server push is not configured" }, { status: 503 });
  }
  const now = new Date();
  const slot = reminderSlotAt(now, DEFAULT_TIME_ZONE);
  if (!slot) {
    return Response.json({ push: "not-due", timeZone: DEFAULT_TIME_ZONE });
  }
  const dateKey = zonedDateParts(now, DEFAULT_TIME_ZONE).dateKey;
  const deviceIds = await listDeviceIds();
  const summary = { sent: 0, skipped: 0, deduplicated: 0, expired: 0, failed: 0 };

  for (const deviceId of deviceIds) {
    const installation = await getInstallation(deviceId);
    if (!installation?.subscription) {
      await removeInstallation(deviceId);
      summary.expired += 1;
      continue;
    }
    const activity = await getDailyActivity(deviceId, dateKey);
    if (!shouldSendReminder(activity)) {
      summary.skipped += 1;
      continue;
    }
    if (!(await claimReminder(deviceId, dateKey, slot.id))) {
      summary.deduplicated += 1;
      continue;
    }
    const copy = adaptiveReminderCopy(slot, activity ?? installation);
    try {
      await sendWebPush(installation.subscription, {
        ...copy,
        slot: slot.id,
        date: dateKey,
        url: "/"
      });
      summary.sent += 1;
    } catch (error) {
      if (isExpiredSubscriptionError(error)) {
        await removeInstallation(deviceId);
        summary.expired += 1;
      } else {
        await releaseReminder(deviceId, dateKey, slot.id);
        summary.failed += 1;
      }
    }
  }

  if (summary.failed) {
    return Response.json({ slot: slot.id, dateKey, ...summary }, { status: 503 });
  }
  return Response.json({ slot: slot.id, dateKey, ...summary });
}
