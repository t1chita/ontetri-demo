import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        hackathon: resolve(__dirname, "hackathon/index.html"),
        howItWorks: resolve(__dirname, "how-it-works/index.html"),
      },
    },
  },
});
