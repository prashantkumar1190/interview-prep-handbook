/** True when the reader picked a language that this tab group doesn't have yet. */
export function missingPreferred(available: string[], preferred: string | null): boolean {
  return preferred !== null && !available.includes(preferred);
}
