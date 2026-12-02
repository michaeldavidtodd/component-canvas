// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { useProjectPersistence } from "./useProjectPersistence";

/**
 * Regression tests for the personal project list leaking other accounts'
 * projects.
 *
 * The database policy "Public projects are viewable by everyone" makes every
 * public project readable by any signed-in account. The queries behind the
 * personal project state therefore carry an explicit `.eq("user_id", …)`
 * filter; these tests simulate the database faithfully — applying whatever
 * filters the query records — so removing that filter fails them.
 */

interface FakeRow {
	table: string;
	id: string;
	user_id: string;
	name: string;
	is_public?: boolean;
	updated_at?: string;
	[key: string]: unknown;
}

const fake = vi.hoisted(() => ({
	rows: [] as FakeRow[],
	calls: [] as Array<{ table: string; method: string; args: unknown[] }>,
}));

vi.mock("@/integrations/supabase/client", () => ({
	supabase: {
		from: (table: string) => {
			const filters: Array<[string, unknown]> = [];

			const matches = () =>
				fake.rows
					.filter((row) => row.table === table)
					.filter((row) => filters.every(([field, value]) => row[field] === value))
					.sort((a, b) => String(b.updated_at ?? "").localeCompare(String(a.updated_at ?? "")));

			const builder: Record<string, unknown> = {
				select: () => {
					fake.calls.push({ table, method: "select", args: [] });
					return builder;
				},
				eq: (field: string, value: unknown) => {
					fake.calls.push({ table, method: "eq", args: [field, value] });
					filters.push([field, value]);
					return builder;
				},
				order: () => builder,
				in: () => builder,
				insert: () => builder,
				update: () => builder,
				delete: () => builder,
				single: () => {
					fake.calls.push({ table, method: "single", args: [] });
					const rows = matches();
					return Promise.resolve({
						data: rows[0] ?? null,
						error: rows.length ? null : { message: "Row not found" },
					});
				},
				then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
					Promise.resolve({ data: matches(), error: null }).then(resolve, reject),
			};

			return builder;
		},
	},
}));

vi.mock("@/hooks/useAuth", () => {
	const user = { id: "user-1" };
	return {
		useAuth: () => ({ user, isAnonymous: false, loading: false }),
	};
});

vi.mock("@/hooks/use-toast", () => {
	const toast = vi.fn();
	return {
		useToast: () => ({ toast }),
	};
});

const foreignPublicProject: FakeRow = {
	table: "projects",
	id: "foreign-project",
	user_id: "user-2",
	name: "Someone else's library",
	is_public: true,
	updated_at: "2025-01-01T00:00:00.000Z",
};

const ownProject: FakeRow = {
	table: "projects",
	id: "own-project",
	user_id: "user-1",
	name: "My library",
	is_public: false,
	updated_at: "2025-06-01T00:00:00.000Z",
};

beforeEach(() => {
	fake.rows = [];
	fake.calls = [];
});

afterEach(() => {
	cleanup();
});

describe("loadProjects", () => {
	it("filters the projects query to the signed-in user", async () => {
		fake.rows = [foreignPublicProject, ownProject];

		const { result } = renderHook(() => useProjectPersistence());

		await waitFor(() => expect(result.current.projectsLoaded).toBe(true));

		expect(fake.calls).toContainEqual({ table: "projects", method: "eq", args: ["user_id", "user-1"] });
	});

	it("does not load another account's public project into the personal list", async () => {
		fake.rows = [foreignPublicProject, ownProject];

		const { result } = renderHook(() => useProjectPersistence());

		await waitFor(() => expect(result.current.projectsLoaded).toBe(true));

		expect(result.current.projects.map((project) => project.id)).toEqual(["own-project"]);
	});

	it("starts a brand-new account with an empty project list", async () => {
		// The reported bug: a new account saw someone else's shared project and
		// opened it instead of the sample structure.
		fake.rows = [foreignPublicProject];

		const { result } = renderHook(() => useProjectPersistence());

		await waitFor(() => expect(result.current.projectsLoaded).toBe(true));

		expect(result.current.projects).toEqual([]);
	});
});

describe("selectProject", () => {
	it("refuses to open another account's project by id", async () => {
		fake.rows = [foreignPublicProject];

		const { result } = renderHook(() => useProjectPersistence());

		await waitFor(() => expect(result.current.projectsLoaded).toBe(true));

		const opened = await result.current.selectProject("foreign-project");

		expect(opened).toBeNull();
		expect(result.current.currentProject).toBeNull();
		expect(fake.calls).toContainEqual({ table: "projects", method: "eq", args: ["id", "foreign-project"] });
		expect(fake.calls).toContainEqual({ table: "projects", method: "eq", args: ["user_id", "user-1"] });
	});
});
