import { useEffect, useRef } from "react";

export interface KeyboardShortcutHandlers {
	onAddNode: () => void;
	onSave: () => void;
	onOptimizeLayout: () => void;
	onShowHistory: () => void;
	onUndo: () => void;
	onRedo: () => void;
	onToggleUI: () => void;
	onFitView: () => void;
}

interface UseKeyboardShortcutsOptions {
	enabled?: boolean;
	/**
	 * Keeps the UI toggle shortcut active even when the canvas is locked. The
	 * dock and properties panel hold the controls needed to unlock, so hiding
	 * them must never strand the user.
	 */
	uiToggleEnabled?: boolean;
	/**
	 * Keeps the fit-view shortcut active even when the canvas is locked. Fit
	 * view is a view action — the controls' Fit View button stays clickable in
	 * the locked state — so the shortcut must not be stranded with the editing
	 * shortcuts.
	 */
	fitViewEnabled?: boolean;
}

export const isEditableTarget = (target: EventTarget | null): boolean => {
	if (!(target instanceof HTMLElement)) return false;
	return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable;
};

export const isModalOpen = (): boolean =>
	document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]') !== null;

/**
 * Registers the canvas keyboard shortcuts on `window`.
 *
 * Shortcuts are ignored while typing in a form control or while a modal is
 * open. `Cmd` is the primary modifier (macOS); history uses `Ctrl+H` because
 * macOS reserves `Cmd+H` for hiding the app.
 */
export const useKeyboardShortcuts = (handlers: KeyboardShortcutHandlers, { enabled = true, uiToggleEnabled = enabled, fitViewEnabled = enabled }: UseKeyboardShortcutsOptions = {}) => {
	const handlersRef = useRef(handlers);
	handlersRef.current = handlers;

	useEffect(() => {
		if (!enabled && !uiToggleEnabled && !fitViewEnabled) return;

		const handleKeyDown = (event: KeyboardEvent) => {
			if (isEditableTarget(event.target) || isModalOpen()) return;

			const key = event.key.toLowerCase();
			const command = event.metaKey;
			const noAlt = !event.altKey;

			// Cmd+\ toggles the canvas UI. Checked before the `enabled` gate so the
			// user can always bring the dock back, even while the canvas is locked.
			if (command && !event.shiftKey && noAlt && key === "\\") {
				if (!uiToggleEnabled) return;
				event.preventDefault();
				handlersRef.current.onToggleUI();
				return;
			}

			// Cmd+0 fits the view, matching the controls' Fit View button. Checked
			// before the `enabled` gate so it stays available while the canvas is
			// locked, where the button remains clickable.
			if (command && !event.shiftKey && noAlt && key === "0") {
				if (!fitViewEnabled) return;
				event.preventDefault();
				handlersRef.current.onFitView();
				return;
			}

			if (!enabled) return;

			if (command && !event.shiftKey && noAlt && key === "n") {
				event.preventDefault();
				handlersRef.current.onAddNode();
				return;
			}

			if (command && !event.shiftKey && noAlt && key === "s") {
				event.preventDefault();
				handlersRef.current.onSave();
				return;
			}

			if (command && !event.shiftKey && noAlt && key === "o") {
				event.preventDefault();
				handlersRef.current.onOptimizeLayout();
				return;
			}

			if (event.ctrlKey && !command && !event.shiftKey && noAlt && key === "h") {
				event.preventDefault();
				handlersRef.current.onShowHistory();
				return;
			}

			if (command && !event.shiftKey && noAlt && key === "z") {
				event.preventDefault();
				handlersRef.current.onUndo();
				return;
			}

			// Shift+Cmd+R is the requested redo shortcut; Shift+Cmd+Z is the macOS
			// convention and is supported as an alias.
			if (command && event.shiftKey && noAlt && (key === "r" || key === "z")) {
				event.preventDefault();
				handlersRef.current.onRedo();
				return;
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [enabled, uiToggleEnabled, fitViewEnabled]);
};
