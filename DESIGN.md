---
name: Component Canvas
description: A planning canvas for design-system architecture — one map for components, variants, and token chains.
colors:
  paper: "hsl(0 0% 99%)"
  card: "hsl(0 0% 100%)"
  canvas: "hsl(216 12% 97%)"
  ink: "hsl(220 15% 8%)"
  ink-muted: "hsl(220 10% 40%)"
  surface-muted: "hsl(215 15% 96%)"
  hairline: "hsl(216 13% 88%)"
  primary: "hsl(0 0% 9%)"
  primary-foreground: "hsl(0 0% 98%)"
  focus-ring: "hsl(258 100% 68%)"
  night-paper: "hsl(222.2 84% 4.9%)"
  night-card: "hsl(222.2 54% 10%)"
  night-ink: "hsl(210 40% 98%)"
  night-ink-muted: "hsl(215 20.2% 65.1%)"
  night-surface: "hsl(217.2 32.6% 17.5%)"
  night-hairline: "hsl(217.2 32.6% 10.5%)"
  night-primary: "hsl(258 100% 68%)"
  component-main: "hsl(256 100% 65%)"
  component-variant: "hsl(212 100% 65%)"
  component-sub: "hsl(151 100% 45%)"
  component-token: "hsl(46 100% 50%)"
  component-instance: "hsl(344 100% 62%)"
  component-group: "hsl(0 0% 29%)"
  destructive: "hsl(0 84% 60%)"
  success: "hsl(152 60% 53%)"
  warning: "hsl(45 95% 58%)"
  lp-canvas: "#05070f"
  lp-stage: "#070b16"
  lp-field: "#0a0f1e"
  lp-panel: "#0c1120"
  lp-chip: "#0d1326"
  lp-ink: "#edf1f8"
  lp-ink-soft: "#c6cedf"
  lp-ink-dim: "#9aa4b8"
  lp-ink-faint: "#7c86a0"
  lp-line: "#1d2540"
  lp-panel-line: "#232b42"
  lp-chip-line: "#26304e"
  lp-field-line: "#2a3454"
  lp-dot: "#131a2e"
  lp-card: "#1e293b"
  lp-card-line: "#2a3750"
  lp-handle: "#0b1220"
  lp-node-value: "#f2f6fc"
  lp-node-meta: "#8b97ab"
  lp-edge-main: "#8d5cff"
  lp-edge-token: "#f5b800"
  lp-edge-default: "#9ba7bd"
  lp-glyph-line: "#3a4666"
  lp-glyph-line-dim: "#2a3554"
  lp-cyan: "#66ffff"
  lp-alert: "#ff7a7a"
typography:
  display:
    fontFamily: "Boldonse, Inter, system-ui, sans-serif"
    fontSize: "clamp(42px, 4.9vw, 68px)"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Boldonse, Inter, system-ui, sans-serif"
    fontSize: "clamp(30px, 3.8vw, 52px)"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Boldonse, Inter, system-ui, sans-serif"
    fontSize: "clamp(26px, 2.5vw, 36px)"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "-0.01em"
  app-display:
    fontFamily: "Unbounded, Inter, system-ui, sans-serif"
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: "0.025em"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.65
  body-app:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "DM Mono, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 400
    letterSpacing: "0.14em"
  mono-value:
    fontFamily: "DM Mono, ui-monospace, monospace"
    fontSize: "10.5px"
    fontWeight: 400
rounded:
  sm: "2px"
  md: "4px"
  lg: "6px"
  xl: "12px"
  node: "8px"
  tile: "5px"
  card: "14px"
  panel: "16px"
  dock: "24px"
  pill: "999px"
spacing:
  base: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  chapter-gap: "52px"
  row-padding: "42px"
  section: "15vh"
components:
  button-app-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    padding: "12px 20px"
  button-marketing-primary:
    backgroundColor: "{colors.lp-cyan}"
    textColor: "{colors.lp-canvas}"
    rounded: "{rounded.pill}"
    padding: "14px 24px"
  button-marketing-ghost:
    textColor: "{colors.lp-ink-soft}"
    rounded: "{rounded.pill}"
    padding: "14px 24px"
  input-marketing-email:
    backgroundColor: "{colors.lp-field}"
    textColor: "{colors.lp-ink}"
    rounded: "{rounded.pill}"
    padding: "14px 22px"
  node-card-app:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "12px"
    width: "200px"
    height: "80px"
  grid-chip-app:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 8px"
    height: "36px"
  node-card-map:
    backgroundColor: "{colors.lp-card}"
    textColor: "{colors.lp-node-value}"
    rounded: "{rounded.node}"
    width: "190px"
    height: "92px"
  grid-chip-map:
    backgroundColor: "{colors.lp-card}"
    textColor: "{colors.lp-node-value}"
    rounded: "{rounded.node}"
    height: "40px"
  dock-marketing-pill:
    backgroundColor: "{colors.lp-panel}"
    textColor: "{colors.lp-ink}"
    rounded: "{rounded.pill}"
    padding: "10px 12px 10px 24px"
---

# Design System: Component Canvas

## Overview

**Creative North Star: "The Living Map"**

Component Canvas ships two surfaces from one Vite/React app, and they share a
vocabulary rather than a colour scheme. The app shell is the working tool: light
and dark token themes, near-white or near-black neutrals, a floating dock, and
nodes whose borders are their meaning. The marketing landing page is a committed
dark own-world — a deep-space canvas at `#05070F` under a dot grid. Its first
viewport is the product itself: the app's canvas, in the app's dark theme,
framing the plan every new file opens with — real React Flow surface, real node
cards, real edges — with none of the editing chrome around it. The chapters
below keep that honesty: three of their four stages mount the app's own views the
same way — the canvas with a component and its variants, the token chain beside
the palette it resolves to, and the share card on its own — while the grid view
stays drawn, because it is a re-sorting of the plan rather than another
surface. Both surfaces argue the same thing in the same grammar: the map *is* the
product, so chrome recedes and the diagram carries the argument, and the
landing's demonstrations are the product's own drawing rather than an
illustration beside it.

The system is precise and Figma-adjacent — it borrows the interaction model
(canvas, floating dock, layers, variants) without borrowing Figma's visual
identity. It is calm and utilitarian at rest, with vibrancy arriving only where
it means something: five saturated component-type colours, one cyan action, and
typography doing the rest. Density is generous rather than tight — the marketing
surface paces itself in `vh` bands, not stacked cards — and every surface is
flat, hairline-bordered, and quiet until it needs to move.

Nothing here is playful. There are no ornamental gradients, no glows, no
glass panels on the marketing world, no gradient text, no hero-metric rows, and
no eyebrow/kicker label above a headline: the hero begins with the headline
itself, sitting in the map's negative space. Breadth of proof is expressed by
structure and honesty — the hero names what it shows (`The plan every new file
opens with`) and every chapter stage is labelled in the diagram,
and the product describes itself as "modeled on Figma's structure;
replicates into Figma or code", with no superlatives and no implied
integration.

**Key Characteristics:**
- Two token themes (light/dark) for the app; one committed dark own-world for marketing.
- Semantic per-type colour (main violet, variant cyan, sub green, token gold, instance apricot) that is never decorative.
- One node anatomy at two densities: the app's canvas card — mounted live in the hero and the canvas stage, drawn as a 40-unit grid chip in the Grid View — and nothing else. A stage shows the app's card or its chip, never a drawn imitation of the card.
- Edges resolved by one rule — main↔variant violet, anything touching a token gold, everything else grey — drawn without arrowheads.
- Unbounded for app display, Boldonse for marketing display, Inter for body, DM Mono only for values and measurements.
- Hairline borders first; shadows only on app layers that float above the canvas.
- Spring-settled motion (`cubic-bezier(0.34, 1.4, 0.64, 1)`), exponential ease-out for entrances, and a reduced-motion path that collapses everything to 0.01ms.

## Colors

Two token themes for the app, one own-world for marketing. Both are vibrant only
at the semantic layer; surfaces stay near-neutral so the five component-type
colours and the single action colour read as information.

Values are stored in `src/index.css` as bare HSL channel triples and consumed as
`hsl(var(--token))`; the frontmatter above carries the same values wrapped, so
they are valid CSS colours. Legacy `--brand-*`, `--sidebar-*`, and
`--secondary-muted` slots still sit in that file with no consumers — do not adopt
them into new work.

### Light Theme (default)

| Token | Value | Role |
| --- | --- | --- |
| `--background` | `hsl(0 0% 99%)` | Page ground, dock backdrop |
| `--card` / `--popover` / `--workspace` | `hsl(0 0% 100%)` | Panels, node bodies, popovers |
| `--canvas` | `hsl(216 12% 97%)` | React Flow canvas field behind the nodes |
| `--foreground` | `hsl(220 15% 8%)` | All primary text |
| `--muted-foreground` | `hsl(220 10% 40%)` | Secondary text, labels, node metadata |
| `--muted` | `hsl(215 15% 96%)` | Hover fills, icon tiles, separators |
| `--border` / `--input-border` | `hsl(216 13% 88%)` | Every hairline: node borders at rest, dividers, inputs |
| `--primary` | `hsl(0 0% 9%)` | The action colour in light mode — a near-black button |
| `--primary-foreground` | `hsl(0 0% 98%)` | Text on that button |
| `--ring` | `hsl(258 100% 68%)` | Focus ring — the one place the violet shows up in chrome |

The light theme's action colour is **ink, not violet**: a light-mode primary
button is a black pill with white text. Violet is reserved for focus.

### Dark Theme (`.dark` on `<html>`)

| Token | Value | Role |
| --- | --- | --- |
| `--background` | `hsl(222.2 84% 4.9%)` | Page ground |
| `--card` | `hsl(222.2 54% 10%)` | Panels and popovers (popover aliases card) |
| `--canvas` | `hsl(222.2 84% 6%)` | Canvas field |
| `--foreground` | `hsl(210 40% 98%)` | Primary text |
| `--muted-foreground` | `hsl(215 20.2% 65.1%)` | Secondary text |
| `--muted` / `--secondary` | `hsl(217.2 32.6% 17.5%)` | Hover fills and raised neutral surfaces |
| `--workspace` | `hsl(217.2 32.6% 17.5%)` | Node bodies — the tone the marketing card pins as `#1E293B` |
| `--border` | `hsl(217.2 32.6% 10.5%)` | Hairlines |
| `--primary` | `hsl(258 100% 68%)` | The action colour in dark mode — the same violet as a main component's semantics |
| `--ring` | `hsl(258 100% 68%)` | Focus ring |

Dark mode swaps the action colour to **Main Violet**; that is a deliberate theme
difference, not an inconsistency. `--accent` is the neutral hover/selected
surface in dark mode but a cyan tint in light mode — treat it as a surface, never
as the action colour.

### Semantic Component Colors

Five colours identify what a node is. They are the product's data model made
visible.

| Token | Value | Meaning |
| --- | --- | --- |
| `--component-main` | `hsl(256 100% 65%)` | Main component (purple) |
| `--component-variant` | `hsl(212 100% 65%)` | Variant (blue) |
| `--component-sub` | `hsl(151 100% 45%)` | Sub-component (green) |
| `--component-token` | `hsl(46 100% 50%)` | Design token (gold) |
| `--component-instance` | `hsl(344 100% 62%)` | Instance (pink) |
| `--component-group` | `hsl(0 0% 29%)` | Group (neutral, legend only) |

Each type has a two-tone swatch: the lighter half is the fill used for
backgrounds and lines, and the darker half is the ink used for labels and icons.
In dark mode the fills stay close to their light values, and variant's label uses
the lighter half of its swatch so it holds on the dark workspace. The marketing
surfaces never pin copies of them. The palette lives once, in
`src/theme/componentColors.css`, and both surfaces consume the same
`--component-*` variables: the app themes them on `<html>`, and the committed-dark
marketing roots carry the `dark` class (see `Landing.tsx`'s `.unt dark`) so their
canvases, brand marks, and legends resolve the dark values. JS consumers read the
same variables through `getComponentColor` in `componentTypes.ts`; a marketing
sheet references `hsl(var(--component-*))`, never a re-pinned hex, and
`src/theme/componentColors.test.ts` holds that contract.

**The Meaning-Before-Accent Rule.** The five component-type colours identify what
a node is. They are never used for buttons, hovers, convenient borders, charts,
or decorative fills. If a violet pixel is on screen, it is a main component (or
the focus ring, which is a binding on the same violet) — nothing else.

### Marketing Own-World (Committed Dark)

The `--lp-*` rows live once, in `src/theme/marketingSurface.css`, scoped to the
marketing roots; the marketing sheets read them rather than re-pinning hexes.
`lp-*` (literal) rows are sheet-local literals.

| Token | Value | Role |
| --- | --- | --- |
| `--lp-bg` | `#05070f` | Deep-space canvas ground |
| `lp-stage` (literal) | `#070b16` | Diagram stage wells inside the dark ground |
| `lp-field` (literal) | `#0a0f1e` | Text inputs and inset link fields |
| `lp-panel` (literal) | `#0c1120` | Floating dock, share card, stage labels |
| `--lp-chip` | `#0d1326` | Note wells on the docs and privacy pages |
| `--lp-ink` | `#edf1f8` | Headlines, field text, hovering controls |
| `lp-ink-soft` (literal) | `#c6cedf` | Ghost-button text |
| `--lp-dim` | `#9aa4b8` | Body copy, stage labels |
| `--lp-faint` | `#7c86a0` | Mono hints, footer, placeholders |
| `--lp-line` | `#1d2540` | Section rules and stage borders |
| `lp-panel-line` (literal) | `#232b42` | Dock and label outlines |
| `--lp-chip-line` | `#26304e` | Note outlines and the scrollbar on every marketing page |
| `lp-field-line` (literal) | `#2a3454` | Input and share-card outlines |
| `lp-dot` (literal) | `#131a2e` | Dot-grid pips (36px pitch, r 1.5) |
| `lp-card` (literal) | `#1e293b` | Node card and grid-chip fill, benefit-glyph plates |
| `lp-card-line` (literal) | `#2a3750` | Card, chip and glyph outlines; the card's divider |
| `lp-handle` (literal) | `#0b1220` | Connection handles, and the glyph stroke inside a type tile |
| `lp-node-value` (literal) | `#f2f6fc` | Node names, column headers, literal token values |
| `lp-node-meta` (literal) | `#8b97ab` | Card meta rows, grid-chip values, count pills |
| `lp-edge-main` | the app's `--component-main` | Edges between a main component and its variant |
| `lp-edge-token` | the app's `--component-token` | Edges with a token at either end |
| `lp-edge-default` (literal) | `#9ba7bd` | Every other edge, at 0.5 opacity |
| `lp-glyph-line` / `-dim` (literal) | `#3a4666` / `#2a3554` | Ledger-glyph plate lines |
| `--lp-cyan` | `#66ffff` | The single action colour |
| `lp-alert` (literal) | `#ff7a7a` | Structural-debt glyph: dashed break, warning dot |

`--lp-bg`, `--lp-ink`, `--lp-dim`, `--lp-faint`, `--lp-line`, `--lp-chip`,
`--lp-chip-line` and `--lp-cyan` are declared on `.lp`; `--lp-chip` and
`--lp-chip-line` no longer have a consumer. Every `(literal)` row is a hard-coded
hex in `landing.css`, in a TSX SVG attribute, or in `ChapterStages.tsx`'s
`NODE_COLORS`; they are named here and in the frontmatter so they can be promoted
to variables without a rename.

Three hairlines form a deliberate ladder from darkest (section rules,
`#1d2540`) through panel and label outlines (`#232b42`) to lightest
(interactive outlines, `#2a3454`): a border gets lighter as the thing it holds
gets more interactive.

Diagram strokes sit outside that ladder, and they are not weighed by diagram
importance any more — they come from the app. A node card or chip is `1px
#2a3750`; an edge is resolved the way `getEdgeColor` resolves an app connection:
**violet, the `--component-main` fill** for a main↔variant pair, **gold, the
`--component-token` fill,** for any edge with
a token at either end, and the muted grey **`#9BA7BD` at 0.5 opacity** for
everything else. The live canvases — the hero and the chapter stages — draw the
app's own edges at the app's width; the drawn Grid View draws them 2px, and
**none of them carries an arrowhead**, because the app draws none — direction is
the hierarchy, not a pointer. (The one triangle left in the world is the small
filled marker inside the ledger's structure glyph, part of that glyph's
miniature at 1.5px rather than of any edge.)

**The Own-World Rule.** The marketing surface is committed dark. It does not read
the app's light/dark theme, and a visitor's system preference never changes it.
One page, one ground, `#05070F`. The live canvases are pinned to the app's dark
theme for the same reason: the landing shows one world, not the visitor's.

**The One Cyan Rule.** Signal Cyan (`#66FFFF`) marks only where the visitor can
act (the primary action, a link in focus), where the interface is listening
(focus ring, selection, input focus — including the palette crop's ringed cells),
where a result is confirmed (the share card's kind label and its copied check),
and where the advisor is at work (its scan line and spark). It is never a surface
fill or a decorative rule.

### Status

`--destructive` `hsl(0 84% 60%)`, `--success` `hsl(152 60% 53%)`, `--warning`
`hsl(45 95% 58%)`, `--info` `hsl(221.3 97.5% 53.5%)` — app-shell only, rendered
as `text-*`/`bg-*/10` tints. They are not part of the marketing palette; the
marketing world's only alert colour is the coral `#FF7A7A` (`lp-alert`), used
inside a diagram.

## Typography

**Display Font (marketing):** Boldonse (fallback Inter, system-ui)
**Display Font (app):** Unbounded (fallback Inter, system-ui)
**Body Font:** Inter (self-hosted 400/500/600/700, latin)
**Label / Mono Font:** DM Mono (400/500), values and measurements only

The weights above are the whole set `src/main.tsx` imports, and the UI never
asks for more: bold tops out at 700 (`font-bold`), nothing uses 800/900, and DM
Mono is only ever set at 400 or 500. Adding a face means adding it there — an
import with no matching weight on screen ships bytes no browser will fetch.

**Character:** A geometric, slightly engineered display voice over a neutral
humanist body — a spec sheet you enjoy reading. Boldonse is wide and hard-edged
and carries the marketing's declarative sentences; Unbounded is the app's
in-interface display face for headings in panels and dialogs. DM Mono is not a
style choice, it is a register: whenever a string is a value or a measurement it
goes mono and usually uppercase. A node's kind is the exception — it is set in
Inter in the node's own type colour, because the colour, not a mono register, is
what names the type.

The display swap is one variable, not two implementations. `--font-display` is
`var(--app-font-display, Boldonse)`: the marketing surface takes the Boldonse
fallback, `.app-shell` sets `--app-font-display: "Unbounded"`, and portaled
surfaces inherit because it is set on `<body>`. `--font-mono` mirrors it
(`var(--app-font-mono, "JetBrains Mono")`); `.app-shell` points that at DM Mono,
but the marketing CSS names DM Mono directly. JetBrains Mono is never self-hosted,
so nothing should rely on the bare `font-mono` default.

### Hierarchy

- **Display** (Boldonse 400, `clamp(42px, 4.9vw, 68px)`, 1.55, tracking −0.01em): the hero headline, once per page; `text-wrap: balance`.
- **Headline** (Boldonse 400, `clamp(30px, 3.8vw, 52px)`, 1.55): section openers — statement, chapters head, ledger head. The closing headline runs larger (`clamp(34px, 4.4vw, 60px)`) at the same 1.55.
- **Title** (Boldonse 400, `clamp(26px, 2.5vw, 36px)`, 1.55): chapter headings; ledger rows drop to `clamp(21px, 2vw, 28px)` at the same 1.55.
- **Body** (Inter 400, 17px, 1.65, `--lp-ink-dim`): marketing prose; measure capped at 46ch (hero sub), 56ch (section leads), 62ch (statement), 48ch (ledger rows). Emphasis is Inter 600 in `--lp-ink`, never bold-and-coloured.
- **Body (app)** (Inter 400, 14px, 1.5): interface text; app node names are Inter 500 at 14px. Inside a live canvas the card keeps the app's type at the zoom the framing gives it; only the drawn Grid View sets its own scale — Inter 500 13px in the grid chip (`DM Mono 500` 13px for a semantic token, whose alias is its name).
- **Kind labels** (Inter 500, 13px on a drawn chip): capitalised, always filled with the node's type colour, never in a mono cut. The app matches at 12px. The Grid View carries no kind labels — its chips name themselves and its columns carry `Mixed`.
- **Label** (DM Mono 400, 12px, tracking 0.14em, uppercase): dock hints, footer meta, stage pills, share-link kind.
- **Mono value** (DM Mono 400, 12px in the marketing card, 10px in the app's grid chip): token values. An alias is the same register at weight 500 — 18px in the card, 13px in the grid chip — because the alias *is* the name: a semantic token's segments, joined. The structured chip no longer carries a literal's value: a leaf token shows its resolved swatch instead. The old 10px uppercase in-SVG label cut is gone with the kind dots.
- **App display** (Unbounded 400, leading-tight, tracking-wide ≈0.025em): `h1`–`h3` inside the app shell.

Headlines use one weight. Boldonse ships 400 only and is never faked bolder; the
contrast in the type system comes from size and colour, not weight.

**The Ink-Band Rule.** Boldonse's display ink band measures roughly **1.38–1.51em**
of its em box, so every display block sets the same leading: **1.55**, on the hero
headline, the section openers, the closing headline, the chapter titles and the
ledger rows alike. Nothing Boldonse sets goes tighter — under 1.55 a wrapped line
can collide with the band above it, and the face's own measurements rule out the
old 1.16–1.24 ladder as "tight but safe". One value, no exceptions; measured
collision-free at 1440, 768 and 393.

**The Two Display Faces Rule.** Unbounded is the app's display face; Boldonse is
the marketing display face. The swap happens only through `--app-font-display` on
a surface wrapper (`.app-shell` sets Unbounded). Never hardcode a display family
inside a component.

- **The Mono-Is-Data Rule.** DM Mono carries values, measurements, and metadata —
token values, aliases, count numerals, dock hints, share links. It never sets
prose, headings, primary button labels, or a node's kind: kinds are Inter in the
type colour, in the app and in every diagram.

## Layout

**App shell.** A full-viewport React Flow canvas with a bottom-centred floating
dock (24px from the bottom edge, `rounded-3xl`, `p-2`, 48px controls with 24px
glyphs) and the dock's menu card sized to the page it shows, 8px above it. The
five views — canvas, grid, palettes, system health, advisor — share the work area beside
the properties panel, so system health and the advisor are surfaces rather than
overlays. Panels and dialogs sit on `--card` above the `--canvas` field. Spacing
follows Tailwind's 4px base; density is tool-like, not airy. One system health surface,
one canvas: the grid is never nested in a card inside another card.

**Marketing surface.** Full-bleed sections in a vertical rhythm measured in
viewport, not pixels: 19vh/15vh openings, 15vh/13vh closings, 8–10vh between
chapter rows. Containers cap at 1240px (chapters), 1160px (ledger), 1060px
(statement), 660px (hero copy column), with 40px horizontal padding in the top
bar and 24px in section bodies. The hero is `100svh` with the copy absolutely
placed at `left: 72px, top: 47%` and the canvas filling the section behind it;
the plan is framed in the band to the right of the copy (`HeroCanvas`, left 40%,
top 10%, right 97%, bottom 90%) rather than centred under the headline. The dock
is centred at the bottom (`bottom: 34px`, `translate: -50% 0`). Chapter rows are
`0.82fr / 1.18fr` (copy / stage); ledger rows are `4.5fr / 5fr / 230px`
(heading / body / glyph). Vertical 1px `--lp-line` rules separate sections and
rows and are the only dividers — no boxes around sections.

A chapter stage is a diagram in a box — `#070b16` well, `1px --lp-line`, `16px`
radius, `overflow: hidden`. The diagram stages (the drawn Grid View) keep
`aspect-ratio: 1250 / 640`, the shape their viewBox was drawn for; the split
stage is squarer (`1250 / 900`), because a token chain three ranks deep and a
palette seventeen rows deep need the height and a split view has two views to
fit rather than one. The share stage keeps the base aspect and centres its card
in the empty well. The well sits in a `.lp-stage-wrap` flex column (`min-width:
0`, which the chapter's grid column needs to resolve at phone widths) whose
first child is the stage caption: a right-aligned `--lp-panel` pill above the
well, present at every width. It is a caption, not an overlay — it never covers
the diagram.

A live stage holds the app's own canvas in `.lp-stage-canvas` (absolutely filling
the well or its half, `--app-font-mono: "DM Mono"`), framed by
`getFramedViewport`: a margin all round, cards never larger than in the app, and
a readable floor under which the content runs past the right edge instead of
shrinking to a smudge. The canvas stage's margin is the generous one (44 units):
a three-card tree is tall and narrow, so a tight fit presses it against the
well's top and bottom while most of the width stays empty. The token stage's half
is framed tighter (14), because it is already one column of a canvas.

The document chrome is themed with the world: while the landing is mounted, `body`
background is swapped to `#05070f` and the scrollbar is `scrollbar-color: #26304e
#05070f` (a slate hairline on the canvas tone), then both are restored on
unmount. The light app never sees a dark scrollbar, and the landing never shows a
light one.

**Breakpoints.** 1600px: the hero is capped to `max-width: 1600px` and centred (`margin: 0 auto`), so past that width the copy at the left and the plan framed in the right band stay close together instead of drifting apart; the marketing ground shows as a seamless margin either side. 1180px: hero copy moves to `left: 48px`, ledger rows tighten to
`1fr / 1fr / 200px` with 28px gaps and glyphs shrink to 200px. 1023px: chapters
and ledger rows collapse to a single column (glyphs left-align). At 1150px the
hero leaves the bleed entirely — it becomes a column: copy in static flow
(`76px 40px 0` padding, no absolute placement), then the same canvas as an
in-flow block under it (`flex: none`, `width: 100%`, `height: clamp(260px, 42svh,
440px)`, `margin-top: 24px`), then the note, then the dock turned into a static
centred wrapped block (22px radius, 8px row gap, `12px 16px` padding, separator
hidden) under `margin: auto 24px 18px`. The plan is framed at a 0.5 zoom floor
there — a whole-plan fit would land near 0.3, where a card is a smudge — so a
phone sees the canvas scrolled to the plan's left edge with the plan running off
the right, and the block's right edge fades over its last 18%. Where the plan
does fit (tablets), it is centred. 720px: 22px
section padding, the hero headline drops to `clamp(34px, 9.4vw, 42px)` with a 16px
sub and the copy column starts `56px` from the top, and the dock tightens to
`10px 14px` padding with a 6px row gap. The same 720px query turns every chapter
stage into a window rather than a band: a 340px-tall well, because the diagram's
own aspect would flatten it at phone width. The drawn map pans inside that
window — a fixed 640px-wide drawing under `overflow-x: auto`, plus a 42px
right-edge gradient fade — while its caption stays in flow above the frame. A
live stage does not pan: its canvas reframes to the box, and where the content
still runs past the readable floor the right edge fades by mask. The split stage
stacks (the token chain over the palette) rather than halving a 330px well, and
it grows to its parts instead of holding the aspect. The
app itself uses Tailwind's default breakpoints.

**The Negative-Space Rule.** The hero headline and its one supporting line sit in
the map's empty quadrant. Nothing is boxed behind them. If the diagram would
collide with the copy, move the diagram — never put the copy in a card. On the
web this is a composed viewport, not a hope: the plan is fitted into a band that
starts at 40% of the hero's width, so the copy's column is empty canvas at every
wide size.

## Elevation & Depth

**Two depth grammars**, chosen by world. **The marketing surface has no shadows at
all** — depth comes from a three-step hairline ladder and a four-step surface
ladder (`#05070F` ground → `#070B16` stage → `#0C1120` panel → `#1E293B` node
card), so a floating thing is lighter than the ground and edged with a hairline.
The live canvases are the exception the world inherits rather than makes: they
render the app's own cards, so those carry the app's node lift.
**App layers that float above the canvas** — the dock, canvas nodes, the
grid chips (`shadow-xs`), the minimap, popovers — pair a hairline
border with exactly one soft shadow, taken from Tailwind's default `shadow-xs` /
`shadow-md` / `shadow-lg` utilities. Resting app chrome (panels, tables,
dividers) is flat with a border only.

### Shadow Vocabulary

- **Node lift** (`box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)` — Tailwind v4's `shadow-md`): app canvas nodes only, so a node reads as a card you can grab — which is what the hero and the canvas stage show, because they mount those same nodes. The drawn Grid View never shadows: a chip there is `#1E293B` on a `#070B16` stage with a `#2A3750` hairline and nothing else.
- **Floating layer** (`box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)` — `shadow-lg`): the dock, the minimap, popovers and dialogs. The dock additionally uses `backdrop-blur-md` over `bg-background/90`.
- **Unused tinted scale:** `index.css` also declares `--shadow-sm/md/lg` with hints of `hsl(216 13% 15%)` at 5–10% alpha. Nothing consumes them (they are not mapped into `@theme`), so they do not render. Wire them up before citing them.

### Motion

- **`--ease-spring` = `cubic-bezier(0.34, 1.4, 0.64, 1)`** — the product's native motion. It gives a slight overshoot as a surface grows and settles: the dock menu's width and height (300ms, so the card springs from one panel's size to the next as the pointer crosses the bar), glyph pop-in, each card's pop in a live canvas (0.55s), a drawn chip's pop (0.6s), and the share card's rise (800ms).
- **Exponential ease-out `cubic-bezier(0.16, 1, 0.3, 1)`** — entrances that are not settling a surface: hero copy rise (0.8s, from `opacity 0.35 / translateY 16px`, 80ms stagger per child), the hero canvas settling down out of a hair of scale (1.2s at 50ms, so it arrives composed instead of snapping into place once it has measured its cards) and then growing its tree card by card — root, edge, child, edge — on a 150ms stagger (each card pops on the spring — 0.84→1 with a soft overshoot, 0.55s — `lp-draw` on each edge via `pathLength=1`), edge draw-on (1s via `stroke-dashoffset` with `pathLength=1`), dock entrance (0.8s at 200ms delay, layered over a `translate`-based centre so the `both` fill cannot overwrite it).
- **Linear** — only for continuous pulses that must read as constant: the travelling light along each live canvas' connections (3s, starting once the stage has assembled, normalized by `pathLength=1`).
- **Assembly** — a stage draws nothing until it first crosses 25% visibility, then assembles in the order the document reads: a card, the edge that grows its child, then the child (see `revealPlan`). Delays start at 350ms and step 150ms, so a three-card plan lands in under a second and a four-card chain in about 1.4s. The live canvases pop each card on the spring and draw each edge in (`lp-draw`, `pathLength=1`), then send a light along every connection; a travelling light starts 700ms after its own edge lands. The drawn Grid View keeps the same idea at its own scale: the column rules fade up (0.6s), the chips pop in reading order (90ms apart), and the connectors draw in after them (0.9s). The share card rises into place (0.8s) instead of animating a map that is no longer behind it.
- **Micro-states** — buttons lift 1px on hover and return on press (0.5s out-ease on transform, 0.25s on colour); app buttons translate 1px down on press.
- **Reduced motion** — `@media (prefers-reduced-motion: reduce)` collapses every animation and transition on the marketing surface to `0.01ms` with `animation-iteration-count: 1`. Entering elements still land in their final position; nothing is left mid-draw.

**The One Depth Signal Rule.** A surface carries one depth signal, chosen by
world: the marketing world's own drawings are border-only and have no shadows;
app layers that float over the canvas pair a hairline border with one soft
shadow — and so do the app's cards in the hero and the canvas stage, which are
mounted live rather than drawn. No glows, no
bevels, no stacked shadows, and no `backdrop-filter` outside the app dock.

**The Native Spring Rule.** `--ease-spring` is the motion signature for anything
that grows, slides, or reseats. Entrances that are not settling a surface use the
exponential ease-out. Linear easing is reserved for the token-trace pulse, which
must read as constant motion.

## Shapes

Corners are small and consistent, never soft-to-the-point-of-toy. The app's
radius scale is relative to one token: `--radius: 0.375rem` (6px), with `md` at
radius − 2px (4px) and `sm` at radius − 4px (2px); `rounded-lg` is therefore 6px
and is the default for buttons, node cards and grid chips, and icon tiles
(`rounded-md`, 4px).
The dock's pill controls are fully round (48px circles in a 24px-radius card).

Marketing shapes form a second dialect: the grid chip is `rx: 8` at 40 units and
never stretched, with a 20-unit icon tile at `rx: 5` inside it; a live stage's
card is the app's own (`rounded-lg`, 6px, sized by its content).
Diagram stages are 16px, the share card 14px, the share-link field 9px, its copy
button 7px, and every action or hint is a 999px pill. Icons in the drawn map are
the app's own: a dark `#0B1220` glyph stroked on the type-colour tile, small
`#0B1220` handle circles with a `#2A3750` stroke at each card's top and bottom
centre, two-column grip dots on grid chips, and 1.5px hairline strokes. The brand
mark is a 2×2 grid of 6px tiles at 2px radius: Main Violet and Variant Cyan on
the top row, Token Gold and Sub Green below.

**The Pill-For-Action Rule.** Actions are pills (`999px` on marketing) or 6px-radius
app buttons; panels, stages, nodes and cards stay in the 5–16px band (icon tile
5px, copy button 7px, node cards and grid chips 8px, link field 9px, cards 14px,
stage 16px). Never pill a card, and never square off a dock button.

## Components

### Buttons
- **Shape:** marketing pills at `999px` (`padding: 14px 24px`, 15px/600 Inter); app buttons `rounded-lg` (6px, `padding: 12px 20px`, 14px/500), radius overridable per instance.
- **Primary (marketing):** Signal Cyan `#66ffff` fill on `#05070f` text; hover lifts 1px and lightens to `#8fffff`; press returns to 0.
- **Primary (app):** `--primary` on `--primary-foreground` — near-black in light, Main Violet in dark; hover to 80% `--primary`; `focus-visible` ring 3px at `ring/50`; `active` translates 1px down.
- **Ghost (marketing):** no fill, no border, `#c6cedf` text moving to `--lp-ink` on hover.
- **Focus:** marketing uses a global `:focus-visible { outline: 2px solid #66ffff; outline-offset: 3px; border-radius: 4px }`; the app uses `ring-3 ring-ring/50`. Focus never changes layout.

### Marketing Canvas (live stages)
- **No second anatomy.** The hero and the chapter stages mount the app's canvas — the real `ReactFlow` surface with `ComponentNode` and the app's edge component — so the card is the app's Canvas Node Card (below), at the zoom the composition gives it. There is nothing stage-specific to keep in sync with the product.
- **Chrome:** none — no key, minimap, controls, properties panel, or dock — and no pointer, so page scroll, text selection and the links over the canvas behave as they would over any other drawing. Nodes are not draggable, connectable or selectable, which also keeps a card's `+` handles out of the picture.
- **Content:** the hero shows the sample structure a new project opens with. The canvas stage shows a three-card system the copy describes — `Dialog` (main), then the `Fullscreen` and `Alert` variants beneath it — built from the app's own document shape (`parentId`, `getEdgeColor` for the violet main↔variant edges). The token stage shows the sample structure's semantic chain, `brand` → `primary` → `foreground` | `background`, read from the same `createStarterDocument()` the hero uses, with its palette left in the document but hidden so each leaf still resolves the swatch it imports.
- **Arrangement:** every stage document is arranged by the app's own dagre pass, twice: at the nominal card size so React Flow has somewhere sane to mount, then again the moment `areTreeNodesMeasured` holds, so the spacing is the real cards' spacing. The well stays hidden for that one frame (`visibility: hidden`) rather than showing the correction.
- **Framing:** `getFramedViewport` (the same rule as the hero's portrait block) centres the content with a margin, caps the zoom at 1 so a card is never larger than in the app, and — where the box is too narrow to hold it at a readable floor — holds the left edge and lets the content run past the right. The canvas stage keeps 44 units of margin on every side (a tall narrow tree would otherwise touch the well's top and bottom while the sides sat empty), which lands it at roughly 0.76 of native size in a desktop stage; the token half keeps 14. The canvas reframes on every size change, so a resize never leaves the plan off-centre.
- **Assembly:** a card, the edge that grows its child, then the child, from the document's own reading order (`revealPlan`). Cards pop on the spring (0.55s); edges draw in via `stroke-dashoffset` with `pathLength=1` (0.7s); a light then travels each connection (3s, linear) — the one continuous motion in the world.

### Marketing Grid Chip (Grid View)
- **Content:** the structured stage draws the sample structure a new project opens with — `Button` → `Primary Button` → `Button Icon` beside the alias chain `brand` → `primary` → `foreground` | `background` — the same data the hero renders live, drawn as `STARTER_*` because the Grid View sorts the plan into columns rather than showing another surface.
- **Form:** one row per leaf — 40 units tall (`CHIP_H`), `rx: 8`, `#1E293B` fill with a `2px #2A3750` stroke, width fixed per column (356–378).
- **Contents:** the 20-unit icon tile at 10 units from the left edge; a component chip's name at 38 — the breadcrumb prefix in Inter 400 13px `#8B97AB` with the last segment in Inter 500 13px `#F2F6FC` — or, for a token, the full alias in DM Mono 500 13px; a resolved swatch (14×14, `rx: 3`, `1px #2A3750` stroke) right-aligned at `w − 40` for the leaf tokens and the variant's leading background role; and the drag grip at the right edge — two columns of three 1.2-unit dots in `#55648A` at 0.55.
- **Column headers:** `Mixed` in Inter 500 12px `#F2F6FC` at 0.02em over each hierarchy column, its count (2, 2, 3) in a 26×16 count pill (`#232B42` fill, Inter 500 10px `#8B97AB` numeral), with a full-width `#1D2540` hairline under the row and a `#1D2540` vertical rule per column. A rule is its column's left edge, and the column runs `COL_PAD` (12 units) wider than its chip on each side, so the header, the count pill and every chip sit inside the column rather than on its divider; chips and edges are placed from the column, so they cannot drift from the rules. The rules paint beneath the edges — a connector that crosses a divider stays whole — and beneath the chips.
- **Edges:** chip-to-chip, resolved by the app's own colour rule — main↔variant violet, anything touching a token gold, everything else grey — drawn with `lp-draw` when the stage assembles.
- **Behaviour:** the rules fade up (0.6s), the chips pop in reading order (0.6s each, 90ms apart), then the connectors draw (0.9s, 60ms apart). A chip is placed by a `transform` attribute, so its entrance animates the CSS `scale` property rather than `transform`; animating `transform` would replace the placement and stack every chip on the origin.

### Palette Crop (split stage)
- **Why it is drawn:** the palette half shows the app's Palette View at a density the app never renders — every swatch at once, as a whole — so it is drawn from the palette's own cell values in the marketing dialect rather than mounting the scrolling, editable table.
- **Content:** the starter document's Tailwind palette, one hue per row and one shade per column, read from `listColorPalettes` and each cell filled with that swatch token's own value. The crop keeps the 17 chromatic hues and reports what it leaves out (`+ 9 neutral hues`), since 26 hue rows will not fit at a readable cell size.
- **Form:** 344 × 504 viewBox filling the half (21×20 cells at 3 units apart, `rx: 2`, `#2a3750` hairline), `Tailwind` in Inter 600 13px `#F2F6FC` over a DM Mono 8.5px meta line (`11 shades × 17 of 26 hues`), shade labels in DM Mono 8px above the columns, hue labels in Inter 500 9.5px `#9aa4b8` beside the rows, and a 10px caption under a hairline rule: “Ringed: the swatches these tokens resolve to.”
- **The relation:** every cell the plan's token leaves import — `Indigo 50`/`950` for `foreground`, `Indigo 600`/`400` for `background` — is ringed in Signal Cyan (1.5px, 2 units clear of the swatch), which is the same selection colour the rest of the world uses. The canvas beside it names those cells on the token cards, so the two halves read as one statement.

### Share card (share stage)
- **Form:** `#0c1120` panel, `1px #2a3454`, `14px` radius, `20px` padding, `width: min(360px, 100%)`, centred in an otherwise empty well (24px padding). It has no map behind it: the chapter is about the link, so the card is the whole drawing. It rises 20px into place on an 800ms spring, 100ms after the stage is revealed.
- **Contents:** `Shared link` in DM Mono cyan, a 9px-radius read-only field on `#070b16` (`11px 14px` padding, 13.5px, ellipsised) holding the link `…/#/share/7f3k9w8d`, and a 12.5px `--lp-faint` meta line: "Read-only, always current with the map."
- **Copy button (`.lp-copy`):** 30×30, transparent, 7px radius, a 15px clipboard glyph in `#7c86a0`; hover lifts it to `--lp-ink` on `#131a2e` — the dot-grid tone doubling as a hover fill. A click writes the visible link to the clipboard and swaps the glyph for a Signal Cyan check for 1.4s, the only cyan in the card besides the kind label. It is the one focusable thing in any chapter stage, which is why this stage is not marked as an image.
- **On ≤720px** the card simply fills the well's padding; it never overlays a drawing, so it needs no inset treatment of its own.

### Canvas Node Card (app)
- **Form:** `bg-workspace border-2 rounded-lg shadow-md p-3`, min 160×80, default 200×80.
- **Meaning:** the 2px border is the type signal and is colourless at rest (`--border`); selecting a node paints the border in its type colour; a variant whose parent main is selected gets `ring-2` in Main Violet instead.
- **Contents:** type label 12px capitalised in the type colour, a `rounded-md` icon tile filled with the type colour and `text-background` icon, the node name (Inter 500 14px, mono when it is a semantic token, whose title is the last segment it adds), an optional description at 12px muted. A token whose alias chains two or more segments sets the full alias (`brand.primary.foreground`) beneath the name in DM Mono 12px muted; a one-segment alias and a literal are named by the title alone.
- **Token nodes:** a `border-t-2 muted-foreground/10` footer with the token type • sub-type on the left and, for a literal, a 12px swatch plus the mono value on the right. A semantic token lists one row per theme instead — a 12px swatch, the theme name, and the color it resolves to, read the way the app reads a value: a palette cell is named (`Indigo 50`, Inter, because it is a name) and a literal holding its own value is printed in mono — because the canvas draws every theme at once. A branch segment maps nothing, so it shows only its type.
- **Variant nodes:** the same hairline footer, headed by `Colors` on the left and the theme names in swatch order (`Light · Dark`) on the right (both 12px muted), then one row per color role: one 12px `rounded-sm` swatch per theme, the role in muted Inter, and the token it maps to on the right — Inter for a literal, DM Mono for a semantic token, since its alias is its name. The alias is named once when every theme resolves the same token, and once per theme (` · ` between) when a theme maps a different one. An unmapped or dangling mapping reads muted or destructive at 12px rather than adding a badge.
- **Token kind:** the panel's first token field is a two-up toggle, `Semantic` then `Literal`, matching the layer a plan is built on — semantic is the default, and switching to `Literal` is an explicit choice. A palette swatch has neither: it is a literal by definition and shows that as a note.
- **Semantic tokens:** after the kind toggle, the one `Segment` the token adds and a read-only `Alias` reading the chain (`brand.primary.foreground`), both in mono. A segment with children says so instead of showing values, because its leaves carry them.
- **Theme values:** a leaf semantic token's panel lists one row per theme — the theme name, then a literal picker. A theme reads muted with `follows Light` until it names its own literal, after which a ghost `X` restores the inheritance.
- **Handles:** a 12px circle at each of the top and bottom centre, filled `--border`; hovering either one reveals the 24px `+` that adds a parent above or a child below. On the landing the card is read-only, so the `+` never appears. The drawn grid chip keeps the app's handle circles at the same positions, in `#0B1220` with a `#2A3750` stroke.

### Palette View (app)
- **Form:** one card per palette, `rounded-xl` on `--border`; a table whose header row and hue column are sticky `bg-workspace` labels at 12px muted Inter; cells are 64×36 `rounded-sm` swatches separated by 4px padding and hairline borders.
- **Meaning:** a swatch's fill is the color its token holds, so the grid is the palette itself. The selected swatch takes the `--primary` ring; a swatch whose value isn't valid for its format takes a `--destructive` border, and its tooltip carries the reason. The hue column answers "which family", the shade row answers "how light". A new project opens with the sample structure and Tailwind's palette laid out beside it, and the sample's two semantic leaves map their theme values to indigo swatches from that grid — an imported color, not a copy of one.
- **Actions:** `Add hue` and `Add shade` outline buttons sit at the section's top right and append an empty row or column. Each hue and shade label carries a 12px muted trash button that removes that row or column and its colors in one undoable step; the palette's own `Delete palette` ghost action removes the whole grid. Both axes keep at least one entry, so the trash buttons for the last hue or shade are disabled (`A palette keeps at least one hue`/`shade`). With no palette, the view is a centred empty state: a `size-12` primary-tinted icon tile, one sentence on what a palette is, and the primary "Start with Tailwind's palette" action with its shape in 12px muted text beneath. Selecting a swatch is the edit gesture; the color fields themselves live in the properties panel.
- **On the canvas:** palette nodes are hidden by default, because a palette is hundreds of swatches and the canvas is for structure; the Grid View leaves them out entirely, so the palette view is their surface. A header button — `Palette` icon plus `Palette nodes`, `outline` at rest and `secondary` while pressed, with an `aria-pressed` state — draws them back, and only appears when the document holds a palette. Tree layout and cleanup skip palette nodes either way: their grid is the palette's own.

### Grid Chip (app, Grid View)
- **Form:** a 36px row chip in a 48px row, `rounded-lg bg-workspace` with `1px --border` and `px-2`.
- **Contents:** a `size-5 rounded-md` type tile, the name at 12px (mono for an alias, structural ancestors muted before the current name), a swatch for a color token or for a variant's leading role, a literal's value in DM Mono 10px muted, and a `GripVertical` grip. Selection rings the chip; a dragged chip takes the type border.
- **Theme:** a chip has room for one swatch, so the grid previews one theme — the header's `Preview theme` switch, which only exists in this view. The canvas needs no switch: it draws every theme at once.
- **Header:** a 44px row of Inter 500 12px column labels, each with a `rounded-full bg-muted` count pill at 10px, closed by a `border-b --border` rule that scrolls in step with the grid.

### Inputs
- **Marketing email field:** pill (`999px`), `#0a0f1e` fill, `1px #2a3454` border, `14px 22px` padding, 15px Inter, `width: min(340px, 100%)`. Focus swaps the border to Signal Cyan *and* keeps the surface's global focus ring (`2px #66ffff`, 3px offset, 4px radius) — the outline is never removed — and the caret is Signal Cyan too. Placeholder in `#7c86a0`.
- **App inputs:** `--input` fill, `1px --input-border`, `rounded-lg`; focus uses the standard `ring-3 ring-ring/50`.

### Docks
- **App dock:** two bottom-centred cards, 8px apart, both `rounded-3xl` on
  `1px --border` and `shadow-lg`. The bar is translucent (`bg-background/90` + `backdrop-blur-md`) with `p-2`,
  holding 48px controls whose glyphs are 24px at `stroke-width: 1.5`: one size
  and one weight across the whole dock, a step above the app's 16px icons.
  Controls are `rounded-xl` and `text-muted-foreground` at rest,
  `border-border bg-secondary` while their menu is open. The menu above it is
  the same card in opaque `bg-card` with `p-6` (it holds text, so the plan must
  not show through the labels), sized to the page it shows: switching pages
  morphs its width and height over 300ms on `--ease-spring`, so the card springs
  between one page's size and the next instead of snapping. The menu follows the
  bar in the DOM and is positioned above it, so Tab reaches it forwards from the
  button that opens it. Neither card ever moves.
- **Menu rows:** one bordered pill per destination — `rounded-full`,
  `1px --border`, `px-4 py-2.5`, a 28px two-tone glyph, a 14px/500 label over a
  12px description, and one trailing mark: a check for the current view, a
  chevron for a level deeper, an `On`/`Off` badge for a switch. Below
  768px the description drops out and the row stands on its label alone.
- **The two-tone glyph:** a row's mark is its own artwork filled at 20% behind
  its outline — one glyph in two registers, not a second icon family. A glyph
  drawn as open lines has nothing to fill and stays a single tone, and the
  current row's glyph is the one that takes `--primary`.
- **The dock's IA:** the bar holds the menu, the tools that edit the document
  (Add, Layout — desktop only), and the account menu at its far end, which holds
  who you are and Sign out; the menu button wears the current view's name, so the
  dock always says where you are. The menu is one launcher: a pinned search field
  over two columns — the five views (Canvas, Grid View, Palettes, System health, the
  AI advisor), and the workspace's rows (auto-save, save, share, Import CSS on a
  desktop, all projects), or the guest prompt when nobody is signed in — with the
  app's own doors (Support & feedback, Settings) taking a row across both columns,
  subgridded to those same tracks so its rows line up under the columns above.
  Settings opens its dialog rather than repeating the dialog's section list. The
  card holds the shown page's size while the menu is open, so filtering never
  resizes it under the pointer.
  Search filters every column by label and description, and says so when nothing
  matches. `⌘K` opens the launcher with the caret in its search, Tab stays
  inside the open menu, and Escape puts focus back on the menu button. The open
  project's name is the app header's title, renamed in place.
- **The views:** Canvas, Grid View, Palettes, System health, and the AI advisor are
  the five top-level surfaces; each fills the work area beside the properties
  panel, and system health and the advisor are views rather than a panel and a
  dialog. Editing is locked in the header, so the menu does not repeat it.
- **The current row:** the view you are in carries a filled `--primary` circle
  around the check, with the row's label in `--primary` on a `--primary/5` fill
  inside a `--primary/40` border. In the light theme `--primary` is near-black,
  so there the checkmark, not the colour, is what reads first.
- **Marketing dock:** one pill at the hero's bottom centre — `#0c1120` fill, `1px #232b42`, `10px 12px 10px 24px`, `gap: 16px`, holding a mono hint ("Free · open sign-up"), the cyan primary action, the ghost guest action, a 1×20px separator, and the "macOS — coming soon" hint. It centres with `translate: -50% 0` rather than `transform`, because its `lp-rise` entrance animates `transform`. Below 1150px it becomes a static centred wrapped block (`12px 16px` padding, 22px radius, 8px row gap) with the separator hidden.

### Navigation
- **Marketing top bar:** brand mark + "Component Canvas" in DM Mono 12px/0.14em uppercase left, a mono sign-in or "Open app →" link right, absolutely positioned over the map at `26px 40px`. Links inherit colour, gain underline at 4px offset on hover. No border, no background — the map is behind it.
- **Footer:** three-part flex row on a `--lp-line` rule: brand, the honesty line ("Modeled on Figma's structure — no plugin, no sync"), and mono links (Roadmap, Privacy, sign in/start free).

### Labels and Hints
- `.lp-mono` is the single label primitive: DM Mono 12px, 0.14em tracking, uppercase, in `--lp-ink-faint` unless it names something active. The 11px dock-hint and footer cut is the only smaller size.
- **Stage label:** a `--lp-panel` pill (`7px 12px`, `1px #232b42`, `--lp-ink-dim`, `999px`) that sits **above** the stage well, right-aligned, in flow inside `.lp-stage-wrap` (`margin: 0 2px 10px`) — never an overlay on the drawing. The pill carries the stage's name: `Canvas`, `Grid View`, `Token trace`, `Share link`. It renders at every width, phones included, and it stays put while the drawing beneath it assembles.
- **Hero note:** the hero states what it shows rather than apologising for it — `The plan every new file opens with`, DM Mono in `--lp-ink-faint` at `left: 40px, bottom: 108px`, clear of the dock's `bottom: 34px` and its height. Below 1150px it joins the column in flow, centred under the canvas block.
- **Grid-view column headers:** `Mixed` in Inter 500 12px `#F2F6FC` over each hierarchy column, its count in a `#232B42` pill, the row closed by a full-width `#1D2540` hairline. The chips carry the type themselves — the icon tile in the type colour; no kind label in the diagram.

## Do's and Don'ts

### Do:
- **Do** keep the five component-type colours loaded with meaning — a node's colour is its type, in the app and in every marketing diagram.
- **Do** give the marketing surface its own dark ground (`#05070F` + dot grid) and let the app keep its light/dark token themes; the two never leak into each other.
- **Do** use `--ease-spring` (`cubic-bezier(0.34, 1.4, 0.64, 1)`) for surfaces that grow, slide or reseat, and the exponential `cubic-bezier(0.16, 1, 0.3, 1)` for entrances.
- **Do** set display type through `--app-font-display` on a surface wrapper; Boldonse in marketing, Unbounded in `.app-shell`.
- **Do** keep DM Mono for values and metadata, usually uppercase at 0.14em tracking or wider; a node's kind is Inter in its type colour, not mono.
- **Do** mount the app's own card for any diagram that shows nodes on a canvas — `ReactFlow`, `ComponentNode`, the app's edges, the document's own arrangement — and draw only the one surface that is a re-sorting rather than a canvas: the Grid View's chips.
- **Do** give a live stage the app's real data: the sample structure (`createStarterDocument`) where the copy is about the sample, the app's connection colours (`getEdgeColor`), and the palette's own cell values where a swatch is drawn.
- **Do** resolve diagram edges with the app's own `getEdgeColor` rule: main↔variant violet (main's fill), anything touching a token gold (token's fill), everything else `#9BA7BD` at 0.5. One palette, two surfaces.
- **Do** keep every Boldonse block at leading **1.55** — hero, section openers, closing headline, chapter titles, ledger rows. One value, no ladder: the face's ink band runs to ~1.51em and needs the room.
- **Do** say what each demonstration is: a chapter stage carries its stage pill, and the hero carries `The plan every new file opens with`, because it is the real starter document. Describe the product the way the footer and page meta do: modeled on Figma's structure, replicates into Figma or code, no plugin, no sync.
- **Do** carry the reduced-motion path with any new animation: everything collapses to `0.01ms` with a single iteration, and elements land in their final position.
- **Do** let a surface be lighter and hairline-edged to read as raised in the marketing world, and reserve real shadows for app layers that float over the canvas.

### Don't:
- **Don't** use Main Violet, Variant Cyan, Sub Green, Token Gold or Instance Apricot as decorative accents, chart colours, or hover fills.
- **Don't** add gradients, glows, gradient text, glassmorphism, or `backdrop-filter` to the marketing surface — the app dock is the only blurred surface in the product.
- **Don't** put an eyebrow or kicker label above a headline, and don't build hero-metric rows or stat strips; the hero opens on the headline itself.
- **Don't** box sections in cards: marketing structure is 1px `--lp-line` rules and hairlines, never a stack of separated tiles.
- **Don't** imply a Figma plugin, sync, file import, or a downloadable macOS app. The desktop app is "coming soon" wherever it appears. A roadmap may name an integration as future work only when it states in the same row that it is not available today.
- **Don't** use two families for one job or fabricate a weight Boldonse doesn't have — no faux-bold display type, no display face set inline in a component, and no display leading tighter than 1.55.
- **Don't** centre or offset an element with `transform` when an entrance animation owns `transform` — a `both` fill overwrites it. Centre with the `translate` property, the way the hero dock does. The same trap applies to an SVG group placed by a `transform` attribute: animate `scale` and `opacity` there, never `transform`, or the entrance replaces the placement and stacks every shape on the origin.
- **Don't** invent a diagram vocabulary of your own: no dot-and-label chip, no kind dot, no arrowhead, no separate edge palette. A diagram that shows a node shows the app's node, and an edge is coloured by what it connects.
- **Don't** invent proof: no testimonials, usage metrics, customer names, or press — none exist, so none may be shown.
- **Don't** use Signal Cyan as a surface fill or a label colour outside live states; action, focus, selection (including the palette crop's ringed cells), the share card's confirmation and the advisor's live marks only.
