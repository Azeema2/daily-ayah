import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";

const TABLE = "push_subscriptions"; // columns: endpoint (text, primary key), subscription (jsonb)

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

export async function saveSubscription(sub) {
  const { error } = await getDb()
    .from(TABLE)
    .upsert({ endpoint: sub.endpoint, subscription: sub }, { onConflict: "endpoint" });
  if (error) throw new Error(error.message);
}

export async function removeSubscription(endpoint) {
  const { error } = await getDb().from(TABLE).delete().eq("endpoint", endpoint);
  if (error) throw new Error(error.message);
}

export async function listSubscriptions() {
  const subs = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await getDb()
      .from(TABLE)
      .select("subscription")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    subs.push(...data.map((row) => row.subscription));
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
