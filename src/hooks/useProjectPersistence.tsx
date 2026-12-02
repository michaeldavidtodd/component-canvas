import { useState, useEffect, useCallback, useRef } from 'react';
import { Node, Edge, Viewport } from '@xyflow/react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useToast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';
import { formatVersionName } from '@/lib/versions';
import { activeProjectKey } from '@/lib/activeProject';
import { createInitialDocument } from '@/lib/initial-elements';
import { serializeDocument } from '@/lib/documentSnapshot';
import type { Json } from '@/integrations/supabase/types';
import type { Project, ProjectVersion } from '@/types/project';

export type { Project, ProjectVersion };

export const useProjectPersistence = () => {
  const { user, isAnonymous } = useAuth();
  const { toast } = useToast();
  const [currentProject, setCurrentProjectState] = useState<Project | null>(null);
  const currentProjectRef = useRef<Project | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const versionsRequestRef = useRef(0);
  // Bumped whenever versions are added/removed so an in-flight load that
  // started before the mutation can't overwrite the newer local state.
  const versionsMutationRef = useRef(0);

  // Load projects for current user
  const loadProjects = useCallback(async () => {
    if (!user) {
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      
      
      setProjects(data || []);
    } catch (error) {
      console.error('❌ LoadProjects: Error loading projects:', error);
      toast({
        title: "Couldn't load projects",
        description: "Try again, or check your connection.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
      setProjectsLoaded(true);
    }
  }, [user, toast]);

  // Load versions for current project. Clearing first and tracking the latest
  // request prevents a slow response for a previous project from overwriting
  // the versions of the project the user just switched to.
  const loadVersions = useCallback(async (projectId: string) => {
    if (!projectId) return;

    const requestId = ++versionsRequestRef.current;
    const mutationAtStart = versionsMutationRef.current;
    setVersionsLoading(true);
    setVersions([]);

    try {
      const { data, error } = await supabase
        .from('project_versions')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (requestId !== versionsRequestRef.current || mutationAtStart !== versionsMutationRef.current) return;

      const transformedData: ProjectVersion[] = (data || []).map(row => ({
        id: row.id,
        project_id: row.project_id,
        version_number: row.version_number,
        name: row.name || undefined,
        nodes: (row.nodes as unknown as Node[]) || [],
        edges: (row.edges as unknown as Edge[]) || [],
        viewport: (row.viewport as unknown as Viewport) || undefined,
        is_auto_save: row.is_auto_save,
        created_at: row.created_at
      }));

      setVersions(transformedData);
    } catch (error) {
      if (requestId !== versionsRequestRef.current) return;
      console.error('❌ Error loading versions:', error);
      toast({
        title: "Couldn't load versions",
        description: "Try again, or check your connection.",
        variant: "destructive"
      });
    } finally {
      if (requestId === versionsRequestRef.current) {
        setVersionsLoading(false);
      }
    }
  }, [toast]);

  // Create new project
  const createProject = useCallback(async (name: string, description?: string) => {
    if (!user) return null;

    try {
      const { data, error } = await supabase
        .from('projects')
        .insert({
          user_id: user.id,
          name,
          description
        })
        .select()
        .single();

      if (error) throw error;

      const newProject = data as Project;
      setProjects(prev => [newProject, ...prev]);
      // Clear the previous project's versions before activating the new one so
      // the canvas never renders stale data during the switch.
      setVersions([]);
      setVersionsLoading(true);
      setCurrentProjectState(newProject);
      
      toast({
        title: "Project created",
        description: "It opens with a sample structure you can edit or clear."
      });

      return newProject;
    } catch (error) {
      console.error('Error creating project:', error);
      toast({
        title: "Couldn't create the project",
        description: "Try again, or check your connection.",
        variant: "destructive"
      });
      return null;
    }
  }, [user, toast]);

  // Switch the active project. The currentProject effect loads its versions.
  const selectProject = useCallback(async (projectOrId: Project | string) => {
    if (!user) return null;

    const projectId = typeof projectOrId === 'string' ? projectOrId : projectOrId.id;
    const existing = typeof projectOrId === 'string'
      ? projects.find(p => p.id === projectId) ?? null
      : projectOrId;

    if (existing) {
      // Selecting the already-active project won't change the state reference,
      // so reload versions explicitly instead of waiting for the effect.
      if (currentProjectRef.current?.id === existing.id) {
        await loadVersions(existing.id);
        return existing;
      }
      setVersions([]);
      setVersionsLoading(true);
      setCurrentProjectState(existing);
      return existing;
    }

    // Fall back to fetching when the project isn't in the loaded list (e.g. a deep link).
    try {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .eq('user_id', user.id)
        .single();

      if (error) throw error;

      const project = data as Project;
      setProjects(prev => prev.some(p => p.id === project.id) ? prev : [project, ...prev]);
      if (currentProjectRef.current?.id === project.id) {
        await loadVersions(project.id);
        return project;
      }
      setVersions([]);
      setVersionsLoading(true);
      setCurrentProjectState(project);
      return project;
    } catch (error) {
      console.error('Error selecting project:', error);
      toast({
        title: "Couldn't open the project",
        description: "Try again.",
        variant: "destructive"
      });
      return null;
    }
  }, [user, projects, loadVersions, toast]);

  // Update project
  const updateProject = useCallback(async (projectId: string, updates: Partial<Pick<Project, 'name' | 'description'>>) => {
    if (!user) return null;

    try {
      const { data, error } = await supabase
        .from('projects')
        .update(updates)
        .eq('id', projectId)
        .select()
        .single();

      if (error) throw error;

      const updatedProject = data as Project;
      
      setProjects(prev => prev.map(p => p.id === projectId ? updatedProject : p));

      // Keep currentProject in sync when the project being edited is the open one
      if (currentProjectRef.current?.id === projectId) {
        // Create a new object reference to ensure React detects the change
        setCurrentProjectState({ ...updatedProject });
      }
      
      toast({
        title: "Project updated"
      });

      return updatedProject;
    } catch (error) {
      console.error('Error updating project:', error);
      toast({
        title: "Couldn't save the project",
        description: "Try again.",
        variant: "destructive"
      });
      return null;
    }
  }, [user, toast]);

  // Save project state as a new version
  const saveVersion = useCallback(async (
    projectId: string,
    nodes: Node[],
    edges: Edge[],
    viewport?: Viewport,
    versionName?: string,
    isAutoSave = false
  ) => {
    if (!user || !projectId) return null;

    try {
      // Get next version number
      const { data: versionData } = await supabase
        .rpc('get_next_version_number', { project_uuid: projectId });

      const versionNumber = versionData || 1;

      const { data, error } = await supabase
        .from('project_versions')
        .insert({
          project_id: projectId,
          version_number: versionNumber,
          name: versionName,
          nodes: nodes as unknown as Json,
          edges: edges as unknown as Json,
          viewport: (viewport ?? null) as unknown as Json,
          is_auto_save: isAutoSave
        })
        .select()
        .single();

      if (error) throw error;

      const newVersion: ProjectVersion = {
        id: data.id,
        project_id: data.project_id,
        version_number: data.version_number,
        name: data.name || undefined,
        nodes: (data.nodes as unknown as Node[]) || [],
        edges: (data.edges as unknown as Edge[]) || [],
        viewport: (data.viewport as unknown as Viewport) || undefined,
        is_auto_save: data.is_auto_save,
        created_at: data.created_at
      };
      versionsMutationRef.current += 1;
      setVersions(prev => prev.some(v => v.id === newVersion.id) ? prev : [newVersion, ...prev]);

      // Update project's updated_at timestamp
      await supabase
        .from('projects')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', projectId);

      // Only show toasts for manual saves, not during initialization or auto-saves
      if (!isAutoSave && versionName !== 'Initial version') {
        toast({
          title: "Version saved",
          description: "You'll find it in History."
        });
      }

      return newVersion;
    } catch (error) {
      console.error('❌ Error saving version:', error);
      if (!isAutoSave) {
        toast({
          title: "Couldn't save the version",
          description: "Try again.",
          variant: "destructive"
        });
      }
      return null;
    }
  }, [user, toast]);

  // Auto-save functionality
  const autoSave = useCallback(async (
    projectId: string,
    nodes: Node[],
    edges: Edge[],
    viewport?: Viewport
  ) => {
    if (!autoSaveEnabled || !projectId) return;

    // Check if there's been any actual change. Compare content only, so
    // selection, drag state, and measured sizes don't create empty versions.
    const latestVersion = versions[0];
    if (latestVersion && serializeDocument(latestVersion.nodes, latestVersion.edges) === serializeDocument(nodes, edges)) {
      return; // No changes, skip auto-save
    }

    await saveVersion(projectId, nodes, edges, viewport, undefined, true);
  }, [autoSaveEnabled, versions, saveVersion]);

  // Load specific version
  const loadVersion = useCallback(async (versionId: string) => {
    try {
      const { data, error } = await supabase
        .from('project_versions')
        .select('*')
        .eq('id', versionId)
        .single();

      if (error) throw error;
      
      const transformedVersion: ProjectVersion = {
        id: data.id,
        project_id: data.project_id,
        version_number: data.version_number,
        name: data.name || undefined,
        nodes: (data.nodes as unknown as Node[]) || [],
        edges: (data.edges as unknown as Edge[]) || [],
        viewport: (data.viewport as unknown as Viewport) || undefined,
        is_auto_save: data.is_auto_save,
        created_at: data.created_at
      };
      
      return transformedVersion;
      } catch (error) {
        console.error('Error loading version:', error);
        toast({
          title: "Couldn't load version",
          description: "Try again.",
          variant: "destructive"
        });
        return null;
      }
    }, [toast]);

    // Delete version with a short undo window. The row disappears immediately and
    // the database delete is deferred so a misclick can be undone.
    const deleteVersion = useCallback(async (versionId: string) => {
      const version = versions.find((v) => v.id === versionId);
      if (!version) return;

      versionsMutationRef.current += 1;
      setVersions((prev) => prev.filter((v) => v.id !== versionId));

      let undone = false;
      const commitDelete = setTimeout(async () => {
        if (undone) return;

        try {
          const { error } = await supabase
            .from('project_versions')
            .delete()
            .eq('id', versionId);

          if (error) throw error;
        } catch (error) {
          console.error('Error deleting version:', error);
          // Put the version back so the UI matches the database.
          versionsMutationRef.current += 1;
          setVersions((prev) => {
            if (prev.some((v) => v.id === versionId)) return prev;
            return [...prev, version].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          });
          toast({
            title: "Couldn't delete version",
            description: "The version is still here. Try again.",
            variant: "destructive"
          });
        }
      }, 5500);

      const { dismiss } = toast({
        title: "Version deleted",
        description: `Undo restores "${formatVersionName(version)}".`,
        action: (
          <ToastAction
            altText="Undo delete"
            onClick={() => {
              undone = true;
              clearTimeout(commitDelete);
              versionsMutationRef.current += 1;
              setVersions((prev) => {
                if (prev.some((v) => v.id === versionId)) return prev;
                return [...prev, version].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
              });
              dismiss();
            }}
          >
            Undo
          </ToastAction>
        )
      });
    }, [versions, toast]);

  // Delete a project. Versions are removed by the database cascade.
  const deleteProject = useCallback(async (projectId: string, options?: { silent?: boolean }) => {
    if (!user) return false;

    const remaining = projects.filter(p => p.id !== projectId);
    const wasActive = currentProjectRef.current?.id === projectId;

    try {
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', projectId);

      if (error) throw error;

      setProjects(prev => prev.filter(p => p.id !== projectId));

      if (wasActive) {
        if (remaining.length > 0) {
          await selectProject(remaining[0]);
        } else {
          // Keep the app usable when the last project is deleted. The replacement
          // is a new project, so it opens on the sample structure like any other.
          const replacement = await createProject('Untitled Project');
          if (replacement) {
            const starter = createInitialDocument();
            await saveVersion(replacement.id, starter.nodes, starter.edges, undefined, 'Initial version', false);
          }
        }
      }

      if (!options?.silent) {
        toast({
          title: "Project deleted",
          description: "It cannot be undone."
        });
      }

      return true;
    } catch (error) {
      console.error('Error deleting project:', error);
      toast({
        title: "Couldn't delete the project",
        description: "Try again.",
        variant: "destructive"
      });
      return false;
    }
  }, [user, projects, selectProject, createProject, saveVersion, toast]);

  // Duplicate a project and all of its versions. The copy becomes active.
  const duplicateProject = useCallback(async (
    projectId: string,
    overrides?: { name?: string; description?: string }
  ) => {
    if (!user) return null;

    try {
      let source = projects.find(p => p.id === projectId);
      if (!source) {
        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .eq('id', projectId)
          .eq('user_id', user.id)
          .single();
        if (error) throw error;
        source = data as Project;
      }

      const { data: versionRows, error: versionsError } = await supabase
        .from('project_versions')
        .select('*')
        .eq('project_id', projectId)
        .order('version_number', { ascending: true });

      if (versionsError) throw versionsError;

      const { data: projectData, error: projectError } = await supabase
        .from('projects')
        .insert({
          user_id: user.id,
          name: overrides?.name ?? `${source.name} (copy)`,
          description: overrides?.description ?? source.description ?? null,
        })
        .select()
        .single();

      if (projectError) throw projectError;

      const newProject = projectData as Project;

      if (versionRows && versionRows.length > 0) {
        const copies = versionRows.map(row => ({
          project_id: newProject.id,
          version_number: row.version_number,
          name: row.name,
          nodes: row.nodes,
          edges: row.edges,
          viewport: row.viewport,
          is_auto_save: row.is_auto_save,
          created_at: row.created_at,
        }));

        const { error: copyError } = await supabase
          .from('project_versions')
          .insert(copies);

        if (copyError) {
          // Roll back so a failed copy doesn't leave an empty project behind.
          await supabase.from('projects').delete().eq('id', newProject.id);
          throw copyError;
        }
      } else {
        // Keep the copy usable even when the source has no versions.
        const starter = createInitialDocument();
        const version = await saveVersion(newProject.id, starter.nodes, starter.edges, undefined, 'Initial version', false);
        if (!version) {
          await supabase.from('projects').delete().eq('id', newProject.id);
          throw new Error('Failed to seed an initial version for the duplicate');
        }
      }

      setProjects(prev => [newProject, ...prev]);
      await selectProject(newProject);

      toast({
        title: "Project duplicated",
        description: "The copy opens, marked (copy)."
      });

      return newProject;
    } catch (error) {
      console.error('Error duplicating project:', error);
      toast({
        title: "Couldn't duplicate the project",
        description: "Try again, or check your connection.",
        variant: "destructive"
      });
      return null;
    }
  }, [user, projects, saveVersion, selectProject, toast]);

  const toggleProjectPublic = useCallback(async (projectId: string, isPublic: boolean) => {
    if (!user && !isAnonymous) return;

    try {
      const { data, error } = await supabase
        .from('projects')
        .update({ is_public: isPublic })
        .eq('id', projectId)
        .select('share_token')
        .single();

      if (error) throw error;

      // Update local state, including the share token so the share URL is
      // available immediately after enabling sharing.
      setProjects(prev => prev.map(p =>
        p.id === projectId
          ? { ...p, is_public: isPublic, share_token: data.share_token }
          : p
      ));

      if (currentProjectRef.current?.id === projectId) {
        setCurrentProjectState({ ...currentProjectRef.current, is_public: isPublic, share_token: data.share_token });
      }

      return data.share_token;
    } catch (error) {
      console.error('Error toggling project public status:', error);
      toast({
        title: "Couldn't update sharing",
        description: "Try again, or check your connection.",
        variant: "destructive"
      });
      throw error;
    }
  }, [user, isAnonymous, toast]);

  const getPublicProject = useCallback(async (shareToken: string) => {
    try {
      const { data: project, error: projectError } = await supabase
        .from('projects')
        .select('*')
        .eq('share_token', shareToken)
        .eq('is_public', true)
        .single();

      if (projectError) throw projectError;

      const { data: versions, error: versionsError } = await supabase
        .from('project_versions')
        .select('*')
        .eq('project_id', project.id)
        .order('created_at', { ascending: false });

      if (versionsError) throw versionsError;

      const transformedVersions: ProjectVersion[] = (versions || []).map(row => ({
        id: row.id,
        project_id: row.project_id,
        version_number: row.version_number,
        name: row.name || undefined,
        nodes: (row.nodes as unknown as Node[]) || [],
        edges: (row.edges as unknown as Edge[]) || [],
        viewport: (row.viewport as unknown as Viewport) || undefined,
        is_auto_save: row.is_auto_save,
        created_at: row.created_at
      }));

      return { project, versions: transformedVersions };
    } catch (error) {
      console.error('Error loading public project:', error);
      throw error;
    }
  }, []);

  // Load projects when user changes
  useEffect(() => {
    if (user) {
      loadProjects();
    } else {
      setProjects([]);
      setProjectsLoaded(false);
      setCurrentProjectState(null);
      setVersions([]);
      setVersionsLoading(false);
    }
  }, [user, loadProjects]);

  // Load versions when current project changes
  useEffect(() => {
    if (currentProject) {
      loadVersions(currentProject.id);
    } else {
      setVersions([]);
      setVersionsLoading(false);
    }
  }, [currentProject, loadVersions]);

  // Update ref when currentProject changes
  useEffect(() => {
    currentProjectRef.current = currentProject;
  }, [currentProject]);

  // Remember the active project per user so a refresh or reopen returns to the
  // same project instead of silently falling back to the most recently updated.
  useEffect(() => {
    if (!user || isAnonymous || !currentProject) return;
    localStorage.setItem(activeProjectKey(user.id), currentProject.id);
  }, [user, isAnonymous, currentProject]);

  return {
    // State
    currentProject,
    projects,
    versions,
    loading,
    projectsLoaded,
    versionsLoading,
    autoSaveEnabled,

    // Actions
    setCurrentProject: (project: Project | null) => {
      setCurrentProjectState(project);
    },
    selectProject,
    setAutoSaveEnabled,
    createProject,
    updateProject,
    saveVersion,
    autoSave,
    loadVersion,
    deleteVersion,
    deleteProject,
    duplicateProject,
    loadProjects,
    loadVersions,
    toggleProjectPublic,
    getPublicProject
  };
};