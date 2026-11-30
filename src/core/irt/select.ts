import { information } from "./model.ts";
import type { CatConfig, ItemParams, Rng } from "./types.ts";

/** Information values closer than this are ties, broken by item id. */
export const TIE_EPSILON = 1e-9;

function primaryRule(item: ItemParams): string | undefined {
  return item.rules[0];
}

/**
 * The primary rule shared by the last `maxSameRule` administered items, or
 * undefined if they do not all share one.
 */
function blockedRule(
  byId: ReadonlyMap<string, ItemParams>,
  administered: readonly string[],
  maxSameRule: number,
): string | undefined {
  if (maxSameRule < 1 || administered.length < maxSameRule) return undefined;
  const recent = administered.slice(-maxSameRule).map((id) => byId.get(id));
  const first = recent[0];
  if (!first) return undefined;
  const rule = primaryRule(first);
  if (rule === undefined) return undefined;
  return recent.every((item) => item !== undefined && primaryRule(item) === rule) ? rule : undefined;
}

/**
 * Picks the next item: maximum Fisher information at `theta`, randomesque
 * among the top `topK`, never more than `maxSameRule` consecutive items with
 * the same primary rule unless only that rule remains. Returns null when every
 * item has been administered.
 */
export function selectNextItem(
  items: readonly ItemParams[],
  administered: readonly string[],
  theta: number,
  cfg: CatConfig,
  rng: Rng,
): ItemParams | null {
  const used = new Set(administered);
  const unused = items.filter((item) => !used.has(item.id));
  if (unused.length === 0) return null;

  const byId = new Map(items.map((item) => [item.id, item]));
  const blocked = blockedRule(byId, administered, cfg.selection.maxSameRule);
  const allowed = blocked === undefined ? unused : unused.filter((item) => primaryRule(item) !== blocked);
  const pool = allowed.length > 0 ? allowed : unused;

  const ranked = pool
    .map((item) => ({ item, info: information(theta, item.a, item.b) }))
    .sort((x, y) => {
      if (Math.abs(x.info - y.info) > TIE_EPSILON) return y.info - x.info;
      if (x.item.id < y.item.id) return -1;
      if (x.item.id > y.item.id) return 1;
      return 0;
    });

  const k = Math.max(1, Math.min(Math.floor(cfg.selection.topK), ranked.length));
  const index = Math.min(k - 1, Math.floor(rng() * k));
  return ranked[index]?.item ?? null;
}
