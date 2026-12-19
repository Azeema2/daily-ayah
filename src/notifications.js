// Web Push helpers. On iOS (16.4+), push only works when the site has been
// added to the Home Screen and is opened from there (standalone mode).

export function isIOS() {
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) // iPadOS reports as Mac
  );
}

export function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

export function pushSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.register("/sw.js");
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export async function getExistingSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

const TIMES_KEY = "reminderTimes";
export const DEFAULT_TIMES = ["08:00", "20:00"];

export function getSavedTimes() {
  try {
    const t = JSON.parse(localStorage.getItem(TIMES_KEY));
    if (Array.isArray(t) && t.length === 2) return t;
  } catch {
    // ignore bad saved value
  }
  return DEFAULT_TIMES;
}

function userTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

async function saveOnServer(subscription, times) {
  const res = await fetch("/api/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription, times, timezone: userTimezone() }),
  });
  if (!res.ok) throw new Error("Could not save subscription");
  localStorage.setItem(TIMES_KEY, JSON.stringify(times));
}

// Change the reminder times for an existing subscription.
export async function updateReminderTimes(times) {
  const subscription = await getExistingSubscription();
  if (!subscription) throw new Error("not-subscribed");
  await saveOnServer(subscription, times);
}

// Must be called from a user gesture (button tap) — iOS rejects it otherwise.
export async function subscribeToPush(times) {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("permission-denied");

  const keyRes = await fetch("/api/vapid-public-key");
  if (!keyRes.ok) throw new Error("Push is not configured on the server");
  const { publicKey } = await keyRes.json();

  const reg = await navigator.serviceWorker.ready;
  const subscription =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }));

  await saveOnServer(subscription, times);
  return subscription;
}

export async function unsubscribeFromPush() {
  const subscription = await getExistingSubscription();
  if (!subscription) return;
  await fetch("/api/subscribe", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  }).catch(() => {});
  await subscription.unsubscribe();
}
