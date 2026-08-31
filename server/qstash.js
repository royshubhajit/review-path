import { Receiver } from "@upstash/qstash";

export async function verifySchedulerRequest(request, body) {
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY;
  const signature = request.headers.get("upstash-signature");
  if (currentSigningKey && nextSigningKey && signature) {
    const receiver = new Receiver({ currentSigningKey, nextSigningKey });
    try {
      return await receiver.verify({ signature, body, url: request.url });
    } catch {
      return false;
    }
  }
  const fallbackSecret = process.env.CRON_SECRET;
  return Boolean(
    fallbackSecret && request.headers.get("authorization") === `Bearer ${fallbackSecret}`
  );
}
