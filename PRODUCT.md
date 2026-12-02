# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: product UX designers — including design-system designers — at mid-to-large scale SaaS companies, planning or maintaining a design system's component architecture. Secondary: design engineers working alongside them. They are fluent in design-tool conventions (canvas, layers, variants, tokens) but are not necessarily developers. Their job: decide and communicate component hierarchy, variant structure, and token architecture before it gets built, and get the team aligned on that plan.

## Product Purpose

Component Canvas is a planning tool for design-system architecture. It lets a designer map an entire component system — main components, variants, sub-components, tokens, instances — as one interactive diagram, in two views: a free-form Canvas (node editor) and a Structured Map (hierarchy grid). It exists to surface architecture problems while they are still cheap, before anything is built in Figma or code. Success: a designer can see their whole system as one map, catch structural problems early, and share the plan with their team.

## Positioning

Component Canvas is *modeled after* Figma's component structure — main component → variant hierarchies and segment → alias token chains, with each variant mapping the color roles it sets to tokens — so a plan built here replicates cleanly into Figma and/or code. It does **not** integrate with Figma today: there is no plugin, sync, or file import, and no surface may present one as current. A roadmap item may name Figma or codebase integration as future work only when that surface states plainly that it is not available today. The claim is structural fidelity, not connectivity. Generic canvases (FigJam, Miro) and spreadsheets can hold a diagram of a system but encode none of its semantics: typed nodes, hierarchy levels, token formats, and validation are the difference a neighboring product cannot truthfully copy.

## Operating Context

Used in design-system planning and audit workflows alongside Figma and code: mapping a new system's architecture, planning variant structures, documenting semantic token trees, reviewing a library's health, and sharing the plan via links. The marketing surface is the landing page, the roadmap, the docs page, and the privacy policy. Ships as a web app (Supabase auth and persistence, static hosting, hash routing). A macOS desktop app via Tauri exists in the repo and is publicly **coming soon** — marketing may name it as coming soon, never as a download. Early access is real and means running it from the GitHub repository: it works today but requires local setup, and it is not a public download (confirmed by the product owner, 2026-12-02). An AI design-system advisor (Cmd+K) proxies OpenRouter through a Supabase edge function that verifies the caller is a signed-in user. It runs on free OpenRouter models, which may retain or train on prompts, and each account gets 20 advisor questions a day, so guests are asked to create an account before they can ask anything.

## Capabilities and Constraints

- Canvas view: free-form node editor (React Flow) for components and connections.
- Structured Map: table-like grid; columns are hierarchy levels (main component → variant; `brand` → `primary` → `foreground`), rows are leaves; column resizing, row reordering, header filters by node type.
- A new project opens with a sample structure — `Button` → `Primary Button` → `Button Icon`, and the alias chain `brand` → `primary` → `foreground` | `background` — whose leaf values are indigo swatches imported from the palette. The landing hero is that same canvas — the real node cards and edges around it, without the editing chrome.
- Color palettes view: one hue per row, one shade per column, one color token per cell. Every new project also carries Tailwind's default palette (26 hues × 11 shades, 50–950); hues and shades can be added, and a hue, a shade, or the whole palette can be deleted in bulk. A palette has its own view: the Structured Map leaves it out, and the canvas hides it unless asked. Selecting a swatch edits it with the same color fields as any token, so validation and the review apply unchanged.
- Semantic node types with fixed per-type colors: main (purple), variant (cyan), sub (green), token (yellow), instance (orange).
- Two token kinds: literals hold a raw value; semantic tokens hold one name segment and chain by connection into an alias (`brand.primary.foreground`). Only a leaf segment maps to literals per theme.
- Color tokens show swatches, and variants map their background, foreground, border, and custom color roles to color tokens. Any token that resolves to a color is assignable, semantic aliases included, and a role bound straight to a literal is called out in the review. Saved values are validated for their format and flagged when invalid.
- Color themes: light and dark are built in, and a plan can carry further themes without a schema change. A leaf semantic token maps its alias to one literal per theme, and a variant's roles are grouped by theme (a theme follows the default theme's token until it sets its own). The canvas shows every theme at once — a role carries one swatch per theme, a semantic token lists its value per theme — while the Structured Map previews one theme at a time. A theme value that dangles, or that sits on a branch segment, is flagged in the review.
- Undo/redo, lock editing, version history.
- Auth: email/password sign-up and sign-in, plus an anonymous guest mode that does not save. **Sign-up is open and free.**
- Account management (Settings → Account): the display name shown in the dock, an email change confirmed by a link, a new password, and deleting the account — which deletes the projects it owns, their version history, and its advisor usage.
- Sharing: read-only share links (`/share/:token`).
- AI advisor (Cmd+K) requires sign-in.
- CSS token import is **shipped**: paste custom properties or upload the file, review the parsed table (type, scope, light/dark value), then commit it as one undoable step. A Tailwind v4 theme is detected and merged. `docs/css-token-import-plan.md` is historical — it was written against the old token model; `src/lib/importCssTokens.ts` is the current one.

## Brand Commitments

- Name: **Component Canvas** (committed; README, auth screen, page meta).
- Existing meta tagline: "Design Systems That Scale" (index.html).
- Personality (from `.impeccable.md`, the project's design context): precise, Figma-adjacent, professional — calm, confident, utilitarian; never playful, toy-like, or decorative. Figma-adjacent means borrowing the interaction model (canvas, dock, layers), not copying Figma's visual identity.
- Semantic color rule: component-type colors carry meaning and are never used as generic decorative accents.
- For the marketing surface, the user's bar: design-forward but not loud; professional, polished, visually stunning, and unique, addressed to skeptical senior/staff product designers.

## Evidence on Hand

- `README.md` — product description, views, stack, deployment.
- `.impeccable.md` — design context: users, brand personality, aesthetic direction, design principles.
- A working, demonstrable app (initial demo canvas data in `src/lib`).
- No testimonials, usage metrics, customer names, or press exist. Future work must not fabricate them.

## Product Principles

1. **The map is the product.** Show the system doing its job; chrome and claims recede.
2. **Structural fidelity to Figma, honestly stated.** The plan mirrors Figma's model so it transfers; never imply integration.
3. **Precision over decoration.** Every element earns its place; no ornamental gradients, glows, or nested cards.
4. **Color carries meaning.** Per-type colors are semantic, never generic accents.
5. **Prove, don't claim.** Demonstrate with the real mechanism; invent no proof.
