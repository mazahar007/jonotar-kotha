create index if not exists idx_districts_division on districts (division_id);
create index if not exists idx_upazilas_district on upazilas (district_id);
create index if not exists idx_thanas_upazila on thanas (upazila_id);
create index if not exists idx_unions_upazila on unions (upazila_id);
create index if not exists idx_health_doctors_facility on health_doctors (facility_id);
create index if not exists idx_survey_responses_survey on survey_responses (survey_id, member_id);
create index if not exists idx_members_current_district on members (current_district_id);
create index if not exists idx_members_current_upazila on members (current_upazila_id);
