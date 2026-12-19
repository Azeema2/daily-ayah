import { useEffect, useState } from "react";
import {
  isIOS,
  isStandalone,
  pushSupported,
  getExistingSubscription,
  subscribeToPush,
  unsubscribeFromPush,
  updateReminderTimes,
  getSavedTimes,
} from "./notifications.js";

function getInitialStatus() {
  if (isIOS() && !isStandalone()) return "ios-install";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "checking";
}

function formatTime(t) {
  const [h, m] = t.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function NotificationToggle() {
  // "ios-install" | "unsupported" | "denied" | "checking" | "off" | "on"
  const [status, setStatus] = useState(getInitialStatus);
  const [times, setTimes] = useState(getSavedTimes);
  const [savedTimes, setSavedTimes] = useState(getSavedTimes);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (status !== "checking") return;
    getExistingSubscription()
      .then((sub) => setStatus(sub ? "on" : "off"))
      .catch(() => setStatus("off"));
  }, [status]);

  function setTime(i, value) {
    setTimes((prev) => prev.map((t, j) => (j === i ? value : t)));
    setMessage("");
  }

  function timesAreValid() {
    if (times.some((t) => !/^\d{2}:\d{2}$/.test(t))) {
      setMessage("Pick both reminder times.");
      return false;
    }
    if (times[0] === times[1]) {
      setMessage("Pick two different times.");
      return false;
    }
    return true;
  }

  async function enable() {
    if (!timesAreValid()) return;
    setBusy(true);
    setMessage("");
    try {
      await subscribeToPush(times);
      setSavedTimes(times);
      setStatus("on");
      setMessage(`Reminders set for ${formatTime(times[0])} and ${formatTime(times[1])}.`);
    } catch (err) {
      if (err.message === "permission-denied") {
        setStatus(Notification.permission === "denied" ? "denied" : "off");
      } else {
        setMessage("Couldn't turn on notifications. Try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveTimes() {
    if (!timesAreValid()) return;
    setBusy(true);
    setMessage("");
    try {
      await updateReminderTimes(times);
      setSavedTimes(times);
      setMessage(`Saved. Reminders at ${formatTime(times[0])} and ${formatTime(times[1])}.`);
    } catch {
      setMessage("Couldn't save your times. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage("");
    try {
      await unsubscribeFromPush();
      setStatus("off");
    } finally {
      setBusy(false);
    }
  }

  if (status === "checking" || status === "unsupported") return null;

  const changed = times[0] !== savedTimes[0] || times[1] !== savedTimes[1];

  return (
    <div className="notify-box">
      {status === "ios-install" && (
        <p className="muted notify-text">
          🔔 To get reminders on iPhone, tap <strong>Share</strong> then{" "}
          <strong>Add to Home Screen</strong>, and open Daily Ayah from your Home Screen.
        </p>
      )}

      {status === "denied" && (
        <p className="muted notify-text">
          Notifications are blocked. Turn them on in Settings → Notifications → Daily Ayah.
        </p>
      )}

      {(status === "off" || status === "on") && (
        <>
          <p className="muted section-label">🔔 Remind me twice a day</p>
          <div className="notify-times">
            {times.map((t, i) => (
              <label key={i} className="notify-time">
                <span className="muted">{i === 0 ? "First" : "Second"}</span>
                <input
                  type="time"
                  value={t}
                  onChange={(e) => setTime(i, e.target.value)}
                  disabled={busy}
                />
              </label>
            ))}
          </div>
        </>
      )}

      {status === "off" && (
        <button className="notify-btn" onClick={enable} disabled={busy}>
          {busy ? "Turning on…" : "Turn on reminders"}
        </button>
      )}

      {status === "on" && (
        <div className="notify-actions">
          {changed && (
            <button className="notify-btn" onClick={saveTimes} disabled={busy}>
              {busy ? "Saving…" : "Save times"}
            </button>
          )}
          <button className="notify-btn off" onClick={disable} disabled={busy}>
            {busy ? "Turning off…" : "🔕 Turn off reminders"}
          </button>
        </div>
      )}

      {message && <p className="muted notify-text">{message}</p>}
    </div>
  );
}
