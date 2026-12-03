// The shared config already wires up TanStack Start, React, Tailwind, tsconfig paths and the
// "@" alias. Production builds target a plain Node server so the app can run on your own computer.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    server: { entry: "server" },
  },
  nitro: { preset: "node-server" },
});
