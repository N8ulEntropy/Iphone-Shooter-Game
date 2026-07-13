import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 2200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return undefined;
          }
          if (id.includes("@dimforge") || id.includes("@react-three/rapier")) {
            return "physics-runtime";
          }
          if (id.includes("three") || id.includes("@react-three")) {
            return "three-runtime";
          }
          if (id.includes("react") || id.includes("zustand")) {
            return "react-runtime";
          }
          if (id.includes("lucide-react")) {
            return "icons";
          }
          return "vendor";
        }
      }
    }
  },
  resolve: {
    alias: {
      "@iphone-shooter/networking": fileURLToPath(new URL("../../packages/networking/src/index.ts", import.meta.url)),
      "@iphone-shooter/shared": fileURLToPath(new URL("../../packages/shared/src/index.ts", import.meta.url)),
      "@iphone-shooter/types": fileURLToPath(new URL("../../packages/types/src/index.ts", import.meta.url)),
      "@iphone-shooter/ui": fileURLToPath(new URL("../../packages/ui/src/index.ts", import.meta.url))
    }
  },
  server: {
    host: "0.0.0.0",
    port: 5173
  }
});
