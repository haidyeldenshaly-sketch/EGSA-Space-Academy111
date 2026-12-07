const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Sanitizes plain-text user input against XSS payloads and control characters
 * while preserving readable text and formatting.
 */
function sanitizeText(value, maxLength = 4000) {
  if (value === undefined || value === null) return '';
  let text = String(value).replace(CONTROL_CHARS_RE, '').trim();
  // Strip script/style blocks and inline HTML tags to prevent stored XSS
  text = text
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .replace(/<\s*style[^>]*>[\s\S]*?<\s*\/\s*style\s*>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/javascript\s*:/gi, '');
  if (text.length > maxLength) {
    text = text.slice(0, maxLength);
  }
  return text;
}

/**
 * Validates that external resource URLs use safe http/https schemes only.
 */
function validateSafeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch (_) {
    return null;
  }
}

/**
 * Extracts @mention tokens (email or name fragments) safely.
 */
function extractMentions(text) {
  if (!text || typeof text !== 'string') return [];
  const matches = text.match(/@([a-zA-Z0-9._-]{2,60})/g) || [];
  return [...new Set(matches.map((m) => m.slice(1).toLowerCase()))];
}

module.exports = {
  sanitizeText,
  validateSafeHttpUrl,
  extractMentions,
};
