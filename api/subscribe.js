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

export default async function handler(req, res) {
  try {
    const body = await readJsonBody(req);

    if (req.method === "POST") {
      if (!isValidSubscription(body)) return res.status(400).json({ error: "Invalid subscription" });
      await saveSubscription({ endpoint: body.endpoint, keys: { p256dh: body.keys.p256dh, auth: body.keys.auth } });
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
    return res.status(500).json({ error: "Could not update subscription" });
  }
}
