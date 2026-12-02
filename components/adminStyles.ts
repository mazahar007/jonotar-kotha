/**
 * Shared admin button styles so every list and form looks the same:
 * এডিট = green, মুছুন = red, বাতিল = light red. (Light-theme contrast is handled by
 * the text-emerald-300 / text-red-300 overrides in globals.css.)
 */
export const BTN_EDIT =
  'shrink-0 rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 ring-1 ring-inset ring-emerald-500/25 transition hover:bg-emerald-500/25';
export const BTN_DELETE =
  'shrink-0 rounded-full bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-300 ring-1 ring-inset ring-red-500/25 transition hover:bg-red-500/25';

/** Same buttons on the blue-violet "selected row" background: solid so they stay readable. */
export const BTN_EDIT_ON_SELECTED =
  'shrink-0 rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-400';
export const BTN_DELETE_ON_SELECTED =
  'shrink-0 rounded-full bg-red-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-400';

/** বাতিল — light red; add your own size/padding classes. */
export const BTN_CANCEL =
  'border border-red-500/30 bg-red-500/10 font-bold text-red-300 transition hover:bg-red-500/20 disabled:opacity-50';
