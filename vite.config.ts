import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

/**
 * Link previews (Facebook, WhatsApp, Instagram, X) need absolute URLs, so index.html uses
 * __SITE_URL__ and this fills it from VITE_SITE_URL (the public address of the website).
 */
const siteUrl = (url: string): Plugin => ({
  name: "shiny-site-url",
  transformIndexHtml: (html) => html.replaceAll("__SITE_URL__", url.replace(/\/$/, "")),
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), siteUrl(loadEnv(mode, process.cwd(), "VITE_").VITE_SITE_URL || "http://localhost:8080")],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        // Long-lived vendor chunks: they change far less often than the app code.
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          motion: ["framer-motion"],
          data: ["@tanstack/react-query", "axios"],
        },
      },
    },
  },
}));
