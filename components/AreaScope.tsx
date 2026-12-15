'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import LocationPicker, { EMPTY_LOCATION, type LocationSelection } from './LocationPicker';
import { areaQuery, hasArea, inArea } from '@/lib/area-scope';
import { useMember } from '@/lib/member';
import type { Report } from '@/lib/types';

/**
 * Which area's reports to show.
 *  - logged-in member → their registered (home) area by default;
 *  - guest            → no area: the latest reports from everywhere;
 *  - either can pick another বিভাগ / জেলা / উপজেলা / থানা / ইউনিয়ন, or "সব এলাকা".
 */
/** `storageKey` keeps each list's choice apart (reports, roads, admin roads). */
export function useAreaScope(SCOPE_KEY = 'jk_report_area') {
  const { member } = useMember();
  const [custom, setCustom] = useState<LocationSelection | null>(null);
  const [everywhere, setEverywhere] = useState(false);
  const [customLabel, setCustomLabel] = useState('');

  // The visitor's own choice survives a reload (this browser only).
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SCOPE_KEY) || 'null');
      if (saved?.mode === 'all') setEverywhere(true);
      else if (saved?.mode === 'custom' && hasArea(saved.sel)) {
        setCustom(saved.sel);
        if (typeof saved.label === 'string') setCustomLabel(saved.label);
      }
    } catch {
      /* ignore */
    }
    setRestored(true);
  }, []);
  const remember = (v: unknown) => {
    try {
      if (v == null) localStorage.removeItem(SCOPE_KEY);
      else localStorage.setItem(SCOPE_KEY, JSON.stringify(v));
    } catch {
      /* ignore */
    }
  };
  useEffect(() => {
    if (restored && custom && customLabel) remember({ mode: 'custom', sel: custom, label: customLabel });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customLabel]);

  const loading = member === undefined || !restored;
  const homeArea = member && hasArea(member.home) ? member.home : null;
  const sel: LocationSelection | null = everywhere ? null : custom ?? homeArea;
  const active = hasArea(sel);
  const label = everywhere ? '' : custom ? customLabel || 'নির্বাচিত এলাকা' : homeArea ? member?.home_breadcrumb || 'আপনার এলাকা' : '';

  useEffect(() => {
    if (!custom || !hasArea(custom)) return;
    let alive = true;
    fetch(`/api/roads/quick-post?${areaQuery(custom)}`)
      .then((r) => r.json())
      .then((d) => alive && setCustomLabel(typeof d?.label === 'string' ? d.label : ''))
      .catch(() => alive && setCustomLabel(''));
    return () => {
      alive = false;
    };
  }, [custom]);

  const pick = useCallback((s: LocationSelection) => {
    setEverywhere(false);
    setCustomLabel('');
    setCustom(s);
    remember({ mode: 'custom', sel: s });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const showAll = useCallback(() => {
    setCustom(null);
    setEverywhere(true);
    remember({ mode: 'all' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const reset = useCallback(() => {
    setCustom(null);
    setEverywhere(false);
    remember(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    loading,
    isMember: !!member,
    homeArea,
    homeLabel: member?.home_breadcrumb || '',
    sel,
    active,
    label,
    /** the user moved away from the default */
    changed: everywhere || custom !== null,
    pick,
    showAll,
    reset,
    matches: (r: Pick<Report, 'division_id' | 'district_id' | 'upazila_id' | 'thana_id' | 'union_id'>) => inArea(r, sel),
  };
}
export type AreaScope = ReturnType<typeof useAreaScope>;

/** Compact "📍 area · বদলান" bar with an expandable বিভাগ→ইউনিয়ন picker. */
export default function AreaScopeBar({ scope, compact = false, noun = 'রিপোর্ট' }: { scope: AreaScope; compact?: boolean; noun?: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<LocationSelection>(EMPTY_LOCATION);
  const touched = useRef(false);
  if (scope.loading) return <div className="h-14 animate-pulse rounded-2xl bg-overlay" aria-hidden />;

  const title = scope.active
    ? scope.changed
      ? 'নির্বাচিত এলাকা'
      : 'আপনার এলাকা'
    : scope.isMember
      ? 'সব এলাকা'
      : 'সব এলাকার সর্বশেষ';

  return (
    <div className="rounded-2xl border border-line bg-surface p-3 sm:p-4" data-testid="area-scope">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-lg" aria-hidden>
          📍
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-ink-soft">{title}</p>
          <p className="truncate text-sm font-bold text-ink" data-testid="area-scope-label">
            {scope.active ? scope.label : 'বাংলাদেশের সব এলাকা'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDraft(scope.sel ?? EMPTY_LOCATION);
            touched.current = false;
            setOpen((v) => !v);
          }}
          aria-expanded={open}
          data-testid="area-scope-change"
          className="min-h-10 shrink-0 rounded-xl bg-overlay px-3.5 text-sm font-bold text-ink transition active:scale-95"
        >
          {open ? 'বন্ধ' : compact ? 'বদলান' : 'এলাকা বদলান'}
        </button>
      </div>

      {open && (
        <div
          className="mt-3 space-y-3 border-t border-line pt-3"
          // the picker pre-fills itself when it opens; only the visitor's own picks apply
          onPointerDownCapture={() => (touched.current = true)}
          onKeyDownCapture={() => (touched.current = true)}
        >
          <LocationPicker
            compact
            value={draft}
            onChange={(v) => {
              setDraft(v);
              // applied at once — the list and the one-tap post follow right away
              if (touched.current && hasArea(v)) scope.pick(v);
            }}
          />
          <p className="text-[11px] text-ink-soft">বাছাই করলেই তালিকা আর এক ট্যাপে পোস্টের এলাকা সাথে সাথে বদলে যাবে।</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!hasArea(draft)}
              onClick={() => {
                scope.pick(draft);
                setOpen(false);
              }}
              className="btn-gradient min-h-11 flex-1 rounded-xl px-4 text-sm font-bold text-white disabled:opacity-50"
              aria-label={`এই এলাকার ${noun} দেখুন`}
            >
              ✓ ঠিক আছে
            </button>
            <button
              type="button"
              onClick={() => {
                scope.showAll();
                setOpen(false);
              }}
              className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-ink"
            >
              সব এলাকা
            </button>
          </div>
        </div>
      )}

      {!open && scope.changed && scope.homeArea && (
        <button type="button" onClick={scope.reset} className="mt-2.5 text-xs font-bold text-brand underline underline-offset-2" data-testid="area-scope-reset">
          ↩︎ আমার এলাকায় ফিরুন ({scope.homeLabel})
        </button>
      )}
    </div>
  );
}
