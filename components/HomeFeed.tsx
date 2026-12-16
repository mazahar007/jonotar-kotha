'use client';

import type { Report, Volunteer } from '@/lib/types';
import type { EmergencyNumber } from '@/lib/settings';
import CommunityBoards from './CommunityBoards';
import EmergencyBanner from './EmergencyBanner';
import HomeMemberSections from './HomeMemberSections';
import HomeServicesSection from './HomeServicesSection';
import HomeSocialSection from './HomeSocialSection';
import HomeBazarSection from './HomeBazarSection';
import HomeSection from './HomeSection';
import HomeStatsStrip from './HomeStatsStrip';
import RoadsExplorer from './RoadsExplorer';
import SafetyScoreSection from './SafetyScoreSection';
import SampleSectionHead from './SampleSectionHead';
import SiteFooter from './SiteFooter';

/**
 * Everything below the reports section, in the zilaseba-redesign
 * reference's look. Phase 23 — one screen per section on desktop:
 * সেফটি → জরুরি ব্যানার → রোড → কমিউনিটি (heading + stats | tabbed leaderboard) → footer.
 */
export default function HomeFeed({
  reports,
  volunteers,
  siteName,
  footerText,
  emergencyNumbers,
}: {
  reports: Report[];
  volunteers: Volunteer[];
  siteName: string;
  footerText?: string;
  emergencyNumbers: EmergencyNumber[];
}) {
  return (
    <>
      <HomeSection orb="mid-left" tone="brand" band>
        <SafetyScoreSection />
      </HomeSection>

      {/* জরুরি সাহায্য দরকার? — right after the safety score (user request).
          Full page width, edge to edge (user request). */}
      <section className="section-fullbleed relative">
        <EmergencyBanner numbers={emergencyNumbers} fullWidth />
      </section>

      {/* সেবা ডিরেক্টরি — district-wise hospital / police / fire / ambulance numbers. */}
      <HomeSection orb="top-left" tone="teal">
        <HomeServicesSection />
      </HomeSection>

      <HomeSection orb="bottom-right" tone="violet" band>
        <RoadsExplorer variant="home" />
      </HomeSection>

      {/* সোশ্যাল মিডিয়া থেকে — right below "এই মুহূর্তে রাস্তায়" (user request). */}
      <HomeSection orb="top-right" tone="teal">
        <HomeSocialSection />
      </HomeSection>

      {/* আজকের বাজারদর — a reason to come back every day. */}
      <HomeSection orb="top-left" tone="brand" band>
        <HomeBazarSection />
      </HomeSection>

      <HomeSection orb="top-right" tone="violet">
        {/* Phase 28 — lg: 2×2 grid so the leaderboard box matches the stats
            box (same top + bottom): row 1 = heading | tabs, row 2 = stats |
            leaderboard. Phones stack in DOM order. */}
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-x-16 lg:gap-y-10">
          <div className="lg:col-start-1 lg:row-start-1 lg:self-end">
            <SampleSectionHead
              badge="কমিউনিটি"
              color="amber"
              title="এলাকার জন্য যারা"
              gradient="এগিয়ে আসছেন"
              subtext="রিপোর্ট, যাচাই আর সাহায্যে সবচেয়ে সক্রিয় মানুষেরা — আর তাদের কাজের ফলাফল।"
              size="page"
              stacked
            />
          </div>
          <div className="min-w-0 lg:col-start-1 lg:row-start-2 lg:[&>*]:h-full">
            <HomeStatsStrip reports={reports} volunteers={volunteers} grid />
          </div>
          <CommunityBoards volunteers={volunteers} />
        </div>
      </HomeSection>

      {/* আমার এলাকার মানুষ — its own section (members only; nothing otherwise). */}
      <HomeMemberSections />

      <SiteFooter siteName={siteName} numbers={emergencyNumbers} footerText={footerText} />
    </>
  );
}
