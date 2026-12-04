import path from "path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Configuración portable: corre igual en Replit, localmente, o en cualquier
// hosting estático (Vercel/Netlify/GitHub Pages). No depende de variables
// de entorno específicas de la plataforma de Replit.
const port = Number(process.env.PORT) || 5173;
const basePath = process.env.BASE_PATH || "/";

export default defineConfig({
  base: basePath,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist"),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: false,
    host: "0.0.0.0",
    watch: {
      ignored: ["**/.agents/**"],
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
  },
});
