export const FILE_CLASSES = ['1TP', '2TP', '3TP', '4TP', '5TP'];

/** Returns the canonical class (e.g. "3TP") or null if not an allowed class. */
export function normalizeClass(value) {
  const c = String(value ?? '').trim().toUpperCase();
  return FILE_CLASSES.includes(c) ? c : null;
}
