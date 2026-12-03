// The shared config already wires up TanStack Start, React, Tailwind, tsconfig paths and the
// "@" alias.
//  - default build: a plain Node server (desktop app, `bun start`)
//  - STACKED_STATIC=1: a static single-page build with no server, used inside the iOS app
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const isStatic = process.env["STACKED_STATIC"] === "1";

export default defineConfig({
  tanstackStart: isStatic
    ? { spa: { enabled: true, prerender: { outputPath: "/index.html" } } }
    : {
        // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
        server: { entry: "server" },
      },
  nitro: isStatic ? false : { preset: "node-server" },
});
