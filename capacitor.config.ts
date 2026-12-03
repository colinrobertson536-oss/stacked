import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.stacked.reader",
  appName: "Stacked",
  // Built with `bun run build:ios` (a static build with no server).
  webDir: "dist/client",
  ios: {
    // The app handles the notch and home bar itself with CSS safe-area insets.
    contentInset: "never",
    backgroundColor: "#12081a",
    allowsLinkPreview: false,
  },
  plugins: {
    // Calls to Goodreads, Open Library and friends go through the phone's own network stack, so no
    // server is needed to get around browser cross-origin limits.
    CapacitorHttp: { enabled: true },
    SplashScreen: { launchAutoHide: true, backgroundColor: "#12081a" },
    StatusBar: { style: "DARK", backgroundColor: "#12081a" },
  },
};

export default config;
