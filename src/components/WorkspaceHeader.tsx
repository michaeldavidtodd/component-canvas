import { useMemo, useRef, useState } from "react";
import type { Node } from "@xyflow/react";
import { Check, History, Info, Lock, Palette, Pencil, Redo2, Undo2, Unlock } from "lucide-react";

import type { ComponentNodeData, ComponentType } from "@/types/component";
import type { ProjectVersion } from "@/types/project";
import type { ColorTheme } from "@/lib/colorThemes";
import { isPaletteNode } from "@/lib/colorPalettes";
import { COMPONENT_TYPES } from "@/lib/componentTypes";
import { formatVersionName } from "@/lib/versions";
import type { ViewMode } from "@/types/view";
import { VIEW_COPY } from "@/lib/viewCopy";
import { cn } from "@/lib/utils";
import { Badge, badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

interface WorkspaceHeaderProps {
	viewMode: ViewMode;
	nodes: Node<ComponentNodeData>[];
	visibleTypes: ReadonlySet<ComponentType>;
	onToggleType: (type: ComponentType) => void;
	isLocked?: boolean;
	/** Toggles the editing lock from the header popover. */
	onToggleLock?: () => void;
	canUndo: boolean;
	canRedo: boolean;
	onUndo: () => void;
	onRedo: () => void;
	onShowHistory?: () => void;
	/** Shared projects are read-only, so the editing controls are hidden. */
	readOnly?: boolean;
	/** When set, the header shows the preview context and actions instead of the editor controls. */
	previewVersion?: ProjectVersion | null;
	/** Forces preview mode even before a version resolves (e.g. while history loads). */
	previewMode?: boolean;
	projectName?: string;
	/** Color themes the document plans, so colors can be previewed per theme. */
	colorThemes?: readonly ColorTheme[];
	/** Theme the canvas and map resolve colors in. */
	colorThemeId?: string;
	onColorThemeChange?: (themeId: string) => void;
	/** Whether the canvas draws palette nodes, which it leaves out by default. */
	paletteNodesVisible?: boolean;
	onTogglePaletteNodes?: () => void;
	restoringVersionId?: string | null;
	onExitPreview?: () => void;
	onRestoreVersion?: (versionId: string) => void;
	/** Renames the open project; provided when the project is editable. */
	onRenameProject?: (name: string) => void | Promise<void>;
}

/**
 * The single header shared by the canvas, the Structured Map, and version
 * preview. It carries the view title plus the editing controls, only adds the
 * type filters in the map view where they apply, and swaps to the preview
 * actions while a saved version is being previewed. Staying mounted in every
 * mode keeps its height stable, so the floating aside never shifts position.
 */
export const WorkspaceHeader = ({ viewMode, nodes, visibleTypes, onToggleType, isLocked = false, onToggleLock, canUndo, canRedo, onUndo, onRedo, onShowHistory, readOnly = false, previewVersion = null, previewMode = false, projectName, colorThemes = [], colorThemeId, onColorThemeChange, paletteNodesVisible = false, onTogglePaletteNodes, restoringVersionId, onExitPreview, onRestoreVersion, onRenameProject }: WorkspaceHeaderProps) => {
	const isPreviewing = previewMode || !!previewVersion;
	const isMapView = viewMode === "tokens";
	const isRestoring = !!previewVersion && restoringVersionId === previewVersion.id;

	// The palette toggle only exists while a palette does, and only on the canvas,
	// because that is the view it changes.
	const hasPaletteNodes = useMemo(() => nodes.some((node) => isPaletteNode(node.data)), [nodes]);
	const showsPaletteToggle = hasPaletteNodes && viewMode === "canvas";

	// The header's title is the open project's name; with no project it falls back
	// to the view's name, so the header always says what you are looking at.
	const title = isPreviewing ? "Version Preview" : (projectName ?? VIEW_COPY[viewMode].label);
	const description = previewVersion ? `${formatVersionName(previewVersion)}${projectName ? ` · ${projectName}` : ""}` : isPreviewing ? "Loading version…" : VIEW_COPY[viewMode].description;

	// Renaming happens in place in the header: the project name is the title, and
	// clicking it opens the editor. Enter or a click away saves; Escape cancels.
	const canRename = !!projectName && !isPreviewing && !readOnly && !!onRenameProject;
	const [renaming, setRenaming] = useState(false);
	const [draftName, setDraftName] = useState("");
	const renameDoneRef = useRef(false);

	const startRename = () => {
		if (!projectName) return;
		renameDoneRef.current = false;
		setDraftName(projectName);
		setRenaming(true);
	};

	const commitRename = () => {
		// Enter saves and unmounts the input, which can fire blur; the done-flag
		// keeps that from saving twice.
		if (renameDoneRef.current) return;
		renameDoneRef.current = true;
		const next = draftName.trim();
		setRenaming(false);
		if (!next || next === projectName || !onRenameProject) return;
		void onRenameProject(next);
	};

	const cancelRename = () => {
		renameDoneRef.current = true;
		setRenaming(false);
	};

	// The theme filter only re-colors what the map shows. With no color-bearing
	// node in the document the filter would change nothing, so it stays out.
	const hasColors = useMemo(
		() =>
			nodes.some((node) => {
				const { componentType } = node.data;
				if (componentType === "token") {
					return Boolean(node.data.tokenValue) || Object.keys(node.data.tokenThemeLiterals ?? {}).length > 0;
				}
				if (componentType === "variant") {
					return (node.data.variantColors?.length ?? 0) > 0;
				}
				return false;
			}),
		[nodes],
	);

	// Counts reflect the project, not the current filter, so a hidden type still
	// shows how many nodes the toggle would reveal. Palette nodes are left out:
	// they are a grid with their own view, not map rows.
	const typeCounts = useMemo(() => {
		const counts = new Map<ComponentType, number>();
		for (const node of nodes) {
			if (node.hidden || isPaletteNode(node.data)) continue;
			const type = node.data.componentType;
			counts.set(type, (counts.get(type) ?? 0) + 1);
		}
		return counts;
	}, [nodes]);

	return (
		<header className="shrink-0 border-b border-border bg-canvas/95 backdrop-blur">
			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-3">
				<div className="min-w-0">
					<h1 className="min-w-0 font-display text-sm font-semibold leading-tight text-foreground">
						{renaming ? (
							<input
								value={draftName}
								onChange={(event) => setDraftName(event.target.value)}
								onKeyDown={(event) => {
									if (event.key === "Enter") {
										event.preventDefault();
										commitRename();
									}
									if (event.key === "Escape") {
										event.preventDefault();
										cancelRename();
									}
								}}
								onBlur={commitRename}
								onFocus={(event) => event.target.select()}
								autoFocus
								aria-label="Project name"
								className="h-7 lg:w-120 rounded-md border border-border bg-background px-2 text-sm font-semibold text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
							/>
						) : canRename ? (
							<button type="button" onClick={startRename} aria-label={`Rename project, currently ${projectName}`} className="group inline-flex max-w-full items-center gap-1.5 rounded-md px-1 text-left transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
								<Pencil className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
								<span className="truncate">{title}</span>
							</button>
						) : (
							<>
								<span className="block truncate">{title}</span>
								<p className="truncate text-xs text-muted-foreground">{description}</p>
							</>
						)}
					</h1>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{isPreviewing ? (
						<>
							<Button variant="outline" size="sm" onClick={onExitPreview}>
								Exit preview
							</Button>
							<Button size="sm" onClick={() => previewVersion && onRestoreVersion?.(previewVersion.id)} disabled={isRestoring || !previewVersion}>
								{isRestoring ? "Restoring..." : "Restore this version"}
							</Button>
						</>
					) : (
						<>
							{readOnly ? (
								isLocked && (
									<Badge className="gap-1">
										<Lock className="size-3" strokeWidth={3} />
										Editing locked
									</Badge>
								)
							) : (
								<Popover>
									<PopoverTrigger asChild>
										<button type="button" className={cn(badgeVariants({ variant: isLocked ? "default" : "outline" }), "cursor-pointer gap-1")}>
											{isLocked ? <Lock className="size-3" strokeWidth={3} /> : <Unlock className="size-3" strokeWidth={3} />}
											{isLocked ? "Editing locked" : "Editing enabled"}
										</button>
									</PopoverTrigger>
									<PopoverContent align="end" className="w-64 p-3">
										<div className="flex items-center justify-between gap-3">
											<div className="min-w-0">
												<p className="text-sm font-medium text-foreground">Editing locked</p>
												<p className="text-xs text-muted-foreground">Pause changes across every view.</p>
											</div>
											<Switch checked={isLocked} onCheckedChange={onToggleLock} aria-label="Toggle editing lock" />
										</div>
										<p className="mt-3 flex items-start gap-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
											<Info className="mt-0.5 size-3.5 shrink-0" />
											<span>You can also toggle editing from the dock's menu or the controls below the minimap.</span>
										</p>
									</PopoverContent>
								</Popover>
							)}
							{/* Palette nodes are hundreds of swatches, so the canvas hides them by
							    default; this is the only place to bring them back. */}
							{showsPaletteToggle && (
								<Button type="button" variant={paletteNodesVisible ? "secondary" : "outline"} size="xs" radius="full" aria-pressed={paletteNodesVisible} aria-label={paletteNodesVisible ? "Hide palette nodes on the canvas" : "Show palette nodes on the canvas"} title={paletteNodesVisible ? "Hide palette nodes on the canvas" : "Show palette nodes on the canvas"} onClick={onTogglePaletteNodes} className="gap-1.5">
									<Palette className="size-4" />
									Include color palette
								</Button>
							)}
							{!readOnly && (
								<div className="flex items-center gap-1">
									<Button variant="outline" size="icon" className="size-8" onClick={onUndo} disabled={isLocked || !canUndo} aria-label="Undo">
										<Undo2 className="size-3.5" />
									</Button>
									<Button variant="outline" size="icon" className="size-8" onClick={onRedo} disabled={isLocked || !canRedo} aria-label="Redo">
										<Redo2 className="size-3.5" />
									</Button>
									<Button variant="outline" size="icon" className="size-8" onClick={onShowHistory} aria-label="Version history">
										<History className="size-3.5" />
									</Button>
								</div>
							)}
						</>
					)}
				</div>
			</div>
			{isMapView && (
				<div className={cn("flex flex-wrap items-center gap-1.5 px-6 pb-3", isPreviewing && "invisible")} aria-hidden={isPreviewing || undefined}>
					{COMPONENT_TYPES.map(({ type, label, icon: Icon, textClass, bgClass }) => {
						const isVisible = visibleTypes.has(type);
						const count = typeCounts.get(type) ?? 0;
						const countLabel = `${count} ${label}${count === 1 ? "" : "s"}`;

						return (
							<Button key={type} type="button" aria-pressed={isVisible} title={`${isVisible ? "Hide" : "Show"} ${label}`} onClick={() => onToggleType(type)} radius="full" size="sm" className={`gap-2 border-2 ${isVisible ? `border-border bg-card shadow-xs ${textClass} hover:bg-muted/70` : "border-dashed border-border bg-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground"}`}>
								<Icon className="size-3.5 shrink-0" />
								<span className="text-foreground">{countLabel}</span>
								<span className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors ${isVisible ? `border-transparent ${bgClass}` : "border-current"}`} aria-hidden="true">
									{isVisible && <Check className="size-2.5 text-background" strokeWidth={3} />}
								</span>
							</Button>
						);
					})}
					{/* The canvas draws every theme at once, so only the map needs a
					    theme filter: a chip has room for one swatch. */}
					{colorThemes.length > 1 && hasColors && (
						<div className="ml-auto flex items-center gap-1.5">
							<ToggleGroup
								type="single"
								value={colorThemeId}
								onValueChange={(value) => {
									if (value) onColorThemeChange?.(value);
								}}
								aria-label="Theme filter"
								className="h-7 gap-0 rounded-full border border-border bg-background p-0.5"
							>
								{colorThemes.map((theme) => (
									<ToggleGroupItem key={theme.id} value={theme.id} size="sm" className="h-6 rounded-full px-2.5 text-xs">
										{theme.label}
									</ToggleGroupItem>
								))}
							</ToggleGroup>
							<Popover>
								<PopoverTrigger asChild>
									<button type="button" aria-label="About the theme filter" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
										<Info className="size-3.5" />
									</button>
								</PopoverTrigger>
								<PopoverContent side="top" align="end" className="w-64 p-3 text-xs">
									The map shows one theme at a time so its color relationships stay easy to see. This filter does not change the app's UI theme.
								</PopoverContent>
							</Popover>
						</div>
					)}
				</div>
			)}
		</header>
	);
};
