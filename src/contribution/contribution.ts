import { useSyncExternalStore } from "react";
import { CONTRIBUTION_STORE, SITE_URL } from "../config.ts";
import { CONTRIBUTION_KEY } from "../core/battery/keys.ts";
import { readRun, type Run } from "../core/battery/run.ts";
import { browserFetch } from "../core/data/load.ts";
import { deleteDocument, sendDocument, type DeleteOutcome } from "../core/contribution/client.ts";
import type { ContributionDocument, Device } from "../core/contribution/document.ts";
import {
  continued,
  EMPTY_RECORD,
  newContribution,
  pruneContribution,
  readContribution,
  saveContribution,
  withNumber,
  withoutNumber,
  type Contribution,
  type ContributionRecord,
} from "../core/contribution/record.ts";

/**
 * Contributing answers (#11, owner's decision 2026-12-26): only for people
 * who chose it before starting. Until then, and wherever it is not available,
 * nothing is sent. The choice is separate from the one about analytics.
 */

const listeners = new Set<() => void>();
let record: ContributionRecord = EMPTY_RECORD;

/** True where answers can be contributed: on the public site, once the store exists. */
export function contributionAvailable(): boolean {
  return CONTRIBUTION_STORE !== null && window.location.hostname === new URL(SITE_URL).hostname;
}

function set(next: ContributionRecord): void {
  record = next;
  for (const listener of listeners) listener();
}

function write(next: ContributionRecord): boolean {
  const saved = saveContribution(next);
  set(next);
  return saved;
}

/** Reads the record at startup, drops what has run out, and follows other tabs. Returns the undo. */
export function startContribution(): () => void {
  const stored = readContribution();
  const kept = pruneContribution(stored, readRun(), Date.now());
  if (kept.current !== stored.current || kept.numbers.length !== stored.numbers.length) saveContribution(kept);
  set(kept);
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === CONTRIBUTION_KEY) set(readContribution());
  }
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

/** After the saved data was deleted: the record is gone too, with the numbers. */
export function forgetContribution(): void {
  set(EMPTY_RECORD);
}

/** Starts contributing in the run just begun. False when it could not be saved: then nothing will be sent. */
export function beginContribution(): boolean {
  const run = readRun();
  if (run === null) return false;
  const next = { ...readContribution(), current: newContribution(run.startedAt) };
  if (write(next)) return true;
  set(readContribution());
  return false;
}

/**
 * Changes the contribution with this number. When it is no longer the stored
 * one, nothing is changed and the page follows storage, so a screen waiting
 * for the change does not wait for ever.
 */
export function updateContribution(number: string, change: Partial<Contribution>): void {
  const stored = readContribution();
  if (stored.current?.number !== number) {
    set(stored);
    return;
  }
  write({ ...stored, current: { ...stored.current, ...change } });
}

/** The simple mode's run goes on to the normal mode: its remaining tasks are to be sent too. */
export function continueContribution(): void {
  const stored = readContribution();
  const next = continued(stored);
  if (next !== stored) write(next);
}

let sending: Promise<boolean> | null = null;

/** Sends the contribution once. The number is kept before the request, so it can be deleted even if the reply is lost. */
export function sendContribution(number: string, document: ContributionDocument): Promise<boolean> {
  const store = CONTRIBUTION_STORE;
  if (store === null || !contributionAvailable()) return Promise.resolve(false);
  sending ??= (async () => {
    // Without the number in storage the person could not delete it later.
    if (!write(withNumber(readContribution(), number, Date.now()))) return false;
    // The store lets nothing be changed, so the earlier document is deleted and the fuller one added under its number.
    const replaces = readContribution().current?.replaces === true;
    if (replaces && (await deleteDocument(browserFetch, store, number)) === "failed") return false;
    const sent = await sendDocument(browserFetch, store, number, document);
    // Not when the run went on to the normal mode meanwhile: then the rest is still to come.
    if (sent && readContribution().current?.replaces === replaces) updateContribution(number, { state: "sent" });
    return sent;
  })().finally(() => {
    sending = null;
  });
  return sending;
}

/**
 * Deletes sent answers by their number, from this browser or typed in. A
 * sending under way ends first: its number is already kept, and answers that
 * arrived after the deletion would stay in the store.
 */
export async function deleteContribution(number: string): Promise<DeleteOutcome> {
  const store = CONTRIBUTION_STORE;
  if (store === null) return "failed";
  await sending;
  const outcome = await deleteDocument(browserFetch, store, number);
  if (outcome !== "failed") {
    write(withoutNumber(readContribution(), number));
    updateContribution(number, { state: "deleted" });
  }
  return outcome;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True when the saved data holds numbers that delete sent answers: deleting it loses them, so its confirmation says so. */
export function useHoldsNumbers(): boolean {
  return useContributionRecord().numbers.length > 0 && contributionAvailable();
}

export function useContributionRecord(): ContributionRecord {
  return useSyncExternalStore(subscribe, () => record);
}

/** The contribution chosen for `run`, or null. */
export function useContribution(run: Run | null): Contribution | null {
  const { current } = useContributionRecord();
  return contributionAvailable() && run !== null && current?.run === run.startedAt ? current : null;
}

/** The kind of device, from the pointer and the screen's shorter side; nothing about its model. */
export function deviceKind(): Device {
  const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  if (!coarse) return "computer";
  return Math.min(window.screen.width, window.screen.height) < 600 ? "phone" : "tablet";
}
