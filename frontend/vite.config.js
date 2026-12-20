import { defineConfig } from "vite";
export default defineConfig({
  build: {
    outDir: "../backend/web",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/")) {
            if (
              id.includes("@tiptap") ||
              id.includes("prosemirror") ||
              id.includes("orderedmap")
            )
              return "editor";
            if (id.includes("/react") || id.includes("/scheduler"))
              return "react";
          }
        },
      },
    },
  },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/uploads": "http://127.0.0.1:8000",
    },
  },
});
