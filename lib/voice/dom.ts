// Browser-only: takes a compact snapshot of what is on the admin page (so the
// AI knows what it can press) and runs one step at a time. The voice panel
// itself (anything inside [data-voice-ui]) is left out.
import type { SnapElement, Snapshot, Step } from './plan';

const ATTR = 'data-vx-id';
let counter = 0;

const SELECTOR = [
  'a[href]', 'button', 'input:not([type=hidden])', 'select', 'textarea', 'summary',
  '[role=button]', '[role=tab]', '[role=link]', '[role=option]', '[role=menuitem]', '[role=checkbox]',
  '[role=switch]', '[role=radio]', '[role=combobox]', '[role=textbox]', '[contenteditable=""]', '[contenteditable=true]',
].join(',');

const MAX_ELEMENTS = 160;
const MAX_TEXT = 2000;

export const norm = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();
const clip = (s: unknown, n: number) => {
  const t = norm(s);
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
};

const ours = (el: Element) => !!el.closest('[data-voice-ui]');

export function visible(el: Element): boolean {
  if (ours(el)) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) {
    if (!(el.matches('input[type=checkbox],input[type=radio]') && el.closest('label'))) return false;
  }
  const st = getComputedStyle(el);
  if (st.visibility === 'hidden' || st.display === 'none') return false;
  if (el.closest('[aria-hidden=true],[inert]')) return false;
  return true;
}

function openDialog(): Element | null {
  const list = [...document.querySelectorAll('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]')].filter(visible);
  return list[list.length - 1] || null;
}

function idOf(el: Element): string {
  let id = el.getAttribute(ATTR);
  if (!id) {
    id = 'e' + ++counter;
    el.setAttribute(ATTR, id);
  }
  return id;
}

const text = (el: Element | null | undefined) => (el instanceof HTMLElement ? el.innerText : el?.textContent) ?? '';

export function labelOf(el: Element): string {
  const aria = el.getAttribute('aria-label');
  if (aria) return aria;
  const by = el.getAttribute('aria-labelledby');
  if (by) {
    const t = by.split(/\s+/).map((i) => text(document.getElementById(i))).join(' ');
    if (norm(t)) return t;
  }
  const f = el as HTMLInputElement;
  if (f.labels && f.labels.length) return [...f.labels].map((l) => l.innerText).join(' ');
  const wrap = el.closest('label');
  if (wrap && norm(wrap.innerText) && el.matches('input,select,textarea')) return wrap.innerText;
  if (el.matches('input,select,textarea') || el.getAttribute('role') === 'combobox') {
    let node: Element = el;
    for (let i = 0; i < 3 && node.parentElement; i++) {
      const prev = node.previousElementSibling;
      if (prev) {
        const t = norm(text(prev));
        if (t && t.length < 120 && !prev.matches(SELECTOR) && !prev.querySelector(SELECTOR)) return t;
        break;
      }
      node = node.parentElement;
    }
    if (f.placeholder) return f.placeholder;
    if (f.name) return f.name;
  }
  return text(el) || f.value || (el as HTMLElement).title || el.querySelector?.('img[alt]')?.getAttribute('alt') || '';
}

function kindOf(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (tag === 'input') {
    const t = (el.getAttribute('type') || 'text').toLowerCase();
    return t === 'submit' || t === 'image' ? 'submit' : t;
  }
  if (tag === 'button') {
    const b = el as HTMLButtonElement;
    const t = (el.getAttribute('type') || (b.form ? 'submit' : 'button')).toLowerCase();
    return t === 'submit' && b.form ? 'submit' : 'button';
  }
  return el.getAttribute('role') || tag;
}

const DANGER = /মুছ|ডিলিট|delete|remove|নিশ্চিত|confirm|are you sure|আপনি কি|হ্যাঁ/i;

export function snapshot(): Snapshot {
  const dialog = openDialog();
  const scope: ParentNode = dialog || document;
  const els = [...scope.querySelectorAll(SELECTOR)].filter(visible);
  const inView = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  };
  els.sort((a, b) => (inView(b) ? 1 : 0) - (inView(a) ? 1 : 0));
  const dialogText = dialog ? clip(text(dialog), 400) : '';
  const dialogDanger = DANGER.test(dialogText);
  const elements: SnapElement[] = [];
  for (const el of els.slice(0, MAX_ELEMENTS)) {
    const kind = kindOf(el);
    const e: SnapElement = {
      id: idOf(el),
      tag: el.tagName.toLowerCase(),
      kind,
      label: clip(labelOf(el), 90),
      inForm: !!el.closest('form'),
      inDialog: !!(dialog && dialog.contains(el)),
      dialogDanger: !!(dialog && dialog.contains(el) && dialogDanger),
    };
    if (el.matches('input,textarea')) {
      const f = el as HTMLInputElement;
      if (!['checkbox', 'radio', 'file', 'password'].includes(kind)) e.value = clip(f.value, 80);
      if (f.placeholder) e.placeholder = clip(f.placeholder, 60);
      if (['checkbox', 'radio'].includes(kind)) e.checked = f.checked;
    }
    if (el.tagName === 'SELECT') {
      const s = el as HTMLSelectElement;
      e.value = clip(s.selectedOptions[0]?.text ?? '', 60);
      e.options = [...s.options].slice(0, 40).map((o) => clip(o.text, 40));
    }
    const ac = el.getAttribute('aria-checked') ?? el.getAttribute('aria-pressed') ?? el.getAttribute('aria-selected');
    if (ac != null) e.checked = ac === 'true';
    if (el.getAttribute('aria-expanded') != null) e.expanded = el.getAttribute('aria-expanded') === 'true';
    if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') e.disabled = true;
    if (el.tagName === 'A') {
      const href = (el as HTMLAnchorElement).href;
      try {
        const u = new URL(href, location.href);
        e.href = u.origin === location.origin ? u.pathname + u.search + u.hash : u.href;
      } catch {
        e.href = href;
      }
    }
    elements.push(e);
  }
  const headings = [...document.querySelectorAll('h1,h2,h3')].filter(visible).slice(0, 12).map((h) => clip(text(h), 80));
  const status = [...document.querySelectorAll('[role=status],[role=alert],[aria-live]')]
    .filter(visible)
    .map((n) => clip(text(n), 160))
    .filter(Boolean)
    .slice(0, 5);
  const root = (dialog || document.body) as HTMLElement;
  const lines: string[] = [];
  lines.push(`URL: ${location.pathname}${location.search}`);
  if (dialog) lines.push(`OPEN DIALOG: ${dialogText}`);
  if (status.length) lines.push(`MESSAGES: ${status.join(' | ')}`);
  if (headings.length) lines.push(`HEADINGS: ${headings.join(' | ')}`);
  lines.push('ELEMENTS:');
  for (const e of elements) {
    const bits = [e.id, `${e.tag}[${e.kind}]`, `"${e.label}"`];
    if (e.value) bits.push(`value="${e.value}"`);
    if (e.placeholder && e.placeholder !== e.label) bits.push(`placeholder="${e.placeholder}"`);
    if (e.checked !== undefined) bits.push(e.checked ? 'on' : 'off');
    if (e.expanded !== undefined) bits.push(e.expanded ? 'open' : 'closed');
    if (e.options) bits.push(`options=[${e.options.join(' / ')}]`);
    if (e.disabled) bits.push('disabled');
    if (e.href && !e.href.startsWith('javascript:')) bits.push(`-> ${e.href}`);
    lines.push(bits.join(' | '));
  }
  if (els.length > MAX_ELEMENTS) lines.push(`(${els.length - MAX_ELEMENTS} more elements not listed; scroll to see others)`);
  lines.push('VISIBLE TEXT:');
  lines.push(clip(root.innerText, MAX_TEXT));
  return { url: location.href, title: document.title, elements, text: lines.join('\n') };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function find(id: string): HTMLElement | null {
  return id ? document.querySelector<HTMLElement>(`[${ATTR}="${CSS.escape(id)}"]`) : null;
}

export function realClick(el: HTMLElement) {
  el.scrollIntoView({ block: 'center', inline: 'center' });
  const r = el.getBoundingClientRect();
  const opts = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
  el.dispatchEvent(new PointerEvent('pointerdown', { ...opts, pointerType: 'touch' }));
  el.dispatchEvent(new MouseEvent('mousedown', opts));
  el.focus?.({ preventScroll: true });
  el.dispatchEvent(new PointerEvent('pointerup', { ...opts, pointerType: 'touch' }));
  el.dispatchEvent(new MouseEvent('mouseup', opts));
  el.click();
}

/** React ignores el.value = x; use the native setter and fire input/change. */
export function setValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Loose match for Bangla/English option text: ignores case, spaces and counts like "(১২)". */
export function looseEq(a: string, b: string): 0 | 1 | 2 {
  const n = (s: string) => norm(s).toLowerCase().replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+/g, '');
  const x = n(a);
  const y = n(b);
  if (!x || !y) return 0;
  if (x === y) return 2;
  return x.includes(y) ? 1 : 0;
}

/** Opens a custom dropdown (button with aria-haspopup) and picks the matching option. */
export async function pickOption(trigger: HTMLElement, value: string | string[]): Promise<{ ok: boolean; msg: string }> {
  const values = (Array.isArray(value) ? value : [value]).filter(Boolean);
  if (trigger.getAttribute('aria-expanded') !== 'true') realClick(trigger);
  for (let i = 0; i < 12; i++) {
    await sleep(150);
    const opts = [...document.querySelectorAll<HTMLElement>('[role=option],[role=menuitem]')].filter(
      (o) => visible(o) && o.getAttribute('aria-disabled') !== 'true',
    );
    let hit: HTMLElement | undefined;
    for (const strict of [2, 1] as const) {
      for (const v of values) {
        hit = opts.find((o) => looseEq(text(o), v) >= strict);
        if (hit) break;
      }
      if (hit) break;
    }
    if (hit) {
      realClick(hit);
      return { ok: true, msg: `বাছাই: ${clip(text(hit), 40)}` };
    }
  }
  // close it again
  if (trigger.getAttribute('aria-expanded') === 'true') realClick(trigger);
  return { ok: false, msg: `“${values[0] ?? ''}” অপশন পাওয়া যায়নি` };
}

export async function runStep(step: Step): Promise<{ ok: boolean; msg: string }> {
  const el = find(step.target);
  if (['click', 'fill', 'select', 'check', 'uncheck'].includes(step.action) && !el) return { ok: false, msg: 'জিনিসটা পাতায় আর নেই' };
  switch (step.action) {
    case 'click':
      realClick(el!);
      return { ok: true, msg: 'চাপা হয়েছে' };
    case 'fill': {
      el!.scrollIntoView({ block: 'center' });
      el!.focus();
      if (el!.isContentEditable) {
        el!.textContent = step.value;
        el!.dispatchEvent(new InputEvent('input', { bubbles: true, data: step.value }));
      } else if (el!.matches('input,textarea')) {
        const f = el as HTMLInputElement;
        if (f.type === 'file' || f.type === 'password') return { ok: false, msg: 'এই ঘরে লেখা যাবে না' };
        setValue(f, step.value);
      } else return { ok: false, msg: 'এটা লেখার ঘর নয়' };
      return { ok: true, msg: 'লেখা হয়েছে' };
    }
    case 'select': {
      if (el instanceof HTMLSelectElement) {
        const opt = [...el.options].find((o) => looseEq(o.text, step.value)) || [...el.options].find((o) => looseEq(o.value, step.value));
        if (!opt) return { ok: false, msg: `“${step.value}” অপশন পাওয়া যায়নি` };
        setValue(el, opt.value);
        return { ok: true, msg: `বাছাই: ${norm(opt.text)}` };
      }
      return pickOption(el!, step.value);
    }
    case 'check':
    case 'uncheck': {
      const want = step.action === 'check';
      const state = el!.matches('input') ? (el as HTMLInputElement).checked : (el!.getAttribute('aria-checked') ?? el!.getAttribute('aria-pressed')) === 'true';
      if (state !== want) realClick(el!);
      return { ok: true, msg: want ? 'চালু' : 'বন্ধ' };
    }
    case 'press': {
      const target = el || (document.activeElement as HTMLElement | null) || document.body;
      const key = step.value || 'Enter';
      const init = { key, code: key, bubbles: true, cancelable: true };
      target.dispatchEvent(new KeyboardEvent('keydown', init));
      target.dispatchEvent(new KeyboardEvent('keyup', init));
      const f = target as HTMLInputElement;
      if (key === 'Enter' && f.form && f.matches('input')) f.form.requestSubmit();
      return { ok: true, msg: `${key} চাপা হয়েছে` };
    }
    case 'scroll': {
      if (el) {
        el.scrollIntoView({ block: 'center' });
        return { ok: true, msg: 'স্ক্রল হয়েছে' };
      }
      scrollPage(step.value);
      return { ok: true, msg: 'স্ক্রল হয়েছে' };
    }
    case 'wait':
      await sleep(Math.min(3000, Number(step.value) || 800));
      return { ok: true, msg: 'অপেক্ষা শেষ' };
    case 'read':
      return { ok: true, msg: 'পড়া হয়েছে' };
    default:
      // open_section is run by the voice button itself
      return { ok: false, msg: 'এই ধাপ এখানে চলে না' };
  }
}

export function scrollPage(dir: string) {
  const v = dir.toLowerCase();
  if (v === 'top') scrollTo({ top: 0, behavior: 'smooth' });
  else if (v === 'bottom') scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
  else scrollBy({ top: (v === 'up' ? -1 : 1) * innerHeight * 0.8, behavior: 'smooth' });
}

export function highlight(id: string) {
  const el = find(id);
  if (!el) return;
  const old = el.style.outline;
  el.style.outline = '3px solid #10b981';
  setTimeout(() => {
    el.style.outline = old;
  }, 1500);
}

// ---------- helpers for the no-AI quick commands ----------

/** First visible element matching selector whose label loosely equals one of names. */
export function findByLabel(selector: string, names: string[]): HTMLElement | null {
  const els = [...document.querySelectorAll<HTMLElement>(selector)].filter(visible);
  for (const strict of [2, 1] as const) {
    for (const n of names) {
      const hit = els.find((e) => looseEq(labelOf(e), n) >= strict);
      if (hit) return hit;
    }
  }
  return null;
}

/** The page's search box (placeholder/label "খুঁজুন" or "search"). */
export function findSearchBox(): HTMLInputElement | null {
  const els = [...document.querySelectorAll<HTMLInputElement>('input[type=search],input:not([type]),input[type=text]')].filter(visible);
  return els.find((e) => /খুঁজ|খোঁজ|search|সার্চ/i.test(`${e.getAttribute('aria-label') ?? ''} ${e.placeholder}`)) ?? null;
}
