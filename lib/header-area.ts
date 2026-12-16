'use client';

import { useSyncExternalStore } from 'react';

/**
 * "হেডারে আমার এলাকা দেখান" — a switch in the member's নিজ ও বর্তমান এলাকা tab.
 * It is a per-device choice (kept in this browser), on by default.
 */
const KEY = 'jk_header_area';
const EVT = 'jk-header-area';

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
}

export function setHeaderArea(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* private mode: the switch still works until reload */
  }
  window.dispatchEvent(new Event(EVT));
}

export function useHeaderArea(): boolean {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVT, cb);
      window.addEventListener('storage', cb);
      return () => {
        window.removeEventListener(EVT, cb);
        window.removeEventListener('storage', cb);
      };
    },
    read,
    () => true
  );
}
