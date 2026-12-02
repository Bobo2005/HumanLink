import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget =
    env.VITE_API_BASE_URL || env.VITE_API_URL || env.NEXT_PUBLIC_API_URL || "http://localhost:3002";
  return {
    plugins: [react()],
    server: {
      port: Number(env.WEB_PORT || 3000),
      strictPort: true,
      host: true,
      proxy: {
        "/.well-known/agent.json": {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
    preview: { port: Number(env.WEB_PORT || 3000) },
    define: {
      "import.meta.env.VITE_API_BASE_URL": JSON.stringify(apiTarget),
      "import.meta.env.VITE_API_URL": JSON.stringify(apiTarget),
    },
  };
});
