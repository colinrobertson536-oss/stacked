import { LocalNotifications } from "@capacitor/local-notifications";
import { isNative } from "@/lib/native";

/** A single repeating daily "time to read" notification, scheduled by the phone itself (works offline). */
const KEY = "stacked-reminder";
const NOTIFICATION_ID = 4101;

export type ReminderPrefs = { enabled: boolean; hour: number; minute: number };
const DEFAULT: ReminderPrefs = { enabled: false, hour: 20, minute: 0 };

const MESSAGES = [
  "Time for a few pages 📖",
  "Your book is waiting. Even ten minutes counts.",
  "Keep your streak going. Read a little tonight.",
];

export function loadReminder(): ReminderPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<ReminderPrefs> | null;
    if (!raw) return DEFAULT;
    return {
      enabled: raw.enabled === true,
      hour: Number.isInteger(raw.hour)
        ? Math.min(23, Math.max(0, raw.hour as number))
        : DEFAULT.hour,
      minute: Number.isInteger(raw.minute)
        ? Math.min(59, Math.max(0, raw.minute as number))
        : DEFAULT.minute,
    };
  } catch {
    return DEFAULT;
  }
}

/**
 * Saves the preference and (re)schedules the notification.
 * Returns false when the user declined notification permission, so the UI can switch the toggle back off.
 */
export async function applyReminder(prefs: ReminderPrefs): Promise<boolean> {
  if (!isNative()) return false;
  await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] }).catch(() => {});
  if (!prefs.enabled) {
    localStorage.setItem(KEY, JSON.stringify(prefs));
    return true;
  }
  let perm = await LocalNotifications.checkPermissions();
  if (perm.display === "prompt" || perm.display === "prompt-with-rationale") {
    perm = await LocalNotifications.requestPermissions();
  }
  if (perm.display !== "granted") {
    localStorage.setItem(KEY, JSON.stringify({ ...prefs, enabled: false }));
    return false;
  }
  await LocalNotifications.schedule({
    notifications: [
      {
        id: NOTIFICATION_ID,
        title: "Stacked",
        body: MESSAGES[new Date().getDate() % MESSAGES.length]!,
        schedule: { on: { hour: prefs.hour, minute: prefs.minute }, allowWhileIdle: true },
      },
    ],
  });
  localStorage.setItem(KEY, JSON.stringify(prefs));
  return true;
}
