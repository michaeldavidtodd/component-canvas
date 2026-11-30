import { describe, expect, it } from "vitest";

import { isAllowedUrl } from "./openExternal";

describe("isAllowedUrl", () => {
	it("allows the schemes a link can usefully point at", () => {
		expect(isAllowedUrl("https://www.figma.com/file/abc")).toBe(true);
		expect(isAllowedUrl("http://localhost:8080/docs")).toBe(true);
		expect(isAllowedUrl("mailto:designer@example.com")).toBe(true);
	});

	it("drops anything that would leave the webview", () => {
		expect(isAllowedUrl("javascript:alert(1)")).toBe(false);
		expect(isAllowedUrl("JavaScript:alert(1)")).toBe(false);
		expect(isAllowedUrl("file:///etc/passwd")).toBe(false);
		expect(isAllowedUrl("tauri://localhost/index.html")).toBe(false);
		expect(isAllowedUrl("/auth")).toBe(false);
		expect(isAllowedUrl("not a url")).toBe(false);
	});
});
