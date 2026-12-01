import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// Self-hosted fonts (replaces the Google Fonts CDN link in index.html).
// Latin subsets keep the bundle small; add latin-ext/other subsets if needed.
// Weights are the ones the UI actually sets: 400-700 for Inter (`font-bold`
// tops out at 700), 400-700 for Unbounded, and 400/500 for DM Mono, which is
// only ever used by `.font-mono` values.
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/boldonse/latin-400.css'
import '@fontsource/unbounded/latin-400.css'
import '@fontsource/unbounded/latin-500.css'
import '@fontsource/unbounded/latin-600.css'
import '@fontsource/unbounded/latin-700.css'
import '@fontsource/dm-mono/latin-400.css'
import '@fontsource/dm-mono/latin-500.css'

// Let ScrollToTop own the scroll position: the browser must not restore one
// saved offset per route (reload included) on top of it.
if (typeof window !== "undefined" && "scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

createRoot(document.getElementById("root")!).render(<App />);
