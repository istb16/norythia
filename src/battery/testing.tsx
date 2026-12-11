import {
  FIXTURE_CORE,
  answerFixture,
  startFixture,
  type FixtureData,
  type FixtureForm,
  type FixtureSession,
} from "../core/battery/testing.ts";
import type { TestCore } from "../core/battery/types.ts";
import { Link, navigate } from "../router/router.tsx";
import { useTestState } from "../screens/AppState.tsx";
import type { AnyTestDefinition, TestDefinition, TestScreens } from "./context.ts";
import { MATRIX } from "./matrix.tsx";
import { buildRegistry } from "./registry.ts";

/** The fixture test's name; fixtures add no catalog keys. */
export const FIXTURE_NAME = "Fixture test";

function makeScreens(core: TestCore<FixtureSession, FixtureData>) {
  function Start({ form }: { readonly form: FixtureForm }) {
    const { beginSession } = useTestState(core);
    return (
      <>
        <h1>Fixture start {form}</h1>
        <button
          type="button"
          onClick={() => {
            beginSession(startFixture(41, form, Date.now()));
            navigate(`/${core.id}/test`);
          }}
        >
          Begin fixture
        </button>
      </>
    );
  }
  function Practice() {
    return <h1>Fixture practice</h1>;
  }
  function Test() {
    const { session, commitSession } = useTestState(core);
    return (
      <>
        <h1>Fixture step {session?.step ?? "none"}</h1>
        <button
          type="button"
          onClick={() => {
            if (!session) return;
            const next = answerFixture(session, 1);
            if (commitSession(next) !== "stale" && next.status === "finished") navigate(`/${core.id}/complete`);
          }}
        >
          Answer fixture
        </button>
      </>
    );
  }
  function Complete() {
    return <h1>Fixture complete</h1>;
  }
  function Result() {
    const { session } = useTestState(core);
    return <h1>Fixture result {session?.answers.length ?? 0}</h1>;
  }
  return { Start, Practice, Test, Complete, Result };
}

/** The fixture test's definition, for a fixture core (by default `FIXTURE_CORE`). */
export function makeFixture(core: TestCore<FixtureSession, FixtureData> = FIXTURE_CORE): TestDefinition<FixtureSession, FixtureData> {
  const { Start, Practice, Test, Complete, Result } = makeScreens(core);
  const base = `/${core.id}`;
  function TopEntry({ idPrefix }: { readonly idPrefix: string }) {
    return (
      <div>
        <Link to={`${base}/start`} aria-describedby={`${idPrefix}-form-standard`}>
          Start fixture
        </Link>
        <p id={`${idPrefix}-form-standard`}>Fixture standard form</p>
        <Link to={`${base}/start/sprint`} aria-describedby={`${idPrefix}-form-sprint`}>
          Start fixture sprint
        </Link>
        <p id={`${idPrefix}-form-sprint`}>Fixture sprint form</p>
      </div>
    );
  }
  const screens: TestScreens = {
    [`${base}/start`]: () => <Start form="standard" />,
    [`${base}/start/sprint`]: () => <Start form="sprint" />,
    [`${base}/practice`]: Practice,
    [`${base}/test`]: Test,
    [`${base}/complete`]: Complete,
    [`${base}/result`]: Result,
  };
  return {
    core,
    name: () => FIXTURE_NAME,
    paths: Object.keys(screens),
    // Resolved at once; `preloadScreens` makes it synchronous for a render.
    loadScreens: () => Promise.resolve(screens),
    roles: {
      startPaths: [`${base}/start`, `${base}/start/sprint`],
      testPath: `${base}/test`,
      completePath: `${base}/complete`,
      resultPath: `${base}/result`,
      consentPaths: [`${base}/practice`, `${base}/test`],
      finishedPaths: [`${base}/complete`, `${base}/result`],
    },
    TopEntry,
  };
}

export const FIXTURE = makeFixture();

/** Matrix and the fixture test. */
export const TWO_TESTS: readonly AnyTestDefinition[] = buildRegistry([MATRIX, FIXTURE]);
