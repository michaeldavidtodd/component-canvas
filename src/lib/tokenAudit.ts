import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import type { Operation } from "@/lib/documentOperations";
import { getNodeValidationIssues } from "@/lib/nodeValidation";
import { DEFAULT_COLOR_THEME_ID, getColorThemeLabel, listColorThemes } from "@/lib/colorThemes";
import { listPaletteSwatchIds } from "@/lib/colorPalettes";
import { getDefaultTokenFormat, isSemanticToken } from "@/lib/tokenValues";
import { listBranchTokenIds } from "@/lib/semanticTokens";
import { resolveTokenColor } from "@/lib/tokenColors";
import { getVariantColorLabel, isThemeOverride, listAssignableColorTokens } from "@/lib/variantColors";

/** How serious a finding is. Errors make a token invalid; warnings suggest cleanup; info is context. */
export type AuditSeverity = "error" | "warning" | "info";

/** Stable ids so the token health panel and the agent can refer to a check. */
export type AuditCheckId =
	| "invalid-value"
	| "unused-theme-value"
	| "unused-token"
	| "semantic-preferred"
	| "duplicate-value"
	| "mixed-formats";

/**
 * A change that resolves a finding. Only findings whose fix is unambiguous carry
 * one; anything requiring a judgement call (a new value, which duplicate to keep)
 * is left for the agent to propose.
 */
export interface AuditFix {
	/** Action-phrased, and used as the label of the button that applies it. */
	summary: string;
	operations: Operation[];
}

export interface AuditFinding {
	check: AuditCheckId;
	severity: AuditSeverity;
	/** Human-readable summary shown in the token health panel. */
	message: string;
	/**
	 * Token names the message mentions, so wherever the message is shown they can be
	 * set as inline code.
	 */
	tokenNames: string[];
	/** Every node the finding applies to. */
	nodeIds: string[];
	/** Set when the finding can be resolved without a judgement call. */
	fix?: AuditFix;
}

type TokenNode = Node<ComponentNodeData>;

const SEVERITY_RANK: Record<AuditSeverity, number> = { error: 0, warning: 1, info: 2 };

/** The format a literal token is expressed in, falling back to its type's default. */
const resolveFormat = (data: ComponentNodeData): string | undefined =>
	data.tokenFormat ?? (data.tokenType ? getDefaultTokenFormat(data.tokenType) : undefined);

/**
 * Every token something else points at: a token used as a parent, a literal a
 * theme value maps to, or a token a variant's color role maps to.
 */
const findUsedTokenIds = (nodes: TokenNode[], edges: Edge[], tokenIds: ReadonlySet<string>): Set<string> => {
	const used = new Set<string>();

	for (const edge of edges) {
		if (tokenIds.has(edge.source)) used.add(edge.source);
	}

	for (const node of nodes) {
		if (node.data.parentId) used.add(node.data.parentId);
		for (const literalId of Object.values(node.data.tokenThemeLiterals ?? {})) used.add(literalId);
		for (const color of node.data.variantColors ?? []) {
			if (color.tokenId) used.add(color.tokenId);
		}
	}

	return used;
};

/**
 * Run the deterministic token checks.
 *
 * These are the facts an AI review needs to be grounded in. Each finding is
 * computed from the document, so the agent explains and proposes fixes rather
 * than inventing problems. Findings are ordered by severity, most serious first.
 *
 * The token model behind them: semantic tokens chain into an alias and map that
 * alias to a literal per theme, so an alias with no default value resolves to
 * nothing, and values parked on a branch segment are never read.
 */
export const auditTokenMap = (nodes: TokenNode[], edges: Edge[] = []): AuditFinding[] => {
	const findings: AuditFinding[] = [];
	const tokens = nodes.filter((node) => node.data.componentType === "token");
	const tokenById = new Map(tokens.map((node) => [node.id, node]));
	const tokenIds = new Set(tokenById.keys());
	const usedTokenIds = findUsedTokenIds(nodes, edges, tokenIds);
	// A palette swatch is a definition, not a reference: it is only "used" once
	// something maps to it. Reporting the whole palette as unused would bury the
	// findings that matter.
	const paletteSwatchIds = listPaletteSwatchIds(nodes);
	// A segment with children contributes a name, not a value: anything mapped on
	// it can never be read.
	const branchIds = listBranchTokenIds(tokens, edges);
	// Roles map to tokens, so a deleted token can't be told from a missing one
	// without the assignable set.
	const assignableById = new Map(listAssignableColorTokens(nodes, edges).map((token) => [token.id, token]));
	const colorTokenIds = new Set(assignableById.keys());
	const themeIds = listColorThemes(nodes.map((node) => node.data)).map((theme) => theme.id);

	for (const node of tokens) {
		const data = node.data;

		for (const issue of getNodeValidationIssues(node, { colorTokenIds, tokenLookup: tokenById, branchTokenIds: branchIds })) {
			findings.push({
				check: "invalid-value",
				severity: "error",
				// The field names which theme a mapping belongs to, so it has to be in
				// the message; a value issue is about the only field a literal has.
				message: issue.field === "Value" ? `${data.label}: ${issue.message}` : `${data.label} (${issue.field}): ${issue.message}`,
				tokenNames: [data.label],
				nodeIds: [node.id],
			});
		}

		const themeValues = Object.entries(data.tokenThemeLiterals ?? {});
		if (themeValues.length > 0 && branchIds.has(node.id)) {
			findings.push({
				check: "unused-theme-value",
				severity: "warning",
				message: `${data.label} has segments beneath it, so its ${themeValues.map(([themeId]) => getColorThemeLabel(themeId)).join(" and ")} value is never read. Map values on the nodes beneath it instead.`,
				tokenNames: [data.label],
				nodeIds: [node.id],
				fix: { summary: `Clear ${data.label}'s values`, operations: [{ op: "updateNode", nodeId: node.id, data: { tokenThemeLiterals: undefined } }] },
			});
		}

		if (!usedTokenIds.has(node.id) && !paletteSwatchIds.has(node.id)) {
			findings.push({
				check: "unused-token",
				severity: "warning",
				message: `${data.label} isn't used by any variant or token.`,
				tokenNames: [data.label],
				nodeIds: [node.id],
				fix: { summary: `Remove ${data.label}`, operations: [{ op: "deleteNode", nodeId: node.id }] },
			});
		}
	}

	// Roles that point straight at a literal. A semantic alias keeps the role
	// meaningful when the value changes and follows the theme, so name the alias to
	// use when one exists — the one resolving to that literal in that theme.
	const semanticByThemeLiteralId = new Map<string, string>();
	for (const token of assignableById.values()) {
		if (!token.isSemantic) continue;
		for (const themeId of themeIds) {
			const resolution = resolveTokenColor(token.id, tokenById, themeId);
			if (!resolution) continue;
			const key = `${themeId}::${resolution.literalId}`;
			if (!semanticByThemeLiteralId.has(key)) semanticByThemeLiteralId.set(key, token.label);
		}
	}

	for (const node of nodes) {
		if (node.data.componentType !== "variant") continue;

		for (const color of node.data.variantColors ?? []) {
			const token = assignableById.get(color.tokenId);
			if (!token || token.isSemantic) continue;

			const themeId = color.themeId ?? DEFAULT_COLOR_THEME_ID;
			const alias = semanticByThemeLiteralId.get(`${themeId}::${token.literalId}`);
			const theme = isThemeOverride(color) ? ` in the ${getColorThemeLabel(themeId)} theme` : "";
			findings.push({
				check: "semantic-preferred",
				severity: "info",
				message: alias
					? `${node.data.label}'s ${getVariantColorLabel(color)}${theme} maps to the literal ${token.label}. Map it to the semantic ${alias} instead.`
					: `${node.data.label}'s ${getVariantColorLabel(color)}${theme} maps straight to the literal ${token.label}. Add a semantic token for it and map the role to that.`,
				tokenNames: [token.label],
				nodeIds: [node.id, token.id],
			});
		}
	}

	const byValue = new Map<string, TokenNode[]>();
	for (const node of tokens) {
		const data = node.data;
		if (isSemanticToken(data.tokenKind) || !data.tokenValue) continue;
		// Two hues meeting at the same value is the shape of a palette, not a
		// duplicate to clean up.
		if (paletteSwatchIds.has(node.id)) continue;
		const key = `${data.tokenType ?? ""}::${resolveFormat(data) ?? ""}::${data.tokenValue.trim()}`;
		const group = byValue.get(key);
		if (group) group.push(node);
		else byValue.set(key, [node]);
	}
	for (const group of byValue.values()) {
		if (group.length < 2) continue;
		findings.push({
			check: "duplicate-value",
			severity: "info",
			message: `${group.length} tokens share the value ${group[0].data.tokenValue}.`,
			tokenNames: [],
			nodeIds: group.map((node) => node.id),
		});
	}

	const formatsByType = new Map<string, Set<string>>();
	for (const node of tokens) {
		const data = node.data;
		if (isSemanticToken(data.tokenKind) || !data.tokenType) continue;
		const format = resolveFormat(data);
		if (!format) continue;
		const formats = formatsByType.get(data.tokenType) ?? new Set<string>();
		formats.add(format);
		formatsByType.set(data.tokenType, formats);
	}
	for (const [tokenType, formats] of formatsByType) {
		if (formats.size < 2) continue;
		findings.push({
			check: "mixed-formats",
			severity: "info",
			message: `${tokenType} tokens use more than one format (${[...formats].join(", ")}).`,
			tokenNames: [],
			nodeIds: tokens.filter((node) => node.data.tokenType === tokenType).map((node) => node.id),
		});
	}

	return findings.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
};
