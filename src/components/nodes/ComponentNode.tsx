import { memo, useState, useCallback, useRef, useEffect, useLayoutEffect, type CSSProperties } from "react";
import { Handle, Position, useReactFlow, useStore, NodeResizeControl, ResizeControlVariant, type Edge, type Node, type NodeProps, type ResizeDragEvent, type ResizeParams } from "@xyflow/react";
import { ComponentType, ComponentNodeData } from "@/types/component";
import { Plus, ExternalLink } from "lucide-react";
import { getComponentBgClass, getComponentBorderClass, getComponentIcon, getComponentTextClass, getEdgeColor, getChildComponentType, getNodeTypeLabel } from "@/lib/componentTypes";
import { formatTokenValue, getDefaultTokenFormat, isColorToken, isSemanticToken, toCssColor } from "@/lib/tokenValues";
import { EMPTY_TITLE_LAYERS, getAncestorChain, titleLayersEqual, type TitleLayer } from "@/lib/nodeHierarchy";
import type { VariantColorRow } from "@/lib/variantColors";
import { mergeVariantColorThemes, resolveVariantColorRows, variantColorRowsEqual } from "@/lib/variantColors";
import { DEFAULT_COLOR_THEME_ID } from "@/lib/colorThemes";
import { getTokenNames, getTokenPathFromEdges } from "@/lib/semanticTokens";
import { resolveTokenColor } from "@/lib/tokenColors";
import { canAssignParent, getChildDraft, type ParentNode } from "@/lib/parentRules";
import { useColorThemes } from "@/hooks/color-theme-context";
import { useCanvasDetailLevel } from "@/hooks/canvas-simplification-context";
import { openExternal } from "@/lib/openExternal";

/** Widest an untouched card grows before its content wraps. */
const DEFAULT_MAX_WIDTH = 200;

/** What a semantic token resolves to in one theme. */
interface TokenThemeValue {
	id: string;
	label: string;
	swatch: string | null;
	/** The palette cell it imports, when it imports one. */
	swatchLabel?: string;
}

const EMPTY_THEME_VALUES: TokenThemeValue[] = [];
/** One row set per theme, in the plan's theme order. */
const EMPTY_ROWS_BY_THEME: VariantColorRow[][] = [];

const tokenThemeValuesEqual = (a: TokenThemeValue[], b: TokenThemeValue[]): boolean =>
	a.length === b.length && a.every((value, index) => value.id === b[index].id && value.label === b[index].label && value.swatch === b[index].swatch && value.swatchLabel === b[index].swatchLabel);

const rowsByThemeEqual = (a: VariantColorRow[][], b: VariantColorRow[][]): boolean => a.length === b.length && a.every((rows, index) => variantColorRowsEqual(rows, b[index]));

/** The stroke colours of the edges attached to a node's top and bottom handles. */
interface HandleColors {
	top?: string;
	bottom?: string;
}

const EMPTY_HANDLE_COLORS: HandleColors = {};

const handleColorsEqual = (a: HandleColors, b: HandleColors): boolean => a.top === b.top && a.bottom === b.bottom;

/**
 * Handle tints for every card, built once per `edges` array.
 *
 * The selector body runs for every mounted card on every store update, so it
 * cannot walk the edge list: that would be O(nodes × edges) per frame while
 * dragging. React Flow keeps `edges` identity stable until the edges really
 * change, so caching on it turns that into one O(edges) pass per edit.
 */
const handleColorsByEdges = new WeakMap<readonly Edge[], Map<string, HandleColors>>();

const buildHandleColors = (edges: readonly Edge[]): Map<string, HandleColors> => {
	const byNode = new Map<string, HandleColors>();
	for (const edge of edges) {
		const stroke = typeof edge.style?.stroke === "string" ? edge.style.stroke : undefined;
		if (!stroke) continue;
		// The first edge that carries a stroke on a side sets that side's tint.
		const target = byNode.get(edge.target);
		if (!target?.top) byNode.set(edge.target, { ...target, top: stroke });
		const source = byNode.get(edge.source);
		if (!source?.bottom) byNode.set(edge.source, { ...source, bottom: stroke });
	}
	return byNode;
};

const selectHandleColors = (edges: readonly Edge[], id: string): HandleColors => {
	let byNode = handleColorsByEdges.get(edges);
	if (!byNode) {
		byNode = buildHandleColors(edges);
		handleColorsByEdges.set(edges, byNode);
	}
	return byNode.get(id) ?? EMPTY_HANDLE_COLORS;
};

/** Tint a handle's border with the edge colour it carries, leaving the default when it has none. */
const getHandleStyle = (color: string | undefined): CSSProperties | undefined => (color ? ({ "--handle-color": color } as CSSProperties) : undefined);

export const ComponentNode = memo(({ data, selected, id, selectable, isConnectable }: NodeProps<Node<ComponentNodeData>>) => {
	const cardRef = useRef<HTMLDivElement>(null);
	const { setNodes, setEdges, getNodes, getEdges } = useReactFlow();

	// Simplified at a distance: below full zoom the card drops the detail the
	// zoom has made illegible, along with the per-frame store work feeding it.
	const detailLevel = useCanvasDetailLevel();
	const isFullDetail = detailLevel === "full";

	// A handle's ring takes the colour of the edge it carries, so a token's gold
	// connection reads at the handle instead of the neutral border. A side with no
	// edge keeps the default border.
	const handleColors = useStore((s) => (isFullDetail ? selectHandleColors(s.edges, id) : EMPTY_HANDLE_COLORS), handleColorsEqual);

	// The canvas lock (Controls) clears `selectable`, so treat that as read-only.
	const isLocked = !selectable;

	// The card fits its content up to a width cap chosen with the resize handle.
	// Its own content still sets the floor, so the cap can never squash the card
	// below the widest unbreakable piece.
	const defaultMaxWidth = typeof data.maxWidth === "number" ? data.maxWidth : DEFAULT_MAX_WIDTH;
	const [widthCap, setWidthCap] = useState(defaultMaxWidth);
	const [minCardWidth, setMinCardWidth] = useState(160);
	const [maxCardWidth, setMaxCardWidth] = useState(DEFAULT_MAX_WIDTH);

	useEffect(() => {
		setWidthCap((current) => (current === defaultMaxWidth ? current : defaultMaxWidth));
	}, [defaultMaxWidth]);


	const clampWidth = useCallback(
		(width: number) => Math.min(maxCardWidth, Math.max(minCardWidth, Math.round(width))),
		[maxCardWidth, minCardWidth],
	);

	// Track the cap locally while dragging so the node's data is not rewritten on
	// every pointer move; the chosen cap is committed once the drag ends.
	const handleResize = useCallback(
		(_: ResizeDragEvent, { width }: ResizeParams) => {
			if (width === undefined) return;
			setWidthCap(clampWidth(width));
		},
		[clampWidth],
	);

	const handleResizeEnd = useCallback(
		(_: ResizeDragEvent, { width }: ResizeParams) => {
			if (width === undefined) return;
			const next = clampWidth(width);
			setWidthCap(next);
			setNodes((nodes) =>
				nodes.map((node) => {
					if (node.id !== id || (node.data as ComponentNodeData).maxWidth === next) return node;
					return { ...node, data: { ...node.data, maxWidth: next } };
				}),
			);
		},
		[clampWidth, id, setNodes],
	);

	// Variants and sub-components show their structural ancestors as a breadcrumb title.
	const showsAncestorChain = data.componentType === "variant" || data.componentType === "sub-component";
	const ancestorChain = useStore((s) => (showsAncestorChain && isFullDetail ? getAncestorChain(id, s.nodeLookup, s.edges) : EMPTY_TITLE_LAYERS), titleLayersEqual);
	const titleLayers: TitleLayer[] | null =
		showsAncestorChain && ancestorChain.length > 0 ? [...ancestorChain, { id, label: data.label, componentType: data.componentType }] : null;

	// Highlight variants whose parent is the currently selected main component.
	const selectedMainComponentId = useStore((s) => {
		const selectedMain = s.nodes.find((node) => node.selected && (node.data as ComponentNodeData).componentType === "main-component");
		return selectedMain?.id;
	});
	const immediateParentId = ancestorChain[ancestorChain.length - 1]?.id;
	const isChildOfSelectedMain = data.componentType === "variant" && selectedMainComponentId !== undefined && immediateParentId === selectedMainComponentId;

	const NodeIcon = getComponentIcon(data.componentType);
	// Adding below is only offered where the parent rules allow a child, so a
	// literal token (which nothing can hang beneath) has no add button.
	const canAddChild = isFullDetail && getChildDraft({ id, data }).allowed;

	// Adding above creates a parent node, so the button is hidden unless the edge it
	// would create is allowed: a node already in a group, or one whose reference slot
	// is full, stays closed. Above a literal, the new token maps to it without an
	// edge, which is always offered.
	const canAddParent = useStore((s) => {
		if (!isFullDetail) return false;
		const isToken = data.componentType === "token";
		if (isToken && !isSemanticToken(data.tokenKind)) return true;
		// A main component or group only allows a group parent, so that is what the
		// button creates above one.
		const newType: ComponentType = isToken ? "token" : data.componentType === "main-component" || data.componentType === "group" ? "group" : "main-component";
		const newNode: ParentNode = {
			id: "__parent__",
			data: { label: "", componentType: newType, description: "", ...(newType === "token" ? { tokenKind: "semantic" as const } : {}) },
		};
		const currentParents = s.edges
			.filter((edge) => edge.target === id)
			.map((edge) => s.nodeLookup.get(edge.source))
			.filter((node): node is NonNullable<typeof node> => !!node)
			.map((node) => ({ id: node.id, data: node.data as ComponentNodeData }));
		return canAssignParent({ id, data }, newNode, currentParents).allowed;
	});

	// Fall back to the token type's default notation for nodes saved before formats existed.
	const tokenFormat = data.tokenFormat ?? (data.tokenType ? getDefaultTokenFormat(data.tokenType) : undefined);
	const tokenIsSemantic = isSemanticToken(data.tokenKind);
	// The canvas shows every theme at once, so a node reads the plan's theme list
	// rather than one previewed selection.
	const colorThemes = useColorThemes();
	// The full alias: every segment above this token joined onto its own. Read
	// through the store so a card follows a parent segment being renamed.
	const tokenPath = useStore((s) => (data.componentType === "token" && tokenIsSemantic && isFullDetail ? getTokenPathFromEdges(id, s.nodeLookup, s.edges) : data.label));
	// The card titles a token by the one segment it adds and sets the full alias
	// beneath it only when the chain makes that name longer than the segment.
	const tokenNames = getTokenNames(data, tokenPath);
	// What the alias resolves to in each theme, so the node shows both values
	// instead of one and a switch.
	const tokenThemeValues = useStore((s) => {
		if (data.componentType !== "token" || !tokenIsSemantic || !isFullDetail) return EMPTY_THEME_VALUES;
		return colorThemes.map((theme) => {
			const resolution = resolveTokenColor(id, s.nodeLookup, theme.id);
			return { id: theme.id, label: theme.label, swatch: resolution?.swatch ?? null, swatchLabel: resolution?.swatchLabel };
		});
	}, tokenThemeValuesEqual);
	// A semantic token declares no type of its own, so the footer reads the one its
	// mapping resolves to; an unmapped one simply has no footer yet.
	const tokenResolvedType = useStore((s) => (data.componentType === "token" && tokenIsSemantic && isFullDetail ? resolveTokenColor(id, s.nodeLookup)?.tokenType : undefined));
	const tokenTypeLabel = data.tokenType ?? tokenResolvedType;
	const tokenSwatchColor = isColorToken(data.tokenType) ? toCssColor(data.tokenValue, tokenFormat) : null;
	// Only literal tokens carry a value; a semantic token shows what its alias
	// resolves to instead.
	const tokenValueLabel = !tokenIsSemantic && data.tokenValue ? formatTokenValue(data.tokenValue, tokenFormat) : undefined;
	// A variant maps each color role to a token; resolve those for every theme, so a
	// row carries one swatch per theme. Reading them through the store keeps the
	// node current when a token is renamed or a theme value changes.
	const variantColorRowsByTheme = useStore(
		(s) => (data.componentType === "variant" && data.variantColors?.length && isFullDetail ? colorThemes.map((theme) => resolveVariantColorRows(data.variantColors, s.nodeLookup, s.edges, theme.id)) : EMPTY_ROWS_BY_THEME),
		rowsByThemeEqual,
	);
	// Every theme resolves the same roles, so the first theme's rows set the rows;
	// each row carries one cell per theme.
	const variantColorRows = mergeVariantColorThemes(variantColorRowsByTheme);

	// Intrinsic widths depend on the content, so re-measure when the content
	// changes — not on every render: this sits in a card that renders once per
	// node, and the reads below force a synchronous layout each time. Every
	// value that can change what the card draws is a dependency; `data` keeps
	// its identity while a node is dragged, so dragging no longer re-measures.
	useLayoutEffect(() => {
		if (!isFullDetail || !selected) return;
		const card = cardRef.current;
		if (!card) return;
		// Lay the card out at its intrinsic widths for two synchronous reads, then
		// restore the real width. These are the sizes the content itself allows.
		const previousWidth = card.style.width;
		const previousMaxWidth = card.style.maxWidth;
		card.style.maxWidth = "none";
		card.style.width = "min-content";
		const minContent = Math.ceil(card.offsetWidth);
		card.style.width = "max-content";
		const maxContent = Math.ceil(card.offsetWidth);
		card.style.width = previousWidth;
		card.style.maxWidth = previousMaxWidth;
		setMinCardWidth((current) => (current === minContent ? current : minContent));
		setMaxCardWidth((current) => (current === maxContent ? current : maxContent));
	}, [isFullDetail, selected, data, ancestorChain, tokenPath, tokenTypeLabel, tokenThemeValues, variantColorRows]);

	const addNode = useCallback(
		(side: "top" | "bottom") => {
			const nodes = getNodes();
			const edges = getEdges();
			const currentNode = nodes.find((n) => n.id === id);

			if (!currentNode) return;

			// Generate new node ID
			const newId = `node-${Date.now()}`;

			// Calculate position based on side
			const offsetY = side === "top" ? -150 : 150;
			const newPosition = {
				x: currentNode.position.x,
				y: currentNode.position.y + offsetY,
			};

			// Adding below builds the hierarchy downward, so the child's type follows
			// from its parent. Adding above creates a new root main component, or — for a
			// token — the parent segment its alias chains onto.
			const currentType = currentNode.data.componentType as ComponentType;
			const currentData = currentNode.data as ComponentNodeData;
			const isTokenCurrent = currentType === "token";
			// Adding above a literal names the value it holds: the new semantic token maps
			// to it, rather than chaining onto it as if it were a segment.
			const namesLiteral = side === "top" && isTokenCurrent && !isSemanticToken(currentData.tokenKind);
			// Adding above a main component or group creates the only parent either allows: a group.
			const newType: ComponentType =
				side === "bottom"
					? getChildComponentType(currentType)
					: isTokenCurrent
						? "token"
						: currentType === "main-component" || currentType === "group"
							? "group"
							: "main-component";

			// Create new node with selected: true and proper dimensions
			const newNode = {
				id: newId,
				type: "component",
				position: newPosition,
				selected: true,
				data: {
					label: "New Node",
					componentType: newType,
					description: "",
					// A token added beside another token continues the semantic layer; the
					// literal is what the alias ultimately resolves to.
					...(newType === "token" ? { tokenKind: "semantic" as const } : {}),
					...(namesLiteral ? { tokenType: currentData.tokenType, tokenThemeLiterals: { [DEFAULT_COLOR_THEME_ID]: currentNode.id } } : {}),
				},
			};

			// Use same color logic as onConnect
			const strokeColor = getEdgeColor(currentType, newType);

			// Create new edge
			const newEdge = {
				id: `edge-${Date.now()}`,
				source: side === "top" ? newId : currentNode.id,
				target: side === "top" ? currentNode.id : newId,
				type: "default",
				style: { stroke: strokeColor },
			};

			// Deselect all existing nodes and add the new selected node.
			// When a new parent is added above a variant, persist the relationship.
			setNodes((nodes) => [
				...nodes.map((n) => {
					const updated = { ...n, selected: false };
					if (side === "top" && n.id === currentNode.id && currentType === "variant") {
						return { ...updated, data: { ...n.data, parentId: newId } };
					}
					return updated;
				}),
				newNode,
			]);
			setEdges((edges) => (namesLiteral ? edges : [...edges, newEdge]));

			// Dispatch custom event to notify parent component of selection
			setTimeout(() => {
				window.dispatchEvent(
					new CustomEvent("nodeCreated", {
						detail: { node: newNode },
					}),
				);
			}, 0);
		},
		[id, setNodes, setEdges, getNodes, getEdges],
	);

	const ariaLabel = `${getNodeTypeLabel(data.componentType, data.tokenKind).replace(/\b\w/g, (c) => c.toUpperCase())}: ${data.label}`;

	// The smallest zoom has room for the icon alone: a type-coloured glyph that
	// keeps each node readable as a mark on the map. The color bar and buttons
	// go; the handles stay mounted but invisible, because React Flow drops a
	// connection whose handle is missing — the stroke has to keep routing.
	if (detailLevel === "icon") {
		return (
			<div
				role="group"
				aria-label={ariaLabel}
				data-component-type={data.componentType}
				data-highlighted={isChildOfSelectedMain || undefined}
				className={`relative flex size-8 items-center justify-center rounded-lg border-2 bg-workspace shadow-sm transition-colors duration-200
       			${selected ? getComponentBorderClass(data.componentType) : isChildOfSelectedMain ? "border-component-main ring-2 ring-component-main" : "border-border"}`}
			>
				<div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 flex w-8 h-8 items-center justify-center">
					<Handle type="target" position={Position.Top} isConnectable={false} className="w-3! h-3! opacity-0" />
				</div>
				<NodeIcon className={`size-4 ${getComponentTextClass(data.componentType)}`} aria-hidden="true" />
				<div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 flex w-8 h-8 items-center justify-center">
					<Handle type="source" position={Position.Bottom} isConnectable={false} className="w-3! h-3! opacity-0" />
				</div>
			</div>
		);
	}

	// Mid zoom keeps the card's identity — color bar, title, type icon — and drops
	// the detail rows and buttons that no longer read or reach. As at icon zoom,
	// the handles stay mounted but invisible so connections keep their route.
	if (detailLevel === "compact") {
		return (
			<div
				ref={cardRef}
				role="group"
				aria-label={ariaLabel}
				data-component-type={data.componentType}
				data-highlighted={isChildOfSelectedMain || undefined}
				style={{ maxWidth: widthCap }}
				className={`relative w-fit min-w-min bg-workspace border-2 rounded-lg shadow-md transition-colors duration-200
       			${selected ? getComponentBorderClass(data.componentType) : isChildOfSelectedMain ? "border-component-main ring-2 ring-component-main" : "border-border"}`}
			>
				<div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 flex w-8 h-8 items-center justify-center">
					<Handle type="target" position={Position.Top} isConnectable={false} className="w-3! h-3! opacity-0" />
				</div>
				<div className={`w-full h-0.5 rounded-t-lg ${getComponentBgClass(data.componentType)}`}></div>
				<div className="flex items-center justify-between gap-2 px-3 py-2 pb-3">
					<h3 className={`min-w-0 font-medium text-sm text-foreground leading-tight break-words${tokenIsSemantic ? " font-mono" : ""}`}>{tokenNames.title}</h3>
					<div className={`shrink-0 p-1 rounded-md flex items-center ${getComponentTextClass(data.componentType)}`}>
						<NodeIcon className="size-3" aria-hidden="true" />
					</div>
				</div>
				<div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 flex w-8 h-8 items-center justify-center">
					<Handle type="source" position={Position.Bottom} isConnectable={false} className="w-3! h-3! opacity-0" />
				</div>
			</div>
		);
	}

	// The card is the element React Flow measures: it shrink-wraps its content
	// (bounded by the width cap), so the minimap and selection geometry match
	// what is on screen.
	return (
		<div
			ref={cardRef}
			role="group"
			aria-label={ariaLabel}
			data-component-type={data.componentType}
			data-highlighted={isChildOfSelectedMain || undefined}
			style={{ maxWidth: widthCap }}
			className={`relative w-fit min-w-min bg-workspace border-2 rounded-lg shadow-md
       	${selected ? getComponentBorderClass(data.componentType) : isChildOfSelectedMain ? "border-component-main ring-2 ring-component-main" : "border-border"}
       	transition-colors duration-200 group`}
		>
			{selected && !isLocked && (
				<>
					<NodeResizeControl position="left" variant={ResizeControlVariant.Line} resizeDirection="horizontal" minWidth={minCardWidth} maxWidth={maxCardWidth} onResize={handleResize} onResizeEnd={handleResizeEnd} />
					<NodeResizeControl position="left" resizeDirection="horizontal" minWidth={minCardWidth} maxWidth={maxCardWidth} onResize={handleResize} onResizeEnd={handleResizeEnd} />
					<NodeResizeControl position="right" variant={ResizeControlVariant.Line} resizeDirection="horizontal" minWidth={minCardWidth} maxWidth={maxCardWidth} onResize={handleResize} onResizeEnd={handleResizeEnd} />
					<NodeResizeControl position="right" resizeDirection="horizontal" minWidth={minCardWidth} maxWidth={maxCardWidth} onResize={handleResize} onResizeEnd={handleResizeEnd} />
				</>
			)}

			{/* Top handle with add button. The button stays mounted (when unlocked) and is
			    revealed on hover or keyboard focus, so it is reachable without a pointer. */}
			<div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center">
				<Handle type="target" position={Position.Top} isConnectable={isConnectable} className={`w-3! h-3! !bg-border${isConnectable ? " hover:bg-primary!" : ""}`} style={getHandleStyle(handleColors.top)} />
				{!isLocked && canAddParent && (
					<div className="pointer-events-none absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-8 w-8 h-8 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
						<button
							type="button"
							className="pointer-events-auto w-6 h-6 bg-primary hover:bg-primary/80 text-primary-foreground rounded-full flex items-center justify-center shadow-lg transition-colors z-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
							onClick={(e) => {
								e.stopPropagation();
								addNode("top");
							}}
							aria-label="Add node above"
						>
							<Plus className="w-3 h-3" />
						</button>
					</div>
				)}
			</div>

			<div className={`w-full h-0.5 rounded-t-lg ${getComponentBgClass(data.componentType)}`}></div>
			<div className="relative px-3 py-2 pb-3">
				<div className="flex flex-col gap-2 mb-2">
					<div className="flex flex-row justify-between gap-2 items-center">
						<p className={`text-[12px] capitalize ${getComponentTextClass(data.componentType)}`}>{getNodeTypeLabel(data.componentType, data.tokenKind)}</p>
						<div className={`p-1 gap-1 rounded-md flex items-center ${getComponentTextClass(data.componentType)}`}>
							<NodeIcon className="size-3" />
						</div>
					</div>
					<h3 className={`font-medium text-sm text-foreground leading-tight break-words${tokenIsSemantic ? " font-mono" : ""}`}>
						{titleLayers ? (
							<span className="flex flex-wrap items-baseline gap-x-1">
								{titleLayers.map((layer, index) => {
									const isLast = index === titleLayers.length - 1;
									return (
										<span
											key={layer.id}
											className={`title-layer inline-flex min-w-0 items-baseline gap-1 ${isLast ? "text-foreground" : "text-muted-foreground"}`}
											data-depth={index}
											data-component-type={layer.componentType}
											data-current={isLast}
										>
											<span className="title-layer-label wrap-break-word">{layer.label}</span>
											{!isLast && (
												<span className="title-layer-separator text-muted-foreground/60" aria-hidden="true">
													/
												</span>
											)}
										</span>
									);
								})}
							</span>
						) : data.componentType === "token" ? (
							<span className="flex flex-col">
								<span className="wrap-break-word">{tokenNames.title}</span>
								{tokenNames.alias && <span className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{tokenNames.alias}</span>}
							</span>
						) : (
							data.label
						)}
					</h3>
					{/* Figma Link Button for main components */}
					{data.componentType === "main-component" && data.url && (
						<button
							onClick={(e) => {
								e.stopPropagation();
								void openExternal(data.url);
							}}
							disabled={isLocked}
							className={`p-1.5 rounded-md bg-primary/10 text-primary transition-colors${isLocked ? " opacity-50 cursor-not-allowed" : " hover:bg-primary/20"}`}
							title="Open in Figma"
						>
							<ExternalLink className="w-3 h-3" />
						</button>
					)}
				</div>

				{data.description && <p className="text-xs text-muted-foreground wrap-break-word">{data.description}</p>}

				{/* A variant maps its color roles to tokens, so the node shows which token
				    each role uses and what it resolves to in every theme. */}
				{data.componentType === "variant" && variantColorRows.length > 0 && (
					<div className="mt-2 flex flex-col gap-1 border-t-2 border-muted-foreground/10 pt-1 text-xs text-muted-foreground">
						<div className="flex items-baseline justify-between gap-2">
							<span>Colors</span>
							{/* The swatches read in the same order as this legend. */}
							<span className="truncate">{colorThemes.map((theme) => theme.label).join(" · ")}</span>
						</div>
						{variantColorRows.map((row, index) => (
							<div key={index} data-color-role={row.label} className="flex items-center gap-2">
								{/* One swatch per theme, in the order the legend names them. */}
								<span className="flex shrink-0 gap-1">
									{colorThemes.map((theme, themeIndex) => (
										<span key={theme.id} className="size-3 rounded-sm border border-border" style={{ backgroundColor: row.cells[themeIndex]?.swatch ?? "transparent" }} aria-hidden="true" />
									))}
								</span>
								<span className="truncate">{row.label}</span>
								<span className={`ml-auto min-w-0 truncate ${row.isSemantic ? "font-mono " : ""}${row.hasMissing ? "text-destructive-ink" : row.isUnmapped ? "text-muted-foreground" : "text-foreground"}`}>{row.tokenLabel}</span>
							</div>
						))}
					</div>
				)}

				{data.componentType === "token" && tokenTypeLabel && (
					<div className="mt-2 pt-1 border-t-2 border-muted-foreground/10 text-xs text-muted-foreground">
						<div className="flex items-center justify-between gap-2">
							<span className="min-w-0 truncate">
								{tokenTypeLabel}
								{data.tokenSubType && <span> • {data.tokenSubType}</span>}
							</span>
							{tokenValueLabel && (
								<span className="flex min-w-0 items-center gap-1 font-mono text-foreground">
									{tokenSwatchColor && <span className="size-3 shrink-0 rounded-sm border border-border" style={{ backgroundColor: tokenSwatchColor }} aria-hidden="true" />}
									<span className="truncate">{tokenValueLabel}</span>
								</span>
							)}
						</div>
						{/* A semantic token has no value of its own: it lists the literal its
						    alias resolves to in each theme. A branch segment maps nothing, so it
						    shows only its type. */}
						{tokenIsSemantic &&
							tokenThemeValues.some((value) => value.swatch) &&
							tokenThemeValues.map((value) => (
								<div key={value.id} className="flex items-center justify-between gap-2">
									<span className="flex min-w-0 items-center gap-1">
										<span className="size-3 shrink-0 rounded-sm border border-border" style={{ backgroundColor: value.swatch ?? "transparent" }} aria-hidden="true" />
										<span className="truncate">{value.label}</span>
									</span>
									{/* A leaf names the palette cell it imports. A value typed by hand has
									    no name, so it prints the color itself in mono. */}
									<span className={`min-w-0 truncate text-foreground${value.swatchLabel ? "" : " font-mono"}`}>{value.swatchLabel ?? value.swatch ?? "—"}</span>
								</div>
							))}
					</div>
				)}
			</div>

			{/* Bottom handle with add button. Always mounted (when unlocked and a child is
			    allowed) so it is reachable by keyboard; revealed on hover or focus. */}
			<div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 w-8 h-8 flex items-center justify-center">
				<Handle type="source" position={Position.Bottom} isConnectable={isConnectable} className={`w-3! h-3! !bg-border${isConnectable ? " hover:bg-primary!" : ""}`} style={getHandleStyle(handleColors.bottom)} />
				{!isLocked && canAddChild && (
					<div className="pointer-events-none absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-8 w-8 h-8 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
						<button
							type="button"
							className="pointer-events-auto w-6 h-6 bg-primary hover:bg-primary/80 text-primary-foreground rounded-full flex items-center justify-center shadow-lg transition-colors z-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
							onClick={(e) => {
								e.stopPropagation();
								addNode("bottom");
							}}
							aria-label="Add node below"
						>
							<Plus className="w-3 h-3" />
						</button>
					</div>
				)}
			</div>
		</div>
	);
});
