import { describe, expect, it } from "vitest";

import type { ComponentType, TokenKind } from "@/types/component";
import {
	canAssignParent,
	getChildDraft,
	getChildTypeOptions,
	getParentRule,
	getPrimaryParentId,
	isParentTypeAllowed,
	toggleParent,
	variantNeedsMainComponent,
	type ParentNode,
} from "@/lib/parentRules";

const node = (id: string, componentType: ComponentType, tokenKind?: TokenKind): ParentNode => ({
	id,
	data: {
		label: id,
		componentType,
		description: "",
		...(tokenKind ? { tokenKind } : {}),
	},
});

describe("getParentRule", () => {
	it("gives main components no parent slot", () => {
		expect(getParentRule(node("main", "main-component").data).maxTotal).toBe(0);
	});

	it("treats alias tokens differently from literal tokens", () => {
		expect(getParentRule(node("alias", "token", "alias").data).maxTotal).toBe(1);
		expect(getParentRule(node("literal", "token", "literal").data).maxTotal).toBe(Infinity);
	});
});

describe("canAssignParent", () => {
	it("rejects a parent for a main component", () => {
		expect(canAssignParent(node("main", "main-component"), node("variant", "variant"), []).allowed).toBe(false);
	});

	it("allows a variant to take one main component", () => {
		expect(canAssignParent(node("variant", "variant"), node("main", "main-component"), []).allowed).toBe(true);
	});

	it("rejects a second main component on a variant", () => {
		const first = node("main-a", "main-component");
		expect(canAssignParent(node("variant", "variant"), node("main-b", "main-component"), [first]).allowed).toBe(false);
	});

	it("rejects a token parent on a variant", () => {
		expect(canAssignParent(node("variant", "variant"), node("t1", "token", "literal"), []).allowed).toBe(false);
	});

	it("caps sub components at one parent", () => {
		const main = node("main", "main-component");
		expect(canAssignParent(node("sub", "sub-component"), node("variant", "variant"), [main]).allowed).toBe(false);
	});

	it("allows a token alias only one token parent", () => {
		const first = node("t1", "token", "literal");
		expect(canAssignParent(node("alias", "token", "alias"), first, []).allowed).toBe(true);
		expect(canAssignParent(node("alias", "token", "alias"), node("t2", "token", "literal"), [first]).allowed).toBe(false);
	});

	it("allows a token literal several token parents", () => {
		const first = node("t1", "token", "literal");
		expect(canAssignParent(node("t2", "token", "literal"), node("t3", "token", "alias"), [first]).allowed).toBe(true);
	});

	it("keeps tokens away from component parents", () => {
		expect(canAssignParent(node("t1", "token", "literal"), node("main", "main-component"), []).allowed).toBe(false);
		expect(canAssignParent(node("t1", "token", "literal"), node("variant", "variant"), []).allowed).toBe(false);
	});

	it("lets the import group contain a token without using its reference slots", () => {
		const group = node("group", "group");
		const alias = node("alias", "token", "alias");
		expect(canAssignParent(alias, group, []).allowed).toBe(true);
		expect(canAssignParent(alias, node("t1", "token", "literal"), [group]).allowed).toBe(true);
	});

	it("rejects a parent for a group", () => {
		expect(canAssignParent(node("group", "group"), node("main", "main-component"), []).allowed).toBe(false);
	});

	it("treats an already-attached parent as allowed", () => {
		const main = node("main", "main-component");
		expect(canAssignParent(node("variant", "variant"), main, [main]).allowed).toBe(true);
	});
});

describe("isParentTypeAllowed", () => {
	it("rejects a token parent for a main component", () => {
		expect(isParentTypeAllowed(node("main", "main-component"), node("token", "token", "literal"))).toBe(false);
	});

	it("rejects a token parent for a variant", () => {
		expect(isParentTypeAllowed(node("variant", "variant"), node("token", "token", "literal"))).toBe(false);
	});

	it("accepts a token parent for a token", () => {
		expect(isParentTypeAllowed(node("alias", "token", "alias"), node("literal", "token", "literal"))).toBe(true);
	});

	it("rejects a variant parent for a token", () => {
		expect(isParentTypeAllowed(node("literal", "token", "literal"), node("variant", "variant"))).toBe(false);
	});
});

describe("getChildTypeOptions", () => {
	it("offers a variant beneath a main component", () => {
		const variant = getChildTypeOptions(node("main", "main-component")).find((option) => option.type === "variant");
		expect(variant?.allowed).toBe(true);
		expect(variant?.requiresMainComponent).toBe(false);
	});

	it("defaults a token child beneath a token alias to a literal", () => {
		const token = getChildTypeOptions(node("alias", "token", "alias")).find((option) => option.type === "token");
		expect(token?.tokenKind).toBe("literal");
		expect(token?.allowed).toBe(true);
	});

	it("marks a variant beneath a token as impossible", () => {
		const variant = getChildTypeOptions(node("literal", "token", "literal")).find((option) => option.type === "variant");
		expect(variant?.allowed).toBe(false);
		expect(variant?.requiresMainComponent).toBe(true);
	});
});

describe("getChildDraft", () => {
	it("creates an alias token beneath a token literal", () => {
		const draft = getChildDraft(node("literal", "token", "literal"));
		expect(draft.type).toBe("token");
		expect(draft.allowed).toBe(true);
		expect(draft.requiresMainComponent).toBe(false);
	});

	it("creates a literal token beneath a token alias", () => {
		const draft = getChildDraft(node("alias", "token", "alias"));
		expect(draft.type).toBe("token");
		expect(draft.allowed).toBe(true);
	});

	it("creates a variant beneath a main component", () => {
		const draft = getChildDraft(node("main", "main-component"));
		expect(draft.type).toBe("variant");
		expect(draft.allowed).toBe(true);
		expect(draft.requiresMainComponent).toBe(false);
	});
});

describe("variantNeedsMainComponent", () => {
	it("is true when a variant has no main component parent", () => {
		expect(variantNeedsMainComponent([])).toBe(true);
	});

	it("is false once a main component is present", () => {
		expect(variantNeedsMainComponent([node("main", "main-component")])).toBe(false);
	});
});

describe("getPrimaryParentId", () => {
	it("prefers a structural parent over another kind", () => {
		// Only reachable in documents saved before tokens stopped parenting variants.
		expect(getPrimaryParentId([node("t", "token", "literal"), node("main", "main-component")])).toBe("main");
	});

	it("falls back to the first parent", () => {
		expect(getPrimaryParentId([node("t", "token", "literal")])).toBe("t");
	});

	it("returns null when there are no parents", () => {
		expect(getPrimaryParentId([])).toBeNull();
	});
});

describe("toggleParent", () => {
	it("removes a parent that is already attached", () => {
		const main = node("main", "main-component");
		expect(toggleParent(node("variant", "variant"), main, [main])).toEqual([]);
	});

	it("appends a second token parent to a literal token", () => {
		const first = node("t1", "token", "literal");
		const second = node("t2", "token", "literal");
		expect(toggleParent(node("alias", "token", "alias"), second, [first])).toEqual([second]);
		expect(toggleParent(node("literal", "token", "literal"), second, [first])).toEqual([first, second]);
	});

	it("keeps the container a node was imported into", () => {
		const group = node("group", "group");
		const token = node("t1", "token", "literal");
		expect(toggleParent(node("alias", "token", "alias"), token, [group])).toEqual([group, token]);
	});

	it("adds a container without dropping the reference parent", () => {
		const group = node("group", "group");
		const token = node("t1", "token", "literal");
		expect(toggleParent(node("alias", "token", "alias"), group, [token])).toEqual([token, group]);
	});

	it("replaces the parent when the rule allows only one", () => {
		const main = node("main", "main-component");
		const variant = node("variant", "variant");
		expect(toggleParent(node("sub", "sub-component"), variant, [main])).toEqual([variant]);
	});

	it("leaves the parents untouched when none are allowed", () => {
		expect(toggleParent(node("main", "main-component"), node("variant", "variant"), [])).toEqual([]);
	});
});
