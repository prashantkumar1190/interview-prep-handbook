// Strip all whitespace so `[[3], [9, 20]]` equals `[[3],[9,20]]`.
const norm = (s: string) => s.replace(/\s+/g, '');

/** Line i of stdout vs example i; extra stdout lines are ignored. */
export function compareExamples(stdout: string, examples: {output: string}[]) {
  const lines = stdout.split('\n').map((l) => l.trim());
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return examples.map((e, i) => {
    const actual = i < lines.length ? lines[i] : null;
    return {expected: e.output.trim(), actual, pass: actual !== null && norm(actual) === norm(e.output)};
  });
}
