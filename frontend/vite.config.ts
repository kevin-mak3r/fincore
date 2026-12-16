import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "FINCORE_API_");
  return {
    plugins: [
      react(),
      {
        name: "zod-doc-comments",
        apply: "build",
        transform(code, id) {
          // Zod 4.6.7 mentions PURE in prose. Keep actual optimizer hints intact.
          if (!/\/zod\/v4\/core\/(util|regexes)\.js$/.test(id)) return null;
          const cleaned = code.replace(/`@__PURE__`/g, "`PURE`");
          return cleaned === code ? null : { code: cleaned, map: null };
        },
      },
    ],
    server: {
      host: "127.0.0.1",
      proxy: { "/api": env.FINCORE_API_ORIGIN || "http://127.0.0.1:8080" },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (
              id.includes("node_modules/recharts") ||
              id.includes("node_modules/d3-")
            )
              return "charts";
            if (/node_modules\/(?:react-dom|scheduler|react)\//.test(id))
              return "react";
          },
        },
      },
    },
  };
});
