import { Suspense } from 'react';
import { getSettings } from '@/lib/settings';
import { DEMO_PASSCODE, getExpectedPasscode } from '@/lib/auth';
import AdminLoginForm from '@/components/AdminLoginForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'অ্যাডমিন লগইন', robots: { index: false } };

export default async function LoginPage() {
  const settings = await getSettings().catch(() => null);
  // The demo hint only shows on a local demo copy, never on the live site.
  const demo = getExpectedPasscode() === DEMO_PASSCODE && !process.env.ADMIN_PASSCODE;
  return (
    <Suspense>
      <AdminLoginForm siteName={settings?.site_name || 'জনতার কথা'} demoHint={demo ? DEMO_PASSCODE : null} />
    </Suspense>
  );
}
