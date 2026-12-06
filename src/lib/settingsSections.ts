import { HelpCircle, Keyboard, LayoutGrid, Palette, Save, UserRound } from "lucide-react";

/** The settings dialog's sections. */
export type SettingsSection = "shortcuts" | "layout" | "auto-save" | "tutorial" | "color-theme" | "account";

/**
 * The dialog's sections, in nav order.
 *
 * One list serves both surfaces: the dialog's own nav, and the dock's Settings
 * menu, whose rows deep link into the section they name.
 */
export const SETTINGS_SECTIONS: { id: SettingsSection; label: string; description: string; icon: typeof Keyboard }[] = [
	{ id: "shortcuts", label: "Keyboard shortcuts", description: "Every chord the canvas listens for.", icon: Keyboard },
	{ id: "layout", label: "Layout options", description: "How the canvas arranges and frames the plan.", icon: LayoutGrid },
	{ id: "auto-save", label: "Auto-save", description: "When changes are written to the project.", icon: Save },
	{ id: "tutorial", label: "Tutorial", description: "Take the onboarding tour again.", icon: HelpCircle },
	{ id: "color-theme", label: "Color theme", description: "How the app looks.", icon: Palette },
	{ id: "account", label: "Account", description: "Your name, sign-in details, and account access.", icon: UserRound },
];