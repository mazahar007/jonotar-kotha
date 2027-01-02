'use client';

import { useState } from 'react';
import OtpStep from './OtpStep';
import { addEmailWithOtp, addPhoneWithOtp, type MemberSelfPayload, type OtpSendResponse } from '@/lib/member';

/**
 * যোগাযোগ ও যাচাই — add, change or verify the phone or the email on the
 * account. Nothing is saved until the 6-digit code sent to the NEW address
 * is entered, so a typo can never lock anyone out. Phone and email are
 * never shown to other people.
 */
export default function ContactEditor({
  kind,
  member,
  onSaved,
}: {
  kind: 'phone' | 'email';
  member: MemberSelfPayload;
  onSaved: (m: MemberSelfPayload) => void;
}) {
  const isPhone = kind === 'phone';
  const current = (isPhone ? member.phone : member.email) ?? '';
  const verified = isPhone ? member.phone_verified : member.email_verified;
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(current);
  const [sent, setSent] = useState<OtpSendResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const send = (v: string) => (isPhone ? addPhoneWithOtp(v) : addEmailWithOtp(v));

  async function start() {
    setError('');
    const v = value.trim();
    if (!v) return setError(isPhone ? 'মোবাইল নম্বর দিন' : 'ইমেইল দিন');
    if (v.toLowerCase() === current.toLowerCase() && verified) return setError('এটাই আপনার এখনকার যাচাই করা ঠিকানা');
    setBusy(true);
    try {
      setSent(await send(v));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'কোড পাঠানো যায়নি');
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    setSent(null);
    setError('');
    setValue(current);
  }

  const actionLabel = !current ? 'যোগ করুন' : verified ? 'বদলান' : 'যাচাই করুন';

  return (
    <div className="min-w-0 rounded-2xl bg-overlay p-4" data-testid={`contact-${kind}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-ink-soft">{isPhone ? 'মোবাইল নম্বর' : 'ইমেইল'}</p>
          <p className="mt-0.5 truncate font-bold text-ink" dir="ltr" style={{ textAlign: 'left' }}>
            {current || '—'}
          </p>
          <p className="mt-1 text-[13px]">
            {!current ? (
              <span className="text-ink-soft">যোগ করা হয়নি</span>
            ) : verified ? (
              <span className="font-semibold text-emerald-600">✓ যাচাই হয়েছে</span>
            ) : (
              <span className="font-semibold text-amber-600">⏳ কোড দেওয়া বাকি</span>
            )}
          </p>
        </div>
        {!open && (
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setDone('');
              setValue(verified ? '' : current);
            }}
            className={`min-h-10 shrink-0 rounded-xl px-4 text-sm font-bold transition ${
              verified ? 'border border-line bg-surface text-ink hover:bg-overlay-strong' : 'btn-gradient text-white'
            }`}
          >
            {actionLabel}
          </button>
        )}
      </div>

      {open && (
        <div className="mt-3 border-t border-line pt-3">
          {!sent ? (
            <>
              <label className="mb-1.5 block text-[13px] font-bold text-ink-soft">
                {isPhone ? (current && verified ? 'নতুন মোবাইল নম্বর' : 'মোবাইল নম্বর') : current && verified ? 'নতুন ইমেইল' : 'ইমেইল'}
              </label>
              <div className="flex gap-2">
                <input
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={isPhone ? '01XXXXXXXXX' : 'name@gmail.com'}
                  inputMode={isPhone ? 'tel' : 'email'}
                  type={isPhone ? 'tel' : 'email'}
                  autoCapitalize="none"
                  dir="ltr"
                  className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-3 text-[15px] text-ink outline-none focus:border-brand"
                />
                <button
                  type="button"
                  onClick={start}
                  disabled={busy}
                  className="min-h-12 shrink-0 rounded-xl btn-gradient px-4 text-sm font-bold text-white disabled:opacity-50"
                >
                  {busy ? '...' : 'কোড পাঠান'}
                </button>
              </div>
              <p className="mt-1.5 text-[13px] text-ink-soft">
                {isPhone ? 'নতুন নম্বরে SMS-এ ৬ সংখ্যার কোড যাবে।' : 'নতুন ইমেইলে ৬ সংখ্যার কোড যাবে।'} কোড মিললেই সেভ হবে।
              </p>
              {error && <p className="mt-2 text-sm font-semibold text-red-500">{error}</p>}
              <button type="button" onClick={close} className="mt-2 min-h-11 w-full text-sm font-bold text-ink-soft">
                বাতিল
              </button>
            </>
          ) : (
            <OtpStep
              destination={sent.destination}
              channel={sent.channel}
              purpose="verify_phone"
              initialDemo={sent.demo}
              initialDemoCode={sent.demo_code}
              onResend={() => send(value.trim())}
              onCancel={() => setSent(null)}
              onVerified={(m) => {
                onSaved(m);
                setDone(isPhone ? 'মোবাইল নম্বর যাচাই হয়ে সেভ হয়েছে' : 'ইমেইল যাচাই হয়ে সেভ হয়েছে');
                setOpen(false);
                setSent(null);
              }}
            />
          )}
        </div>
      )}
      {done && <p className="mt-2 text-sm font-semibold text-emerald-600">✓ {done}</p>}
    </div>
  );
}
