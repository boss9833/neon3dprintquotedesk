/**
 * The PDF fonts cover Latin, Latin-1, ₹, en/em dash, curly quotes, bullet,
 * ellipsis and minus. Anything else (Kannada, Hindi, emoji…) prints blank.
 */
// eslint-disable-next-line no-control-regex -- the range starts at U+0000 on purpose
const OUTSIDE = /[^\u0000-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20b9\u2212]/;

export const hasUnprintable = (text: string): boolean => OUTSIDE.test(String(text || ''));

export const FONT_WARNING = 'Write names and addresses in English letters, or they will print blank.';
