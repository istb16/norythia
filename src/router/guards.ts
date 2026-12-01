import type { Session } from "../core/session/engine.ts";

/** Paths that need the consent given on `/start` (which creates the session). */
const CONSENT_PATHS: ReadonlySet<string> = new Set(["/practice", "/test"]);

/** Paths that need a finished session. */
const FINISHED_PATHS: ReadonlySet<string> = new Set(["/complete", "/result", "/result/details"]);

/**
 * Where to send the user instead of `path`, or null when the path may be
 * shown with this session.
 */
export function guardRedirect(path: string, session: Session | null): string | null {
  if (CONSENT_PATHS.has(path)) {
    if (session?.consent !== true) return "/start";
    if (path === "/test" && session.status === "finished") return "/complete";
    return null;
  }
  if (FINISHED_PATHS.has(path)) {
    if (session?.status === "finished") return null;
    // A short form continued (in this tab or another) goes on in the test.
    return session?.status === "in-progress" && session.extended ? "/test" : "/";
  }
  return null;
}
