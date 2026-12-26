import { useCallback, useRef, useState } from "react";
import type { Design } from "./types";

type State = { past: Design[]; present: Design; future: Design[] };
type Options = {
  /** false = live preview during a drag; the step was already saved with checkpoint(). */
  record?: boolean;
  /** Rapid changes with the same key (a slider, a colour picker) share one undo step. */
  key?: string;
};

const LIMIT = 80;

export function useHistory(initial: Design) {
  const [state, setState] = useState<State>({ past: [], present: initial, future: [] });
  const last = useRef<{ key: string; at: number } | null>(null);

  const apply = useCallback((fn: (d: Design) => Design, opts?: Options) => {
    const record = opts?.record !== false;
    let push = record;
    if (record) {
      const now = Date.now();
      if (opts?.key) {
        if (last.current && last.current.key === opts.key && now - last.current.at < 900) push = false;
        last.current = { key: opts.key, at: now };
      } else {
        last.current = null;
      }
    }
    setState((s) => {
      const next = fn(s.present);
      if (next === s.present) return s;
      return {
        past: push ? [...s.past.slice(-(LIMIT - 1)), s.present] : s.past,
        present: next,
        future: record ? [] : s.future,
      };
    });
  }, []);

  const checkpoint = useCallback(() => {
    last.current = null;
    setState((s) => ({ past: [...s.past.slice(-(LIMIT - 1)), s.present], present: s.present, future: [] }));
  }, []);

  const undo = useCallback(() => {
    last.current = null;
    setState((s) => {
      const prev = s.past[s.past.length - 1];
      if (!prev) return s;
      return { past: s.past.slice(0, -1), present: prev, future: [s.present, ...s.future] };
    });
  }, []);

  const redo = useCallback(() => {
    last.current = null;
    setState((s) => {
      const next = s.future[0];
      if (!next) return s;
      return { past: [...s.past, s.present], present: next, future: s.future.slice(1) };
    });
  }, []);

  return {
    design: state.present,
    apply,
    checkpoint,
    undo,
    redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}
