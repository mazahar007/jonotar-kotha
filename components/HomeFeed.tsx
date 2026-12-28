'use client';

import type { Category, Report, Volunteer } from '@/lib/types';
import { DEFAULT_HOME_SECTIONS, isCustom, sectionLook, type HomeSectionConfig, type SectionLook } from '@/lib/home-sections';
import { SectionHeadContext } from './SectionHeadContext';
import HomeReportsSection from './HomeReportsSection';
import CustomHomeSection from './CustomHomeSection';
import type { EmergencyNumber } from '@/lib/settings';
import CommunityBoards from './CommunityBoards';
import EmergencyBanner from './EmergencyBanner';
import HomeMemberSections, { HomeSurveySection } from './HomeMemberSections';
import HomeServicesSection from './HomeServicesSection';
import HomeSocialSection from './HomeSocialSection';
import HomeBazarSection from './HomeBazarSection';
import HomeListingsSection from './HomeListingsSection';
import HomeWeatherSection from './HomeWeatherSection';
import HomeSection from './HomeSection';
import HomeStatsStrip from './HomeStatsStrip';
import RoadsExplorer from './RoadsExplorer';
import SafetyScoreSection from './SafetyScoreSection';
import SampleSectionHead from './SampleSectionHead';
import SiteFooter from './SiteFooter';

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
          <section key={sec.key} className="section-fullbleed relative">
            <EmergencyBanner numbers={emergencyNumbers} fullWidth title={sec.title} text={sec.subtext} buttonText={sec.button_text} buttonLink={sec.button_link} />
          </section>
        );
      }
      const i = position++;
      const look = sectionLook(i);
      const head = { badge: sec.badge, title: sec.title, gradient: sec.gradient, subtext: sec.subtext, stacked: sec.stacked, color: look.badge };
      const body = renderSection(sec, { reports, volunteers, categories, look });
      if (!body) return null;
      return (
        <SectionHeadContext.Provider key={sec.key} value={head}>
          {sec.key === 'people' ? (
            body
          ) : (
            <HomeSection orb={look.orb} tone={look.tone} band={look.band} fadeTop={i === 0}>
              {body}
            </HomeSection>
          )}
        </SectionHeadContext.Provider>
      );
    });

  return (
    <>
      {blocks}
      <SiteFooter siteName={siteName} numbers={emergencyNumbers} footerText={footerText} blurb={footerBlurb} />
    </>
  );
}

function renderSection(
  sec: HomeSectionConfig,
  d: { reports: Report[]; volunteers: Volunteer[]; categories: Category[]; look: SectionLook },
) {
  switch (sec.key) {
    case 'survey':
      return <HomeSurveySection />;
    case 'reports':
      return <HomeReportsSection categories={d.categories} reports={d.reports} />;
    case 'weather':
      return <HomeWeatherSection />;
    case 'safety':
      return <SafetyScoreSection />;
    case 'services':
      return <HomeServicesSection />;
    case 'roads':
      return <RoadsExplorer variant="home" />;
    case 'social':
      return <HomeSocialSection />;
    case 'bazar':
      return <HomeBazarSection />;
    case 'jobs':
      return <HomeListingsSection kind="job" />;
    case 'agro':
      return <HomeListingsSection kind="agro" />;
    case 'travel':
      return <HomeListingsSection kind="travel" />;
    case 'people':
      return <HomeMemberSections look={d.look} />;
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
          <CommunityBoards volunteers={d.volunteers} />
        </div>
      );
    default:
      return isCustom(sec.key) ? <CustomHomeSection s={sec} /> : null;
  }
}
