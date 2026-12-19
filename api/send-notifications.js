import axios from "axios";
import { getWebPush, listSubscriptions, removeSubscription, markSent, dueSlots } from "./_lib/push.js";

// Called every ~10 minutes by the GitHub Actions timer (.github/workflows/send-notifications.yml).
function truncate(text, max = 140) {
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

async function buildPayload() {
  const ayahNumber = Math.floor(Math.random() * 6236) + 1;
  let title = "Your Daily Ayah ✦";
  let body = "A new ayah is waiting for you.";
  try {
    const { data } = await axios.get(`https://api.alquran.cloud/v1/ayah/${ayahNumber}/en.asad`);
    title = `${data.data.surah.englishName} ${data.data.surah.number}:${data.data.numberInSurah}`;
    body = truncate(data.data.text);
  } catch (err) {
    console.warn("Could not fetch ayah text for notification:", err.message);
  }
  return JSON.stringify({ title, body, url: `/?ayah=${ayahNumber}` });
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const webpush = getWebPush();
    const rows = await listSubscriptions();
    const due = rows.flatMap((row) => dueSlots(row).map((d) => ({ row, ...d })));
    if (due.length === 0) return res.status(200).json({ ok: true, total: rows.length, due: 0, sent: 0 });

    const payload = await buildPayload(); // one ayah for everyone in this run
    let sent = 0;
    let removed = 0;
    const gone = new Set();

    await Promise.all(
      due.map(async ({ row, slot, date }) => {
        if (gone.has(row.endpoint)) return;
        try {
          await webpush.sendNotification(row.subscription, payload, { TTL: 60 * 60, urgency: "normal" });
          await markSent(row.endpoint, slot, date);
          sent++;
        } catch (err) {
          // 404/410: the subscription expired or the user removed the app.
          if (err.statusCode === 404 || err.statusCode === 410) {
            if (!gone.has(row.endpoint)) {
              gone.add(row.endpoint);
              await removeSubscription(row.endpoint);
              removed++;
            }
          } else {
            console.error("push failed:", err.statusCode, err.body || err.message);
          }
        }
      })
    );

    return res.status(200).json({ ok: true, total: rows.length, due: due.length, sent, removed });
  } catch (err) {
    console.error("send-notifications error:", err.message);
    return res.status(500).json({ error: err.message });
  }
}
