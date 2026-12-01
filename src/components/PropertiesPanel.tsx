import { useEffect, useMemo, useState } from "react";
import { Edge, Node } from "@xyflow/react";
import { ComponentNodeData, ComponentType, TokenKind, TokenType, TokenSubType, TokenValueFormat, VariantColorRole } from "@/types/component";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronsUpDown, FileText, Plus, Trash2, X } from "lucide-react";
import { COMPONENT_TYPES, getComponentTypeMeta } from "@/lib/componentTypes";
import { getAncestorChain, type TitleLayer } from "@/lib/nodeHierarchy";
import { buildTokenLayout } from "@/lib/tokenLayout";
import { getParentRule, isParentTypeAllowed, toggleParent, variantNeedsMainComponent } from "@/lib/parentRules";
import {
	addVariantColor,
	clearVariantColorOverride,
	getBaseVariantColors,
	getThemeVariantColors,
	removeVariantColor,
	resolveVariantColorRows,
	setVariantColorToken,
	updateVariantColor,
	VARIANT_COLOR_ROLE_OPTIONS,
} from "@/lib/variantColors";
import { DEFAULT_COLOR_THEME_ID, getColorThemeLabel, isDefaultColorTheme, listColorThemes } from "@/lib/colorThemes";
import { buildTokenParentMap, getThemeLiteralId, getTokenPath, listBranchTokenIds } from "@/lib/semanticTokens";
import { resolveTokenColor } from "@/lib/tokenColors";
import { isPaletteSwatch } from "@/lib/colorPalettes";
import { ColorTokenPicker } from "@/components/ColorTokenPicker";
import { Card, CardContent } from "./ui/card";
import { Field } from "./ui/field";
import { DEFAULT_TOKEN_KIND, getDefaultTokenFormat, getTokenFormatOptions, getTokenKindLabel, isColorToken, isSemanticToken, isValidTokenValue, TOKEN_KIND_OPTIONS, toCssColor } from "@/lib/tokenValues";

interface PropertiesPanelProps {
	selectedNode: Node<ComponentNodeData> | null;
	/** The grid occurrence that was clicked, when the selection came from the map. */
	selectedOccurrenceId?: string;
	nodes: Node<ComponentNodeData>[];
	edges: Edge[];
	visibleTypes: ReadonlySet<ComponentType>;
	onUpdateNode: (id: string, updates: Partial<ComponentNodeData>) => void;
	onDeleteNode: () => void;
	onSetParents: (id: string, parentIds: string[]) => void;
	/** When true, the panel edits a node that hasn't been added to the project yet. */
	draft?: boolean;
	/** Parent ids for the draft, which has no edges yet. */
	draftParentIds?: string[];
	onSaveDraft?: () => void;
	onCancelDraft?: () => void;
}

const componentTypeOptions: { value: ComponentType; label: string }[] = [
	{ value: "main-component", label: "Main Component" },
	{ value: "variant", label: "Variant" },
	{ value: "sub-component", label: "Sub Component" },
	{ value: "token", label: "Design Token" },
	{ value: "instance", label: "Instance" },
	{ value: "group", label: "Group" },
];

export const PropertiesPanel = ({ selectedNode, selectedOccurrenceId, nodes, edges, visibleTypes, onUpdateNode, onDeleteNode, onSetParents, draft = false, draftParentIds = [], onSaveDraft, onCancelDraft }: PropertiesPanelProps) => {
	const [parentOpen, setParentOpen] = useState(false);

	// Close the parent picker when the selection changes.
	useEffect(() => {
		setParentOpen(false);
	}, [selectedNode?.id]);

	const currentParents = useMemo(() => {
		if (!selectedNode) return [];
		const parentIds = new Set(draft ? draftParentIds : edges.filter((edge) => edge.target === selectedNode.id).map((edge) => edge.source));
		return nodes.filter((node) => parentIds.has(node.id));
	}, [selectedNode, nodes, edges, draft, draftParentIds]);

	const parentRule = selectedNode ? getParentRule(selectedNode.data) : null;

	// A variant that uses a token still needs the main component it belongs to,
	// so a draft can't be created until one is assigned.
	const needsMainComponent = draft && selectedNode?.data.componentType === "variant" && variantNeedsMainComponent(currentParents);

	// Themes are document-wide: the built-ins plus anything this project plans in.
	const colorThemes = useMemo(() => listColorThemes(nodes.map((node) => node.data)), [nodes]);
	const nodeLookup = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
	// Every token's alias, resolved once so the alias field, the parent picker, and
	// the canvas all show the same name.
	const tokenPathById = useMemo(() => {
		const parentIdByNodeId = buildTokenParentMap(edges);
		const paths = new Map<string, string>();
		for (const node of nodes) {
			if (node.data.componentType === "token") paths.set(node.id, getTokenPath(node.id, nodeLookup, parentIdByNodeId));
		}
		return paths;
	}, [nodes, edges, nodeLookup]);
	// Segments with segments beneath them name a branch of the alias instead of a
	// value, so their values live on the leaves.
	const branchTokenIds = useMemo(() => listBranchTokenIds(nodes, edges), [nodes, edges]);
	// What the token resolves to, which is how a semantic alias that declares no
	// type of its own still counts as a color.
	const tokenResolvedType = useMemo(() => (selectedNode && selectedNode.data.componentType === "token" ? resolveTokenColor(selectedNode.id, nodeLookup)?.tokenType : undefined), [selectedNode, nodeLookup]);

	// The structured map is needed to order the picker and to choose which parent
	// to show when the picker is closed. Compute it when either is needed.
	const layout = useMemo(() => {
		if (draft) return null;
		if (!parentOpen && currentParents.length <= 1) return null;
		return buildTokenLayout(nodes, edges, visibleTypes);
	}, [draft, parentOpen, currentParents.length, nodes, edges, visibleTypes]);

	// Visual order of the structured map, used to break ties between items that
	// share the same breadcrumb prefix.
	const gridOrder = useMemo(() => {
		if (!layout) return new Map<string, number>();
		const order = new Map<string, number>();
		const orderedItems = [...layout.items].sort((a, b) => a.rowStart - b.rowStart || a.x - b.x);
		orderedItems.forEach((item, index) => {
			if (!order.has(item.node.id)) order.set(item.node.id, index);
		});
		return order;
	}, [layout]);

	// When several parents are assigned, prefer the direct parent of the grid
	// occurrence that was clicked. That is the parent the chip is actually
	// displayed under in the structured map. Fall back to row proximity when the
	// selection didn't come from the map or the occurrence is no longer visible.
	const displayParent = useMemo(() => {
		if (!selectedNode || currentParents.length <= 1) return currentParents[0] ?? null;
		if (draft || !layout) return currentParents[0] ?? null;

		const parentById = new Map(currentParents.map((parent) => [parent.id, parent]));
		const itemById = new Map(layout.items.map((item) => [item.id, item]));

		if (selectedOccurrenceId) {
			const clickedItem = itemById.get(selectedOccurrenceId);
			if (clickedItem && clickedItem.node.id === selectedNode.id && clickedItem.parentItemId) {
				const directParentItem = itemById.get(clickedItem.parentItemId);
				const directParent = directParentItem ? parentById.get(directParentItem.node.id) : null;
				if (directParent) return directParent;
			}
		}

		let best: { parent: Node<ComponentNodeData>; distance: number; span: number; rowStart: number } | null = null;

		for (const childItem of layout.items) {
			if (childItem.node.id !== selectedNode.id) continue;
			const parentItem = childItem.parentItemId ? itemById.get(childItem.parentItemId) : null;
			if (!parentItem) continue;
			const parent = parentById.get(parentItem.node.id);
			if (!parent) continue;

			const childCenter = (childItem.rowStart + childItem.rowEnd) / 2;
			const parentCenter = (parentItem.rowStart + parentItem.rowEnd) / 2;
			const distance = Math.abs(childCenter - parentCenter);
			const span = parentItem.rowEnd - parentItem.rowStart;
			const rowStart = parentItem.rowStart;

			if (!best || distance < best.distance || (distance === best.distance && span < best.span) || (distance === best.distance && span === best.span && rowStart < best.rowStart)) {
				best = { parent, distance, span, rowStart };
			}
		}

		return best?.parent ?? currentParents[0] ?? null;
	}, [selectedNode, selectedOccurrenceId, currentParents, layout, draft]);

	// Resolve the picker groups. Descendants are excluded so choosing a parent
	// can't create a cycle.
	const parentGroups = useMemo(() => {
		if (!selectedNode || !parentOpen) return { groups: [], ancestorsById: new Map<string, TitleLayer[]>() };

		const childrenOf = new Map<string, string[]>();
		for (const edge of edges) {
			if (!childrenOf.has(edge.source)) childrenOf.set(edge.source, []);
			childrenOf.get(edge.source)!.push(edge.target);
		}

		const descendants = new Set<string>();
		const stack = [...(childrenOf.get(selectedNode.id) ?? [])];
		while (stack.length > 0) {
			const id = stack.pop()!;
			if (descendants.has(id)) continue;
			descendants.add(id);
			stack.push(...(childrenOf.get(id) ?? []));
		}

		const candidates = nodes.filter((node) => node.id !== selectedNode.id && !descendants.has(node.id) && isParentTypeAllowed(selectedNode, node));
		const nodeLookup = new Map(nodes.map((node) => [node.id, node]));
		const ancestorsById = new Map<string, TitleLayer[]>();
		const prefixById = new Map<string, string>();
		for (const node of candidates) {
			const ancestors = getAncestorChain(node.id, nodeLookup, edges);
			ancestorsById.set(node.id, ancestors);

			const isToken = node.data.componentType === "token";
			const tokenKindLabel = isToken ? getTokenKindLabel(node.data.tokenKind) : null;
			prefixById.set(node.id, [tokenKindLabel, ...ancestors.map((layer) => layer.label)].filter(Boolean).join(" / "));
		}

		// Prefix first, then the order the node occupies in the grid.
		const sortedCandidates = [...candidates].sort((a, b) => {
			const prefixCompare = (prefixById.get(a.id) ?? "").localeCompare(prefixById.get(b.id) ?? "", undefined, { numeric: true, sensitivity: "base" });
			if (prefixCompare !== 0) return prefixCompare;
			return (gridOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (gridOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER);
		});

		const groups = COMPONENT_TYPES.map((meta) => ({
			...meta,
			nodes: sortedCandidates.filter((node) => node.data.componentType === meta.type),
		})).filter((group) => group.nodes.length > 0);

		return { groups, ancestorsById };
	}, [selectedNode, parentOpen, nodes, edges, gridOrder]);

	if (!selectedNode) {
		return (
			<>
				{/*<Card className="flex-1 p-6 overflow-y-auto rounded-xl">
				<div className="flex items-center justify-center h-full">
					<div className="text-center">
						<FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
						<h3 className="text-sm font-medium text-foreground mb-1">No Selection</h3>
						<p className="text-xs text-muted-foreground text-balance">Select a component to view and edit its properties</p>
					</div>
				</div>
			</Card>*/}
			</>
		);
	}

	const handleLabelChange = (value: string) => {
		onUpdateNode(selectedNode.id, { label: value });
	};

	const handleDescriptionChange = (value: string) => {
		onUpdateNode(selectedNode.id, { description: value });
	};

	const handleUrlChange = (value: string) => {
		onUpdateNode(selectedNode.id, { url: value });
	};

	const handleTypeChange = (value: ComponentType) => {
		onUpdateNode(selectedNode.id, { componentType: value });
	};

	const handleParentToggle = (parentId: string) => {
		const parent = nodes.find((node) => node.id === parentId);
		if (!parent) return;

		const nextParents = toggleParent(selectedNode, parent, currentParents);
		onSetParents(
			selectedNode.id,
			nextParents.map((node) => node.id),
		);

		// Single-slot rules are done after one choice; multi-slot rules stay open.
		if (parentRule?.maxTotal === 1) setParentOpen(false);
	};

	const handleClearParents = () => {
		onSetParents(selectedNode.id, []);
		setParentOpen(false);
	};

	const handleTokenTypeChange = (value: TokenType) => {
		onUpdateNode(selectedNode.id, {
			tokenType: value,
			tokenSubType: undefined, // Reset sub-type when main type changes
			tokenValue: undefined, // Value notation changes with the type
			tokenFormat: getDefaultTokenFormat(value),
		});
	};

	const handleTokenSubTypeChange = (value: TokenSubType) => {
		onUpdateNode(selectedNode.id, { tokenSubType: value });
	};

	// Switching kind switches what carries the meaning: a literal holds a value, a
	// semantic token holds a name and maps that alias to a literal per theme. Each
	// kind's fields are cleared so neither leaves a stale value behind.
	const handleTokenKindChange = (value: TokenKind) => {
		const semantic = isSemanticToken(value);
		onUpdateNode(selectedNode.id, {
			tokenKind: value,
			tokenValue: semantic ? undefined : selectedNode.data.tokenValue,
			tokenFormat: semantic ? undefined : selectedNode.data.tokenFormat,
			tokenThemeLiterals: semantic ? selectedNode.data.tokenThemeLiterals : undefined,
			tokenSegment: semantic ? selectedNode.data.tokenSegment || selectedNode.data.label : undefined,
		});
	};

	const handleTokenFormatChange = (value: TokenValueFormat) => {
		onUpdateNode(selectedNode.id, { tokenFormat: value });
	};

	const handleTokenValueChange = (value: string) => {
		onUpdateNode(selectedNode.id, { tokenValue: value, tokenFormat });
	};

	const handleTokenSegmentChange = (value: string) => {
		// The segment is what the token is called, so keep both in sync.
		onUpdateNode(selectedNode.id, { tokenSegment: value, label: value });
	};

	// Variant colors travel as one list on the node, so every edit rewrites it.
	const handleAddVariantColor = () => {
		onUpdateNode(selectedNode.id, { variantColors: addVariantColor(variantColors) });
	};

	const handleVariantColorChange = (index: number, patch: { role?: VariantColorRole; customRole?: string }) => {
		onUpdateNode(selectedNode.id, { variantColors: updateVariantColor(variantColors, index, patch) });
	};

	const handleVariantColorToken = (index: number, themeId: string, tokenId: string) => {
		onUpdateNode(selectedNode.id, { variantColors: setVariantColorToken(variantColors, index, tokenId, themeId) });
	};

	const handleClearVariantColorOverride = (index: number, themeId: string) => {
		onUpdateNode(selectedNode.id, { variantColors: clearVariantColorOverride(variantColors, index, themeId) });
	};

	const handleRemoveVariantColor = (index: number) => {
		onUpdateNode(selectedNode.id, { variantColors: removeVariantColor(variantColors, index) });
	};

	// A semantic token maps its alias to one literal per theme, so each row writes
	// that theme's entry and an untouched theme keeps following the default.
	const handleThemeLiteralChange = (themeId: string, literalId: string) => {
		onUpdateNode(selectedNode.id, { tokenThemeLiterals: { ...selectedNode.data.tokenThemeLiterals, [themeId]: literalId } });
	};

	const handleClearThemeLiteral = (themeId: string) => {
		const next = { ...selectedNode.data.tokenThemeLiterals };
		delete next[themeId];
		onUpdateNode(selectedNode.id, { tokenThemeLiterals: Object.keys(next).length > 0 ? next : undefined });
	};

	// Token type options
	const tokenTypeOptions: { value: TokenType; label: string }[] = [
		{ value: "color", label: "Color" },
		{ value: "spacing", label: "Spacing" },
		{ value: "corner-radius", label: "Corner Radius" },
		{ value: "size", label: "Size" },
		{ value: "shadow", label: "Shadow" },
		{ value: "font", label: "Font" },
		{ value: "ratio", label: "Ratio" },
	];

	// Dynamic sub-type options based on selected token type. Color tokens have
	// none: a variant's color roles say what a color is for, not the token.
	const getTokenSubTypeOptions = (tokenType: TokenType): { value: TokenSubType; label: string }[] => {
		switch (tokenType) {
			case "spacing":
				return [
					{ value: "padding", label: "Padding" },
					{ value: "margin", label: "Margin" },
					{ value: "gap", label: "Gap" },
				];
			case "size":
				return [
					{ value: "font-size", label: "Font Size" },
					{ value: "line-height", label: "Line Height" },
					{ value: "dimensions", label: "Dimensions" },
				];
			case "font":
				return [
					{ value: "font-family", label: "Font Family" },
					{ value: "font-weight", label: "Font Weight" },
				];
			case "shadow":
				return [{ value: "elevation", label: "Elevation" }];
			case "ratio":
				return [{ value: "aspect-ratio", label: "Aspect Ratio" }];
			default:
				return [];
		}
	};

	// Resolved value notation for the currently selected token type
	const tokenType = selectedNode.data.tokenType;
	const tokenKind = selectedNode.data.tokenKind ?? DEFAULT_TOKEN_KIND;
	const isTokenNode = selectedNode.data.componentType === "token";
	const tokenIsSemantic = isSemanticToken(tokenKind);
	// A semantic token is named by its segments, so the separate name field is hidden.
	const usesSegmentAsName = isTokenNode && tokenIsSemantic;
	const tokenKindOption = TOKEN_KIND_OPTIONS.find((option) => option.value === tokenKind);
	const tokenFormat = selectedNode.data.tokenFormat || (tokenType ? getDefaultTokenFormat(tokenType) : undefined);
	const tokenFormatOptions = getTokenFormatOptions(tokenType);
	const tokenFormatPlaceholder = tokenFormatOptions.find((option) => option.value === tokenFormat)?.placeholder;
	const tokenValueIsInvalid = !!selectedNode.data.tokenValue && !isValidTokenValue(selectedNode.data.tokenValue, tokenFormat);
	const tokenColorPreview = isColorToken(tokenType) ? toCssColor(selectedNode.data.tokenValue, tokenFormat) : null;
	const tokenFormatLabel = isColorToken(tokenType) ? "Color Format" : tokenType === "shadow" || tokenType === "font" || tokenType === "ratio" ? "Format" : "Unit";
	const tokenValueInputMode = isColorToken(tokenType) || tokenType === "shadow" || tokenType === "font" || tokenType === "ratio" ? "text" : "decimal";

	const { groups: groupedParentCandidates, ancestorsById } = parentGroups;
	const displayParentMeta = displayParent ? getComponentTypeMeta(displayParent.data.componentType) : null;
	const DisplayParentIcon = displayParentMeta?.icon;

	// Variants carry their own colors; every other type has none.
	const variantColors = selectedNode.data.componentType === "variant" ? (selectedNode.data.variantColors ?? []) : [];
	// Roles are defined once, for the default theme; every other theme inherits them.
	const baseVariantColors = getBaseVariantColors(variantColors);

	// A semantic token's name is its chain of segments. A segment with children is
	// a branch of the alias rather than an alias itself, so it holds no values.
	const tokenPath = tokenPathById.get(selectedNode.id) ?? selectedNode.data.label;
	const tokenIsBranch = branchTokenIds.has(selectedNode.id);
	// Only a leaf maps to literals. Any other token type is the same in every theme,
	// so the rows only appear where a theme can change what the alias resolves to.
	const showsThemeValues = !draft && isTokenNode && tokenIsSemantic && !tokenIsBranch && (isColorToken(tokenType) || isColorToken(tokenResolvedType) || !tokenType);
	// A palette cell is a definition, so it stays a literal. A semantic token is what
	// maps one per theme, which is the other direction.
	const isPaletteLiteralSwatch = isTokenNode && isPaletteSwatch(selectedNode.data);
	const themeLiterals = selectedNode.data.tokenThemeLiterals ?? {};
	const defaultThemeLabel = getColorThemeLabel(DEFAULT_COLOR_THEME_ID);

	return (
		<Card className="flex-1 p-2 xl:p-6 flex flex-col gap-4">
			<div>
				<h3 className="text-lg font-semibold text-foreground mb-1">{draft ? "New component" : "Properties"}</h3>
				<p className="text-sm text-muted-foreground">{draft ? "Configure the component before adding it" : "Configure the selected component"}</p>
			</div>

			<CardContent className="flex flex-col gap-4 p-4 overflow-auto border rounded-2xl">
					{!usesSegmentAsName && (
					<Field>
						<Label htmlFor="component-name">Component Name</Label>
						<Input id="component-name" value={selectedNode.data.label} onChange={(e) => handleLabelChange(e.target.value)} placeholder="Enter component name" className="mt-1" />
					</Field>
				)}

				<Field>
					<Label htmlFor="component-type" className="text-sm font-medium">
						Component Type
					</Label>
					<Select value={selectedNode.data.componentType} onValueChange={handleTypeChange}>
						<SelectTrigger className="mt-1">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{componentTypeOptions.map((option) => (
								<SelectItem key={option.value} value={option.value}>
									{option.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</Field>

				{/* Parent connections, editable for every node type */}
				<Field>
					<Label htmlFor="parent-chip" className="text-sm font-medium">
						Parent Chip
					</Label>
					{parentRule?.maxTotal === 0 ? (
						<div className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">{parentRule.description}</div>
					) : (
						<>
							<Popover open={parentOpen} onOpenChange={setParentOpen}>
								<PopoverTrigger asChild>
									<Button id="parent-chip" variant="outline" role="combobox" className="w-full justify-between font-normal">
										{displayParent ? (
											<span className="flex min-w-0 items-center gap-2">
												<span className={`flex size-5 shrink-0 items-center justify-center rounded-md ${displayParentMeta?.textClass ?? "text-muted-foreground"}`}>{DisplayParentIcon && <DisplayParentIcon className="size-3" />}</span>
												<span className={`min-w-0 truncate ${displayParentMeta?.textClass ?? ""}`}>{displayParent.data.label}</span>
												{currentParents.length > 1 && <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">+{currentParents.length - 1}</span>}
											</span>
										) : (
											<span className="text-muted-foreground">No parent assigned</span>
										)}
										<ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
									</Button>
								</PopoverTrigger>
								<PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
									<Command>
										<CommandInput placeholder="Search chips..." />
										<CommandList>
											<CommandEmpty>No eligible parents.</CommandEmpty>
											<CommandGroup heading="None">
												<CommandItem value="none" onSelect={handleClearParents}>
													<X className="mr-2 size-4 shrink-0" />
													No parent (detached)
													{currentParents.length === 0 && <Check className="ml-auto size-4 shrink-0" />}
												</CommandItem>
											</CommandGroup>
											{groupedParentCandidates.map((group) => {
												const GroupIcon = group.icon;
												return (
													<CommandGroup key={group.type} heading={group.label}>
														{group.nodes.map((node) => {
															const ancestors = ancestorsById.get(node.id) ?? [];
															const ancestorLabels = ancestors.map((layer) => layer.label).join(" ");
															const isToken = node.data.componentType === "token";
															const isSemantic = isToken && isSemanticToken(node.data.tokenKind);
															const displayName = isToken ? (tokenPathById.get(node.id) ?? node.data.label) : node.data.label;
															const tokenKindLabel = isToken ? getTokenKindLabel(node.data.tokenKind) : null;
															const searchPrefix = [tokenKindLabel, ancestorLabels].filter(Boolean).join(" ");
															const isSelected = currentParents.some((parent) => parent.id === node.id);
															return (
																<CommandItem key={node.id} value={`${searchPrefix} ${displayName} ${group.label} ${node.id}`} onSelect={() => handleParentToggle(node.id)}>
																	<GroupIcon className={`mr-2 size-4 shrink-0 ${group.textClass}`} />
																	<span className="min-w-0 truncate">
																		{tokenKindLabel && (
																			<span className="opacity-60">
																				{tokenKindLabel}
																				<span className="px-1">/</span>
																			</span>
																		)}
																		{ancestors.map((layer) => (
																			<span key={layer.id} className="opacity-60">
																				{layer.label}
																				<span className="px-1">/</span>
																			</span>
																		))}
																		<span className={isSemantic ? "font-mono" : undefined}>{displayName}</span>
																	</span>
																	{isSelected && <Check className="ml-auto size-4 shrink-0" />}
																</CommandItem>
															);
														})}
													</CommandGroup>
												);
											})}
										</CommandList>
									</Command>
								</PopoverContent>
							</Popover>
							<p className="text-xs text-muted-foreground">{parentRule?.description}</p>
						</>
					)}
				</Field>

				<Field>
					<Label htmlFor="component-description" className="text-sm font-medium">
						Description
					</Label>
					<Textarea id="component-description" value={selectedNode.data.description} onChange={(e) => handleDescriptionChange(e.target.value)} placeholder="Describe this component's purpose and usage" className="mt-1 min-h-20 resize-none" />
				</Field>

				{/* Color roles. Tokens no longer connect to components, so a variant maps
				    each role to the color token it uses. Roles are defined once, for the
				    default theme, and grouped by theme: every other theme follows the default
				    mapping until it sets its own token. Rows are hairlined, not nested cards,
				    so each theme stays one control surface. */}
				{selectedNode.data.componentType === "variant" && (
					<Field>
						<Label className="text-sm font-medium">Colors</Label>
						<div className="flex flex-col gap-3">
							{colorThemes.map((theme) => {
								const isDefault = isDefaultColorTheme(theme.id);
								// A theme with nothing to inherit is left out rather than shown empty.
								if (!isDefault && baseVariantColors.length === 0) return null;

								const rows = resolveVariantColorRows(variantColors, nodeLookup, edges, theme.id);
								const overrideCount = getThemeVariantColors(variantColors, theme.id).length;

								return (
									<div key={theme.id} className="flex flex-col gap-1">
										<div className="flex items-baseline justify-between gap-2">
											<span className="text-xs font-medium text-foreground">
												{theme.label}
												{isDefault && <span className="ml-1 font-normal text-muted-foreground">default</span>}
											</span>
											{!isDefault && overrideCount > 0 && <span className="text-xs text-muted-foreground">{overrideCount} set</span>}
										</div>

										{rows.length > 0 && (
											<div className="flex flex-col divide-y divide-border">
												{rows.map((row, index) => {
													const base = baseVariantColors[index];
													return (
														<div key={`${theme.id}-${index}`} className="flex flex-col gap-1.5 pt-1.5 pb-2 first:pt-0.5">
															<div className="flex items-center gap-1">
																{isDefault ? (
																	<Select value={base.role} onValueChange={(value) => handleVariantColorChange(index, { role: value as VariantColorRole })}>
																		<SelectTrigger aria-label="Color role" className="flex-1">
																			<SelectValue />
																		</SelectTrigger>
																		<SelectContent>
																			{VARIANT_COLOR_ROLE_OPTIONS.map((option) => (
																				<SelectItem key={option.value} value={option.value}>
																					{option.label}
																				</SelectItem>
																			))}
																		</SelectContent>
																	</Select>
																) : (
																	<span className="flex min-h-9 flex-1 items-center px-1 text-sm text-muted-foreground">{row.label}</span>
																)}
																{isDefault ? (
																	<Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${row.label} color`} onClick={() => handleRemoveVariantColor(index)} className="text-muted-foreground hover:bg-background hover:text-foreground">
																		<X className="size-4" />
																	</Button>
																) : row.overridden ? (
																	<Button type="button" variant="ghost" size="icon-sm" aria-label={`Use the ${defaultThemeLabel} token for ${row.label}`} title={`Follow the ${defaultThemeLabel} theme`} onClick={() => handleClearVariantColorOverride(index, theme.id)} className="text-muted-foreground hover:bg-background hover:text-foreground">
																		<X className="size-4" />
																	</Button>
																) : (
																	<span className="shrink-0 text-xs text-muted-foreground">inherits {defaultThemeLabel}</span>
																)}
															</div>
															{isDefault && base.role === "other" && (
																<Input value={base.customRole ?? ""} onChange={(e) => handleVariantColorChange(index, { customRole: e.target.value })} placeholder="Custom role, e.g. accent" aria-label="Custom color role" />
															)}
															{/* A theme that sets its own token picks one here; an inherited row picks
															    one too, which is how the theme gets its own. */}
															<ColorTokenPicker value={row.tokenId} nodes={nodes} edges={edges} onSelect={(tokenId) => handleVariantColorToken(index, theme.id, tokenId)} ariaLabel={`${row.label} color token in the ${theme.label} theme`} muted={!isDefault && !row.overridden} />
														</div>
													);
												})}
											</div>
										)}

										{isDefault && (
											<Button type="button" variant="ghost" size="sm" onClick={handleAddVariantColor} className="justify-start gap-1.5 text-muted-foreground hover:text-foreground">
												<Plus className="size-4" />
												Add color
											</Button>
										)}
									</div>
								);
							})}
						</div>
						<p className="text-xs text-muted-foreground">Each role maps to a color token; prefer a semantic alias over a literal. A theme follows the default theme's token until it sets its own.</p>
					</Field>
				)}

				{/* URL field for main components */}
				{selectedNode.data.componentType === "main-component" && (
					<Field>
						<Label htmlFor="component-url" className="text-sm font-medium">
							Figma component URL
						</Label>
						<Input id="component-url" value={selectedNode.data.url || ""} onChange={(e) => handleUrlChange(e.target.value)} placeholder="https://figma.com/..." className="mt-1" type="url" />
					</Field>
				)}

				{/* Token-specific fields */}
				{selectedNode.data.componentType === "token" && (
					<div>
						<Field>
							<Label className="text-sm font-medium">Token Kind</Label>
							{isPaletteLiteralSwatch ? (
								<div className="mt-1 rounded-xl border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">Palette swatches are literals. A semantic token is what maps one per theme.</div>
							) : (
								<>
									<ToggleGroup
										type="single"
										value={tokenKind}
										onValueChange={(value) => {
											if (value) handleTokenKindChange(value as TokenKind);
										}}
										className="w-[calc(100%-0.5rem)]! mx-1 mt-1 p-1 bg-background border rounded-full "
									>
										{TOKEN_KIND_OPTIONS.map((option) => (
											<ToggleGroupItem key={option.value} value={option.value} size="sm" className="flex-1">
												{option.label}
											</ToggleGroupItem>
										))}
									</ToggleGroup>
									{tokenKindOption && <p className="py-1 text-xs text-muted-foreground">{tokenKindOption.description}</p>}
								</>
							)}
						</Field>

						{tokenIsSemantic ? (
							<>
								{/* A segment is one name; the alias is every segment above it joined onto
								    this one, so the tree is what spells the name. */}
								<div className="w-0.5 h-6 mx-auto bg-secondary" />
								<Field>
									<Label htmlFor="token-segment" className="text-sm font-medium text-muted-foreground">
										Segment
									</Label>
									<Input id="token-segment" value={selectedNode.data.tokenSegment ?? selectedNode.data.label} onChange={(e) => handleTokenSegmentChange(e.target.value)} placeholder="foreground" className="mt-1 font-mono" />
									<p className="text-xs text-muted-foreground">One name in the alias. A parent segment chains onto the front of it.</p>
								</Field>

								<Field>
									<Label className="text-sm font-medium text-muted-foreground">Alias</Label>
									<div className="mt-1 truncate rounded-xl border border-border bg-muted/40 px-3 py-2 font-mono text-sm text-foreground">{tokenPath}</div>
									<p className="text-xs text-muted-foreground">{tokenIsBranch ? "Values live on the leaves beneath this segment." : "The full name a variant role maps to."}</p>
								</Field>

								{/* One alias, one literal per theme, so the same name can follow the light
								    and the dark value without a second mapping. */}
								{showsThemeValues && (
									<>
										<div className="w-0.5 h-6 mx-auto bg-secondary" />
										<Field>
											<Label className="text-sm font-medium text-muted-foreground">Theme Values</Label>
											<div className="flex flex-col divide-y divide-border">
												{colorThemes.map((theme) => {
													const isDefault = isDefaultColorTheme(theme.id);
													const ownLiteralId = themeLiterals[theme.id];
													// A theme without its own literal follows the default one, so that
													// is what the row shows — quietly, because it isn't stored here.
													const literalId = ownLiteralId ?? (isDefault ? "" : (getThemeLiteralId(selectedNode.data, theme.id) ?? ""));

													return (
														<div key={theme.id} className="flex flex-col gap-1.5 pt-1.5 pb-2 first:pt-0.5">
															<div className="flex items-center justify-between gap-2">
																<span className="text-xs font-medium text-foreground">
																	{theme.label}
																	{isDefault && <span className="ml-1 font-normal text-muted-foreground">default</span>}
																</span>
																{isDefault ? null : ownLiteralId ? (
																	<Button type="button" variant="ghost" size="icon-sm" aria-label={`Clear the ${theme.label} value`} title={`Follow the ${defaultThemeLabel} theme`} onClick={() => handleClearThemeLiteral(theme.id)} className="text-muted-foreground hover:bg-background hover:text-foreground">
																		<X className="size-4" />
																	</Button>
																) : (
																	<span className="text-xs text-muted-foreground">follows {defaultThemeLabel}</span>
																)}
															</div>
															<ColorTokenPicker value={literalId} nodes={nodes} edges={edges} onSelect={(literalTokenId) => handleThemeLiteralChange(theme.id, literalTokenId)} ariaLabel={`${theme.label} literal`} literalsOnly muted={!isDefault && !ownLiteralId} />
														</div>
													);
												})}
											</div>
											<p className="text-xs text-muted-foreground">Each theme maps this alias to a literal. A theme without its own follows {defaultThemeLabel}.</p>
										</Field>
									</>
								)}
							</>
						) : (
							<>
								<div className="w-0.5 h-6 mx-auto bg-secondary" />
								<Field>
									<Label htmlFor="token-type" className="text-sm font-medium">
										Token Type
									</Label>
									<Select value={selectedNode.data.tokenType || ""} onValueChange={handleTokenTypeChange}>
										<SelectTrigger className="mt-1">
											<SelectValue placeholder="Select token type" />
										</SelectTrigger>
										<SelectContent>
											{tokenTypeOptions.map((option) => (
												<SelectItem key={option.value} value={option.value}>
													{option.label}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</Field>

								{selectedNode.data.tokenType && getTokenSubTypeOptions(selectedNode.data.tokenType).length > 0 && (
									<>
										<div className="w-0.5 h-6 mx-auto bg-secondary" />
										<Field>
											<Label htmlFor="token-subtype" className="text-sm font-medium text-muted-foreground">
												{selectedNode.data.tokenType === "spacing" ? "Spacing Type" : selectedNode.data.tokenType === "size" ? "Size Type" : "Subtype"}
											</Label>
											<Select value={selectedNode.data.tokenSubType || ""} onValueChange={handleTokenSubTypeChange}>
												<SelectTrigger className="mt-1">
													<SelectValue placeholder="Select subtype" />
												</SelectTrigger>
												<SelectContent>
													{getTokenSubTypeOptions(selectedNode.data.tokenType).map((option) => (
														<SelectItem key={option.value} value={option.value}>
															{option.label}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										</Field>
									</>
								)}
							</>
						)}

						{selectedNode.data.tokenSource && (
							<>
								<div className="w-0.5 h-6 mx-auto bg-secondary" />
								<Field>
									<Label className="text-sm font-medium text-muted-foreground">Source</Label>
									<div className="mt-1 space-y-1 rounded-xl border border-border bg-muted/40 p-2 text-xs">
										<div className="flex items-center justify-between gap-2">
											<span className="text-muted-foreground">File</span>
											<span className="truncate font-mono">{selectedNode.data.tokenSource}</span>
										</div>
										{selectedNode.data.tokenScope && (
											<div className="flex items-center justify-between gap-2">
												<span className="text-muted-foreground">Scope</span>
												<span className="truncate font-mono">{selectedNode.data.tokenScope}</span>
											</div>
										)}
										{selectedNode.data.tokenTheme && (
											<div className="flex items-center justify-between gap-2">
												<span className="text-muted-foreground">Theme</span>
												<span className="capitalize">{selectedNode.data.tokenTheme}</span>
											</div>
										)}
									</div>
								</Field>
							</>
						)}

						{!tokenIsSemantic && tokenType && (
							<>
								<div className="w-0.5 h-6 mx-auto bg-secondary" />
								<div className="flex flex-row">
									<Field>
										<Label htmlFor="token-format" className="text-sm font-medium text-muted-foreground">
											{tokenFormatLabel}
										</Label>
										<Select value={tokenFormat} onValueChange={handleTokenFormatChange}>
											<SelectTrigger className="mt-1">
												<SelectValue placeholder="Select format" />
											</SelectTrigger>
											<SelectContent>
												{tokenFormatOptions.map((option) => (
													<SelectItem key={option.value} value={option.value}>
														{option.label}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</Field>
									<div>
										<div className="w-0.5 h-9 mx-auto bg-secondary" />
										<div className="w-6 h-0.5 mx-auto bg-secondary" />
									</div>
									<Field>
										<Label htmlFor="token-value" className="text-sm font-medium text-muted-foreground">
											Value
										</Label>
										<div className="flex items-center gap-2">
											{isColorToken(tokenType) && <span className="ml-2 size-6 shrink-0 rounded-md border border-border" style={{ backgroundColor: tokenColorPreview ?? "transparent" }} aria-hidden="true" />}
											<Input id="token-value" value={selectedNode.data.tokenValue || ""} onChange={(e) => handleTokenValueChange(e.target.value)} placeholder={tokenFormatPlaceholder} className="mt-0 border-x-0 border-b-0 rounded-xl" inputMode={tokenValueInputMode} aria-invalid={tokenValueIsInvalid} />
										</div>
										{tokenValueIsInvalid && <p className="text-xs text-destructive-ink mt-1">Enter a valid {isColorToken(tokenType) ? tokenFormat?.toUpperCase() : tokenFormat} value</p>}
									</Field>
								</div>
							</>
						)}
					</div>
				)}
			</CardContent>

			<div className="mt-auto pt-4 space-y-2">
				{draft ? (
					<>
						<Button size="sm" onClick={onSaveDraft} className="w-full gap-2" disabled={!selectedNode.data.label.trim() || needsMainComponent}>
							<Plus className="w-4 h-4" />
							Create {getComponentTypeMeta(selectedNode.data.componentType).label}
						</Button>
						{needsMainComponent && <p className="text-xs text-muted-foreground">Assign a main component parent before creating this variant.</p>}
						<Button variant="outline" size="sm" onClick={onCancelDraft} className="w-full">
							Cancel
						</Button>
					</>
				) : (
					<Button variant="destructive" radius="full" onClick={onDeleteNode} className="w-full gap-2">
						<Trash2 className="w-4 h-4" />
						Delete Node
					</Button>
				)}
			</div>
		</Card>
	);
};
