const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
const storageKey = "routineslim.web-push.member";
let messaging;
let registration;

export const browserPushConfigured = Boolean(vapidKey && Object.values(config).every(Boolean));

export function pushMember() {
  return localStorage.getItem(storageKey);
}

async function getMessaging() {
  const sdk = await import("firebase/messaging");
  if (!(await sdk.isSupported()))
    throw new Error("이 브라우저에서는 푸시 알림을 사용할 수 없습니다.");
  if (!messaging) {
    const { initializeApp } = await import("firebase/app");
    messaging = sdk.getMessaging(initializeApp(config, "routineslim-web-push"));
    sdk.onMessage(messaging, ({ notification }) => {
      if (notification?.title && pushMember())
        registration
          ?.showNotification(notification.title, { body: notification.body })
          .catch(() => {});
    });
  }
  return sdk;
}

async function getRegistration() {
  registration = await navigator.serviceWorker.register(
    `${import.meta.env.BASE_URL}firebase-messaging-sw.js?${new URLSearchParams(config)}`,
  );
  if (registration.active) return registration;
  const worker = registration.installing ?? registration.waiting;
  if (!worker) throw new Error("푸시 알림을 준비하지 못했습니다.");
  await new Promise((resolve, reject) => {
    function check() {
      if (!["activated", "redundant"].includes(worker.state)) return;
      worker.removeEventListener("statechange", check);
      if (worker.state === "activated") resolve();
      else reject(new Error("푸시 알림을 준비하지 못했습니다."));
    }
    worker.addEventListener("statechange", check);
    check();
  });
  return registration;
}

export async function enableBrowserPush(memberId, send) {
  if (typeof Notification === "undefined" || !navigator.serviceWorker)
    throw new Error("이 브라우저에서는 푸시 알림을 사용할 수 없습니다.");
  if ((await Notification.requestPermission()) !== "granted")
    throw new Error("브라우저에서 알림을 허용해주세요.");
  const sdk = await getMessaging();
  const serviceWorkerRegistration = await getRegistration();
  if (pushMember() && pushMember() !== memberId) await sdk.deleteToken(messaging);
  const fcmToken = await sdk.getToken(messaging, { vapidKey, serviceWorkerRegistration });
  if (!fcmToken) throw new Error("푸시 알림 토큰을 발급받지 못했습니다.");
  localStorage.setItem(storageKey, memberId);
  try {
    await send({ fcmToken, notificationEnabled: true });
  } catch (error) {
    await revokeBrowserPush(memberId);
    throw error;
  }
}

export async function revokeBrowserPush(memberId, send) {
  if (!browserPushConfigured || pushMember() !== memberId) return;
  const sdk = await getMessaging();
  if (send && Notification.permission === "granted") {
    const serviceWorkerRegistration = await getRegistration();
    const fcmToken = await sdk.getToken(messaging, { vapidKey, serviceWorkerRegistration });
    if (fcmToken) {
      await send({ fcmToken, notificationEnabled: false }).catch(() => {});
    }
  }
  await sdk.deleteToken(messaging);
  localStorage.removeItem(storageKey);
}

export async function restoreBrowserPush(memberId) {
  if (!browserPushConfigured || pushMember() !== memberId || Notification.permission !== "granted")
    return;
  await getMessaging();
  await getRegistration();
}
