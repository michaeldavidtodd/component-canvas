import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { buildShortcutCatalog } from '@/lib/shortcutCatalog';
import { getComponentColor } from '@/lib/componentTypes';
import { commandSymbol } from '@/lib/platform';
import '@/components/landing/landing.css';
import '@/components/landing/docs.css';
import { Sparkle, Sparkles } from 'lucide-react';

/**
 * The documentation page: a long-form guide for the app, on the same dark
 * ground as the privacy policy and the roadmap. Content sticks to what the
 * app does today — see README.md and PRODUCT.md for the behaviour it
 * describes. The section index scrolls instead of linking `#id`, because
 * HashRouter owns the URL hash.
 */

const SECTIONS: { id: string; label: string }[] = [
	{ id: 'first-steps', label: 'First steps' },
	{ id: 'views', label: 'The three views' },
	{ id: 'nodes', label: 'Node types & hierarchy' },
	{ id: 'tokens', label: 'Tokens & aliases' },
	{ id: 'themes', label: 'Color themes' },
	{ id: 'palettes', label: 'Palettes' },
	{ id: 'import', label: 'Importing CSS tokens' },
	{ id: 'advisor', label: 'System health & the advisor' },
	{ id: 'sharing', label: 'Sharing & version history' },
	{ id: 'shortcuts', label: 'Keyboard shortcuts' },
	{ id: 'account', label: 'Your account' },
];

/** The app's semantic per-type colors — these carry meaning, not decoration.
 *  Colors come from the shared palette via getComponentColor, so the legend
 *  cannot drift from what the canvas paints. */
const NODE_TYPES: { name: string; color: string; note: string }[] = [
	{ name: 'Main component', color: getComponentColor('main-component'), note: 'the root of a hierarchy' },
	{ name: 'Variant', color: getComponentColor('variant'), note: 'one option under a main component' },
	{ name: 'Sub component', color: getComponentColor('sub-component'), note: 'a component used inside another' },
	{ name: 'Token', color: getComponentColor('token'), note: 'a literal value or a name segment in an alias' },
	{ name: 'Instance', color: getComponentColor('instance'), note: 'a use of a component or variant' },
	{ name: 'Group', color: getComponentColor('group'), note: 'for organizational support' }
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
	return (
		<section className="lp-docs-section" aria-labelledby={`lp-docs-${id}`}>
			<h2 className="lp-docs-h2" id={`lp-docs-${id}`}>{title}</h2>
			{children}
		</section>
	);
}

/** Scrolls instead of navigating: under HashRouter a `#id` href would change the route. */
function TocLink({ id, label, active }: { id: string; label: string; active: boolean }) {
	const scrollToSection = () =>
		document.getElementById(`lp-docs-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	return (
		<button type="button" aria-current={active ? 'true' : undefined} onClick={scrollToSection}>
			{label}
		</button>
	);
}

/** An in-prose cross-reference to another section, scrolling for the same reason. */
function Ref({ id, children }: { id: string; children: React.ReactNode }) {
	const scrollToSection = () =>
		document.getElementById(`lp-docs-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	return <button type="button" className="lp-docs-ref" onClick={scrollToSection}>{children}</button>;
}

const Kbd = ({ children }: { children: React.ReactNode }) => (
	<kbd className="lp-docs-kbd">{children}</kbd>
);

export default function Docs() {
	const { user, isAnonymous } = useAuth();
	const signedIn = !!user && !isAnonymous;
	const cmd = commandSymbol();
	// The section whose heading has passed the top reading line; the index marks it.
	// Opens on the first section — the page starts at its top.
	const [activeId, setActiveId] = useState(SECTIONS[0].id);

	useEffect(() => {
		const prevTitle = document.title;
		document.title = 'Component Canvas: Docs';
		return () => { document.title = prevTitle; };
	}, []);

	useEffect(() => {
		const heads = SECTIONS
			.map((section) => document.getElementById(`lp-docs-${section.id}`))
			.filter((el): el is HTMLElement => el !== null);
		if (heads.length === 0) return;

		const apply = () => {
			let current = heads[0];
			for (const head of heads) {
				if (head.getBoundingClientRect().top <= 96) current = head;
				else break;
			}
			// The last section can sit below the reading line without the page
			// having more to scroll; at the bottom it has won the page.
			if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
				current = heads[heads.length - 1];
			}
			const nextId = current.id.slice('lp-docs-'.length);
			setActiveId((prev) => (prev === nextId ? prev : nextId));
		};

		apply();
		window.addEventListener('scroll', apply, { passive: true });
		window.addEventListener('resize', apply);
		return () => {
			window.removeEventListener('scroll', apply);
			window.removeEventListener('resize', apply);
		};
	}, []);

	return (
		<div className="lp-docs dark">
			<header className="lp-docs-top">
				<Link className="lp-brand" to="/" aria-label="Component Canvas home">
					<span className="lp-mark" aria-hidden="true"><i /><i /><i /><i /></span>
					<span className="lp-mono" style={{ color: 'var(--lp-ink)' }}>Component Canvas</span>
				</Link>
				<Link className="lp-mono" to="/" data-textlink>← Back to home</Link>
			</header>

			<main className="lp-docs-shell">
				<nav className="lp-docs-toc max-lg:hidden!" aria-label="On this page">
					<span className="lp-docs-toc-kicker">On this page</span>
					{SECTIONS.map((section) => (
						<TocLink key={section.id} id={section.id} label={section.label} active={activeId === section.id} />
					))}
				</nav>

				<article className="lp-docs-doc">
					<span className="lp-docs-kicker">Guide</span>
					<h1 className="lp-docs-title">Documentation</h1>

					<p className="lp-docs-lede">
						Component Canvas is a planning tool for design-system architecture. Map components, variants, tokens, and palettes as one diagram, catch structural problems while they are still cheap, and share the plan with your team. It's <strong>modeled on Figma's component structure</strong>: main components with variants, segment chains for tokens, so a plan transfers cleanly. It's not connected to Figma, but <Link to="/roadmap">a Figma integration is on the roadmap</Link>.
					</p>

					<Section id="first-steps" title="First steps">
						<p className="lp-docs-p">
							A new project opens with a <strong>sample structure</strong> you can edit or clear: a{' '} <code>Button</code> → <code>Primary Button</code> → <code>Button Icon</code> hierarchy beside{' '} its token chain, <code>brand</code> → <code>primary</code> → <code>foreground</code> |{' '} <code>background</code>, whose end nodes map to indigo swatches from the palette. It is a working example of every idea below. Follow it, then replace it with your own system.
						</p>
						<p className="lp-docs-p">
							The <strong>dock</strong> (the floating panel, Figma-style) is where the actions live: add nodes, switch views, import CSS, lock editing, open settings, browse projects, and open version history.
						</p>
						<p className="lp-docs-p">
							You can work as a <strong>guest</strong> with no account; that work lives only in your browser tab and closing the tab discards it. An account is <strong>free</strong> and saves your projects with a version history of each.
						</p>
					</Section>

					<Section id="views" title="The three views">
						<p className="lp-docs-p">
							Switch views from the <strong>Menu</strong> in the dock. All three read and edit the same project, but focus on different segments.
						</p>
						<h3 className="lp-docs-h3">Canvas</h3>
						<p className="lp-docs-p">
							The free-form editor. Place nodes, connect them, and see the whole system at once. The canvas shows every color theme together: each variant role carries one swatch per theme, and each semantic token lists what its alias resolves to in each. Use layout settings to control how node maps are organized. <code>Optimize layout</code> re-arranges the whole map into a tidy hierarchy and can be applied automatically as the map grows -or- at as you go with a shortcut key.
						</p>
						<h3 className="lp-docs-h3">Grid View</h3>
						<p className="lp-docs-p">
							A table-like grid where <strong>columns are hierarchy levels</strong>: main component →{' '} variant, or <code>brand</code> → <code>primary</code> → <code>foreground</code>. Each row is one chain, from the root down to its end node. The header toggles filter which node types are visible. Drag the divider between column headers to resize a column (double-click the divider to reset it), and drag the grip at the end of a chip to re-order rows within its sibling group, or focus the handle and use the arrow keys. Because one chip has room for one swatch, the <strong>theme filter</strong> in the header limits the grid to one theme's swatches, so their color relationships stay easy to see. The filter changes the color theme used within the grid, not the app's own interface.
						</p>
						<h3 className="lp-docs-h3">Palettes</h3>
						<p className="lp-docs-p">
							Color palettes are displayed in their own grid view: see <Ref id="palettes">Palettes</Ref> below. On the canvas, the <strong>Palette nodes</strong> toggle draws palette swatches when you want to see where they sit among your tokens. Off by default to prioritize performance.
						</p>
						<h3 className="lp-docs-h3">Lock editing</h3>
						<p className="lp-docs-p">
							The dock menu's <strong>Project</strong> column also holds <strong>Lock editing</strong>, which freezes changes by hand in all views.
						</p>
					</Section>

					<Section id="nodes" title="Node types & hierarchy">
						<p className="lp-docs-p">
							Six color-coded node types provide the primary building blocks of Component Canvas:
						</p>
						<ul className="lp-docs-legend">
							{NODE_TYPES.map((type) => (
								<li key={type.name}>
									<span className="lp-docs-dot" style={{ background: type.color }} aria-hidden="true" />
									<span><strong>{type.name}</strong>: {type.note}</span>
								</li>
							))}
						</ul>
						<p className="lp-docs-p">
							Connections build hierarchy: a main component owns its variants; variants use sub components; instances mark where a component or variant is actually used. A variant's color roles ( <strong>background, foreground, border</strong>, and any custom role) are set by connecting that role to a color token. Every token that resolves to a color is assignable, semantic aliases included.
						</p>
					</Section>

					<Section id="tokens" title="Tokens & aliases">
						<h3 className="lp-docs-h3">Two kinds of token</h3>
						<p className="lp-docs-p">
							A <strong>literal</strong> holds a raw value: a hex color, a size. A <strong>semantic</strong> token{' '} holds one name segment. Semantic tokens chain by connection into an alias:{' '} <code>brand</code> → <code>primary</code> → <code>foreground</code> reads as{' '} <code>brand.primary.foreground</code>.
						</p>
						<p className="lp-docs-p">
							Only the <strong>last segment in a branch</strong> carries values, and it maps that alias to one literal per theme. A component role that points at the alias follows light and dark without a second mapping: re-point the alias and every role that reads it moves together.
						</p>
						<h3 className="lp-docs-h3">Validation</h3>
						<p className="lp-docs-p">
							Saved values are checked against their format, and a warning icon marks one that isn't valid. System health also nudges a role that points straight at a literal toward the alias that should own it; see <Ref id="advisor">System health &amp; the advisor</Ref> below.
						</p>
					</Section>

					<Section id="themes" title="Color themes">
						<p className="lp-docs-p">
							Color is planned <strong>per theme</strong>. Light and dark are built in with additional custom themes coming later. A theme without its own literal follows the default theme; a variant's roles are grouped by theme, and a theme keeps following the default theme's token until it sets its own.
						</p>
						<p className="lp-docs-p">
							The canvas draws every theme at once; the Grid View shows one at a time with its theme filter. A theme value that dangles, or sits on a branch segment instead of an end node, is flagged; see <Ref id="advisor">System health &amp; the advisor</Ref> below.
						</p>
						<p className="lp-docs-p">
							These are themes of your <em>project</em>. The theme of the <em>app's own interface</em> (light, dark, or system) is separate and lives in Settings → Color theme.
						</p>
					</Section>

					<Section id="palettes" title="Palettes">
						<p className="lp-docs-p">
							A palette is a grid: one <strong>hue</strong> per row, one <strong>shade</strong> per column, one color <strong>token</strong> per cell. Every new project carries Tailwind's default palette (26 hues × 11 shades, <code>50</code>–<code>950</code>) beside the sample structure.
						</p>
						<ul className="lp-docs-list">
							<li><strong>Add hue</strong> and <strong>Add shade</strong> extend the grid.</li> <li>Remove a hue, a shade, or the whole palette in one step.</li> <li>Select a swatch to edit its value with the same color fields every token uses: the same validation and system health apply unchanged.</li>
						</ul>
						<p className="lp-docs-p">
							Because tokens map their aliases to literals, editing a palette swatch moves every role that points at the alias: a rebrand of <code>indigo</code> is one edit.
						</p>
					</Section>

					<Section id="import" title="Importing CSS tokens">
						<p className="lp-docs-p">
							Bring tokens in from an existing codebase with <strong>Import CSS</strong> in the dock: paste CSS custom properties or upload the file. A parsed table lists each token's type, scope, and light/dark value for you to review; committing the import adds it to the plan as <strong>one undoable step</strong>. A Tailwind v4 theme is detected and merged.
						</p>
					</Section>

					<Section id="advisor" title="System health & the advisor">
						<h3 className="lp-docs-h3">System health</h3>
						<p className="lp-docs-p">
							Component Canvas checks the plan as you build: saved values invalid for their format, roles bound straight to a literal instead of an alias, and theme values that dangle or sit on a branch segment are all called out, so structural problems surface while they are still cheap.
						</p>
						<h3 className="lp-docs-h3">The AI advisor</h3>
						<p className="lp-docs-p">
							The advisor answers questions about your design system. Open it with <code>{cmd}K</code> or select the <Sparkles className="inline size-4 text-foreground" /> icon. A free account is required, but each gets <strong>20 questions a day</strong>, resetting at midnight UTC.
						</p>
						<div className="lp-docs-note">
							Only a whitelisted projection of the document leaves your browser: node ids, types, labels, descriptions, token values, and connections. Layout and presentation never leave. The advisor runs on free models, which <strong>may log or train on prompts</strong>. There is no zero-retention guarantee on for these models. See the privacy policy for the full account. Bringing your own token or agent is on the roadmap.
						</div>
					</Section>

					<Section id="sharing" title="Sharing & version history">
						<h3 className="lp-docs-h3">Share links</h3>
						<p className="lp-docs-p">
							Mark a project public to get a <strong>read-only share link</strong>. Anyone holding the link can view the project without an account; turning sharing off stops the link immediately. The link shows the project, not you: no email, no username, no other projects.
						</p>
						<h3 className="lp-docs-h3">Versions & undo</h3>
						<p className="lp-docs-p">
							<code>{cmd}S</code> saves a new version on demand; <strong>auto-save</strong> (Settings → Auto-save) tracks changes as you go. Version history lists the saved versions of a project so you can return to an earlier one. Undo and redo step through the current editing session.
						</p>
					</Section>

					<Section id="shortcuts" title="Keyboard shortcuts">
						<p className="lp-docs-p">
							The shortcuts below are for your current device. Shortcuts are ignored while typing in a field or with a dialog open.
						</p>
						<table className="lp-docs-table">
							<tbody>
								{buildShortcutCatalog().map(({ keys, action, description }) => (
									<tr key={action}>
										<td>
											{action}
											{description ? <span className="lp-docs-td-note">{description}</span> : null}
										</td>
										<td>
											<span className="lp-docs-keys">{keys.map((key) => <Kbd key={key}>{key}</Kbd>)}</span>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</Section>

					<Section id="account" title="Your account">
						<p className="lp-docs-p">
							Visit Settings → <strong>Account</strong> to change your display name (displayed in the dock nav), change email (confirmed by a link), set a new password, and <strong>delete account</strong>. Account delection includes your projects, their version history, and your advisor usage.
						</p>
						<p className="lp-docs-p">
							Also from Settings, replay the <strong>onboarding tour</strong> and find interface preferences: the app's color theme, auto-save, layout options, and shortcuts list.
						</p>
						<p className="lp-docs-p">
							A native <strong>macOS desktop app</strong> is coming soon. The{' '} <Link to="/roadmap">roadmap</Link> tracks what is built, planned, and being explored. Questions, requests, and bug reports are welcome in the project's{' '} <a href="https://github.com/michaeldavidtodd/fig-node-planner" target="_blank" rel="noreferrer noopener">GitHub repository</a>{' '} or by email at <a href="mailto:hello@componentcanvas.io">hello@componentcanvas.io</a>.
						</p>
					</Section>
				</article>
			</main>

			<SiteFooter signedIn={signedIn} />
		</div>
	);
}
