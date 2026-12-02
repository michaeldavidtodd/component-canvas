import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReactFlow, useStore } from "@xyflow/react";
import type { User as AuthUser } from "@supabase/supabase-js";
import { MessageCircleQuestion, Copy, Plus, LayoutGrid, Sparkles, ToggleLeft, ToggleRight, Save, History, Share, Check, ExternalLink, Edit2, User, LogIn, LogOut, FolderOpen, HelpCircle, EyeOff, Table2, Workflow, Lock, Unlock, ChevronLeft, ChevronRight, X, FileUp, Palette, Settings } from "lucide-react";
import { ComponentType } from "@/types/component";
import type { ViewMode } from "@/types/view";
import { COMPONENT_TYPES } from "@/lib/componentTypes";
import type { Project } from "@/types/project";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { useToast } from "@/hooks/use-toast";
import { useProject } from "@/hooks/project-context";
import { WEB_ORIGIN } from "@/lib/webOrigin";
import { openExternal } from "@/lib/openExternal";
import { cn } from "@/lib/utils";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { chordLabel } from "@/lib/platform";

// Approximate rendered node size, used to center a new node on the viewport
const NODE_WIDTH = 200;
const NODE_HEIGHT = 100;

// Subtle spring: a slight overshoot as the dock grows and settles.
const SPRING_EASE = "ease-spring";

// Padding of the dock card. The open value is triple the resting value; the
// card's bottom offset compensates so the dock row stays put (see below).
const DOCK_PADDING = "p-3";
const DOCK_PADDING_OPEN = "p-3";
const DOCK_BOTTOM = 24;
const DOCK_BOTTOM_OPEN = 24;

type DockGroupId = "add" | "import" | "layout" | "project" | "account";

/** Groups that edit the document; suppressed below 768px, where editing is desktop-only. */
const EDIT_ONLY_GROUPS: ReadonlySet<DockGroupId> = new Set(["add", "import", "layout"]);

interface DockRowProps {
	icon: ReactNode;
	title: string;
	description?: string;
	badge?: string;
	badgeVariant?: "default" | "outline";
	tileClassName?: string;
	titleClassName?: string;
	onClick?: () => void;
	disabled?: boolean;
}

const DockRow = ({ icon, title, description, badge, badgeVariant = "outline", tileClassName, titleClassName, onClick, disabled }: DockRowProps) => {
	const content = (
		<div className="w-full flex flex-row items-center justify-between gap-8">
			<div className="flex flex-row items-center gap-3">
				<span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tileClassName ?? "bg-muted text-foreground"}`}>{icon}</span>
				<span className="flex min-w-0 flex-col">
					<span className={`text-sm font-medium ${titleClassName ?? "text-foreground"}`}>{title}</span>
					{description ? <span className="truncate text-xs text-muted-foreground">{description}</span> : null}
				</span>
			</div>
			{badge ? (
				<Badge variant={badgeVariant} className="ml-auto shrink-0 text-xs">
					{badge}
				</Badge>
			) : null}
		</div>
	);

	if (!onClick) {
		return <div className="flex w-full items-center gap-3 rounded-xl p-2">{content}</div>;
	}

	return (
		<button type="button" onClick={onClick} disabled={disabled} className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-hidden disabled:opacity-60">
			{content}
		</button>
	);
};

const REPOSITORY_URL = "https://github.com/michaeldavidtodd/fig-node-planner";

/**
 * Support lives in the dock rather than in the first-run tour: a bug report is
 * somewhere you go back to, not a step you read once at the start.
 */
const SupportRow = () => <DockRow icon={<MessageCircleQuestion className="size-4" />} title="Support & feedback" description="Report a bug or request a feature" onClick={() => void openExternal(REPOSITORY_URL)} />;

interface DockButtonProps {
	icon: ReactNode;
	label: string;
	description?: string;
	// Persistent state (current view, lock on).
	selected?: boolean;
	// Transient state (this button's menu panel is open).
	expanded?: boolean;
	// Menu buttons expand a panel on hover, so they don't need a label tooltip.
	showTooltip?: boolean;
	onClick?: () => void;
	onMouseEnter?: () => void;
	onFocus?: () => void;
	ariaExpanded?: boolean;
	ariaControls?: string;
	ariaPressed?: boolean;
	disabled?: boolean;
	/** Marks the button as a target the onboarding tour can point at. */
	onboardingTarget?: string;
}

/**
 * A single icon-only control in the dock. View toggles reveal their label in a
 * tooltip that appears immediately on hover or focus; menu buttons instead
 * expand a panel on hover.
 */
const DockButton = ({ icon, label, description, selected, expanded, showTooltip = true, onClick, onMouseEnter, onFocus, ariaExpanded, ariaControls, ariaPressed, disabled, onboardingTarget }: DockButtonProps) => {
	const button = (
		<button type="button" data-onboarding-target={onboardingTarget} aria-label={label} aria-expanded={ariaExpanded} aria-controls={ariaControls} aria-pressed={ariaPressed} onClick={onClick} onMouseEnter={onMouseEnter} onFocus={onFocus} disabled={disabled} className={cn("flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-transparent transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-40", selected ? "bg-primary text-primary-foreground hover:bg-primary/90" : expanded ? "border-border bg-secondary text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
			{icon}
		</button>
	);

	if (!showTooltip) return button;

	return (
		<Tooltip>
			<TooltipTrigger asChild>{button}</TooltipTrigger>
			{/* Portal so the tooltip isn't clipped by the dock card's overflow-hidden. */}
			<TooltipPrimitive.Portal>
				<TooltipContent side="top" sideOffset={12} className="max-w-55">
					<span className="font-medium leading-none">{label}</span>
					{description ? <span className="text-xs leading-snug text-muted-foreground">{description}</span> : null}
				</TooltipContent>
			</TooltipPrimitive.Portal>
		</Tooltip>
	);
};

interface NodeDockProps {
	onAddNode: (type: ComponentType, position: { x: number; y: number }) => void;
	/** Start a draft in the properties panel instead of adding directly to the canvas. */
	onStartDraft?: (type: ComponentType) => void;
	/** Open the CSS token import dialog. */
	onImportCss?: () => void;
	// Layout
	onSmartLayout?: () => void;
	onCleanupLayout?: () => void;
	autoSmartLayout?: boolean;
	onToggleAutoSmartLayout?: () => void;
	onToggleUI?: () => void;
	// View
	viewMode?: ViewMode;
	onViewModeChange?: (mode: ViewMode) => void;
	isLocked?: boolean;
	onToggleLock?: () => void;
	// Project
	user?: AuthUser | null;
	isAnonymous?: boolean;
	currentProject?: Project | null;
	onSave?: () => void;
	onShowVersions?: () => void;
	onShowProjects?: () => void;
	autoSaveEnabled?: boolean;
	onToggleAutoSave?: () => void;
	// Account
	/** The name saved in the account, when it has one. */
	displayName?: string;
	onSignOut?: () => void;
	onNavigateToAuth?: () => void;
	onResetOnboarding?: () => void;
	// Settings
	/** Open the app settings dialog. */
	onOpenSettings?: () => void;
	/** Below 768px editing is desktop-only: edit-only groups stay out of the dock. */
	isMobile?: boolean;
}

/**
 * Figma-style floating dock at the bottom of the canvas.
 *
 * The dock is icon-only; hovering a control reveals its label in a tooltip.
 * View toggles (Canvas, Structured Map, Lock) sit on the left and reflect the
 * current state. Menu groups (Add, Layout, Project, Account) sit on the right
 * and expand a panel upward when activated. The dock is the app's primary
 * navigation.
 */
export const NodeDock = ({ onAddNode, onStartDraft, onImportCss, onSmartLayout, onCleanupLayout, autoSmartLayout, onToggleAutoSmartLayout, onToggleUI, viewMode = "canvas", onViewModeChange, isLocked = false, onToggleLock, user, isAnonymous, currentProject, onSave, onShowVersions, onShowProjects, autoSaveEnabled, onToggleAutoSave, onSignOut, onNavigateToAuth, onResetOnboarding, onOpenSettings, displayName, isMobile = false }: NodeDockProps) => {
	const [activeGroup, setActiveGroup] = useState<DockGroupId | null>(null);
	// Keep the last opened group mounted so its content stays visible while the
	// container animates closed.
	const [lastGroup, setLastGroup] = useState<DockGroupId>("add");
	const [contentHeight, setContentHeight] = useState(0);
	const contentRef = useRef<HTMLDivElement>(null);

	// The Layout menu only exists on the canvas. If the view changes while it is
	// open, close it. Add stays available in every view.
	useEffect(() => {
		if (viewMode === "canvas") return;
		setActiveGroup((current) => (current === "layout" ? null : current));
	}, [viewMode]);

	const [shareDialogOpen, setShareDialogOpen] = useState(false);
	const [copied, setCopied] = useState(false);
	const [editingName, setEditingName] = useState(false);
	const [newName, setNewName] = useState("");
	const [isSigningOut, setIsSigningOut] = useState(false);

	const { toggleProjectPublic, updateProject } = useProject();
	const { toast } = useToast();

	const { getViewport } = useReactFlow();
	const width = useStore((s) => s.width);
	const height = useStore((s) => s.height);

	const showProject = !!(user && !isAnonymous && currentProject);
	// The panel keeps the last opened group mounted while it animates closed.
	const basePanelGroup: DockGroupId = lastGroup === "project" && !showProject ? "add" : lastGroup;
	// Layout only exists on the canvas, so its panel is hidden in the other views.
	// Add is available in every view. On a phone the edit-only groups are out entirely.
	const editOnlyPanel = EDIT_ONLY_GROUPS.has(basePanelGroup);
	const panelGroup: DockGroupId | null = isMobile && editOnlyPanel ? null : viewMode !== "canvas" && basePanelGroup === "layout" ? "add" : basePanelGroup;
	const isPanelOpen = activeGroup !== null && panelGroup !== null;

	// Measure the menu's natural height before paint so the container can
	// animate to it in a single motion, including when switching groups. The
	// observer catches later content changes (e.g. the rename input).
	useLayoutEffect(() => {
		const element = contentRef.current;
		if (!element) return;

		const measure = () => {
			const measured = element.offsetHeight;
			setContentHeight((previous) => (previous === measured ? previous : measured));
		};

		measure();

		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [panelGroup, activeGroup]);

	const showGroup = (group: DockGroupId) => {
		// Edit-only groups never open on a phone; layout only exists on the canvas.
		if (isMobile && EDIT_ONLY_GROUPS.has(group)) return;
		if (viewMode !== "canvas" && group === "layout") return;
		setLastGroup(group);
		setActiveGroup(group);
	};

	// In the canvas view, place new nodes at the center of the visible canvas,
	// since the menu covers the lower part of the canvas when it is open. The other
	// views have no spatial canvas, so they open a draft in the properties panel.
	const handleAdd = (type: ComponentType) => {
		if (viewMode !== "canvas") {
			setActiveGroup(null);
			onStartDraft?.(type);
			return;
		}

		const { x, y, zoom } = getViewport();
		onAddNode(type, {
			x: (width / 2 - x) / zoom - NODE_WIDTH / 2,
			y: (height / 2 - y) / zoom - NODE_HEIGHT / 2,
		});
	};

	const handleShare = async () => {
		if (!currentProject) return;

		try {
			const shareToken = await toggleProjectPublic(currentProject.id, true);
			const shareUrl = `${WEB_ORIGIN}/share/${shareToken}`;

			await navigator.clipboard.writeText(shareUrl);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);

			toast({
				title: "Share link copied",
				description: "Anyone with the link can view this project.",
			});
		} catch {
			toast({
				title: "Couldn't create the share link",
				description: "Try again, or check your connection.",
				variant: "destructive",
			});
		}
	};

	const handleStopSharing = async () => {
		if (!currentProject) return;

		try {
			await toggleProjectPublic(currentProject.id, false);
			setShareDialogOpen(false);

			toast({
				title: "Share link removed",
				description: "This project is private again.",
			});
		} catch {
			toast({
				title: "Couldn't stop sharing",
				description: "Try again.",
				variant: "destructive",
			});
		}
	};

	const shareUrl = currentProject?.share_token ? `${WEB_ORIGIN}/share/${currentProject.share_token}` : "";

	const handleEditName = () => {
		setNewName(currentProject?.name || "");
		setEditingName(true);
	};

	const handleSaveName = async () => {
		if (!currentProject || !newName.trim()) return;

		try {
			await updateProject(currentProject.id, { name: newName.trim() });
			setEditingName(false);
		} catch {
			toast({
				title: "Couldn't rename the project",
				description: "Try again.",
				variant: "destructive",
			});
		}
	};

	const handleSignOut = async () => {
		if (!onSignOut) return;

		setIsSigningOut(true);
		try {
			await onSignOut();
		} catch {
			toast({
				title: "Couldn't sign out",
				description: "Try again.",
				variant: "destructive",
			});
		} finally {
			setIsSigningOut(false);
		}
	};

	// Editing stays desktop-only, so the edit-only groups never reach a phone.
	const allGroups: { id: DockGroupId; label: string; description: string; icon: ReactNode }[] = [
		{ id: "add", label: "Add", description: "Add a component to the project", icon: <Plus className="size-4" /> },
		{ id: "import", label: "Import", description: "Import tokens from a CSS file", icon: <FileUp className="size-4" /> },
		...(viewMode === "canvas" ? [{ id: "layout" as DockGroupId, label: "Layout", description: "Arrange and tidy the canvas", icon: <LayoutGrid className="size-4" /> }] : []),
		...(showProject ? [{ id: "project" as DockGroupId, label: "Project", description: "Versions, sharing, and auto-save", icon: <FolderOpen className="size-4" /> }] : []),
		{ id: "account", label: "Account", description: "Profile, theme, and sign out", icon: <User className="size-4" /> },
	];
	const groups = isMobile ? allGroups.filter((group) => !EDIT_ONLY_GROUPS.has(group.id)) : allGroups;

	const renderPanel = (group: DockGroupId | null) => {
		if (!group) return null;

		if (group === "add") {
			return (
				<div className="space-y-0.5">
					{COMPONENT_TYPES.map(({ type, label, description, icon: Icon, textClass }) => (
						<DockRow key={type} icon={<Icon className="size-4" />} title={label} description={description} tileClassName={textClass} titleClassName={textClass} onClick={() => handleAdd(type)} disabled={isLocked} />
					))}
				</div>
			);
		}

		if (group === "import") {
			return (
				<div className="space-y-0.5">
					<DockRow icon={<FileUp className="size-4" />} title="Import CSS" description="Generate tokens from CSS custom properties" onClick={() => { setActiveGroup(null); onImportCss?.(); }} disabled={isLocked} />
				</div>
			);
		}

		if (group === "layout") {
			return (
				<div className="space-y-0.5">
					<DockRow icon={<Sparkles className="size-4" />} title="Optimize" description="Arrange nodes into a clean tree layout" badge="Once" onClick={onSmartLayout} disabled={isLocked} />
					<DockRow icon={<LayoutGrid className="size-4" />} title="Clean up" description="Snap nodes to the grid" badge="Once" onClick={onCleanupLayout} disabled={isLocked} />
					<DockRow icon={autoSmartLayout ? <ToggleRight className="size-4" /> : <ToggleLeft className="size-4" />} title="Auto-optimize" description="Keep the layout tidy as you build" badge={autoSmartLayout ? "On" : "Off"} badgeVariant={autoSmartLayout ? "default" : "outline"} tileClassName={autoSmartLayout ? "bg-primary text-primary-foreground" : undefined} onClick={onToggleAutoSmartLayout} disabled={isLocked} />
					<DockRow icon={<EyeOff className="size-4" />} title="Hide UI" description="Hide panels and dock for a clean canvas" badge={chordLabel("\\")} onClick={onToggleUI} />
				</div>
			);
		}

		if (group === "project") {
			if (!currentProject) return null;

			return (
				<div className="flex flex-col gap-0.5">
					{editingName ? (
						<div className="flex items-center gap-1 p-2">
							<Input
								value={newName}
								onChange={(event) => setNewName(event.target.value)}
								onKeyDown={(event) => {
									if (event.key === "Enter") handleSaveName();
									if (event.key === "Escape") setEditingName(false);
								}}
								className="h-8 text-xs"
								placeholder="Project name"
								autoFocus
							/>
							<Button onClick={handleSaveName} className="h-8 w-8 p-0" disabled={!newName.trim()}>
								<Check className="size-4" />
							</Button>
						</div>
					) : (
						<div className="flex items-center gap-3 rounded-xl p-2">
							<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
								<FolderOpen className="size-4" />
							</span>
							<span className="flex min-w-0 flex-col">
								<span className="truncate text-sm font-medium text-foreground">{currentProject.name}</span>
								<span className="text-xs text-muted-foreground">Project</span>
							</span>
							<Button variant="ghost" size="sm" onClick={handleEditName} className="ml-auto h-7 w-7 shrink-0 p-0" aria-label="Rename project">
								<Edit2 className="h-3.5 w-3.5" />
							</Button>
						</div>
					)}

					<DockRow icon={autoSaveEnabled ? <ToggleRight className="size-4" /> : <ToggleLeft className="size-4" />} title="Auto-save" description="Save changes automatically" badge={autoSaveEnabled ? "On" : "Off"} badgeVariant={autoSaveEnabled ? "default" : "outline"} tileClassName={autoSaveEnabled ? "bg-primary text-primary-foreground" : undefined} onClick={onToggleAutoSave} />
					<DockRow icon={<Save className="size-4" />} title="Manual save" description="Save a new version" onClick={onSave} />
					<DockRow icon={<History className="size-4" />} title="History" description="Browse and restore versions" onClick={onShowVersions} />
					<Separator orientation="horizontal" className="-mx-2" />
					<DockRow icon={<Share className="size-4" />} title={currentProject.is_public ? "Manage sharing" : "Share"} description={currentProject.is_public ? "Public read-only link is active" : "Create a public read-only link"} onClick={() => setShareDialogOpen(true)} />
					<Separator orientation="horizontal" />
					<DockRow icon={<FolderOpen className="size-4" />} title="All projects" description="Browse and switch projects" onClick={onShowProjects} />

					<Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
						<DialogContent>
							<DialogHeader>
								<DialogTitle>Share your project with a link</DialogTitle>
							</DialogHeader>
							<div className="space-y-4">
								{currentProject.is_public ? (
									<>
										<p className="mb-2 text-sm text-muted-foreground">Anyone with this link can view but not edit your project.</p>
										<div className="flex gap-2">
											<Input value={shareUrl} readOnly className="text-xs" />
											<Button
												onClick={() => {
													navigator.clipboard.writeText(shareUrl);
													setCopied(true);
													setTimeout(() => setCopied(false), 2000);
												}}
											>
												{copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
											</Button>
											<Button variant="secondary" onClick={() => void openExternal(shareUrl)}>
												<ExternalLink className="h-3 w-3" />
											</Button>
										</div>
										<Button variant="destructive" onClick={handleStopSharing} className="w-full">
											Stop Sharing
										</Button>
									</>
								) : (
									<>
										<p className="text-sm text-muted-foreground">Create a public link to share your project as read-only with others.</p>
										<Button onClick={handleShare} className="w-full gap-2">
											<Share className="h-3 w-3" />
											Create Share Link
										</Button>
									</>
								)}
							</div>
						</DialogContent>
					</Dialog>
				</div>
			);
		}

		if (group === "account") {
			if (isAnonymous) {
				return (
					<div className="space-y-0.5">
						<DockRow icon={<User className="size-4" />} title="Guest mode" description="Changes aren't saved" />
						<DockRow icon={<LogIn className="size-4" />} title="Sign in" description="Save and share your projects" tileClassName="bg-primary text-primary-foreground" onClick={onNavigateToAuth} />
						<DockRow icon={<HelpCircle className="size-4" />} title="Tutorial" description="Replay the onboarding tour" onClick={onResetOnboarding} />
						<SupportRow />
					</div>
				);
			}

			if (!user) return null;

			return (
				<div className="space-y-0.5">
					<div className="flex items-center gap-3 rounded-xl p-2">
						<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
							<User className="size-4" />
						</span>
						<span className="flex min-w-0 flex-col">
							<span className="truncate text-sm font-medium text-foreground">{displayName || user.email?.split("@")[0] || "User"}</span>
							<span className="truncate text-xs text-muted-foreground">{user.email}</span>
						</span>
					</div>

					<DockRow icon={<LogOut className="size-4" />} title={isSigningOut ? "Signing out…" : "Sign out"} onClick={handleSignOut} disabled={isSigningOut} />
					<DockRow icon={<HelpCircle className="size-4" />} title="Tutorial" description="Replay the onboarding tour" onClick={onResetOnboarding} />
					<SupportRow />

					<div className="space-y-1 rounded-xl p-2">
						{/*<span className="text-xs font-medium text-muted-foreground">Theme</span>*/}
						<ThemeToggle />
					</div>
				</div>
			);
		}

		return null;
	};

	// The card's padding grows when open; lowering its bottom edge by the same
	// amount keeps the dock row anchored to the same spot on screen.
	return (
		<TooltipProvider delayDuration={0} skipDelayDuration={0}>
			<div className={`absolute left-1/2 z-20 -translate-x-1/2 transition-[bottom] duration-300 ${SPRING_EASE}`} data-onboarding-target="dock" style={{ bottom: isPanelOpen ? DOCK_BOTTOM_OPEN : DOCK_BOTTOM }} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
				<div
					className={`box-content flex flex-col items-center overflow-hidden rounded-3xl border border-border bg-background/90 shadow-lg backdrop-blur-md transition-[padding] duration-300 ${SPRING_EASE} ${isPanelOpen ? DOCK_PADDING_OPEN : DOCK_PADDING}`}
					onMouseLeave={(event) => {
							// Keep the panel open while focus is anywhere inside the dock,
							// so a mixed-input user who tabbed in doesn't lose it to a
							// passing pointer.
							if (event.currentTarget.contains(document.activeElement)) return;
							setActiveGroup(null);
						}}
					onBlur={(event) => {
						if (!event.currentTarget.contains(event.relatedTarget as Node)) {
							setActiveGroup(null);
						}
					}}
					onKeyDown={(event) => {
						if (event.key === "Escape") {
							event.stopPropagation();
							setActiveGroup(null);
						}
					}}
				>
					<div className={`overflow-hidden transition-[height] duration-300 w-full ${SPRING_EASE}`} style={{ height: isPanelOpen ? contentHeight : 0 }}>
						<div id="node-dock-panel" ref={contentRef} className={`w-0 min-w-full pb-2 transition-[opacity,visibility] duration-300 ${SPRING_EASE} ${isPanelOpen ? "visible opacity-100 min-w-fit w-full" : "invisible opacity-0"}`}>
							{renderPanel(panelGroup)}
						</div>
					</div>

					<div className={`flex w-fit items-center justify-center gap-1 transition-[padding] duration-300 ${SPRING_EASE} ${isPanelOpen ? "pt-2" : ""}`}>
						{/* View toggles: always visible, reflect the current state, and
						    reveal their label in a tooltip on hover. */}
						<div className="flex items-center gap-2" data-onboarding-target="view-toggles">
							<DockButton
								icon={<Workflow className="size-4" />}
								label="Canvas view"
								description="Free-form map for building and connecting nodes"
								selected={viewMode === "canvas"}
								ariaPressed={viewMode === "canvas"}
								onMouseEnter={() => setActiveGroup(null)}
								onFocus={() => setActiveGroup(null)}
								onClick={() => {
									setActiveGroup(null);
									onViewModeChange?.("canvas");
								}}
							/>
							<DockButton
								icon={<Table2 className="size-4" />}
								label="Grid view"
								description="Structured grid of components, variants, and tokens"
								selected={viewMode === "tokens"}
								ariaPressed={viewMode === "tokens"}
								onMouseEnter={() => setActiveGroup(null)}
								onFocus={() => setActiveGroup(null)}
								onClick={() => {
									setActiveGroup(null);
									onViewModeChange?.("tokens");
								}}
							/>
							<DockButton
								onboardingTarget="view-palettes"
								icon={<Palette className="size-4" />}
								label="Palettes"
								description="Color palettes: one hue per row, one shade per column"
								selected={viewMode === "palettes"}
								ariaPressed={viewMode === "palettes"}
								onMouseEnter={() => setActiveGroup(null)}
								onFocus={() => setActiveGroup(null)}
								onClick={() => {
									setActiveGroup(null);
									onViewModeChange?.("palettes");
								}}
							/>
							{!isMobile && (
								<DockButton
									icon={isLocked ? <Lock className="size-4" /> : <Unlock className="size-4" />}
									label={isLocked ? "Unlock editing" : "Lock editing"}
									description="Prevent changes in every view"
									selected={isLocked}
									ariaPressed={isLocked}
									onMouseEnter={() => setActiveGroup(null)}
									onFocus={() => setActiveGroup(null)}
									onClick={() => {
										setActiveGroup(null);
										onToggleLock?.();
									}}
								/>
							)}
						</div>

						<div className="mx-1 h-6 w-px shrink-0 bg-border" />

						{/* Menu groups: expand a panel upward on hover or focus. */}
						<div className="flex items-center gap-2">
							{groups.map((group) => {
								const isActive = isPanelOpen && activeGroup === group.id;
								return <DockButton key={group.id} onboardingTarget={`dock-group-${group.id}`} icon={group.icon} label={group.label} description={group.description} expanded={isActive} showTooltip={false} ariaExpanded={isActive} ariaControls="node-dock-panel" onMouseEnter={() => showGroup(group.id)} onFocus={() => showGroup(group.id)} onClick={() => showGroup(group.id)} />;
							})}
							<DockButton
								icon={<Settings className="size-4" />}
								label="Settings"
								description="App settings"
								onMouseEnter={() => setActiveGroup(null)}
								onFocus={() => setActiveGroup(null)}
								onClick={() => {
									setActiveGroup(null);
									onOpenSettings?.();
								}}
							/>
						</div>
					</div>
				</div>
			</div>
		</TooltipProvider>
	);
};

interface VersionPreviewDockProps {
	versionName: string;
	/** Zero-based position in the version list, newest first. -1 when unknown. */
	index: number;
	total: number;
	canGoNewer: boolean;
	canGoOlder: boolean;
	onGoNewer: () => void;
	onGoOlder: () => void;
	onExit: () => void;
}

/**
 * Dock shown while a saved version is previewed. It replaces the editing dock
 * with history navigation: step to older or newer versions, see where the
 * preview sits in the list, and leave the preview. Arrow keys mirror the step
 * buttons.
 */
export const VersionPreviewDock = ({ versionName, index, total, canGoNewer, canGoOlder, onGoNewer, onGoOlder, onExit }: VersionPreviewDockProps) => {
	const positionLabel = index >= 0 ? `${index + 1} of ${total}` : `${total} version${total === 1 ? "" : "s"}`;

	return (
		<TooltipProvider delayDuration={0} skipDelayDuration={0}>
			<div className="absolute left-1/2 z-20 -translate-x-1/2" style={{ bottom: DOCK_BOTTOM }} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
				<div className="box-content flex items-center gap-1 rounded-3xl border border-border bg-background/90 p-3 shadow-lg backdrop-blur-md">
					<DockButton icon={<ChevronLeft className="size-4" />} label="Newer version" description="Move toward the latest (←)" onClick={onGoNewer} disabled={!canGoNewer} />
					<div className="flex min-w-0 flex-col items-center px-2">
						<span className="max-w-[18rem] truncate text-sm font-medium text-foreground">{versionName}</span>
						<span className="text-xs text-muted-foreground">{positionLabel}</span>
					</div>
					<DockButton icon={<ChevronRight className="size-4" />} label="Older version" description="Move toward the oldest (→)" onClick={onGoOlder} disabled={!canGoOlder} />
					<div className="mx-1 h-6 w-px shrink-0 bg-border" />
					<DockButton icon={<X className="size-4" />} label="Exit preview" description="Return to the live canvas" onClick={onExit} />
				</div>
			</div>
		</TooltipProvider>
	);
};
