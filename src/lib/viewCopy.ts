import type { ViewMode } from "@/types/view";

/**
 * One name and one line per view, shared by the workspace header and the dock
 * menu, so a view is never called two things on the same screen.
 */
export const VIEW_COPY: Record<ViewMode, { label: string; description: string }> = {
	canvas: {
		label: "Canvas",
		description: "Free-form map for building and connecting nodes",
	},
	tokens: {
		label: "Structured Map",
		description: "Hierarchy grid: columns are levels, rows are chains",
	},
	palettes: {
		label: "Palettes",
		description: "One hue per row, one shade per column",
	},
};
