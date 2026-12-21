import type { TestRoles } from "../battery/context.ts";
import type { BaseSession } from "../core/battery/types.ts";
import type { Session } from "../core/session/engine.ts";

/** The matrix test's legacy addresses (no `/matrix/` prefix). */
export const MATRIX_PATHS = {
  start: "/start",
  startShort: "/start/short",
  practice: "/practice",
  test: "/test",
  result: "/result",
  details: "/result/details",
} as const;

/** The matrix test's addresses it no longer serves, and where each goes. */
export const MATRIX_RETIRED_PATHS: Readonly<Record<string, string>> = {
  "/complete": MATRIX_PATHS.result,
};

/** The matrix test's paths by role. */
export const MATRIX_ROLES: TestRoles<Session> = {
  startPaths: [MATRIX_PATHS.start, MATRIX_PATHS.startShort],
  shortStartPath: MATRIX_PATHS.startShort,
  testPath: MATRIX_PATHS.test,
  resultPath: MATRIX_PATHS.result,
  consentPaths: [MATRIX_PATHS.practice, MATRIX_PATHS.test],
  finishedPaths: [MATRIX_PATHS.result, MATRIX_PATHS.details],
  // A short form continued (in this tab or another) goes on in the test.
  continuing: (session) => session.extended,
};

/**
 * Where to send the user instead of `path` of a test with these roles, or
 * null when the path may be shown with the test's session.
 */
export function roleRedirect<S extends BaseSession>(roles: TestRoles<S>, path: string, session: S | null): string | null {
  if (roles.consentPaths.includes(path)) {
    if (session?.consent !== true) return roles.startPaths[0] ?? "/";
    if (path === roles.testPath && session.status === "finished") return roles.resultPath;
    return null;
  }
  if (roles.finishedPaths.includes(path)) {
    if (session?.status === "finished") return null;
    return session?.status === "in-progress" && roles.continuing?.(session) === true ? roles.testPath : "/";
  }
  return null;
}

/**
 * The frame's guard of a test's path. One unfinished test at a time, enforced
 * only on starting: a start path goes to `/` while another test is in
 * progress and this one is not. Every other path follows the test's own
 * roles, whatever the other tests' state.
 */
export function testRedirect<S extends BaseSession>(
  roles: TestRoles<S>,
  path: string,
  session: S | null,
  otherInProgress: boolean,
): string | null {
  if (roles.startPaths.includes(path) && otherInProgress && session?.status !== "in-progress") return "/";
  return roleRedirect(roles, path, session);
}

/**
 * Where to send the user instead of a matrix `path`, or null when the path
 * may be shown with this session (no other test in progress).
 */
export function guardRedirect(path: string, session: Session | null): string | null {
  return roleRedirect(MATRIX_ROLES, path, session);
}
