
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),

    VitePWA({
      registerType: "prompt",
      injectRegister: null,
      strategies: "generateSW",

      manifest: false,

      workbox: {
        globPatterns: [
          "**/*.{js,css,html,ico,png,svg,webp,woff,woff2}"
        ],

        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,

        cleanupOutdatedCaches: true,

        navigateFallback: "/index.html",

        navigateFallbackAllowlist: [
          /^\/s\/[0-9a-f-]{36}\/?$/i,
          /^\/s\/[0-9a-f-]{36}\/thanks\/?$/i,
        ],

        navigateFallbackDenylist: [
          /^\/api(?:\/|$)/,
          /^\/admin(?:\/|$)/,
          /^\/media(?:\/|$)/,
          /^\/static(?:\/|$)/,
          /\/export\//,
        ],

        runtimeCaching: [],
        clientsClaim: true,
        skipWaiting: false,
      },

      devOptions: {
        enabled: false,
      },
    }),
  ],
});
