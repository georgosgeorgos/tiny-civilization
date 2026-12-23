import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    // The package entry is one large prebuilt module. Source modules let Rollup
    // bundle only the renderer features the app uses.
    alias: [{ find: /^three$/, replacement: "three/src/Three.js" }],
  },
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, "/");
          if (normalized.includes("/node_modules/three/examples/jsm/")) return "three-addons";
          if (normalized.includes("/node_modules/three/")) return "three-core";
        },
      },
    },
  },
});
