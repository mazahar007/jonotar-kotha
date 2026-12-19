/** Shared (client-safe) types for চাকরির বাজার v2 (schema-v37-jobs.sql). */

export interface JobProfile {
  member_id: number;
  headline: string;
  education: string;
  skills: string;
  experience: string;
  expected_salary: string;
  about: string;
  division_id: number | null;
  district_id: number | null;
  upazila_id: number | null;
  area_label: string;
  visible: boolean;
  updated_at?: string;
}

export type AppStatus = 'sent' | 'shortlisted' | 'rejected' | 'hired' | 'withdrawn';

export const APP_STATUS_BN: Record<AppStatus, string> = {
  sent: 'পাঠানো হয়েছে',
  shortlisted: '⭐ বাছাই তালিকায়',
  rejected: 'এবার হয়নি',
  hired: '🎉 নিয়োগ হয়েছে',
  withdrawn: 'প্রত্যাহার',
};

export interface Application {
  id: number;
  listing_id: number;
  applicant_id: number;
  employer_id: number | null;
  note: string;
  status: AppStatus;
  employer_note: string;
  created_at: string;
  listing_title?: string;
  applicant_name?: string | null;
  profile?: JobProfile | null;
}

export interface JobAlert {
  id: number;
  member_id: number;
  category: string | null;
  division_id: number | null;
  district_id: number | null;
  upazila_id: number | null;
  area_label: string;
}

/** What the viewer already did with one job (for the detail sheet). */
export interface JobMeta {
  applied: Application | null;
  saved: boolean;
  reported: boolean;
  is_owner: boolean;
  has_profile: boolean;
  applicants: number | null;
  employer: { name: string | null; verified: boolean } | null;
}
