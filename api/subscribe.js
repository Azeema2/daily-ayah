import { saveSubscription, removeSubscription, readJsonBody } from "./_lib/push.js";

const ALLOWED_PUSH_HOSTS = [
  "web.push.apple.com", // iOS / Safari
  "fcm.googleapis.com", // Chrome / Android
  "updates.push.services.mozilla.com", // Firefox
  "notify.windows.com", // Edge
];

function isValidSubscription(sub) {
  if (!sub || typeof sub.endpoint !== "string" || !sub.keys?.p256dh || !sub.keys?.auth) return false;
  try {
    const { protocol, hostname } = new URL(sub.endpoint);
    return protocol === "https:" && ALLOWED_PUSH_HOSTS.some((h) => hostname === h || hostname.endsWith("." + h));
  } catch {
    return false;
  }
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DEFAULT_TIMES = ["08:00", "20:00"];

function isValidTimezone(tz) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return typeof tz === "string" && tz.length < 64;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  try {
    const body = await readJsonBody(req);

    if (req.method === "POST") {
      // Body: { subscription, times: ["HH:MM", "HH:MM"], timezone }. A bare subscription also works.
      const sub = body.subscription || body;
      if (!isValidSubscription(sub)) return res.status(400).json({ error: "Invalid subscription" });

      const times = body.times ?? DEFAULT_TIMES;
      if (!Array.isArray(times) || times.length !== 2 || !times.every((t) => TIME_RE.test(t)) || times[0] === times[1]) {
        return res.status(400).json({ error: "Pick two different times (HH:MM)" });
      }
      const timezone = body.timezone ?? "UTC";
      if (!isValidTimezone(timezone)) return res.status(400).json({ error: "Invalid timezone" });

      await saveSubscription(
        { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
        times,
        timezone
      );
      return res.status(201).json({ ok: true });
    }

    if (req.method === "DELETE") {
      if (typeof body.endpoint !== "string") return res.status(400).json({ error: "Missing endpoint" });
      await removeSubscription(body.endpoint);
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "POST, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error("subscribe error:", err.message);
    // A short, safe hint for the most common setup mistakes (no DB details are exposed).
    const msg = String(err.message);
    let hint = "unknown";
    if (/not configured/i.test(msg)) hint = "supabase-env-missing";
    else if (/row-level security|permission denied/i.test(msg)) hint = "use-service-role-key";
    else if (/column|schema cache/i.test(msg)) hint = "run-latest-sql";
    else if (/relation .* does not exist|could not find the table/i.test(msg)) hint = "create-table-sql";
    else if (/invalid api key|jwt/i.test(msg)) hint = "check-supabase-key";
    return res.status(500).json({ error: "Could not update subscription", hint });
  }
}
