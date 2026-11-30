import { isTauri } from "@tauri-apps/api/core";

/**
 * Schemes a link may use.
 *
 * Answers are model-authored, and the desktop shell hands whatever it is given
 * to the OS: `javascript:`, `file:` or an app's own scheme would leave the
 * sandbox the webview keeps everything else inside. Relative links are dropped
 * too — there is no page outside the app to resolve them against.
 */
const ALLOWED_SCHEMES = new Set(["http:", "https:", "mailto:"]);

/** Whether a URL is one this app is willing to hand to the operating system. */
export const isAllowedUrl = (url: string): boolean => {
	try {
		return ALLOWED_SCHEMES.has(new URL(url).protocol);
	} catch {
		return false;
	}
};

/**
 * Open a URL in the user's default browser.
 *
 * Tauri blocks `window.open` and would otherwise open the link inside the app
 * webview, so route through the opener plugin when running as a desktop app.
 */
export const openExternal = async (url: string): Promise<void> => {
	if (!isAllowedUrl(url)) return;
	if (isTauri()) {
		const { openUrl } = await import("@tauri-apps/plugin-opener");
		await openUrl(url);
		return;
	}

	window.open(url, "_blank", "noopener,noreferrer");
};
