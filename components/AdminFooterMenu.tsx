'use client';

import { useEffect, useState } from 'react';
import { cleanNavHref } from '@/lib/nav-menu';
import { DEFAULT_FOOTER, MAX_FOOTER_COLUMNS, MAX_FOOTER_LINKS, type FooterColumn } from '@/lib/footer-menu';

const MAX_OPEN = 3;
const inputCls = 'min-h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand';

/** Admin → মেনু → ফুটার: link columns — add / rename / delete / reorder columns and the links inside them. */
export default function AdminFooterMenu() {
  const [cols, setCols] = useState<FooterColumn[] | null>(null);
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [openCols, setOpenCol] = useState<number[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch(`/api/footer-menu?fresh=${Date.now()}`)
      .then((r) => r.json())
      .then((d: FooterColumn[]) => {
        setCols(d);
        setSaved(JSON.stringify(d));
      })
      .catch(() => setCols(DEFAULT_FOOTER));
  }, []);
  if (!cols) return <div className="h-40 animate-pulse rounded-2xl bg-overlay" />;

  const dirty = JSON.stringify(cols) !== saved;
  const bad = cols.some((c) => c.links.some((l) => !l.label.trim() || !cleanNavHref(l.href)));
  /** up to 3 columns can be open together (to compare); opening a 4th closes the one opened longest ago */
  const toggleCol = (i: number, forceOpen = false) =>
    setOpenCol((cur) => (cur.includes(i) && !forceOpen ? cur.filter((x) => x !== i) : cur.includes(i) ? cur : [...cur, i].slice(-MAX_OPEN)));
  const setCol = (i: number, c: FooterColumn) => setCols(cols.map((x, j) => (j === i ? c : x)));
  const moveCol = (i: number, d: number) => {
    const to = i + d;
    if (to < 0 || to >= cols.length) return;
    const l = [...cols];
    [l[i], l[to]] = [l[to], l[i]];
    setCols(l);
    setOpenCol((cur) => cur.map((x) => (x === i ? to : x === to ? i : x)));
  };
  const moveLink = (ci: number, li: number, d: number) => {
    const c = cols[ci];
    const to = li + d;
    if (to < 0 || to >= c.links.length) return;
    const links = [...c.links];
    [links[li], links[to]] = [links[to], links[li]];
    setCol(ci, { ...c, links });
  };

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await fetch('/api/footer-menu', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cols) }).catch(() => null);
    setBusy(false);
    const d = await res?.json().catch(() => null);
    if (!res?.ok) return setMsg({ ok: false, text: d?.error || 'সংরক্ষণ হয়নি' });
    setCols(d);
    setSaved(JSON.stringify(d));
    try {
      localStorage.setItem('jk_footer', JSON.stringify(d));
    } catch {
      /* private mode */
    }
    setMsg({ ok: true, text: '✅ ফুটার সংরক্ষণ হয়েছে — সাইটে এক মিনিটের মধ্যে দেখাবে' });
  }

  return (
    <section className="space-y-4" data-testid="admin-footer-menu">
      <div className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="text-lg font-extrabold text-ink">⬇️ ফুটারের লিংক</h2>
        <p className="mt-1 text-sm text-ink-soft">
          সবার নিচের লিংকের কলামগুলো। কলামে চাপলে খোলে — একসাথে ৩টা পর্যন্ত খোলা রাখা যায় (পাশাপাশি মিলিয়ে দেখতে), ৪র্থটা খুললে সবচেয়ে পুরোনোটা বন্ধ হয়। কলামের নাম বদলান, কলাম বা লিংক যোগ/মুছুন, ← → আর ↑ ↓ দিয়ে ক্রম সাজান। নিচের লেখা (© লাইন) বদলাতে <b className="text-ink">সেটিংস → ফুটারের লেখা</b>।
        </p>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-3">
        {cols.map((c, ci) => (
          <div key={ci} className={`space-y-2 rounded-2xl border p-3 transition ${openCols.includes(ci) ? 'border-brand/60 bg-brand/[0.06] shadow-lg ring-2 ring-brand/20' : 'border-line bg-surface'}`} data-testid="footer-col">
            <div className="flex items-center gap-1.5">
              {openCols.includes(ci) ? (
                <input value={c.title} onChange={(e) => setCol(ci, { ...c, title: e.target.value })} placeholder="কলামের নাম" maxLength={40} className={`${inputCls} font-bold`} data-testid="footer-col-title" />
              ) : (
                <button type="button" onClick={() => toggleCol(ci)} className="min-w-0 flex-1 text-left" data-testid="footer-col-toggle">
                  <span className="block truncate text-sm font-bold text-ink">{c.title || 'নাম নেই'}</span>
                  <span className="block truncate text-[11px] text-ink-soft">{c.links.length}টা লিংক{c.links.length ? ` — ${c.links.slice(0, 3).map((l) => l.label).join(', ')}…` : ''}</span>
                </button>
              )}
              <button type="button" aria-label="বাঁয়ে" disabled={ci === 0} onClick={() => moveCol(ci, -1)} className="rounded-lg px-2 py-1 text-ink-soft hover:bg-overlay disabled:opacity-30">
                ←
              </button>
              <button type="button" aria-label="ডানে" disabled={ci === cols.length - 1} onClick={() => moveCol(ci, 1)} className="rounded-lg px-2 py-1 text-ink-soft hover:bg-overlay disabled:opacity-30">
                →
              </button>
              <button type="button" onClick={() => toggleCol(ci)} className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold ${openCols.includes(ci) ? 'bg-brand text-white' : 'text-ink-soft hover:bg-overlay'}`}>
                {openCols.includes(ci) ? '▲ বন্ধ' : '✎ এডিট'}
              </button>
            </div>
            {openCols.includes(ci) && (<>
            <ul className="space-y-1.5">
              {c.links.map((l, li) => {
                const hb = !cleanNavHref(l.href);
                return (
                  <li key={li} className="rounded-xl bg-overlay/60 p-2" data-testid="footer-link">
                    <div className="flex gap-1.5">
                      <input value={l.label} onChange={(e) => setCol(ci, { ...c, links: c.links.map((x, j) => (j === li ? { ...x, label: e.target.value } : x)) })} placeholder="নাম" maxLength={50} className={inputCls} data-testid="footer-link-label" />
                      <div className="flex flex-col">
                        <button type="button" aria-label="উপরে" disabled={li === 0} onClick={() => moveLink(ci, li, -1)} className="px-1.5 text-xs text-ink-soft disabled:opacity-30">
                          ↑
                        </button>
                        <button type="button" aria-label="নিচে" disabled={li === c.links.length - 1} onClick={() => moveLink(ci, li, 1)} className="px-1.5 text-xs text-ink-soft disabled:opacity-30">
                          ↓
                        </button>
                      </div>
                    </div>
                    <div className="mt-1.5 flex gap-1.5">
                      <input
                        value={l.href}
                        onChange={(e) => setCol(ci, { ...c, links: c.links.map((x, j) => (j === li ? { ...x, href: e.target.value } : x)) })}
                        placeholder="/page বা https://…"
                        className={`${inputCls} ${hb ? 'border-red-500' : ''}`}
                        data-testid="footer-link-href"
                      />
                      <button type="button" onClick={() => setCol(ci, { ...c, links: c.links.filter((_, j) => j !== li) })} className="shrink-0 rounded-lg px-2 text-xs font-bold text-red-500 hover:bg-red-500/10" data-testid="footer-link-delete">
                        মুছুন
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={c.links.length >= MAX_FOOTER_LINKS}
                onClick={() => setCol(ci, { ...c, links: [...c.links, { label: 'নতুন লিংক', href: '/' }] })}
                className="flex-1 rounded-xl border border-dashed border-line py-2 text-sm font-bold text-brand disabled:opacity-40"
                data-testid="footer-link-add"
              >
                ＋ লিংক
              </button>
              <button type="button" onClick={() => {
                  if (!confirm(`"${c.title || 'কলাম'}" কলামটা মুছবেন?`)) return;
                  setCols(cols.filter((_, j) => j !== ci));
                  setOpenCol((cur) => cur.filter((x) => x !== ci).map((x) => (x > ci ? x - 1 : x)));
                }} className="rounded-xl px-3 text-sm font-bold text-red-500 hover:bg-red-500/10">
                কলাম মুছুন
              </button>
            </div>
            </>)}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={cols.length >= MAX_FOOTER_COLUMNS}
          onClick={() => {
            setCols([...cols, { title: 'নতুন কলাম', links: [] }]);
            toggleCol(cols.length, true);
          }}
          className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-bold text-ink disabled:opacity-40"
          data-testid="footer-col-add"
        >
          ＋ নতুন কলাম
        </button>
        <button type="button" onClick={() => confirm('ফুটার আগের মতো (ডিফল্ট) করে দেবেন? সংরক্ষণ চাপলে তবেই কাজ করবে।') && setCols(DEFAULT_FOOTER.map((c) => ({ ...c, links: [...c.links] })))} className="ml-auto rounded-xl px-3 text-sm font-bold text-ink-soft hover:bg-overlay">
          ↺ ডিফল্ট
        </button>
        {(dirty || msg) && (
          <span className="flex items-center gap-2">
            {msg && <span className={`text-sm font-semibold ${msg.ok ? 'text-emerald-600' : 'text-red-500'}`}>{msg.text}</span>}
            {bad && <span className="text-sm font-semibold text-red-500">লাল ঘরের লিংক ঠিক করুন (/ বা https:// দিয়ে)</span>}
            {dirty && (
              <button type="button" onClick={save} disabled={busy || bad} className="btn-gradient rounded-xl px-5 py-2 text-sm font-bold text-white disabled:opacity-50" data-testid="footer-save">
                {busy ? 'সংরক্ষণ হচ্ছে…' : 'ফুটার সংরক্ষণ করুন'}
              </button>
            )}
          </span>
        )}
      </div>
    </section>
  );
}
