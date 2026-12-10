/** True for a key that types something (a character, or an input method composing) and has no Ctrl, Alt or Meta held. */
export function isTyping(event: Pick<KeyboardEvent, "key" | "isComposing" | "ctrlKey" | "altKey" | "metaKey">): boolean {
  if (event.ctrlKey || event.altKey || event.metaKey) return false;
  return event.key.length === 1 || event.key === "Process" || event.isComposing;
}
