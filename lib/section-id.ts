import type { ServiceIcon } from './services-catalog';

/**
 * What makes each home section itself, whatever order the admin puts them in: its icon (the same one
 * its page has in the menu), its colour and the shape of its signboard (.jk-sign[data-sec] in globals.css).
 */
export interface SectionId {
  icon: ServiceIcon;
  /** short name for the section list */
  name: string;
  /** what one does there, in a few words */
  does: string;
  color: string;
}
export const SECTION_ID: Record<string, SectionId> = {
  survey: { icon: 'poll', name: 'জরিপ', does: 'ভোট দিন, ফল দেখুন', color: '#6d28d9' },
  reports: { icon: 'report', name: 'রিপোর্ট', does: 'সমস্যা জানান, সমাধান দেখুন', color: '#1d4ed8' },
  weather: { icon: 'weather', name: 'আবহাওয়া', does: 'আজকের বৃষ্টি, তাপ আর সতর্কতা', color: '#0369a1' },
  safety: { icon: 'shield', name: 'নিরাপত্তা', does: 'এলাকার অবস্থা বুঝে বের হোন', color: '#047857' },
  map: { icon: 'map', name: 'ম্যাপ', does: 'কাছের হাসপাতাল, ফার্মেসি খুঁজুন', color: '#155e75' },
  emergency: { icon: 'sos', name: 'জরুরি', does: 'পুলিশ, ফায়ার, অ্যাম্বুলেন্সে কল', color: '#b91c1c' },
  services: { icon: 'health', name: 'সেবার নম্বর', does: 'হাসপাতাল, থানায় এক চাপে কল', color: '#be123c' },
  guide: { icon: 'guide', name: 'সরকারি সেবা', does: 'এনআইডি, জন্ম সনদ, পাসপোর্টের নিয়ম', color: '#14532d' },
  roads: { icon: 'road', name: 'রাস্তা', does: 'জ্যাম, পানি, বিদ্যুতের খবর', color: '#334155' },
  social: { icon: 'social', name: 'সোশ্যাল', does: 'গ্রুপ আর পেজের দরকারি পোস্ট', color: '#4338ca' },
  lost: { icon: 'lost', name: 'হারানো-প্রাপ্তি', does: 'হারানো মানুষ, কাগজ, জিনিস খুঁজুন', color: '#a16207' },
  bazar: { icon: 'bazar', name: 'বাজারদর', does: 'আজ কোন জিনিসের কত দাম', color: '#c2410c' },
  jobs: { icon: 'job', name: 'চাকরি', does: 'কাজ খুঁজুন, আবেদন করুন', color: '#a21caf' },
  rent: { icon: 'rent', name: 'বাসা ও টিউশন', does: 'বাসা, মেস, শিক্ষক খুঁজুন', color: '#1e40af' },
  agro: { icon: 'agro', name: 'কৃষি', does: 'ফসলের দাম, কেনাবেচা, পরামর্শ', color: '#3f6212' },
  travel: { icon: 'travel', name: 'ভ্রমণ', does: 'কোথায় যাবেন, কীভাবে যাবেন', color: '#0f766e' },
  community: { icon: 'people', name: 'কমিউনিটি', does: 'কারা কাজ করছেন, কী ফল হলো', color: '#92400e' },
  people: { icon: 'family', name: 'এলাকার মানুষ', does: 'কে এলাকায়, কে বাইরে', color: '#0e7490' },
};
