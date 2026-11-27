/**
 * Extrae el primer grafema/emoji completo de un texto, respetando
 * emojis compuestos (ZWJ) y selectores de variación (ej. 🏷️, 🎙️).
 */
export function extractFirstEmoji(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  try {
    const IntlAny = Intl as unknown as {
      Segmenter?: new (
        locales?: string | string[],
        options?: { granularity: 'grapheme' }
      ) => { segment(input: string): Iterable<{ segment: string }> };
    };
    if (typeof IntlAny?.Segmenter === 'function') {
      const segmenter = new IntlAny.Segmenter(undefined, {
        granularity: 'grapheme',
      });
      for (const item of segmenter.segment(trimmed)) {
        if (item.segment) return item.segment;
      }
    }
  } catch {}

  return trimmed.slice(0, 4);
}
