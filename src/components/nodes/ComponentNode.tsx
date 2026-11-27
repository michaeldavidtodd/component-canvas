import { memo, useState, useCallback, useRef, useEffect } from "react";
import { Handle, Position, useReactFlow, useStore, NodeResizer, type Node, type NodeProps } from "@xyflow/react";
import { ComponentType, ComponentNodeData } from "@/types/component";
import { Plus, ExternalLink } from "lucide-react";
import { getComponentBgClass, getComponentBorderClass, getComponentIcon, getComponentTextClass, getEdgeColor, getChildComponentType, getNodeTypeLabel } from "@/lib/componentTypes";
import { formatTokenValue, getDefaultTokenFormat, isAliasToken, isColorToken, toCssColor } from "@/lib/tokenValues";
import { EMPTY_TITLE_LAYERS, getAncestorChain, titleLayersEqual, type TitleLayer } from "@/lib/nodeHierarchy";
import { EMPTY_VARIANT_COLOR_ROWS, resolveVariantColorRows, variantColorRowsEqual } from "@/lib/variantColors";
import { openExternal } from "@/lib/openExternal";

export const ComponentNode = memo(({ data, selected, id, selectable, isConnectable }: NodeProps<Node<ComponentNodeData>>) => {
	const [hoveredSide, setHoveredSide] = useState<"top" | "bottom" | null>(null);
	const timeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
	const { setNodes, setEdges, getNodes, getEdges } = useReactFlow();

	// The canvas lock (Controls) clears `selectable`, so treat that as read-only.
	const isLocked = !selectable;

	useEffect(() => {
		if (isLocked) setHoveredSide(null);
	}, [isLocked]);

	// React Flow stores an explicit size chosen with the resizer on the node
	// itself (`width`/`height`). Until then the node shrink-wraps its content, so
	// the wrapper and the visible card stay the same size.
	const currentNode = useStore((s) => s.nodeLookup.get(id));
	const hasExplicitWidth = currentNode?.width !== undefined;
	const hasExplicitHeight = currentNode?.height !== undefined;

	// Variants and sub-components show their structural ancestors as a breadcrumb title.
	const showsAncestorChain = data.componentType === "variant" || data.componentType === "sub-component";
	const ancestorChain = useStore((s) => (showsAncestorChain ? getAncestorChain(id, s.nodeLookup, s.edges) : EMPTY_TITLE_LAYERS), titleLayersEqual);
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

	// Fall back to the token type's default notation for nodes saved before formats existed.
	const tokenFormat = data.tokenFormat ?? (data.tokenType ? getDefaultTokenFormat(data.tokenType) : undefined);
	const tokenIsAlias = isAliasToken(data.tokenKind);
	// Alias tokens are named after the token they reference, so the alias doubles as the name.
	const displayName = tokenIsAlias && data.tokenAlias ? data.tokenAlias : data.label;
	// Only literal tokens carry a value; aliases show their name in the title instead.
	const tokenValueLabel = !tokenIsAlias && data.tokenValue ? formatTokenValue(data.tokenValue, tokenFormat) : undefined;
	// A variant maps each color role to a token; resolve those to labels and swatches.
	// Reading them through the store keeps the node current when a token is renamed.
	const variantColorRows = useStore((s) => (data.componentType === "variant" && data.variantColors?.length ? resolveVariantColorRows(data.variantColors, s.nodeLookup, s.edges) : EMPTY_VARIANT_COLOR_ROWS), variantColorRowsEqual);

	const addNode = useCallback(
		(side: "top" | "bottom") => {
			console.log("ADD NODE CALLED!", side);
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
			// from its parent. Adding above creates a new root main component, or the
			// literal a token points at, since tokens only connect to tokens.
			const currentType = currentNode.data.componentType as ComponentType;
			const newType: ComponentType = side === "bottom" ? getChildComponentType(currentType) : currentType === "token" ? "token" : "main-component";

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
					// A child token references its parent; a token added above is the
					// literal this node points at.
					...(newType === "token" ? { tokenKind: side === "top" ? ("literal" as const) : ("alias" as const) } : {}),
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
			setEdges((edges) => [...edges, newEdge]);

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

	const handleMouseEnter = (side: "top" | "bottom") => {
		if (isLocked) return;
		if (timeoutRef.current) {
			clearTimeout(timeoutRef.current);
		}
		setHoveredSide(side);
	};

	const handleMouseLeave = () => {
		timeoutRef.current = setTimeout(() => {
			setHoveredSide(null);
		}, 150);
	};

	// An un-resized node fits its content up to a readable card width; the content
	// wraps beyond it. A resized node fills the size chosen with the handle. Either
	// way the card is exactly the element React Flow measures, so the minimap and
	// selection geometry match what is on screen.
	return (
		<div
			data-highlighted={isChildOfSelectedMain || undefined}
			className={`relative bg-workspace border-2 rounded-lg shadow-md
				${hasExplicitWidth ? "w-full" : "w-fit max-w-[200px]"}
				${hasExplicitHeight ? "h-full" : ""}
				${selected ? getComponentBorderClass(data.componentType) : isChildOfSelectedMain ? "border-component-main ring-2 ring-component-main" : "border-border"}
				transition-colors duration-200 group`}
		>
			<NodeResizer minWidth={160} minHeight={80} isVisible={selected && !isLocked} keepAspectRatio={false} />
			{/* Top handle with add button */}
			<div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center" onMouseEnter={() => handleMouseEnter("top")} onMouseLeave={handleMouseLeave}>
				<Handle type="target" position={Position.Top} isConnectable={isConnectable} className={`w-3! h-3! !bg-border${isConnectable ? " hover:bg-primary!" : ""}`} />
				{!isLocked && hoveredSide === "top" && (
					<div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-8 w-8 h-8 flex items-center justify-center" onMouseEnter={() => handleMouseEnter("top")} onMouseLeave={handleMouseLeave}>
						<button
							className="w-6 h-6 bg-primary hover:bg-primary/80 text-primary-foreground rounded-full flex items-center justify-center shadow-lg transition-colors z-50"
							onClick={(e) => {
								e.stopPropagation();
								console.log("BUTTON CLICKED TOP!");
								addNode("top");
							}}
							aria-label="Add node above"
						>
							<Plus className="w-3 h-3" />
						</button>
					</div>
				)}
			</div>

			<div className="h-full overflow-hidden p-3">
				<div className="flex flex-col gap-2 mb-2">
					<div className="flex flex-row justify-between gap-2 items-center">
						<p className={`text-[12px] capitalize ${getComponentTextClass(data.componentType)}`}>{getNodeTypeLabel(data.componentType, data.tokenKind)}</p>
						<div className={`p-1 gap-1 rounded-md flex items-center text-background ${getComponentBgClass(data.componentType)}`}>
							<NodeIcon className="size-3" />
						</div>
					</div>
					<h3 className={`font-medium text-sm text-foreground leading-tight break-words${tokenIsAlias ? " font-mono" : ""}`}>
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
						) : (
							displayName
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
				    each role uses, in the register the token's own name takes. */}
				{data.componentType === "variant" && variantColorRows.length > 0 && (
					<div className="mt-2 flex flex-col gap-1 border-t-2 border-muted-foreground/10 pt-1 text-xs text-muted-foreground">
						{variantColorRows.map((row, index) => (
							<div key={index} className="flex items-center gap-2">
								<span className="size-3 shrink-0 rounded-sm border border-border" style={{ backgroundColor: row.swatch ?? "transparent" }} aria-hidden="true" />
								<span className="truncate">{row.label}</span>
								<span className={`ml-auto min-w-0 truncate ${row.isAlias ? "font-mono " : ""}${row.status === "missing" ? "text-destructive" : row.status === "unmapped" ? "text-muted-foreground" : "text-foreground"}`}>
									{row.tokenLabel ?? (row.status === "missing" ? "Missing token" : "No token")}
								</span>
							</div>
						))}
					</div>
				)}

				{data.componentType === "token" && data.tokenType && (
					<div className="mt-2 pt-1 border-t-2 border-muted-foreground/10 text-xs text-muted-foreground">
						<div className="flex items-center justify-between gap-2">
							<span className="min-w-0 truncate">
								{data.tokenType}
								{data.tokenSubType && <span> • {data.tokenSubType}</span>}
							</span>
							{tokenValueLabel && (
								<span className="flex min-w-0 items-center gap-1 font-mono text-foreground">
									{isColorToken(data.tokenType) && <span className="size-3 shrink-0 rounded-sm border border-border" style={{ backgroundColor: toCssColor(data.tokenValue, tokenFormat) ?? "transparent" }} aria-hidden="true" />}
									<span className="truncate">{tokenValueLabel}</span>
								</span>
							)}
						</div>
					</div>
				)}
			</div>

			{/* Bottom handle with add button */}
			<div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 w-8 h-8 flex items-center justify-center" onMouseEnter={() => handleMouseEnter("bottom")} onMouseLeave={handleMouseLeave}>
				<Handle type="source" position={Position.Bottom} isConnectable={isConnectable} className={`w-3! h-3! !bg-border${isConnectable ? " hover:bg-primary!" : ""}`} />
				{!isLocked && hoveredSide === "bottom" && (
					<div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-8 w-8 h-8 flex items-center justify-center" onMouseEnter={() => handleMouseEnter("bottom")} onMouseLeave={handleMouseLeave}>
						<button
							className="w-6 h-6 bg-primary hover:bg-primary/80 text-primary-foreground rounded-full flex items-center justify-center shadow-lg transition-colors z-50"
							onClick={(e) => {
								e.stopPropagation();
								console.log("BUTTON CLICKED BOTTOM!");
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
