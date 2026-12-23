// Build-only. Finds **Q:** cards among a document's top-level nodes (spec §4.2):
// question = Q paragraph up to its first line break; answer = rest of that paragraph plus following
// siblings until the next Q paragraph, heading or thematic break. A leading "A:" is stripped.
import type {Root, RootContent, Paragraph, PhrasingContent} from 'mdast';
import type {CardKind, ParseError} from '../types';
import {textHash, nodeText} from '../hash';

export interface ParsedCard { id: string; kind: CardKind; question: PhrasingContent[]; answer: RootContent[]; index: number; length: number }

const isQ = (n: RootContent): n is Paragraph =>
  n.type === 'paragraph' && n.children[0]?.type === 'strong' && nodeText(n.children[0]).trimStart().startsWith('Q:');

// a quiz block is its own item, so it also ends an answer
const endsAnswer = (n: RootContent) =>
  isQ(n) || n.type === 'heading' || n.type === 'thematicBreak' || (n.type === 'code' && n.lang === 'quiz');

const kindOf = (heading: string): CardKind =>
  /^pretest$/i.test(heading) ? 'pretest' : /^check yourself$/i.test(heading) ? 'check' : 'flash';

function stripLeading(nodes: PhrasingContent[], re: RegExp): PhrasingContent[] {
  const [first, ...rest] = nodes;
  if (first?.type !== 'text') return nodes;
  const value = first.value.replace(re, '');
  return value ? [{...first, value}, ...rest] : rest;
}

function splitQuestion(p: Paragraph): {question: PhrasingContent[]; rest: PhrasingContent[]} {
  const question: PhrasingContent[] = [];
  const rest: PhrasingContent[] = [];
  let split = false;
  for (const ch of p.children) {
    if (split) rest.push(ch);
    else if (ch.type === 'break') split = true;
    else if (ch.type === 'text' && ch.value.includes('\n')) {
      const k = ch.value.indexOf('\n');
      question.push({...ch, value: ch.value.slice(0, k)});
      rest.push({...ch, value: ch.value.slice(k + 1)});
      split = true;
    } else question.push(ch);
  }
  // drop "Q:" from the bold lead; `**Q: text**` unwraps to plain text, `**Q:**` disappears
  const [strong, ...after] = question;
  const inner = stripLeading((strong as any).children, /^\s*Q:\s*/);
  const q = stripLeading([...inner, ...after], /^\s+/);
  const last = q[q.length - 1];
  if (last?.type === 'text') q[q.length - 1] = {...last, value: last.value.trimEnd()};
  return {question: q, rest};
}

const isBlank = (nodes: RootContent[]) => nodes.every((n) => !nodeText(n).trim() && n.type !== 'code');

export function parseCards(root: Root, moduleId: string): {cards: ParsedCard[]; errors: ParseError[]} {
  const cards: ParsedCard[] = [];
  const errors: ParseError[] = [];
  const seen = new Map<string, number>();
  let heading = '';
  const nodes = root.children;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.type === 'heading') heading = nodeText(n).trim();
    if (!isQ(n)) continue;
    const line = n.position?.start.line ?? 0;
    const {question, rest} = splitQuestion(n);
    const answer: RootContent[] = [];
    const inline = stripLeading(rest, /^\s*A:\s*/);
    if (inline.length && nodeText({children: inline}).trim()) answer.push({type: 'paragraph', children: inline});
    let j = i + 1;
    for (; j < nodes.length && !endsAnswer(nodes[j]); j++) {
      const s = nodes[j];
      answer.push(answer.length === 0 && s.type === 'paragraph' ? {...s, children: stripLeading(s.children, /^\s*A:\s*/)} : s);
    }
    const qText = nodeText({children: question}).trim();
    const id = `${moduleId}#${textHash(qText)}`;
    if (isBlank(answer)) errors.push({line, message: `Card "${qText}" has no answer`});
    else if (seen.has(id)) errors.push({line, message: `Duplicate card question "${qText}" (same id as line ${seen.get(id)})`});
    else {
      seen.set(id, line);
      cards.push({id, kind: kindOf(heading), question, answer, index: i, length: j - i});
    }
    i = j - 1;
  }
  return {cards, errors};
}
