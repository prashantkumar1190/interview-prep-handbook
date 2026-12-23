import { test, expect } from 'vitest';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkCodeTabs from '../plugins/remark-code-tabs/index.mjs';

const run = (md: string): any => {
  const proc = unified().use(remarkParse).use(remarkCodeTabs);
  return proc.runSync(proc.parse(md));
};
const tabValues = (node: any) =>
  node.children.map((c: any) => c.attributes.find((a: any) => a.name === 'value').value);
const types = (nodes: any[]) => nodes.map((n) => n.type);

test('groups adjacent python+java', () => {
  const tree = run('```java\na\n```\n```python\nb\n```');
  expect(tree.children).toHaveLength(1);
  expect(tree.children[0]).toMatchObject({ type: 'mdxJsxFlowElement', name: 'LangTabs' });
  expect(tabValues(tree.children[0])).toEqual(['python', 'java']); // LANGS order
});

test('tab items carry labels and wrap the original code', () => {
  const tab = run('```java\na\n```\n```cpp\nb\n```').children[0].children[1];
  expect(tab).toMatchObject({ type: 'mdxJsxFlowElement', name: 'TabItem' });
  expect(tab.attributes.find((a: any) => a.name === 'label').value).toBe('C++');
  expect(tab.children[0]).toMatchObject({ type: 'code', lang: 'cpp', value: 'b' });
});

test('single block untouched', () => expect(run('```java\na\n```').children[0].type).toBe('code'));

test('same language twice not grouped', () =>
  expect(types(run('```java\na\n```\n```java\nb\n```').children)).toEqual(['code', 'code']));

test('unsupported lang breaks the run', () =>
  expect(types(run('```java\na\n```\n```bash\nb\n```').children)).toEqual(['code', 'code']));

test('paragraph between blocks breaks the run', () =>
  expect(types(run('```java\na\n```\n\ntext\n\n```python\nb\n```').children)).toEqual(['code', 'paragraph', 'code']));

test('groups within containers only', () => {
  const tree = run('- item\n\n  ```java\n  a\n  ```\n  ```python\n  b\n  ```\n\n```go\nc\n```');
  expect(types(tree.children)).toEqual(['list', 'code']); // top-level go stays alone
  expect(tree.children[0].children[0].children.some((n: any) => n.name === 'LangTabs')).toBe(true);
});
