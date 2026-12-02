# @humanlink/web (Vite + React 18 + Tailwind)
Runs on :3000, talks to the Policy API at `VITE_API_URL` (falls back to `NEXT_PUBLIC_API_URL`, then http://localhost:3002).

Root package.json changes:
  "dev:web": "npm run dev -w @humanlink/web"
Delete old files: src/index.ts, server.ts, styles.ts, dashboard.ts, explorer.ts, web.test.ts
Then: npm install && npm run dev:web
