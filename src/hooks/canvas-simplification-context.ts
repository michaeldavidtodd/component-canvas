import { createContext, useContext } from "react";
import { useStore } from "@xyflow/react";

import { getCanvasDetailLevel, type CanvasDetailLevel } from "@/lib/canvas";

/**
 * Whether the canvas simplifies nodes and connections as the user zooms out.
 *
 * The workspace canvas opts in: a dense plan draws lighter variants at a
 * distance so panning stays fast and unreadable detail stops costing DOM.
 * Surfaces outside the workspace — the landing page's demo canvases — draw the
 * full card at every zoom, so the default is off and only the app turns it on.
 */
export const CanvasSimplificationContext = createContext(false);

/**
 * The detail level the canvas draws at, derived from the current zoom.
 *
 * The selector returns the level rather than the zoom itself, so nodes and
 * connections only re-render when the level changes: zooming or panning within
 * one level costs a threshold check per element, not a render. Without the
 * simplification context the level stays `full` at every zoom.
 */
export const useCanvasDetailLevel = (): CanvasDetailLevel => {
	const simplifies = useContext(CanvasSimplificationContext);
	return useStore((state) => (simplifies ? getCanvasDetailLevel(state.transform[2]) : "full"));
};
