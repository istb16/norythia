import { useT, type MessageKey } from "../i18n/index.ts";
import { contributionAvailable } from "./contribution.ts";

/**
 * The statements about where answers go, and what each becomes where they can
 * be contributed (#11). Both stay in the catalogs, so every page changes at
 * the same moment as the offer appears.
 */
const OPTIONAL = {
  "std.point.private.title": "std.point.private.title.optional",
  "std.point.private.body": "std.point.private.body.optional",
  "guide.privacy.notSent": "guide.privacy.notSent.optional",
  "start.notice.local": "start.notice.local.optional",
  "privacy.local.body": "privacy.local.body.optional",
  "analytics.ask": "analytics.ask.optional",
} as const satisfies Partial<Record<MessageKey, MessageKey>> as Partial<Record<MessageKey, MessageKey>>;

/** Like `useT`, with each statement about sending as it holds on this site. */
export function useSendingText(): (key: MessageKey) => string {
  const t = useT();
  return (key) => t((contributionAvailable() ? OPTIONAL[key] : undefined) ?? key);
}
