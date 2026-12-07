// @vitest-environment jsdom
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { TEST_ID_PATTERN } from "../core/battery/keys.ts";
import { BASE_SESSION_KEYS } from "../core/battery/schema.ts";
import { fixtureEntries, makeFixtureCore } from "../core/battery/testing.ts";
import { MATRIX } from "./matrix.tsx";
import { TESTS, buildRegistry, reservedIds } from "./registry.ts";
import { SYMMETRY_SPAN } from "./symmetry-span.tsx";
import { FIXTURE, makeFixture } from "./testing.tsx";

describe("registry", () => {
  it("ships matrix and the symmetry span task, and accepts the fixture beside matrix", () => {
    expect(TESTS).toEqual([MATRIX, SYMMETRY_SPAN]);
    expect(TEST_ID_PATTERN.test(SYMMETRY_SPAN.core.id)).toBe(true);
    expect(reservedIds().has(SYMMETRY_SPAN.core.id)).toBe(false);
    expect(Object.keys(SYMMETRY_SPAN.routes).every((path) => path.startsWith(`/${SYMMETRY_SPAN.core.id}/`))).toBe(true);
    expect(buildRegistry([MATRIX, FIXTURE])).toEqual([MATRIX, FIXTURE]);
  });

  it("reserves the frame and matrix path segments and the static directories", () => {
    expect([...reservedIds()].sort()).toEqual(
      ["about", "assets", "complete", "data", "practice", "privacy", "result", "sources", "start", "test"].sort(),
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
    ["completePath", { completePath: "/fixture/done" }],
    ["resultPath", { resultPath: "/fixture/results" }],
    ["consentPaths", { consentPaths: ["/fixture/practice", "/test"] }],
    ["finishedPaths", { finishedPaths: ["/fixture/complete", "/fixture/result/details"] }],
  ] as const)("rejects %s naming a path that is not the test's route", (role, change) => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() => buildRegistry([MATRIX, { ...fixture, roles: { ...fixture.roles, ...change } }])).toThrow(
      new RegExp(`${role} names .* not its route`),
    );
  });

  it.each([
    ["testPath outside consentPaths", { consentPaths: ["/fixture/practice"] }, /consentPaths omit testPath/],
    ["completePath outside finishedPaths", { finishedPaths: ["/fixture/result"] }, /finishedPaths omit completePath/],
    ["resultPath outside finishedPaths", { finishedPaths: ["/fixture/complete"] }, /finishedPaths omit resultPath/],
  ] as const)("rejects roles that do not fit together: %s", (_case, change, error) => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() => buildRegistry([MATRIX, { ...fixture, roles: { ...fixture.roles, ...change } }])).toThrow(error);
  });

  it("rejects a route that no role names", () => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() =>
      buildRegistry([MATRIX, { ...fixture, routes: { ...fixture.routes, "/fixture/extra": () => null } }]),
    ).toThrow(/route \/fixture\/extra has no role/);
  });

  it("rejects a route outside the test's own path", () => {
    const fixture = makeFixture(makeFixtureCore());
    expect(() => buildRegistry([MATRIX, { ...fixture, routes: { ...fixture.routes, "/other": () => null } }])).toThrow(
      /outside/,
    );
  });
});
