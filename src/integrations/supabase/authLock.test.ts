import { afterEach, describe, expect, it, vi } from "vitest";

import { authLock } from "@/integrations/supabase/authLock";

/** One lock per name, granted in request order, like the browser's LockManager. */
const fakeLockManager = () => {
        const tails = new Map<string, Promise<unknown>>();
        const request = vi.fn(
                async (name: string, _options: unknown, operation: (lock: unknown) => Promise<unknown>) => {
                        const previous = tails.get(name) ?? Promise.resolve();
                        const run = previous.then(() => operation({ name, mode: "exclusive" }));
                        tails.set(
                                name,
                                run.catch(() => {}),
                        );
                        return run;
                },
        );
        return { request };
};

const delayed = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const useLockManager = (request: unknown) => {
        vi.stubGlobal("navigator", { locks: { request } });
};

const useNoLockManager = () => {
        vi.stubGlobal("navigator", {});
};

afterEach(() => {
        vi.unstubAllGlobals();
});

describe("authLock", () => {
        it("runs competing operations one at a time, in request order", async () => {
                const { request } = fakeLockManager();
                useLockManager(request);

                const order: string[] = [];
                const track = (label: string) => async () => {
                        order.push(`${label}:start`);
                        await delayed(1);
                        order.push(`${label}:end`);
                        return label;
                };

                const results = await Promise.all([
                        authLock("auth", -1, track("first")),
                        authLock("auth", -1, track("second")),
                ]);

                expect(results).toEqual(["first", "second"]);
                expect(order).toEqual(["first:start", "first:end", "second:start", "second:end"]);
        });

        it("keeps separate names independent", async () => {
                const { request } = fakeLockManager();
                useLockManager(request);

                const order: string[] = [];
                await Promise.all([
                        authLock("auth", -1, async () => {
                                order.push("auth:start");
                                await delayed(2);
                                order.push("auth:end");
                        }),
                        authLock("other", -1, async () => {
                                order.push("other:start");
                                await delayed(1);
                                order.push("other:end");
                        }),
                ]);

                expect(order).toEqual(["auth:start", "other:start", "other:end", "auth:end"]);
        });

        it("waits for a busy lock instead of failing fast", async () => {
                const { request } = fakeLockManager();
                useLockManager(request);

                // The refresh tick passes 0 to mean "only if it is free right now".
                // Failing there is what logs the LockManager error, so we wait instead.
                const busy = authLock("auth", -1, async () => {
                        await delayed(1);
                        return "first";
                });
                const tick = authLock("auth", 0, async () => "tick");

                await expect(Promise.all([busy, tick])).resolves.toEqual(["first", "tick"]);
                expect(request.mock.calls.map(([, options]) => options)).toEqual([
                        { mode: "exclusive" },
                        { mode: "exclusive" },
                ]);
        });

        it("passes the operation's result and error through", async () => {
                const { request } = fakeLockManager();
                useLockManager(request);

                await expect(authLock("auth", -1, async () => "session")).resolves.toBe("session");

                const failure = new Error("locked out");
                await expect(
                        authLock("auth", -1, async () => {
                                throw failure;
                        }),
                ).rejects.toBe(failure);
        });

        it("runs unserialized when the webview has no LockManager", async () => {
                useNoLockManager();

                await expect(authLock("auth", 0, async () => "ran")).resolves.toBe("ran");
        });
});
