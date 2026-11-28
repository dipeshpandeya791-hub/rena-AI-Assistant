import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" keeps asset URLs relative so the bundle also works inside the Capacitor Android WebView.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { target: "es2020", outDir: "dist", sourcemap: false, chunkSizeWarningLimit: 900 }
});
