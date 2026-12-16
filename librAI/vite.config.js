import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { hasModels, temporalAssets } from "./scripts/temporal-assets.mjs";

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const browser = mode === "pages" && hasModels;
  return {
    // No build, caminhos relativos: o app funciona em /librAI/plataforma/ no Pages.
    base: command === "build" ? "./" : "/",
    define: { "import.meta.env.VITE_TEMPORAL_BROWSER": JSON.stringify(browser) },
    worker: { format: "es" },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("/node_modules/@supabase/")) return "supabase";
          },
        },
      },
    },
    plugins: [react(), tailwind(), browser && temporalAssets()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
  };
});
