import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import type { NormalizedCssToken } from "@/lib/cssTokenNormalize";
import { getEdgeColor } from "@/lib/connectionTypes";
import { DEFAULT_COLOR_THEME_ID, getColorThemeLabel } from "@/lib/colorThemes";
import { isSemanticToken } from "@/lib/tokenValues";
import { getVariableIdentityKey } from "@/lib/tokenScope";

const TOKEN_NODE_WIDTH = 200;
const TOKEN_NODE_HEIGHT = 60;
const GROUP_NODE_WIDTH = 220;
const GROUP_NODE_HEIGHT = 64;
/** Horizontal gap between the existing graph and a new import group. */
const IMPORT_GAP = 120;

export interface CssImportOptions {
	/** File name or `pasted` for the source stylesheet. */
	source: string;
	tokens: NormalizedCssToken[];
	nodes: Node<ComponentNodeData>[];
	edges: Edge[];
}

export interface CssImportResult {
	nodes: Node<ComponentNodeData>[];
	edges: Edge[];
	groupId: string;
	/** Tokens created by this import. */
	imported: number;
	/** Existing tokens whose values were updated. */
	updated: number;
	/** Existing tokens in the group that are no longer present in the CSS. */
	removed: number;
	warnings: string[];
}

/** Build a readable description that keeps the original CSS value and scope. */
const buildDescription = (token: NormalizedCssToken): string => {
	const lines = [`CSS value: ${token.raw}`, `Scope: ${token.scope}`];
	if (token.theme) lines.push(`Theme: ${token.theme}`);
	if (token.status !== "ready") {
		const reason = token.reasons.length > 0 ? ` (${token.reasons.join("; ")})` : "";
		lines.push(`Status: ${token.status}${reason}`);
	}
	if (token.aliasFallback) lines.push(`Fallback: ${token.aliasFallback}`);
	return lines.join("\n");
};

/** Describe a consolidated variable by what it is declared to be in each theme. */
const buildVariableDescription = (slots: ThemeSlot[]): string => {
	const values = slots.map((slot) => `${getColorThemeLabel(slot.themeId)}: ${slot.token.raw} (${slot.token.scope})`);
	const lines = [`CSS values: ${values.join("; ")}`];
	const reasons = [...new Set(slots.flatMap((slot) => slot.token.reasons))];
	if (reasons.length > 0) lines.push(`Status: ${slots[0].token.status} (${reasons.join("; ")})`);
	return lines.join("\n");
};

/** One theme's declaration of a variable: a value, or a reference to one. */
interface ThemeSlot {
	themeId: string;
	token: NormalizedCssToken;
}

/** The declaration that holds a value, once references have been followed. */
interface ValueSource {
	/** Variable whose declaration holds the value. */
	variable: string;
	themeId: string;
	declaration: NormalizedCssToken;
}

/** The theme a CSS declaration applies in; an unscoped one belongs to the default theme. */
const themeIdOf = (token: NormalizedCssToken): string => token.theme ?? DEFAULT_COLOR_THEME_ID;

/** Place a new import group to the right of everything already on the canvas. */
const findGroupPosition = (nodes: Node<ComponentNodeData>[]): { x: number; y: number } => {
	if (nodes.length === 0) return { x: 0, y: 0 };
	let maxX = Number.NEGATIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	for (const node of nodes) {
		const width = node.measured?.width ?? (typeof node.style?.width === "number" ? node.style.width : TOKEN_NODE_WIDTH);
		maxX = Math.max(maxX, node.position.x + width);
		minY = Math.min(minY, node.position.y);
	}
	return { x: maxX + IMPORT_GAP, y: minY };
};

/** Lay out the group subtree with Dagre and return top-left positions. */
const layoutGroup = (group: Node<ComponentNodeData>, members: Node<ComponentNodeData>[], groupEdges: Edge[]): Map<string, { x: number; y: number }> => {
	const graph = new dagre.graphlib.Graph();
	graph.setGraph({ rankdir: "LR", ranksep: 90, nodesep: 40, marginx: 20, marginy: 20 });
	graph.setDefaultEdgeLabel(() => ({}));
	graph.setNode(group.id, { width: GROUP_NODE_WIDTH, height: GROUP_NODE_HEIGHT });
	for (const node of members) graph.setNode(node.id, { width: TOKEN_NODE_WIDTH, height: TOKEN_NODE_HEIGHT });
	for (const edge of groupEdges) {
		if (graph.hasNode(edge.source) && graph.hasNode(edge.target)) graph.setEdge(edge.source, edge.target);
	}
	dagre.layout(graph);

	const positions = new Map<string, { x: number; y: number }>();
	for (const node of [group, ...members]) {
		const position = graph.node(node.id);
		if (!position) continue;
		const width = node.id === group.id ? GROUP_NODE_WIDTH : TOKEN_NODE_WIDTH;
		const height = node.id === group.id ? GROUP_NODE_HEIGHT : TOKEN_NODE_HEIGHT;
		positions.set(node.id, { x: position.x - width / 2, y: position.y - height / 2 });
	}
	return positions;
};

/**
 * Merge parsed CSS variables into the canvas graph.
 *
 * A variable is the unit, not a declaration: `--brand` declared in `:root` and
 * again in `.dark` is one variable with a value per theme, so it becomes one
 * semantic token whose alias maps each theme to its literal. A variable with a
 * single value of its own stays a literal, because that is what it is.
 *
 * `var()` references are followed to the declaration holding the value, resolved
 * in the theme they were declared in — so `.dark { --primary: var(--brand) }`
 * picks up `--brand`'s dark value, not its light one. A reference the stylesheet
 * never defines gets a placeholder literal so the alias still resolves, and a
 * warning names it.
 *
 * Identity is `(source, variable)` for an alias and `(source, variable, theme)`
 * for a literal, so re-importing the same file updates tokens in place.
 */
export const buildCssImport = ({ source, tokens, nodes, edges }: CssImportOptions): CssImportResult => {
	const warningSet = new Set<string>();
	const existingGroup = nodes.find((node) => node.data.componentType === "group" && node.data.tokenSource === source);
	const groupId = existingGroup?.id ?? `css-group-${Date.now()}`;
	const groupPosition = existingGroup?.position ?? findGroupPosition(nodes);
	const existingTokens = nodes.filter((node) => node.data.componentType === "token" && node.data.tokenSource === source);

	// Group the declarations by variable before anything is built. A later
	// declaration of the same theme wins, which is the file's own cascade.
	const slotsByName = new Map<string, ThemeSlot[]>();
	for (const token of [...tokens].sort((a, b) => a.sourceOrder - b.sourceOrder)) {
		const slots = slotsByName.get(token.name) ?? [];
		const slot: ThemeSlot = { themeId: themeIdOf(token), token };
		const index = slots.findIndex((existing) => existing.themeId === slot.themeId);
		if (index >= 0) slots[index] = slot;
		else slots.push(slot);
		slotsByName.set(token.name, slots);
	}

	/** The slot a variable fills for a theme, falling back to its default slot. */
	const slotFor = (name: string, themeId: string): ThemeSlot | undefined => {
		const slots = slotsByName.get(name);
		if (!slots) return undefined;
		return slots.find((slot) => slot.themeId === themeId) ?? slots.find((slot) => slot.themeId === DEFAULT_COLOR_THEME_ID);
	};

	/** The declaration that holds a slot's value, following references in the same theme. */
	const sourceFor = (slot: ThemeSlot, seen = new Set<string>()): ValueSource | undefined => {
		const key = `${getVariableIdentityKey(source, slot.token.name)}::${slot.themeId}`;
		if (seen.has(key)) return undefined;
		seen.add(key);

		if (slot.token.tokenKind === "literal") return { variable: slot.token.name, themeId: slot.themeId, declaration: slot.token };

		const target = slot.token.aliasOf ? slotFor(slot.token.aliasOf, slot.themeId) : undefined;
		return target ? sourceFor(target, seen) : undefined;
	};

	/** What a saved node stands for, so a re-import can find it again. */
	const nodeKey = (node: Node<ComponentNodeData>): string => {
		const variable = getVariableIdentityKey(source, node.data.tokenName ?? node.data.label);
		return isSemanticToken(node.data.tokenKind) ? `semantic:${variable}` : `literal:${variable}:${node.data.tokenTheme ?? DEFAULT_COLOR_THEME_ID}`;
	};

	/** Whether a saved node is the one that defines the default theme's value. */
	const definesDefault = (node: Node<ComponentNodeData>): boolean =>
		isSemanticToken(node.data.tokenKind) ? !!node.data.tokenThemeLiterals?.[DEFAULT_COLOR_THEME_ID] : (node.data.tokenTheme ?? DEFAULT_COLOR_THEME_ID) === DEFAULT_COLOR_THEME_ID;

	const existingByKey = new Map<string, Node<ComponentNodeData>>();
	for (const node of existingTokens) {
		const key = nodeKey(node);
		const current = existingByKey.get(key);
		// Two saved nodes share a key when a group was imported before variables were
		// consolidated (`primary` and `dark/primary`). Keep the default-theme one, so
		// the merged token inherits the base entry.
		if (!current || (!definesDefault(current) && definesDefault(node))) existingByKey.set(key, node);
	}

	// Labels stay unique within the import and avoid tokens outside it. Group tokens
	// are renamed freely: a re-import matches their identity, not their label.
	const usedLabels = new Set(nodes.filter((node) => !existingTokens.includes(node)).map((node) => node.data.label));
	const claimLabel = (base: string): string => {
		let label = base;
		let suffix = 2;
		while (usedLabels.has(label)) label = `${base}-${suffix++}`;
		usedLabels.add(label);
		return label;
	};

	const builtByKey = new Map<string, Node<ComponentNodeData>>();
	let updated = 0;

	/** The node for a key, reusing the saved one so a re-import keeps its id. */
	const nodeFor = (key: string, makeData: () => ComponentNodeData): Node<ComponentNodeData> => {
		const cached = builtByKey.get(key);
		if (cached) return cached;

		const existing = existingByKey.get(key);
		const data = makeData();
		const node: Node<ComponentNodeData> = existing
			? { ...existing, data: { ...existing.data, ...data } }
			: { id: `css-token-${Date.now()}-${builtByKey.size}`, type: "component", position: { x: 0, y: 0 }, data };
		if (existing) updated += 1;

		builtByKey.set(key, node);
		return node;
	};

	// One literal node per declaration that holds a value. Its label names the theme
	// when its variable has a value per theme, so the grid stays readable.
	const literalNodeFor = (value: ValueSource): Node<ComponentNodeData> =>
		nodeFor(`literal:${getVariableIdentityKey(source, value.variable)}:${value.themeId}`, () => {
			const perTheme = (slotsByName.get(value.variable)?.length ?? 1) > 1;
			const { declaration } = value;
			return {
				label: claimLabel(perTheme ? `${value.variable} (${getColorThemeLabel(value.themeId)})` : value.variable),
				componentType: "token",
				description: buildDescription(declaration),
				tokenKind: "literal",
				tokenType: declaration.tokenType,
				tokenSubType: declaration.tokenSubType,
				tokenValue: declaration.tokenValue,
				tokenFormat: declaration.tokenFormat,
				tokenScope: declaration.scope,
				tokenTheme: declaration.theme,
				tokenSource: source,
				tokenName: value.variable,
			};
		});

	// A variable the stylesheet references but never defines still needs a value to
	// point at, so it gets one placeholder literal, shared by every reference to it.
	const placeholderByTarget = new Map<string, Node<ComponentNodeData>>();
	const placeholderFor = (targetName: string, slot: ThemeSlot): Node<ComponentNodeData> => {
		const cached = placeholderByTarget.get(targetName);
		if (cached) return cached;

		const node = nodeFor(`literal:${getVariableIdentityKey(source, targetName)}:${DEFAULT_COLOR_THEME_ID}`, () => ({
			label: claimLabel(targetName),
			componentType: "token",
			description: `Referenced by ${slot.token.name} but not defined in the imported CSS.`,
			tokenKind: "literal",
			tokenValue: slot.token.aliasFallback,
			tokenScope: slot.token.scope,
			tokenTheme: DEFAULT_COLOR_THEME_ID,
			tokenSource: source,
			tokenName: targetName,
		}));
		placeholderByTarget.set(targetName, node);
		return node;
	};

	for (const [name, slots] of slotsByName) {
		// The literal each theme resolves to, or a placeholder when the reference
		// leads nowhere.
		const resolved = slots.flatMap((slot) => {
			const value = sourceFor(slot);
			if (value) return [{ themeId: slot.themeId, node: literalNodeFor(value) }];

			const targetName = slot.token.aliasOf;
			if (!targetName) return [];

			warningSet.add(`--${name} references --${targetName}, which this CSS doesn't define.`);
			return [{ themeId: slot.themeId, node: placeholderFor(targetName, slot) }];
		});

		// One value of its own is the token: there is no alias to name yet.
		if (slots.length === 1 && slots[0].token.tokenKind === "literal") continue;

		const defaultLiteralId = resolved.find((entry) => entry.themeId === DEFAULT_COLOR_THEME_ID)?.node.id;
		const mappings: Record<string, string> = {};
		if (defaultLiteralId) mappings[DEFAULT_COLOR_THEME_ID] = defaultLiteralId;
		for (const entry of resolved) {
			if (entry.themeId === DEFAULT_COLOR_THEME_ID) continue;
			// A theme that resolves to the default's literal follows the default, so it
			// needs no entry of its own.
			if (entry.node.id !== defaultLiteralId) mappings[entry.themeId] = entry.node.id;
		}

		nodeFor(`semantic:${getVariableIdentityKey(source, name)}`, () => ({
			label: claimLabel(name),
			componentType: "token",
			description: buildVariableDescription(slots),
			tokenKind: "semantic",
			tokenSegment: name,
			tokenType: resolved[0]?.node.data.tokenType ?? slots[0].token.tokenType,
			tokenSubType: resolved[0]?.node.data.tokenSubType ?? slots[0].token.tokenSubType,
			tokenThemeLiterals: mappings,
			tokenScope: slots[0].token.scope,
			tokenSource: source,
			tokenName: name,
		}));
	}

	const produced = [...builtByKey.values()];
	const producedIds = new Set(produced.map((node) => node.id));
	const variableNames = new Set(slotsByName.keys());

	// A group built before variables were consolidated can hold one variable once
	// per scope (`brand`, `dark/brand`). The variable now yields one token, so the
	// copies it replaced are dropped instead of left to double every alias.
	const droppedIds = new Set(existingTokens.filter((node) => !producedIds.has(node.id) && variableNames.has(node.data.tokenName ?? node.data.label)).map((node) => node.id));

	const groupNode: Node<ComponentNodeData> = existingGroup
		? { ...existingGroup, selected: true, data: { ...existingGroup.data, tokenSource: source } }
		: {
				id: groupId,
				type: "component",
				position: groupPosition,
				selected: true,
				data: {
					label: `CSS Import: ${source}`,
					componentType: "group",
					description: `Imported CSS custom properties from ${source}.`,
					tokenSource: source,
				},
			};

	// Merge the group's nodes by id so updated tokens replace their old copies.
	const groupNodeById = new Map<string, Node<ComponentNodeData>>();
	for (const node of existingTokens) if (!droppedIds.has(node.id)) groupNodeById.set(node.id, node);
	for (const node of produced) groupNodeById.set(node.id, node);
	const allGroupNodes = [...groupNodeById.values()];

	const groupNodeIds = new Set([groupId, ...allGroupNodes.map((node) => node.id)]);
	const groupTokenIds = new Set(allGroupNodes.map((node) => node.id));
	const groupEdges: Edge[] = [];
	const edgeIds = new Set<string>();
	const addEdge = (edge: Edge) => {
		if (edgeIds.has(edge.id)) return;
		edgeIds.add(edge.id);
		groupEdges.push(edge);
	};

	// A token chained under another segment is reachable through it, and a group
	// edge would compete with that parent, so leave it alone.
	const tokenIdsInGroup = new Set([...existingTokens.map((node) => node.id), ...producedIds]);
	const chainedTokenIds = new Set(edges.filter((edge) => tokenIdsInGroup.has(edge.source) && tokenIdsInGroup.has(edge.target)).map((edge) => edge.target));

	// Group membership edges keep every imported token reachable from the import
	// root. Existing group edges are dropped below and rebuilt here.
	for (const node of produced) {
		if (chainedTokenIds.has(node.id)) continue;
		addEdge({
			id: `css-edge-${groupId}-${node.id}`,
			source: groupId,
			target: node.id,
			type: "default",
			style: { stroke: getEdgeColor("group", "token") },
		});
	}

	const groupEdgesForLayout = edges.filter((edge) => groupNodeIds.has(edge.source) && groupNodeIds.has(edge.target));
	for (const edge of groupEdges) groupEdgesForLayout.push(edge);

	const positions = layoutGroup(groupNode, allGroupNodes, groupEdgesForLayout);
	const groupLayout = positions.get(groupId);
	const offsetX = groupLayout ? groupPosition.x - groupLayout.x : 0;
	const offsetY = groupLayout ? groupPosition.y - groupLayout.y : 0;

	const positionedGroupNodes = allGroupNodes.map((node) => {
		const position = positions.get(node.id);
		if (!position) return node;
		return { ...node, position: { x: position.x + offsetX, y: position.y + offsetY } };
	});
	const positionedGroup: Node<ComponentNodeData> = { ...groupNode, position: groupPosition };

	// Replace the group and its tokens, keep everything else untouched.
	const untouched = nodes.filter((node) => !groupNodeIds.has(node.id) && !droppedIds.has(node.id));
	const finalNodes = [...untouched, positionedGroup, ...positionedGroupNodes];

	// Drop stale group edges and reference edges, then add the new ones. A reference
	// edge between imported tokens is stale because a `var()` mapping is data now;
	// edges from variants or other nodes are preserved, as are group edges to tokens
	// the file no longer defines.
	const rewrittenIds = new Set([...producedIds, ...droppedIds]);
	const importedSemanticIds = new Set(produced.filter((node) => isSemanticToken(node.data.tokenKind)).map((node) => node.id));
	const keptEdges = edges.filter((edge) => {
		if (edge.source === groupId) return !rewrittenIds.has(edge.target);
		if (groupTokenIds.has(edge.source) && importedSemanticIds.has(edge.target)) return false;
		if (droppedIds.has(edge.source) || droppedIds.has(edge.target)) return false;
		return true;
	});
	const finalEdges = [...keptEdges, ...groupEdges];

	return {
		nodes: finalNodes,
		edges: finalEdges,
		groupId,
		imported: produced.length - updated,
		updated,
		removed: existingTokens.filter((node) => !producedIds.has(node.id)).length,
		warnings: [...warningSet],
	};
};
