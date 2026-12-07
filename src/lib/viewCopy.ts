import type { ViewMode } from "@/types/view";

/**
 * One name and one line per view, shared by the workspace header and the dock
 * menu, so a view is never called two things on the same screen.
 */
export const VIEW_COPY: Record<ViewMode, { label: string; description: string }> = {
	canvas: {
		label: "Canvas View",
		description: "Free-form tree map",
	},
	tokens: {
		label: "Grid View",
		description: "Clean, structured grid",
	},
	palettes: {
		label: "Color Palette",
		description: "Create and manage color tokens",
	},
	review: {
		label: "System health",
		description: "Find structural problems in the plan",
	},
	advisor: {
		label: "AI advisor",
		description: "Agentic design system support",
	},
};
