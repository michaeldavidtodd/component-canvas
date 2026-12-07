import { useCallback, useState, useEffect, useMemo, useRef, type MouseEvent as ReactMouseEvent } from "react";
import { ReactFlow, ReactFlowProvider, useNodesState, useEdgesState, addEdge, Connection, Edge, Background, Controls, MiniMap, Node, SelectionMode, useReactFlow, useStore, type OnNodesChange } from "@xyflow/react";
import type { ReactFlowInstance } from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { ComponentNode } from "./nodes/ComponentNode";
import SimpleDeleteEdge from "./edges/SimpleDeleteEdge";
import { NodeDock, VersionPreviewDock } from "./NodeDock";
import { GridView } from "./GridView";
import { PaletteView } from "./PaletteView";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { CssImportDialog } from "./CssImportDialog";
import { SettingsDialog } from "./SettingsDialog";

import { PropertiesPanel } from "./PropertiesPanel";
import { TokenHealth } from "./TokenHealth";
import { AiReviewChat } from "./AiReviewChat";
import { ConnectionLegend } from "./ConnectionLegend";
import { VersionHistory } from "@/components/VersionHistory";
import { VersionPreview } from "@/components/VersionPreview";
import { ProjectBrowser } from "@/components/ProjectBrowser";
import { AutoSaveHandler } from "./AutoSaveHandler";
import { ProjectManager } from "./ProjectManager";
import { OnboardingFlow } from "./onboarding/OnboardingFlow";
import { ComponentNodeData, ComponentType } from "@/types/component";
import { COMPONENT_TYPES, CONNECTION_TYPES, getComponentColor, getEdgeColor } from "@/lib/componentTypes";
import { FIT_VIEW_OPTIONS, MIN_ZOOM, getBelowTreePlacement } from "@/lib/canvas";
import { getLayoutedDocument, areTreeNodesMeasured, type LayoutDirection } from "@/lib/graphLayout";
import { normalizeEdges } from "@/lib/edges";
import { forgetOnboarding, hasSeenOnboarding, markOnboardingSeen } from "@/lib/onboarding";
import { clearOnboardingCompleted, hasCompletedOnboarding, markOnboardingCompleted } from "@/lib/onboardingAccount";
import { normalizeDocument } from "@/lib/nodes";
import { disposeCssImportWorker, runCssImport } from "@/lib/cssImportWorker";
import type { NormalizedCssToken } from "@/lib/cssTokenNormalize";
import { canAssignParent, getChildTypeOptions, getPrimaryParentId } from "@/lib/parentRules";
import { auditTokenMap, type AuditFix } from "@/lib/tokenAudit";
import { applyOperations } from "@/lib/documentOperations";
import { projectDocument } from "@/lib/documentProjection";
import { DEFAULT_COLOR_THEME_ID, listColorThemes } from "@/lib/colorThemes";
import { addPaletteColumn, addPaletteRow, createTailwindPalette, deletePalette, deletePaletteColumn, deletePaletteRow, hidePaletteNodes, isPaletteNode } from "@/lib/colorPalettes";
import { isUnarrangedStarterDocument } from "@/lib/initial-elements";
import type { ReviewFix } from "@/lib/aiReviewStream";
import type { ProjectVersion, SharedProjectData } from "@/types/project";
import type { ViewMode } from "@/types/view";
import { useAuth } from "@/hooks/useAuth";
import { useAccountSettings } from "@/hooks/useAccountSettings";
import { useProject } from "@/hooks/project-context";
import { useUndoRedo } from "@/hooks/useUndoRedo";
import { useKeyboardShortcuts, isEditableTarget, isModalOpen } from "@/hooks/useKeyboardShortcuts";
import { useToast } from "@/hooks/use-toast";
import { ColorThemesContext } from "@/hooks/color-theme-context";
import { CanvasSimplificationContext } from "@/hooks/canvas-simplification-context";
import { useNavigate } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { SkipLink } from "@/components/SkipLink";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ToastAction } from "@/components/ui/toast";
import { Laptop, Rows3, Sparkles } from "lucide-react";
import { formatVersionName } from "@/lib/versions";
import { cn } from "@/lib/utils";
import { chordLabel } from "@/lib/platform";

// The version preview shows the whole saved version, so it ignores the live
// type filters used by the editable grid.
const ALL_COMPONENT_TYPES: ReadonlySet<ComponentType> = new Set(COMPONENT_TYPES.map((meta) => meta.type));

interface DraftNode {
	node: Node<ComponentNodeData>;
	parentIds: string[];
}

// Start with empty arrays to avoid loading default content
const layoutedNodes: Node[] = [];
const layoutedEdges: Edge[] = [];

const nodeTypes = {
	component: ComponentNode,
};

const edgeTypes = {
	default: SimpleDeleteEdge,
};

/**
 * Floating explanation for an ineligible connection target. Rendered inside the
 * ReactFlow wrapper so it can be positioned in screen coordinates.
 */
const ConnectionRuleTooltip = ({ hover }: { hover: { nodeId: string; reason: string } | null }) => {
	const position = useStore((state) => {
		if (!hover) return null;
		const node = state.nodeLookup.get(hover.nodeId);
		if (!node) return null;
		const [tx, ty, zoom] = state.transform;
		const width = node.measured?.width ?? 200;
		const height = node.measured?.height ?? 80;
		return {
			x: node.position.x * zoom + tx + (width * zoom) / 2,
			y: node.position.y * zoom + ty + height * zoom + 10,
		};
	});

	if (!hover || !position) return null;

	return (
		<div className="pointer-events-none absolute z-50 w-max max-w-64 -translate-x-1/2 rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md" style={{ left: position.x, top: position.y }} role="status">
			{hover.reason}
		</div>
	);
};

// Component for auto layout functionality
const AutoLayoutHandler = ({ autoSmartLayout, onLayout, skipNextRef }: { autoSmartLayout: boolean; onLayout: (direction?: LayoutDirection) => void; skipNextRef?: React.MutableRefObject<boolean> }) => {
	const reactFlowInstance = useReactFlow();
	const lastNodeCountRef = useRef(0);

	// Auto layout when nodes are added
	useEffect(() => {
		if (autoSmartLayout && reactFlowInstance) {
			const currentNodes = reactFlowInstance.getNodes();
			const currentCount = currentNodes.length;

			// A node added from the Grid View may have been placed below the
			// tree on purpose. Skip the next auto-layout so that choice sticks.
			if (skipNextRef?.current) {
				skipNextRef.current = false;
				lastNodeCountRef.current = currentCount;
				return;
			}

			// Only trigger if nodes were added (not removed or just position changes)
			if (currentCount > lastNodeCountRef.current && currentCount > 0) {
				setTimeout(() => {
					onLayout("TB");
					// Focus on the newest node after layout
					setTimeout(() => {
						const nodes = reactFlowInstance.getNodes();
						if (nodes.length > 0) {
							// Get the most recently created node (highest timestamp in ID)
							const newestNode = nodes.reduce((newest, node) => {
								const currentId = parseInt(node.id.split("-")[1] || "0");
								const newestId = parseInt(newest.id.split("-")[1] || "0");
								return currentId > newestId ? node : newest;
							});

							// Fit view to just the new node
							reactFlowInstance.fitView({
								nodes: [newestNode],
								padding: 0.3,
								includeHiddenNodes: false,
							});
						}
					}, 100);
				}, 100);
			}

			lastNodeCountRef.current = currentCount;
		}
	}, [autoSmartLayout, reactFlowInstance, onLayout, skipNextRef]);

	return null;
};

// Approximate size of a newly added node, used to center it on the viewport.
const NEW_NODE_WIDTH = 200;
const NEW_NODE_HEIGHT = 100;

/**
 * Registers the canvas keyboard shortcuts. Lives inside ReactFlowProvider so it
 * can place new nodes at the center of the visible canvas, matching the dock.
 */
const KeyboardShortcuts = ({ enabled, uiToggleEnabled, fitViewEnabled, dockVisible, onAddNode, onSave, onOptimizeLayout, onShowHistory, onUndo, onRedo, onToggleUI }: { enabled: boolean; uiToggleEnabled: boolean; fitViewEnabled: boolean; dockVisible: boolean; onAddNode: (type: ComponentType, position: { x: number; y: number }) => void; onSave: () => void; onOptimizeLayout: () => void; onShowHistory: () => void; onUndo: () => void; onRedo: () => void; onToggleUI: () => void }) => {
	const { getViewport } = useReactFlow();
	const width = useStore((state) => state.width);
	const height = useStore((state) => state.height);
	const fitViewWithDockOffset = useFitViewWithDockOffset(dockVisible ? DOCK_CLEARANCE : 0);

	const handleFitView = useCallback(() => {
		void fitViewWithDockOffset();
	}, [fitViewWithDockOffset]);

	const handleAddNode = useCallback(() => {
		const { x, y, zoom } = getViewport();
		onAddNode(COMPONENT_TYPES[0].type, {
			x: (width / 2 - x) / zoom - NEW_NODE_WIDTH / 2,
			y: (height / 2 - y) / zoom - NEW_NODE_HEIGHT / 2,
		});
	}, [getViewport, width, height, onAddNode]);

	useKeyboardShortcuts(
		{
			onAddNode: handleAddNode,
			onSave,
			onOptimizeLayout,
			onShowHistory,
			onUndo,
			onRedo,
			onToggleUI,
			onFitView: handleFitView,
		},
		{ enabled, uiToggleEnabled, fitViewEnabled },
	);

	return null;
};

// Height the floating dock occupies at the bottom of the canvas. Fit-view
// leaves this much extra room at the bottom so nodes aren't hidden behind it.
const DOCK_CLEARANCE = 68;

// Extra breathing room (in screen pixels) added on every side when fitting the
// view, on top of the proportional padding above.
const FIT_VIEW_MARGIN_PX = 100;

/**
 * React Flow treats a numeric `padding` as a ratio of the viewport. Convert the
 * base ratio to pixels and add a fixed margin so the gutter grows by a
 * consistent amount regardless of canvas size.
 */
const getFitViewPadding = (width: number, height: number): { x: `${number}px`; y: `${number}px` } => {
	const ratioToPx = (viewport: number) => (viewport - viewport / (1 + FIT_VIEW_OPTIONS.padding)) * 0.5;
	return {
		x: `${Math.round(ratioToPx(width) + FIT_VIEW_MARGIN_PX)}px`,
		y: `${Math.round(ratioToPx(height) + FIT_VIEW_MARGIN_PX)}px`,
	};
};

/**
 * Fits the view, then nudges it up so the dock doesn't cover the content.
 * `fitView` is queued rather than applied immediately, so we wait for it to
 * land before shifting the viewport.
 */
const useFitViewWithDockOffset = (offset: number) => {
	const { fitView, getViewport, setViewport } = useReactFlow();
	const width = useStore((s) => s.width);
	const height = useStore((s) => s.height);

	return useCallback(async () => {
		await fitView({ ...FIT_VIEW_OPTIONS, padding: getFitViewPadding(width, height), duration: 0 });
		if (!offset) return;

		const { x, y, zoom } = getViewport();
		setViewport({ x, y: y - offset, zoom }, { duration: 0 });
	}, [fitView, getViewport, setViewport, offset, width, height]);
};

/**
 * React Flow's Controls, with fit-view biased upward to clear the dock. Also
 * performs the initial fit so the first view is offset the same way. The fit
 * waits for `ready`, so a file that opens on a fresh arrangement is framed once
 * that arrangement is in place rather than around the seed positions.
 */
const DockAwareControls = ({ dockVisible, onLockChange, ready = true }: { dockVisible: boolean; onLockChange?: (locked: boolean) => void; ready?: boolean }) => {
	const fitViewWithDockOffset = useFitViewWithDockOffset(dockVisible ? DOCK_CLEARANCE : 0);
	const nodesInitialized = useStore((s) => s.nodesInitialized);
	// Palette nodes are hidden, and a new project contains only those, so they must
	// not consume the first fit; it should still frame the first visible node.
	const hasVisibleNodes = useStore((s) => s.nodes.some((node) => !node.hidden));
	// Mirrors the selector Controls uses internally to decide the lock icon state.
	const isInteractive = useStore((s) => s.nodesDraggable || s.nodesConnectable || s.elementsSelectable);
	const hasFitted = useRef(false);

	useEffect(() => {
		if (!ready || !nodesInitialized || !hasVisibleNodes || hasFitted.current) return;
		hasFitted.current = true;
		void fitViewWithDockOffset();
	}, [ready, nodesInitialized, hasVisibleNodes, fitViewWithDockOffset]);

	// .react-flow__controls
	return <Controls className={isInteractive ? undefined : "is-locked"} fitViewOptions={FIT_VIEW_OPTIONS} onFitView={() => void fitViewWithDockOffset()} onInteractiveChange={(interactive) => onLockChange?.(!interactive)} />;
};

export const ComponentLibraryPlanner = ({
	isSharedView = false,
	sharedProjectData = null,
}: {
	isSharedView?: boolean;
	sharedProjectData?: SharedProjectData | null;
} = {}) => {
	const [nodes, setNodes, onNodesChange] = useNodesState(layoutedNodes);
	const [edges, setEdges, onEdgesChange] = useEdgesState(layoutedEdges);
	// The card sizes itself from its content; the resize handles only change
	// `data.maxWidth`. Their dimension changes would pin React Flow's wrapper to
	// the cursor, so they are not applied. DOM measurements carry neither flag and
	// still flow through.
	const handleNodesChange = useCallback<OnNodesChange>(
		(changes) => {
			onNodesChange(changes.filter((change) => change.type !== "dimensions" || (change.resizing === undefined && change.setAttributes === undefined)));
		},
		[onNodesChange],
	);
	const [selectedNode, setSelectedNode] = useState<Node<ComponentNodeData> | null>(null);
	// The specific grid occurrence that was clicked. A node can appear in several
	// places in the Grid View, so this disambiguates which parent to show.
	const [selectedOccurrenceId, setSelectedOccurrenceId] = useState<string | null>(null);
	// A node being configured in the properties panel before it's added to the
	// project. It isn't in `nodes` yet, so the panel edits this copy.
	const [draft, setDraft] = useState<DraftNode | null>(null);
	// Set when a draft is saved so the grid scrolls to and centers the new row.
	const [revealNodeId, setRevealNodeId] = useState<string | null>(null);
	// The draft awaiting a canvas placement decision. Saving opens the dialog.
	const [pendingPlacement, setPendingPlacement] = useState<DraftNode | null>(null);
	const [showVersionHistory, setShowVersionHistory] = useState(false);
	// The version currently being previewed in the canvas while the history
	// list stays open in the aside.
	const [previewVersion, setPreviewVersion] = useState<ProjectVersion | null>(null);
	const [restoringVersionId, setRestoringVersionId] = useState<string | null>(null);
	// Restoring replaces the canvas, so it waits for confirmation first.
	const [pendingRestoreVersion, setPendingRestoreVersion] = useState<ProjectVersion | null>(null);
	const [showProjectBrowser, setShowProjectBrowser] = useState(false);
	const [showCssImport, setShowCssImport] = useState(false);
	const [showSettings, setShowSettings] = useState(false);
	const [isProjectInitialized, setIsProjectInitialized] = useState(false);
	// A new file is seeded with the plan in the optimizer's order but without the
	// cards' real sizes. The canvas arranges it once React Flow has measured them,
	// and covers the canvas until then, so the file opens on that arrangement
	// instead of showing the seed and then correcting it.
	const [pendingFirstLayout, setPendingFirstLayout] = useState(false);
	// Tracks which project's data is currently on the canvas so auto-save can't
	// write the previous project's nodes into a newly selected project.
	const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
	const [autoSmartLayout, setAutoSmartLayout] = useState(false);
	const [showOnboarding, setShowOnboarding] = useState(false);
	// Whether the signed-in account's server record says it has seen the tour.
	// Null means the record has not been resolved yet (or there is no account to
	// ask), and the tour waits rather than guessing.
	const [onboardingSeen, setOnboardingSeen] = useState<boolean | null>(null);
	// The audience key — "guest" or the account id — whose tour was finished,
	// skipped, or dismissed this session. Keeps a re-run of the resolve effect
	// (a token refresh changes the user object) from reopening the tour after
	// the person has dealt with it, while a different account still gets its own.
	const onboardingHandledRef = useRef<string | null>(null);
	// Whether the tour's current step wants the dock's menu panel open, so the
	// spotlight can point at a row inside it.
	const [onboardingMenuOpen, setOnboardingMenuOpen] = useState(false);
	// Mirrors the Controls lock button so canvas handlers can be disabled while locked.
	const [isCanvasLocked, setIsCanvasLocked] = useState(false);
	// Hides the properties panel, floating UI, and dock so the canvas can be
	// viewed unobstructed. Cmd+\ toggles it back.
	const [isUIHidden, setIsUIHidden] = useState(false);
	// The canvas is the free-form editor; the Grid View is a table-like read
	// of the same nodes and edges.
	const [viewMode, setViewMode] = useState<ViewMode>("canvas");
	// Color themes are a view preference. The plan stores a value per theme, and this
	// decides which one the canvas and the Grid View resolve colors in.
	const [colorThemeId, setColorThemeId] = useState(DEFAULT_COLOR_THEME_ID);
	const colorThemes = useMemo(() => listColorThemes((nodes as Node<ComponentNodeData>[]).map((node) => node.data)), [nodes]);
	// A palette is hundreds of swatches, so the canvas leaves it out unless asked.
	// The palette view reads the whole document; the Grid View keeps palette
	// nodes for color resolution but does not lay them out.
	const [showPaletteNodes, setShowPaletteNodes] = useState(false);
	const paletteNodeIds = useMemo(() => new Set((nodes as Node<ComponentNodeData>[]).filter((node) => isPaletteNode(node.data)).map((node) => node.id)), [nodes]);
	// React Flow keeps an edge whose endpoints are hidden, so the hidden palette
	// nodes are dropped together with their edges.
	const canvasDocument = useMemo(() => (showPaletteNodes ? { nodes: nodes as Node<ComponentNodeData>[], edges } : hidePaletteNodes(nodes as Node<ComponentNodeData>[], edges)), [nodes, edges, showPaletteNodes]);
	const canvasNodes = canvasDocument.nodes;
	const canvasEdges = canvasDocument.edges;
	// Which node types are shown in the Grid View. Kept here so the filter
	// survives switching between the canvas and the grid.
	const [visibleTypes, setVisibleTypes] = useState<Set<ComponentType>>(() => new Set(COMPONENT_TYPES.map((meta) => meta.type)));
	// Tracks an in-progress canvas connection so ineligible targets can explain
	// themselves while the user drags.
	const [connectionDrag, setConnectionDrag] = useState<{ startNodeId: string; handleType: "source" | "target" } | null>(null);
	const [connectionHover, setConnectionHover] = useState<{ nodeId: string; reason: string } | null>(null);
	const { user, isAnonymous, signOut } = useAuth();
	const navigate = useNavigate();
	const isMobile = useIsMobile();

	const {
		undo,
		redo,
		reset: resetHistory,
		canUndo,
		canRedo,
	} = useUndoRedo({
		nodes,
		edges,
		setNodes,
		setEdges,
		enabled: !isSharedView && !isMobile && !isCanvasLocked,
	});

	// Deterministic token checks. They only run while a view reads them — System health
	// shows them, and the advisor cites them — so the document isn't re-audited on
	// every drag or edit while neither is on screen.
	const isReviewView = viewMode === "review";
	const isAdvisorView = viewMode === "advisor";
	const tokenFindings = useMemo(
		() => (isReviewView || isAdvisorView ? auditTokenMap(nodes as Node<ComponentNodeData>[], edges) : []),
		[isReviewView, isAdvisorView, nodes, edges],
	);

	// The whitelisted projection the advisor reads. Built only while its view is
	// open, so the document isn't serialized on every canvas change.
	const aiDocument = useMemo(
		() => (isAdvisorView ? projectDocument(nodes as Node<ComponentNodeData>[], edges) : null),
		[isAdvisorView, nodes, edges],
	);

	// The selection-sync effect below runs on node changes, not view changes, so
	// it reads the current view mode from a ref. That keeps a grid selection from
	// being cleared when the user switches back to the canvas.
	const viewModeRef = useRef(viewMode);
	useEffect(() => {
		viewModeRef.current = viewMode;
	}, [viewMode]);

	// The React Flow instance lives below the provider this component renders, so it
	// is captured through `onInit` rather than `useReactFlow`. The system health
	// view uses it to pan the canvas to a finding's node.
	const reactFlowRef = useRef<ReactFlowInstance | null>(null);

	// Tear down the CSS import worker when the planner unmounts so its thread
	// doesn't outlive the view that uses it.
	useEffect(() => () => disposeCssImportWorker(), []);

	// Callbacks and effects read the draft through a ref so they don't need to
	// re-subscribe every time a property changes.
	const draftRef = useRef<DraftNode | null>(null);
	useEffect(() => {
		draftRef.current = draft;
	}, [draft]);

	// Remembers the row used for "below the tree" placements so repeated
	// additions form a row instead of stacking.
	const belowTreeRowYRef = useRef<number | null>(null);

	// Set when a draft is placed below the tree so the auto-layout handler leaves
	// that placement alone.
	const skipNextAutoLayoutRef = useRef(false);

	// Keep the properties panel pointed at the live node object after undo/redo,
	// when the selected node is removed, or when it's deselected (Shift+click
	// toggles a node off). Position-only updates (dragging) keep the same data
	// reference, so they don't trigger an extra render. When the current node is
	// deselected but other nodes remain selected, fall back to one of them so the
	// panel doesn't go blank during a multi-selection.
	useEffect(() => {
		setSelectedNode((current) => {
			if (!current) return null;
			// A draft lives outside `nodes`, so keep it selected while it's configured.
			if (draftRef.current?.node.id === current.id) return current;
			const next = nodes.find((node) => node.id === current.id);
			if (next?.selected) {
				return next.data === current.data ? current : (next as Node<ComponentNodeData>);
			}
			// The Grid View and the palette view track their selection separately
			// from the node's `selected` flag, so editing a property there shouldn't
			// clear the panel. Keep the live node as long as it still exists.
			if (viewModeRef.current !== "canvas" && next) {
				return next.data === current.data ? current : (next as Node<ComponentNodeData>);
			}
			const fallback = nodes.find((node) => node.selected);
			return fallback ? (fallback as Node<ComponentNodeData>) : null;
		});
	}, [nodes]);

	        const { currentProject, versions, versionsLoading, autoSaveEnabled, setAutoSaveEnabled, saveVersion, autoSave, loadVersion, deleteVersion, updateProject } = useProject();
	        const { toast } = useToast();

	        // Account changes for Settings. Deletion drops the session itself, so this
	        // only has to say where the app goes next.
	        const accountSettings = useAccountSettings({
	                onSignIn: () => navigate("/auth"),
	                onDeleted: () => {
	                        setShowSettings(false);
	                        toast({ title: "Account deleted", description: "Your account and its projects are gone." });
	                        navigate("/auth");
	                },
	        });

	// Load shared project data
	useEffect(() => {
		if (isSharedView && sharedProjectData) {
			const latestVersion = sharedProjectData.versions[0];
			if (latestVersion) {
				const sharedDocument = normalizeDocument(latestVersion.nodes as Node<ComponentNodeData>[], latestVersion.edges);
				setNodes(sharedDocument.nodes);
				setEdges(sharedDocument.edges);
				resetHistory(sharedDocument);
			}
			setIsProjectInitialized(true);
		}
	}, [isSharedView, sharedProjectData, setNodes, setEdges, resetHistory]);

	// The tour is per audience: guests get the demo warning, signed-in users get
	// the dock steps. A guest's flag is local — there is no account to ask — while
	// a member's is the account's server record, so the once-per-account promise
	// holds across devices. The record is resolved before the tour may appear,
	// so a returning account is never interrupted and a first-time one is never
	// skipped by a slow read.
	useEffect(() => {
		if (isSharedView) return;

		if (isAnonymous || !user) {
			setOnboardingSeen(hasSeenOnboarding("guest"));
			return;
		}

		let cancelled = false;
		setOnboardingSeen(null);
		hasCompletedOnboarding(user.id).then((seen) => {
			if (!cancelled) setOnboardingSeen(seen);
		});
		return () => {
			cancelled = true;
		};
	}, [isSharedView, isAnonymous, user]);

	// Opens the tour once the record says this audience has not seen it and the
	// project is initialized for the spotlight to point at. A tour already dealt
	// with this session stays closed; a different account is a different key.
	useEffect(() => {
		if (isSharedView || !isProjectInitialized || onboardingSeen !== false) return;
		const handledKey = isAnonymous ? "guest" : user?.id;
		if (!handledKey || onboardingHandledRef.current === handledKey) return;
		setShowOnboarding(true);
	}, [isSharedView, isProjectInitialized, onboardingSeen, isAnonymous, user]);

	// Normalize existing edges: default type (for delete button) and solid lines
	useEffect(() => {
		setEdges((currentEdges) => normalizeEdges(currentEdges));
	}, [setEdges]); // Run once on mount

	// Update edge colors when node types change
	useEffect(() => {
		setEdges((currentEdges) =>
			currentEdges.map((edge) => {
				const sourceNode = nodes.find((n) => n.id === edge.source);
				const targetNode = nodes.find((n) => n.id === edge.target);

				if (sourceNode && targetNode) {
					const newColor = getEdgeColor(sourceNode.data.componentType as ComponentType, targetNode.data.componentType as ComponentType);
					return {
						...edge,
						style: { ...edge.style, stroke: newColor },
					};
				}
				return edge;
			}),
		);
	}, [nodes, setEdges]);

	const getExistingParents = useCallback(
		(nodeId: string, excludeEdgeId?: string) =>
			edges
				.filter((edge) => edge.target === nodeId && edge.id !== excludeEdgeId)
				.map((edge) => nodes.find((node) => node.id === edge.source))
				.filter((node): node is Node<ComponentNodeData> => !!node),
		[edges, nodes],
	);

	const onConnect = useCallback(
		(params: Connection) => {
			const sourceNode = nodes.find((n) => n.id === params.source);
			const targetNode = nodes.find((n) => n.id === params.target);
			if (!sourceNode || !targetNode) return;
			if (sourceNode.id === targetNode.id) return;

			const existingParents = getExistingParents(targetNode.id);
			const check = canAssignParent(targetNode as Node<ComponentNodeData>, sourceNode as Node<ComponentNodeData>, existingParents);
			if (!check.allowed) return;

			const strokeColor = getEdgeColor(sourceNode.data.componentType as ComponentType, targetNode.data.componentType as ComponentType);

			const newEdge = {
				...params,
				type: "default",
				style: { stroke: strokeColor },
			};

			setEdges((eds) => addEdge(newEdge, eds));

			// Keep the target's logical parent in sync with the new edge. Structural
			// parents win so a variant's breadcrumb stays anchored to its main component.
			const primaryParentId = getPrimaryParentId([...existingParents, sourceNode as Node<ComponentNodeData>]);
			setNodes((nds) => nds.map((node) => (node.id === targetNode.id ? { ...node, data: { ...node.data, parentId: primaryParentId } } : node)));
		},
		[nodes, getExistingParents, setEdges, setNodes],
	);

	const isValidConnection = useCallback(
		(connection: Connection | Edge) => {
			const sourceNode = nodes.find((n) => n.id === connection.source);
			const targetNode = nodes.find((n) => n.id === connection.target);
			if (!sourceNode || !targetNode) return false;
			if (sourceNode.id === targetNode.id) return false;

			return canAssignParent(targetNode as Node<ComponentNodeData>, sourceNode as Node<ComponentNodeData>, getExistingParents(targetNode.id)).allowed;
		},
		[nodes, getExistingParents],
	);

	const onConnectStart = useCallback((_: unknown, params: { nodeId: string | null; handleType: "source" | "target" | null }) => {
		if (!params.nodeId || !params.handleType) return;
		setConnectionDrag({ startNodeId: params.nodeId, handleType: params.handleType });
	}, []);

	const onConnectEnd = useCallback(() => {
		setConnectionDrag(null);
		setConnectionHover(null);
	}, []);

	const onNodeMouseEnter = useCallback(
		(_: ReactMouseEvent, node: Node) => {
			if (!connectionDrag) return;
			const startNode = nodes.find((n) => n.id === connectionDrag.startNodeId);
			if (!startNode) return;

			const parent = connectionDrag.handleType === "source" ? startNode : node;
			const child = connectionDrag.handleType === "source" ? node : startNode;
			if (parent.id === child.id) {
				setConnectionHover({ nodeId: node.id, reason: "A node can't be its own parent." });
				return;
			}

			const check = canAssignParent(child as Node<ComponentNodeData>, parent as Node<ComponentNodeData>, getExistingParents(child.id));

			setConnectionHover(check.allowed ? null : { nodeId: node.id, reason: check.reason ?? "This parent isn't allowed." });
		},
		[connectionDrag, nodes, getExistingParents],
	);

	const onNodeMouseLeave = useCallback(() => {
		setConnectionHover(null);
	}, []);

	const handleNodeSelect = useCallback((node: Node<ComponentNodeData> | null, occurrenceId: string | null = null) => {
		// Selecting another node abandons an in-progress draft. Clicking empty
		// space leaves the draft alone so the user doesn't lose their work.
		if (draftRef.current) {
			if (!node) return;
			setDraft(null);
			setPendingPlacement(null);
		}
		setSelectedNode(node);
		setSelectedOccurrenceId(node ? occurrenceId : null);
	}, []);

	// Point the canvas and the properties panel at a node the system health view
	// references. Selection follows the canvas convention: the target's `selected`
	// flag is set and every other node's is cleared.
	const handleSelectNodeId = useCallback((nodeId: string) => {
		const target = nodes.find((node) => node.id === nodeId);
		if (!target) return;
		setNodes((current) => current.map((node) => (node.id === nodeId ? { ...node, selected: true } : node.selected ? { ...node, selected: false } : node)));
		setSelectedNode(target as Node<ComponentNodeData>);
		setSelectedOccurrenceId(null);
		// The Grid View scrolls to the row on its own; the canvas needs an
		// explicit pan so a finding never selects a node that's off-screen.
		if (viewModeRef.current !== "canvas") return;
		const instance = reactFlowRef.current;
		const flowNode = instance?.getNode(nodeId);
		if (!instance || !flowNode) return;
		const width = flowNode.measured?.width ?? 0;
		const height = flowNode.measured?.height ?? 0;
		void instance.setCenter(flowNode.position.x + width / 2, flowNode.position.y + height / 2, { zoom: instance.getZoom(), duration: 300 });
	}, [nodes, setNodes]);

	const handleRevealComplete = useCallback(() => setRevealNodeId(null), []);

	// Start a draft from the Grid View's Add menu. The properties panel
	// edits the draft; nothing is added to the project until it's saved.
	const handleStartDraft = useCallback((type: ComponentType) => {
		const node: Node<ComponentNodeData> = {
			id: `node-${Date.now()}`,
			type: "component",
			position: { x: 0, y: 0 },
			selected: false,
			data: {
				label: "New Node",
				componentType: type,
				description: "",
			},
		};
		setDraft({ node, parentIds: [] });
		setSelectedNode(node);
		setSelectedOccurrenceId(null);
		// A new draft supersedes any pending reveal from a previous addition.
		setRevealNodeId(null);
		// The properties panel is visible when the draft is configured.
		setIsUIHidden(false);
	}, []);

	// Start a draft from a grid node's hover add button. The hovered node becomes
	// the parent, and the chosen child type drives the draft's attributes.
	const handleStartChildDraft = useCallback((parent: Node<ComponentNodeData>, type: ComponentType) => {
		const option = getChildTypeOptions(parent).find((candidate) => candidate.type === type);
		if (!option?.allowed) return;
		const parentData = parent.data;
		const node: Node<ComponentNodeData> = {
			id: `node-${Date.now()}`,
			type: "component",
			position: { x: 0, y: 0 },
			selected: false,
			data: {
				label: "New Node",
				componentType: type,
				description: "",
				// Token children inherit the parent's token type so the panel opens on
				// the same category; the kind follows from the parent (a group holds
				// literals, a token extends the alias).
				...(option.tokenKind ? { tokenKind: option.tokenKind, ...(parentData.tokenType ? { tokenType: parentData.tokenType } : {}) } : {}),
			},
		};
		setDraft({ node, parentIds: [parent.id] });
		setSelectedNode(node);
		setSelectedOccurrenceId(null);
		// A new draft supersedes any pending reveal from a previous addition.
		setRevealNodeId(null);
		// The properties panel is visible when the draft is configured.
		setIsUIHidden(false);
	}, []);

	const handleCancelDraft = useCallback(() => {
		setDraft(null);
		setPendingPlacement(null);
		setSelectedNode(null);
		setSelectedOccurrenceId(null);
	}, []);

	// Saving a draft asks where it should land on the canvas before committing.
	const handleSaveDraft = useCallback(() => {
		if (!draft) return;
		setPendingPlacement(draft);
	}, [draft]);

	const commitDraft = useCallback(
		(optimize: boolean) => {
			if (!pendingPlacement) return;
			const { node, parentIds } = pendingPlacement;

			const parentNodes = parentIds.map((id) => nodes.find((candidate) => candidate.id === id)).filter((candidate): candidate is Node<ComponentNodeData> => !!candidate);

			// Re-validate the chosen parents: changing the component type after
			// picking parents can make some of them ineligible.
			const validParents: Node<ComponentNodeData>[] = [];
			for (const parent of parentNodes) {
				if (canAssignParent(node, parent, validParents).allowed) validParents.push(parent);
			}
			const primaryParentId = getPrimaryParentId(validParents);

			const newEdges: Edge[] = validParents.map((parent) => ({
				id: `edge-${Date.now()}-${parent.id}`,
				source: parent.id,
				target: node.id,
				type: "default",
				style: { stroke: getEdgeColor(parent.data.componentType, node.data.componentType) },
			}));

			const committed: Node<ComponentNodeData> = {
				...node,
				selected: true,
				data: { ...node.data, parentId: primaryParentId },
			};
			const deselected = nodes.map((candidate) => (candidate.selected ? { ...candidate, selected: false } : candidate));

			if (optimize) {
				// Re-laying out the tree invalidates any remembered below-tree row.
				belowTreeRowYRef.current = null;
				const nextEdges = [...edges, ...newEdges];
				const arranged = getLayoutedDocument([...deselected, committed], nextEdges, "TB");
				setNodes(arranged);
				setEdges(nextEdges);
				const positioned = arranged.find((candidate) => candidate.id === committed.id) ?? committed;
				setSelectedNode(positioned as Node<ComponentNodeData>);
			} else {
				const placement = getBelowTreePlacement(nodes, belowTreeRowYRef.current);
				belowTreeRowYRef.current = placement.rowY;
				const positioned = { ...committed, position: placement.position };
				setNodes([...deselected, positioned]);
				setEdges([...edges, ...newEdges]);
				setSelectedNode(positioned);
			}

			// The auto-layout handler would otherwise re-place the node and undo the
			// user's choice. Skip it for this addition.
			if (autoSmartLayout) skipNextAutoLayoutRef.current = true;

			// Make sure the new node's type is visible in the grid so the reveal can find it.
			setVisibleTypes((current) => {
				if (current.has(node.data.componentType)) return current;
				const next = new Set(current);
				next.add(node.data.componentType);
				return next;
			});

			setRevealNodeId(node.id);
			setDraft(null);
			setPendingPlacement(null);
		},
		[pendingPlacement, nodes, edges, autoSmartLayout, setNodes, setEdges],
	);

	const toggleVisibleType = useCallback((type: ComponentType) => {
		setVisibleTypes((current) => {
			const next = new Set(current);
			if (next.has(type)) next.delete(type);
			else next.add(type);
			return next;
		});
	}, []);

	// Locking the canvas should also drop any existing selection so the
	// properties panel can't keep editing a node while the canvas is read-only.
	const handleCanvasLockChange = useCallback(
		(locked: boolean) => {
			setIsCanvasLocked(locked);
			if (!locked) return;
			// Locking the canvas is read-only, so discard any in-progress draft.
			setDraft(null);
			setPendingPlacement(null);
			setSelectedNode(null);
			setNodes((nds) => nds.map((n) => (n.selected ? { ...n, selected: false } : n)));
			setEdges((eds) => eds.map((e) => (e.selected ? { ...e, selected: false } : e)));
		},
		[setNodes, setEdges],
	);

	// Listen for custom nodeCreated events to update selection
	useEffect(() => {
		const handleNodeCreated = (event: CustomEvent<{ node: Node<ComponentNodeData> }>) => {
			const newNode = event.detail.node;
			setSelectedNode(newNode);
		};

		window.addEventListener("nodeCreated", handleNodeCreated as EventListener);

		return () => {
			window.removeEventListener("nodeCreated", handleNodeCreated as EventListener);
		};
	}, []);

	const addNode = useCallback(
		(type: ComponentType, position?: { x: number; y: number }) => {
			// Adding from the canvas abandons any in-progress draft and any pending
			// reveal, since the node is placed directly rather than in the grid.
			setDraft(null);
			setPendingPlacement(null);
			setRevealNodeId(null);
			const newNode = {
				id: `node-${Date.now()}`,
				type: "component",
				position: position ?? { x: Math.random() * 400 + 100, y: Math.random() * 300 + 100 },
				selected: true,
				data: {
					label: "New Node",
					componentType: type,
					description: "",
				},
			};

			setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), newNode]);
			setSelectedNode(newNode);
		},
		[setNodes],
	);

	const handleCssImport = useCallback(
		async (source: string, tokens: NormalizedCssToken[]) => {
			// The worker parses, normalizes, and builds the graph off the main thread,
			// so the dialog stays responsive and can show its own pending state.
			const result = await runCssImport({ source, tokens, nodes: nodes as Node<ComponentNodeData>[], edges });
			setNodes(result.nodes);
			setEdges(result.edges);

			const group = result.nodes.find((node) => node.id === result.groupId);
			if (group) setSelectedNode(group as Node<ComponentNodeData>);

			const summary = [
				result.imported > 0 ? `${result.imported} new` : null,
				result.updated > 0 ? `${result.updated} updated` : null,
				result.removed > 0 ? `${result.removed} no longer in the file` : null,
			]
				.filter(Boolean)
				.join(", ");

			toast({
				title: "CSS import complete",
				description: summary ? `${summary}.` : "No tokens were imported.",
				action: (
					<ToastAction altText="Undo CSS import" onClick={undo}>
						Undo
					</ToastAction>
				),
			});

			if (result.warnings.length > 0) {
				toast({
					title: "Import warnings",
					description: result.warnings.join(" "),
				});
			}
		},
		[nodes, edges, setNodes, setEdges, toast, undo],
	);

	const updateNodeData = useCallback(
		(nodeId: string, updates: Partial<ComponentNodeData>) => {
			// A draft lives outside `nodes`, so update its copy directly.
			if (draftRef.current?.node.id === nodeId) {
				setDraft((current) => (current ? { ...current, node: { ...current.node, data: { ...current.node.data, ...updates } } } : current));
				setSelectedNode((prev) => (prev ? { ...prev, data: { ...prev.data, ...updates } } : null));
				return;
			}

			setNodes((nds) => nds.map((node) => (node.id === nodeId ? { ...node, data: { ...node.data, ...updates } } : node)));

			// Update the selected node if it's the one being modified
			if (selectedNode && selectedNode.id === nodeId) {
				setSelectedNode((prev) => (prev ? { ...prev, data: { ...prev.data, ...updates } } : null));
			}
		},
		[setNodes, selectedNode],
	);

	const deleteSelectedNode = useCallback(() => {
		if (selectedNode) {
			setNodes((nds) => nds.filter((node) => node.id !== selectedNode.id));
			setEdges((eds) => eds.filter((edge) => edge.source !== selectedNode.id && edge.target !== selectedNode.id));
			setSelectedNode(null);
		}
	}, [selectedNode, setNodes, setEdges]);

	// Re-order a node within its token-map sibling group by moving it to the
	// target's position and assigning an explicit `order` to every sibling. The
	// canvas layout ignores this field.
	const reorderNode = useCallback(
		(siblingIds: string[], draggedId: string, targetId: string) => {
			const fromIndex = siblingIds.indexOf(draggedId);
			const toIndex = siblingIds.indexOf(targetId);
			if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;

			const reordered = [...siblingIds];
			const [moved] = reordered.splice(fromIndex, 1);
			reordered.splice(toIndex, 0, moved);

			setNodes((nds) =>
				nds.map((node) => {
					const order = reordered.indexOf(node.id);
					return order === -1 ? node : { ...node, data: { ...node.data, order } };
				}),
			);
		},
		[setNodes],
	);

	const deleteEdge = useCallback(
		(edgeId: string) => {
			setEdges((eds) => eds.filter((edge) => edge.id !== edgeId));
		},
		[setEdges],
	);

	// Re-map one end of an existing connection. The grid view only commits this on
	// pointer release, so the affected chip relocates once the drag is finished.
	const reconnectEdge = useCallback(
		(edgeId: string, endpoint: "source" | "target", nodeId: string) => {
			const edge = edges.find((candidate) => candidate.id === edgeId);
			if (!edge) return;

			const nextSource = endpoint === "source" ? nodeId : edge.source;
			const nextTarget = endpoint === "target" ? nodeId : edge.target;
			if (nextSource === nextTarget) return;
			if (edges.some((candidate) => candidate.id !== edgeId && candidate.source === nextSource && candidate.target === nextTarget)) return;

			const sourceNode = nodes.find((node) => node.id === nextSource);
			const targetNode = nodes.find((node) => node.id === nextTarget);
			if (!sourceNode || !targetNode) return;

			const existingParents = edges
				.filter((candidate) => candidate.id !== edgeId && candidate.target === nextTarget)
				.map((candidate) => nodes.find((node) => node.id === candidate.source))
				.filter((node): node is Node<ComponentNodeData> => !!node);

			const check = canAssignParent(targetNode as Node<ComponentNodeData>, sourceNode as Node<ComponentNodeData>, existingParents as Node<ComponentNodeData>[]);
			if (!check.allowed) return;

			const stroke = getEdgeColor(sourceNode.data.componentType as ComponentType, targetNode.data.componentType as ComponentType);

			setEdges((eds) => eds.map((candidate) => (candidate.id === edgeId ? { ...candidate, source: nextSource, target: nextTarget, style: { ...candidate.style, stroke } } : candidate)));

			// Keep the target's logical parent in sync with the new edge. Structural
			// parents win so a variant's breadcrumb stays anchored to its main component.
			const primaryParentId = getPrimaryParentId([...existingParents, sourceNode as Node<ComponentNodeData>]);
			setNodes((nds) => nds.map((node) => (node.id === nextTarget ? { ...node, data: { ...node.data, parentId: primaryParentId } } : node)));

			// Re-point the old target's breadcrumb when the edge no longer connects it
			// to the old source. The new parent was set above.
			const detachStaleParent = () => {
				const stillConnected = edges.some((candidate) => candidate.id !== edgeId && candidate.source === edge.source && candidate.target === edge.target);
				if (stillConnected) return;
				const remainingParents = edges
					.filter((candidate) => candidate.id !== edgeId && candidate.target === edge.target)
					.map((candidate) => nodes.find((node) => node.id === candidate.source))
					.filter((node): node is Node<ComponentNodeData> => !!node);
				const nextPrimaryParentId = getPrimaryParentId(remainingParents);
				setNodes((nds) => nds.map((node) => (node.id === edge.target && node.data.parentId === edge.source ? { ...node, data: { ...node.data, parentId: nextPrimaryParentId } } : node)));
			};

			if ((endpoint === "source" && edge.source !== nextSource) || (endpoint === "target" && edge.target !== nextTarget)) {
				detachStaleParent();
			}
		},
		[edges, nodes, setEdges, setNodes],
	);

	// Replace the selected node's parent connections from the properties panel.
	// The picker computes the valid set; this validates it again and rewrites the
	// incoming edges so the canvas and grid stay in sync.
	const setNodeParents = useCallback(
		(nodeId: string, parentIds: string[]) => {
			// A draft's parents are stored on the draft until it's committed.
			if (draftRef.current?.node.id === nodeId) {
				setDraft((current) => (current ? { ...current, parentIds } : current));
				return;
			}

			const child = nodes.find((node) => node.id === nodeId);
			if (!child) return;

			const parentNodes = parentIds.map((id) => nodes.find((node) => node.id === id)).filter((node): node is Node<ComponentNodeData> => !!node);

			const validParents: Node<ComponentNodeData>[] = [];
			for (const parent of parentNodes) {
				const check = canAssignParent(child as Node<ComponentNodeData>, parent, validParents);
				if (check.allowed) validParents.push(parent);
			}

			setEdges((eds) => {
				const withoutIncoming = eds.filter((edge) => edge.target !== nodeId);
				const newEdges = validParents.map((parent, index) => ({
					id: `edge-${Date.now()}-${index}-${parent.id}`,
					source: parent.id,
					target: nodeId,
					type: "default",
					style: { stroke: getEdgeColor(parent.data.componentType as ComponentType, child.data.componentType as ComponentType) },
				}));
				return [...withoutIncoming, ...newEdges];
			});

			const primaryParentId = getPrimaryParentId(validParents);
			setNodes((nds) => nds.map((node) => (node.id === nodeId ? { ...node, data: { ...node.data, parentId: primaryParentId } } : node)));
		},
		[nodes, setEdges, setNodes],
	);

	const onLayout = useCallback(
		(direction: LayoutDirection = "TB") => {
			setNodes(getLayoutedDocument(nodes, edges, direction));
		},
		[nodes, edges, setNodes],
	);

	const cleanupLayout = useCallback(() => {
		const gridSize = 50; // Grid snap size
		const minSpacing = 200; // Minimum spacing between nodes

		setNodes((nds) => {
			// Palette cells already sit on their own grid, so they keep their places.
			const movable = nds.filter((node) => !paletteNodeIds.has(node.id));
			// Group nodes by approximate Y position (rows)
			const tolerance = 100; // Y position tolerance for same row
			const rows: { y: number; nodes: typeof movable }[] = [];

			movable.forEach((node) => {
				const existingRow = rows.find((row) => Math.abs(row.y - node.position.y) <= tolerance);
				if (existingRow) {
					existingRow.nodes.push(node);
				} else {
					rows.push({ y: node.position.y, nodes: [node] });
				}
			});

			// Process each row separately
			const positionById = new Map<string, { x: number; y: number }>();
			for (const node of movable) {
				const currentRow = rows.find((row) => row.nodes.includes(node))!;
				const rowNodes = currentRow.nodes.sort((a, b) => a.position.x - b.position.x);
				const nodeIndex = rowNodes.findIndex((n) => n.id === node.id);

				// Snap Y to grid and use row average
				const avgY = currentRow.nodes.reduce((sum, n) => sum + n.position.y, 0) / currentRow.nodes.length;
				const snappedY = Math.round(avgY / gridSize) * gridSize;

				// For X position, maintain order but ensure minimum spacing
				let newX = node.position.x;

				if (nodeIndex > 0) {
					const prevNode = rowNodes[nodeIndex - 1];
					const minX = prevNode.position.x + minSpacing;
					if (newX < minX) {
						newX = minX;
					}
				}

				// Snap X to grid
				newX = Math.round(newX / gridSize) * gridSize;
				positionById.set(node.id, { x: newX, y: snappedY });
			}

			return nds.map((node) => {
				const position = positionById.get(node.id);
				return position ? { ...node, position } : node;
			});
		});
	}, [setNodes, paletteNodeIds]);

	// Handle project data loading
	const handleProjectLoaded = useCallback(
		(loadedNodes: Node[], loadedEdges: Edge[]) => {
			const loadedDocument = normalizeDocument(loadedNodes as Node<ComponentNodeData>[], loadedEdges);
			setNodes(loadedDocument.nodes);
			setEdges(loadedDocument.edges);
			resetHistory(loadedDocument);
			// A file that no one has arranged yet opens on the optimizer's arrangement,
			// computed below from the measured cards.
			setPendingFirstLayout(isUnarrangedStarterDocument(loadedDocument.nodes));
			// A new project starts a fresh below-tree row and abandons any draft.
			belowTreeRowYRef.current = null;
			setDraft(null);
			setPendingPlacement(null);
			setLoadedProjectId(currentProject?.id ?? null);
		},
		[setNodes, setEdges, resetHistory, currentProject?.id],
	);

	// Arrange a new file once its cards have reported their sizes, so the layout it
	// opens on is the one Cmd+O would produce. The arrangement becomes the undo
	// baseline: Cmd+Z shouldn't step back to a seed the user never saw.
	useEffect(() => {
		if (!pendingFirstLayout || !areTreeNodesMeasured(nodes)) return;

		const arranged = getLayoutedDocument(nodes, edges);
		setNodes(arranged);
		resetHistory({ nodes: arranged, edges });
		setPendingFirstLayout(false);
	}, [pendingFirstLayout, nodes, edges, setNodes, resetHistory]);

	const handleManualSave = useCallback(async () => {
		if (!currentProject) return;

		const versionName = `Version ${new Date().toLocaleString()}`;
		await saveVersion(currentProject.id, nodes, edges, undefined, versionName, false);
	}, [currentProject, nodes, edges, saveVersion]);

	// Restore a saved version onto the live canvas, then leave preview mode and
	// return the aside to the properties panel.
	const handleRestoreVersion = useCallback(
		async (versionId: string) => {
			setRestoringVersionId(versionId);
			try {
				const version = await loadVersion(versionId);
				if (!version) return;

				const restoredDocument = normalizeDocument(version.nodes as Node<ComponentNodeData>[], version.edges);
				setNodes(restoredDocument.nodes);
				setEdges(restoredDocument.edges);
				resetHistory(restoredDocument);
				// Restoring replaces the canvas, so the remembered row no longer applies
				// and any in-progress draft is abandoned.
				belowTreeRowYRef.current = null;
				setDraft(null);
				setPendingPlacement(null);
				setPreviewVersion(null);
				setShowVersionHistory(false);
				setPendingRestoreVersion(null);
				toast({
					title: "Version restored",
					description: `"${formatVersionName(version)}" is now on the canvas.`,
				});
			} finally {
				setRestoringVersionId(null);
			}
		},
		[loadVersion, setNodes, setEdges, resetHistory, toast],
	);

	// Ask for confirmation before replacing the canvas with a saved version.
	const requestRestoreVersion = useCallback(
		(versionId: string) => {
			const version = versions.find((item) => item.id === versionId);
			if (version) setPendingRestoreVersion(version);
		},
		[versions],
	);

	const handleDeleteVersion = useCallback(
		(versionId: string) => {
			if (previewVersion?.id === versionId) {
				// Keep preview and history in sync: fall back to the next version,
				// or leave preview mode entirely when the last one is removed.
				const index = versions.findIndex((version) => version.id === versionId);
				const next = versions[index + 1] ?? versions[index - 1] ?? null;
				if (next) {
					setPreviewVersion(next);
				} else {
					setShowVersionHistory(false);
					setPreviewVersion(null);
				}
			}
			void deleteVersion(versionId);
		},
		[previewVersion?.id, versions, deleteVersion],
	);

	const handleCloseVersionHistory = useCallback(() => {
		setShowVersionHistory(false);
		setPreviewVersion(null);
	}, []);

	const handleToggleVersionHistory = useCallback(() => {
		if (showVersionHistory) {
			setShowVersionHistory(false);
			setPreviewVersion(null);
			return;
		}
		// Nothing to preview yet, so don't enter a state we can't represent.
		if (versions.length === 0 && !versionsLoading) return;
		// Entering history always previews the latest version, so the canvas is
		// never left editable while the history panel is open.
		setShowVersionHistory(true);
		setPreviewVersion(versions[0] ?? null);
	}, [showVersionHistory, versions, versionsLoading]);

	// Palettes are document data: starting one from Tailwind, or adding a row or
	// column, creates the swatch tokens that the palette view and the properties
	// panel then edit. One document update each, so undo treats them as one step.
	const handleStartTailwindPalette = useCallback(() => {
		const result = createTailwindPalette(nodes as Node<ComponentNodeData>[], edges);
		setNodes(result.nodes);
		setEdges(result.edges);
		toast({ title: "Palette added", description: "Select a swatch to edit its color in the properties panel." });
	}, [nodes, edges, setNodes, setEdges, toast]);

	const handleAddPaletteRow = useCallback(
		(paletteId: string) => {
			const result = addPaletteRow(nodes as Node<ComponentNodeData>[], edges, paletteId);
			setNodes(result.nodes);
			setEdges(result.edges);
		},
		[nodes, edges, setNodes, setEdges],
	);

	const handleAddPaletteColumn = useCallback(
		(paletteId: string) => {
			const result = addPaletteColumn(nodes as Node<ComponentNodeData>[], edges, paletteId);
			setNodes(result.nodes);
			setEdges(result.edges);
		},
		[nodes, edges, setNodes, setEdges],
	);

	// Deleting a hue, a shade, or the whole palette removes many swatches at once,
	// so each is one document update and one undo step. Cutting a palette's last
	// hue or shade is a no-op in the library; the view disables those controls.
	const handleDeletePaletteRow = useCallback(
		(paletteId: string, row: string) => {
			const result = deletePaletteRow(nodes as Node<ComponentNodeData>[], edges, paletteId, row);
			if (result.nodes === nodes) return;

			const colorsRemoved = nodes.length - result.nodes.length;
			setNodes(result.nodes);
			setEdges(result.edges);
			toast({
				title: `${row} hue removed`,
				description: `${colorsRemoved} color${colorsRemoved === 1 ? "" : "s"} removed from the palette.`,
				action: (
					<ToastAction altText="Undo palette delete" onClick={undo}>
						Undo
					</ToastAction>
				),
			});
		},
		[nodes, edges, setNodes, setEdges, toast, undo],
	);

	const handleDeletePaletteColumn = useCallback(
		(paletteId: string, column: string) => {
			const result = deletePaletteColumn(nodes as Node<ComponentNodeData>[], edges, paletteId, column);
			if (result.nodes === nodes) return;

			const colorsRemoved = nodes.length - result.nodes.length;
			setNodes(result.nodes);
			setEdges(result.edges);
			toast({
				title: `Shade ${column} removed`,
				description: `${colorsRemoved} color${colorsRemoved === 1 ? "" : "s"} removed from the palette.`,
				action: (
					<ToastAction altText="Undo palette delete" onClick={undo}>
						Undo
					</ToastAction>
				),
			});
		},
		[nodes, edges, setNodes, setEdges, toast, undo],
	);

	const handleDeletePalette = useCallback(
		(paletteId: string) => {
			const palette = (nodes as Node<ComponentNodeData>[]).find((node) => node.id === paletteId);
			const result = deletePalette(nodes as Node<ComponentNodeData>[], edges, paletteId);
			if (result.nodes === nodes) return;

			// The palette group is one of the removed nodes, and it is not a color.
			const colorsRemoved = nodes.length - result.nodes.length - 1;
			const label = palette?.data.label.trim();
			setNodes(result.nodes);
			setEdges(result.edges);
			toast({
				title: label ? `${label} palette removed` : "Palette removed",
				description: `${colorsRemoved} color${colorsRemoved === 1 ? "" : "s"} removed.`,
				action: (
					<ToastAction altText="Undo palette delete" onClick={undo}>
						Undo
					</ToastAction>
				),
			});
		},
		[nodes, edges, setNodes, setEdges, toast, undo],
	);

	// Apply a token health fix as one undoable change. The operation engine checks
	// parent rules and rejects the whole fix if any part of it is illegal, so a
	// partly-applied fix never lands.
	const handleApplyFix = useCallback(
		(fix: AuditFix) => {
			const result = applyOperations(nodes as Node<ComponentNodeData>[], edges, fix.operations);
			if (result.errors.length > 0) {
				toast({ title: "Couldn't apply fix", description: result.errors[0].reason, variant: "destructive" });
				return;
			}
			setNodes(result.nodes);
			setEdges(result.edges);
			toast({ title: "Fix applied", description: fix.summary });
		},
		[nodes, edges, setNodes, setEdges, toast],
	);

		// Check an advisor fix against the live document. The edge function never sees
		// the parent rules, so this is the only place a proposal is verified before it
		// can be applied.
		const handleValidateFix = useCallback(
			(fix: ReviewFix) =>
				applyOperations(nodes as Node<ComponentNodeData>[], edges, fix.operations).errors.map((error) => error.reason),
			[nodes, edges],
		);

		// Advisor fixes go through the same engine and the same one-shot document
		// update as the token health fixes, so applying a whole group is one undo
		// step. Each fix is checked against the document the previous one produced,
		// so a later fix can build on an earlier one and a conflicting one is skipped.
		const handleApplyAiFixes = useCallback(
			(fixes: ReviewFix[]): boolean[] => {
				let nextNodes = nodes as Node<ComponentNodeData>[];
				let nextEdges = edges;
				const applied: boolean[] = [];
				let firstError: string | null = null;

				for (const fix of fixes) {
					const result = applyOperations(nextNodes, nextEdges, fix.operations);
					if (result.errors.length > 0) {
						applied.push(false);
						firstError ??= result.errors[0].reason;
						continue;
					}
					nextNodes = result.nodes;
					nextEdges = result.edges;
					applied.push(true);
				}

				const count = applied.filter(Boolean).length;
				if (count === 0) {
					toast({ title: "Couldn't apply fix", description: firstError ?? "The document rejected the change.", variant: "destructive" });
					return applied;
				}

				setNodes(nextNodes);
				setEdges(nextEdges);
				if (count === fixes.length) {
					toast({
						title: count === 1 ? "Fix applied" : `${count} fixes applied`,
						description: count === 1 ? fixes[0].description : "All changes are one undo step.",
					});
				} else {
					toast({
						title: `${count} of ${fixes.length} fixes applied`,
						description: firstError ?? undefined,
						variant: "destructive",
					});
				}
				return applied;
			},
			[nodes, edges, setNodes, setEdges, toast],
		);

	// The history panel is only meaningful while a version is previewed, so
	// selecting a version never clears the preview.
	const handlePreviewVersion = useCallback((version: ProjectVersion | null) => {
		if (version) setPreviewVersion(version);
	}, []);

	// Position of the previewed version in the history list (newest first).
	const previewVersionIndex = previewVersion ? versions.findIndex((version) => version.id === previewVersion.id) : -1;

	// Normalize once per previewed version so the read-only grid doesn't rebuild its
	// layout on every parent render. A saved version predates the current token model
	// as often as not, so it is previewed through the same migration the live
	// document gets.
	const previewDocument = useMemo(() => (previewVersion ? { ...previewVersion, ...normalizeDocument(previewVersion.nodes as Node<ComponentNodeData>[], previewVersion.edges) } : null), [previewVersion]);

	// Step through history: -1 moves to a newer version, +1 to an older one.
	const stepPreviewVersion = useCallback(
		(direction: -1 | 1) => {
			setPreviewVersion((current) => {
				if (!current) return current;
				const index = versions.findIndex((version) => version.id === current.id);
				if (index === -1) return current;
				const nextIndex = index + direction;
				if (nextIndex < 0 || nextIndex >= versions.length) return current;
				return versions[nextIndex];
			});
		},
		[versions],
	);

	// Arrow keys step through versions while previewing, mirroring the dock.
	useEffect(() => {
		if (!previewVersion) return;

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
			if (isEditableTarget(event.target) || isModalOpen()) return;
			if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

			const index = versions.findIndex((version) => version.id === previewVersion.id);
			if (index === -1) return;

			const nextIndex = event.key === "ArrowLeft" ? index - 1 : index + 1;
			if (nextIndex < 0 || nextIndex >= versions.length) return;

			event.preventDefault();
			setPreviewVersion(versions[nextIndex]);
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [previewVersion, versions]);

	// Leaving the history panel should also drop any canvas preview so the live
	// canvas comes back.
	useEffect(() => {
		if (!showVersionHistory) setPreviewVersion(null);
	}, [showVersionHistory]);

	// Keep the two modes exclusive: while history is open, always preview a
	// version. This covers versions arriving after the panel opens and a project
	// switch clearing the preview.
	useEffect(() => {
		if (!showVersionHistory || previewVersion) return;
		if (versions.length > 0) {
			setPreviewVersion(versions[0]);
		} else if (!versionsLoading) {
			setShowVersionHistory(false);
		}
	}, [showVersionHistory, previewVersion, versions, versionsLoading]);

	// The history lives in the aside, so opening it must reveal the UI even if
	// the user had hidden it.
	useEffect(() => {
		if (showVersionHistory) setIsUIHidden(false);
	}, [showVersionHistory]);

	// A project switch invalidates any preview from the previous project.
	useEffect(() => {
		setPreviewVersion(null);
	}, [currentProject?.id]);

	const handleSignOut = async () => {
		await signOut();
		navigate("/auth");
	};

	// Both endings count as seen. A member's record is the account's server row;
	// a guest's stays in localStorage, the only place a guest can be remembered.
	const recordOnboardingSeen = () => {
		const handledKey = isAnonymous ? "guest" : user?.id;
		if (handledKey) onboardingHandledRef.current = handledKey;

		if (isAnonymous || !user) {
			markOnboardingSeen("guest");
		} else {
			void markOnboardingCompleted(user.id);
		}
	};

	const handleOnboardingComplete = () => {
		recordOnboardingSeen();
		setShowOnboarding(false);
	};

	const handleOnboardingSkip = () => {
		recordOnboardingSeen();
		setShowOnboarding(false);
	};

	// Esc or the close button only closes it for this session: the tour comes back
	// next visit instead of being silently retired by a stray keypress. Nothing is
	// recorded, so the handled key still blocks a re-run of the resolve effect.
	const handleOnboardingDismiss = () => {
		const handledKey = isAnonymous ? "guest" : user?.id;
		if (handledKey) onboardingHandledRef.current = handledKey;
		setShowOnboarding(false);
	};

	// Replay clears the local flags and the account's server record, then opens
	// the tour. The clear is awaited first so a quick completion cannot land
	// before it and be undone by it.
	const handleResetOnboarding = async () => {
		forgetOnboarding();
		onboardingHandledRef.current = null;
		if (!isAnonymous && user) await clearOnboardingCompleted(user.id);
		setShowOnboarding(true);
	};

	// The header renames the open project in place; this is the save behind it.
	const handleRenameProject = async (name: string) => {
		if (!currentProject) return;
		try {
			await updateProject(currentProject.id, { name });
		} catch {
			toast({
				title: "Couldn't rename the project",
				description: "Try again.",
				variant: "destructive",
			});
		}
	};

	return (
		<ReactFlowProvider>
			{!isSharedView && <ProjectManager onProjectLoaded={handleProjectLoaded} onInitialized={setIsProjectInitialized} />}
			<div className="flex h-dvh flex-col bg-canvas overflow-hidden">
				<SkipLink targetId="main">Skip to canvas</SkipLink>
				{!isSharedView && <ProjectBrowser open={showProjectBrowser} onOpenChange={setShowProjectBrowser} />}

				{/* Global header shared by the canvas, the Grid View, and version preview */}
				{!isUIHidden && (
					<WorkspaceHeader
						viewMode={viewMode}
						nodes={nodes as Node<ComponentNodeData>[]}
						visibleTypes={visibleTypes}
						onToggleType={toggleVisibleType}
						isLocked={isCanvasLocked}
						onToggleLock={() => handleCanvasLockChange(!isCanvasLocked)}
						canUndo={canUndo}
						canRedo={canRedo}
						onUndo={undo}
						onRedo={redo}
						onShowHistory={handleToggleVersionHistory}
						readOnly={isSharedView || isMobile}
						previewVersion={previewVersion}
						previewMode={showVersionHistory}
						projectName={currentProject?.name}
						restoringVersionId={restoringVersionId}
						onExitPreview={handleCloseVersionHistory}
						onRestoreVersion={requestRestoreVersion}
						colorThemes={colorThemes}
						colorThemeId={colorThemeId}
						onColorThemeChange={setColorThemeId}
						paletteNodesVisible={showPaletteNodes}
						onTogglePaletteNodes={() => setShowPaletteNodes((visible) => !visible)}
						onRenameProject={handleRenameProject}
					/>
				)}

				<main id="main" tabIndex={-1} className="relative flex flex-1 min-h-0 focus:outline-hidden">
					{/* Aside */}
					{!isSharedView && !isUIHidden &&
						<aside className={cn("absolute empty:hidden z-10 top-0 right-4 h-[calc(100%-2rem)] w-100 max-w-[calc(100%-2rem)] flex shrink-0 flex-col gap-4 my-4 pb-4 min-h-0", showVersionHistory ? '' : '')}>
							{showVersionHistory ? (
								<VersionHistory
									projectName={currentProject?.name}
									versions={versions}
									loading={versionsLoading}
									previewVersionId={previewVersion?.id ?? null}
									onPreviewVersion={handlePreviewVersion}
									onRestoreVersion={requestRestoreVersion}
									restoringVersionId={restoringVersionId}
									onDeleteVersion={handleDeleteVersion}
									onClose={handleCloseVersionHistory}
								/>
							) : (
								<PropertiesPanel
									selectedNode={selectedNode}
									selectedOccurrenceId={selectedOccurrenceId ?? undefined}
									nodes={nodes as Node<ComponentNodeData>[]}
									edges={edges}
									visibleTypes={visibleTypes}
									onUpdateNode={updateNodeData}
									onDeleteNode={deleteSelectedNode}
									onSetParents={setNodeParents}
									draft={!!draft}
									draftParentIds={draft?.parentIds ?? []}
									onSaveDraft={handleSaveDraft}
									onCancelDraft={handleCancelDraft}
								/>
							)}
						</aside>
					}

					<div className="flex-1 min-w-0 relative">
						{showVersionHistory ? (
							previewDocument ? (
								<>
									{viewMode === "tokens" ? (
										<GridView
											nodes={previewDocument.nodes}
											edges={previewDocument.edges}
											selectedNodeId={null}
											onNodeSelect={() => {}}
											onSwitchToCanvas={() => setViewMode("canvas")}
											isLocked
											onUndo={() => {}}
											onRedo={() => {}}
											onReorder={() => {}}
											onDeleteEdge={() => {}}
											onReconnectEdge={() => {}}
											visibleTypes={ALL_COMPONENT_TYPES}
											colorThemeId={colorThemeId}
										/>
									) : viewMode === "palettes" ? (
										<PaletteView
											nodes={previewDocument.nodes}
											edges={previewDocument.edges}
											selectedNodeId={null}
											onNodeSelect={() => {}}
											onStartTailwind={() => {}}
											onAddRow={() => {}}
											onAddColumn={() => {}}
											onDeleteRow={() => {}}
											onDeleteColumn={() => {}}
											onDeletePalette={() => {}}
											readOnly
										/>
									) : (
										<ColorThemesContext.Provider value={colorThemes}>
											<CanvasSimplificationContext.Provider value={true}>
												<VersionPreview version={previewDocument} nodeTypes={nodeTypes} />
											</CanvasSimplificationContext.Provider>
										</ColorThemesContext.Provider>
									)}
									{!isSharedView && !isUIHidden && (
										<VersionPreviewDock
											versionName={formatVersionName(previewDocument)}
											index={previewVersionIndex}
											total={versions.length}
											canGoNewer={previewVersionIndex > 0}
											canGoOlder={previewVersionIndex >= 0 && previewVersionIndex < versions.length - 1}
											onGoNewer={() => stepPreviewVersion(-1)}
											onGoOlder={() => stepPreviewVersion(1)}
											onExit={handleCloseVersionHistory}
										/>
									)}
								</>
							) : (
								<div className="absolute inset-0 bg-canvas" aria-busy="true" />
							)
						) : (
							<>
								{/* Below 768px editing stays desktop-only; say so rather than leaving the canvas inert.
								    System health and the advisor are read-only surfaces, so the note is not theirs. */}
								{isMobile && !isSharedView && viewMode !== "review" && viewMode !== "advisor" && (
									<div className="pointer-events-none absolute bottom-24 left-1/2 z-10 -translate-x-1/2">
										<p className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-background/90 px-3 py-1 text-xs text-muted-foreground shadow-xs backdrop-blur">
											<Laptop className="size-3.5" aria-hidden="true" />
											Viewing only; editing is available on desktop
										</p>
									</div>
								)}

								{viewMode === "canvas" ? (
									/* The canvas draws every theme at once, so nodes read the plan's theme
									   list through context rather than one selected theme. */
									<ColorThemesContext.Provider value={colorThemes}>
									<CanvasSimplificationContext.Provider value={true}>
									<ReactFlow
										nodes={canvasNodes}
										edges={canvasEdges}
										onInit={(instance) => {
											reactFlowRef.current = instance;
										}}
										onNodesChange={isSharedView || isMobile ? undefined : handleNodesChange}
										onEdgesChange={isSharedView || isMobile ? undefined : onEdgesChange}
										onConnect={isSharedView || isMobile || isCanvasLocked ? undefined : onConnect}
										onConnectStart={isSharedView || isMobile || isCanvasLocked ? undefined : onConnectStart}
										onConnectEnd={isSharedView || isMobile || isCanvasLocked ? undefined : onConnectEnd}
										onNodeMouseEnter={isSharedView || isMobile || isCanvasLocked ? undefined : onNodeMouseEnter}
										onNodeMouseLeave={isSharedView || isMobile || isCanvasLocked ? undefined : onNodeMouseLeave}
										isValidConnection={isSharedView || isMobile || isCanvasLocked ? undefined : isValidConnection}
										nodeTypes={nodeTypes}
										edgeTypes={edgeTypes}
										onNodeClick={isSharedView || isMobile || isCanvasLocked ? undefined : (_, node) => handleNodeSelect(node as Node<ComponentNodeData>)}
										onPaneClick={isSharedView || isMobile || isCanvasLocked ? undefined : () => handleNodeSelect(null)}
										nodesDraggable={!isSharedView && !isMobile && !isCanvasLocked}
										nodesConnectable={!isSharedView && !isMobile && !isCanvasLocked}
										elementsSelectable={!isSharedView && !isMobile && !isCanvasLocked}
										multiSelectionKeyCode="Shift"
										// Figma-style navigation: plain drag marquee-selects, two-finger
										// scroll pans, pinch zooms, and middle-mouse (or Space) drags pan.
										selectionKeyCode={null}
										selectionOnDrag
										selectionMode={SelectionMode.Partial}
										panOnDrag={[1]}
										panOnScroll
										minZoom={MIN_ZOOM}
										fitViewOptions={FIT_VIEW_OPTIONS}
										className="relative bg-canvas overflow-hidden"
									>
										<Background className="*:stroke-border!" gap={16} />
										<ConnectionRuleTooltip hover={connectionHover} />
										{!isUIHidden && (
											<div id="floating-ui" className="z-10 absolute left-4 top-4 flex flex-col gap-4 *:shadow-lg">
												<ConnectionLegend />
												<MiniMap className="minimap max-lg:hidden m-0 border border-border rounded-xl [&>svg]:bg-card overflow-hidden" nodeColor={(node) => getComponentColor((node.data as ComponentNodeData).componentType)} />
												<DockAwareControls dockVisible={!isSharedView} onLockChange={handleCanvasLockChange} ready={!pendingFirstLayout} />
											</div>
										)}
										{/* Auto layout handler */}
										<AutoLayoutHandler autoSmartLayout={autoSmartLayout} onLayout={onLayout} skipNextRef={skipNextAutoLayoutRef} />
										{/* Keyboard shortcuts */}
										<KeyboardShortcuts enabled={!isSharedView && !isMobile && !isCanvasLocked && !showOnboarding && !pendingFirstLayout} uiToggleEnabled={!isSharedView && !isMobile && !showOnboarding} fitViewEnabled={!isSharedView && !isMobile && !showOnboarding && !pendingFirstLayout} dockVisible={!isSharedView} onAddNode={addNode} onSave={handleManualSave} onOptimizeLayout={() => onLayout("TB")} onShowHistory={handleToggleVersionHistory} onUndo={undo} onRedo={redo} onToggleUI={() => setIsUIHidden((hidden) => !hidden)} />
									</ReactFlow>
									</CanvasSimplificationContext.Provider>
									</ColorThemesContext.Provider>
								) : viewMode === "tokens" ? (
									<GridView nodes={nodes as Node<ComponentNodeData>[]} edges={edges} selectedNodeId={selectedNode?.id ?? null} onNodeSelect={handleNodeSelect} onSwitchToCanvas={() => setViewMode("canvas")} isLocked={isCanvasLocked || isMobile} onUndo={undo} onRedo={redo} onReorder={reorderNode} onDeleteEdge={deleteEdge} onReconnectEdge={reconnectEdge} onAddChild={handleStartChildDraft} visibleTypes={visibleTypes} revealNodeId={revealNodeId ?? undefined} onRevealComplete={handleRevealComplete} colorThemeId={colorThemeId} />
								) : viewMode === "palettes" ? (
									<PaletteView
										nodes={nodes as Node<ComponentNodeData>[]}
										edges={edges}
										selectedNodeId={selectedNode?.id ?? null}
										onNodeSelect={isMobile ? () => {} : handleNodeSelect}
										onStartTailwind={handleStartTailwindPalette}
										onAddRow={handleAddPaletteRow}
										onAddColumn={handleAddPaletteColumn}
										onDeleteRow={handleDeletePaletteRow}
										onDeleteColumn={handleDeletePaletteColumn}
										onDeletePalette={handleDeletePalette}
										readOnly={isSharedView || isCanvasLocked || isMobile}
									/>
								) : viewMode === "review" ? (
									<TokenHealth findings={tokenFindings} onSelectNode={handleSelectNodeId} onApplyFix={handleApplyFix} />
								) : (
									<AiReviewChat
										document={aiDocument}
										findings={tokenFindings}
										validateFix={handleValidateFix}
										onApplyFixes={handleApplyAiFixes}
										onSelectNode={handleSelectNodeId}
										signedIn={!!user && !isAnonymous}
										onSignIn={() => navigate("/auth")}
									/>
								)}

								{/* Primary navigation: the dock's menu holds the views, system health, and settings; its bar holds the editing tools. */}
								{!isSharedView && !isUIHidden && (
									<NodeDock
										isMobile={isMobile}
										onboardingMenuOpen={onboardingMenuOpen}
										onAddNode={addNode}
										onStartDraft={handleStartDraft}
										onImportCss={() => setShowCssImport(true)}
										onSmartLayout={() => onLayout("TB")}
										onCleanupLayout={cleanupLayout}
										autoSmartLayout={autoSmartLayout}
										onToggleAutoSmartLayout={() => setAutoSmartLayout(!autoSmartLayout)}
										onToggleUI={() => setIsUIHidden(true)}
										viewMode={viewMode}
										onViewModeChange={setViewMode}
										isLocked={isCanvasLocked}
										user={user}
										isAnonymous={isAnonymous}
										currentProject={currentProject}
										onSave={handleManualSave}
										onShowProjects={() => setShowProjectBrowser(true)}
										autoSaveEnabled={autoSaveEnabled}
										onToggleAutoSave={() => setAutoSaveEnabled(!autoSaveEnabled)}
										onSignOut={handleSignOut}
										onNavigateToAuth={() => navigate("/auth")}
										onResetOnboarding={handleResetOnboarding}
										onOpenSettings={() => setShowSettings(true)}
										displayName={accountSettings.account?.name}
									/>
								)}
								{!isSharedView && isUIHidden && !isMobile && (
									<button
										type="button"
										onPointerDown={(event) => event.stopPropagation()}
										onClick={(event) => {
											event.stopPropagation();
											setIsUIHidden(false);
										}}
										className="absolute bottom-6 left-1/2 z-20 -translate-x-1/2 flex items-center gap-2 rounded-full border border-border bg-background/80 px-4 py-1.5 text-sm text-muted-foreground shadow-xs backdrop-blur-md transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
									>
										<span>Press</span>
										<kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-display text-foreground">
											{chordLabel("\\")}
										</kbd>
										<span>to show UI</span>
									</button>
								)}
								{/* Auto-save handler that needs ReactFlow context - only for authenticated users */}
								{user && !isAnonymous && currentProject && !isSharedView && <AutoSaveHandler currentProject={currentProject} autoSaveEnabled={autoSaveEnabled} isInitialized={isProjectInitialized && loadedProjectId === currentProject?.id} nodes={nodes} edges={edges} onAutoSave={autoSave} />}
								</>
							)}

							{/* A file nobody has arranged yet is covered while its cards are measured
							    and the layout runs, so the seed it was saved with is never what someone
							    sees settle into place. Only the canvas needs covering: the structured
							    map and the palette view read the document, not its positions. */}
							{pendingFirstLayout && viewMode === "canvas" && (
								<div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-canvas" role="status" aria-live="polite">
									<div className="size-8 animate-spin rounded-full border-b-2 border-primary" aria-hidden="true" />
									<p className="text-sm text-muted-foreground">Arranging the layout…</p>
								</div>
							)}
						</div>
				</main>
			</div>

			<CssImportDialog open={showCssImport} onOpenChange={setShowCssImport} nodes={nodes as Node<ComponentNodeData>[]} onImport={handleCssImport} />

			<SettingsDialog
				open={showSettings}
				onOpenChange={setShowSettings}
				autoSmartLayout={autoSmartLayout}
				onToggleAutoSmartLayout={() => setAutoSmartLayout(!autoSmartLayout)}
				paletteNodesVisible={showPaletteNodes}
				onTogglePaletteNodes={() => setShowPaletteNodes((visible) => !visible)}
				autoSaveEnabled={autoSaveEnabled}
				onToggleAutoSave={() => setAutoSaveEnabled(!autoSaveEnabled)}
				autoSaveAvailable={!!user && !isAnonymous && !!currentProject && !isSharedView}
				onSaveNow={handleManualSave}
				                                onReplayTutorial={handleResetOnboarding}
			                                account={accountSettings}
			                        />

			{/* Canvas placement for a node created from the Grid View */}
			<Dialog
				open={!!pendingPlacement}
				onOpenChange={(open) => {
					if (!open) setPendingPlacement(null);
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Add to canvas</DialogTitle>
						<DialogDescription>{pendingPlacement ? `Choose how "${pendingPlacement.node.data.label}" should be placed on the canvas.` : "Choose how the new node should be placed on the canvas."}</DialogDescription>
					</DialogHeader>
					<div className="grid gap-2">
						<button
							type="button"
							onClick={() => commitDraft(true)}
							className="flex items-start gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
						>
							<Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
							<span className="space-y-0.5">
								<span className="block text-sm font-medium text-foreground">Optimize layout</span>
								<span className="block text-xs text-muted-foreground">Re-run the smart layout so the new node fits the tree.</span>
							</span>
						</button>
						<button
							type="button"
							onClick={() => commitDraft(false)}
							className="flex items-start gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
						>
							<Rows3 className="mt-0.5 size-4 shrink-0 text-primary" />
							<span className="space-y-0.5">
								<span className="block text-sm font-medium text-foreground">Place below the tree</span>
								<span className="block text-xs text-muted-foreground">Keep the current layout and add the node in a new row beneath it.</span>
							</span>
						</button>
					</div>
					<DialogFooter>
						<Button variant="outline" onClick={() => setPendingPlacement(null)}>
							Cancel
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Restore confirmation */}
			<AlertDialog
				open={!!pendingRestoreVersion}
				onOpenChange={(open) => {
					if (!open) setPendingRestoreVersion(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Restore this version?</AlertDialogTitle>
						<AlertDialogDescription>This replaces the current canvas with {pendingRestoreVersion ? `"${formatVersionName(pendingRestoreVersion)}"` : "this version"}. Any unsaved changes will be lost.</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								if (!pendingRestoreVersion) return;
								const versionId = pendingRestoreVersion.id;
								setPendingRestoreVersion(null);
								void handleRestoreVersion(versionId);
							}}
						>
							Restore version
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{/* Onboarding Flow */}
			{showOnboarding && (
				<OnboardingFlow
					isAnonymous={isAnonymous}
					isMobile={isMobile}
					onComplete={handleOnboardingComplete}
					onSkip={handleOnboardingSkip}
					onDismiss={handleOnboardingDismiss}
					onMenuOpenRequest={setOnboardingMenuOpen}
				/>
			)}
		</ReactFlowProvider>
	);
};
