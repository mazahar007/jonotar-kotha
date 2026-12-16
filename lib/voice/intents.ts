// Browser-only: runs the no-AI quick intents from lib/voice/quick.ts on the
// admin page. Nothing here saves anything: it opens sections and tabs, types
// in the search box, picks area filters, opens an empty add form, scrolls,
// or closes a form with "বাতিল".
import { findByLabel, findSearchBox, labelOf, looseEq, pickOption, realClick, scrollPage, setValue, sleep, visible } from './dom';
import type { Intent } from './quick';

export interface IntentEnv {
  bn: boolean;
  currentTab: () => string;
  openTab: (tab: string) => void | Promise<void>;
  openMenu?: () => void;
  note?: (text: string) => void;
}

/** Polls until fn returns something (or time runs out). */
export async function waitFor<T>(fn: () => T | null | undefined, ms = 4000): Promise<T | null> {
  const end = Date.now() + ms;
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() >= end) return null;
    await sleep(120);
  }
}

const SUB_NAME = { facility: 'প্রতিষ্ঠান', doctor: 'ডাক্তার', test: 'টেস্টের দাম', feedback: 'তথ্য ভুল রিপোর্ট' } as const;

/** Runs one intent; true when it worked, else a message for the admin. */
export async function runIntent(it: Intent, env: IntentEnv): Promise<true | string> {
  const t = (bn: string, en: string) => (env.bn ? bn : en);
  const openTab = async (tab: string) => {
    if (env.currentTab() !== tab) {
      await env.openTab(tab);
      await sleep(450);
    }
  };
  switch (it.kind) {
    case 'tab':
      await openTab(it.tab);
      return true;
    case 'sub': {
      const tabEl = await waitFor(() => findByLabel('[role=tab]', [SUB_NAME[it.sub]]));
      if (!tabEl) return t('স্বাস্থ্য সেবার ভেতরের ট্যাব পাওয়া যায়নি', 'Could not find the health tabs');
      if (tabEl.getAttribute('aria-selected') !== 'true') {
        realClick(tabEl);
        await sleep(350);
      }
      return true;
    }
    case 'search': {
      let box = await waitFor(() => findSearchBox(), 1500);
      if (!box && env.currentTab() !== 'health') {
        await openTab('health');
        box = await waitFor(() => findSearchBox());
      }
      if (!box) return t('এই পাতায় খোঁজার ঘর নেই', 'There is no search box on this page');
      box.scrollIntoView({ block: 'center' });
      setValue(box, it.text);
      return true;
    }
    case 'filter': {
      const find = () => findByLabel('button[aria-haspopup=listbox]', [it.key]);
      let dd = await waitFor(find, 2500);
      if (!dd) {
        // phones: the area filters sit behind the "ফিল্টার" button
        const toggle = [...document.querySelectorAll<HTMLElement>('button[aria-expanded="false"]')].find((b) => visible(b) && /ফিল্টার/.test(b.textContent ?? ''));
        if (toggle) {
          realClick(toggle);
          dd = await waitFor(find, 2000);
        }
      }
      if (!dd) return t(`“${it.key}” ফিল্টার এই পাতায় নেই`, `No “${it.key}” filter on this page`);
      if (dd.hasAttribute('disabled')) return t(`“${it.key}” ফিল্টার এখন বন্ধ (আগে জেলা বাছুন)`, `The “${it.key}” filter is off (pick a district first)`);
      const r = await pickOption(dd, it.alts.length ? it.alts : [it.value]);
      if (!r.ok) return t(`${it.key} তালিকায় “${it.value}” পাওয়া যায়নি`, `“${it.value}” is not in the ${it.key} list`);
      await sleep(500);
      return true;
    }
    case 'new': {
      const btn = await waitFor(() => findByLabel('button', ['নতুন যোগ করুন', '+ নতুন', 'নতুন']), 3000);
      if (!btn) return t('এই পাতায় “নতুন” বোতাম নেই', 'There is no “new” button on this page');
      realClick(btn);
      await sleep(300);
      env.note?.(t('ফর্ম খোলা হয়েছে। বলে দিন কী লিখব, অথবা নিজে লিখে সংরক্ষণ করুন।', 'The form is open. Tell me what to fill in, or type it and save.'));
      return true;
    }
    case 'scroll':
      scrollPage(it.dir);
      return true;
    case 'cancel': {
      const btn = [...document.querySelectorAll<HTMLElement>('button')].find((b) => visible(b) && looseEq(labelOf(b), 'বাতিল') === 2);
      if (!btn) return t('খোলা কোনো ফর্ম নেই', 'No open form');
      realClick(btn);
      return true;
    }
    case 'menu':
      env.openMenu?.();
      return true;
  }
}
