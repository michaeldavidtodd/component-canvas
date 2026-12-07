import { commandSymbol, historyChordKeys } from "./platform";

/**
 * Every chord the canvas listens for, resolved for the current platform.
 * The settings dialog and the documentation page render from this one list so
 * the two can't drift apart. `⌘` prints on macOS and `Ctrl` elsewhere; the
 * history chord carries a shift only where the browser claims the plain one.
 */
export interface ShortcutEntry {
	keys: string[];
	action: string;
	description?: string;
}

export const buildShortcutCatalog = (): ShortcutEntry[] => {
	const cmd = commandSymbol();
	return [
		{ keys: [cmd, "N"], action: "Add a node" },
		{ keys: [cmd, "S"], action: "Save a new version" },
		{ keys: [cmd, "O"], action: "Optimize layout" },
		{ keys: [cmd, "0"], action: "Fit view", description: "Scale the canvas to fit all nodes" },
		{ keys: [cmd, "Z"], action: "Undo" },
		{ keys: ["⇧", cmd, "R"], action: `Redo (⇧${cmd}Z also works)` },
		{ keys: historyChordKeys(), action: "Version history" },
		{ keys: [cmd, "\\"], action: "Hide / show the UI" },
		{ keys: [cmd, "K"], action: "Open the menu", description: "Search every view, the project, and the app" },
	];
};
