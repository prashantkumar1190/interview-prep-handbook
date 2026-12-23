// Renders practice content in place on handbook pages (spec §4.2): **Q:** cards → <PageCard>
// (collapsed), ```quiz blocks → <QuizBlock>. Same parsers as the JSON pipeline, so they can't disagree.
// Parse errors are left to `npm run content:check`.
import type {Root, RootContent} from 'mdast';
import type {VFile} from 'vfile';
import {parseCards} from '../../src/core/content-types/card/parse';
import {parseQuizzes} from '../../src/core/content-types/quiz/parse';
import {mdToSafeHtml} from '../../src/core/content-types/html';

const attr = (name: string, value: string) => ({type: 'mdxJsxAttribute', name, value});

export default function remarkCards() {
  return (tree: Root, file: VFile) => {
    const moduleId = (file.data as {frontMatter?: {id?: unknown}}).frontMatter?.id;
    if (typeof moduleId !== 'string') return;
    const ops: Array<{index: number; length: number; node: unknown}> = [
      ...parseCards(tree, moduleId).cards.map((c) => ({
        index: c.index, length: c.length,
        node: {type: 'mdxJsxFlowElement', name: 'PageCard', attributes: [attr('id', c.id), attr('kind', c.kind)],
          children: [{type: 'paragraph', children: c.question}, ...c.answer]},
      })),
      ...parseQuizzes(tree, moduleId).quizzes.map((q) => ({
        index: q.index, length: 1,
        node: {type: 'mdxJsxFlowElement', name: 'QuizBlock', children: [], attributes: [attr('data', JSON.stringify({
          id: q.id, qHtml: mdToSafeHtml(q.q), options: q.options, answer: q.answer, explainHtml: mdToSafeHtml(q.explain)}))]},
      })),
    ];
    // splice from the end so earlier indexes stay valid
    for (const op of ops.sort((a, b) => b.index - a.index)) tree.children.splice(op.index, op.length, op.node as RootContent);
  };
}
