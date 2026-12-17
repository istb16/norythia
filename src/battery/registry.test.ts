// @vitest-environment jsdom
import * as v from "valibot";
import { describe, expect, it, vi } from "vitest";
import { TEST_ID_PATTERN } from "../core/battery/keys.ts";
import { BASE_SESSION_KEYS } from "../core/battery/schema.ts";
import { fixtureEntries, makeFixtureCore } from "../core/battery/testing.ts";
import { MATRIX } from "./matrix.tsx";
import { MENTAL_ROTATION } from "./mental-rotation.tsx";
import { TESTS, buildRegistry, reservedIds } from "./registry.ts";
import { SYMBOL_CODING } from "./symbol-coding.tsx";
import { SYMMETRY_SPAN } from "./symmetry-span.tsx";
import { VOCABULARY } from "./vocabulary.tsx";
import { FIXTURE, makeFixture } from "./testing.tsx";

describe("registry", () => {
  it("ships matrix, the symmetry span, mental rotation, symbol coding and vocabulary tasks, and accepts the fixture beside matrix", () => {
    expect(TESTS).toEqual([MATRIX, SYMMETRY_SPAN, MENTAL_ROTATION, SYMBOL_CODING, VOCABULARY]);
    for (const test of [SYMMETRY_SPAN, MENTAL_ROTATION, SYMBOL_CODING, VOCABULARY]) {
      expect(TEST_ID_PATTERN.test(test.core.id)).toBe(true);
      expect(reservedIds().has(test.core.id)).toBe(false);
      expect(test.paths.every((path) => path.startsWith(`/${test.core.id}/`))).toBe(true);
    }
    expect(MENTAL_ROTATION.core.id).toBe("mental-rotation");
    expect([...MENTAL_ROTATION.paths].sort()).toEqual(
      ["/mental-rotation/practice", "/mental-rotation/result", "/mental-rotation/result/details", "/mental-rotation/start", "/mental-rotation/start/short", "/mental-rotation/test"].sort(),
    );
    expect(SYMBOL_CODING.core.id).toBe("symbol-coding");
    expect([...SYMBOL_CODING.paths].sort()).toEqual(
      ["/symbol-coding/practice", "/symbol-coding/result", "/symbol-coding/result/details", "/symbol-coding/start", "/symbol-coding/test"].sort(),
    );
    expect(VOCABULARY.core.id).toBe("vocabulary");
    expect([...VOCABULARY.paths].sort()).toEqual(
      ["/vocabulary/practice", "/vocabulary/result", "/vocabulary/result/details", "/vocabulary/start", "/vocabulary/start/short", "/vocabulary/test"].sort(),
    );
    expect(buildRegistry([MATRIX, FIXTURE])).toEqual([MATRIX, FIXTURE]);
  });

  it("retires the complete screen of every test registered before #20: each old address leads to the result and is not a route", () => {
    // The vocabulary task came after the complete screen was retired, so it has no old address.
    expect(VOCABULARY.retiredPaths).toBeUndefined();
    for (const test of TESTS.filter((t) => t !== VOCABULARY)) {
      const base = test === MATRIX ? "" : `/${test.core.id}`;
      expect(test.retiredPaths, test.core.id).toEqual({ [`${base}/complete`]: test.roles.resultPath });
      expect(test.paths, test.core.id).not.toContain(`${base}/complete`);
    }
  });

  it("every shipped test gives its summary and its time for the run of the tests (#18)", async () => {
    for (const test of TESTS) {
      expect(typeof test.runMinutes, test.core.id).toBe("function");
      expect(typeof (await test.loadSummary?.()), test.core.id).toBe("function");
    }
  });

  it("reserves the frame and matrix path segments and the static directories", () => {
    expect([...reservedIds()].sort()).toEqual(
      ["about", "assets", "battery", "combined", "complete", "data", "guide", "practice", "privacy", "result", "sources", "start", "tasks", "test"].sort(),
    );
  });

  it.each([...reservedIds()])("rejects the reserved id %s", (id) => {
    expect(() => buildRegistry([MATRIX, makeFixture(makeFixtureCore({ id }))])).toThrow(/reserved/);
  });

  it("rejects a duplicate id", () => {
    expect(() => buildRegistry([MATRIX, FIXTURE, makeFixture(makeFixtureCore())])).toThrow(/twice/);
  });

  it.each(["Fixture", "1fixture", "fix_ture", "", "-fixture", "a".repeat(33)])("rejects the malformed id %j", (id) => {
    expect(() => buildRegistry([MATRIX, makeFixture(makeFixtureCore({ id }))])).toThrow(/malformed/);
  });

  it("accepts an id of 32 characters", () => {
    const id = "a".repeat(32);
    expect(() => buildRegistry([MATRIX, makeFixture(makeFixtureCore({ id }))])).not.toThrow();
  });

  it.each(BASE_SESSION_KEYS)("rejects session entries that replace the base field %s", (key) => {
    const core = makeFixtureCore({ sessionEntries: (base) => ({ ...fixtureEntries(base), [key]: v.unknown() }) });
    expect(() => buildRegistry([MATRIX, makeFixture(core)])).toThrow(/replace/);
  });

  it.each(BASE_SESSION_KEYS)("rejects session entries that omit the base field %s", (key) => {
    const core = makeFixtureCore({
      sessionEntries: (base) => {
        const entries = { ...fixtureEntries(base) };
        delete entries[key];
        return entries;
      },
    });
    expect(() => buildRegistry([MATRIX, makeFixture(core)])).toThrow(/omit/);
  });

  it("rejects roles with no start path", () => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() => buildRegistry([MATRIX, { ...fixture, roles: { ...fixture.roles, startPaths: [] } }])).toThrow(
      /no start path/,
    );
  });

  it.each([
    ["startPaths", { startPaths: ["/fixture/start", "/fixture/strat/sprint"] }],
    ["testPath", { testPath: "/fixture/tset" }],
    ["resultPath", { resultPath: "/fixture/results" }],
    ["consentPaths", { consentPaths: ["/fixture/practice", "/test"] }],
    ["finishedPaths", { finishedPaths: ["/fixture/result", "/fixture/result/details"] }],
  ] as const)("rejects %s naming a path that is not the test's route", (role, change) => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() => buildRegistry([MATRIX, { ...fixture, roles: { ...fixture.roles, ...change } }])).toThrow(
      new RegExp(`${role} names .* not its route`),
    );
  });

  it.each([
    ["testPath outside consentPaths", { consentPaths: ["/fixture/practice"] }, /consentPaths omit testPath/],
    ["resultPath outside finishedPaths", { finishedPaths: [] }, /finishedPaths omit resultPath/],
  ] as const)("rejects roles that do not fit together: %s", (_case, change, error) => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() => buildRegistry([MATRIX, { ...fixture, roles: { ...fixture.roles, ...change } }])).toThrow(error);
  });

  it("rejects a route that no role names", () => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() =>
      buildRegistry([MATRIX, { ...fixture, paths: [...fixture.paths, "/fixture/extra"] }]),
    ).toThrow(/route \/fixture\/extra has no role/);
  });

  it("rejects a path listed twice", () => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() => buildRegistry([MATRIX, { ...fixture, paths: [...fixture.paths, "/fixture/test"] }])).toThrow(/listed twice/);
  });

  it("calls no screens loader while building the registry", () => {
    const fixture = makeFixture(makeFixtureCore());
    const loadScreens = vi.fn(fixture.loadScreens);
    const matrixLoader = vi.spyOn(MATRIX, "loadScreens");
    try {
      buildRegistry([MATRIX, { ...fixture, loadScreens }]);
      reservedIds();
      expect(loadScreens).not.toHaveBeenCalled();
      expect(matrixLoader).not.toHaveBeenCalled();
    } finally {
      matrixLoader.mockRestore();
    }
  });

  it.each(TESTS.map((test) => [test.core.id, test] as const))("loads screens for exactly the paths of %s", async (_id, test) => {
    const screens = await test.loadScreens();
    expect(Object.keys(screens).sort()).toEqual([...test.paths].sort());
    for (const screen of Object.values(screens)) expect(typeof screen).toBe("function");
  });

  it.each([
    ["is also a route", { "/fixture/test": "/fixture/result" }, /retired path \/fixture\/test is also its route/],
    ["is outside the test's own path", { "/done": "/fixture/result" }, /retired path \/done is outside \/fixture/],
    ["equals a frame path", { "/about": "/fixture/result" }, /retired path \/about is outside \/fixture/],
    ["is matrix's route", { "/result": "/fixture/result" }, /retired path \/result is outside \/fixture/],
    ["shares only the prefix of the test's path", { "/fixture-x/complete": "/fixture/result" }, /retired path \/fixture-x\/complete is outside \/fixture/],
    ["goes to a path that is not the test's route", { "/fixture/complete": "/fixture/results" }, /goes to \/fixture\/results, which is not its route/],
    ["goes to a frame path", { "/fixture/complete": "/" }, /goes to \/, which is not its route/],
  ] as const)("rejects a retired path that %s", (_case, retiredPaths, error) => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() => buildRegistry([MATRIX, { ...fixture, retiredPaths }])).toThrow(error);
  });

  it("accepts a retired path that is the test's own path", () => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() => buildRegistry([MATRIX, { ...fixture, retiredPaths: { "/fixture": "/fixture/result" } }])).not.toThrow();
  });

  it("rejects a matrix retired path inside another test's path", () => {
    expect(() => buildRegistry([{ ...MATRIX, retiredPaths: { "/fixture/old": "/result" } }, FIXTURE])).toThrow(
      /test "matrix": retired path \/fixture\/old is inside \/fixture/,
    );
    expect(() => buildRegistry([{ ...MATRIX, retiredPaths: { "/fixture": "/result" } }, FIXTURE])).toThrow(
      /retired path \/fixture is inside \/fixture/,
    );
    // Only the first segment counts: a longer name is not the test's namespace.
    expect(() => buildRegistry([{ ...MATRIX, retiredPaths: { "/fixture-x/old": "/result" } }, FIXTURE])).not.toThrow();
  });

  it("rejects a matrix retired path that equals a frame path or another test's route", () => {
    expect(() => buildRegistry([{ ...MATRIX, retiredPaths: { "/about": "/result" } }])).toThrow(/retired path \/about is claimed twice/);
    expect(() => buildRegistry([{ ...MATRIX, retiredPaths: { "/fixture/test": "/result" } }, FIXTURE])).toThrow(
      /retired path \/fixture\/test is claimed twice/,
    );
  });

  it("rejects a retired path claimed twice", () => {
    const other = makeFixture(makeFixtureCore({ id: "other" }));
    expect(() =>
      buildRegistry([MATRIX, FIXTURE, { ...other, retiredPaths: { ...other.retiredPaths, "/other/old": "/other/result" } }]),
    ).not.toThrow();
    // Each test may only retire addresses under its own id, so two tests can only collide through matrix.
    expect(() => buildRegistry([MATRIX, { ...FIXTURE, retiredPaths: { "/about": "/fixture/result" } }])).toThrow(
      /retired path \/about is outside \/fixture/,
    );
    expect(() => buildRegistry([{ ...MATRIX, retiredPaths: { "/about": "/result" } }, FIXTURE])).toThrow(
      /retired path \/about is claimed twice/,
    );
  });

  it("keeps the retired matrix address reserved as an id", () => {
    expect(MATRIX.paths).not.toContain("/complete");
    expect(reservedIds().has("complete")).toBe(true);
  });

  it("rejects a route outside the test's own path", () => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() => buildRegistry([MATRIX, { ...fixture, paths: [...fixture.paths, "/other"] }])).toThrow(
      /outside/,
    );
  });
});
