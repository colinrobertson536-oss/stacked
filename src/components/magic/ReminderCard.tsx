import { useEffect, useState } from "react";
import { toast } from "sonner";
import { isNative } from "@/lib/native";
import { applyReminder, loadReminder, type ReminderPrefs } from "@/lib/reminders";

const pad = (n: number) => String(n).padStart(2, "0");

/** Daily reading reminder. Only shown in the iPhone app, where the phone can schedule notifications. */
export function ReminderCard() {
  const [native, setNative] = useState(false);
  const [prefs, setPrefs] = useState<ReminderPrefs>({ enabled: false, hour: 20, minute: 0 });

  useEffect(() => {
    setNative(isNative());
    setPrefs(loadReminder());
  }, []);

  if (!native) return null;

  async function change(next: ReminderPrefs) {
    setPrefs(next);
    try {
      const ok = await applyReminder(next);
      if (!ok && next.enabled) {
        setPrefs({ ...next, enabled: false });
        toast.error("Notifications are off for Stacked. Turn them on in Settings › Notifications.");
      } else if (next.enabled) {
        toast.success(`Reminder set for ${pad(next.hour)}:${pad(next.minute)} every day ✦`);
      }
    } catch (e) {
      setPrefs({ ...next, enabled: false });
      toast.error(e instanceof Error ? e.message : "Couldn't set the reminder");
    }
  }

  return (
    <section className="tarot space-y-3 p-4">
      <h2 className="font-display text-xs uppercase tracking-[0.25em] text-gold">
        Daily reading reminder
      </h2>
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span className="font-serif text-lg italic">Remind me to read</span>
        <input
          type="checkbox"
          aria-label="Daily reading reminder"
          checked={prefs.enabled}
          onChange={(e) => void change({ ...prefs, enabled: e.target.checked })}
          className="size-6 accent-[var(--primary)]"
        />
      </label>
      {prefs.enabled && (
        <label className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          Every day at
          <input
            type="time"
            value={`${pad(prefs.hour)}:${pad(prefs.minute)}`}
            onChange={(e) => {
              const [h, m] = e.target.value.split(":").map(Number);
              if (Number.isInteger(h) && Number.isInteger(m))
                void change({ ...prefs, hour: h as number, minute: m as number });
            }}
            className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
          />
        </label>
      )}
    </section>
  );
}
