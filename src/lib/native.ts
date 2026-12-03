import { Capacitor } from "@capacitor/core";
import { Clipboard } from "@capacitor/clipboard";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

/** True inside the iOS app (the web and desktop versions return false). */
export const isNative = () => typeof window !== "undefined" && Capacitor.isNativePlatform();

/** Reads the clipboard. Only call from a tap: iOS shows its own "allow paste" prompt. */
export async function readClipboardText(): Promise<string> {
  if (isNative()) {
    const { value } = await Clipboard.read();
    return value ?? "";
  }
  return navigator.clipboard.readText();
}

/** A small tap on the phone. Does nothing on the web and desktop versions. */
export function haptic(kind: "light" | "medium" | "success" = "light") {
  if (!isNative()) return;
  const run =
    kind === "success"
      ? Haptics.notification({ type: NotificationType.Success })
      : Haptics.impact({ style: kind === "medium" ? ImpactStyle.Medium : ImpactStyle.Light });
  void run.catch(() => {});
}
