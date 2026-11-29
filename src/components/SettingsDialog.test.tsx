import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { SettingsBody } from "@/components/SettingsDialog";
import { ThemeContext } from "@/hooks/useTheme";

const noop = () => {};

const render = (): string =>
	renderToStaticMarkup(
		<ThemeContext.Provider value={{ theme: "light", setTheme: noop }}>
			<SettingsBody
				onClose={noop}
				autoSmartLayout={false}
				onToggleAutoSmartLayout={noop}
				paletteNodesVisible={false}
				onTogglePaletteNodes={noop}
				autoSaveEnabled
				onToggleAutoSave={noop}
				autoSaveAvailable
				onSaveNow={noop}
				onReplayTutorial={noop}
			/>
		</ThemeContext.Provider>,
	);

describe("SettingsDialog", () => {
	it("lists the scaffold sections in the nav", () => {
		const html = render();

		expect(html).toContain("Keyboard shortcuts");
		expect(html).toContain("Layout options");
		expect(html).toContain("Auto-save");
		expect(html).toContain("Tutorial");
		expect(html).toContain("Color theme");
	});

	it("lists the canvas shortcuts, including fit view", () => {
		const html = render();

		expect(html).toContain("Fit view");
		expect(html).toContain("Scale the canvas to fit all nodes");
		expect(html).toContain("Optimize layout");
		expect(html).toContain("Version history");
	});
});
