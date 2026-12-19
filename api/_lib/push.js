import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";

const TABLE = "push_subscriptions"; // see supabase/push_subscriptions.sql for the columns

let supabase;
export function getDb() {
  if (!supabase) {
    // Vercel's Supabase integration sets these; the service role key stays server-side only.
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Supabase is not configured");
    supabase = createClient(url, key, { auth: { persistSession: false } });
  }
  return supabase;
}

let vapidReady = false;
export function getWebPush() {
  if (!vapidReady) {
    const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) throw new Error("VAPID keys are not configured");
    // Apple requires a valid mailto: or https: subject.
    webpush.setVapidDetails(VAPID_SUBJECT || "mailto:admin@example.com", VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    vapidReady = true;
  }
  return webpush;
}

// Current date ("YYYY-MM-DD") and time ("HH:MM") in a timezone.
export function localNow(timezone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

// Sends each user's reminder once their chosen time has passed today, at most MAX_LATE_MINUTES late.
const MAX_LATE_MINUTES = 3 * 60;

function minutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

// Which reminder slots (1 and/or 2) are due for this row right now.
export function dueSlots(row, now = new Date()) {
  const { date, time } = localNow(row.timezone || "UTC", now);
  const nowMin = minutes(time);
  return [1, 2].filter((slot) => {
    const t = row[`time${slot}`];
    if (!t || row[`last_sent${slot}`] === date) return false;
    const late = nowMin - minutes(t);
    return late >= 0 && late <= MAX_LATE_MINUTES;
  }).map((slot) => ({ slot, date }));
}

export async function saveSubscription(sub, times, timezone) {
  // A time that has already passed today counts as sent, so saving doesn't fire a reminder right away.
  const { date, time } = localNow(timezone);
  const { error } = await getDb()
    .from(TABLE)
    .upsert(
      {
        endpoint: sub.endpoint,
        subscription: sub,
        time1: times[0],
        time2: times[1],
        timezone,
        last_sent1: times[0] <= time ? date : null,
        last_sent2: times[1] <= time ? date : null,
      },
      { onConflict: "endpoint" }
    );
  if (error) throw new Error(error.message);
}

export async function markSent(endpoint, slot, localDate) {
  const { error } = await getDb()
    .from(TABLE)
    .update({ [`last_sent${slot}`]: localDate })
    .eq("endpoint", endpoint);
  if (error) throw new Error(error.message);
}

export async function removeSubscription(endpoint) {
  const { error } = await getDb().from(TABLE).delete().eq("endpoint", endpoint);
  if (error) throw new Error(error.message);
}

// Returns full rows: { endpoint, subscription, time1, time2, timezone, last_sent1, last_sent2 }.
export async function listSubscriptions() {
  const subs = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await getDb()
      .from(TABLE)
      .select("endpoint, subscription, time1, time2, timezone, last_sent1, last_sent2")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    subs.push(...data);
    if (data.length < pageSize) return subs;
  }
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}
