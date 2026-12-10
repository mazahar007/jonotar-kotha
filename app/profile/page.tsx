'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import MemberOtpLogin from '@/components/MemberOtpLogin';
import PhoneVerify from '@/components/PhoneVerify';
import ProfileLinkCard from '@/components/ProfileLinkCard';
import ProfilePoints from '@/components/ProfilePoints';
import PushSubscribeToggle from '@/components/PushSubscribeToggle';
import TrustedContacts from '@/components/TrustedContacts';
import LocationPicker, { EMPTY_LOCATION, type LocationSelection } from '@/components/LocationPicker';
import { IconCheck, IconChevronRight, IconHome, IconLock, IconLogout, IconPin, IconShield, IconUser, IconUsers } from '@/components/icons';
import { logoutMember, updateMe, useMember } from '@/lib/member';

import { InstallAppButton } from '@/components/PwaClient';

export default function ProfilePage() {
  const { member, setMember } = useMember();
  const [editingArea, setEditingArea] = useState(false);
  const [newCurrent, setNewCurrent] = useState<LocationSelection>(EMPTY_LOCATION);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (member) setNewCurrent(member.current);
  }, [member]);

  async function saveArea() {
    setSaving(true);
    setMsg('');
    try {
      const updated = await updateMe({ current: newCurrent });
      setMember(updated);
      setEditingArea(false);
      setMsg('বর্তমান এলাকা আপডেট হয়েছে');
    } catch {
      setMsg('আপডেট করা যায়নি');
    } finally {
      setSaving(false);
    }
  }

  async function toggleVisible() {
    if (!member) return;
    try {
      const updated = await updateMe({ is_visible: !member.is_visible });
      setMember(updated);
    } catch {
      /* ignore */
    }
  }

  async function doLogout() {
    await logoutMember();
    setMember(null);
  }

  return (
    <>
      <main className="mx-auto w-full max-w-5xl px-4 pb-10 pt-4">
        {member === undefined ? (
          <div className="space-y-4" aria-label="লোড হচ্ছে">
            <div className="h-44 animate-pulse rounded-3xl bg-overlay" />
            <div className="h-40 animate-pulse rounded-3xl bg-overlay" />
          </div>
        ) : member ? (
          <>
            {/* ---- profile hero ---- */}
            <section className="relative overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_2px_16px_rgba(0,0,0,0.06)]">
              <div aria-hidden className="btn-gradient h-24 w-full sm:h-28" />
              <div className="relative px-5 pb-5">
                <div className="-mt-10 flex items-end justify-between gap-3">
                  <span className="btn-gradient flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-3xl font-bold text-white" style={{ boxShadow: '0 0 0 4px var(--surface)' }}>
                    {member.name.charAt(0)}
                  </span>
                  <Link
                    href="/dashboard"
                    className="mb-1 flex min-h-10 items-center gap-1 rounded-full bg-overlay px-4 text-xs font-bold text-ink border border-line transition hover:bg-overlay-strong"
                  >
                    ড্যাশবোর্ড <IconChevronRight className="h-4 w-4" />
                  </Link>
                </div>
                <h1 className="mt-3 truncate text-xl font-bold text-ink">{member.name}</h1>
                {member.phone && <p className="text-sm text-ink-soft" dir="ltr" style={{ textAlign: 'left' }}>{member.phone}</p>}
                {member.email && <p className="truncate text-sm text-ink-soft">{member.email}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-300">
                    <IconUser className="h-3.5 w-3.5" /> নিবন্ধিত সদস্য
                  </span>
                  {/* Phase 13 — verification status chip */}
                  {member.account_status === 'verified' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                      <IconCheck className="h-3.5 w-3.5" /> ভেরিফাইড
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
                      ⏳ আনভেরিফাইড — ফোন যাচাই করুন
                    </span>
                  )}
                </div>
              </div>
            </section>

            <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
              <div className="min-w-0 space-y-4">
                {/* ---- my area ---- */}
                <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
                  <SectionTitle icon={<IconPin className="h-5 w-5" />} tone="bg-emerald-500/15 text-emerald-300" title="আমার এলাকা" />
                  <div className="mt-4 grid gap-2.5">
                    <AreaRow label="নিজ এলাকা" value={member.home_breadcrumb} icon={<IconHome className="h-4 w-4" />} />
                    <AreaRow label="বর্তমান এলাকা" value={member.current_breadcrumb} icon={<IconPin className="h-4 w-4" />} />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-ink-soft">
                    বর্তমান এলাকা আপনার নিজের দেওয়া তথ্য — GPS দিয়ে নেওয়া নয়।
                  </p>

                  {!editingArea ? (
                    <button
                      onClick={() => setEditingArea(true)}
                      className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-brand/40 bg-brand/10 text-sm font-bold text-brand transition hover:bg-brand/15"
                    >
                      <IconPin className="h-4 w-4" /> বর্তমান এলাকা বদলান
                    </button>
                  ) : (
                    <div className="mt-4 rounded-2xl bg-overlay p-3.5">
                      <LocationPicker value={newCurrent} onChange={setNewCurrent} />
                      <div className="mt-3 flex gap-2">
                        <button
                          onClick={saveArea}
                          disabled={saving}
                          className="min-h-12 flex-1 rounded-2xl btn-gradient text-sm font-bold text-white disabled:opacity-50"
                        >
                          {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
                        </button>
                        <button
                          onClick={() => setEditingArea(false)}
                          className="min-h-12 rounded-2xl bg-surface px-5 text-sm font-bold text-ink border border-line"
                        >
                          বাতিল
                        </button>
                      </div>
                    </div>
                  )}
                  {msg && <p className="mt-3 text-sm font-semibold text-emerald-300">{msg}</p>}

                  {/* Phase 13 — phone verification / add-phone for email-only accounts */}
                  <PhoneVerify member={member} onVerified={(m) => setMember(m)} />
                </section>

                <ProfileLinkCard member={member} onChange={setMember} />

                {/* ---- settings ---- */}
                <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
                  <SectionTitle icon={<IconShield className="h-5 w-5" />} tone="bg-violet-500/15 text-violet-300" title="সেটিংস ও গোপনীয়তা" />
                  <div className="mt-4">
                    <SwitchRow
                      on={!!member.is_visible}
                      onClick={toggleVisible}
                      title="এলাকার সদস্যদের কাছে আমাকে দেখান"
                      desc={
                        member.is_visible
                          ? 'চালু — আপনার এলাকার মানুষ আপনার বর্তমান এলাকা দেখতে পাবেন'
                          : 'বন্ধ — শুধু সংখ্যায় গণনা হবে, নাম দেখা যাবে না'
                      }
                    />
                  </div>
                  <div className="mt-3 [&>div]:border-0 [&>div]:bg-overlay [&>div]:p-4 [&>div]:shadow-none">
                    <PushSubscribeToggle memberId={member.id} />
                  </div>
                  <div className="mt-3">
                    <InstallAppButton />
                  </div>
                </section>
              </div>

              <div className="min-w-0 space-y-4 [&>section]:mt-0">
                {/* Phase 15 — পয়েন্ট, ব্যাজ, অর্জিত/কাটা তালিকা, লিডারবোর্ড টগল */}
                <ProfilePoints member={member} onMemberChange={setMember} />
                <TrustedContacts />
              </div>
            </div>
          </>
        ) : (
          <>
            <section className="relative overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
              <div aria-hidden className="btn-gradient h-20 w-full" />
              <div className="px-5 pb-5">
                <span className="-mt-9 flex h-[72px] w-[72px] items-center justify-center rounded-full bg-overlay-strong text-ink" style={{ boxShadow: '0 0 0 4px var(--surface)' }}>
                  <IconUser className="h-8 w-8" />
                </span>
                <h1 className="mt-3 text-xl font-bold text-ink">স্বাগতম, নাগরিক</h1>
                <p className="text-sm text-ink-soft">সদস্য হলে পয়েন্ট, জরিপ আর এলাকার মানুষ — সব এক জায়গায়</p>
              </div>
            </section>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <Link href="/register" className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sky-500/15 text-sky-300">
                  <IconUsers className="h-6 w-6" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-bold text-ink">নিবন্ধন</span>
                  <span className="block text-xs text-ink-soft">সদস্য হয়ে জরিপে ভোট দিন, এলাকার মানুষ দেখুন</span>
                </span>
                <IconChevronRight className="h-5 w-5 text-ink-soft" />
              </Link>
              <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
                <span className="block text-sm font-bold text-ink">আগে থেকে নিবন্ধিত?</span>
                <span className="block text-xs text-ink-soft">মোবাইল নম্বর বা ইমেইলে পাঠানো কোড দিয়ে প্রবেশ করুন</span>
                <div className="mt-2.5">
                  <MemberOtpLogin />
                </div>
              </div>
            </div>
            <div className="mt-4">
              <PushSubscribeToggle memberId={null} />
            </div>
            <div className="mt-3">
              <InstallAppButton />
            </div>
          </>
        )}

        {/* ---- quick links: one grouped list ---- */}
        <section className="mt-4 overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
          <p className="px-5 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-ink-soft">আরও</p>
          <div className="[&>*+*]:border-t [&>*+*]:border-line">
            <MenuRow href="/amar-elaka" icon={<IconPin className="h-5 w-5" />} tone="bg-emerald-500/15 text-emerald-300" title="আমার এলাকার মানুষ" desc="কে নিজ এলাকায়, কে অন্য এলাকায় আছেন" />
            <MenuRow href="/surveys" icon={<IconCheck className="h-5 w-5" />} tone="bg-amber-500/15 text-amber-300" title="এলাকার জরিপ" desc="আপনার এলাকার জরিপে মতামত দিন" />
            <MenuRow href="/locker" icon={<IconLock className="h-5 w-5" />} tone="bg-sky-500/15 text-sky-300" title="প্রমাণ লকার" desc="এনক্রিপ্টেড প্রমাণ দেখুন" />
            <MenuRow href="/family" icon={<IconShield className="h-5 w-5" />} tone="bg-red-500/15 text-red-300" title="সাহায্য" desc="জরুরি হটলাইন: ৯৯৯ · ১০৯ · ৩৩৩" />
          </div>
        </section>

        {member && (
          <button
            onClick={doLogout}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/5 text-sm font-bold text-red-300 transition hover:bg-red-500/10"
          >
            <IconLogout className="h-4 w-4" /> লগআউট
          </button>
        )}

        <p className="mt-8 text-center text-xs text-ink-soft">জনতার কথা · ময়মনসিংহ</p>
      </main>
      <BottomNav />
    </>
  );
}

function SectionTitle({ icon, tone, title }: { icon: React.ReactNode; tone: string; title: string }) {
  return (
    <h2 className="flex items-center gap-2.5 text-base font-bold text-ink">
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone}`}>{icon}</span>
      {title}
    </h2>
  );
}

function AreaRow({ label, value, icon }: { label: string; value?: string | null; icon: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-overlay p-3.5">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-brand border border-line">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-ink-soft">{label}</span>
        <span className="block text-sm font-bold leading-snug text-ink">{value || 'দেওয়া হয়নি'}</span>
      </span>
    </div>
  );
}

function SwitchRow({ on, onClick, title, desc }: { on: boolean; onClick: () => void; title: string; desc: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl bg-overlay p-4 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-ink">{title}</span>
        <span className="mt-0.5 block text-xs leading-snug text-ink-soft">{desc}</span>
      </span>
      <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? 'bg-emerald-500' : 'bg-ink-soft/30'}`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-7' : 'left-1'}`} />
      </span>
    </button>
  );
}

function MenuRow({ href, icon, tone, title, desc }: { href: string; icon: React.ReactNode; tone: string; title: string; desc: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-overlay">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-ink">{title}</span>
        <span className="block truncate text-xs text-ink-soft">{desc}</span>
      </span>
      <IconChevronRight className="h-5 w-5 shrink-0 text-ink-soft" />
    </Link>
  );
}
