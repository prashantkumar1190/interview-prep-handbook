import type {ManifestProblem} from './problem/types';
// Shared by the build (JSON emission) and the browser (Today, progress). No Node or React imports.
export type CardKind = 'pretest' | 'check' | 'flash';
export interface CardItem { type: 'card'; id: string; moduleId: string; kind: CardKind; qHtml: string; aHtml: string }
export interface QuizItem { type: 'quiz'; id: string; moduleId: string; qHtml: string; options: string[]; answer: number; explainHtml: string }
export type PracticeItem = CardItem | QuizItem;
export interface ModuleData { id: string; title: string; track: string; cards: CardItem[]; quizzes: QuizItem[] }
export interface ManifestModule { id: string; title: string; track: string; permalink: string; cards: number; quizzes: number; pretest: number }
export interface Manifest { contentVersion: string; modules: ManifestModule[]; problems: ManifestProblem[] }
export interface ParseError { line: number; message: string }

/** Item ids are `<moduleId>#<hash>`; module ids never contain '#'. */
export const moduleIdOf = (itemId: string) => itemId.split('#')[0];

/** Languages a problem can have a starter or draft in (same set as `remark-code-tabs`). */
export const LANGS = ['python', 'java', 'ts', 'js', 'cpp', 'go'] as const;
export type Lang = (typeof LANGS)[number];
