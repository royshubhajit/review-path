import { Client } from "@upstash/qstash";

const token = process.env.QSTASH_TOKEN;
const origin = (process.env.APP_ORIGIN || "https://review-path.vercel.app").replace(/\/$/, "");
if (!token) {
  throw new Error("QSTASH_TOKEN is required to create the reminder schedule");
}

const client = new Client({ token });
const schedule = await client.schedules.create({
  destination: `${origin}/api/cron/reminders`,
  scheduleId: "review-path-reminders-ist",
  cron: "CRON_TZ=Asia/Kolkata 0 9,16,22 * * *",
  retries: 3,
  label: ["review-path", "adaptive-reminders"]
});

console.log(JSON.stringify({
  scheduleId: schedule.scheduleId ?? "review-path-reminders-ist",
  destination: `${origin}/api/cron/reminders`,
  cron: "CRON_TZ=Asia/Kolkata 0 9,16,22 * * *"
}, null, 2));
