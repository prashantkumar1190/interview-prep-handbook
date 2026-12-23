import {createHash} from 'node:crypto';

/** First 8 hex chars of sha1 over the trimmed, whitespace-collapsed, lowercased text (spec §4.2). */
export const textHash = (s: string) =>
  createHash('sha1').update(s.trim().replace(/\s+/g, ' ').toLowerCase()).digest('hex').slice(0, 8);

export const nodeText = (n: any): string => (n.value ?? '') + (n.children ?? []).map(nodeText).join('');
