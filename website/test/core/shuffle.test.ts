import {describe, expect, it} from 'vitest';
import {seededShuffle} from '../../src/core/quiz/shuffle';

describe('seededShuffle', () => {
  const items = Array.from({length: 20}, (_, i) => i);
  it('is a stable permutation for a seed and differs between seeds', () => {
    const a = seededShuffle(items, new Date(2026, 0, 1).getTime());
    expect(seededShuffle(items, new Date(2026, 0, 1).getTime())).toEqual(a);
    expect([...a].sort((x, y) => x - y)).toEqual(items);
    expect(seededShuffle(items, new Date(2026, 0, 2).getTime())).not.toEqual(a);
    expect(items[0]).toBe(0); // input untouched
  });
});
