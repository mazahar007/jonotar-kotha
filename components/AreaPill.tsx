'use client';

import { useRef, useState } from 'react';
import LocationPicker, { EMPTY_LOCATION, type LocationSelection } from './LocationPicker';
import type { AreaScope } from './AreaScope';
import Sheet from './ui/Sheet';
import { IconChevronDown } from './icons';
import { hasArea } from '@/lib/area-scope';

/** Choose one area in a sheet. `extra` holds quick choices such as "সব এলাকা". */
export function AreaSheet({ title, start, onPick, onClose, extra }: { title: string; start: LocationSelection | null; onPick(s: LocationSelection): void; onClose(): void; extra?: { label: string; run(): void }[] }) {
  const [draft, setDraft] = useState<LocationSelection>(start ?? EMPTY_LOCATION);
  return (
    <Sheet
      title={title}
      onClose={onClose}
      testId="area-sheet"
      footer={
        <button type="button" disabled={!hasArea(draft)} onClick={() => onPick(draft)} className="btn-gradient min-h-12 w-full rounded-xl text-base font-bold text-white disabled:opacity-50">
          এই এলাকা ঠিক আছে
        </button>
      }
    >
      {!!extra?.length && (
        <div className="mb-4 flex flex-wrap gap-2">
          {extra.map((x) => (
            <button key={x.label} type="button" onClick={x.run} className="jk-chip max-w-full">
              <span className="truncate">{x.label}</span>
            </button>
          ))}
        </div>
      )}
      <LocationPicker compact value={draft} onChange={setDraft} />
    </Sheet>
  );
}

/** The area of a home section as one button. */
export default function AreaPill({ scope }: { scope: AreaScope }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  if (scope.loading) return <span className="h-12 w-44 animate-pulse rounded-full bg-overlay" aria-hidden />;
  const done = (f: () => void) => () => {
    f();
    setOpen(false);
  };
  const label = scope.active ? scope.label : 'সব এলাকা';
  return (
    <>
      <button ref={btn} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`এলাকা: ${label}, বদলান`} className="jk-chip min-w-0 max-w-full !min-h-12" data-testid="area-pill">
        <span aria-hidden>📍</span>
        <span className="min-w-0 truncate">{label}</span>
        <IconChevronDown className="h-4 w-4 shrink-0 text-ink-soft" />
      </button>
      {open && (
        <AreaSheet
          title="কোন এলাকার খবর দেখবেন?"
          start={scope.sel}
          onClose={() => setOpen(false)}
          onPick={(s) => done(() => scope.pick(s))()}
          extra={[...(scope.active ? [{ label: '🇧🇩 সব এলাকা', run: done(scope.showAll) }] : []), ...(scope.changed && scope.homeArea ? [{ label: `🏠 আমার এলাকা: ${scope.homeLabel}`, run: done(scope.reset) }] : [])]}
        />
      )}
    </>
  );
}
