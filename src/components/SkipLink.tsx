import type { ReactNode } from "react";

interface SkipLinkProps {
	/** id of the `<main>` this link jumps to. */
	targetId?: string;
	children: ReactNode;
}

/**
 * The first focusable element on a page: it takes a keyboard user past the
 * navigation and straight to the content.
 *
 * The app runs under a hash router, so a plain `href="#main"` click would be
 * read as a route change. The link keeps its href for its semantics and moves
 * focus itself instead; the target carries `tabIndex={-1}` so it can receive it.
 */
export const SkipLink = ({ targetId = "main", children }: SkipLinkProps) => (
	<a
		href={`#${targetId}`}
		onClick={(event) => {
			event.preventDefault();
			document.getElementById(targetId)?.focus();
		}}
		className="sr-only rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground shadow-md focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:outline-hidden focus:ring-2 focus:ring-ring"
	>
		{children}
	</a>
);
