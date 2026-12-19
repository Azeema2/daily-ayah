import axios from "axios";
import { getWebPush, listSubscriptions, removeSubscription } from "./_lib/push.js";

// Same date-seeded number for everyone, so the notification and the page it opens match.
function getDailyAyahNumber() {
  const t = new Date();
  const seed = t.getUTCFullYear() * 10000 + (t.getUTCMonth() + 1) * 100 + t.getUTCDate();
  return (seed % 6236) + 1;
}

function truncate(text, max = 140) {
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

export default async function handler(req, res) {
  // Vercel Cron sends "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set.
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const webpush = getWebPush();
    const ayahNumber = getDailyAyahNumber();

    let body = "A new ayah is waiting for you.";
    let title = "Your Daily Ayah ✦";
    try {
      const { data } = await axios.get(`https://api.alquran.cloud/v1/ayah/${ayahNumber}/en.asad`);
      title = `${data.data.surah.englishName} ${data.data.surah.number}:${data.data.numberInSurah}`;
      body = truncate(data.data.text);
    } catch (err) {
      console.warn("Could not fetch ayah text for notification:", err.message);
    }

    const payload = JSON.stringify({ title, body, url: `/?ayah=${ayahNumber}` });
    const subs = await listSubscriptions();

    let sent = 0;
    let removed = 0;
    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(sub, payload, { TTL: 60 * 60 * 12, urgency: "normal" });
          sent++;
        } catch (err) {
          // 404/410: the subscription expired or the user removed the app.
          if (err.statusCode === 404 || err.statusCode === 410) {
            await removeSubscription(sub.endpoint);
            removed++;
          } else {
            console.error("push failed:", err.statusCode, err.body || err.message);
          }
        }
      })
    );

    return res.status(200).json({ ok: true, total: subs.length, sent, removed });
  } catch (err) {
    console.error("send-daily error:", err.message);
    return res.status(500).json({ error: err.message });
  }
}
