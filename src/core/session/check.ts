import { OPTION_COUNT } from "../data/schemas.ts";
import { replayCat, type CatReplay } from "../irt/cat.ts";
import { fnv1a64 } from "../irt/correction.ts";
import { catBankFor, catSettings, formLength, itemLimitMs, type Session, type SessionData, type SessionResponse } from "./engine.ts";

// The checks of a matrix session against the loaded data and the identity of
// its answers: what `MATRIX_CORE` (definition.ts) needs, apart from storage.

function isNonNegative(n: number): boolean {
  return Number.isFinite(n) && n >= 0;
}

/** A session seed: an unsigned 32-bit integer. */
function isSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff;
}

/**
 * The rule's choice before each response and after the last, or null when the
 * responses cannot be replayed.
 */
function replayOf(session: Session, data: SessionData): CatReplay | null {
  try {
    return replayCat(catBankFor(data), catSettings(data, session.mode), session.seed, session.responses);
  } catch {
    return null;
  }
}

/**
 * True when the session is consistent with the loaded item bank and model.
 * The checks run in this order, with the replay of the adaptive rule last:
 * the data version; the seed; the elapsed time; a continued session is a
 * standard one with at least the short version's answers; no more responses
 * than the version's length; every response names a bank item, has a valid
 * time and a consistent answer, and no structure appears twice; each response
 * is the item the rule chooses after the ones before it; a finished session
 * has every answer and no current item, an unfinished one shows the rule's
 * next item. The `extended` flag never enters the replay.
 */
export function checkAgainstBank(session: Session, data: SessionData): boolean {
  if (session.dataVersion !== data.manifest.dataVersion) return false;
  if (!isSeed(session.seed)) return false;
  if (!isNonNegative(session.currentElapsedMs) || session.currentElapsedMs > itemLimitMs(data)) return false;
  if (session.extended && (session.mode !== "standard" || session.responses.length < formLength(data, "short"))) {
    return false;
  }
  const total = formLength(data, session.mode);
  if (session.responses.length > total) return false;

  const bank = new Map(data.items.items.map((item) => [item.id, item]));
  const structures = new Set<number>();
  for (const r of session.responses) {
    const item = bank.get(r.itemId);
    if (!item) return false;
    if (!isNonNegative(r.rtMs)) return false;
    if (r.timedOut) {
      if (r.optionIndex !== null || r.correct) return false;
    } else {
      const i = r.optionIndex;
      if (i === null || !Number.isInteger(i) || i < 0 || i >= OPTION_COUNT) return false;
      if (r.correct !== (i === item.answerIndex)) return false;
    }
    if (structures.has(item.source.template)) return false;
    structures.add(item.source.template);
  }

  const replay = replayOf(session, data);
  if (replay === null) return false;
  if (session.responses.some((r, i) => r.itemId !== replay.selected[i])) return false;

  if (session.status === "finished") {
    return session.responses.length === total && session.currentItemId === null;
  }
  return session.responses.length < total && replay.next !== null && session.currentItemId === replay.next;
}

/**
 * Identity of the answer history: 64-bit FNV-1a over the responses'
 * (itemId, optionIndex, timedOut) list. Two states with the same answer count
 * can be different paths of the adaptive rule; a timeout and a wrong answer
 * on the same item give different keys (they select the same next item but
 * are different histories).
 */
export function pathKey(responses: readonly Pick<SessionResponse, "itemId" | "optionIndex" | "timedOut">[]): string {
  // JSON keeps the list unambiguous whatever characters a stored id holds.
  return fnv1a64(JSON.stringify(responses.map((r) => [r.itemId, r.optionIndex, r.timedOut])));
}
