import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const rawBase = (process.env.BASE_PATH || "/").trim();
const base = rawBase === "/" ? "/" : `/${rawBase.replace(/^\/+|\/+$/g, "")}/`;

export default defineConfig({
  base,
  plugins: [react()],
  server: { middlewareMode: true },
  appType: "spa",
});
