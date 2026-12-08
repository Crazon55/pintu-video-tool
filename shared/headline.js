// Hook parsing and line breaking, used by the browser preview and the export.

/** "Some *big* news" -> lines of words, where starred words are highlighted. */
export function parseHook(text, uppercase = false) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.map((line) => {
    const words = [];
    for (const part of line.split(/(\*[^*]+\*)/)) {
      const bold = /^\*[^*]+\*$/.test(part);
      const clean = bold ? part.slice(1, -1) : part;
      for (const word of clean.split(/\s+/).filter(Boolean)) {
        words.push({ text: uppercase ? word.toUpperCase() : word, bold });
      }
    }
    return words;
  });
}

/** Manual line breaks are kept, and each line still wraps so it can't leave the frame. */
export function wrapLines(parsed, measure, maxWidth, space) {
  const out = [];
  for (const words of parsed) {
    let line = [];
    let width = 0;
    for (const word of words) {
      const w = measure(word.text);
      if (line.length && width + space + w > maxWidth) {
        out.push({ words: line, width });
        line = [];
        width = 0;
      }
      width += line.length ? space + w : w;
      line.push({ ...word, width: w });
    }
    if (line.length) out.push({ words: line, width });
  }
  return out;
}

/**
 * Finds the biggest font size that fits the width, the line count and the height.
 * The size slider is applied after the fit. Used as a limit before it, the slider
 * did nothing most of the time, because the width was already the real limit.
 */
export function fitHook(parsed, measureAt, { maxWidth, maxHeight, maxLines, base, min = 16, lineHeight, scale = 1 }) {
  const layout = (size) => wrapLines(parsed, (t) => measureAt(t, size), maxWidth, size * 0.25);
  const fits = (size) => {
    const lines = layout(size);
    return lines.length <= maxLines && lines.length * size * lineHeight <= maxHeight && lines.every((l) => l.width <= maxWidth);
  };
  let lo = min;
  let hi = base;
  let best = min;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (fits(mid)) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  const size = best * scale;
  return { size, lines: layout(size) };
}
