import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import * as v from "valibot";
import itemsJson from "../../public/data/items.v1.json";
import manifestJson from "../../public/data/manifest.json";
import modelJson from "../../public/data/model.v1.json";
import practiceJson from "../../public/data/practice.v1.json";
import type { LoadedData } from "../core/data/load.ts";
import { ItemsFileSchema, ManifestSchema, ModelSchema, PracticeFileSchema } from "../core/data/schemas.ts";
import { scaleFileFixture } from "../core/norms/testing.ts";
import { answer, isFinished, startSession, type Session, type SessionMode } from "../core/session/engine.ts";
import { SESSION_KEY, saveSession } from "../core/session/storage.ts";
import { I18nProvider, type Locale } from "../i18n/index.ts";
import { RouterProvider } from "../router/router.tsx";
import { AppStateProvider } from "./AppState.tsx";

/**
 * The shipped items, practice items, model and manifest, validated as the
 * loader would, with the fixture scale (`scaleFileFixture`) in place of the
 * committed `scale.v1.json`. Screen tests check behaviour against known
 * numbers; the committed scale is checked in `shipped-scale.test.tsx`.
 */
export function shippedData(): LoadedData {
  const manifest = v.parse(ManifestSchema, manifestJson);
  return {
    manifest,
    items: v.parse(ItemsFileSchema, itemsJson),
    practice: v.parse(PracticeFileSchema, practiceJson),
    model: v.parse(ModelSchema, modelJson),
    scale: scaleFileFixture(manifest.dataVersion),
  };
}

/** A new in-progress session, saved to storage. */
export function savedSession(data: LoadedData, seed = 12345, mode: SessionMode = "standard"): Session {
  const session = startSession(data, seed, Date.now(), mode);
  saveSession(session, Date.now());
  return session;
}

/** A session answered to the end (always the first display position), saved to storage. */
export function finishedSession(data: LoadedData, seed = 12345, mode: SessionMode = "standard"): Session {
  let session = startSession(data, seed, Date.now(), mode);
  while (!isFinished(session)) {
    session = answer(session, data, 0, 4000);
  }
  saveSession(session, Date.now());
  return session;
}

export function storedSession(): Session | null {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw === null ? null : (JSON.parse(raw) as Session);
}

export type RenderScreenOptions = {
  readonly path?: string;
  readonly data?: LoadedData;
  readonly session?: Session | null;
  /** Defaults to English. */
  readonly locale?: Locale;
};

/** Renders `ui` inside the catalog (English by default), the router and the app state. */
export function renderScreen(ui: ReactNode, options: RenderScreenOptions = {}) {
  const data = options.data ?? shippedData();
  window.history.replaceState(null, "", options.path ?? "/");
  const tree = (
    <I18nProvider initialLocale={options.locale ?? "en"}>
      <RouterProvider>
        <AppStateProvider data={data} initialSession={options.session ?? null}>
          {ui}
        </AppStateProvider>
      </RouterProvider>
    </I18nProvider>
  );
  return { ...render(tree), data };
}
