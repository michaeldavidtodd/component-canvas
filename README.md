# Component Canvas

Visualize and organize your Figma component relationships. Plan hierarchies, manage variants, and collaborate on design system architecture.

## Getting started

Requires [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/installation) — [install Node with nvm](https://github.com/nvm-sh/nvm#installing-and-updating), then `corepack enable` to get the pinned pnpm version.

```sh
# Install dependencies
pnpm install

# Start the dev server at http://localhost:8080
pnpm dev

# Production build into dist/
pnpm build

# Preview the production build
pnpm preview

# Lint
pnpm lint

# Run unit tests (or `pnpm test:watch` while developing)
pnpm test
```

## Desktop app (Tauri)

The app also runs as a native desktop app via [Tauri v2](https://v2.tauri.app/), using the OS webview (WKWebView on macOS) instead of bundling Chromium.

```sh
# Run the desktop app with hot reload
pnpm desktop:dev

# Build a macOS .app and .dmg
pnpm desktop:build
```

The dev server starts on port 8080 and automatically falls back to the next free port if it's taken.

Set `VITE_WEB_ORIGIN` in `.env` (see `.env.example`) so share links, Supabase email redirects, and the link-preview tags point at the hosted web app instead of `tauri://localhost`.

The Tauri shell lives in `src-tauri/`. macOS is the primary target; Windows/Linux support is tracked separately.

## Link previews

Shared links get their title, description, and 1200 × 630 card from `index.html`. Every route serves the same card, because previews are scraped from the static HTML before the app boots.

- `public/og.png` is the card. It is drawn by `scripts/og-card.html`: run `pnpm dev`, open `/scripts/og-card.html`, and save the PNG it renders (right-click → **Save image as…**) over `public/og.png`. Editing that page is how the card changes.
- `og:image`, `twitter:image`, `og:url`, and `<link rel="canonical">` are written as `%SITE_ORIGIN%/…` and filled in at build time from `VITE_WEB_ORIGIN` (see `vite.config.ts`), so they are absolute in the deployed HTML and root-relative when the origin is unset.
- Preview caches are sticky: after a deploy, re-scrape through the platform's debugger (e.g. Facebook Sharing Debugger, LinkedIn Post Inspector) or the old card can persist for days.

## Views

The planner has three views, switchable from the **Menu** in the dock:

- **Canvas** — the free-form React Flow editor for creating nodes and connections. A new project opens with a sample structure: `Button` → `Primary Button` → `Button Icon`, and the alias chain `brand` → `primary` → `foreground` | `background`, whose leaves map their light and dark values to indigo swatches imported from Tailwind's palette (`foreground`: 50 / 950, `background`: 600 / 400). Editing the swatch moves every role that points at the alias.
- **Structured Map** — a table-like grid where columns are hierarchy levels (main component → variant, `brand` → `primary` → `foreground`) and rows are leaves. Each root starts a new block of rows, and the header toggles filter which node types are visible.
- **Palettes** — color palettes as a grid: one hue per row, one shade per column, one color token per cell. Every new project carries Tailwind's default palette (26 hues × 11 shades, 50–950) beside the sample structure; `Add hue` and `Add shade` extend it, and the trash controls remove a hue, a shade, or the whole palette in one step. Select a swatch to edit its value with the same color fields every token uses. Because a palette is hundreds of swatches, it has its own view: the Structured Map leaves it out, and palette nodes stay off the canvas by default; the header's **Palette nodes** toggle draws them when you want to see where they sit.

The dock menu's **Project** column also holds **Lock editing**, which applies to every view. In the Structured Map, drag the edge between column headers to resize a column (double-click the edge to reset it), and drag the grip handle at the end of a chip to re-order rows within its sibling group (or focus the handle and use the arrow keys). Color tokens show a swatch; variants map their background, foreground, border, and custom color roles to color tokens, semantic aliases included, and the review nudges a role that points straight at a literal toward the alias. A warning icon marks a saved value that isn't valid for its format. Use the header undo/redo buttons (or `Cmd+Z` / `Shift+Cmd+Z`) to step through changes.

Tokens come in two kinds. A **literal** holds a raw value. A **semantic** token holds one name segment, and the segments chain by connection into an alias: `brand` → `primary` → `foreground` reads `brand.primary.foreground`. Only the last segment in a branch carries values, and it maps that alias to one literal **per theme** — so a role that points at the alias follows light and dark without a second mapping.

Colors are planned per theme. Light and dark are built in, and any other theme a plan uses appears alongside them, so a user-defined theme needs no migration. A theme without its own literal follows the default theme. A variant's color roles are grouped by theme: a theme follows the default theme's token until it sets its own.

The canvas draws every theme at once: a variant role carries one swatch per theme, and a semantic token lists what its alias resolves to in each. A token card is titled by the last segment it adds, with the full alias in mono beneath it once the chain has more than one segment. The Structured Map has room for one swatch per chip, so it shows one theme at a time, picked by the **theme filter** that only appears in that view and keeps color relationships easy to see.

## Tech stack

- [Vite](https://vitejs.dev/) + TypeScript
- [React](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/) + [shadcn/ui](https://ui.shadcn.com/)
- [React Flow](https://reactflow.dev/) for the canvas
- [Supabase](https://supabase.com/) for auth and project persistence

## Backend

Database schema lives in `supabase/migrations`. The Supabase client and generated types are in `src/integrations/supabase`. To point the app at your own Supabase project, update the project URL and publishable (anon) key in `src/integrations/supabase/client.ts` and apply the migrations in `supabase/migrations`.

Create migrations with `supabase migration new <name>` rather than writing the filename by hand: the version is the CLI's UTC timestamp, and the remote history matches on it exactly. A renamed or hand-timestamped file makes `supabase db push` stop and ask for a history repair.

Account data belongs to `auth.users`: every table holding something for an account references it with `ON DELETE CASCADE`, so `delete_own_account()` (Settings → Account) only has to delete the user row and the database takes the rest. A new table that stores account data needs the same foreign key — without it its rows outlive the account, which is how `projects` used to keep a deleted user's work behind.

### Sign-up emails

Supabase Auth sends the confirmation mail itself, so it needs a sender on a domain with mail records behind it. The project sends through [Resend](https://resend.com), described in `supabase/config.toml`; the key is not in the repo. Supabase's built-in sender (rate-limited, `noreply@<project>.supabase.co`) is what this replaces.

```sh
# 1. Verify componentcanvas.io in Resend and add the DNS records it shows.
# 2. The local stack sends through the same SMTP settings, so it needs the key:
echo 'RESEND_API_KEY=re_...' >> supabase/.env
# 3. Push the URL configuration and the confirmation mail. Needs a management-API
#    token: `supabase login`, or SUPABASE_ACCESS_TOKEN from the account page.
supabase config diff   # preview
supabase config push   # prompts before writing
```

`config push` carries `site_url`, the redirect allowlist, and the confirmation subject and body — `supabase/templates/confirmation.html` travels with it, so the file stays the copy of record. It does *not* manage `[auth.email.smtp]`: the CLI lists those fields as unmanaged and leaves them alone. Set them once in the dashboard under **Authentication → Emails → SMTP settings** — host `smtp.resend.com`, port `465`, user `resend`, the Resend key as password, sender `hello@componentcanvas.io` named `Component Canvas`. Until they are set, mail still leaves from Supabase's shared sender, though the template and links inside it are already the ones below.

The same `[auth.email.smtp]` block in `config.toml` keeps the local stack sending through Resend, which is why step 2 exists. Without `RESEND_API_KEY` in `supabase/.env`, `supabase start` cannot resolve the config.

The confirmation template is `supabase/templates/confirmation.html`. It links to `{{ .SiteURL }}/#/auth?token_hash=…` rather than to Supabase's `auth/v1/verify` URL: `/auth` spends the token with `verifyOtp` (`src/lib/authConfirm.ts`), so the browser never leaves the app's origin and a mail scanner that pre-opens the link does not consume it. Keep the template and that page in step — a link that carries `token_hash` for an unknown `type` is ignored.

That makes `site_url` part of the flow. It must be a full origin (`https://www.componentcanvas.io`): GoTrue falls back to `site_url` whenever a `redirect_to` is not in `additional_redirect_urls`, and a scheme-less value sends the browser to a path on `supabase.co`, which answers `{"error":"requested path is invalid"}` — the raw JSON a broken confirmation link shows. A `/**` pattern matches only when a path follows the host, so the allowlist lists bare origins too.

Deliverability comes from the domain, not the template. Mail authenticates today: Resend signs as `componentcanvas.io` (`resend._domainkey`), and the envelope travels as `send.componentcanvas.io`, a subdomain whose SPF lists Resend's senders — the apex's own `v=spf1 -all` says nothing sends directly as the bare domain. DMARC is monitor-only (`p=none`), so it neither blocks spoofing nor moves placement; add a `rua=` address to receive the reports — one on another domain has to be authorized there first, with a `componentcanvas.io._report._dmarc.<domain>` TXT record of `v=DMARC1` — then tighten to `p=quarantine` once they come back clean. Two gaps are worth closing either way: the domain has no MX, so `hello@` cannot receive a reply or a bounce, and without `rua=` nobody learns about failures. A new domain is filtered on reputation regardless of how it is configured, so start with engaged recipients and follow it in Google Postmaster Tools; leave Resend's open and click tracking off, because link rewriting breaks the token link.
### AI advisor

The design-system advisor (`Cmd+K`) calls the `ai-review` edge function, which proxies OpenRouter. The OpenRouter key is a Supabase secret and never reaches the client:

```sh
# With the project linked (`supabase link`), or pass --project-ref <ref>
supabase secrets set OPENROUTER_API_KEY=sk-or-...
supabase functions deploy ai-review
```

The browser may only read a response from an origin the function knows, so the deployed app's origin has to be listed. Without it the preflight comes back without an `Access-Control-Allow-Origin` header and the app reports a network error:

```sh
# Comma-separated; `*` matches within an entry (Vercel previews get a new host per branch).
supabase secrets set ALLOWED_ORIGINS="https://componentcanvas.io,https://component-*-canvas-pixeluiz.vercel.app"

# Check it without opening the app:
curl -s -D - -o /dev/null -X OPTIONS "$AI_REVIEW_URL" \
  -H "Origin: https://componentcanvas.io" \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: authorization,content-type' | grep -i access-control-allow-origin
```

The function asks GoTrue who the caller is and rejects a request without a signed-in user — `verify_jwt` on its own accepts the public anon key — and it caps the conversation and the document it forwards, and bounds the answer with `max_completion_tokens`. It asks for `particle-ai/particle-1:free`, falling back to `nvidia/nemotron-3.5-lightning:free`, and charges each question against a per-account daily allowance in `ai_usage` (`supabase/migrations`): the shared free tier allows 20 requests a minute and 1,000 a day for the whole product, so no single account can take the day. Free variants may log or train on prompts — there is no zero-retention guarantee on this path. If the secret is missing the function returns a 500 that names `OPENROUTER_API_KEY`.

## Project structure

```
src/
  components/          Feature components (canvas, dock, panels, version history)
  components/ui/       shadcn/ui primitives
  hooks/               Auth, persistence, and toast hooks
  integrations/        Supabase client and generated database types
  lib/                 Utilities and initial canvas data
  pages/               Route-level pages (app, auth, shared projects)
  types/               Shared TypeScript types
public/                Static assets (favicon, robots.txt)
supabase/              Local Supabase config and migrations
```

## Deployment

`pnpm build` produces a static bundle in `dist/` that can be served by any static host (Netlify, Vercel, Cloudflare Pages, S3 + CDN, etc.). The app uses client-side routing, so configure the host to rewrite unknown paths to `index.html`.
