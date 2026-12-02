/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// Tauri sets this when developing against a physical device; unused on desktop.
const host = process.env.TAURI_DEV_HOST;
const isDebug = process.env.TAURI_ENV_DEBUG === "true";
// The desktop wrapper picks a free port and passes it here. Plain `pnpm dev`
// leaves it unset so Vite can fall back to the next free port on its own.
const devPort = Number(process.env.TAURI_DEV_PORT) || 8080;
const hasFixedDevPort = Boolean(process.env.TAURI_DEV_PORT);

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Link previews are read from the served HTML before any script runs, so the
  // card's URL has to be absolute in the markup. VITE_WEB_ORIGIN is the app's
  // canonical origin (see src/lib/webOrigin.ts); filling it in here keeps one
  // source of truth. Unset — plain local dev — the tags fall back to
  // root-relative paths.
  const origin = (loadEnv(mode, process.cwd(), "VITE_").VITE_WEB_ORIGIN || "").replace(/\/+$/, "");
  const siteOrigin: Plugin = {
    name: "site-origin",
    // `pre` so the origin lands before Vite reads attribute values as URLs — a
    // literal `%SITE_ORIGIN%` is not a valid URI escape and would fail the build.
    transformIndexHtml: { order: "pre", handler: (html) => html.replaceAll("%SITE_ORIGIN%", origin) },
  };

  return {
    plugins: [react(), tailwindcss(), siteOrigin],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    // Tauri manages its own terminal output.
    clearScreen: false,
    server: {
      host: host || "::",
      port: devPort,
      // The desktop wrapper already found a free port, so fail fast if it's taken.
      // Plain web dev lets Vite move to the next free port instead.
      strictPort: hasFixedDevPort,
      hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
      watch: {
        // Rust sources are rebuilt by Tauri, not Vite.
        ignored: ["**/src-tauri/**"],
      },
    },
    envPrefix: ["VITE_", "TAURI_ENV_"],
    build: {
      // Match the webviews Tauri targets: WKWebView (Safari) on macOS, WebView2 (Chromium) on Windows.
      // Tailwind v4 emits modern CSS (cascade layers, @property, color-mix), so the
      // macOS target is Safari 16.4 — the first version that supports all of it.
      target: process.env.TAURI_ENV_PLATFORM === "windows" ? "chrome105" : "safari16.4",
      minify: isDebug ? false : ("esbuild" as const),
      sourcemap: isDebug,
    },
    // Vitest runs the pure-logic tests (parent rules, token validation, document
    // snapshots) and server-rendered component tests in Node. It shares the alias
    // above so tests import through `@/`.
    test: {
      environment: "node",
      // Edge-function code lives outside src/ but its pure modules are tested here.
      include: ["src/**/*.test.ts", "src/**/*.test.tsx", "supabase/**/*.test.ts"],
    },
  };
});
