'use client';

import { useState } from 'react';
import { bnNum } from '@/lib/time';

/** Minimal CSV reader (quoted fields, "" escapes, CRLF) → objects keyed by the header row. */
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [head, ...body] = rows;
  if (!head) return [];
  return body.filter((r) => r.some((x) => x.trim())).map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])));
}

const BATCH = 500;

/**
 * Admin: import the DGHS Facility Registry CSV (bd-health-db *_facilities.csv).
 * Rows go in as "DGHS রেজিস্ট্রি — যাচাই করা হয়নি"; a row already imported is
 * replaced with the newer data, and nothing the admin added is changed.
 */
export default function AdminRegistryImport({ onDone }: { onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(file: File) {
    setBusy(true);
    setStatus(null);
    try {
      const rows = parseCsv(await file.text());
      if (!rows.length || !('Registry ID' in rows[0])) throw new Error('এই ফাইলে DGHS রেজিস্ট্রির কলাম (Registry ID) নেই');
      let saved = 0;
      let skipped = 0;
      let matched = 0;
      for (let i = 0; i < rows.length; i += BATCH) {
        setStatus({ ok: true, text: `${bnNum(Math.min(i + BATCH, rows.length))} / ${bnNum(rows.length)} পাঠানো হচ্ছে…` });
        const res = await fetch('/api/admin/health/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rows: rows.slice(i, i + BATCH) }),
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(`${bnNum(i)} সারির পরে থেমে গেছে: ${d.error || 'ইমপোর্ট করা যায়নি'}`);
        saved += d.saved ?? 0;
        skipped += d.skipped ?? 0;
        matched += d.matched_verified ?? 0;
      }
      setStatus({
        ok: true,
        text: `শেষ: ${bnNum(rows.length)}টি সারির মধ্যে যোগ/হালনাগাদ হয়েছে ${bnNum(saved)}টি${matched ? `, আপনার যাচাই করা তালিকায় আগে থেকেই আছে বলে বাদ ${bnNum(matched)}টি` : ''}${skipped ? `, নাম/আইডি না থাকায় বাদ ${bnNum(skipped)}টি` : ''}।`,
      });
      onDone?.();
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : 'ইমপোর্ট করা যায়নি' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-3.5 text-xs leading-relaxed text-ink-soft" data-testid="health-registry-import">
      <p>
        🗂️ <b className="text-ink">DGHS রেজিস্ট্রি ইমপোর্ট (CSV)</b> — সরকারি ফ্যাসিলিটি রেজিস্ট্রির ফাইল থেকে প্রতিষ্ঠান যোগ হবে, পাবলিক পেজে “যাচাই করা হয়নি” লেবেলসহ। একই প্রতিষ্ঠান আবার এলে নতুন তথ্য দিয়ে বদলে যাবে, আর আপনার নিজের যোগ করা তথ্য বদলাবে না।
      </p>
      <label className={`mt-2 inline-flex min-h-10 cursor-pointer items-center rounded-xl bg-overlay px-4 text-sm font-bold text-ink ${busy ? 'pointer-events-none opacity-50' : ''}`}>
        {busy ? 'ইমপোর্ট চলছে…' : 'CSV ফাইল বেছে নিন'}
        <input
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) run(f);
          }}
        />
      </label>
      {status && <p className={`mt-2 text-sm font-semibold ${status.ok ? 'text-emerald-600' : 'text-red-500'}`}>{status.text}</p>}
    </div>
  );
}
