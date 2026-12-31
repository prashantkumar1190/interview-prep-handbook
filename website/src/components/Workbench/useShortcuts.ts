// Problem-page shortcuts: Mod+S = Solved, H = next hint. (Mod+Enter runs; the editor's keymap owns it.)
import {useEffect, useRef, useState} from 'react';

/** Text entry of any kind, where a single letter must type itself. CodeMirror's content is contenteditable. */
const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || !!t.closest('input, textarea, select, .cm-editor'));

export function useShortcuts(on: {solve(): void; hint(): void}) {
  const latest = useRef(on);
  latest.current = on;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.shiftKey) return;
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === 's') {
        e.preventDefault(); // never the browser's Save dialog on a problem page, even when Solved has nothing to do
        if (!e.repeat) latest.current.solve();
      } else if (key === 'h' && !e.metaKey && !e.ctrlKey && !e.repeat && !typing(e.target)) {
        latest.current.hint();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** "⌘" on Apple platforms, "Ctrl+" elsewhere. The server renders "⌘"; the client corrects it after hydration. */
export function useModKey() {
  const [mod, setMod] = useState('⌘');
  useEffect(() => setMod(/Mac|iP(hone|ad|od)/.test(navigator.platform) ? '⌘' : 'Ctrl+'), []);
  return mod;
}
