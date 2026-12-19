import { useEffect, useState } from "react";
import {
  isIOS,
  isStandalone,
  pushSupported,
  getExistingSubscription,
  subscribeToPush,
  unsubscribeFromPush,
} from "./notifications.js";

function getInitialStatus() {
  if (isIOS() && !isStandalone()) return "ios-install";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "checking";
}

export default function NotificationToggle() {
  // "ios-install" | "unsupported" | "denied" | "checking" | "off" | "on"
  const [status, setStatus] = useState(getInitialStatus);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (status !== "checking") return;
    getExistingSubscription()
      .then((sub) => setStatus(sub ? "on" : "off"))
      .catch(() => setStatus("off"));
  }, [status]);

  async function enable() {
    setBusy(true);
    setMessage("");
    try {
      await subscribeToPush();
      setStatus("on");
      setMessage("You'll get a reminder with each new ayah.");
    } catch (err) {
      if (err.message === "permission-denied") {
        setStatus(Notification.permission === "denied" ? "denied" : "off");
      } else {
        setMessage("Couldn't turn on notifications. Please try again.");
      }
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

  return (
    <div className="notify-box">
      {status === "ios-install" && (
        <p className="muted notify-text">
          🔔 To get a daily reminder on iPhone, tap <strong>Share</strong> then{" "}
          <strong>Add to Home Screen</strong>, and open Daily Ayah from your Home Screen.
        </p>
      )}

      {status === "denied" && (
        <p className="muted notify-text">
          Notifications are blocked. Turn them on in Settings → Notifications → Daily Ayah.
        </p>
      )}

      {status === "off" && (
        <button className="notify-btn" onClick={enable} disabled={busy}>
          {busy ? "Turning on…" : "🔔 Remind me daily"}
        </button>
      )}

      {status === "on" && (
        <button className="notify-btn off" onClick={disable} disabled={busy}>
          {busy ? "Turning off…" : "🔕 Turn off daily reminder"}
        </button>
      )}

      {message && <p className="muted notify-text">{message}</p>}
    </div>
  );
}
