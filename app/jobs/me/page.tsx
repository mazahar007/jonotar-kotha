import type { Metadata } from 'next';
import JobsDesk from '@/components/jobs/JobsDesk';

export const metadata: Metadata = { title: 'আমার চাকরির ডেস্ক — প্রোফাইল, আবেদন, অ্যালার্ট · জনতার কথা', robots: { index: false } };

export default function JobsDeskPage() {
  return <JobsDesk />;
}
