/**
 * Caller identity for the edge functions.
 *
 * `verify_jwt = true` at the gateway only proves a token was signed by this
 * project, and the publishable anon key in the app bundle is such a token. The
 * authoritative answer comes from GoTrue, which knows whether a session still
 * exists. These helpers stay free of Deno and browser globals so they can be
 * unit-tested outside the edge runtime.
 */

/** The bearer token in an Authorization header, or null when it carries none. */
export const bearerToken = (authorization: string | null): string | null => {
	if (!authorization) return null;
	const match = /^Bearer\s+(\S+)$/i.exec(authorization.trim());
	return match ? match[1] : null;
};

/** GoTrue's "who does this token belong to" endpoint for a project URL. */
export const userEndpoint = (supabaseUrl: string): string => `${supabaseUrl.replace(/\/+$/, "")}/auth/v1/user`;

/** What the function needs to know about a caller. */
export interface AdvisorUser {
	id: string;
	/**
	 * True for a Supabase anonymous user: a real session, minted with nothing but
	 * the publishable key and no email to confirm.
	 */
	anonymous: boolean;
}

/** The caller in a GoTrue user payload, or null when the body is not one. */
export const parseUser = (payload: unknown): AdvisorUser | null => {
	if (typeof payload !== "object" || payload === null) return null;
	const { id, is_anonymous } = payload as { id?: unknown; is_anonymous?: unknown };
	if (typeof id !== "string" || id.length === 0) return null;
	return { id, anonymous: is_anonymous === true };
};
