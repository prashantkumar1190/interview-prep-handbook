// Problem-page shortcuts. Mod+S is suppressed (no browser Save dialog); the code pane saves the draft on it.
// It never records Solved: in an editor it's save muscle memory, and Solved climbs the ladder irreversibly.
// H = next hint. (Mod+Enter runs; the editor's keymap owns it.)
import {useEffect, useRef} from 'react';

/** Text entry of any kind, where a single letter must type itself. CodeMirror's content is contenteditable. */
const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || !!t.closest('input, textarea, select, .cm-editor'));

export const isSaveKey = (e: KeyboardEvent) => (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 's';

export function useShortcuts(on: {hint(): void}) {
  const latest = useRef(on);
  latest.current = on;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isSaveKey(e)) e.preventDefault();
      else if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.repeat && !typing(e.target)) {
        latest.current.hint();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** "⌘" on Apple platforms, "Ctrl+" elsewhere. Client-only callers (the code pane never renders on the server). */
export const modKey = () => (/Mac|iP(hone|ad|od)/.test(navigator.platform) ? '⌘' : 'Ctrl+');
