import { useEffect, useRef } from 'react';
import { useReactFlow, Node, Edge, Viewport } from '@xyflow/react';
import type { Project } from '@/types/project';
import { serializeDocument } from '@/lib/documentSnapshot';

interface AutoSaveHandlerProps {
  currentProject: Project;
  autoSaveEnabled: boolean;
  isInitialized: boolean;
  nodes: Node[];
  edges: Edge[];
  onAutoSave: (projectId: string, nodes: Node[], edges: Edge[], viewport?: Viewport) => void;
}

export const AutoSaveHandler = ({
  currentProject,
  autoSaveEnabled,
  isInitialized,
  nodes,
  edges,
  onAutoSave
}: AutoSaveHandlerProps) => {
  const { getViewport } = useReactFlow();
  // Content-only fingerprint of the last state we saved (or baselined).
  const previousSnapshotRef = useRef<string | null>(null);
  const hasInitializedRef = useRef(false);

  // Auto-save functionality
  useEffect(() => {
    if (!currentProject || !autoSaveEnabled) return;

    // Don't auto-save if not fully initialized yet
    if (!isInitialized) return;

    // Compare content only: selection, drag state, and measured sizes are
    // ignored so interacting with the canvas doesn't create empty versions.
    //
    // The baseline is fingerprinted once, on the first run after the project
    // finishes loading. Every later run waits for 2s of quiet before
    // fingerprinting, because `nodes` and `edges` are replaced on every pointer
    // move of a drag — fingerprinting up front would walk the whole document
    // per frame, which a 300-node Tailwind palette makes visible.
    if (!hasInitializedRef.current) {
      previousSnapshotRef.current = serializeDocument(nodes, edges);
      hasInitializedRef.current = true;
      return;
    }

    const timeoutId = setTimeout(() => {
      const snapshot = serializeDocument(nodes, edges);
      if (previousSnapshotRef.current === snapshot) return;

      let viewport: Viewport | undefined;
      try {
        viewport = getViewport();
      } catch {
        // The canvas can be unmounted while the timer is pending; save without it.
        viewport = undefined;
      }

      onAutoSave(currentProject.id, nodes, edges, viewport);
      previousSnapshotRef.current = snapshot;
    }, 2000); // Auto-save after 2 seconds of inactivity

    return () => clearTimeout(timeoutId);
  }, [nodes, edges, currentProject, autoSaveEnabled, onAutoSave, getViewport, isInitialized]);

  // Reset when project changes
  useEffect(() => {
    hasInitializedRef.current = false;
    previousSnapshotRef.current = null;
  }, [currentProject?.id]);

  // This component doesn't render anything, it just handles the auto-save logic
  return null;
};
