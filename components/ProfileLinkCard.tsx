'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { IconCheck, IconChevronRight, IconSend, IconUser } from '@/components/icons';
import { updateMe, type MemberSelfPayload } from '@/lib/member';
import { memberCode, normalizeUsername, profilePath, usernameError } from '@/lib/profile-url';

/**
 * Phase 35 — the member's public profile link. Default: /m/<code> (a serial
 * in registration order). The member may pick their own: /m/<username>.
 */
export default function ProfileLinkCard({
  member,
  onChange,
}: {
  member: MemberSelfPayload;
  onChange: (m: MemberSelfPayload) => void;
}) {
  const [origin, setOrigin] = useState('https://jonotarkotha.vercel.app');
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(member.username ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => setValue(member.username ?? ''), [member.username]);

  const path = profilePath(member);
  const host = origin.replace(/^https?:\/\//, '');
  const typed = normalizeUsername(value);
  const liveError = typed ? usernameError(typed) : null;

  async function save(next: string) {
    setSaving(true);
    setError('');
    setNote('');
    try {
      const updated = await updateMe({ username: next });
      onChange(updated);
      setEditing(false);
      setNote(next ? 'নতুন লিংক সেট হয়েছে' : 'ডিফল্ট কোড লিংকে ফিরে গেছে');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'সংরক্ষণ করা যায়নি');
    } finally {
      setSaving(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(origin + path);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — the link is visible */
    }
  }

  return (
    <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm" data-testid="profile-link">
      <h2 className="flex items-center gap-2.5 text-base font-bold text-ink">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
          <IconUser className="h-5 w-5" />
        </span>
        প্রোফাইল লিংক
      </h2>
      <p className="mt-1 text-xs text-ink-soft">এই লিংক শেয়ার করলে যে কেউ আপনার পাবলিক প্রোফাইল দেখতে পাবে।</p>

      <div className="mt-3 flex min-w-0 items-center gap-2 rounded-2xl bg-overlay py-1.5 pl-3.5 pr-1.5">
        <span className="block w-0 min-w-0 flex-1 truncate text-sm font-semibold text-ink" dir="ltr" title={origin + path}>
          {host}
          <span className="text-brand">{path}</span>
        </span>
        <button
          type="button"
          onClick={copy}
          className={`flex min-h-9 shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-bold transition ${
            copied ? 'bg-emerald-500 text-white' : 'bg-surface text-ink border border-line'
          }`}
        >
          {copied ? (
            <>
              <IconCheck className="h-3.5 w-3.5" /> কপি হয়েছে
            </>
          ) : (
            'কপি'
          )}
        </button>
      </div>
      <p className="mt-1.5 text-[11px] text-ink-soft">
        আপনার সদস্য কোড: <span className="font-bold text-ink" dir="ltr">{memberCode(member.id)}</span>
        {member.username ? ' — এই কোডের লিংকও কাজ করবে' : ''}
      </p>

      {!editing ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setError('');
              setNote('');
            }}
            className="min-h-11 rounded-2xl border border-brand/40 bg-brand/10 text-sm font-bold text-brand transition hover:bg-brand/15"
          >
            {member.username ? 'লিংক বদলান' : 'নিজের লিংক দিন'}
          </button>
          <Link
            href={path}
            className="flex min-h-11 items-center justify-center gap-1 rounded-2xl bg-overlay text-sm font-bold text-ink border border-line"
          >
            প্রোফাইল দেখুন <IconChevronRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-3 rounded-2xl bg-overlay p-3.5">
          <label className="text-xs font-bold text-ink-soft" htmlFor="jk-username">
            আপনার পছন্দের লিংক (ইংরেজিতে)
          </label>
          <div className="mt-1.5 flex min-w-0 items-center overflow-hidden rounded-xl border border-line bg-surface focus-within:border-brand">
            <span className="shrink-0 pl-3 text-sm text-ink-soft" dir="ltr">
              /m/
            </span>
            <input
              id="jk-username"
              dir="ltr"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={value}
              onChange={(e) => setValue(e.target.value.toLowerCase())}
              placeholder="যেমন: mazahar"
              maxLength={30}
              className="min-w-0 flex-1 bg-transparent px-1 py-3 text-[15px] text-ink outline-none placeholder:text-ink-soft/60"
            />
          </div>
          <p className={`mt-1.5 text-xs ${liveError ? 'text-red-500' : 'text-ink-soft'}`}>
            {liveError ?? 'ইংরেজি ছোট অক্ষর, সংখ্যা, . _ - (৩–৩০ অক্ষর)'}
          </p>
          {error && <p className="mt-1.5 text-xs font-semibold text-red-500">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={saving || !typed || !!liveError || typed === member.username}
              onClick={() => save(typed)}
              className="btn-gradient flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl text-sm font-bold text-white disabled:opacity-50"
            >
              <IconSend className="h-4 w-4" /> {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setValue(member.username ?? '');
                setError('');
              }}
              className="min-h-11 rounded-2xl bg-surface px-4 text-sm font-bold text-ink border border-line"
            >
              বাতিল
            </button>
          </div>
          {member.username && (
            <button
              type="button"
              disabled={saving}
              onClick={() => save('')}
              className="mt-2 w-full text-center text-xs font-bold text-ink-soft underline underline-offset-2"
            >
              নিজের লিংক মুছে ডিফল্ট কোড ({memberCode(member.id)}) ব্যবহার করুন
            </button>
          )}
        </div>
      )}
      {note && <p className="mt-2 text-xs font-semibold text-emerald-600">{note}</p>}
    </section>
  );
}
