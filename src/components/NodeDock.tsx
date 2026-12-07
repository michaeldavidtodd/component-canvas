import { ReactNode, cloneElement, isValidElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReactFlow, useStore } from "@xyflow/react";
import type { User as AuthUser } from "@supabase/supabase-js";
import {
   ArrowRight,
	Check,
	ChevronLeft,
	ChevronRight,
	CirclePlus,
	ClipboardCheck,
	Copy,
	ExternalLink,
	EyeOff,
	FileUp,
	FolderOpen,
	LayoutGrid,
	LogIn,
	LogOut,
	Menu,
	MessageCircleQuestion,
	Palette,
	Save,
	Search,
	Settings,
	Share,
	Sparkles,
	Table2,
	ToggleLeft,
	ToggleRight,
	UserRound,
	Workflow,
	X,
	type LucideIcon,
} from "lucide-react";
import { ComponentType } from "@/types/component";
import { type ViewMode } from "@/types/view";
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
import { isModalOpen } from "@/hooks/useKeyboardShortcuts";
import { chordLabel } from "@/lib/platform";
import { VIEW_COPY } from "@/lib/viewCopy";

// Approximate rendered node size, used to center a new node on the viewport
const NODE_WIDTH = 200;
const NODE_HEIGHT = 100;

// Subtle spring: a slight overshoot as the menu resizes and settles.
const SPRING_EASE = "ease-spring";

const DOCK_BOTTOM = 24;

/** Padding inside the dock bar and inside the menu card above it. */
const DOCK_PADDING = "p-2";
const MENU_PADDING = "p-6";

/** The dock bar keeps the dock's translucency over the canvas. */
const DOCK_CARD = "box-content rounded-3xl border border-border bg-background shadow-lg backdrop-blur-md";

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
const DOCK_STROKE = 2;

type DockGroupId = "menu" | "add" | "layout" | "account";

/** Groups that edit the document; suppressed below 768px, where editing is desktop-only. */
const EDIT_ONLY_GROUPS: ReadonlySet<DockGroupId> = new Set(["add", "layout"]);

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
	/** Marks the row as a target the onboarding tour can point at. */
	onboardingTarget?: string;
}

/**
 * The views, in the order the menu lists them. `onboardingTarget` marks the rows
 * the tour opens the menu to point at directly.
 */
const VIEWS: { mode: ViewMode; icon: LucideIcon; onboardingTarget?: string }[] = [
	{ mode: "canvas", icon: Workflow },
	{ mode: "tokens", icon: Table2 },
	{ mode: "palettes", icon: Palette, onboardingTarget: "dock-menu-palettes" },
	{ mode: "review", icon: ClipboardCheck, onboardingTarget: "dock-menu-review" },
	{ mode: "advisor", icon: Sparkles, onboardingTarget: "dock-menu-advisor" },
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
	/** Hides the trailing arrow on rows that are plain actions, not navigation. */
	hideChevron?: boolean;
	/** Clamps the description so a grid of equal columns stays a predictable width. */
	capped?: boolean;
	onClick?: () => void;
	disabled?: boolean;
	/** Marks the row as a target the onboarding tour can point at. */
	onboardingTarget?: string;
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
 * A two-tone glyph: the artwork filled at low opacity behind its own outline, so a
 * row's mark reads as a shape before it reads as a line. It is the same glyph in
 * two registers rather than a second icon family, so the menu keeps one drawing
 * vocabulary with the rest of the app; a glyph drawn as open lines simply has
 * nothing to fill and stays a single tone.
 */
const DockGlyph = ({ children }: { children: ReactNode }) => {
	const backing = isValidElement<{ className?: string }>(children)
		? cloneElement(children, { className: cn(children.props.className, "fill-current stroke-0 opacity-20") })
		: null;

	// Both layers share one cell, so the silhouette sits exactly under the outline.
	return (
		<span className="grid size-7 shrink-0 place-items-center *:col-start-1 *:row-start-1">
			{backing}
			{children}
		</span>
	);
};

/**
 * One destination or setting, drawn as a bordered pill: the row carries its own
 * label, so nothing in the menu depends on a tooltip to be understood.
 */
const DockRow = ({ icon, title, description, active = false, trailing, badge, badgeVariant = "outline", hideChevron = false, capped = false, onClick, disabled, onboardingTarget }: DockRowProps) => {
	const mark = trailing ?? (active ? <ActiveMark /> : null);
	const showFallbackArrow = !hideChevron;

	const body = (
		<>
			<span className={cn("flex size-7 shrink-0 items-center justify-center", active ? "text-primary" : "text-foreground dark:text-muted-foreground")}>
				<DockGlyph>{icon}</DockGlyph>
			</span>
			<span className={cn("flex-1 flex min-w-0 flex-col mr-8", capped && "max-w-64")}>
				<span className={cn("whitespace-nowrap text-sm font-medium", active ? "text-primary" : "text-foreground")}>{title}</span>
				{/* A phone has room for the label, not the sentence. */}
				{description ? <span className="truncate text-xs text-muted-foreground max-md:hidden">{description}</span> : null}
			</span>
			{badge ? (
				<Badge variant={badgeVariant} className="ml-auto shrink-0 text-xs">
					{badge}
				</Badge>
			) : mark ? (
				<span className="flex shrink-0 items-center pl-4 text-muted-foreground">{mark}</span>
			) : showFallbackArrow ? (
				<ArrowRight className="size-4" />
			) : (
				<CirclePlus className="size-4" />
			)}
		</>
	);

	const rowClass = cn("flex items-center gap-3 rounded-xl border px-4 py-2.5 text-left", active ? "border-primary/40 bg-primary/5" : "border-border");

	if (!onClick) {
		return <div className={rowClass} data-onboarding-target={onboardingTarget}>{body}</div>;
	}

	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			data-onboarding-target={onboardingTarget}
			className={cn(rowClass, "cursor-pointer transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60")}
		>
			{body}
		</button>
	);
};

/**
 * Support lives in the dock rather than in the first-run tour: a bug report is
 * somewhere you go back to, not a step you read once at the start.
 */
const REPOSITORY_URL = "https://github.com/michaeldavidtodd/fig-node-planner";

interface DockButtonProps {
	icon: ReactNode;
	label: string;
	description?: string;
	// Transient state (this button's menu panel is open).
	expanded?: boolean;
	// Menu buttons expand a panel on hover, so they don't need a label tooltip.
	showTooltip?: boolean;
	onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
	onMouseEnter?: () => void;
	onFocus?: () => void;
	ariaExpanded?: boolean;
	ariaControls?: string;
	disabled?: boolean;
	/** Marks the button as a target the onboarding tour can point at. */
	onboardingTarget?: string;
	/** Lets the dock hand focus back to the button that opened the menu. */
	buttonRef?: React.Ref<HTMLButtonElement>;
}

/**
 * A single icon control in the dock bar. Menu buttons expand the menu card
 * above the bar on hover, focus, or click; the rest are direct actions and
 * reveal their label in a tooltip.
 */
const DockButton = ({ icon, label, description, expanded, showTooltip = true, onClick, onMouseEnter, onFocus, ariaExpanded, ariaControls, disabled, onboardingTarget, buttonRef }: DockButtonProps) => {
	const button = (
		<button
			ref={buttonRef}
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
				"flex cursor-pointer items-center justify-center rounded-xl border border-transparent transition-colors",
				"h-12 px-4",
				"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
				"disabled:cursor-not-allowed disabled:opacity-40",
				expanded ? "border-border bg-secondary text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
			)}
		>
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
	// Project
	user?: AuthUser | null;
	isAnonymous?: boolean;
	currentProject?: Project | null;
	onSave?: () => void;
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
	/** The onboarding tour's current step wants the menu panel open (or not), so it can point inside it. */
	onboardingMenuOpen?: boolean;
}

/**
 * Figma-style floating navigation at the bottom of the canvas.
 *
 * The dock bar is one card of controls; the menu is a second card anchored above
 * it, so a menu is a surface of its own rather than a cavity opening inside the
 * bar. The menu is sized to the page it shows and springs between sizes as the
 * pointer crosses from one dock control to the next.
 *
 * The menu's top level is where you go: the views, each row naming itself and
 * showing its state, the project you are in and the work you can do on it, and the
 * app's own doors — support and settings. The settings dialog lists its own
 * sections, so the menu opens it rather than repeating them. The bar keeps the tools
 * that edit the document (Add and Layout, desktop only) and, at its far end, the
 * account menu: who you are, and signing out.
 */
export const NodeDock = ({ onAddNode, onStartDraft, onImportCss, onSmartLayout, onCleanupLayout, autoSmartLayout, onToggleAutoSmartLayout, onToggleUI, viewMode = "canvas", onViewModeChange, isLocked = false, user, isAnonymous, currentProject, onSave, onShowProjects, autoSaveEnabled, onToggleAutoSave, onSignOut, onNavigateToAuth, onOpenSettings, displayName, isMobile = false, onboardingMenuOpen }: NodeDockProps) => {
	const [activeGroup, setActiveGroup] = useState<DockGroupId | null>(null);
	// Keep the last opened group mounted so the menu can measure it while it is
	// closed, and still show it while the card animates shut.
	const [lastGroup, setLastGroup] = useState<DockGroupId>("menu");
	// Filter for the launcher's rows; cleared whenever a different menu opens.
	const [search, setSearch] = useState("");
	const searchRef = useRef<HTMLInputElement>(null);
	// Focus comes back here when the menu closes, so a keyboard user is never
	// dropped at the top of the page.
	const menuButtonRef = useRef<HTMLButtonElement>(null);
	// The panel's natural size, which the card around it animates to.
	const [panelSize, setPanelSize] = useState({ width: 0, height: 0 });
	// The page whose natural width the card has measured. Until then the content
	// is max-content; after, it fills the fixed card so filtering never resizes it.
	const [measuredSession, setMeasuredSession] = useState<string | null>(null);
	const contentRef = useRef<HTMLDivElement>(null);
	const panelRef = useRef<HTMLDivElement>(null);
	// The dock lives inside the workspace main; the menu card is clamped to that
	// width, not the React Flow viewport, which is only measured in the canvas.
	const dockRef = useRef<HTMLDivElement>(null);
	const [containerWidth, setContainerWidth] = useState(0);
	// Set when the launcher was opened from the keyboard, so the caret starts in
	// its search. Read once by the effect below.
	const focusSearchRef = useRef(false);
	// The menu page whose size the card currently holds. Within one shown page
	// the size is held; a new page (another dock button) adopts the new content's
	// size once, so filtering never resizes under the pointer.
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
	const signedIn = !!user && !isAnonymous;
	// The panel keeps the last opened group mounted while the card animates shut.
	// Layout only exists on the canvas, so its panel is hidden in the other views.
	// Add is available in every view. On a phone the edit-only groups are out entirely.
	const editOnlyPanel = EDIT_ONLY_GROUPS.has(lastGroup);
	const panelGroup: DockGroupId | null = isMobile && editOnlyPanel ? null : viewMode !== "canvas" && lastGroup === "layout" ? "menu" : lastGroup;
	const isPanelOpen = activeGroup !== null && panelGroup !== null;

	// Measure the dock's container so the menu card can clamp to the space it has.
	// React Flow's own width is only tracked while the canvas is mounted, so it
	// reads zero in the grid and palette views.
	useLayoutEffect(() => {
		const parent = dockRef.current?.parentElement;
		if (!parent) return;

		const measure = () => setContainerWidth(parent.clientWidth);
		measure();

		const observer = new ResizeObserver(measure);
		observer.observe(parent);
		return () => observer.disconnect();
	}, []);

	// The page the card is sized for: each dock button is one; filtering within it
	// is not.
	const sizeSession = `${activeGroup ?? "closed"}`;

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

	const closeMenu = useCallback((returnFocus = false) => {
		setActiveGroup(null);
		if (returnFocus) menuButtonRef.current?.focus();
	}, []);

	const showGroup = useCallback(
		(group: DockGroupId, options: { focusSearch?: boolean } = {}) => {
			// Edit-only groups never open on a phone; layout only exists on the canvas.
			if (isMobile && EDIT_ONLY_GROUPS.has(group)) return;
			if (viewMode !== "canvas" && group === "layout") return;
			// Opening a different group starts it unfiltered.
			if (group !== activeGroup) {
				setSearch("");
			}
			setLastGroup(group);
			setActiveGroup(group);
			// Opened from the keyboard, the launcher starts with the caret in its
			// search, the way a command palette does. A pointer opening it does not,
			// and a phone must not raise its keyboard just because the menu opened.
			if (options.focusSearch && group === "menu") {
				focusSearchRef.current = true;
			}
		},
		[activeGroup, isMobile, viewMode],
	);

	// Land the caret in the search once the card is open. An effect rather than a
	// frame callback, so it still runs in a window that isn't painting.
	useEffect(() => {
		if (!isPanelOpen || !focusSearchRef.current) return;
		focusSearchRef.current = false;
		searchRef.current?.focus();
	}, [isPanelOpen, activeGroup]);

	// Cmd+K is the launcher: it opens the menu with the caret in search, and
	// closes the menu it opened. From another dock panel it switches to the menu
	// rather than leaving two panels open.
	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
			if (event.key.toLowerCase() !== "k") return;
			if (isModalOpen()) return;
			event.preventDefault();
			if (activeGroup === "menu") {
				closeMenu(true);
				return;
			}
			showGroup("menu", { focusSearch: true });
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [activeGroup, closeMenu, showGroup]);

	// The tour stages its steps: a step that points at a row inside the menu asks
	// for the panel to be open, and the step after it asks for the panel to be put
	// away again, so the tour never leaves its own scene on screen. Only a change
	// in the request acts, so hovering the bar never switches the panel under the
	// pointer.
	const tourMenuRequest = onboardingMenuOpen ?? false;
	const lastTourMenuRequest = useRef(tourMenuRequest);
	useEffect(() => {
		if (lastTourMenuRequest.current === tourMenuRequest) return;
		lastTourMenuRequest.current = tourMenuRequest;
		if (tourMenuRequest) showGroup("menu");
		else closeMenu();
	}, [tourMenuRequest, showGroup, closeMenu]);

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
	// Everything you go to — the views, system health, the project, and the settings —
	// is inside the menu; your account is its own button at the end of the bar.
	const allGroups: DockGroup[] = [
		{ id: "menu", label: "Menu", description: "Views, system health, project, and settings", icon: <Menu className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> },
		{ id: "add", label: "Add", description: "Add a component to the project", icon: <CirclePlus className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> },
		...(viewMode === "canvas" ? [{ id: "layout" as DockGroupId, label: "Layout", description: "Arrange and tidy the canvas", icon: <LayoutGrid className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> }] : []),
		// Guests have no account to open; their menu carries Sign in instead.
		...(signedIn ? [{ id: "account" as DockGroupId, label: "Account", description: "Your account, and signing out", icon: <UserRound className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> }] : []),
	];
	const groups = isMobile ? allGroups.filter((group) => !EDIT_ONLY_GROUPS.has(group.id)) : allGroups;
	const menuGroup = groups.find((group) => group.id === "menu");
	const editGroups = groups.filter((group) => EDIT_ONLY_GROUPS.has(group.id));
	const accountGroup = groups.find((group) => group.id === "account");

	const renderPanel = (group: DockGroupId | null) => {
		if (!group) return null;

		// Your account: who you are, and the way out. The row opens the settings
		// dialog, which lists its own sections.
		if (group === "account") {
			return (
				<div className="flex flex-col gap-3">
					<h2 className="mb-2">Account</h2>
					<DockRow
						icon={<UserRound className={DOCK_ICON} strokeWidth={DOCK_STROKE} />}
						title={displayName || user?.email?.split("@")[0] || "Account"}
						description={user?.email}
						onClick={() => {
							// The dialog is modal over the canvas, so the menu steps aside for it.
							setActiveGroup(null);
							onOpenSettings?.();
						}}
					/>
					<DockRow icon={<LogOut className={DOCK_ICON} strokeWidth={DOCK_STROKE} />} title={isSigningOut ? "Signing out…" : "Sign out"} onClick={handleSignOut} disabled={isSigningOut} />
				</div>
			);
		}

		if (group === "menu") {
			// A column of the launcher: a label over the rows the search left standing.
			// An empty column keeps its slot, so filtering never shifts the others. A
			// section that spans the launcher hands its own grid in, so the rows sit on
			// the launcher's tracks rather than each one stretching the full width.
			const renderColumn = (label: string, entries: MenuEntry[], className?: string, labelClassName?: string) => (
				<div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
					{entries.length > 0 && <span className={cn("px-4 pb-0.5 text-xs font-medium text-muted-foreground", labelClassName)}>{label}</span>}
					{entries.map(({ key, ...row }) => (
						<DockRow key={key} {...row} capped />
					))}
				</div>
			);

			// The launcher. One menu holds everything you go to: the views on the left,
			// the project you are in on the right, and a search over all of it; the app's
			// own doors — support and settings — take a row below both.
			const leftColumn: MenuEntry[] = [
				...VIEWS.map(({ mode, icon: Icon, onboardingTarget }): MenuEntry => ({
					key: mode,
					icon: <Icon className={DOCK_ICON} strokeWidth={DOCK_STROKE} />,
					title: VIEW_COPY[mode].label,
					description: VIEW_COPY[mode].description,
					active: viewMode === mode,
					onboardingTarget,
					onClick: () => {
						onViewModeChange?.(mode);
						closeIfTouch();
					},
				})),
			];

			// Signed in but with no project open (the browser, a failed load): the column
			// is the project list, not the guest prompt.
			const allProjectsEntry: MenuEntry = {
				key: "all-projects",
				icon: <FolderOpen className={DOCK_ICON} strokeWidth={DOCK_STROKE} />,
				title: "All projects",
				description: "Browse and switch projects",
				trailing: <ArrowRight className="size-4" strokeWidth={DOCK_STROKE} />,
				onClick: onShowProjects,
			};

			// Importing a stylesheet edits the document, so it is a menu row rather than a
			// bar control — and it stays off a phone, where editing is desktop-only.
			const importEntry: MenuEntry = {
				key: "import",
				icon: <FileUp className={DOCK_ICON} strokeWidth={DOCK_STROKE} />,
				title: "Import CSS",
				description: "Generate tokens from CSS",
				onboardingTarget: "dock-menu-import",
				onClick: () => {
					setActiveGroup(null);
					onImportCss?.();
				},
				disabled: isLocked,
			};
			const editEntries = isMobile ? [] : [importEntry];

			// The project's own actions, then the way to another project. Guests get the
			// two rows that keep their work instead.
			const workspaceColumn: MenuEntry[] = showProject && currentProject
				? [
						{ key: "auto-save", icon: autoSaveEnabled ? <ToggleRight className={DOCK_ICON} strokeWidth={DOCK_STROKE} /> : <ToggleLeft className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "Auto-save", description: "Save changes automatically", badge: autoSaveEnabled ? "On" : "Off", badgeVariant: autoSaveEnabled ? "default" : "outline", onClick: onToggleAutoSave },
						{ key: "save", icon: <Save className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "Manual save", description: "Save a new version", onClick: onSave },
						{ key: "share", icon: <Share className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: currentProject.is_public ? "Manage sharing" : "Share", description: currentProject.is_public ? "Public read-only link is active" : "Create a public read-only link", onClick: () => setShareDialogOpen(true) },
						...editEntries,
						...(signedIn ? [allProjectsEntry] : []),
					]

				: signedIn
					// The browser has no document to import into, so only the list is offered.
					? [allProjectsEntry]
					: [
							{ key: "guest", icon: <UserRound className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "Guest mode", description: "Changes aren't saved" },
							{ key: "sign-in", icon: <LogIn className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "Sign in", description: "Save and share your projects", onClick: onNavigateToAuth },
							...editEntries,
						];

			// Settings opens the dialog itself: the dialog lists its own sections, so a
			// copy of that list here would be a second place to keep in step.
			const settingsEntry: MenuEntry = {
				key: "settings",
				icon: <Settings className={DOCK_ICON} strokeWidth={DOCK_STROKE} />,
				title: "Settings",
				description: "Preferences, theme, and shortcuts",
				trailing: <ArrowRight className="size-4" strokeWidth={DOCK_STROKE} />,
				onClick: () => {
					// The dialog is modal over the canvas, so the menu steps aside for it.
					setActiveGroup(null);
					onOpenSettings?.();
				},
			};

			// The app's own doors: the ones that are about the product rather than the
			// plan.
			const appColumn: MenuEntry[] = [
				{ key: "support", icon: <MessageCircleQuestion className={DOCK_ICON} strokeWidth={DOCK_STROKE} />, title: "Support & feedback", description: "Report a bug or request a feature", onClick: () => void openExternal(REPOSITORY_URL) },
				settingsEntry,
			];

			// Search reads the label and the line under it; an empty field keeps all.
			const query = search.trim().toLowerCase();
			const matches = (entry: MenuEntry) => !query || `${entry.title} ${entry.description ?? ""}`.toLowerCase().includes(query);

			const left = leftColumn.filter(matches);
			const right = workspaceColumn.filter(matches);
			const app = appColumn.filter(matches);
			const noMatches = left.length === 0 && right.length === 0 && app.length === 0;

			return (
				<>
					<div className="flex flex-col gap-6">
						{/* Pinned above the scrolling grid so its focus ring is never clipped. */}
						<div className="relative">
							<Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={DOCK_STROKE} />
							<Input ref={searchRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search the menu" aria-label="Search the menu" className="h-12 w-full rounded-full pl-10 text-sm" />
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
								<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
									{renderColumn("Views", left)}
									{renderColumn("Workspace", right)}
									{/* The app's own doors are about the product rather than the plan.
									    The row takes both columns, and its rows sit on those same
									    tracks so they line up with the columns above. */}
									{renderColumn("App", app, "md:col-span-2 md:grid md:grid-cols-subgrid md:gap-x-6 md:gap-y-1.5", "md:col-span-2")}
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
				<div className="flex flex-col gap-3">
					<h2 className="mb-2">Add nodes</h2>
					{COMPONENT_TYPES.map(({ type, label, description, icon: Icon, textClass }) => (
						<DockRow key={type} icon={<span className={textClass}><Icon className={DOCK_ICON} strokeWidth={DOCK_STROKE} /></span>} title={label} description={description} onClick={() => handleAdd(type)} disabled={isLocked} hideChevron />
					))}
				</div>
			);
		}

		if (group === "layout") {
			return (
				<div className="flex flex-col gap-3">
					<h2 className="mb-2">Layout options</h2>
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
		// The menu button wears the current view's name in a row above the bar, so
		// the dock always says where you are; the other tools stay icons.
		const isMenu = group.id === "menu";
		const viewLabel = VIEW_COPY[viewMode].label;

		return (
			<DockButton
				key={group.id}
				onboardingTarget={isMenu ? "dock-menu" : `dock-group-${group.id}`}
				icon={group.icon}
				label={isMenu ? `Menu: ${viewLabel}` : group.label}
				description={group.description}
				expanded={isActive}
				showTooltip={false}
				ariaExpanded={isActive}
				ariaControls="node-dock-panel"
				buttonRef={isMenu ? menuButtonRef : undefined}
				onMouseEnter={() => showGroup(group.id)}
				onFocus={() => showGroup(group.id)}
				onClick={(event) => {
					if (isActive) {
						closeMenu();
						return;
					}
					// `detail` is 0 for a click the keyboard produced (Enter, Space), so
					// the caret lands in the search only for a keyboard open.
					showGroup(group.id, { focusSearch: event.detail === 0 });
				}}
			/>
		);
	};

	// Two containers: the bar, and the menu card anchored above it. The menu comes
	// after the bar in the DOM so Tab reaches it forwards from the button that opens
	// it; it is positioned above the bar rather than sitting in the flow.
	return (
		<TooltipProvider delayDuration={0} skipDelayDuration={0}>
			<div
				ref={dockRef}
				className="absolute left-1/2 z-20 -translate-x-1/2"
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
					// While the launcher holds focus, Tab stays in it: it is a dialog, and
					// the tools behind it are a different surface.
					if (event.key === "Tab" && isPanelOpen) {
						const panel = panelRef.current;
						const active = document.activeElement as HTMLElement | null;
						if (!panel || !active || !panel.contains(active)) return;
						const focusable = Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled), input, textarea, [href], [tabindex]:not([tabindex="-1"])')).filter(
							(element) => element.offsetParent !== null,
						);
						if (focusable.length === 0) return;
						const first = focusable[0];
						const last = focusable[focusable.length - 1];
						if (event.shiftKey && active === first) {
							event.preventDefault();
							last.focus();
						} else if (!event.shiftKey && active === last) {
							event.preventDefault();
							first.focus();
						}
						return;
					}
					if (event.key !== "Escape") return;
					event.stopPropagation();
					// The search is the nearer thing to dismiss.
					if (search) {
						setSearch("");
						return;
					}
					// Focus goes back to the button that opened the menu.
					closeMenu(true);
				}}
			>
				{/* The bar: the current view's name in its own row at the top of the
				    card, the menu, the tools that edit the document, and your account
				    at the far end. */}
				<div className={cn("flex flex-col divide-y overflow-hidden", DOCK_CARD)}>
					{menuGroup ? (
						<div className="flex justify-center p-2 bg-muted">
							<span className="whitespace-nowrap font-display text-sm font-medium text-muted-foreground">{VIEW_COPY[viewMode].label}</span>
						</div>
					) : null}
					<div className={cn("flex items-center", DOCK_PADDING)}>
						{renderMenuButton(menuGroup)}
						<div className="flex items-center">{editGroups.map(renderMenuButton)}</div>
						{renderMenuButton(accountGroup)}
					</div>
				</div>

				{/* The menu: its own card, sized to the panel it holds and springing
				    between sizes as the pointer crosses the bar. */}
				<div
					id="node-dock-panel"
					ref={panelRef}
					role="dialog"
					aria-label="Menu"
					aria-hidden={!isPanelOpen}
					data-onboarding-target="dock-menu-panel"
					className={cn("absolute bottom-full left-1/2 mb-2 -translate-x-1/2 overflow-hidden transition-[width,height,opacity] duration-300", SPRING_EASE, MENU_CARD, MENU_PADDING, isPanelOpen ? "opacity-100" : "pointer-events-none opacity-0")}
					style={{ width: Math.min(panelSize.width, Math.max(280, containerWidth - 48)), height: isPanelOpen ? panelSize.height : 0 }}
				>
					{/* max-content until the page is measured (so it can read its natural
					    width), then w-full so the content fills the fixed card and filtering
					    never resizes it. */}
					<div ref={contentRef} className={cn(measuredSession === sizeSession ? "w-full" : "w-max", "transition-opacity duration-200", isPanelOpen ? "visible opacity-100" : "invisible opacity-0")}>
						{renderPanel(panelGroup)}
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
