import webpush from "web-push";

export function vapidConfiguration() {
  return {
    publicKey: process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "",
    privateKey: process.env.VAPID_PRIVATE_KEY || "",
    subject: process.env.VAPID_SUBJECT || "https://review-path.vercel.app"
  };
}

export function isWebPushConfigured() {
  const config = vapidConfiguration();
  return Boolean(config.publicKey && config.privateKey && config.subject);
}

export async function sendWebPush(subscription, payload, options = {}) {
  const config = vapidConfiguration();
  if (!config.publicKey || !config.privateKey || !config.subject) {
    throw new Error("WEB_PUSH_NOT_CONFIGURED");
  }
  webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
  return await webpush.sendNotification(subscription, JSON.stringify(payload), {
    TTL: options.TTL ?? 60 * 60 * 6,
    urgency: options.urgency ?? "high"
  });
}

export function isExpiredSubscriptionError(error) {
  return error?.statusCode === 404 || error?.statusCode === 410;
}
