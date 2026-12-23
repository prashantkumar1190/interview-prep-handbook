import {test, expect} from 'vitest';
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import {VFile} from 'vfile';
import type {Root} from 'mdast';
import remarkCards from '../plugins/remark-cards';

function run(md: string, frontMatter: Record<string, unknown> = {id: 'sd-x'}) {
  const processor = unified().use(remarkParse).use(remarkGfm).use(remarkCards);
  const file = new VFile({value: md, data: {frontMatter}});
  return processor.runSync(processor.parse(file), file) as Root;
}
const attrs = (n: any) => Object.fromEntries(n.attributes.map((a: any) => [a.name, a.value]));

test('a card becomes <PageCard> with the question first, then the answer', () => {
  const tree = run('## H\n\n**Q: a?**\nA: b\n\nmore\n\n## Next');
  const card: any = tree.children[1];
  expect(card).toMatchObject({type: 'mdxJsxFlowElement', name: 'PageCard'});
  expect(attrs(card)).toMatchObject({kind: 'flash'});
  expect(attrs(card).id).toMatch(/^sd-x#[0-9a-f]{8}$/);
  expect(card.children.map((c: any) => c.type)).toEqual(['paragraph', 'paragraph', 'paragraph']);
  expect(tree.children[2]).toMatchObject({type: 'heading'});
});

test('a quiz block becomes <QuizBlock data=JSON>', () => {
  const tree = run('```quiz\nq: Pick?\noptions: [a, b]\nanswer: 1\nexplain: Because **b**.\n```\n');
  const quiz: any = tree.children[0];
  expect(quiz).toMatchObject({type: 'mdxJsxFlowElement', name: 'QuizBlock'});
  expect(JSON.parse(attrs(quiz).data)).toMatchObject({qHtml: '<p>Pick?</p>', options: ['a', 'b'], answer: 1,
    explainHtml: '<p>Because <strong>b</strong>.</p>'});
});

test('splices several cards and quizzes without shifting the rest', () => {
  const tree = run('# T\n\n**Q: a?**\nA: 1\n\n**Q: b?**\nA: 2\n\n```quiz\nq: c?\noptions: [x, y]\nanswer: 0\nexplain: e\n```\n\nend');
  expect(tree.children.map((n: any) => n.name ?? n.type)).toEqual(['heading', 'PageCard', 'PageCard', 'QuizBlock', 'paragraph']);
});

test('pages without a frontmatter id are left alone', () => {
  const tree = run('**Q: a?**\nA: b', {});
  expect(tree.children[0].type).toBe('paragraph');
});
