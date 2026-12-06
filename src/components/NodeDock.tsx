import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReactFlow, useStore } from "@xyflow/react";
import type { User as AuthUser } from "@supabase/supabase-js";
import {
	Activity,
	Check,
	ChevronLeft,
	ChevronRight,
	Copy,
	ExternalLink,
	EyeOff,
	FileUp,
	FolderOpen,
	History,
	LayoutGrid,
	Lock,
	LogIn,
	LogOut,
	Menu,
	MessageCircleQuestion,
	Palette,
	Plus,
	Save,
	Search,
	Settings,
	Share,
	Sparkles,
	Table2,
	ToggleLeft,
	ToggleRight,
	Unlock,
	UserRound,
	Workflow,
	X,
	type LucideIcon,
} from "lucide-react";
import { ComponentType } from "@/types/component";
import type { ViewMode } from "@/types/view";
import { COMPONENT_TYPES } from "@/lib/componentTypes";
import type { Project } from "@/types/project";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useProject } from "@/hooks/project-context";
import { WEB_ORIGIN } from "@/lib/webOrigin";
import { openExternal } from "@/lib/openExternal";
import { cn } from "@/lib/utils";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { chordLabel } from "@/lib/platform";
import { SETTINGS_SECTIONS, type SettingsSection } from "@/lib/settingsSections";
import { VIEW_COPY } from "@/lib/viewCopy";

// Approximate rendered node size, used to center a new node on the viewport
const NODE_WIDTH = 200;
const NODE_HEIGHT = 100;

// Subtle spring: a slight overshoot as the menu resizes and settles.
const SPRING_EASE = "ease-spring";

const DOCK_BOTTOM = 24;

/** Padding inside the dock bar and inside the menu card above it. */
const DOCK_PADDING = "p-2";
const MENU_PADDING = "p-3";

/** The dock bar keeps the dock's translucency over the canvas. */
const DOCK_CARD = "box-content rounded-2xl border border-border bg-background/90 shadow-lg backdrop-blur-md";

/**
 * The menu is a panel, not part of the bar's chrome: it sits on `--card` above
 * the canvas the way every other panel does, and opaque, so the plan never
 * shows through the labels.
 */
const MENU_CARD = "box-content rounded-3xl border border-border bg-card shadow-lg";

/**
 * One glyph size and one weight across the dock. It sits a step above the
 * app's 16px icons: the dock is read at a glance, from a distance.
 */
const DOCK_ICON = "size-6";
const DOCK_STROKE = 1.5;

type DockGroupId = "menu" | "add" | "import" | "layout";

/** The menu's two levels: the destinations, and settings one step behind them. */
type MenuLevel = "top" | "settings";

/** Groups that edit the document; suppressed below 768px, where editing is desktop-only. */
const EDIT_ONLY_GROUPS: ReadonlySet<DockGroupId> = new Set(["add", "import", "layout"]);

/** One entry in the dock bar: the menu, or a tool that opens its own panel. */
interface DockGroup {
	id: DockGroupId;
	label: string;
	description: string;
	icon: ReactNode;
}

/** One row of the menu, so the search can filter what the grid draws. */
interface MenuEntry {
	key: string;
	icon: ReactNode;
	title: string;
	description?: string;
	active?: boolean;
	trailing?: ReactNode;
	badge?: string;
	badgeVariant?: "default" | "outline";
	onClick?: () => void;
	disabled?: boolean;
}

/** The views, in the order the menu lists them. */
const VIEWS: { mode: ViewMode; icon: LucideIcon }[] = [
	{ mode: "canvas", icon: Workflow },
	{ mode: "tokens", icon: Table2 },
	{ mode: "palettes", icon: Palette },
];

interface DockRowProps {
	icon: ReactNode;
	title: string;
	description?: string;
	/** The current view or the open panel: colour on the row, and a filled check. */
	active?: boolean;
	/** A mark other than the active check: a chevron, or a shortcut hint. */
	trailing?: ReactNode;
	badge?: string;
	badgeVariant?: "default" | "outline";
	/** Clamps the description so a grid of equal columns stays a predictable width. */
	capped?: boolean;
	onClick?: () => void;
	disabled?: boolean;
}

/**
 * The mark on the row you are on. A filled circle reads before the label does,
 * so the current view and the open panel are not something you have to scan for.
 */
const ActiveMark = () => (
	<span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
		<Check className="size-4" strokeWidth={3} />
	</span>
);

/**
 * One destination or setting, drawn as a bordered pill: the row carries its own
 * label, so nothing in the menu depends on a tooltip to be understood.
 */
const DockRow = ({ icon, title, description, active = false, trailing, badge, badgeVariant = "outline", capped = false, onClick, disabled }: DockRowProps) => {
	const mark = trailing ?? (active ? <ActiveMark /> : null);

	const body = (
		<>
			<span className="flex size-7 shrink-0 items-center justify-center">{icon}</span>
			<span className={cn("flex min-w-0 flex-col", capped && "max-w-48")}>
				<span className={cn("whitespace-nowrap text-sm font-medium", active ? "text-primary" : "text-foreground")}>{title}</span>
				{/* A phone has room for the label, not the sentence. */}
				{description ? <span className="truncate text-xs text-muted-foreground max-md:hidden">{description}</span> : null}
			</span>
			{badge ? (
				<Badge variant={badgeVariant} className="ml-auto shrink-0 text-xs">
					{badge}
				</Badge>
			) : null}
			{mark ? <span className="ml-auto flex shrink-0 items-center pl-4 text-muted-foreground">{mark}</span> : null}
		</>
	);

	const rowClass = cn("flex items-center gap-3 rounded-full border px-4 py-2.5 text-left", active ? "border-primary/40 bg-primary/5" : "border-border");

	if (!onClick) {
		return <div className={rowClass}>{body}</div>;
	}

	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			className={cn(rowClass, "cursor-pointer transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60")}
		>
			{body}
		</button>
	);
};

const REPOSITORY_URL = "https://github.com/michaeldavidtodd/fig-node-planner";

/**
 * Support lives in the dock rather than in the first-run tour: a bug report is
 * somewhere you go back to, not a step you read once at the start.
 */
const SupportRow = () => (
	<DockRow icon={<MessageCircleQuestion className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title="Support & feedback" description="Report a bug or request a feature" onClick={() => void openExternal(REPOSITORY_URL)} />
);

interface DockButtonProps {
	icon: ReactNode;
	label: string;
	/** Visible text beside the icon; renders the control as a labeled pill. */
	text?: string;
	description?: string;
	// Transient state (this button's menu panel is open).
	expanded?: boolean;
	// Menu buttons expand a panel on hover, so they don't need a label tooltip.
	showTooltip?: boolean;
	onClick?: () => void;
	onMouseEnter?: () => void;
	onFocus?: () => void;
	ariaExpanded?: boolean;
	ariaControls?: string;
	disabled?: boolean;
	/** Marks the button as a target the onboarding tour can point at. */
	onboardingTarget?: string;
}

/**
 * A single icon control in the dock bar. Menu buttons expand the menu card
 * above the bar on hover, focus, or click; the rest are direct actions and
 * reveal their label in a tooltip.
 */
const DockButton = ({ icon, label, text, description, expanded, showTooltip = true, onClick, onMouseEnter, onFocus, ariaExpanded, ariaControls, disabled, onboardingTarget }: DockButtonProps) => {
	const button = (
		<button
			type="button"
			data-onboarding-target={onboardingTarget}
			aria-label={label}
			aria-expanded={ariaExpanded}
			aria-controls={ariaControls}
			onClick={onClick}
			onMouseEnter={onMouseEnter}
			onFocus={onFocus}
			disabled={disabled}
			className={cn(
				"flex cursor-pointer items-center justify-center rounded-lg border border-transparent transition-colors",
				text ? "h-12 gap-2.5 px-4" : "h-10 px-4",
				"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
				"disabled:cursor-not-allowed disabled:opacity-40",
				expanded ? "border-border bg-secondary text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
			)}
		>
			{icon}
			{text ? <span className="whitespace-nowrap text-sm font-medium">{text}</span> : null}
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
	// Review
	/** Whether the review panel is open, so its row reads as checked. */
	showTokenHealth?: boolean;
	onToggleTokenHealth?: () => void;
	/** Whether the advisor thread is open, so its row reads as checked. */
	showAiReview?: boolean;
	onOpenAiReview?: () => void;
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
	/** Open the app settings dialog, optionally on one of its sections. */
	onOpenSettings?: (section?: SettingsSection) => void;
	/** Below 768px editing is desktop-only: edit-only groups stay out of the dock. */
	isMobile?: boolean;
}

/**
 * Figma-style floating navigation at the bottom of the canvas.
 *
 * The dock bar is one card of icon controls; the menu is a second card directly
 * above it, so a menu is a surface of its own rather than a cavity opening
 * inside the bar. The menu is sized to the panel it shows and springs between
 * sizes as the pointer crosses from one dock control to the next.
 *
 * The menu's top level is where you go: Canvas, Structured Map, Palettes,
 * Review, and the AI advisor, each row naming itself and showing its state.
 * Settings sits one step behind it — the section rows drill into the settings
 * dialog, which opens on the section they name — and the dock bar keeps the
 * tools that edit the document: Add, Import, Layout, and Project.
 */
export const NodeDock = ({ onAddNode, onStartDraft, onImportCss, onSmartLayout, onCleanupLayout, autoSmartLayout, onToggleAutoSmartLayout, onToggleUI, viewMode = "canvas", onViewModeChange, isLocked = false, onToggleLock, showTokenHealth = false, onToggleTokenHealth, showAiReview = false, onOpenAiReview, user, isAnonymous, currentProject, onSave, onShowVersions, onShowProjects, autoSaveEnabled, onToggleAutoSave, onSignOut, onNavigateToAuth, onOpenSettings, displayName, isMobile = false }: NodeDockProps) => {
	const [activeGroup, setActiveGroup] = useState<DockGroupId | null>(null);
	// Keep the last opened group mounted so the menu can measure it while it is
	// closed, and still show it while the card animates shut.
	const [lastGroup, setLastGroup] = useState<DockGroupId>("menu");
	const [menuLevel, setMenuLevel] = useState<MenuLevel>("top");
	// Filter for the launcher's rows; cleared whenever a different menu opens.
	const [search, setSearch] = useState("");
	const backRef = useRef<HTMLButtonElement>(null);
	// The panel's natural size, which the card around it animates to.
	const [panelSize, setPanelSize] = useState({ width: 0, height: 0 });
	// The page whose natural width the card has measured. Until then the content
	// is max-content; after, it fills the fixed card so filtering never resizes it.
	const [measuredSession, setMeasuredSession] = useState<string | null>(null);
	const contentRef = useRef<HTMLDivElement>(null);
	// The dock lives inside the workspace main; the menu card is clamped to that
	// width, not the React Flow viewport, which is only measured in the canvas.
	const dockRef = useRef<HTMLDivElement>(null);
	const [containerWidth, setContainerWidth] = useState(0);
	// The menu page whose size the card currently holds. Within one shown page
	// the size is held; a new page (another dock button, or the settings level)
	// adopts the new content's size once, so filtering never resizes under the pointer.
	const sizeSessionRef = useRef("");

	// The Layout menu only exists on the canvas. If the view changes while it is
	// open, close it. The menu and Add stay available in every view.
	useEffect(() => {
		if (viewMode === "canvas") return;
		setActiveGroup((current) => (current === "layout" ? null : current));
	}, [viewMode]);

	const [shareDialogOpen, setShareDialogOpen] = useState(false);
	const [copied, setCopied] = useState(false);
	const [isSigningOut, setIsSigningOut] = useState(false);

	const { toggleProjectPublic } = useProject();
	const { toast } = useToast();

	const { getViewport } = useReactFlow();
	const width = useStore((s) => s.width);
	const height = useStore((s) => s.height);

	const showProject = !!(user && !isAnonymous && currentProject);
	// The panel keeps the last opened group mounted while the card animates shut.
	// Layout only exists on the canvas, so its panel is hidden in the other views.
	// Add is available in every view. On a phone the edit-only groups are out entirely.
	const editOnlyPanel = EDIT_ONLY_GROUPS.has(lastGroup);
	const panelGroup: DockGroupId | null = isMobile && editOnlyPanel ? null : viewMode !== "canvas" && lastGroup === "layout" ? "menu" : lastGroup;
	const isPanelOpen = activeGroup !== null && panelGroup !== null;

	// The levels are the same card; focus follows the change so a keyboard user
	// lands on the way back rather than at the top of the page.
	useEffect(() => {
		if (menuLevel === "settings") backRef.current?.focus();
	}, [menuLevel]);

	// Measure the dock's container so the menu card can clamp to the space it has.
	// React Flow's own width is only tracked while the canvas is mounted, so it
	// reads zero in the map and palette views.
	useLayoutEffect(() => {
		const parent = dockRef.current?.parentElement;
		if (!parent) return;

		const measure = () => setContainerWidth(parent.clientWidth);
		measure();

		const observer = new ResizeObserver(measure);
		observer.observe(parent);
		return () => observer.disconnect();
	}, []);

	// The page the card is sized for: another dock button or the settings level is
	// a different page; filtering within a page is not.
	const sizeSession = `${activeGroup ?? "closed"}:${menuLevel}`;

	// Measure each page before paint so the card can animate to its size in one
	// motion, then hold that width. The content is max-content until measured so it
	// reads its natural width; after, it fills the fixed card, so a filtered list or
	// a flipped switch never resizes it.
	useLayoutEffect(() => {
		const element = contentRef.current;
		if (!element) return;
		if (sizeSession === sizeSessionRef.current) return;
		sizeSessionRef.current = sizeSession;

		// Reading offsetWidth here forces layout, so the natural size is correct even
		// though the card still shows its previous dimensions.
		const next = { width: Math.ceil(element.offsetWidth), height: Math.ceil(element.offsetHeight) };
		setPanelSize((previous) => (previous.width === next.width && previous.height === next.height ? previous : next));
		setMeasuredSession(sizeSession);
	}, [sizeSession]);

	// The menu stays open until it is dismissed on purpose: a press anywhere
	// outside the dock, Escape, or the toggle on its own button. A leaving pointer
	// is never a dismissal. The dock stops propagation of its own pointer events,
	// so this listener only ever sees genuine outside presses; the contains check
	// is a safety net for anything rendered in a portal.
	useEffect(() => {
		if (!isPanelOpen) return;
		const handlePointerDown = (event: PointerEvent) => {
			if (dockRef.current?.contains(event.target as Node)) return;
			setActiveGroup(null);
		};
		document.addEventListener("pointerdown", handlePointerDown);
		return () => document.removeEventListener("pointerdown", handlePointerDown);
	}, [isPanelOpen]);

	const showGroup = (group: DockGroupId) => {
		// Edit-only groups never open on a phone; layout only exists on the canvas.
		if (isMobile && EDIT_ONLY_GROUPS.has(group)) return;
		if (viewMode !== "canvas" && group === "layout") return;
		// Opening a different group starts it at its own first level, unfiltered.
		if (group !== activeGroup) {
			setMenuLevel("top");
			setSearch("");
		}
		setLastGroup(group);
		setActiveGroup(group);
	};

	// A phone has no hover to close the menu with, so a row that acts dismisses
	// it. On the desktop the pointer is already inside, and the menu stays.
	const closeIfTouch = () => {
		if (isMobile) setActiveGroup(null);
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
	// Everything you go to — the views, the review, the project, the account, and
	// the settings — is inside the menu.
	const allGroups: DockGroup[] = [
		{ id: "menu", label: "Menu", description: "Views, review, project, and settings", icon: <Menu className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> },
		{ id: "add", label: "Add", description: "Add a component to the project", icon: <Plus className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> },
		{ id: "import", label: "Import", description: "Import tokens from a CSS file", icon: <FileUp className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> },
		...(viewMode === "canvas" ? [{ id: "layout" as DockGroupId, label: "Layout", description: "Arrange and tidy the canvas", icon: <LayoutGrid className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> }] : []),
	];
	const groups = isMobile ? allGroups.filter((group) => !EDIT_ONLY_GROUPS.has(group.id)) : allGroups;
	const menuGroup = groups.find((group) => group.id === "menu");
	const editGroups = groups.filter((group) => EDIT_ONLY_GROUPS.has(group.id));

	const renderPanel = (group: DockGroupId | null) => {
		if (!group) return null;

		if (group === "menu") {
			/** Opens the settings dialog on one section, and leaves the dock. */
			const openSection = (section: SettingsSection) => {
				setActiveGroup(null);
				onOpenSettings?.(section);
			};

			// A column of the launcher: a label over the rows the search left standing.
			// An empty column keeps its slot, so filtering never shifts the others.
			const renderColumn = (label: string, entries: MenuEntry[]) => (
				<div className="flex min-w-0 flex-col gap-1.5">
					{entries.length > 0 && <span className="px-4 pb-0.5 text-xs font-medium text-muted-foreground">{label}</span>}
					{entries.map(({ key, ...row }) => (
						<DockRow key={key} {...row} capped />
					))}
				</div>
			);

			// The settings list, one step behind the launcher: each row opens the
			// dialog on the section it names.
			if (menuLevel === "settings") {
				return (
					<div className="-mx-1 -my-1 max-h-[70vh] overflow-y-auto px-1 py-1">
						<div className="flex flex-col gap-1.5">
							<button
								ref={backRef}
								type="button"
								onClick={() => setMenuLevel("top")}
								className="flex w-full cursor-pointer items-center gap-1 rounded-full px-4 py-1.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
							>
								<ChevronLeft className="size-4" strokeWidth={DOCK_STROKE} />
								Back
							</button>

							{isAnonymous || !user ? (
								<DockRow icon={<UserRound className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title="Guest mode" description="Changes aren't saved" />
							) : (
								<DockRow
									icon={<UserRound className={DOCK_ICON} strokeWidth={DOCK_STROKE} />}
									title={displayName || user.email?.split("@")[0] || "Account"}
									description={user.email}
									trailing={<ChevronRight className="size-4" strokeWidth={DOCK_STROKE} />}
									onClick={() => openSection("account")}
								/>
							)}

							{isAnonymous && <DockRow icon={<LogIn className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title="Sign in" description="Save and share your projects" onClick={onNavigateToAuth} />}

							<Separator orientation="horizontal" className="my-1 bg-foreground/20" />

							{SETTINGS_SECTIONS.filter((section) => section.id !== "account" || (!!user && !isAnonymous)).map(({ id, label, description, icon: Icon }) => (
								<DockRow key={id} icon={<Icon className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title={label} description={description} trailing={<ChevronRight className="size-4" strokeWidth={DOCK_STROKE} />} onClick={() => openSection(id)} />
							))}

							<Separator orientation="horizontal" className="my-1 bg-foreground/20" />

							<SupportRow />

							{!isAnonymous && user && <DockRow icon={<LogOut className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title={isSigningOut ? "Signing out…" : "Sign out"} onClick={handleSignOut} disabled={isSigningOut} />}
						</div>
					</div>
				);
			}

			// The launcher. One menu holds everything you go to: the views and the
			// two review surfaces on the left, the project (or the account, in guest
			// mode) on the right, and a search over both.
			const leftColumn: MenuEntry[] = [
				...VIEWS.map(({ mode, icon: Icon }): MenuEntry => ({
					key: mode,
					icon: <Icon className={DOCK_ICON} strokeWidth={DOCK_STROKE} />,
					title: VIEW_COPY[mode].label,
					description: VIEW_COPY[mode].description,
					active: viewMode === mode,
					onClick: () => {
						onViewModeChange?.(mode);
						closeIfTouch();
					},
				})),
				{
					key: "review",
					icon: <Activity className={DOCK_ICON} strokeWidth={DOCK_STROKE} />,
					title: "Review",
					description: "Find structural problems in the plan",
					active: showTokenHealth,
					onClick: () => {
						onToggleTokenHealth?.();
						closeIfTouch();
					},
				},
				{
					key: "advisor",
					icon: <Sparkles className={DOCK_ICON} strokeWidth={DOCK_STROKE} />,
					title: "AI advisor",
					description: `A second opinion on the plan (${chordLabel("K")})`,
					active: showAiReview,
					onClick: () => {
						onOpenAiReview?.();
						closeIfTouch();
					},
				},
			];

			// Signed in but with no project open (the browser, a failed load): the
			// column is the account, not the guest prompt.
			const signedIn = !!user && !isAnonymous;

			const rightColumn: MenuEntry[] = showProject && currentProject
				? [
						{ key: "lock", icon: isLocked ? <Lock className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> : <Unlock className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "Lock editing", description: "Prevent changes in every view", badge: isLocked ? "On" : "Off", badgeVariant: isLocked ? "default" : "outline", onClick: onToggleLock },
						{ key: "auto-save", icon: autoSaveEnabled ? <ToggleRight className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> : <ToggleLeft className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "Auto-save", description: "Save changes automatically", badge: autoSaveEnabled ? "On" : "Off", badgeVariant: autoSaveEnabled ? "default" : "outline", onClick: onToggleAutoSave },
						{ key: "save", icon: <Save className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "Manual save", description: "Save a new version", onClick: onSave },
						{ key: "history", icon: <History className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "History", description: "Browse and restore versions", onClick: onShowVersions },
						{ key: "share", icon: <Share className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: currentProject.is_public ? "Manage sharing" : "Share", description: currentProject.is_public ? "Public read-only link is active" : "Create a public read-only link", onClick: () => setShareDialogOpen(true) },
					]
				: signedIn && user
					? [{ key: "account", icon: <UserRound className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: displayName || user.email?.split("@")[0] || "Account", description: user.email, trailing: <ChevronRight className="size-4" strokeWidth={DOCK_STROKE} />, onClick: () => openSection("account") }]
					: [
							{ key: "guest", icon: <UserRound className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "Guest mode", description: "Changes aren't saved" },
							{ key: "sign-in", icon: <LogIn className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "Sign in", description: "Save and share your projects", onClick: onNavigateToAuth },
						];

			const settingsEntry: MenuEntry = {
				key: "settings",
				icon: <Settings className={DOCK_ICON} strokeWidth={DOCK_STROKE} />,
				title: "Settings",
				description: "Preferences, account, and sign out",
				trailing: <ChevronRight className="size-4" strokeWidth={DOCK_STROKE} />,
				onClick: () => {
					setSearch("");
					setMenuLevel("settings");
				},
			};

			// The third column: the project browser and settings, the destinations
			// that sit outside the project you are in. The browser is for signed-in
			// users; guests only get settings.
			const workspaceColumn: MenuEntry[] = [
				...(signedIn
					? [{ key: "all-projects", icon: <FolderOpen className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "All projects", description: "Browse and switch projects", trailing: <ChevronRight className="size-4" strokeWidth={DOCK_STROKE} />, onClick: onShowProjects }]
					: []),
				settingsEntry,
			];

			// Search reads the label and the line under it; an empty field keeps all.
			const query = search.trim().toLowerCase();
			const matches = (entry: MenuEntry) => !query || `${entry.title} ${entry.description ?? ""}`.toLowerCase().includes(query);

			const left = leftColumn.filter(matches);
			const right = rightColumn.filter(matches);
			const workspace = workspaceColumn.filter(matches);
			const noMatches = left.length === 0 && right.length === 0 && workspace.length === 0;

			return (
				<>
					<div className="flex flex-col gap-2">
						{/* Pinned above the scrolling grid so its focus ring is never clipped. */}
						<div className="relative">
							<Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={DOCK_STROKE} />
							<Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search the menu" aria-label="Search the menu" className="h-12 w-full rounded-full pl-10 text-sm" />
						</div>

						{/* The rows scroll here; the negative margin and matching padding keep
						    the measured size identical while leaving room for a row's focus ring. */}
						<div className="-mx-1 -my-1 max-h-[70vh] overflow-y-auto px-1 py-1">
							{noMatches ? (
								<div className="flex items-center justify-between gap-4 px-4 py-1">
									<span className="text-sm text-muted-foreground">Nothing here matches “{search.trim()}”</span>
									<Button variant="ghost" size="sm" onClick={() => setSearch("")}>
										Clear
									</Button>
								</div>
							) : (
								<div className="grid grid-cols-1 gap-3 md:grid-cols-3">
									{renderColumn("Views", left)}
									{renderColumn(showProject ? "Project" : "Account", right)}
									{renderColumn("Workspace", workspace)}
								</div>
							)}
						</div>
					</div>

					{showProject && currentProject && (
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
					)}
				</>
			);
		}

		if (group === "add") {
			return (
				<div className="flex flex-col gap-1.5">
					{COMPONENT_TYPES.map(({ type, label, description, icon: Icon, textClass }) => (
						<DockRow key={type} icon={<span className={textClass}><Icon className={DOCK_ICON} strokeWidth={DOCK_STROKE} /></span>} title={label} description={description} onClick={() => handleAdd(type)} disabled={isLocked} />
					))}
				</div>
			);
		}

		if (group === "import") {
			return (
				<div className="flex flex-col gap-1.5">
					<DockRow icon={<FileUp className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title="Import CSS" description="Generate tokens from CSS custom properties" onClick={() => { setActiveGroup(null); onImportCss?.(); }} disabled={isLocked} />
				</div>
			);
		}

		if (group === "layout") {
			return (
				<div className="flex flex-col gap-1.5">
					<DockRow icon={<Sparkles className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title="Optimize" description="Arrange nodes into a clean tree layout" badge="Once" onClick={onSmartLayout} disabled={isLocked} />
					<DockRow icon={<LayoutGrid className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title="Clean up" description="Snap nodes to the grid" badge="Once" onClick={onCleanupLayout} disabled={isLocked} />
					<DockRow icon={autoSmartLayout ? <ToggleRight className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> : <ToggleLeft className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title="Auto-optimize" description="Keep the layout tidy as you build" badge={autoSmartLayout ? "On" : "Off"} badgeVariant={autoSmartLayout ? "default" : "outline"} onClick={onToggleAutoSmartLayout} disabled={isLocked} />
					<DockRow icon={<EyeOff className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title="Hide UI" description="Hide panels and dock for a clean canvas" badge={chordLabel("\\")} onClick={onToggleUI} />
				</div>
			);
		}

		return null;
	};

	/** A menu button: it expands the menu card above the bar on hover, focus, or click. */
	const renderMenuButton = (group: DockGroup | undefined) => {
		// A group that isn't in the current list (Layout off-canvas, the edit-only
		// groups on a phone) simply has no button.
		if (!group) return null;

		const isActive = isPanelOpen && activeGroup === group.id;
		// The menu button wears the current view's name, so the dock always says
		// where you are; the other tools stay icons.
		const isMenu = group.id === "menu";
		const viewLabel = VIEW_COPY[viewMode].label;

		return (
			<DockButton
				key={group.id}
				onboardingTarget={isMenu ? "dock-menu" : `dock-group-${group.id}`}
				icon={group.icon}
				label={isMenu ? `Menu: ${viewLabel}` : group.label}
				text={isMenu ? viewLabel : undefined}
				description={group.description}
				expanded={isActive}
				showTooltip={false}
				ariaExpanded={isActive}
				ariaControls="node-dock-panel"
				onMouseEnter={() => showGroup(group.id)}
				onFocus={() => showGroup(group.id)}
				onClick={() => (isActive ? setActiveGroup(null) : showGroup(group.id))}
			/>
		);
	};

	// Two containers: the menu, sized to the panel it shows, and the bar below it.
	return (
		<TooltipProvider delayDuration={0} skipDelayDuration={0}>
			<div
				ref={dockRef}
				className="absolute left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2"
				data-onboarding-target="dock"
				style={{ bottom: DOCK_BOTTOM }}
				onPointerDown={(event) => event.stopPropagation()}
				onClick={(event) => event.stopPropagation()}
				onBlur={(event) => {
					// Focus leaving the dock dismisses the menu only when it lands on
					// another control. A press on a row the browser doesn't focus hands
					// focus back to a container (the page body, the main region), and that
					// press is not a dismissal.
					const next = event.relatedTarget as HTMLElement | null;
					if (!next || event.currentTarget.contains(next)) return;
					if (next.tabIndex < 0) return;
					setActiveGroup(null);
				}}
				onKeyDown={(event) => {
					if (event.key !== "Escape") return;
					event.stopPropagation();
					// The search is the nearer thing to dismiss.
					if (search) {
						setSearch("");
						return;
					}
					setActiveGroup(null);
				}}
			>
				{/* The menu: its own card, sized to the panel it holds and springing
				    between sizes as the pointer crosses the bar. */}
				<div
					id="node-dock-panel"
					aria-hidden={!isPanelOpen}
					className={cn("overflow-hidden transition-[width,height,opacity] duration-300", SPRING_EASE, MENU_CARD, MENU_PADDING, isPanelOpen ? "opacity-100" : "pointer-events-none opacity-0")}
					style={{ width: Math.min(panelSize.width, Math.max(280, containerWidth - 48)), height: isPanelOpen ? panelSize.height : 0 }}
				>
					{/* max-content until the page is measured (so it can read its natural
					    width), then w-full so the content fills the fixed card and filtering
					    never resizes it. */}
					<div ref={contentRef} className={cn(measuredSession === sizeSession ? "w-full" : "w-max", "transition-opacity duration-200", isPanelOpen ? "visible opacity-100" : "invisible opacity-0")}>
						{renderPanel(panelGroup)}
					</div>
				</div>

				{/* The bar: the menu, then the tools that edit the document. */}
				<div className={cn("flex items-center", DOCK_CARD, DOCK_PADDING)}>
					{renderMenuButton(menuGroup)}
					<div className="flex items-center">{editGroups.map(renderMenuButton)}</div>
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
				<div className={`flex items-center gap-1 ${DOCK_CARD} ${DOCK_PADDING}`}>
					<DockButton icon={<ChevronLeft className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} label="Newer version" description="Move toward the latest (←)" onClick={onGoNewer} disabled={!canGoNewer} />
					<div className="flex min-w-0 flex-col items-center px-2">
						<span className="max-w-[18rem] truncate text-sm font-medium text-foreground">{versionName}</span>
						<span className="text-xs text-muted-foreground">{positionLabel}</span>
					</div>
					<DockButton icon={<ChevronRight className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} label="Older version" description="Move toward the oldest (→)" onClick={onGoOlder} disabled={!canGoOlder} />
					<DockButton icon={<X className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} label="Exit preview" description="Return to the live canvas" onClick={onExit} />
				</div>
			</div>
		</TooltipProvider>
	);
};
