import type {Lang} from '../content-types/types';

export interface RunRequest {
  lang: Lang;
  code: string;
  stdin?: string;
  signal?: AbortSignal;
}
export interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  ms: number;
  truncated: boolean;
}
export interface CodeRunner {
  run(req: RunRequest): Promise<RunResult>;
}

/** `message` is user-facing. */
export class RunnerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RunnerError';
  }
}
