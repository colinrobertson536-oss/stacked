import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

/** True inside the iOS app (the web and desktop versions return false). */
export const isNative = () => typeof window !== "undefined" && Capacitor.isNativePlatform();

/** A small tap on the phone. Does nothing on the web and desktop versions. */
export function haptic(kind: "light" | "medium" | "success" = "light") {
  if (!isNative()) return;
  const run =
    kind === "success"
      ? Haptics.notification({ type: NotificationType.Success })
      : Haptics.impact({ style: kind === "medium" ? ImpactStyle.Medium : ImpactStyle.Light });
  void run.catch(() => {});
}
