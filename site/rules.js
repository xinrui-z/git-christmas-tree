// What an ornament file may contain. Shared by the page, the build and the merge bot.

// Write as much as you like. This only stops floods: everyone who opens the tree downloads every note.
export const MAX_MESSAGE = 10000;
export const USERNAME = /^[a-z0-9](?:[a-z0-9_-]{0,38})$/;

const URLISH = /https?:|www\.|[a-z0-9-]\.(?:com|cn|net|org|io|dev|xyz|top|me|co|app|ai|link|site|shop)\b/i;
// Control, zero-width and bidirectional characters can hide or reorder text. ZWJ stays: emoji use it.
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/;

/** Returns a list of problems; an empty list means the ornament is valid. */
export function checkOrnament(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return ['The file must contain one JSON object'];
  const out = [], m = o.message;
  if (Object.keys(o).some((k) => k !== 'message')) out.push('Only message is allowed');
  if (typeof m !== 'string' || !m.trim()) out.push('Write something first');
  else {
    if ([...m].length > MAX_MESSAGE) out.push("That's too long to hang on a tree");
    if (URLISH.test(m) || /[@＠]/.test(m)) out.push('No links or @mentions, please');
    if (HIDDEN.test(m)) out.push('No line breaks or invisible characters');
  }
  return out;
}
