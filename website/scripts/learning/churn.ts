// PR comment body for card/quiz ids that disappear (question removed or reworded): progress on them resets.
export function churnReport(baseIds: string[], headIds: string[]): string {
  const head = new Set(headIds);
  const base = new Set(baseIds);
  const removed = baseIds.filter((id) => !head.has(id));
  if (!removed.length) return '';
  const added = headIds.filter((id) => !base.has(id)).length;
  return `### Card progress will reset\n\nThese card or quiz ids were removed or their question changed:\n\n${removed.map((id) => `- \`${id}\``).join('\n')}\n\n${added} added.\n`;
}
