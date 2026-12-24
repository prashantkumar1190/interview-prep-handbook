import {test, expect, vi, afterEach} from 'vitest';
import {wandbox} from '../../src/core/runner/wandbox';
import {RunnerError} from '../../src/core/runner/types';
import {compareExamples} from '../../src/core/runner/compare';

const reply = (body: object, status = 200) => new Response(JSON.stringify(body), {status});
const mockFetch = (fn: (url: string, init: RequestInit) => Promise<Response>) =>
  vi.stubGlobal('fetch', vi.fn(fn));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test('sends the right compiler per language', async () => {
  mockFetch(async () => reply({status: '0'}));
  const expected = {
    python: 'cpython-3.15.2',
    java: 'openjdk-jdk-22+36',
    ts: 'typescript-5.6.2',
    js: 'nodejs-20.17.0',
    cpp: 'gcc-13.2.0',
    go: 'go-1.27.4',
  } as const;
  for (const [lang, compiler] of Object.entries(expected)) {
    await wandbox.run({lang: lang as keyof typeof expected, code: 'X', stdin: 'in'});
    const [url, init] = vi.mocked(fetch).mock.calls.at(-1)!;
    expect(url).toBe('https://wandbox.org/api/compile.json');
    const body = JSON.parse(init!.body as string);
    expect(body).toMatchObject({compiler, stdin: 'in'});
    // Java must be saved as Main.java so `public class Main` compiles
    if (lang === 'java') expect(body.codes).toEqual([{file: 'Main.java', code: 'X'}]);
    else expect(body.code).toBe('X');
  }
});

test('maps output, compiler errors and status', async () => {
  mockFetch(async () => reply({status: '3', program_output: 'out', program_error: 'perr', compiler_error: 'cerr'}));
  const r = await wandbox.run({lang: 'java', code: ''});
  expect(r).toMatchObject({stdout: 'out', stderr: 'cerr\nperr', exitCode: 3, truncated: false});
  expect(r.ms).toBeGreaterThanOrEqual(0);
});

test('exitCode is null when there is no status', async () => {
  mockFetch(async () => reply({signal: 'Killed'}));
  expect((await wandbox.run({lang: 'go', code: ''})).exitCode).toBeNull();
});

test('caps each stream at 64 KB', async () => {
  mockFetch(async () => reply({status: '0', program_output: 'a'.repeat(70000), program_error: 'b'}));
  const r = await wandbox.run({lang: 'js', code: ''});
  expect(r.stdout).toHaveLength(64 * 1024);
  expect(r.truncated).toBe(true);
});

test('HTTP 500 and network failure give friendly RunnerErrors', async () => {
  mockFetch(async () => reply({}, 500));
  await expect(wandbox.run({lang: 'js', code: ''})).rejects.toThrow(
    new RunnerError('The code runner (wandbox.org) returned an error. Try again in a moment.'),
  );
  mockFetch(async () => {
    throw new TypeError('Failed to fetch');
  });
  const e = await wandbox.run({lang: 'js', code: ''}).catch((x) => x);
  expect(e).toBeInstanceOf(RunnerError);
  expect(e.message).toBe("Couldn't reach the code runner (wandbox.org). Check your connection.");
});

const hang = (_: string, init: RequestInit) =>
  new Promise<Response>((_res, rej) =>
    init.signal!.addEventListener('abort', () => rej(init.signal!.reason ?? new DOMException('x', 'AbortError'))),
  );

test('our 30 s timeout is a RunnerError', async () => {
  vi.useFakeTimers();
  mockFetch(hang);
  const p = wandbox.run({lang: 'js', code: ''}).catch((x) => x);
  await vi.advanceTimersByTimeAsync(30_000);
  const e = await p;
  expect(e).toBeInstanceOf(RunnerError);
  expect(e.message).toBe('The run took longer than 30 seconds and was stopped.');
});

test("the caller's abort rejects as AbortError, not RunnerError", async () => {
  mockFetch(hang);
  const ac = new AbortController();
  const p = wandbox.run({lang: 'js', code: '', signal: ac.signal}).catch((x) => x);
  ac.abort();
  const e = await p;
  expect(e).not.toBeInstanceOf(RunnerError);
  expect(e.name).toBe('AbortError');
});

test('a malformed or non-object body is a RunnerError', async () => {
  for (const body of ['<html>', 'null']) {
    mockFetch(async () => new Response(body, {status: 200}));
    const e = await wandbox.run({lang: 'js', code: ''}).catch((x) => x);
    expect(e).toBeInstanceOf(RunnerError);
    expect(e.message).toBe('The code runner (wandbox.org) returned an error. Try again in a moment.');
  }
});

// headers arrive at once, the body stalls until aborted
const stallBody = (_: string, init: RequestInit) =>
  Promise.resolve({
    ok: true,
    json: () =>
      new Promise((_res, rej) =>
        init.signal!.addEventListener('abort', () => rej(init.signal!.reason ?? new DOMException('x', 'AbortError'))),
      ),
  } as unknown as Response);

test('our timeout during the body read is the 30 s RunnerError', async () => {
  vi.useFakeTimers();
  mockFetch(stallBody);
  const p = wandbox.run({lang: 'js', code: ''}).catch((x) => x);
  await vi.advanceTimersByTimeAsync(30_000);
  const e = await p;
  expect(e).toBeInstanceOf(RunnerError);
  expect(e.message).toBe('The run took longer than 30 seconds and was stopped.');
});

test('a user abort during the body read is still an AbortError', async () => {
  mockFetch(stallBody);
  const ac = new AbortController();
  const p = wandbox.run({lang: 'js', code: '', signal: ac.signal}).catch((x) => x);
  await Promise.resolve();
  ac.abort();
  const e = await p;
  expect(e).not.toBeInstanceOf(RunnerError);
  expect(e.name).toBe('AbortError');
});

test('compareExamples ignores whitespace, flags missing lines, ignores extras', () => {
  const ex = [{output: '[[3], [9, 20]]'}, {output: 'true'}, {output: '7'}];
  expect(compareExamples('[[3],[9,20]]\n  true \n\n\n', ex)).toEqual([
    {expected: '[[3], [9, 20]]', actual: '[[3],[9,20]]', pass: true},
    {expected: 'true', actual: 'true', pass: true},
    {expected: '7', actual: null, pass: false},
  ]);
  expect(compareExamples('1\n2\n3\n4', [{output: '1'}]).map((r) => r.pass)).toEqual([true]);
  expect(compareExamples('1\n9', [{output: '1'}, {output: '2'}])[1]).toMatchObject({actual: '9', pass: false});
});
