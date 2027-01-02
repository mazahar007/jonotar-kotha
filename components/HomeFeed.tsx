'use client';

import type { Category, Report, Volunteer } from '@/lib/types';
import { DEFAULT_HOME_SECTIONS, isCustom, sectionLook, type HomeSectionConfig, type SectionLook } from '@/lib/home-sections';
import { SectionHeadContext } from './SectionHeadContext';
import CustomHomeSection from './CustomHomeSection';
import type { EmergencyNumber } from '@/lib/settings';
import EmergencyBanner from './EmergencyBanner';
import HomeSection, { Ghat } from './HomeSection';
import HomeStatsStrip from './HomeStatsStrip';
import SampleSectionHead from './SampleSectionHead';
import SectionGuide from './SectionGuide';
import SiteFooter from './SiteFooter';
import Near from './Near';

// Each section's code and data arrive when the reader gets near it; its heading is there from the start.
const load = {
  reports: () => import('./HomeReportsSection'),
  boards: () => import('./CommunityBoards'),
  people: () => import('./HomeMemberSections'),
  survey: () => import('./HomeMemberSections').then((m) => ({ default: m.HomeSurveySection })),
  services: () => import('./HomeServicesSection'),
  social: () => import('./HomeSocialSection'),
  bazar: () => import('./HomeBazarSection'),
  listings: () => import('./HomeListingsSection'),
  travel: () => import('./HomeTravelSection'),
  weather: () => import('./HomeWeatherSection'),
  roads: () => import('./RoadsExplorer'),
  guide: () => import('./HomeGuideSection'),
  finds: () => import('./HomeFindsSection'),
  map: () => import('./HomeMapSection'),
  safety: () => import('./SafetyScoreSection'),
};

/**
 * Every home section below the hero, in the order set in admin → হোম সেকশন
 * (hidden ones are skipped). Colours come from each section's position.
 */
export default function HomeFeed({
  reports,
  volunteers,
  categories,
  siteName,
  footerText,
  footerBlurb,
  emergencyNumbers,
  sections = DEFAULT_HOME_SECTIONS,
}: {
  reports: Report[];
  volunteers: Volunteer[];
  categories: Category[];
  siteName: string;
  footerText?: string;
  footerBlurb?: string;
  emergencyNumbers: EmergencyNumber[];
  /** order, visibility and headings from admin → হোম সেকশন */
  sections?: HomeSectionConfig[];
}) {
  // colours follow position among the coloured sections (the edge-to-edge banner is skipped)
  let position = 0;
  const blocks = sections
    .filter((sec) => sec.visible)
    .map((sec) => {
      if (sec.key === 'emergency') {
        return (
          <section key={sec.key} id="ghat-emergency" className="relative scroll-mt-24 pb-6">
            <Ghat stop="emergency" at={0.6} />
            <div className="mx-auto w-full max-w-7xl px-4">
            <EmergencyBanner numbers={emergencyNumbers} fullWidth title={sec.title} text={sec.subtext} buttonText={sec.button_text} buttonLink={sec.button_link} />
            </div>
          </section>
        );
      }
      const i = position++;
      const look = sectionLook(i);
      const head = { badge: sec.badge, title: sec.title, gradient: sec.gradient, subtext: sec.subtext, stacked: sec.stacked, color: look.badge, sec: sec.key };
      const body = renderSection(sec, { reports, volunteers, categories, look });
      if (!body) return null;
      return (
        <SectionHeadContext.Provider key={sec.key} value={head}>
          {sec.key === 'people' ? (
            body
          ) : (
            <HomeSection stop={sec.key} at={i % 2 ? 0.34 : 0.66} beside={BESIDE.has(sec.key)}>
              {body}
            </HomeSection>
          )}
        </SectionHeadContext.Provider>
      );
    });

  return (
    <>
      {blocks}
      <SectionGuide keys={sections.filter((s) => s.visible).map((s) => s.key)} />
      <Ghat stop="sea" className="h-[190px] sm:h-[230px]" />
      <SiteFooter siteName={siteName} numbers={emergencyNumbers} footerText={footerText} blurb={footerBlurb} />
    </>
  );
}

/** sections whose heading stands alone on the left, so the scene can stand beside it on wide screens */
const BESIDE = new Set<string>(['survey', 'reports', 'weather', 'map', 'services', 'guide', 'lost', 'rent', 'social', 'bazar', 'jobs', 'agro', 'travel']);

function renderSection(
  sec: HomeSectionConfig,
  d: { reports: Report[]; volunteers: Volunteer[]; categories: Category[]; look: SectionLook },
) {
  switch (sec.key) {
    case 'survey':
      return <Near h={[583, 392]} load={load.survey} />;
    case 'reports':
      return <Near h={[1360, 962]} load={load.reports} with={{ categories: d.categories, reports: d.reports }} />;
    case 'weather':
      return <Near h={[420, 330]} load={load.weather} />;
    case 'safety':
      return <Near h={[900, 620]} load={load.safety} />;
    case 'map':
      return <Near h={[820, 520]} load={load.map} />;
    case 'services':
      return <Near h={[974, 552]} load={load.services} />;
    case 'guide':
      return <Near h={[900, 420]} load={load.guide} />;
    case 'lost':
      return <Near h={[480, 420]} load={load.finds} with={{ sec: 'lost' }} />;
    case 'rent':
      return <Near h={[480, 420]} load={load.finds} with={{ sec: 'rent' }} />;
    case 'roads':
      return <Near h={[1100, 689]} load={load.roads} with={{ variant: 'home' }} />;
    case 'social':
      return <Near h={[598, 809]} load={load.social} />;
    case 'bazar':
      return <Near h={[520, 419]} load={load.bazar} />;
    case 'jobs':
      return <Near h={[375, 372]} load={load.listings} with={{ kind: 'job' }} />;
    case 'agro':
      return <Near h={[995, 881]} load={load.listings} with={{ kind: 'agro' }} />;
    case 'travel':
      return <Near h={[1067, 620]} load={load.travel} />;
    case 'people':
      return <Near load={load.people} with={{ look: d.look }} bare />;
    case 'community':
      return (
        // lg: 2×2 grid so the leaderboard box matches the stats box; phones stack in DOM order
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-x-16 lg:gap-y-10">
          <div className="lg:col-start-1 lg:row-start-1 lg:self-end">
            <SampleSectionHead badge={sec.badge} title={sec.title} gradient={sec.gradient} subtext={sec.subtext} size="page" stacked={sec.stacked} />
          </div>
          <div className="min-w-0 lg:col-start-1 lg:row-start-2 lg:[&>*]:h-full">
            <HomeStatsStrip reports={d.reports} volunteers={d.volunteers} grid />
          </div>
          <Near load={load.boards} with={{ volunteers: d.volunteers }} bare />
        </div>
      );
    default:
      return isCustom(sec.key) ? <CustomHomeSection s={sec} /> : null;
  }
}
