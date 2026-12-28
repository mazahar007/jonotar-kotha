'use client';

import { useEffect, useState } from 'react';
import { bnNum, timeAgoBn } from '@/lib/time';
import { deg, n0, n1, rainLine, sky, summary, uvText, visText, windFrom, type Sky } from '@/lib/weather/words';
import type { Air, Forecast, Place } from '@/lib/weather/types';

export function SkyFx({ kind, day }: { kind: Sky; day: boolean }) {
  return (
    <div className="wx-fx" aria-hidden>
      {kind === 'clear' && (day ? <div className="wx-sun" /> : <div className="wx-stars" />)}
      {(kind === 'cloud' || kind === 'rain' || kind === 'storm') && (
        <>
          <div className="wx-cloud" style={{ width: 260, height: 70, right: '4%', top: '10%' }} />
          <div className="wx-cloud" style={{ width: 200, height: 56, right: '34%', top: '34%', animationDuration: '34s' }} />
        </>
      )}
      {kind === 'fog' && [12, 40, 66].map((t, i) => <div key={t} className="wx-mist" style={{ top: `${t}%`, animationDuration: `${16 + i * 5}s` }} />)}
      {(kind === 'rain' || kind === 'storm') && <div className="wx-rainfall" />}
      {kind === 'storm' && <div className="wx-flash" />}
    </div>
  );
}

/** ফোনে বাংলা কণ্ঠ থাকলে পড়ে শোনায় */
function useSpeak() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const find = () => setVoice(speechSynthesis.getVoices().find((v) => /^bn/i.test(v.lang)) ?? null);
    find();
    speechSynthesis.addEventListener?.('voiceschanged', find);
    return () => {
      speechSynthesis.removeEventListener?.('voiceschanged', find);
      speechSynthesis.cancel();
    };
  }, []);
  function toggle(text: string) {
    if (talking) {
      speechSynthesis.cancel();
      setTalking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(text.replace(/°/g, ' ডিগ্রি'));
    u.voice = voice;
    u.lang = voice?.lang ?? 'bn-BD';
    u.onend = u.onerror = () => setTalking(false);
    setTalking(true);
    speechSynthesis.speak(u);
  }
  return { can: !!voice, talking, toggle };
}

export default function NowCard({ place, f, air, now, old, busy, reload }: { place: Place; f: Forecast; air: Air | null; now: number; old: boolean; busy: boolean; reload: () => void }) {
  const s = sky(f.now.code, f.now.day);
  const d = f.days[0];
  const full = f.src === 'open-meteo';
  const say = useSpeak();
  const [sent, setSent] = useState('');
  const diff = full && f.yday?.max != null && d?.max != null ? Math.round(d.max - f.yday.max) : null;

  async function share() {
    const text = summary(place.name, f, air);
    const url = `${location.origin}/weather`;
    try {
      if (navigator.share) await navigator.share({ title: 'আবহাওয়া, জনতার কথা', text, url });
      else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setSent('লেখা কপি হয়েছে');
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setSent('পাঠানো গেল না');
    }
    setTimeout(() => setSent(''), 3000);
  }

  const facts: [string, string, string][] = [
    ['আর্দ্রতা', n0(f.now.rh, '%'), (f.now.rh ?? 0) >= 80 ? 'বাতাস ভেজা' : (f.now.rh ?? 60) < 40 ? 'বাতাস শুকনা' : ''],
    ['বাতাস', n0(f.now.ws, ' কিমি/ঘণ্টা'), windFrom(f.now.wd)],
    ['দমকা', n0(f.now.gust, ' কিমি/ঘণ্টা'), ''],
    ['দেখা যায়', visText(f.now.vis), (f.now.vis ?? 9999) < 1000 ? 'কুয়াশা' : ''],
    ['রোদের তেজ (UV)', n0(f.now.uv), uvText(f.now.uv)],
    ['মেঘ', n0(f.now.cloud, '%'), ''],
    ['বায়ুচাপ', n0(f.now.p, ' hPa'), ''],
    ['আজকের বৃষ্টি', full ? n1(d?.r ?? null, ' মিমি') : '—', full && d?.pp != null ? `সম্ভাবনা ${bnNum(d.pp)}%` : ''],
  ];
  // যা উৎসে নেই তা ফাঁকা ঘর হিসেবে দেখাই না
  const shown = facts.filter(([, v]) => v !== '—' && v !== 'জানা নেই');

  return (
    <section id="now" className="wx-anchor" aria-label={`${place.name}, এখনকার আবহাওয়া`}>
      <div className="wx-sky relative overflow-hidden rounded-3xl p-5 sm:p-8" data-sky={s.kind} data-day={f.now.day ? 1 : 0} data-testid="wx-now">
        <SkyFx kind={s.kind} day={f.now.day} />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold leading-tight sm:text-3xl">{place.name}</h2>
            <p className="text-sm text-white/85">{place.sub}</p>
          </div>
          <div className="flex gap-2">
            {say.can && (
              <button type="button" onClick={() => say.toggle(summary(place.name, f, air))} className="min-h-11 rounded-xl bg-black/25 px-3.5 text-sm font-bold backdrop-blur transition hover:bg-black/40">
                {say.talking ? '⏹ থামান' : '🔊 শুনুন'}
              </button>
            )}
            <button type="button" onClick={share} className="min-h-11 rounded-xl bg-black/25 px-3.5 text-sm font-bold backdrop-blur transition hover:bg-black/40" data-testid="wx-share">
              {sent || 'পাঠান'}
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-4">
          <div className="flex items-center gap-4">
            <span className="text-6xl sm:text-7xl" aria-hidden>
              {s.icon}
            </span>
            <span className="text-7xl font-bold leading-none tracking-tight sm:text-8xl" data-testid="wx-temp">
              {deg(f.now.t)}
            </span>
          </div>
          <div className="text-base leading-relaxed">
            <p className="text-xl font-bold">{s.text}</p>
            <p className="text-white/90">গায়ে লাগছে {deg(f.now.feels)}র মতো</p>
            {full && d && (
              <p className="text-white/90">
                আজ সর্বোচ্চ {deg(d.max)}, সর্বনিম্ন {deg(d.min)}
                {diff != null && diff !== 0 ? `, গতকালের চেয়ে দিনে ${bnNum(Math.abs(diff))}° ${diff > 0 ? 'বেশি' : 'কম'}` : ''}
              </p>
            )}
          </div>
        </div>
        <p className="mt-5 max-w-2xl rounded-2xl bg-black/25 px-4 py-3 text-base font-semibold leading-relaxed backdrop-blur" data-testid="wx-rainline">
          {rainLine(f)}
        </p>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {shown.map(([k, v, more]) => (
          <div key={k} className="rounded-2xl border border-line bg-surface px-4 py-3">
            <dt className="text-xs font-semibold text-ink-soft">{k}</dt>
            <dd className="mt-0.5 text-lg font-bold text-ink">{v}</dd>
            {more && <dd className="text-xs text-ink-soft">{more}</dd>}
          </div>
        ))}
      </dl>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs leading-relaxed text-ink-soft" data-testid="wx-stamp">
        <span>
          {old ? (
            <b className="text-ink">নতুন তথ্য আনা যাচ্ছে না, এটা {timeAgoBn(new Date(f.fetched).toISOString(), now)} নেওয়া তথ্য। </b>
          ) : (
            `তথ্য নেওয়া হয়েছে ${timeAgoBn(new Date(f.fetched).toISOString(), now)}। `
          )}
          উৎস: {full ? 'Open-Meteo' : 'MET Norway'}। এগুলো কম্পিউটার মডেলের হিসাব, থার্মোমিটারের মাপ নয়।
          {!full && ' মূল উৎস এখন সাড়া দিচ্ছে না, তাই বিকল্প উৎস চলছে; বৃষ্টির সম্ভাবনা আর কুয়াশার দূরত্ব এতে নেই।'}
        </span>
        <button type="button" onClick={reload} disabled={busy} className="min-h-11 font-bold text-brand disabled:opacity-60" data-testid="wx-reload">
          {busy ? 'আনছি…' : '↻ এখনই নতুন করে দেখুন'}
        </button>
      </div>
    </section>
  );
}
