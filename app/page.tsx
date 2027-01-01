import BottomNav from '@/components/BottomNav';
import EmergencyStrip from '@/components/EmergencyStrip';
import River from '@/components/river/River';
import Header from '@/components/Header';
import Hero from '@/components/Hero';
import HomeFeed from '@/components/HomeFeed';
import { getActiveBroadcasts } from '@/lib/broadcasts';
import { getCategories, getReports, getVolunteers } from '@/lib/store';
import { DEFAULT_SETTINGS, getHomeSections, getSettings } from '@/lib/settings';
import { DEFAULT_HOME_SECTIONS } from '@/lib/home-sections';

export const dynamic = 'force-dynamic';

/** One failing data source must never take the whole home page down. */
async function safe<T>(load: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await load();
  } catch (e) {
    console.error('home data load failed:', e instanceof Error ? e.message : e);
    return fallback;
  }
}

export default async function HomePage() {
  const [categories, reports, volunteers, settings, sections, alerts] = await Promise.all([
    safe(() => getCategories(), []),
    safe(() => getReports(), []),
    safe(() => getVolunteers(), []),
    safe(() => getSettings(), DEFAULT_SETTINGS),
    safe(() => getHomeSections(), DEFAULT_HOME_SECTIONS),
    safe(() => getActiveBroadcasts({ division_id: 8, district_id: 1, upazila_id: 1, thana_id: null }), []),
  ]);
  return (
    <>
      {/* Phase 21d — overlay header: fixed pill floating over the hero,
          whose background spans the full viewport from the top edge. */}
      <Header overlay />
      {/* Search, every service and the little 3D neighbourhood; then the sections in the admin's order. */}
      <River>
      <Hero settings={settings} alert={<EmergencyStrip first={alerts.map(({ id, title, body }) => ({ id, title, body }))} />} />
      <HomeFeed
        sections={sections}
        categories={categories}
        reports={reports}
        volunteers={volunteers}
        siteName={settings.site_name}
        footerText={settings.footer_text}
        footerBlurb={settings.footer_blurb}
        emergencyNumbers={settings.emergency_numbers.length > 0 ? settings.emergency_numbers : DEFAULT_SETTINGS.emergency_numbers}
      />
      </River>
      <BottomNav />
    </>
  );
}
