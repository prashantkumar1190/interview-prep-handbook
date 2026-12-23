// Build-only: markdown → sanitized HTML. Raw HTML in content is dropped (remark-rehype without
// allowDangerousHtml) and rehype-sanitize strips unsafe attributes and URLs.
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import type {Root, RootContent} from 'mdast';

const toHtml = unified().use(remarkRehype).use(rehypeSanitize).use(rehypeStringify);

export function toSafeHtml(nodes: RootContent[]): string {
  const hast = toHtml.runSync({type: 'root', children: nodes} as Root);
  return String(toHtml.stringify(hast)).trim();
}

export const mdToSafeHtml = (md: string) => toSafeHtml(unified().use(remarkParse).use(remarkGfm).parse(md).children);
