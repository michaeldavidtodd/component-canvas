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
	it("gives main components only a group parent slot", () => {
		expect(getParentRule(node("main", "main-component").data).allowed).toEqual({ group: 1 });
	});

	it("gives a semantic token a parent slot and a literal none", () => {
		expect(getParentRule(node("alias", "token", "semantic").data).allowed).toEqual({ token: 1, group: 1 });
		expect(getParentRule(node("literal", "token", "literal").data).allowed).toEqual({ group: 1 });
	});

	it("gives every type a group parent slot", () => {
		expect(getParentRule(node("main", "main-component").data).allowed.group).toBe(1);
		expect(getParentRule(node("variant", "variant").data).allowed.group).toBe(1);
		expect(getParentRule(node("sub", "sub-component").data).allowed.group).toBe(1);
		expect(getParentRule(node("instance", "instance").data).allowed.group).toBe(1);
		expect(getParentRule(node("group", "group").data).allowed).toEqual({ group: 1 });
	});
});

describe("canAssignParent", () => {
	it("rejects a parent for a main component", () => {
		expect(canAssignParent(node("main", "main-component"), node("variant", "variant"), []).allowed).toBe(false);
	});

	it("allows a main component to sit inside a group", () => {
		expect(canAssignParent(node("main", "main-component"), node("group", "group"), []).allowed).toBe(true);
	});

	it("still rejects every reference parent for a main component", () => {
		for (const type of ["main-component", "variant", "sub-component", "instance"] as const) {
			expect(canAssignParent(node("main", "main-component"), node("parent", type), []).allowed).toBe(false);
		}
		expect(canAssignParent(node("main", "main-component"), node("token", "token", "literal"), []).allowed).toBe(false);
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

	it("allows a semantic token only one segment parent", () => {
		const first = node("t1", "token", "semantic");
		expect(canAssignParent(node("alias", "token", "semantic"), first, []).allowed).toBe(true);
		expect(canAssignParent(node("alias", "token", "semantic"), node("t2", "token", "semantic"), [first]).allowed).toBe(false);
	});

	it("keeps a literal token out of the segment chain", () => {
		// A literal is a value nobody points at: a semantic token maps to it per
		// theme instead of chaining onto it.
		expect(canAssignParent(node("literal", "token", "literal"), node("t1", "token", "semantic"), []).allowed).toBe(false);
		expect(canAssignParent(node("literal", "token", "literal"), node("t1", "token", "literal"), []).allowed).toBe(false);
	});

	it("rejects a literal parent for a semantic token", () => {
		expect(canAssignParent(node("alias", "token", "semantic"), node("t1", "token", "literal"), []).allowed).toBe(false);
	});

	it("keeps tokens away from component parents", () => {
		expect(canAssignParent(node("t1", "token", "literal"), node("main", "main-component"), []).allowed).toBe(false);
		expect(canAssignParent(node("t1", "token", "literal"), node("variant", "variant"), []).allowed).toBe(false);
	});

	it("lets the import group contain a token without using its reference slots", () => {
		const group = node("group", "group");
		const alias = node("alias", "token", "semantic");
		expect(canAssignParent(alias, group, []).allowed).toBe(true);
		expect(canAssignParent(alias, node("t1", "token", "semantic"), [group]).allowed).toBe(true);
	});

	it("rejects a parent for a group", () => {
		expect(canAssignParent(node("group", "group"), node("main", "main-component"), []).allowed).toBe(false);
	});

	it("treats an already-attached parent as allowed", () => {
		const main = node("main", "main-component");
		expect(canAssignParent(node("variant", "variant"), main, [main]).allowed).toBe(true);
	});

	it("allows a variant to sit inside a group alongside its main component", () => {
		const main = node("main", "main-component");
		expect(canAssignParent(node("variant", "variant"), node("group", "group"), [main]).allowed).toBe(true);
	});

	it("allows a sub component to sit inside a group", () => {
		expect(canAssignParent(node("sub", "sub-component"), node("group", "group"), []).allowed).toBe(true);
	});

	it("allows an instance to sit inside a group", () => {
		expect(canAssignParent(node("instance", "instance"), node("group", "group"), []).allowed).toBe(true);
	});

	it("allows a group to sit inside a group", () => {
		expect(canAssignParent(node("group", "group"), node("parent-group", "group"), []).allowed).toBe(true);
	});

	it("caps a group at one group parent", () => {
		const first = node("group-a", "group");
		expect(canAssignParent(node("group", "group"), node("group-b", "group"), [first]).allowed).toBe(false);
	});

	it("still rejects a reference parent once the slot is full, with a group alongside", () => {
		const main = node("main", "main-component");
		const group = node("group", "group");
		expect(canAssignParent(node("variant", "variant"), node("main-b", "main-component"), [main, group]).allowed).toBe(false);
	});
});

describe("isParentTypeAllowed", () => {
	it("rejects a token parent for a main component", () => {
		expect(isParentTypeAllowed(node("main", "main-component"), node("token", "token", "literal"))).toBe(false);
	});

	it("rejects a token parent for a variant", () => {
		expect(isParentTypeAllowed(node("variant", "variant"), node("token", "token", "literal"))).toBe(false);
	});

	it("accepts a segment parent for a semantic token", () => {
		expect(isParentTypeAllowed(node("alias", "token", "semantic"), node("parent", "token", "semantic"))).toBe(true);
	});

	it("rejects a literal parent for a semantic token", () => {
		expect(isParentTypeAllowed(node("alias", "token", "semantic"), node("value", "token", "literal"))).toBe(false);
	});

	it("rejects a token parent for a literal token", () => {
		expect(isParentTypeAllowed(node("literal", "token", "literal"), node("parent", "token", "semantic"))).toBe(false);
	});

	it("rejects a variant parent for a token", () => {
		expect(isParentTypeAllowed(node("literal", "token", "literal"), node("variant", "variant"))).toBe(false);
	});

	it("accepts a group parent for every type", () => {
		for (const type of ["main-component", "variant", "sub-component", "instance", "group"] as const) {
			expect(isParentTypeAllowed(node("child", type), node("group", "group"))).toBe(true);
		}
	});
});

describe("getChildTypeOptions", () => {
	it("offers a variant beneath a main component", () => {
		const variant = getChildTypeOptions(node("main", "main-component")).find((option) => option.type === "variant");
		expect(variant?.allowed).toBe(true);
		expect(variant?.requiresMainComponent).toBe(false);
	});

	it("defaults a token child beneath a token to a segment", () => {
		const token = getChildTypeOptions(node("alias", "token", "semantic")).find((option) => option.type === "token");
		expect(token?.tokenKind).toBe("semantic");
		expect(token?.allowed).toBe(true);
	});

	it("defaults a token child beneath a group to a literal", () => {
		const token = getChildTypeOptions(node("group", "group")).find((option) => option.type === "token");
		expect(token?.tokenKind).toBe("literal");
		expect(token?.allowed).toBe(true);
	});

	it("marks a variant beneath a token as impossible", () => {
		const variant = getChildTypeOptions(node("literal", "token", "literal")).find((option) => option.type === "variant");
		expect(variant?.allowed).toBe(false);
		expect(variant?.requiresMainComponent).toBe(true);
	});

	it("offers every type beneath a group", () => {
		const options = getChildTypeOptions(node("group", "group"));
		const byType = new Map(options.map((option) => [option.type, option]));
		expect(byType.get("main-component")?.allowed).toBe(true);
		expect(byType.get("variant")?.allowed).toBe(true);
		expect(byType.get("sub-component")?.allowed).toBe(true);
		expect(byType.get("token")?.allowed).toBe(true);
		expect(byType.get("instance")?.allowed).toBe(true);
		expect(byType.get("group")?.allowed).toBe(true);
	});
});

describe("getChildDraft", () => {
	it("creates a segment beneath a semantic token", () => {
		const draft = getChildDraft(node("alias", "token", "semantic"));
		expect(draft.type).toBe("token");
		expect(draft.allowed).toBe(true);
		expect(draft.requiresMainComponent).toBe(false);
	});

	it("refuses a child beneath a literal token", () => {
		// Nothing hangs beneath a value; a semantic token maps to it instead.
		expect(getChildDraft(node("literal", "token", "literal")).allowed).toBe(false);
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

	it("keeps one segment parent, so a new segment replaces the old one", () => {
		const first = node("t1", "token", "semantic");
		const second = node("t2", "token", "semantic");
		expect(toggleParent(node("alias", "token", "semantic"), second, [first])).toEqual([second]);
	});

	it("leaves a literal's parents untouched when a token is picked", () => {
		expect(toggleParent(node("literal", "token", "literal"), node("t1", "token", "semantic"), [])).toEqual([]);
	});

	it("keeps the container a node was imported into", () => {
		const group = node("group", "group");
		const token = node("t1", "token", "semantic");
		expect(toggleParent(node("alias", "token", "semantic"), token, [group])).toEqual([group, token]);
	});

	it("adds a container without dropping the reference parent", () => {
		const group = node("group", "group");
		const token = node("t1", "token", "semantic");
		expect(toggleParent(node("alias", "token", "semantic"), group, [token])).toEqual([token, group]);
	});

	it("replaces the parent when the rule allows only one", () => {
		const main = node("main", "main-component");
		const variant = node("variant", "variant");
		expect(toggleParent(node("sub", "sub-component"), variant, [main])).toEqual([variant]);
	});

	it("leaves the parents untouched when none are allowed", () => {
		expect(toggleParent(node("main", "main-component"), node("variant", "variant"), [])).toEqual([]);
	});

	it("adds a group parent to a main component", () => {
		const group = node("group", "group");
		expect(toggleParent(node("main", "main-component"), group, [])).toEqual([group]);
	});

	it("keeps a variant's main component while adding a group", () => {
		const main = node("main", "main-component");
		const group = node("group", "group");
		expect(toggleParent(node("variant", "variant"), group, [main])).toEqual([main, group]);
	});

	it("replaces the group while keeping a reference parent", () => {
		const main = node("main", "main-component");
		const groupA = node("group-a", "group");
		const groupB = node("group-b", "group");
		expect(toggleParent(node("variant", "variant"), groupB, [main, groupA])).toEqual([main, groupB]);
	});
});
