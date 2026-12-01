/**
 * Where the app remembers the last project a given account had open.
 *
 * Kept in one place because three paths touch it: the loader that restores the
 * last project, the writer that records it, and account deletion, which clears
 * it — a deleted account should not leave its project id on the device.
 */
export const activeProjectKey = (userId: string): string => `component-canvas:active-project:${userId}`;
