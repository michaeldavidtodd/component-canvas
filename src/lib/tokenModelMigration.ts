import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData, TokenKind } from "@/types/component";
import { DEFAULT_COLOR_THEME_ID, isDefaultColorTheme } from "@/lib/colorThemes";
import { buildTokenParentMap } from "@/lib/semanticTokens";

/** A kind as it was saved before semantic tokens were called that. */
type StoredTokenKind = TokenKind | "alias";

/** A document's nodes and edges. */
export interface TokenDocument {
	nodes: Node<ComponentNodeData>[];
	edges: Edge[];
}

/**
 * Read a saved token kind, including the `alias` spelling the model used before.
 * Files and generated documents can still carry it.
 */
const storedKind = (data: ComponentNodeData): StoredTokenKind => data.tokenKind as StoredTokenKind;

/**
 * Bring a document saved under the old token model up to the current one.
 *
 * An alias used to be a single node holding the full dotted name and pointing at
 * a literal through an edge, with other themes stored beside it. Aliases are now
 * semantic tokens that name a literal per theme, so:
 *
 * - the incoming reference edge becomes the default theme's mapping,
 * - the stored name becomes the segment (the full name is still the alias, now
 *   read from the chain), and
 * - the reference edges are dropped, because a mapping is data rather than a
 *   relationship.
 *
 * Each converted token becomes its own root segment, so nothing is lost and the
 * names keep reading the same; splitting a name into a segment chain is an
 * editing choice, not something a migration should invent. Running this twice is
 * a no-op.
 *
 * It also writes down the kind of a token that never had one. Those tokens held
 * values, so they are literals; semantic is the default kind only for tokens
 * created from now on, and an unset kind would otherwise read as semantic and
 * leave the value with nowhere to go.
 */
export const migrateTokenModel = ({ nodes, edges }: TokenDocument): TokenDocument => {
	const tokensById = new Map(nodes.filter((node) => node.data.componentType === "token").map((node) => [node.id, node]));
	const legacyAliasIds = new Set([...tokensById.values()].filter((node) => storedKind(node.data) === "alias").map((node) => node.id));
	const unsetKindIds = new Set([...tokensById.values()].filter((node) => node.data.tokenKind !== "semantic" && node.data.tokenKind !== "literal" && !legacyAliasIds.has(node.id)).map((node) => node.id));
	if (legacyAliasIds.size === 0 && unsetKindIds.size === 0) return { nodes, edges };

	const parentIdByNodeId = buildTokenParentMap(edges);

	/** The token an old alias followed in a theme: its own value, else its edge. */
	const targetIdForTheme = (node: Node<ComponentNodeData>, themeId: string): string | undefined =>
		(isDefaultColorTheme(themeId) ? undefined : node.data.tokenThemeLiterals?.[themeId]) ?? parentIdByNodeId.get(node.id);

	/** The literal an old alias chain reached in a theme. */
	const literalIdForTheme = (node: Node<ComponentNodeData>, themeId: string): string | undefined => {
		const seen = new Set<string>();
		let currentId = targetIdForTheme(node, themeId);

		while (currentId && !seen.has(currentId)) {
			seen.add(currentId);

			const target = tokensById.get(currentId);
			if (!target) return undefined;
			if (storedKind(target.data) !== "alias") return currentId;

			currentId = targetIdForTheme(target, themeId);
		}

		return undefined;
	};

	const mappingsByNodeId = new Map<string, Record<string, string>>();
	for (const nodeId of legacyAliasIds) {
		const node = tokensById.get(nodeId);
		if (!node) continue;

		// The default theme comes from the edge, every other theme from its stored
		// value, so both are resolved the same way.
		const themeIds = new Set([DEFAULT_COLOR_THEME_ID, ...Object.keys(node.data.tokenThemeLiterals ?? {})]);
		const mappings: Record<string, string> = {};
		for (const themeId of themeIds) {
			const literalId = literalIdForTheme(node, themeId);
			if (literalId) mappings[themeId] = literalId;
		}

		if (Object.keys(mappings).length > 0) mappingsByNodeId.set(nodeId, mappings);
	}

	const migratedNodes = nodes.map((node): Node<ComponentNodeData> => {
		if (unsetKindIds.has(node.id)) return { ...node, data: { ...node.data, tokenKind: "literal" } };
		if (!legacyAliasIds.has(node.id)) return node;

		const data: ComponentNodeData = {
			...node.data,
			tokenKind: "semantic",
			tokenSegment: (typeof node.data.tokenAlias === "string" ? node.data.tokenAlias.trim() : "") || node.data.label,
			tokenThemeLiterals: mappingsByNodeId.get(node.id),
		};
		delete (data as Record<string, unknown>).tokenAlias;

		// The edge that made the literal a parent is now the mapping above.
		if (node.data.parentId && tokensById.has(node.data.parentId)) data.parentId = null;

		return { ...node, data };
	});

	// A token pointing at a converted alias was a reference, not a parent.
	const migratedEdges = edges.filter((edge) => !(legacyAliasIds.has(edge.target) && tokensById.has(edge.source)));

	return { nodes: migratedNodes, edges: migratedEdges };
};