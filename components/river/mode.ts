/** 3D or plain: one answer for the whole home page, remembered on its own (the 3D views inside the sections have their own switch, `jk_3d`). */
import { useSyncExternalStore } from 'react';

export type Mode = 'wait' | '3d' | 'flat';
const KEY = 'jk_home3d';
let mode: Mode = 'wait';
const subs = new Set<() => void>();
export const setMode = (m: Mode, remember = false) => {
  mode = m;
  if (remember)
    try {
      localStorage.setItem(KEY, m === 'flat' ? '0' : '1');
    } catch {
      /* private window */
    }
  subs.forEach((f) => f());
};
export const useMode = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => mode,
    () => 'wait' as Mode,
  );
/** Plain by itself for data saver, very slow lines, "less motion" and devices without WebGL. The visitor's own choice wins. */
export function firstMode(): Mode {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* private window */
  }
  if (saved === '0') return 'flat';
  const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (saved !== '1' && (net?.saveData || /2g/.test(net?.effectiveType ?? '') || matchMedia('(prefers-reduced-motion: reduce)').matches)) return 'flat';
  return '3d';
}
