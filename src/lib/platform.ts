/**
 * Platform detection for keyboard-shortcut labelling and chord choice.
 *
 * The canvas listens for both `Cmd` (macOS) and `Ctrl` (everywhere else) so a
 * keyboard user on any platform gets the shortcuts. What differs by platform is
 * only how the chord is *shown* and which modifier carries the history chord.
 */
export const isMacPlatform = (): boolean => {
        if (typeof navigator === "undefined") return false;
        // userAgentData is the modern, less-spoofable source where available.
        const uaData = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData;
        if (uaData?.platform) return /mac/i.test(uaData.platform);
        return /mac/i.test(navigator.platform ?? navigator.userAgent ?? "");
};

/** The symbol printed for the "command" modifier: ⌘ on macOS, "Ctrl" elsewhere. */
export const commandSymbol = (): string => (isMacPlatform() ? "⌘" : "Ctrl");

/**
 * macOS reserves Cmd+H (hide the app), so history uses a plain Ctrl+H. Windows/Linux
 * reserve Ctrl+H for the browser's history panel, so history uses Shift+Ctrl+H there.
 */
export const historyNeedsShift = (): boolean => !isMacPlatform();

/** A single-key chord label, e.g. `⌘K` on macOS and `Ctrl+K` elsewhere. */
export const chordLabel = (key: string): string => (isMacPlatform() ? `⌘${key}` : `Ctrl+${key}`);

/** The version-history chord as printable key tokens. */
export const historyChordKeys = (): string[] =>
        historyNeedsShift() ? ["⇧", "Ctrl", "H"] : ["⌃", "H"];
