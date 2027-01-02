import {useEffect, useRef} from 'react';
import {Compartment, EditorState, type Extension} from '@codemirror/state';
import {EditorView, keymap, lineNumbers} from '@codemirror/view';
import {defaultKeymap, history, historyKeymap, indentWithTab} from '@codemirror/commands';
import {HighlightStyle, StreamLanguage, syntaxHighlighting} from '@codemirror/language';
import {tags as t} from '@lezer/highlight';
import type {Lang} from '../../core/content-types/types';

// Each language package loads only when that language is picked.
const LANG_PACKAGES: Record<Lang, () => Promise<Extension>> = {
  java: () => import('@codemirror/lang-java').then((m) => m.java()),
  python: () => import('@codemirror/lang-python').then((m) => m.python()),
  js: () => import('@codemirror/lang-javascript').then((m) => m.javascript()),
  ts: () => import('@codemirror/lang-javascript').then((m) => m.javascript({typescript: true})),
  cpp: () => import('@codemirror/lang-cpp').then((m) => m.cpp()),
  go: () => import('@codemirror/legacy-modes/mode/go').then((m) => StreamLanguage.define(m.go)),
};

// Token variables only: both themes and their contrast come from tokens.css.
const theme = EditorView.theme({
  '&': {color: 'var(--c-text)', backgroundColor: 'var(--c-bg)', fontSize: '0.875rem'},
  '.cm-content': {fontFamily: 'var(--font-mono)', caretColor: 'var(--c-text)', padding: 'var(--space-2) 0'},
  '.cm-cursor': {borderLeftColor: 'var(--c-text)'},
  '&.cm-focused': {outline: '2px solid var(--c-accent)', outlineOffset: '2px'},
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {backgroundColor: 'var(--c-code-line-highlight)'},
  '.cm-scroller': {fontFamily: 'var(--font-mono)'},
  '.cm-gutters': {backgroundColor: 'var(--c-bg)', color: 'var(--c-text-muted)', border: 'none'},
});
const highlight = HighlightStyle.define([
  {tag: [t.keyword, t.modifier, t.operatorKeyword], color: 'var(--c-accent)'},
  {tag: [t.string, t.character], color: 'var(--c-success)'},
  {tag: [t.number, t.bool, t.null], color: 'var(--c-warning)'},
  {tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--c-text-muted)', fontStyle: 'italic'},
  {tag: [t.typeName, t.className], color: 'var(--c-text)', fontWeight: '600'},
]);

interface Props {
  lang: Lang;
  initial: string;
  onChange: (text: string) => void;
  onRun: () => void;
}

/** Uncontrolled: `initial` seeds the document; remount (key) to replace it. */
export default function Editor({lang, initial, onChange, onRun}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({onChange, onRun});
  cb.current = {onChange, onRun};
  useEffect(() => {
    const language = new Compartment();
    const view = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initial,
        extensions: [
          history(),
          keymap.of([{key: 'Mod-Enter', run: () => (cb.current.onRun(), true)}, indentWithTab, ...defaultKeymap, ...historyKeymap]),
          // no soft wrap: long lines scroll sideways inside the editor
          lineNumbers(), theme, syntaxHighlighting(highlight), language.of([]),
          // tabindex: the scroller is a scroll region, and axe wants a tabbable element inside it
          EditorView.contentAttributes.of({'aria-label': 'Code editor', tabindex: '0'}),
          EditorView.updateListener.of((u) => u.docChanged && cb.current.onChange(u.state.doc.toString())),
        ],
      }),
    });
    let gone = false;
    void LANG_PACKAGES[lang]().then((ext) => !gone && view.dispatch({effects: language.reconfigure(ext)}));
    return () => { gone = true; view.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seeded once per mount
  }, []);
  return <div ref={host} />;
}
