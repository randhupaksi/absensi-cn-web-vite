export function unicodeCodePointLength(value: string): number {
  return Array.from(value).length;
}

export function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function truncateUnicodeCodePoints(value: string, limit: number): string {
  return Array.from(value).slice(0, Math.max(0, limit)).join("");
}

export function constrainTextInputLength(
  target: HTMLInputElement | HTMLTextAreaElement,
  limit: number | undefined,
): void {
  if (limit === undefined) return;

  const original = target.value;
  const limited = truncateUnicodeCodePoints(original, limit);
  if (limited === original) return;

  const start = target.selectionStart;
  const end = target.selectionEnd;
  target.value = limited;

  if (start !== null && end !== null) {
    const caret = (position: number) =>
      truncateUnicodeCodePoints(original.slice(0, position), limit).length;
    try {
      target.setSelectionRange(caret(start), caret(end));
    } catch {
      // Some input types do not expose text selection APIs.
    }
  }
}
