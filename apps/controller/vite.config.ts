import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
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
    port: 5174
  }
});
