import { test, expect } from 'vitest';
import { missingPreferred } from '../src/components/LangTabs/missingPreferred';

test.each([
  [['python', 'java'], 'go', true],
  [['python', 'java'], 'java', false],
  [['java'], null, false],
])('missingPreferred(%j, %j) = %j', (a, p, e) => expect(missingPreferred(a as string[], p as string | null)).toBe(e));
