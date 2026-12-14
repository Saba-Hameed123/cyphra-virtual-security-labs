import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },

  // Deploy the server as a Netlify Function
  nitro: {
    preset: "netlify",
  },
});
