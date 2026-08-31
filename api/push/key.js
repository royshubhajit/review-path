import { isRedisConfigured } from "../../server/notification-store.js";
import { vapidConfiguration } from "../../server/web-push.js";

export async function GET() {
  const { publicKey } = vapidConfiguration();
  if (!publicKey || !isRedisConfigured()) {
    return Response.json({ error: "Server push is not configured" }, { status: 503 });
  }
  return Response.json({ publicKey });
}
