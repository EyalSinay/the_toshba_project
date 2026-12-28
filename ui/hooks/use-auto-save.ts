'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { toErrorMessage } from '@/ui/lib/api';

export type SaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error';

interface AutoSaveOptions {
  /** Sends what is on the screen now. What it resolves to is not used. */
  save: () => Promise<unknown>;
  /** Holds saving back until everything `save` sends has loaded. */
  ready?: boolean;
  delayMs?: number;
  /** Called after the page was left and its last save ended, if anything was saved. */
  onLeave?: () => void;
}

/**
 * Saves a moment after the last change, and once more when leaving the page
 * within the app. Requests never overlap: changes made during a save go out
 * together after it, so an older text can't overwrite a newer one.
 */
export function useAutoSave({ save, ready = true, delayMs = 1500, onLeave }: AutoSaveOptions) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [error, setError] = useState('');

  const saveRef = useRef(save);
  const readyRef = useRef(ready);
  const onLeaveRef = useRef(onLeave);
  const isDirty = useRef(false);
  const hasSaved = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inFlight = useRef<Promise<unknown> | null>(null);

  useLayoutEffect(() => {
    saveRef.current = save;
    readyRef.current = ready;
    onLeaveRef.current = onLeave;
  });

  /** Saves right away if anything changed. Rejects when the save fails. */
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    while (inFlight.current) await inFlight.current;
    if (!isDirty.current) return;

    isDirty.current = false;
    setStatus('saving');
    const request = saveRef.current();
    inFlight.current = request
      .catch(() => {})
      .finally(() => {
        inFlight.current = null;
      });
    try {
      await request;
      hasSaved.current = true;
      setError('');
      setStatus(isDirty.current ? 'unsaved' : 'saved');
    } catch (cause) {
      isDirty.current = true;
      setError(toErrorMessage(cause));
      setStatus('error');
      throw cause;
    }
  }, []);

  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      // The failure is already shown through `error`.
      if (readyRef.current) flush().catch(() => {});
    }, delayMs);
  }, [flush, delayMs]);

  /** Reports a change. */
  const touch = useCallback(() => {
    isDirty.current = true;
    setStatus((current) => (current === 'saving' ? current : 'unsaved'));
    schedule();
  }, [schedule]);

  /** Gives up unsaved changes, for a document that is about to be deleted. */
  const discard = useCallback(() => {
    clearTimeout(timer.current);
    isDirty.current = false;
    setStatus('idle');
  }, []);

  useEffect(() => {
    if (ready && isDirty.current) schedule();
  }, [ready, schedule]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      const lastSave = readyRef.current ? flush().catch(() => {}) : Promise.resolve();
      void lastSave.then(() => {
        if (hasSaved.current) onLeaveRef.current?.();
      });
    },
    [flush],
  );

  const isUnsaved = status === 'unsaved' || status === 'saving' || status === 'error';
  return {
    status,
    error,
    touch,
    flush,
    discard,
    /** Closing the tab now would lose changes. */
    isUnsaved,
    /** So would a link in the app, although leaving saves once more. */
    isStuck: status === 'error' || (isUnsaved && !ready),
  };
}
