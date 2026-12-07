<!-- content-guide:schema 1 -->
# Content

How Component Canvas sounds, and what it calls things. Read this before writing or changing anything a person reads: buttons, labels, forms, errors, empty states, onboarding, the landing page, docs, emails, and legal.

Copy lives inline in `src/pages/` and `src/components/` (JSX strings, not a locale file). Product facts live in `PRODUCT.md`, visual language in `DESIGN.md`, design context in `.impeccable.md` — this file does not restate them.

## Voice

A colleague who has already mapped the system and is showing you the map: plain, specific, and unimpressed by its own cleverness. The diagram is the subject of most sentences; the tool rarely is.

Component Canvas is one independent maker's product, not a company's, and it should read that way. The product is technical; the reader is a product UX designer who can read a token chain without living in code. Approachable, never dumbed down: warmth comes from speaking plainly (contractions, short sentences, a maker's opinions), not from decoration.

| Trait | What it means when writing | Sounds like | Never sounds like |
| --- | --- | --- | --- |
| **Precise** | Name the object, then say what happens to it. | "Each role maps to a color token; prefer a semantic alias over a literal." (`src/components/PropertiesPanel.tsx`) | "Powerful token management!" |
| **Unhurried** | No exclamation marks, no urgency, no celebration of routine actions. | "Account deleted" / "Your account and its projects are gone." (`src/components/ComponentLibraryPlanner.tsx`) | "Uh oh! That wasn't supposed to happen 😬" |
| **Opinionated** | The tool has a view on structure — main component → variant, segment → alias — and states it. | "Values live on the leaves beneath this segment." (`src/components/PropertiesPanel.tsx`) | "There are many ways to think about tokens." |
| **Human** | One maker's voice: contractions where speech would use them, no committee hedging, no corporate "we". | "There's a lot to explore." (`src/pages/Roadmap.tsx`) | "We're excited to announce our latest capability." |

This is a **tool**, not a companion. It explains a structure the designer is deciding on, then gets out of the way. Personality belongs in headlines and in marketing prose; it is banned in errors, destructive confirmations, auth, and anything touching data loss.

## Tone by surface

Voice is fixed; temperature is not.

| Surface | Register | Example from this repo |
| --- | --- | --- |
| Landing and marketing | Concrete and confident. Short declaratives that name a design-system problem. A full stop in a headline is allowed here and nowhere else. | `src/components/landing/Hero.tsx`, `src/components/landing/Closing.tsx` |
| Docs and roadmap | Answer first, then the detail. Sentence-case headings; literal names for the views. | `src/pages/Docs.tsx`, `src/pages/Roadmap.tsx` |
| App labels, buttons, menus | Plain and imperative. Verb + object. Two or three words. | `src/components/ProjectBrowser.tsx` |
| Empty and loading states | What this place is, then one action. `Loading projects…` is the register. | `src/components/ProjectBrowser.tsx` |
| Errors and validation | What happened, then what to do. Own it; never blame the user or joke about the mistake. | "Couldn't apply fix" / `ComponentLibraryPlanner.tsx` |
| Destructive confirmation | Literal. Name the object, then the consequence, then the verb on the button. | `src/components/AccountSettingsSection.tsx` (account deletion) |
| Success and undo | Past tense, brief, no celebration. | "Fix applied", "Palette added" |
| Sharing | State the access level, not the mood. | `src/components/NodeDock.tsx` |
| Auth and guest mode | What happens to their work, before they commit. | `src/pages/Auth.tsx` |
| Legal and privacy | Plain-language summary above the formal text; system voice throughout, no "we" and no "I". | `src/pages/Privacy.tsx` |

## Naming and terminology

The product's objects have one name each. Everything else is a bug.

| Concept | Call it | Never call it | Notes |
| --- | --- | --- | --- |
| The saved unit | `project` | file, document, board | A project holds one plan, its palettes, and its version history. "File" is not a concept in this product. |
| The example a new project opens with | `sample structure` | starter plan, template, demo data | Lowercase, and not a named feature — it is an example to edit or clear. Code keeps `createStarterDocument` / `STARTER_*` as identifiers. |
| The node editor | `Canvas` | board, graph, diagram editor | Capitalized as a view name; "the canvas" in prose. |
| The hierarchy grid | `Grid View` | structured map, table, list view | Capitalized as a view name; "the grid" in prose. Renamed from "Structured Map" 2026-12-06. |
| A node in the plan | component, variant, sub-component, design token, instance, group | node type, shape | Singular in prose; counts read "3 tokens". |
| One thing on the canvas | `node` | leaf, leaves, box | The canvas is a node graph and designers know the word. The last node in a chain is its `end node`. Decided 2026-12-02; code keeps `leaf` node types (`UntangleCanvas.tsx`) as identifiers. |
| The line joining two nodes | `connection` | edge, link | *Edge* is React Flow's word, not the reader's. "connection line" when the drawn stroke itself is meant; the boundary between table columns is a divider. The affordances already comply ("Delete connection", "This connection no longer exists."). Code keeps `Edge` / `edges` / `SimpleDeleteEdge` as identifiers. |
| A color value | `token` | value, variable, var, CSS var | A token is a literal or a semantic token. |
| A raw token | `literal` | raw token, hard value, hex directly | |
| A chained token | `semantic token` | alias token, variable, reference | The chain reads `brand.primary.foreground`; call the chain an *alias*. |
| A variant's color slot | `color role` | property, slot, token name | Background, foreground, border are the built-in roles; a custom role is still a role. |
| Light/dark | `theme` | mode, scheme, appearance | |
| The Grid View's theme control | `theme filter` | preview, theme switch, theme toggle | A chip has room for one swatch, so the grid filters its swatches to one theme at a time and color relationships stay readable. Renamed from "Preview theme" 2026-12-06 (nothing previews; the control filters). |
| A hue's row set | `palette` | color system, ramp set | "A hue has shades 50–950." |
| The built-in checks | `System health` (the feature), `finding` (one result) | review, Token health, lint, audit report, errors | A finding is what System health reports; it is not an error the user made. The panel label is `System health`; renamed from "Review" 2026-12-07, itself renamed from "Token health" 2026-12-02 (the checks widened past tokens, so the old name went stale). Code keeps `TokenHealth` / `tokenAudit` / the `review` view mode as identifiers. |
| The assistant | `AI advisor` | copilot, assistant, bot, chat | Requires sign-in; 20 questions a day. |
| Sharing | `share link` | public link, invite link | Read-only; anyone with the link can view. |
| Unsaved use | `guest mode` | anonymous mode, demo mode, trial | Guests are not saved; say so where they enter. |
| Entering without an account | `See it live` | Explore as guest, Try the demo, free trial | Both landing CTAs use it. `guest mode` names the state; "See it live" is the action that enters it. |
| Returning with an account (the `/app` CTA) | `Start planning` | Open app, Open the map, Dashboard | Names the work, not the destination: `/app` opens the project browser, so destination labels overpromise. Decided 2026-12-02; arrows follow the surface (hero pill and CTAs carry ` →`, footer and roadmap buttons do not). |

- **Product name:** `Component Canvas`, two words, both capitalized, no article ("Open Component Canvas", not "the Component Canvas"). Never `CC` or `ComponentCanvas` in copy. The lowercase identifier in code, URLs, and metadata can stay as it is.
- **View names are capitalized as labels, not as sentence starts:** "Open the Grid View", then "the grid" for the rest of the paragraph.
- **Component-type labels** render in sentence case — `Main component`, `Variant`, `Sub component`, `Design token`, `Instance`, `Group` — from `src/lib/componentTypes.ts`, mirrored by `PropertiesPanel.tsx` (options) and `tokenLayout.ts` (plural column headers). Keep the three in sync.
- **Sign-up CTA:** `Start free` on every marketing surface — hero, closing, footer, roadmap — because sign-up is open and free (`PRODUCT.md`). In-app, the action is `Create an account` (`AiReviewChat.tsx`). Keep both distinct from `See it live`, which enters guest mode.

## Mechanics

- **Person.** Second person for the designer's things ("your plan", "your tokens"). Third person for the system's work ("the project", "the system health checks"). No corporate "we": one person makes Component Canvas, so "we" is a costume. Where a human speaks (a roadmap aside, a docs note, a contact line), "I" and "my" are right. Legal copy takes no side at all: neither "we" nor "I", always the system ("What the app collects", "the account will be removed"). The app's own actions stay system-voiced: "Saved automatically".
- **Contractions.** Freely, wherever speech would use one: "Couldn't", "it's", "doesn't". Avoiding them is a main source of sterile copy. Two exceptions keep the full form: legal text, and destructive or irreversible copy, where precision is the point ("cannot be undone", never "can't").
- **Capitalization.** Sentence case for headings, buttons, labels, toasts, and section titles. Product-surface names keep their capital wherever they appear as names — Canvas, Grid View, Palettes, AI advisor — and drop it when used generically ("the canvas pans").
- **Terminal punctuation.** None on buttons, labels, headings, tooltips, or single-sentence toasts. A period once a message runs to two sentences.
- **Dashes.** Em dashes sparingly: they have become a tell for machine-written copy. A comma, colon, parentheses, or a new sentence does the same job; puncturing a sentence is a last resort, never in a title, never two in one line. A hyphen only inside compound words, and never " - " as a separator: document titles use a colon ("Component Canvas: Design Systems That Scale"). A lone `—` standing in for an empty value (`AiReviewChat.tsx`, `GridView.tsx`) is a display glyph, not punctuation: it stays.
- **Exclamation marks.** None. Not one, including success states.
- **The arrow ` → `** marks navigation on a CTA ("Start planning →") and hierarchy inside the plan ("Button → Primary Button"). Never as a substitute for a verb.
- **Ellipsis.** The single character `…`, only for work in progress ("Loading projects…").
- **Quotes.** Curly quotes around anything the user typed or searched — “Button”, not "Button".
- **Numbers.** Numerals for counts and limits ("20 advisor questions a day", "3 tokens"); words only in running prose ("one map").
- **Units.** Lowercase `px` after a space ("8 px"); en dash for ranges ("50–950").
- **Emphasis.** Bold for the name of a control or view on first mention in docs; links name their destination, never "here".
- **Code formatting.** Identifiers, token paths, and literal values are set in code: `Button`, `brand.primary.foreground`, `#4f46e5`.

## Microcopy patterns

- **Buttons** — verb + object, and the verb survives without context: "New project", "Apply fix", "Start planning →". Never "OK", "Submit", "Yes".
- **Links** — "Roadmap", "View the plan", "Documentation". Never "click here" or a bare "learn more".
- **Form labels** — a noun above the field; the placeholder shows an example, never the label. `aria-label="Project name"` on the input, visible label where the design allows.
- **Helper text** — prevents the mistake: "Each role maps to a color token; prefer a semantic alias over a literal." (`PropertiesPanel.tsx`).
- **Empty states** — what this is, then one action: "No projects yet" → "Create your first project" (`ProjectBrowser.tsx`). Searching with no hits is distinct from having nothing: "No projects match “…”" with a way to clear the search.
- **Errors** — outcome first, then the next step. Title states the failure without a generic "Error": "Couldn't apply fix", not "Error" + "Failed to apply fix". No exception text, stack traces, or bare codes as the primary message.
- **Destructive confirmation** — object in the title, consequence in the body, destructive verb on the button: "Delete account" / "This removes your account, your projects, and every saved version of them. It cannot be undone." (`AccountSettingsSection.tsx`). Destructive copy uses the full form — "cannot", not "can't" — and makes no promises it cannot keep.
- **Success toasts** — title is the past-tense outcome ("Account deleted", "Fix applied", "Palette added"); the description carries the why or the next step, not a repeat of the title.
- **Loading** — present tense, only when it can take a while: "Loading projects…".
- **Tooltips and `title`s** — add what the visible label cannot say; never restate it.
- **Accessibility names** — verb + object for controls ("Toggle editing lock", "Search projects", "Send question"), hidden decoration marked `aria-hidden` (the brand mark in `Hero.tsx`), and `alt=""` for anything the surrounding text already says.

## Claims and availability

- **Ships today** — the web app, Canvas, Grid View, palettes, literals and semantic tokens, themes, CSS token import, System health, share links, version history and undo, the AI advisor, guest mode. Copy may claim any of these without qualification.
- **Coming soon** — the macOS desktop app. It may be named as coming soon, never as a download, never with a "Download" or "Get the app" button, and never in a CTA. Its real early-access path — running it from the GitHub repository — may be stated plainly, tempered as `Roadmap.tsx` tempers it: "requires setup", "Not a public download yet". Loose dates are allowed where they are framed as expectations: `src/pages/Roadmap.tsx` may say "expected in Dec 2026", and revises the expectation when it slips. Other surfaces keep "coming soon".
- **Not available** — any Figma integration, plugin, sync, or file import. The claim is structural fidelity: "modeled on Figma's structure" (footer, `Closing.tsx`), never "works with Figma". Where a reader would assume connectivity, say plainly that there is none. The roadmap may name integration as future work only where that surface states plainly it is not available today (`PRODUCT.md`; `Roadmap.tsx` and the Docs lede are written to this).
- **Limits** — the AI advisor gives each account 20 questions a day and requires sign-in; guest mode does not save. Quote these figures as they are; if a limit changes, it changes in the product, then in this list.

## Instead of / write

| Instead of | Write | Why |
| --- | --- | --- |
| utilize, leverage | use | Plain words for plain work. |
| seamlessly, powerfully, easily | (cut) | Claims, not information. |
| Oops, Uh oh, Whoops | (state the problem) | The user's mistake is not a joke. |
| Error | the outcome: "Couldn't save", "Try again" | "Error" says only that something is wrong. |
| Please retry | Try again | No courtesies where a verb will do. |
| the right panel | the properties panel | Name the thing, not its position. |
| file | project | See *Naming*. |
| Click here | View the roadmap | Link text names the destination. |
| Project shared! | Share link copied | No exclamation; state what happened. |

## Accessibility and inclusion

- Plain language: one idea per sentence; aim for under 25 words where the thought allows. Explain a design-system term the first time it appears in a surface outside the app.
- Name the thing, never the position or the colour: "in the properties panel", not "on the right"; "the flagged token", not "the red one".
- Neutral defaults: "they"/"their" for a person whose gender is unknown; no ableist or violent idioms ("sanity check", "blind spot", "dummy value") in user copy.
- No string depends on an icon or colour to make sense on its own.
- Every input keeps a visible label when the placeholder scrolls away; every icon-only control has an `aria-label` that says what it does.
- Don't build sentences from concatenated fragments — the structure "X → Y" may need reordering in translation.

## Worked examples

**Before:** `Project shared!` · **After:** `Share link copied` / "Anyone with the link can view this project." — *no exclamation; the title states the outcome.*

**Before:** toast title `Error` + description `Failed to create share link` · **After:** `Couldn't create the share link` + "Try again, or check your connection." — *outcome first, then the next step.*

**Before:** "Spin up a new file and meet the starter plan" (`Closing.tsx`) · **After:** "Spin up a new project and meet its sample structure" — *the saved unit is a project, and "starter plan" reads like a billing tier.*

**Before:** `Main Component`, `Sub Component`, `Design Token` (labels) · **After:** `Main component`, `Sub component`, `Design token` — *sentence case; applied in `componentTypes.ts`, `PropertiesPanel.tsx`, `tokenLayout.ts`.*

**Before:** `Component Canvas - Design Systems That Scale` (`index.html`) · **After:** `Component Canvas: Design Systems That Scale` — *a colon settles it; the em dash is not the replacement for " - ".*

**Before:** "...they resolve into — your whole system on one map." (`Hero.tsx`) · **After:** "...they resolve into. Your whole system on one map." — *the break was a new sentence all along; fixed 2026-12-02.*

**Before:** "When you create an account we store your email address" / "contact us and we will remove their account" (`Privacy.tsx`) · **After:** "When you create an account, Component Canvas stores your email address" / "raise it through the contact channels below and the account will be removed" — *legal copy names the system; no company to impersonate, no persona to maintain.*

**Before:** "Values live on the leaves beneath this segment" / "Node fields and edges only" · **After:** "Values live on the nodes beneath this segment" / "Node fields and connections only" — *the canvas is a node graph: `node` and `connection` are the reader's words, `leaf` and `edge` are React Flow's. Fixed 2026-12-02.*

### Known drift to fix

Copy that contradicts the rules above. Fix in whichever change touches it next; batch-rewrite only on the owner's call (the 2026-12-02 pass was one). Nothing outstanding. The 2026-12-02 batch pass rewrote the whole ledger:

- The 14 generic `Error` toasts, five "… successfully" titles, and two "Please try again." descriptions in `useProjectPersistence.tsx`, `NodeDock.tsx`, and `theme-provider.tsx`. Titles are outcome-first ("Couldn't create the share link"), success titles are the outcome alone ("Project deleted", "Version saved"), and the share toasts now share one register ("Share link copied" / "Share link removed").
- `src/components/onboarding/steps.ts`: the sample structure by its real name, the guest step titled "This is guest mode", "Structured Map" capitalized where it names the view, and the Share control named Share.
- The remaining em-dash copy: bodies of `Docs.tsx`, `Roadmap.tsx`, `Auth.tsx`, and the named in-app strings (`SettingsDialog.tsx`, whose tour row also now says "project", not "file"; the `ComponentLibraryPlanner.tsx` banner; the `AiReviewChat.tsx` disclaimer).
- Both brand `aria-label`s aligned to "Component Canvas home", matching `Hero.tsx`.
- Account copy in system voice: the `AccountSettingsSection.tsx` email-row description (the "we" and the grammar slip are gone) and `src/lib/account.ts`. The delete-failure message keeps "migrations" for `account.test.ts` without leaking the function name; the pending-email notice keeps "once you open it".
- Node vocabulary: `leaf`/`leaves` and `edge` are gone from user copy (`Docs.tsx`, `Privacy.tsx`, the advisor disclosure in `AiReviewChat.tsx`, the review finding in `tokenAudit.ts`, the tour in `steps.ts`, and `PropertiesPanel.tsx`). `Privacy.tsx` now says "the app's server" where it said "edge function".

## Open questions

Nothing open at this review. The naming decisions — guest CTA ("See it live"), sentence-case type labels, loose expectation dates, `starter plan` → `sample structure`, the `/app` CTA (`Start planning`), and the canvas vocabulary (`node` / `end node` / `connection`) — are folded into the rules and tables above and applied through the copy, comments, tests, and repo docs. The roadmap's early-access line is a confirmed product fact, backed by `PRODUCT.md`. The privacy policy speaks as the system end to end: the owner chose system voice for legal (2026-12-02) and `Privacy.tsx` was converted to match.

## Changing this guide

Amend this file in the same change as the copy that exposed the gap: add the rule, fix the copy, update the date. Never fork a second voice document.

*Last reviewed: 2026-12-02 with the product owner — the first draft's open questions are now decisions, applied across copy, comments, tests, and repo docs. A same-day code audit verified every example and claim against `src/`, expanded the drift above, and changed no rule. The same day, the owner settled the `/app` CTA as `Start planning` (applied across nav, hero, closing, footer, and roadmap), confirmed the desktop early-access path (now backed in `PRODUCT.md`), and set the warmth direction: em dashes minimized, contractions freely, no corporate "we"; landing surfaces and `index.html` rewritten to match. Also the same day: legal voice settled as system voice (neither "we" nor "I"), `Privacy.tsx` converted. A second audit after the voice change found fresh drift in account copy (`AccountSettingsSection.tsx`, `src/lib/account.ts`), the tour (`SettingsDialog.tsx`), and two brand `aria-label`s, and closed two gaps: the empty-value `—` glyph is not punctuation, and the roadmap's future-work allowance for Figma integration now mirrors `PRODUCT.md`. Finally the same day, the owner called a batch rewrite of the ledger; every item above was fixed across the toasts, onboarding, docs, roadmap, auth, settings, and account copy, and the ledger is empty. The same day the owner settled the built-in checks' name — `Review`, since "Token health" would go stale as the checks widen past tokens — applied in the panel, toggle, tour, and advisor, and the guide's naming row now bans the old label. Also that day the owner chose people-facing canvas vocabulary: `node` and `end node`, never `leaf`; `connection`, never `edge` (React Flow's term) — applied across docs, privacy, the advisor disclosure, review findings, the tour, and the properties panel. Also 2026-12-07 the owner renamed the built-in checks from `Review` to `System health`, applied across the panel heading, view copy, dock, tour, docs page, and this guide; the naming row above bans the old labels, and code keeps the `review` view mode and the `TokenHealth` / `tokenAudit` identifiers.*
