import type { ComponentNodeData, ComponentType, TokenKind } from "@/types/component";
import { getChildComponentType } from "@/lib/componentTypes";
import { isSemanticToken } from "@/lib/tokenValues";

/** Minimal node shape needed to evaluate parent rules. */
export interface ParentNode {
	id: string;
	data: ComponentNodeData;
}

/**
 * How many parents a node may have, and which types are allowed.
 *
 * `allowed` maps a parent type to its maximum count. `Infinity` means the type
 * is unlimited. `maxTotal` caps the combined count of reference parents.
 */
export interface ParentRule {
	/** Explanation shown when a parent isn't allowed. */
	description: string;
	allowed: Partial<Record<ComponentType, number>>;
	maxTotal: number;
	/** If set, only tokens of this kind are allowed as parents. */
	tokenKind?: TokenKind;
}

/** Node types that drive the structural breadcrumb. */
const STRUCTURAL_TYPES: ReadonlySet<ComponentType> = new Set(["main-component", "variant", "sub-component"]);

/**
 * Node types that hold other nodes rather than reference them. A group is the
 * container a CSS import produces, so a token's edge to its group records where
 * the token lives, not that something uses it.
 */
const CONTAINMENT_TYPES: ReadonlySet<ComponentType> = new Set(["group"]);

/** Whether `parent` contains the child instead of referencing it. */
export const isContainmentParent = (parent: ParentNode): boolean => CONTAINMENT_TYPES.has(parent.data.componentType);

/** Parents that count against `maxTotal`: every parent except a container. */
const countReferenceParents = (parents: ParentNode[]): number => parents.filter((parent) => !isContainmentParent(parent)).length;

export const MAIN_COMPONENT_RULE: ParentRule = {
	description: "Main components can only sit inside a group.",
	allowed: { group: 1 },
	maxTotal: 1,
};

export const VARIANT_RULE: ParentRule = {
	description: "Variants can have one main component parent and sit inside a group.",
	allowed: { "main-component": 1, group: 1 },
	maxTotal: 1,
};

export const SUB_COMPONENT_RULE: ParentRule = {
	description: "Sub components can have one main component or one variant parent and sit inside a group.",
	allowed: { "main-component": 1, variant: 1, group: 1 },
	maxTotal: 1,
};

/**
 * Tokens only connect to tokens, so the token hierarchy stays self-contained.
 *
 * A literal is a value nobody points at: it sits in the group it was imported
 * into or in a palette, and semantic tokens map to it per theme.
 */
export const TOKEN_LITERAL_RULE: ParentRule = {
	description: "A literal token holds a value, so it can only sit inside a group.",
	allowed: { group: 1 },
	maxTotal: 1,
};

/**
 * A semantic token extends one parent segment, and that is what builds the
 * alias: `brand` → `primary` → `foreground` reads as brand.primary.foreground.
 */
export const TOKEN_SEMANTIC_RULE: ParentRule = {
	description: "A semantic token extends one parent segment.",
	allowed: { token: 1, group: 1 },
	maxTotal: 1,
	tokenKind: "semantic",
};

export const GROUP_RULE: ParentRule = {
	description: "Groups can only sit inside a group.",
	allowed: { group: 1 },
	maxTotal: 1,
};

export const INSTANCE_RULE: ParentRule = {
	description: "Instances can have one main component or one variant parent and sit inside a group.",
	allowed: { "main-component": 1, variant: 1, group: 1 },
	maxTotal: 1,
};

export const getParentRule = (child: ComponentNodeData): ParentRule => {
	switch (child.componentType) {
		case "main-component":
			return MAIN_COMPONENT_RULE;
		case "variant":
			return VARIANT_RULE;
		case "sub-component":
			return SUB_COMPONENT_RULE;
		case "token":
			return isSemanticToken(child.tokenKind) ? TOKEN_SEMANTIC_RULE : TOKEN_LITERAL_RULE;
		case "instance":
			return INSTANCE_RULE;
		case "group":
			return GROUP_RULE;
		default:
			return MAIN_COMPONENT_RULE;
	}
};

/** Whether the parent's type (and token kind, when relevant) is allowed at all. */
export const isParentTypeAllowed = (child: ParentNode, parent: ParentNode): boolean => {
	const rule = getParentRule(child.data);
	const maxForType = rule.allowed[parent.data.componentType] ?? 0;
	if (maxForType === 0) return false;
	if (rule.tokenKind && parent.data.componentType === "token" && isSemanticToken(parent.data.tokenKind) !== isSemanticToken(rule.tokenKind)) return false;
	return true;
};

export interface ParentCheck {
	allowed: boolean;
	reason?: string;
}

/**
 * Check whether `parent` can be added to `child` given its current parents.
 * Callers that are re-mapping an existing edge should exclude that edge from
 * `existingParents`.
 */
export const canAssignParent = (child: ParentNode, parent: ParentNode, existingParents: ParentNode[]): ParentCheck => {
	const rule = getParentRule(child.data);
	if (rule.maxTotal === 0) return { allowed: false, reason: rule.description };
	if (!isParentTypeAllowed(child, parent)) return { allowed: false, reason: rule.description };
	if (existingParents.some((candidate) => candidate.id === parent.id)) return { allowed: true };

	const maxForType = rule.allowed[parent.data.componentType] ?? 0;
	if (maxForType !== Infinity) {
		const existingOfType = existingParents.filter((candidate) => candidate.data.componentType === parent.data.componentType).length;
		if (existingOfType >= maxForType) return { allowed: false, reason: rule.description };
	}

	// A container parent never competes for a reference slot, so the combined cap
	// only applies to reference parents.
	if (!isContainmentParent(parent) && countReferenceParents(existingParents) >= rule.maxTotal) return { allowed: false, reason: rule.description };

	return { allowed: true };
};

/** The type a child takes beneath `parent`, plus whether the rules allow it. */
export interface ChildDraftCheck {
	type: ComponentType;
	allowed: boolean;
	reason?: string;
	/** True when the child needs a main component parent before it can be created. */
	requiresMainComponent: boolean;
}

/**
 * Resolve the child a hovered parent would produce. Adding below builds the
 * hierarchy downward: a semantic token extends the alias with a new segment,
 * and a group produces the literals it holds.
 */
export const getChildDraft = (parent: ParentNode): ChildDraftCheck => {
	const type = getChildComponentType(parent.data.componentType);
	const child: ParentNode = {
		id: "__draft__",
		data: {
			label: "",
			componentType: type,
			description: "",
			...(type === "token" ? { tokenKind: tokenKindBeneath(parent) } : {}),
		},
	};
	const check = canAssignParent(child, parent, []);
	// A variant hangs off its main component, so any other parent leaves it
	// incomplete until one is assigned.
	const requiresMainComponent = type === "variant" && parent.data.componentType !== "main-component";
	return { type, allowed: check.allowed, reason: check.reason, requiresMainComponent };
};

/**
 * Whether a variant still needs the main component it belongs to. A group is
 * only where a variant lives; its main component is what it belongs to, so a
 * draft without one can't be created.
 */
export const variantNeedsMainComponent = (parents: ParentNode[]): boolean => !parents.some((parent) => parent.data.componentType === "main-component");

/** A child type that can be created beneath a parent, with its availability. */
export interface ChildTypeOption {
	type: ComponentType;
	/** Whether the parent rules allow this child type. */
	allowed: boolean;
	/** Explanation when the type isn't allowed. */
	reason?: string;
	/** True when a variant child needs a main component parent before it can be created. */
	requiresMainComponent: boolean;
	/** For token children, the kind to default to. */
	tokenKind?: TokenKind;
}

const CHILD_CANDIDATE_TYPES: ComponentType[] = ["main-component", "variant", "sub-component", "token", "instance", "group"];

/** The token kind a new child token takes: a token extends the alias, a group holds literals. */
const tokenKindBeneath = (parent: ParentNode): TokenKind => (parent.data.componentType === "token" ? "semantic" : "literal");

/**
 * Enumerate every child type that could be created beneath `parent`, with its
 * availability. Token children continue the hierarchy: a token gains a segment
 * beneath it, and a group gains a literal.
 */
export const getChildTypeOptions = (parent: ParentNode): ChildTypeOption[] => {
	return CHILD_CANDIDATE_TYPES.map((type) => {
		const tokenKind: TokenKind | undefined = type === "token" ? tokenKindBeneath(parent) : undefined;
		const child: ParentNode = {
			id: "__draft__",
			data: {
				label: "",
				componentType: type,
				description: "",
				...(tokenKind ? { tokenKind } : {}),
			},
		};
		const check = canAssignParent(child, parent, []);
		const requiresMainComponent = type === "variant" && parent.data.componentType !== "main-component";
		return { type, allowed: check.allowed, reason: check.reason, requiresMainComponent, tokenKind };
	});
};

/** Whether a parent contributes to the structural breadcrumb. */
export const isStructuralParent = (parent: ParentNode): boolean => STRUCTURAL_TYPES.has(parent.data.componentType);

/**
 * Pick the parent that should drive a node's breadcrumb. Structural parents win,
 * so a node that also carries another parent still points at what contains it.
 */
export const getPrimaryParentId = (parents: ParentNode[]): string | null => {
	const structural = parents.find(isStructuralParent);
	return structural?.id ?? parents[0]?.id ?? null;
};

/**
 * Toggle a parent in the properties panel. A container parent (the group an
 * import produced) is added or removed on its own: it never competes with a
 * reference parent for a slot, so it can't push one out. Reference parents
 * follow the rule's slots: single-slot rules replace the existing reference,
 * multi-slot rules replace a full type slot or append.
 */
export const toggleParent = (child: ParentNode, parent: ParentNode, existingParents: ParentNode[]): ParentNode[] => {
	if (existingParents.some((candidate) => candidate.id === parent.id)) {
		return existingParents.filter((candidate) => candidate.id !== parent.id);
	}

	const rule = getParentRule(child.data);
	if (rule.maxTotal === 0) return existingParents;
	if (!isParentTypeAllowed(child, parent)) return existingParents;

	const containmentParents = existingParents.filter(isContainmentParent);
	const referenceParents = existingParents.filter((candidate) => !isContainmentParent(candidate));

	if (isContainmentParent(parent)) return [...referenceParents, parent];
	if (rule.maxTotal === 1) return [...containmentParents, parent];

	const maxForType = rule.allowed[parent.data.componentType] ?? 0;
	if (maxForType === 1) {
		return [...containmentParents, ...referenceParents.filter((candidate) => candidate.data.componentType !== parent.data.componentType), parent];
	}

	return [...existingParents, parent];
};
