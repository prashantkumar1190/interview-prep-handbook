// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import {test, expect, vi} from 'vitest';
import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {ProblemProvider, useProblem} from '../src/components/Workbench/ProblemContext';
import PatternGuess from '../src/components/PatternGuess';
import {getStore} from '../src/data/store';
import {blank} from '../src/data/usePatternGate';

vi.mock('@docusaurus/theme-common', () => ({useStorageSlot: () => [null]}));
window.matchMedia = ((media: string) => ({matches: false, media, addEventListener() {}, removeEventListener() {}})) as unknown as typeof window.matchMedia;

test('a guess waits for a queued notes save, and both are kept', async () => {
  const store = await getStore();
  let serial!: ReturnType<typeof useProblem>['serial'];
  function Probe() { serial = useProblem().serial; return null; }
  render(
    <ProblemProvider id="two-sum" patterns={['arrays-hashing']} hasStarter={false} hintTotal={0}>
      <Probe /><PatternGuess id="two-sum" patterns={['arrays-hashing']} />
    </ProblemProvider>,
  );
  // a notes save already in the queue: it has read the record and is about to write it back
  let release!: () => void;
  const held = new Promise<void>((r) => { release = r; });
  const notes = serial(async () => {
    const rec = (await store.getProblem('two-sum')) ?? blank('two-sum');
    await held;
    await store.putProblem({...rec, notes: 'mine', updatedAt: Date.now()});
  });
  fireEvent.change(screen.getByLabelText('Which pattern fits?'), {target: {value: 'arrays-hashing'}});
  fireEvent.submit(screen.getByRole('button', {name: 'Check'}).closest('form')!);
  await new Promise((r) => setTimeout(r, 50)); // time for a guess outside the queue to land first
  release();
  await notes;
  await vi.waitFor(async () => {
    const rec = await store.getProblem('two-sum');
    expect(rec?.notes).toBe('mine');
    expect(rec?.patternGuesses.map((g) => g.guess)).toEqual(['arrays-hashing']);
  });
});
