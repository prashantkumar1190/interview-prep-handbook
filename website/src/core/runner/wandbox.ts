import type {Lang} from '../content-types/types';
import {RunnerError, type CodeRunner, type RunRequest, type RunResult} from './types';

const URL = 'https://wandbox.org/api/compile.json';
const TIMEOUT_MS = 30_000;
const CAP = 64 * 1024;

// Newest non-head ids from wandbox.org/api/list.json (2026-12-23).
const COMPILERS: Record<Lang, string> = {
  python: 'cpython-3.15.2',
  java: 'openjdk-jdk-22+36',
  ts: 'typescript-5.6.2',
  js: 'nodejs-20.17.0',
  cpp: 'gcc-13.2.0',
  go: 'go-1.27.4',
};

// Wandbox saves `code` as prog.java, so `public class Main` fails to compile. Send it as
// Main.java and add it to the javac command line; `code` is a throwaway placeholder.
const sources = (lang: Lang, code: string): object =>
  lang === 'java'
    ? {code: 'class Dummy{}', codes: [{file: 'Main.java', code}], 'compiler-option-raw': 'Main.java'}
    : {code};

const cap = (s: string) => (s.length > CAP ? s.slice(0, CAP) : s);

export const wandbox: CodeRunner = {
  async run({lang, code, stdin = '', signal}: RunRequest): Promise<RunResult> {
    const ours = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ours.abort();
    }, TIMEOUT_MS);
    const onAbort = () => ours.abort(signal!.reason);
    if (signal?.aborted) onAbort();
    signal?.addEventListener('abort', onAbort);
    const t0 = performance.now();
    try {
      let j: Record<string, string | undefined>;
      try {
        const res = await fetch(URL, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({compiler: COMPILERS[lang], stdin, ...sources(lang, code)}),
          signal: ours.signal,
        });
        if (!res.ok) throw new RunnerError('The code runner (wandbox.org) returned an error. Try again in a moment.');
        j = await res.json();
        if (!j || typeof j !== 'object') throw new SyntaxError('not an object');
      } catch (err) {
        if (err instanceof RunnerError) throw err;
        if (timedOut) throw new RunnerError('The run took longer than 30 seconds and was stopped.');
        if (signal?.aborted) throw err; // user pressed Stop: the UI ignores it
        if (err instanceof SyntaxError) throw new RunnerError('The code runner (wandbox.org) returned an error. Try again in a moment.');
        throw new RunnerError("Couldn't reach the code runner (wandbox.org). Check your connection.");
      }
      const stdout = j.program_output ?? '';
      const stderr = [j.compiler_error || j.compiler_output, j.program_error].filter(Boolean).join('\n');
      return {
        stdout: cap(stdout),
        stderr: cap(stderr),
        exitCode: j.status != null && j.status !== '' ? Number(j.status) : null,
        ms: Math.round(performance.now() - t0),
        truncated: stdout.length > CAP || stderr.length > CAP,
      };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  },
};
