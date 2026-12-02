'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export interface ConfirmOptions {
  /** Bold question line. Default: "আপনি কি মুছতে চাচ্ছেন?" */
  title?: string;
  /** Detail line, e.g. which item and what else disappears with it. */
  message?: string;
  /** Default: "হ্যাঁ, মুছুন" */
  confirmLabel?: string;
  /** Default: "না" */
  cancelLabel?: string;
}

type Ask = (opts?: ConfirmOptions | string) => Promise<boolean>;

const ConfirmContext = createContext<Ask | null>(null);

/**
 * Admin-wide "আপনি কি মুছতে চাচ্ছেন? — না / হ্যাঁ" dialog.
 * `const ask = useConfirm(); if (!(await ask('…'))) return;`
 * Replaces the browser's plain confirm(). "না" is focused first, Esc and a
 * click outside also mean "না" — only an explicit "হ্যাঁ" deletes.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const noBtn = useRef<HTMLButtonElement | null>(null);

  const ask = useCallback<Ask>((o) => {
    const normalized: ConfirmOptions = typeof o === 'string' ? { message: o } : o ?? {};
    return new Promise<boolean>((resolve) => {
      // A second request while one is open counts as "না" for the first.
      resolver.current?.(false);
      resolver.current = resolve;
      setOpts(normalized);
    });
  }, []);

  const close = useCallback((answer: boolean) => {
    resolver.current?.(answer);
    resolver.current = null;
    setOpts(null);
  }, []);

  useEffect(() => {
    if (!opts) return;
    noBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [opts, close]);

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {opts && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          onClick={() => close(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-line bg-surface p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-2xl" aria-hidden>
              🗑️
            </span>
            <h2 id="confirm-title" className="mt-4 text-xl font-bold text-ink">
              {opts.title ?? 'আপনি কি মুছতে চাচ্ছেন?'}
            </h2>
            {opts.message && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{opts.message}</p>}
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                ref={noBtn}
                type="button"
                onClick={() => close(false)}
                className="min-h-12 rounded-2xl border border-line-strong bg-overlay text-sm font-bold text-ink transition hover:bg-overlay-strong"
              >
                {opts.cancelLabel ?? 'না'}
              </button>
              <button
                type="button"
                onClick={() => close(true)}
                className="btn-danger min-h-12 rounded-2xl text-sm font-bold"
              >
                {opts.confirmLabel ?? 'হ্যাঁ, মুছুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): Ask {
  const ctx = useContext(ConfirmContext);
  // Outside a provider fall back to the browser dialog so nothing ever deletes silently.
  return ctx ?? (async (o) => window.confirm(typeof o === 'string' ? o : o?.message ?? o?.title ?? 'মুছে ফেলবেন?'));
}
