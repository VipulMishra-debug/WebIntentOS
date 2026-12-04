/**
 * Recursively strips MongoDB operator keys ($-prefixed or dot-containing keys)
 * from untrusted request payloads to mitigate NoSQL injection.
 */
export function stripMongoOperators(value) {
  if (Array.isArray(value)) {
    return value.map(stripMongoOperators);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const cleaned = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      cleaned[key] = stripMongoOperators(val);
    }
    return cleaned;
  }
  return value;
}

/**
 * Escapes special regex metacharacters for safe MongoDB $regex searches.
 */
export function escapeRegex(input) {
  return String(input || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Neutralizes CSV spreadsheet formula injection (=, +, -, @, tab, CR)
 * and properly quotes fields containing commas, quotes, or newlines.
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Normalizes untrusted database strings before passing into LLM prompts,
 * stripping control sequences and wrapping as inert data.
 */
export function sanitizeUntrustedDataText(text, maxLen = 400) {
  if (!text) return '';
  return String(text)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/```/g, "'''")
    .trim()
    .slice(0, maxLen);
}
