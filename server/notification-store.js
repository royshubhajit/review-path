import { Redis } from "@upstash/redis";

const PREFIX = "review-path";
const INSTALLATION_TTL_SECONDS = 60 * 60 * 24 * 400;
const ACTIVITY_TTL_SECONDS = 60 * 60 * 24 * 60;
const CLAIM_TTL_SECONDS = 60 * 60 * 36;

let redisClient;

export function getRedis() {
  if (redisClient) return redisClient;
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.UPSTASH_REDIS_KV_REST_API_URL ||
    process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.UPSTASH_REDIS_KV_REST_API_TOKEN ||
    process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  redisClient = new Redis({ url, token });
  return redisClient;
}

export function isRedisConfigured() {
  return Boolean(getRedis());
}

function requireRedis() {
  const redis = getRedis();
  if (!redis) throw new Error("UPSTASH_REDIS_NOT_CONFIGURED");
  return redis;
}

const installationKey = (deviceId) => `${PREFIX}:installation:${deviceId}`;
const activityKey = (deviceId, dateKey) => `${PREFIX}:activity:${deviceId}:${dateKey}`;
const reminderKey = (deviceId, dateKey, slotId) => `${PREFIX}:reminder:${deviceId}:${dateKey}:${slotId}`;
const deviceSetKey = `${PREFIX}:devices`;

export async function saveInstallation(deviceId, subscription, metadata = {}) {
  const redis = requireRedis();
  const existing = (await redis.get(installationKey(deviceId))) ?? {};
  const installation = {
    ...existing,
    ...metadata,
    deviceId,
    subscription,
    updatedAt: new Date().toISOString()
  };
  await Promise.all([
    redis.set(installationKey(deviceId), installation, { ex: INSTALLATION_TTL_SECONDS }),
    redis.sadd(deviceSetKey, deviceId)
  ]);
  return installation;
}

export async function getInstallation(deviceId) {
  return await requireRedis().get(installationKey(deviceId));
}

export async function removeInstallation(deviceId) {
  const redis = requireRedis();
  await Promise.all([
    redis.del(installationKey(deviceId)),
    redis.srem(deviceSetKey, deviceId)
  ]);
}

export async function listDeviceIds() {
  return (await requireRedis().smembers(deviceSetKey)) ?? [];
}

export async function saveDailyActivity(deviceId, dateKey, activity) {
  const redis = requireRedis();
  await redis.set(activityKey(deviceId, dateKey), activity, { ex: ACTIVITY_TTL_SECONDS });
  const installation = await redis.get(installationKey(deviceId));
  if (installation) {
    await redis.set(
      installationKey(deviceId),
      { ...installation, ...activity, lastActivityDate: dateKey },
      { ex: INSTALLATION_TTL_SECONDS }
    );
  }
  return activity;
}

export async function getDailyActivity(deviceId, dateKey) {
  return await requireRedis().get(activityKey(deviceId, dateKey));
}

export async function claimReminder(deviceId, dateKey, slotId) {
  const result = await requireRedis().set(reminderKey(deviceId, dateKey, slotId), "1", {
    nx: true,
    ex: CLAIM_TTL_SECONDS
  });
  return result === "OK";
}

export async function releaseReminder(deviceId, dateKey, slotId) {
  await requireRedis().del(reminderKey(deviceId, dateKey, slotId));
}
