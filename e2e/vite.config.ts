import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import legacy from "@vitejs/plugin-legacy";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Keep the application's plugins/build settings. Never load deploy environment
// values into this bundle, and never forward a missed mock to a real API.
export default defineConfig({
  envDir: false,
  define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify("/api/v1") },
  plugins: [
    react(),
    tailwindcss(),
    legacy({
      targets: ["Android >= 7", "Samsung >= 8", "iOS >= 12", "defaults"],
      modernPolyfills: true,
    }),
  ],
  resolve: {
    dedupe: ["react", "react-dom", "@tanstack/react-query"],
    alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) },
  },
  build: {
    outDir: ".e2e-dist",
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "lucide-icons",
              test: /node_modules[\\/]lucide-react[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: { proxy: {} },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true, proxy: {} },
});
