'use client';

import { ListSkeleton, PageSkeleton } from '@/components/Skeleton';
import { areaFilled, areaMissing, isAreaComplete } from '@/lib/area-complete';
import { setHeaderArea, useHeaderArea } from '@/lib/header-area';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import BottomNav from '@/components/BottomNav';
import LocationPicker, { EMPTY_LOCATION, type LocationSelection } from '@/components/LocationPicker';
import ShareProfileButton from '@/components/ShareProfileButton';
import ChatWindow from '@/components/ChatWindow';
import MemberInbox from '@/components/dm/MemberInbox';
import MyAgroHubPanel from '@/components/agro/MyAgroHubPanel';
import ReportForm from '@/components/ReportForm';
import AmarElakaPanel from '@/components/AmarElakaPanel';
import {
  IconBell,
  IconCamera,
  IconCheck,
  IconChevronRight,
  IconHome,
  IconLogout,
  IconMegaphone,
  IconPin,
  IconSend,
  IconShield,
  IconStar,
  IconUser,
} from '@/components/icons';
import { BTN_CANCEL } from '@/components/adminStyles';
import { getStoredToken, logoutMember, updateMe, useMember, type MemberSelfPayload } from '@/lib/member';
import { uploadImage } from '@/lib/image-client';
import { profilePath } from '@/lib/profile-url';
import ProfileLinkCard from '@/components/ProfileLinkCard';
import ContactEditor from '@/components/ContactEditor';
import ProfilePoints from '@/components/ProfilePoints';
import PushSubscribeToggle from '@/components/PushSubscribeToggle';
import TrustedContacts from '@/components/TrustedContacts';
import { InstallAppButton } from '@/components/PwaClient';
import { bnNum, timeAgoBn } from '@/lib/time';
import { MODERATION_LABEL, type MemberProfile, type Report, type SurveyWithState } from '@/lib/types';
import Select from '@/components/Select';

type Tab = 'home' | 'info' | 'area' | 'photos' | 'reports' | 'account' | 'new' | 'people' | 'chat' | 'messages' | 'agro' | 'surveys' | 'settings';

const inputCls =
  'w-full rounded-xl border border-line bg-overlay px-3.5 pb-2 pt-5 text-sm text-ink outline-none transition focus:border-brand focus:bg-surface';
const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDER = ['পুরুষ', 'নারী', 'অন্যান্য'];

/** A text field with its label sitting inside the box (mzsalumni style). */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="relative block">
      <span className="pointer-events-none absolute left-3.5 top-1.5 text-[11px] font-semibold text-ink-soft">{label}</span>
      {children}
    </label>
  );
}

function Avatar({ m, size }: { m: MemberSelfPayload; size: string }) {
  return m.profile?.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={m.profile.avatar_url} alt={m.name} className={`${size} shrink-0 rounded-full object-cover`} />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full btn-gradient font-bold text-white`}>{m.name.charAt(0)}</span>
  );
}


/**
 * সদস্য ড্যাশবোর্ড — mzsalumni.vercel.app/dashboard style: member menu on the
 * left, cover + photo + name on top, a dark "profile progress" card with the
 * steps, and a light card with the selected step's form.
 */
function Dashboard() {
  const router = useRouter();
  const params = useSearchParams();
  const { member, setMember } = useMember();
  const initialTab = (params.get('tab') as Tab) || 'home';
  const [tab, setTab] = useState<Tab>(['home', 'info', 'area', 'photos', 'reports', 'account', 'new', 'people', 'chat', 'messages', 'agro', 'surveys', 'settings'].includes(initialTab) ? initialTab : 'home');
  const panelRef = useRef<HTMLDivElement | null>(null);
  // Unread admin replies (refreshed every 20 s; cleared when the chat opens).
  const [chatUnread, setChatUnread] = useState(0);
  // Unread messages from other members (member ↔ member chat).
  const [dmUnread, setDmUnread] = useState(0);
  const initialThread = Number(params.get('t')) || null;
  const [reports, setReports] = useState<Report[] | null>(null);

  useEffect(() => {
    if (member === null) router.replace('/signin?returnTo=/dashboard');
  }, [member, router]);

  useEffect(() => {
    if (!member) return;
    if (tab === 'chat') {
      setChatUnread(0);
      return;
    }
    const check = () =>
      fetch('/api/members/me/messages?count=1', { cache: 'no-store', headers: (() => { const t = getStoredToken(); return t ? { 'x-member-token': t } : undefined; })() })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setChatUnread(Number(d.unread) || 0))
        .catch(() => {});
    check();
    const id = window.setInterval(check, 20000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member?.id, tab]);

  // member ↔ member unread badge (the inbox itself reports while it is open)
  useEffect(() => {
    if (!member || tab === 'messages') return;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      const t = getStoredToken();
      fetch('/api/dm?count=1', { cache: 'no-store', headers: t ? { 'x-member-token': t } : undefined })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setDmUnread(Number(d.unread) || 0))
        .catch(() => {});
    };
    check();
    const id = window.setInterval(check, 30000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member?.id, tab]);

  const loadReports = useCallback(() => {
    return fetch('/api/members/me/reports', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setReports(Array.isArray(d) ? d : []))
      .catch(() => setReports([]));
  }, []);
  useEffect(() => {
    if (member) loadReports();
  }, [member, loadReports]);

  function go(t: Tab) {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', t);
    window.history.replaceState(null, '', url);
    // Bring the opened panel into view (it sits below the cover).
    requestAnimationFrame(() => {
      const el = panelRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 96;
      if (Math.abs(window.scrollY - top) > 40) window.scrollTo({ top, behavior: 'smooth' });
    });
  }

  // নিজ ও বর্তমান এলাকা counts only when বিভাগ, জেলা, উপজেলা, থানা, ইউনিয়ন are all filled (both areas)
  const [areaDone, setAreaDone] = useState(false);
  useEffect(() => {
    if (!member) return;
    let live = true;
    setAreaDone(areaFilled(member.home) && areaFilled(member.current));
    Promise.all([isAreaComplete(member.home), isAreaComplete(member.current)]).then(([h, c]) => live && setAreaDone(h && c));
    return () => {
      live = false;
    };
  }, [member]);

  const steps = useMemo(() => {
    if (!member) return [];
    const p = member.profile;
    return [
      { id: 'info' as Tab, label: 'প্রাথমিক তথ্য', done: !!(p?.occupation && p?.blood_group && p?.gender) },
      { id: 'area' as Tab, label: 'নিজ ও বর্তমান এলাকা', done: areaDone },
      { id: 'photos' as Tab, label: 'ছবি ও কভার', done: !!p?.avatar_url },
      { id: 'reports' as Tab, label: 'আমার রিপোর্ট', done: (reports?.length ?? 0) > 0 },
      { id: 'account' as Tab, label: 'যোগাযোগ ও যাচাই', done: member.account_status === 'verified' },
    ];
  }, [member, reports, areaDone]);

  if (!member) return <PageSkeleton />;

  const pct = Math.round((steps.filter((s) => s.done).length / steps.length) * 100);
  // "ভেরিফাইড সদস্য" only at 100% — below that the profile is incomplete.
  const fullyVerified = pct === 100;
  const firstName = member.name.split(/\s+/)[0];
  const pendingCount = reports?.filter((r) => r.moderation === 'pending').length ?? 0;

  async function logout() {
    await logoutMember();
    setMember(null);
    router.push('/');
  }

  const menu: { label: string; icon: React.ReactNode; tab?: Tab; href?: string; badge?: number }[] = [
    { label: 'ড্যাশবোর্ড', icon: <IconHome className="h-4 w-4" />, tab: 'home' },
    { label: 'প্রোফাইল এডিট', icon: <IconUser className="h-4 w-4" />, tab: 'info' },
    { label: 'আমার রিপোর্ট', icon: <IconMegaphone className="h-4 w-4" />, tab: 'reports', badge: reports?.length },
    { label: 'নতুন রিপোর্ট করুন', icon: <IconCamera className="h-4 w-4" />, tab: 'new' },
    { label: 'আমার এলাকার মানুষ', icon: <IconPin className="h-4 w-4" />, tab: 'people' },
    { label: 'সদস্যদের সাথে বার্তা', icon: <IconSend className="h-4 w-4" />, tab: 'messages', badge: dmUnread },
    { label: 'অ্যাডমিনকে বার্তা', icon: <IconSend className="h-4 w-4" />, tab: 'chat', badge: chatUnread },
    { label: 'এগ্রো বিজনেস হাব', icon: <span className="flex h-4 w-4 items-center justify-center text-sm leading-none">🌾</span>, tab: 'agro' },
    { label: 'জরিপ', icon: <IconCheck className="h-4 w-4" />, tab: 'surveys' },
    { label: 'নোটিফিকেশন', icon: <IconBell className="h-4 w-4" />, href: '/notifications' },
    { label: 'আমার পাবলিক প্রোফাইল', icon: <IconUser className="h-4 w-4" />, href: profilePath(member) },
    { label: 'পয়েন্ট ও সেটিংস', icon: <IconStar className="h-4 w-4" />, tab: 'settings' },
  ];

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-4 lg:flex lg:gap-8 lg:px-6">
      {/* ===== সদস্য মেনু (desktop sidebar) ===== */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-[calc(6rem+var(--clock-h,0px))] rounded-3xl border border-line bg-surface p-4">
          <p className="px-2 text-lg font-bold text-ink">সদস্য মেনু</p>
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-overlay p-2.5">
            <Avatar m={member} size="h-10 w-10 text-sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{member.name}</p>
              <p className="truncate text-[11px] text-ink-soft">{fullyVerified ? <span className="font-semibold text-emerald-400">✓ ভেরিফাইড সদস্য</span> : <span className="text-amber-500">ভেরিফাইড সদস্য নন · প্রোফাইল অসম্পূর্ণ</span>}</p>
            </div>
          </div>
          <nav className="mt-3 space-y-0.5 border-t border-line pt-3">
            {menu.map((m) => {
              const active = m.tab !== undefined && tab === m.tab && (m.tab !== 'info' || true);
              const cls = `flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                active && m.tab ? 'bg-brand/15 font-semibold text-ink' : 'text-ink-soft hover:bg-overlay hover:text-ink'
              }`;
              const body = (
                <>
                  {m.icon}
                  <span className="flex-1 text-left">{m.label}</span>
                  {!!m.badge && <span className="rounded-full bg-overlay-strong px-2 text-[11px] font-bold text-ink">{bnNum(m.badge)}</span>}
                </>
              );
              return m.href ? (
                <Link key={m.label} href={m.href} className={cls}>
                  {body}
                </Link>
              ) : (
                <button key={m.label} onClick={() => go(m.tab!)} className={cls}>
                  {body}
                </button>
              );
            })}
            <button onClick={logout} className="mt-2 flex min-h-10 w-full items-center gap-3 rounded-xl border-t border-line px-3 pt-2 text-sm font-medium text-red-300 transition hover:bg-red-500/10">
              <IconLogout className="h-4 w-4" /> লগআউট
            </button>
          </nav>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* ===== cover + photo + name ===== */}
        <section className="relative">
          <div className="relative -mx-4 -mt-4 h-44 overflow-hidden sm:mx-0 sm:mt-0 sm:h-56 sm:rounded-3xl lg:h-64">
            {member.profile?.cover_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={member.profile.cover_url} alt="কভার ছবি" className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full btn-gradient">
                <div aria-hidden className="noise h-full w-full" />
              </div>
            )}
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
            {/* phones/tablets: camera on the cover; on desktop the actions sit in one row beside the name */}
            <div className="absolute bottom-3 right-3 lg:hidden">
              <button onClick={() => go('photos')} aria-label="কভার ছবি বদলান" className="flex h-9 items-center gap-1.5 rounded-full bg-black/55 px-3 text-xs font-bold text-white backdrop-blur transition hover:bg-black/70">
                <IconCamera className="h-4 w-4" /> <span className="hidden sm:inline">কভার ছবি বদলান</span>
              </button>
            </div>
          </div>
          <div className="flex items-end gap-3 sm:gap-5 sm:px-6">
            <div className="relative z-10 -mt-12 w-fit shrink-0 rounded-full border-4 border-[color:var(--color-cream)] bg-cream sm:-mt-16">
              <Avatar m={member} size="h-24 w-24 text-3xl sm:h-32 sm:w-32 sm:text-4xl" />
              <button
                type="button"
                onClick={() => go('photos')}
                aria-label="প্রোফাইল ছবি বদলান"
                className="absolute bottom-0.5 right-0.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[color:var(--color-cream)] bg-overlay-strong text-ink backdrop-blur sm:h-9 sm:w-9"
              >
                <IconCamera className="h-4 w-4" />
              </button>
            </div>
            <div className="min-w-0 flex-1 pb-1">
              <h1 className="flex items-center gap-1.5 text-xl font-bold text-ink sm:text-3xl">
                <span className="truncate">{member.name}</span>
                {fullyVerified && (
                  <span title="ভেরিফাইড" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-white sm:h-6 sm:w-6">
                    <IconCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  </span>
                )}
              </h1>
              <p className="mt-0.5 truncate text-sm text-ink-soft">
                {[member.profile?.occupation, member.home_breadcrumb || null].filter(Boolean).join(' · ') || `সদস্য ${timeAgoBn(member.created_at)} থেকে`}
              </p>
            </div>
            <div className="mb-1 hidden shrink-0 items-center gap-2 lg:flex" data-testid="profile-actions">
              <button
                type="button"
                onClick={() => go('photos')}
                className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-line px-3.5 text-xs font-bold text-ink-soft transition hover:bg-overlay hover:text-ink"
              >
                <IconCamera className="h-4 w-4" /> কভার ছবি বদলান
              </button>
              <ShareProfileButton path={profilePath(member)} name={member.name} outline />
              <Link href={profilePath(member)} className="inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-full border border-line px-3.5 text-xs font-bold text-ink-soft transition hover:bg-overlay hover:text-ink">
                পাবলিক প্রোফাইল দেখুন ↗
              </Link>
            </div>
          </div>

          {/* stats line (Facebook-style) */}
          <p className="mt-3 text-sm text-ink-soft sm:px-6">
            <b className="text-ink">{bnNum(reports?.length ?? 0)}</b> রিপোর্ট · <b className="text-ink">{bnNum(member.points ?? 0)}</b> পয়েন্ট ·{' '}
            <b className="text-ink">{bnNum(pct)}%</b> প্রোফাইল সম্পূর্ণ ·{' '}
            {fullyVerified ? (
              <b className="text-emerald-500">✓ ভেরিফাইড সদস্য</b>
            ) : (
              <span className="font-semibold text-amber-500">ভেরিফাইড সদস্য নন — প্রোফাইল অসম্পূর্ণ</span>
            )}
          </p>

          {/* phones: primary actions + compact tabs instead of a big menu */}
          <div className="mt-4 space-y-2 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => go('new')} className="flex min-h-11 items-center justify-center gap-2 rounded-xl btn-gradient text-sm font-bold text-white">
                <IconMegaphone className="h-4 w-4" /> নতুন রিপোর্ট
              </button>
              <button type="button" onClick={() => go('info')} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-overlay-strong text-sm font-bold text-ink">
                <IconUser className="h-4 w-4" /> প্রোফাইল এডিট
              </button>
            </div>
            <ShareProfileButton path={profilePath(member)} name={member.name} wide />
          </div>
          <MobileTabs tab={tab} go={go} reportsCount={reports?.length ?? 0} profileHref={profilePath(member)} onLogout={logout} />
        </section>

        {member.access && member.access !== 'active' && <AccessNotice member={member} onChat={() => go('chat')} />}

        {/* ===== progress card + form card ===== */}
        <div className="mt-4 grid grid-cols-1 gap-5 lg:mt-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
          <div className="force-dark hidden min-w-0 rounded-3xl bg-[#0d1424] p-4 text-white shadow-xl lg:sticky lg:top-24 lg:block">
            <div className="flex items-center gap-4 rounded-2xl bg-white/5 p-4">
              <svg viewBox="0 0 36 36" className="h-16 w-16 shrink-0 -rotate-90" aria-hidden>
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="3.5" />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="url(#jkring)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={`${(pct / 100) * 97.4} 97.4`}
                />
                <defs>
                  <linearGradient id="jkring" x1="0" x2="1">
                    <stop offset="0" stopColor="#3b82f6" />
                    <stop offset="1" stopColor="#8b5cf6" />
                  </linearGradient>
                </defs>
              </svg>
              <div>
                <p className="text-2xl font-bold">{bnNum(pct)}%</p>
                <p className="text-xs text-white/60">প্রোফাইল সম্পূর্ণ</p>
              </div>
            </div>
            <ul className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
              {steps.map((s) => (
                <li key={s.id} className="shrink-0 lg:shrink">
                  <button
                    onClick={() => go(s.id)}
                    aria-current={tab === s.id ? 'step' : undefined}
                    className={`flex min-h-11 w-full items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3.5 text-left text-sm transition ${
                      tab === s.id ? 'btn-gradient font-semibold text-white' : 'text-white/75 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {s.label}
                    {s.done ? <IconCheck className="h-4 w-4 opacity-80" /> : <span className="h-2 w-2 rounded-full bg-amber-400" aria-label="বাকি" />}
                  </button>
                </li>
              ))}
            </ul>
            {pendingCount > 0 && (
              <p className="mt-3 rounded-xl bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
                {bnNum(pendingCount)}টি রিপোর্ট অনুমোদনের অপেক্ষায়
              </p>
            )}
          </div>

          <div ref={panelRef} className="min-w-0 scroll-mt-24 rounded-3xl border border-line bg-surface p-4 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-ink">
                  {tab === 'home'
                    ? `স্বাগতম, ${firstName}!`
                    : tab === 'new'
                      ? 'নতুন রিপোর্ট করুন'
                      : tab === 'people'
                        ? 'আমার এলাকার মানুষ'
                        : tab === 'chat'
                          ? 'অ্যাডমিনকে বার্তা'
                          : tab === 'messages'
                            ? 'সদস্যদের সাথে বার্তা'
                          : tab === 'agro'
                            ? 'এগ্রো বিজনেস হাব'
                          : tab === 'surveys'
                            ? 'আমার জরিপ'
                            : tab === 'settings'
                              ? 'পয়েন্ট ও সেটিংস'
                          : steps.find((s) => s.id === tab)?.label}
                </h2>
                <p className="mt-0.5 text-sm text-ink-soft">
                  {tab === 'home'
                    ? 'আপনার অ্যাকাউন্টের সারসংক্ষেপ — রিপোর্ট, পয়েন্ট আর বাকি কাজগুলো এক নজরে।'
                    : tab === 'new'
                      ? 'এলাকার সমস্যা জানান — অ্যাডমিন যাচাই করে অনুমোদন দিলেই প্রকাশ হবে।'
                      : tab === 'people'
                        ? 'নিজ এলাকার কে কোথায় আছেন — যারা “দেখান” চালু রেখেছেন শুধু তাদের নাম দেখায়।'
                        : tab === 'chat'
                          ? 'প্রশ্ন, সমস্যা বা অ্যাকাউন্ট নিয়ে সরাসরি অ্যাডমিনের সাথে কথা বলুন — উত্তর এখানেই আসবে।'
                          : tab === 'messages'
                            ? 'বিক্রেতা, ক্রেতা বা অন্য সদস্যের সাথে এখানেই সরাসরি কথা বলুন — ফোন নম্বর দেওয়ার দরকার নেই।'
                          : tab === 'agro'
                            ? 'আপনার কৃষি বিজ্ঞাপন, কে কত রেটিং দিয়েছেন আর আপনার প্রশ্ন — সব এক জায়গায়।'
                        : tab === 'surveys'
                          ? 'যেসব জরিপে আপনি অংশ নিয়েছেন — আপনার উত্তর আর এখন পর্যন্ত ফলাফল।'
                        : tab === 'settings'
                          ? 'পয়েন্ট, ব্যাজ, নোটিফিকেশন, বিশ্বস্ত পরিচিতজন আর গোপনীয়তা — সব এক জায়গায়।'
                        : tab === 'reports' || tab === 'account'
                      ? 'আপনার তথ্য শুধু আপনিই দেখতে পান।'
                      : 'তথ্য লিখে “সংরক্ষণ করুন” চাপলে জমা হয়।'}
                </p>
              </div>
              {fullyVerified ? (
                <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-400">✓ ভেরিফাইড সদস্য</span>
              ) : (
                <button type="button" onClick={() => go('home')} className="shrink-0 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-500">প্রোফাইল অসম্পূর্ণ</button>
              )}
            </div>
            <div className="mt-5">
              {tab === 'home' && <Overview member={member} reports={reports} steps={steps} pct={pct} go={go} />}
              {tab === 'info' && <InfoForm member={member} onSaved={setMember} />}
              {tab === 'area' && <AreaForm member={member} onSaved={setMember} />}
              {tab === 'photos' && <PhotosForm member={member} onSaved={setMember} />}
              {tab === 'reports' && <MyReports reports={reports} onNew={() => go('new')} />}
              {tab === 'account' && <AccountPanel member={member} onSaved={setMember} onSettings={() => go('settings')} />}
              {tab === 'new' && (
                <ReportForm
                  embedded
                  onViewReports={async () => {
                    await loadReports();
                    go('reports');
                  }}
                />
              )}
              {tab === 'people' && <AmarElakaPanel embedded />}
              {tab === 'surveys' && <MySurveys />}
              {tab === 'settings' && <SettingsPanel member={member} onSaved={setMember} />}
              {tab === 'messages' && <MemberInbox initialThread={initialThread} onUnread={setDmUnread} />}
              {tab === 'agro' && <MyAgroHubPanel />}
              {tab === 'chat' && (
                <ChatWindow
                  as="member"
                  disabledReason={member.access === 'banned' ? 'আপনার অ্যাকাউন্ট ব্যান করা — বার্তা পাঠানো যাবে না।' : undefined}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

/* ---------------- account pending / held / banned ---------------- */

function AccessNotice({ member, onChat }: { member: MemberSelfPayload; onChat: () => void }) {
  const until = member.hold_until ? new Date(member.hold_until).toLocaleString('bn-BD', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) : '';
  const v =
    member.access === 'pending'
      ? { tone: 'border-amber-500/40 bg-amber-500/10', title: '⏳ আপনার অ্যাকাউন্ট অনুমোদনের অপেক্ষায়', text: 'অ্যাডমিন অনুমোদন দিলেই ভোট, পোস্ট, লাইক সহ সদস্যের সব কাজ করতে পারবেন। প্রোফাইল এখনই সাজিয়ে রাখতে পারেন।' }
      : member.access === 'held'
        ? { tone: 'border-orange-500/40 bg-orange-500/10', title: '⏸ আপনার অ্যাকাউন্ট সাময়িকভাবে স্থগিত', text: `${until} পর্যন্ত সদস্যের কাজগুলো বন্ধ থাকবে।${member.status_note ? ` কারণ: ${member.status_note}` : ''}` }
        : { tone: 'border-red-500/40 bg-red-500/10', title: '⛔ আপনার অ্যাকাউন্ট ব্যান করা হয়েছে', text: member.status_note ? `কারণ: ${member.status_note}` : 'সদস্যের কোনো কাজ করা যাবে না।' };
  return (
    <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-2xl border p-4 ${v.tone}`} data-testid="access-notice">
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink">{v.title}</p>
        <p className="mt-0.5 text-sm text-ink-soft">{v.text}</p>
      </div>
      {member.access !== 'banned' && (
        <button type="button" onClick={onChat} className="min-h-11 shrink-0 rounded-xl btn-gradient px-4 text-sm font-bold text-white">
          অ্যাডমিনকে বার্তা দিন
        </button>
      )}
    </div>
  );
}

/* ---------------- phones: Facebook-style tabs + "আরও" sheet ---------------- */

function MobileTabs({
  tab,
  go,
  reportsCount,
  profileHref,
  onLogout,
}: {
  tab: Tab;
  go: (t: Tab) => void;
  reportsCount: number;
  profileHref: string;
  onLogout: () => void;
}) {
  const [more, setMore] = useState(false);
  const main: { t: Tab; label: string }[] = [
    { t: 'home', label: 'সব' },
    { t: 'reports', label: `আমার রিপোর্ট${reportsCount ? ` (${bnNum(reportsCount)})` : ''}` },
    { t: 'people', label: 'এলাকার মানুষ' },
    { t: 'messages', label: 'বার্তা' },
    { t: 'agro', label: '🌾 এগ্রো হাব' },
  ];
  const inMore = !main.some((m) => m.t === tab);
  const item = 'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium text-ink transition hover:bg-overlay [&_svg]:h-5 [&_svg]:w-5 [&_svg]:text-ink-soft';
  const pick = (t: Tab) => {
    setMore(false);
    go(t);
  };
  return (
    <div className="mt-4 lg:hidden">
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-line pb-3" role="tablist" aria-label="প্রোফাইল ট্যাব">
        {main.map((m) => (
          <button
            key={m.t}
            type="button"
            role="tab"
            aria-selected={tab === m.t}
            onClick={() => go(m.t)}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === m.t ? 'bg-brand/15 text-brand' : 'text-ink-soft hover:bg-overlay'
            }`}
          >
            {m.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setMore(true)}
          aria-haspopup="dialog"
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
            inMore ? 'bg-brand/15 text-brand' : 'text-ink-soft hover:bg-overlay'
          }`}
        >
          আরও <span aria-hidden>▾</span>
        </button>
      </div>

      {more && (
        <div className="fixed inset-0 z-[80] flex items-end bg-black/50" role="dialog" aria-modal="true" aria-label="আরও অপশন" onClick={() => setMore(false)}>
          <div className="max-h-[80vh] w-full overflow-y-auto rounded-t-3xl border-t border-line bg-surface p-3 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-overlay-strong" aria-hidden />
            <button type="button" className={item} onClick={() => pick('new')}>
              <IconMegaphone /> নতুন রিপোর্ট করুন
            </button>
            <button type="button" className={item} onClick={() => pick('info')}>
              <IconUser /> প্রাথমিক তথ্য
            </button>
            <button type="button" className={item} onClick={() => pick('area')}>
              <IconPin /> নিজ ও বর্তমান এলাকা
            </button>
            <button type="button" className={item} onClick={() => pick('photos')}>
              <IconCamera /> ছবি ও কভার
            </button>
            <button type="button" className={item} onClick={() => pick('account')}>
              <IconShield /> যোগাযোগ ও যাচাই
            </button>
            <div className="my-2 border-t border-line" />
            <button type="button" className={item} onClick={() => pick('chat')}>
              <IconSend /> অ্যাডমিনকে বার্তা
            </button>
            <button type="button" className={item} onClick={() => pick('surveys')}>
              <IconCheck /> জরিপ
            </button>
            <Link href="/notifications" className={item}>
              <IconBell /> নোটিফিকেশন
            </Link>
            <Link href={profileHref} className={item}>
              <IconUser /> আমার পাবলিক প্রোফাইল
            </Link>
            <button type="button" className={item} onClick={() => pick('settings')}>
              <IconStar /> পয়েন্ট ও সেটিংস
            </button>
            <div className="my-2 border-t border-line" />
            <button type="button" className={`${item} !text-red-500 [&_svg]:!text-red-500`} onClick={onLogout}>
              <IconLogout /> লগআউট
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- ড্যাশবোর্ড (overview) ---------------- */

function Overview({
  member,
  reports,
  steps,
  pct,
  go,
}: {
  member: MemberSelfPayload;
  reports: Report[] | null;
  steps: { id: Tab; label: string; done: boolean }[];
  pct: number;
  go: (t: Tab) => void;
}) {
  const count = (m: string) => (reports ?? []).filter((r) => (r.moderation ?? 'approved') === m).length;
  const stats = [
    { label: 'মোট রিপোর্ট', value: reports?.length ?? 0, tone: 'text-ink', tab: 'reports' as Tab },
    { label: 'অনুমোদনের অপেক্ষায়', value: count('pending'), tone: 'text-amber-300', tab: 'reports' as Tab },
    { label: 'প্রকাশিত', value: count('approved'), tone: 'text-emerald-300', tab: 'reports' as Tab },
    { label: 'পয়েন্ট', value: member.points ?? 0, tone: 'text-violet-300', tab: 'settings' as Tab },
  ];
  const todo = steps.filter((s) => !s.done && s.id !== 'reports');
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((st) => {
          const inner = (
            <>
              <span className={`block text-2xl font-bold ${st.tone}`}>{bnNum(st.value)}</span>
              <span className="mt-0.5 block text-xs text-ink-soft">{st.label}</span>
            </>
          );
          return (
            <button key={st.label} onClick={() => go(st.tab)} className="rounded-2xl border border-line bg-overlay p-4 text-left transition hover:border-line-strong">
              {inner}
            </button>
          );
        })}
      </div>

      {todo.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="text-sm font-bold text-amber-200">প্রোফাইল {bnNum(pct)}% সম্পূর্ণ — বাকি আছে:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {todo.map((t) => (
              <button key={t.id} onClick={() => go(t.id)} className="rounded-full bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-amber-400">
                {t.label} →
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => go('new')} className="flex items-center gap-3 rounded-2xl btn-gradient p-4 text-left text-white">
          <IconMegaphone className="h-6 w-6 shrink-0" />
          <span>
            <span className="block font-bold">নতুন রিপোর্ট করুন</span>
            <span className="block text-xs text-white/80">এলাকার সমস্যা জানান — যাচাইয়ের পর প্রকাশ হবে</span>
          </span>
        </button>
        <Link href={profilePath(member)} className="flex items-center gap-3 rounded-2xl border border-line p-4 transition hover:bg-overlay">
          <IconUser className="h-6 w-6 shrink-0 text-brand" />
          <span>
            <span className="block font-bold text-ink">আমার পাবলিক প্রোফাইল</span>
            <span className="block text-xs text-ink-soft">লিংক শেয়ার করুন — ফোন/ইমেইল দেখায় না</span>
          </span>
        </Link>
      </div>

      {reports && reports.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-ink">সাম্প্রতিক রিপোর্ট</p>
            <button onClick={() => go('reports')} className="text-xs font-bold text-brand">
              সব দেখুন →
            </button>
          </div>
          <MyReports reports={reports.slice(0, 3)} compact />
        </div>
      )}
    </div>
  );
}

/* ---------------- shared save bar ---------------- */

function SaveBar({ dirty, busy, onSave, onCancel, msg }: { dirty: boolean; busy: boolean; onSave: () => void; onCancel: () => void; msg: { ok: boolean; text: string } | null }) {
  return (
    <div className="space-y-3">
      {dirty && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-amber-200">নতুন পরিবর্তন জমা দেওয়া হয়নি</p>
            <p className="mt-0.5 text-xs text-ink-soft">সংরক্ষণ না করলে পরিবর্তন হারিয়ে যাবে।</p>
          </div>
        </div>
      )}
      {msg && <p className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${msg.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>{msg.text}</p>}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={onSave} disabled={busy || !dirty} className="min-h-12 rounded-xl btn-gradient text-sm font-bold text-white disabled:opacity-50">
          {busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}
        </button>
        <button type="button" onClick={onCancel} disabled={busy || !dirty} className={`min-h-12 rounded-xl text-sm ${BTN_CANCEL}`}>
          বাতিল
        </button>
      </div>
    </div>
  );
}

type Saved = (m: MemberSelfPayload) => void;

function useSaver(onSaved: Saved) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function save(patch: Parameters<typeof updateMe>[0]) {
    setBusy(true);
    setMsg(null);
    try {
      onSaved(await updateMe(patch));
      setMsg({ ok: true, text: 'সংরক্ষণ হয়েছে ✓' });
      return true;
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'সংরক্ষণ করা যায়নি' });
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, msg, setMsg, save };
}

/* ---------------- প্রাথমিক তথ্য ---------------- */

function InfoForm({ member, onSaved }: { member: MemberSelfPayload; onSaved: Saved }) {
  const initial = useMemo(
    () => ({
      name: member.name,
      occupation: member.profile?.occupation ?? '',
      blood_group: member.profile?.blood_group ?? '',
      gender: member.profile?.gender ?? '',
      birth_date: member.profile?.birth_date ?? '',
      bio: member.profile?.bio ?? '',
    }),
    [member],
  );
  const [f, setF] = useState(initial);
  useEffect(() => setF(initial), [initial]);
  const { busy, msg, setMsg, save } = useSaver(onSaved);
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);

  return (
    <>
      <div className="mb-5">
        <ProfileLinkCard member={member} onChange={onSaved} />
      </div>
    <div className="space-y-3">
      <Field label="পুরো নাম">
        <input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="পেশা">
          <input className={inputCls} value={f.occupation} onChange={(e) => setF({ ...f, occupation: e.target.value })} placeholder="যেমন: শিক্ষক" maxLength={80} />
        </Field>
        <Field label="রক্তের গ্রুপ">
          <Select className={inputCls} value={f.blood_group} onChange={(e) => setF({ ...f, blood_group: e.target.value })}>
            <option value="">বেছে নিন</option>
            {BLOOD.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </Select>
        </Field>
        <Field label="লিঙ্গ">
          <Select className={inputCls} value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value })}>
            <option value="">বেছে নিন</option>
            {GENDER.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </Select>
        </Field>
        <Field label="জন্মতারিখ">
          <input type="date" className={inputCls} value={f.birth_date} onChange={(e) => setF({ ...f, birth_date: e.target.value })} />
        </Field>
      </div>
      <Field label="নিজের সম্পর্কে কিছু কথা">
        <textarea className={`${inputCls} min-h-28`} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} maxLength={600} />
      </Field>
      <p className="text-xs text-ink-soft">মোবাইল নম্বর ও ইমেইল কখনো অন্য কাউকে দেখানো হয় না।</p>
      <SaveBar
        dirty={dirty}
        busy={busy}
        msg={msg}
        onCancel={() => {
          setF(initial);
          setMsg(null);
        }}
        onSave={() =>
          save({
            name: f.name,
            profile: { occupation: f.occupation, blood_group: f.blood_group, gender: f.gender, birth_date: f.birth_date || null, bio: f.bio },
          })
        }
      />
    </div>
    </>
  );
}

/* ---------------- এলাকা ---------------- */

function AreaForm({ member, onSaved }: { member: MemberSelfPayload; onSaved: Saved }) {
  const initial = useMemo(() => ({ home: { ...EMPTY_LOCATION, ...member.home }, current: { ...EMPTY_LOCATION, ...member.current } }), [member]);
  const [home, setHome] = useState<LocationSelection>(initial.home);
  const [current, setCurrent] = useState<LocationSelection>(initial.current);
  const [key, setKey] = useState(0); // remount pickers on cancel
  const { busy, msg, setMsg, save } = useSaver(onSaved);
  const dirty = JSON.stringify({ home, current }) !== JSON.stringify(initial);

  const showInHeader = useHeaderArea();
  // per area: nothing missing (or nothing more to pick yet on the site) → ✓
  const [ok, setOk] = useState({ home: areaFilled(initial.home), current: areaFilled(initial.current) });
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      Promise.all([isAreaComplete(home), isAreaComplete(current)]).then(([h, c]) => live && setOk({ home: h, current: c }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [home, current]);
  const status = (a: LocationSelection, done: boolean) =>
    done ? (
      <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-500">✓ সম্পূর্ণ</span>
    ) : (
      <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-500">বাকি: {areaMissing(a).join(', ')}</span>
    );

  return (
    <div className="space-y-5">
      <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm leading-relaxed text-ink" data-testid="area-required-note">
        <b>জরুরি:</b> নিজ এলাকা আর বর্তমান এলাকা — দুটোতেই <b>বিভাগ, জেলা, উপজেলা, থানা ও ইউনিয়ন</b> সবগুলো পূরণ করতে হবে। না করলে প্রোফাইল ১০০% সম্পূর্ণ দেখাবে না।
      </p>
      <button
        type="button"
        role="switch"
        aria-checked={showInHeader}
        onClick={() => setHeaderArea(!showInHeader)}
        className="flex w-full items-center gap-3 rounded-2xl border border-line bg-overlay p-4 text-left transition active:scale-[0.99]"
        data-testid="header-area-switch"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-ink">📍 হেডারে আমার এলাকা দেখান</span>
          <span className="mt-0.5 block text-xs leading-snug text-ink-soft">
            {showInHeader
              ? 'চালু — সাইটের উপরে নামের নিচে আপনার বর্তমান এলাকা (উপজেলা, না দিলে জেলা) দেখায়। এই ডিভাইসে প্রযোজ্য।'
              : 'বন্ধ — হেডারে এলাকা দেখাবে না।'}
          </span>
        </span>
        <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${showInHeader ? 'bg-emerald-500' : 'bg-ink-soft/30'}`}>
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${showInHeader ? 'left-7' : 'left-1'}`} />
        </span>
      </button>
      <div className="rounded-2xl border border-line p-4">
        <p className="flex flex-wrap items-center gap-2 font-bold text-ink">নিজ এলাকা {status(home, ok.home)}</p>
        <p className="mb-3 text-xs text-ink-soft">যেখানকার মানুষ আপনি (স্থায়ী ঠিকানা)। এখন: {member.home_breadcrumb || '—'}</p>
        <LocationPicker key={`h${key}`} value={home} onChange={setHome} />
      </div>
      <div className="rounded-2xl border border-line p-4">
        <p className="flex flex-wrap items-center gap-2 font-bold text-ink">বর্তমান এলাকা {status(current, ok.current)}</p>
        <p className="mb-3 text-xs text-ink-soft">এখন যেখানে থাকেন — আপনার দেওয়া তথ্য, GPS নয়। এখন: {member.current_breadcrumb || '—'}</p>
        <LocationPicker key={`c${key}`} value={current} onChange={setCurrent} />
      </div>
      <SaveBar
        dirty={dirty}
        busy={busy}
        msg={msg}
        onCancel={() => {
          setHome(initial.home);
          setCurrent(initial.current);
          setKey((k) => k + 1);
          setMsg(null);
        }}
        onSave={() => save({ home, current })}
      />
    </div>
  );
}

/* ---------------- ছবি ---------------- */

function PhotosForm({ member, onSaved }: { member: MemberSelfPayload; onSaved: Saved }) {
  const initial = useMemo(() => ({ avatar_url: member.profile?.avatar_url ?? null, cover_url: member.profile?.cover_url ?? null }), [member]);
  const [f, setF] = useState<Pick<MemberProfile, 'avatar_url' | 'cover_url'>>(initial);
  const [uploading, setUploading] = useState<'' | 'avatar' | 'cover'>('');
  const { busy, msg, setMsg, save } = useSaver(onSaved);
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);

  async function pick(kind: 'avatar' | 'cover', file: File | undefined) {
    if (!file) return;
    setUploading(kind);
    setMsg(null);
    try {
      // Profile photos are cropped to a square (1:1) whatever size is picked.
      const url = kind === 'avatar' ? await uploadImage(file, 600, { square: true }) : await uploadImage(file, 1600);
      setF((x) => ({ ...x, [kind === 'avatar' ? 'avatar_url' : 'cover_url']: url }));
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'ছবিটি নেওয়া যায়নি' });
    } finally {
      setUploading('');
    }
  }

  const box = (kind: 'avatar' | 'cover') => {
    const url = kind === 'avatar' ? f.avatar_url : f.cover_url;
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-dashed border-line-strong p-4 sm:flex-row sm:items-center">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className={kind === 'avatar' ? 'h-20 w-20 rounded-full object-cover' : 'h-20 w-full rounded-xl object-cover sm:w-40'} />
        ) : (
          <span className={`flex items-center justify-center bg-overlay text-ink-soft ${kind === 'avatar' ? 'h-20 w-20 rounded-full' : 'h-20 w-full rounded-xl sm:w-40'}`}>
            <IconCamera className="h-6 w-6" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-bold text-ink">{kind === 'avatar' ? 'প্রোফাইল ছবি' : 'কভার ছবি'}</p>
          <p className="text-xs text-ink-soft">{kind === 'avatar' ? 'যেকোনো সাইজের ছবি দিন — নিজে থেকেই বর্গাকার (১:১) হয়ে যাবে।' : 'চওড়া (আড়াআড়ি) ছবি সবচেয়ে ভালো দেখায়।'}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <label className="cursor-pointer rounded-full border border-brand/40 px-3.5 py-1.5 text-xs font-bold text-brand transition hover:bg-brand/10">
              {uploading === kind ? 'আপলোড হচ্ছে…' : url ? 'ছবি বদলান' : 'ছবি বেছে নিন'}
              <input type="file" accept="image/*" className="sr-only" disabled={!!uploading} onChange={(e) => pick(kind, e.target.files?.[0])} />
            </label>
            {url && (
              <button type="button" onClick={() => setF((x) => ({ ...x, [kind === 'avatar' ? 'avatar_url' : 'cover_url']: null }))} className="rounded-full bg-red-500/10 px-3.5 py-1.5 text-xs font-bold text-red-300">
                সরান
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {box('avatar')}
      {box('cover')}
      <SaveBar dirty={dirty} busy={busy || !!uploading} msg={msg} onCancel={() => { setF(initial); setMsg(null); }} onSave={() => save({ profile: f })} />
    </div>
  );
}

/* ---------------- আমার রিপোর্ট ---------------- */

function MyReports({ reports, compact = false, onNew }: { reports: Report[] | null; compact?: boolean; onNew?: () => void }) {
  if (reports === null) return <ListSkeleton />;
  return (
    <div className="space-y-3">
      {!compact && (
        onNew ? (
          <button type="button" onClick={onNew} className="flex min-h-12 w-full items-center justify-center rounded-xl btn-gradient text-sm font-bold text-white">
            + নতুন রিপোর্ট করুন
          </button>
        ) : (
          <Link href="/report" className="flex min-h-12 items-center justify-center rounded-xl btn-gradient text-sm font-bold text-white">
            + নতুন রিপোর্ট করুন
          </Link>
        )
      )}
      {reports.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink-soft">
          এখনো কোনো রিপোর্ট করেননি। এলাকার কোনো সমস্যা দেখলে জানান — অ্যাডমিন যাচাই করে প্রকাশ করবেন।
        </p>
      ) : (
        reports.map((r) => {
          const mod = r.moderation ?? 'approved';
          const tone = mod === 'pending' ? 'bg-amber-500/15 text-amber-300' : mod === 'rejected' ? 'bg-red-500/15 text-red-300' : 'bg-emerald-500/15 text-emerald-300';
          const inner = (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">{r.title}</p>
                <p className="mt-0.5 line-clamp-1 text-xs text-ink-soft">
                  {[r.category, r.union_name || r.upazila_name || r.district_name, timeAgoBn(r.created_at)].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>{MODERATION_LABEL[mod]}</span>
              {mod === 'approved' && <IconChevronRight className="h-4 w-4 shrink-0 text-ink-soft" />}
            </>
          );
          return mod === 'approved' ? (
            <Link key={r.id} href={`/reports/${r.id}`} className="flex items-center gap-3 rounded-2xl border border-line p-3.5 transition hover:bg-overlay">
              {inner}
            </Link>
          ) : (
            <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-line p-3.5">
              {inner}
            </div>
          );
        })
      )}
    </div>
  );
}

/* ---------------- যোগাযোগ ও যাচাই ---------------- */

function AccountPanel({ member, onSaved, onSettings }: { member: MemberSelfPayload; onSaved: Saved; onSettings: () => void }) {
  const { msg, save } = useSaver(onSaved);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
        <ContactEditor kind="phone" member={member} onSaved={onSaved} />
        <ContactEditor kind="email" member={member} onSaved={onSaved} />
      </div>
      <p className="text-xs text-ink-soft">
        🔒 মোবাইল নম্বর ও ইমেইল কখনো অন্য কাউকে দেখানো হয় না। মোবাইল নম্বর যাচাই প্রোফাইলের একটি ধাপ — প্রোফাইল ১০০% সম্পূর্ণ হলে তবেই “ভেরিফাইড সদস্য” দেখায়।
      </p>
      <button
        onClick={() => save({ is_visible: !member.is_visible })}
        className="flex w-full items-center gap-3 rounded-2xl border border-line p-4 text-left"
      >
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${member.is_visible ? 'bg-emerald-500 text-white' : 'bg-overlay-strong'}`}>
          {member.is_visible && <IconCheck className="h-4 w-4" />}
        </span>
        <span className="text-sm text-ink">
          <span className="font-semibold">এলাকার সদস্যদের কাছে আমাকে দেখান</span>
          <span className="block text-xs text-ink-soft">{member.is_visible ? 'চালু — এলাকার মানুষ আপনার নাম দেখতে পাবেন' : 'বন্ধ — শুধু সংখ্যায় গণনা হবে'}</span>
        </span>
      </button>
      {msg && <p className={`text-sm font-semibold ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</p>}
      <button type="button" onClick={onSettings} className="flex w-full items-center gap-3 rounded-2xl border border-line p-4 text-left transition hover:bg-overlay">
        <IconShield className="h-5 w-5 text-brand" />
        <span className="flex-1 text-sm">
          <span className="block font-bold text-ink">পয়েন্ট, ব্যাজ, বিশ্বস্ত যোগাযোগ ও নোটিফিকেশন</span>
          <span className="block text-xs text-ink-soft">বাকি সব সেটিংস</span>
        </span>
        <IconChevronRight className="h-4 w-4 text-ink-soft" />
      </button>
      <p className="flex items-center gap-1.5 text-xs text-ink-soft">
        <IconUser className="h-3.5 w-3.5" /> সদস্য আইডি #{bnNum(member.id)}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <>
      <Suspense fallback={<PageSkeleton />}>
        <Dashboard />
      </Suspense>
      <BottomNav />
    </>
  );
}

/* ---------------- জরিপ: only the surveys this member answered ---------------- */

function MySurveys() {
  const [list, setList] = useState<(SurveyWithState & { voted_at: string })[] | null>(null);
  useEffect(() => {
    const t = getStoredToken();
    fetch('/api/members/me/surveys', { cache: 'no-store', headers: t ? { 'x-member-token': t } : undefined })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]));
  }, []);

  const more = (
    <Link
      href="/surveys"
      className="flex items-center gap-3 rounded-2xl btn-gradient p-4 text-white transition hover:opacity-95"
      data-testid="more-surveys"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
        <IconCheck className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">আরও জরিপে অংশ নিন</span>
        <span className="block text-xs text-white/85">আরও জরিপে অংশগ্রহণ করতে চাইলে এখানে ক্লিক করুন</span>
      </span>
      <IconChevronRight className="h-5 w-5 shrink-0" />
    </Link>
  );

  if (list === null) return <ListSkeleton />;
  return (
    <div className="space-y-4" data-testid="my-surveys">
      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-6 text-center">
          <p className="font-bold text-ink">এখনো কোনো জরিপে অংশ নেননি</p>
          <p className="mt-1 text-sm text-ink-soft">যে জরিপে ভোট দেবেন, তা এখানে আপনার উত্তর সহ দেখা যাবে।</p>
        </div>
      ) : (
        <>
          <p className="text-sm font-semibold text-ink-soft">মোট {bnNum(list.length)}টি জরিপে অংশ নিয়েছেন</p>
          <div className="space-y-3">
            {list.map((sv) => (
              <div key={sv.id} className="rounded-2xl border border-line bg-overlay p-4">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="rounded-full bg-brand/15 px-2.5 py-0.5 text-brand">{sv.target_label}</span>
                  <span className={`rounded-full px-2.5 py-0.5 ${sv.status === 'closed' ? 'bg-overlay-strong text-ink-soft' : 'bg-emerald-500/15 text-emerald-600'}`}>
                    {sv.status === 'closed' ? 'শেষ হয়েছে' : 'চলছে'}
                  </span>
                  <span className="font-semibold text-ink-soft">· ভোট দিয়েছেন {timeAgoBn(sv.voted_at)}</span>
                </div>
                <p className="mt-2 font-bold leading-snug text-ink">{sv.question}</p>
                <ul className="mt-3 space-y-2">
                  {sv.options.map((op, i) => {
                    const r = sv.results?.per_option[i];
                    const mine = sv.my_vote === i;
                    return (
                      <li key={i}>
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className={`min-w-0 truncate ${mine ? 'font-bold text-ink' : 'text-ink-soft'}`}>
                            {mine && <IconCheck className="mr-1 inline h-4 w-4 text-emerald-500" />}
                            {op}
                            {mine && <span className="ml-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600">আপনার উত্তর</span>}
                          </span>
                          {r && <span className="shrink-0 text-xs font-bold text-ink-soft">{bnNum(r.pct)}%</span>}
                        </div>
                        {r && (
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-overlay-strong">
                            <div className={`h-full rounded-full ${mine ? 'btn-gradient' : 'bg-ink-soft/40'}`} style={{ width: `${r.pct}%` }} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {sv.results && <p className="mt-2.5 text-xs text-ink-soft">মোট {bnNum(sv.results.total)} জন ভোট দিয়েছেন</p>}
              </div>
            ))}
          </div>
        </>
      )}
      {more}
    </div>
  );
}

/* ---------------- পয়েন্ট ও সেটিংস ---------------- */

function SettingsPanel({ member, onSaved }: { member: MemberSelfPayload; onSaved: Saved }) {
  const [err, setErr] = useState('');
  async function toggleVisible() {
    setErr('');
    try {
      onSaved(await updateMe({ is_visible: !member.is_visible }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'সংরক্ষণ করা যায়নি');
    }
  }
  const on = !!member.is_visible;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 [&_section]:mt-0">
      <div className="min-w-0 space-y-4">
        <ProfilePoints member={member} onMemberChange={onSaved} />
      </div>
      <div className="min-w-0 space-y-4">
        <div className="rounded-3xl border border-line bg-surface p-5">
          <p className="font-bold text-ink">গোপনীয়তা</p>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            onClick={toggleVisible}
            className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-overlay p-4 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-ink">এলাকার সদস্যদের কাছে আমাকে দেখান</span>
              <span className="mt-0.5 block text-xs leading-snug text-ink-soft">
                {on ? 'চালু — আপনার এলাকার মানুষ আপনার বর্তমান এলাকা দেখতে পাবেন' : 'বন্ধ — শুধু সংখ্যায় গণনা হবে, নাম দেখা যাবে না'}
              </span>
            </span>
            <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? 'bg-emerald-500' : 'bg-ink-soft/30'}`}>
              <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-7' : 'left-1'}`} />
            </span>
          </button>
          {err && <p className="mt-2 text-xs font-semibold text-red-500">{err}</p>}
        </div>
        <PushSubscribeToggle memberId={member.id} />
        <TrustedContacts />
        <InstallAppButton />
      </div>
    </div>
  );
}
