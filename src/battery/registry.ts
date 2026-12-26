import { TEST_ID_PATTERN } from "../core/battery/keys.ts";
import { CONTRIBUTE_EXTRA_PATH, CONTRIBUTE_PATH } from "../core/battery/run.ts";
import { historySchemaOf, sessionSchemaOf } from "../core/battery/schema.ts";
import type { AnyTestDefinition } from "./context.ts";
import { MATRIX } from "./matrix.tsx";
import { MENTAL_ROTATION } from "./mental-rotation.tsx";
import { SYMBOL_CODING } from "./symbol-coding.tsx";
import { SYMMETRY_SPAN } from "./symmetry-span.tsx";
import { VOCABULARY } from "./vocabulary.tsx";

/** Paths the frame owns; never guarded. */
const FRAME_PATHS = ["/", "/about", "/sources", "/privacy", "/battery", "/simple", "/combined", "/guide", "/tasks", CONTRIBUTE_PATH, CONTRIBUTE_EXTRA_PATH] as const;

/** Static directories of the site that a test id must not shadow. */
const STATIC_DIRECTORIES = ["data", "assets"] as const;

function firstSegment(path: string): string {
  return path.split("/")[1] ?? "";
}

/**
 * Ids a test may not take: the first path segment of every frame route and
 * every matrix route and retired address, and the static directories.
 */
export function reservedIds(): ReadonlySet<string> {
  return new Set(
    [...FRAME_PATHS, ...MATRIX.paths, ...Object.keys(MATRIX.retiredPaths ?? {})]
      .map(firstSegment)
      .filter((s) => s !== "")
      .concat(STATIC_DIRECTORIES),
  );
}

/** True when `path` is the test's own path or below it (matrix keeps its legacy addresses). */
function ownsAddress(test: AnyTestDefinition, path: string): boolean {
  const { id } = test.core;
  return test.core === MATRIX.core || path === `/${id}` || path.startsWith(`/${id}/`);
}

/**
 * Validates the definitions and returns them in order. Throws on a malformed,
 * reserved or duplicate id, on session entries that omit or replace a base
 * field, on a route outside the test's own path (matrix excepted), on a
 * route two tests claim, on roles that name no start path or a path that is
 * not a route of the test, and on a retired address that is also a route, is
 * outside the test's own path (matrix excepted), is claimed twice, is inside another test's
 * path (matrix included) or redirects to a path that is not a route of the test. It reads `paths` only
 * and never calls `loadScreens`, so no test's screens load at startup.
 */
export function buildRegistry(tests: readonly AnyTestDefinition[]): readonly AnyTestDefinition[] {
  const reserved = reservedIds();
  const ids = new Set<string>();
  const paths = new Set<string>(FRAME_PATHS);
  for (const test of tests) {
    const { id } = test.core;
    if (!TEST_ID_PATTERN.test(id)) throw new Error(`test id "${id}" is malformed`);
    if (reserved.has(id)) throw new Error(`test id "${id}" is reserved`);
    if (ids.has(id)) throw new Error(`test id "${id}" is registered twice`);
    ids.add(id);
    sessionSchemaOf(test.core);
    historySchemaOf(test.core);
    if (new Set(test.paths).size !== test.paths.length) throw new Error(`test "${id}": a path is listed twice`);
    for (const path of test.paths) {
      if (!ownsAddress(test, path)) throw new Error(`test "${id}": route ${path} is outside /${id}`);
      if (paths.has(path)) throw new Error(`route ${path} is claimed twice`);
      paths.add(path);
    }
    checkRoles(test);
  }
  // After every route is known, so a retired address cannot shadow a later test's route either.
  for (const test of tests) checkRetired(test, paths, ids);
  return tests;
}

/** A retired address only redirects: it must not be a route, and it must lead to one of the test's own. */
function checkRetired(test: AnyTestDefinition, claimed: Set<string>, ids: ReadonlySet<string>): void {
  const { id } = test.core;
  for (const [path, target] of Object.entries(test.retiredPaths ?? {})) {
    if (test.paths.includes(path)) throw new Error(`test "${id}": retired path ${path} is also its route`);
    if (!ownsAddress(test, path)) throw new Error(`test "${id}": retired path ${path} is outside /${id}`);
    if (claimed.has(path)) throw new Error(`retired path ${path} is claimed twice`);
    claimed.add(path);
    // Matrix keeps legacy addresses outside /<id>, but they must not sit inside another test's namespace.
    const segment = firstSegment(path);
    if (segment !== id && ids.has(segment)) throw new Error(`test "${id}": retired path ${path} is inside /${segment}`);
    if (!test.paths.includes(target)) throw new Error(`test "${id}": retired path ${path} goes to ${target}, which is not its route`);
  }
}

/**
 * Every path a role names must be one of the test's own routes, and a test
 * must have a start path: the guard only knows a path by its role, so a typo
 * would silently leave that path unguarded.
 */
function checkRoles(test: AnyTestDefinition): void {
  const { id } = test.core;
  const { roles } = test;
  if (roles.startPaths.length === 0) throw new Error(`test "${id}": roles name no start path`);
  const named: [string, readonly string[]][] = [
    ["startPaths", roles.startPaths],
    ["testPath", [roles.testPath]],
    ["resultPath", [roles.resultPath]],
    ["consentPaths", roles.consentPaths],
    ["finishedPaths", roles.finishedPaths],
  ];
  for (const [role, rolePaths] of named) {
    for (const path of rolePaths) {
      if (!test.paths.includes(path)) throw new Error(`test "${id}": ${role} names ${path}, which is not its route`);
    }
  }
  // The roles must fit together: the test screen needs consent, the result screen a finished
  // session, and every route must have a guard role.
  if (!roles.consentPaths.includes(roles.testPath)) throw new Error(`test "${id}": consentPaths omit testPath`);
  if (!roles.finishedPaths.includes(roles.resultPath)) throw new Error(`test "${id}": finishedPaths omit resultPath`);
  for (const path of test.paths) {
    if (!roles.startPaths.includes(path) && !roles.consentPaths.includes(path) && !roles.finishedPaths.includes(path)) {
      throw new Error(`test "${id}": route ${path} has no role`);
    }
  }
}

/** The registered tests. */
export const TESTS: readonly AnyTestDefinition[] = buildRegistry([MATRIX, SYMMETRY_SPAN, MENTAL_ROTATION, SYMBOL_CODING, VOCABULARY]);
