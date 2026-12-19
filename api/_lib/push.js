import * as webpush from "web-push";
import { Redis } from "@upstash/redis";

const SUBS_KEY = "push:subscriptions"; // Redis hash: endpoint -> subscription JSON

let redis;
export function getRedis() {
  if (!redis) {
    // Works with both Vercel's Upstash integration (KV_*) and plain Upstash (UPSTASH_*) env vars.
    const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
    if (!url || !token) throw new Error("Redis is not configured");
    redis = new Redis({ url, token });
  }
  return redis;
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
  await getRedis().hset(SUBS_KEY, { [sub.endpoint]: JSON.stringify(sub) });
}

export async function removeSubscription(endpoint) {
  await getRedis().hdel(SUBS_KEY, endpoint);
}

export async function listSubscriptions() {
  const all = (await getRedis().hgetall(SUBS_KEY)) || {};
  // @upstash/redis auto-parses JSON values, so entries may already be objects.
  return Object.values(all).map((v) => (typeof v === "string" ? JSON.parse(v) : v));
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}
