'use client';

/**
 * 🎤 Voice button for the admin panel (works in phone Chrome).
 * Speech → text with the browser's own speech recognition (bn-BD / en-US).
 * Common jobs (open a section, search, area filter, new form, scroll) are
 * understood here without any AI. Anything else goes to /api/admin/voice
 * (free Gemini, key stays on the server), which returns page steps; any step
 * that saves, deletes or sends waits for the admin's tap on "হ্যাঁ, করুন".
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { assessRisk, clip, describeStep, normalizePlan, type Round, type Step } from '@/lib/voice/plan';
import { highlight, runStep, sleep, snapshot } from '@/lib/voice/dom';
import { runIntent } from '@/lib/voice/intents';
import { parseQuick, type QuickPlan } from '@/lib/voice/quick';

type Lang = 'bn' | 'en';
type LogItem = { who: 'me' | 'bot' | 'err'; text: string };
type Pending = { text: string; reason: string; resolve: (yes: boolean) => void };

/* eslint-disable @typescript-eslint/no-explicit-any */
type SR = any;

const MAX_ROUNDS = 6;

const EXAMPLES_BN = ['ডাক্তার রহিম খোঁজো', 'ঢাকা জেলার ডাক্তার দেখাও', 'নতুন ডাক্তার যোগ করো', 'রিপোর্ট খোলো', 'নিচে যাও'];
const EXAMPLES_EN = ['search doctor Rahim', 'show doctors in Dhaka district', 'add new hospital', 'open reports', 'scroll down'];

export default function AdminVoice({
  currentTab,
  onOpenTab,
  onOpenMenu,
}: {
  currentTab: string;
  onOpenTab: (tab: string) => void;
  onOpenMenu?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>('bn');
  const [speak, setSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [interim, setInterim] = useState('');
  const [typed, setTyped] = useState('');
  const [log, setLog] = useState<LogItem[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [ai, setAi] = useState<boolean | null>(null);
  const [srOk, setSrOk] = useState(true);

  const recRef = useRef<SR>(null);
  const stopRef = useRef(false);
  const tabRef = useRef(currentTab);
  tabRef.current = currentTab;
  const langRef = useRef(lang);
  langRef.current = lang;
  const speakRef = useRef(speak);
  speakRef.current = speak;
  const aiRef = useRef(ai);
  aiRef.current = ai;
  const busyRef = useRef(false);
  const logEnd = useRef<HTMLDivElement>(null);

  // remembered choices
  useEffect(() => {
    try {
      const l = localStorage.getItem('jk_voice_lang');
      if (l === 'en' || l === 'bn') setLang(l);
      setSpeak(localStorage.getItem('jk_voice_speak') === '1');
    } catch {
      /* ignore */
    }
    const w = window as any;
    setSrOk(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    if (!open || ai !== null) return;
    fetch('/api/admin/voice', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { ai: false }))
      .then((d) => setAi(!!d.ai))
      .catch(() => setAi(false));
  }, [open, ai]);

  useEffect(() => {
    logEnd.current?.scrollIntoView({ block: 'end' });
  }, [log, pending, interim]);

  const t = useCallback((bn: string, en: string) => (langRef.current === 'bn' ? bn : en), []);

  const add = useCallback((who: LogItem['who'], text: string) => {
    setLog((l) => [...l.slice(-30), { who, text }]);
    if (who !== 'me' && speakRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const want = langRef.current === 'bn' ? 'bn' : 'en';
      const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(want));
      if (voice) {
        const u = new SpeechSynthesisUtterance(text);
        u.voice = voice;
        u.lang = voice.lang;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      }
    }
  }, []);

  const askYes = useCallback(
    (text: string, reason: string) =>
      new Promise<boolean>((resolve) => {
        setPending({ text, reason, resolve });
      }),
    [],
  );

  const answer = (yes: boolean) => {
    const p = pending;
    setPending(null);
    p?.resolve(yes);
  };

  async function openTab(tab: string) {
    if (tabRef.current !== tab) {
      onOpenTab(tab);
      await sleep(450);
    }
  }

  // ---------------- no-AI quick commands ----------------
  async function runQuick(q: QuickPlan): Promise<boolean> {
    add('bot', q.say);
    for (const it of q.intents) {
      if (stopRef.current) return false;
      const r = await runIntent(it, {
        bn: q.bn,
        currentTab: () => tabRef.current,
        openTab: (tab) => onOpenTab(tab),
        openMenu: onOpenMenu,
        note: (text) => add('bot', text),
      });
      if (r !== true) {
        add('err', r);
        return false;
      }
    }
    add('bot', q.bn ? 'হয়ে গেছে ✓' : 'Done ✓');
    return true;
  }

  // ---------------- AI commands ----------------
  async function runAI(command: string) {
    const history: Round[] = [];
    let lastSay = '';
    for (let round = 0; round < MAX_ROUNDS; round++) {
      if (stopRef.current) return;
      const snap = snapshot();
      let data: any;
      try {
        const res = await fetch('/api/admin/voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command, snapshot: snap.text, history }),
        });
        data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (data?.code === 'no_key') setAi(false);
          add('err', data?.error || t('AI উত্তর দেয়নি', 'The AI did not answer'));
          return;
        }
      } catch {
        add('err', t('ইন্টারনেট সংযোগ দেখুন', 'Check the internet connection'));
        return;
      }
      const plan = normalizePlan(data.plan, snap);
      if (plan.say && plan.say !== lastSay) add('bot', plan.say);
      lastSay = plan.say;
      if (plan.answer) add('bot', plan.answer);
      const results: string[] = [];
      for (const step of plan.steps) {
        if (stopRef.current) break;
        if (step.action === 'open_section') {
          await openTab(step.value);
          results.push('opened');
          continue;
        }
        const risk = assessRisk(step, snap);
        if (risk.risky) {
          if (step.target) highlight(step.target);
          const yes = await askYes(describeStep(step, snap), risk.reason);
          if (!yes) {
            results.push('owner said no');
            history.push({ steps: plan.steps, results });
            add('bot', t('ঠিক আছে, ওটা করিনি।', "OK, I didn't do that."));
            return;
          }
        }
        const r = await runStep(step);
        results.push(r.msg);
        if (!r.ok) {
          add('err', r.msg);
          break;
        }
        await sleep(step.action === 'click' ? 450 : 200);
      }
      history.push({ steps: plan.steps.map((s: Step) => ({ action: s.action, target: s.target, value: s.value })), results });
      if (stopRef.current) return;
      if (plan.done || plan.steps.length === 0) {
        if (plan.steps.length) add('bot', t('হয়ে গেছে ✓', 'Done ✓'));
        return;
      }
      await sleep(500);
    }
    add('bot', t('অনেকগুলো ধাপ হয়ে গেছে, এখানে থামলাম। দরকার হলে আবার বলুন।', 'That took many steps, so I stopped here. Say it again if needed.'));
  }

  async function handle(raw: string) {
    const command = raw.trim();
    if (!command || busyRef.current) return;
    add('me', command);
    busyRef.current = true;
    setBusy(true);
    stopRef.current = false;
    try {
      const q = parseQuick(command);
      if (q) {
        await runQuick(q);
      } else if (aiRef.current === false) {
        add(
          'err',
          t(
            `এটা AI ছাড়া বুঝিনি। AI চালু করতে Vercel-এ GEMINI_API_KEY দিন। এখন যা চলে: ${EXAMPLES_BN.slice(0, 3).join(', ')}।`,
            `I can't do that without the AI. Add GEMINI_API_KEY in Vercel to turn it on. Works now: ${EXAMPLES_EN.slice(0, 3).join(', ')}.`,
          ),
        );
      } else {
        await runAI(command);
      }
    } catch (e) {
      add('err', clip(String((e as Error)?.message ?? e), 120));
    } finally {
      busyRef.current = false;
      setBusy(false);
      setPending(null);
    }
  }

  function stop() {
    stopRef.current = true;
    if (pending) answer(false);
    try {
      recRef.current?.abort();
    } catch {
      /* ignore */
    }
    setListening(false);
  }

  function listen() {
    const w = window as any;
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setSrOk(false);
      return;
    }
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new Rec();
    recRef.current = rec;
    rec.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let finalText = '';
    rec.onresult = (ev: any) => {
      let inter = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else inter += r[0].transcript;
      }
      setInterim(inter || finalText);
    };
    rec.onerror = (ev: any) => {
      const e = String(ev?.error ?? '');
      if (e === 'not-allowed' || e === 'service-not-allowed')
        add('err', t('মাইকের অনুমতি নেই। ঠিকানা বারের পাশে 🔒 চেপে Microphone → Allow দিন।', 'Microphone is blocked. Tap 🔒 by the address bar → Microphone → Allow.'));
      else if (e === 'no-speech') add('err', t('কিছু শোনা যায়নি, আবার বলুন।', "I didn't hear anything, try again."));
      else if (e === 'network') add('err', t('ভয়েস বোঝার সার্ভিসে সংযোগ নেই। ইন্টারনেট দেখুন বা লিখে দিন।', 'No connection to the speech service. Check the internet or type it.'));
      else if (e !== 'aborted') add('err', t(`মাইকে সমস্যা: ${e}`, `Microphone problem: ${e}`));
    };
    rec.onend = () => {
      setListening(false);
      setInterim('');
      if (finalText.trim()) void handle(finalText);
    };
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }

  const setLangSaved = (l: Lang) => {
    setLang(l);
    try {
      localStorage.setItem('jk_voice_lang', l);
    } catch {
      /* ignore */
    }
  };
  const toggleSpeak = () => {
    setSpeak((s) => {
      try {
        localStorage.setItem('jk_voice_speak', s ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !s;
    });
  };

  const examples = lang === 'bn' ? EXAMPLES_BN : EXAMPLES_EN;

  return (
    <div data-voice-ui>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="ভয়েস কমান্ড"
          className="btn-gradient fixed bottom-5 right-4 z-[45] flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg"
          style={{ bottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        >
          <MicIcon className="h-6 w-6" />
        </button>
      )}

      {open && (
        <section
          aria-label="ভয়েস কমান্ড"
          className="fixed inset-x-0 bottom-0 z-[70] mx-auto flex max-h-[75dvh] w-full max-w-lg flex-col rounded-t-3xl border border-line bg-surface text-ink shadow-2xl sm:bottom-4 sm:right-4 sm:left-auto sm:rounded-3xl"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {/* header */}
          <div className="flex items-center gap-2 border-b border-line px-4 py-3">
            <p className="font-bold">🎤 ভয়েস কমান্ড</p>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ai ? 'bg-emerald-500/15 text-emerald-700' : 'bg-overlay text-ink-soft'}`}>
              {ai === null ? '…' : ai ? 'AI চালু' : 'AI বন্ধ'}
            </span>
            <div className="ml-auto flex items-center gap-1">
              <div className="flex overflow-hidden rounded-full border border-line text-xs font-bold">
                {(['bn', 'en'] as const).map((l) => (
                  <button key={l} type="button" onClick={() => setLangSaved(l)} aria-pressed={lang === l} className={`px-2.5 py-1 ${lang === l ? 'btn-gradient text-white' : 'text-ink-soft'}`}>
                    {l === 'bn' ? 'বাংলা' : 'EN'}
                  </button>
                ))}
              </div>
              <button type="button" onClick={toggleSpeak} aria-pressed={speak} aria-label={speak ? 'উত্তর বলা বন্ধ করুন' : 'উত্তর জোরে বলুক'} className={`rounded-full px-2 py-1 text-base ${speak ? '' : 'opacity-40'}`}>
                🔊
              </button>
              <button type="button" onClick={() => { stop(); setOpen(false); }} aria-label="বন্ধ" className="rounded-full p-1.5 text-ink-soft">
                ✕
              </button>
            </div>
          </div>

          {/* log */}
          <div className="min-h-[7rem] flex-1 space-y-2 overflow-y-auto px-4 py-3 text-sm" aria-live="polite">
            {log.length === 0 && (
              <div className="text-ink-soft">
                <p className="mb-2">{t('মাইক চেপে বলুন, যেমন:', 'Tap the mic and say, for example:')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {examples.map((e) => (
                    <button key={e} type="button" onClick={() => void handle(e)} className="rounded-full border border-line px-2.5 py-1 text-xs text-ink">
                      {e}
                    </button>
                  ))}
                </div>
                {!ai && ai !== null && (
                  <p className="mt-2 text-xs">{t('এগুলো AI ছাড়াই চলে। এডিট বা সেভের মতো কাজের জন্য AI চালু করতে হবে।', 'These work without the AI. Edits and saves need the AI turned on.')}</p>
                )}
              </div>
            )}
            {log.map((m, i) => (
              <p
                key={i}
                className={
                  m.who === 'me'
                    ? 'ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand/15 px-3 py-1.5'
                    : m.who === 'err'
                      ? 'w-fit max-w-[90%] rounded-2xl rounded-bl-sm bg-red-500/10 px-3 py-1.5 text-red-700'
                      : 'w-fit max-w-[90%] rounded-2xl rounded-bl-sm bg-overlay px-3 py-1.5'
                }
              >
                {m.text}
              </p>
            ))}
            {interim && <p className="ml-auto w-fit max-w-[85%] rounded-2xl px-3 py-1.5 italic text-ink-soft">{interim}…</p>}
            {pending && (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3">
                <p className="font-bold">{t('এটা করব?', 'Do this?')}</p>
                <p className="mt-1">{pending.text}</p>
                {pending.reason && <p className="mt-0.5 text-xs text-ink-soft">{pending.reason}</p>}
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => answer(true)} className="btn-gradient min-h-11 flex-1 rounded-xl text-sm font-bold text-white">
                    {t('হ্যাঁ, করুন', 'Yes, do it')}
                  </button>
                  <button type="button" onClick={() => answer(false)} className="min-h-11 flex-1 rounded-xl border border-line text-sm font-bold">
                    {t('না', 'No')}
                  </button>
                </div>
              </div>
            )}
            <div ref={logEnd} />
          </div>

          {/* controls */}
          <div className="flex items-center gap-2 border-t border-line px-3 py-3">
            <form
              className="flex min-w-0 flex-1 items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const v = typed;
                setTyped('');
                void handle(v);
              }}
            >
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={srOk ? t('অথবা লিখুন…', 'Or type…') : t('এই ব্রাউজারে মাইক চলে না, লিখুন…', 'No mic in this browser, type…')}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm"
                aria-label={t('কমান্ড লিখুন', 'Type a command')}
                disabled={busy}
              />
              {typed.trim() && (
                <button type="submit" disabled={busy} className="min-h-11 rounded-xl border border-line px-3 text-sm font-bold">
                  {t('পাঠান', 'Go')}
                </button>
              )}
            </form>
            {busy ? (
              <button type="button" onClick={stop} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-red-600 text-sm font-bold text-white" aria-label="থামুন">
                ■
              </button>
            ) : (
              <button
                type="button"
                onClick={listen}
                disabled={!srOk}
                aria-label={listening ? 'শোনা থামান' : 'বলুন'}
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white shadow-md disabled:opacity-40 ${listening ? 'animate-pulse bg-red-600' : 'btn-gradient'}`}
              >
                <MicIcon className="h-6 w-6" />
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function MicIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path strokeLinecap="round" d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}
