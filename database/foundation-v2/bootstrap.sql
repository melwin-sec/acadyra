-- FR-05 candidate bootstrap, never apply to the legacy database.
BEGIN;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public') THEN
 RAISE EXCEPTION 'FR-05 requires an empty public schema';
 END IF;
END $$;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions, pg_catalog;
CREATE TABLE public.profiles (
 id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
 full_name text NOT NULL CHECK (length(trim(full_name))>0),
 college_name text, admission_year integer,
 default_attendance_target numeric(5,2) NOT NULL DEFAULT 75 CHECK(default_attendance_target BETWEEN 75 AND 100),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.branches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, name text NOT NULL,
 is_active boolean NOT NULL DEFAULT false,
 catalogue_status text NOT NULL DEFAULT 'unverified' CHECK(catalogue_status IN ('unverified','draft','verified')),
 source_file text,
 source_sha256 text CHECK(source_sha256 IS NULL OR source_sha256 ~ '^[0-9a-f]{64}$'),
 source_verification text NOT NULL DEFAULT 'unverified' CHECK(source_verification IN ('unverified','missing','hash_matched')),
 catalogue_metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(catalogue_metadata)='object'),
 CHECK(NOT is_active OR (catalogue_status='verified' AND source_verification='hash_matched' AND source_file IS NOT NULL AND source_sha256 IS NOT NULL))
);
CREATE TABLE public.subjects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, name text NOT NULL,
 short_name text, type text NOT NULL CHECK(type IN ('theory','practical','combined','unverified')),
 is_active boolean NOT NULL DEFAULT false
);
CREATE TABLE public.curriculum (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), branch_id uuid NOT NULL REFERENCES public.branches,
 semester smallint NOT NULL CHECK(semester BETWEEN 1 AND 8), subject_id uuid NOT NULL REFERENCES public.subjects,
 allocation_type text NOT NULL CHECK(allocation_type IN ('fixed','rotational','elective')),
 selection_slot text, rotation_key text, source_reference text NOT NULL,
 minimum_selections smallint NOT NULL DEFAULT 1, maximum_selections smallint NOT NULL DEFAULT 1,
 is_active boolean NOT NULL DEFAULT false,
 credits numeric(4,1) CHECK(credits IS NULL OR credits>=0),
 credit_value_kind text NOT NULL DEFAULT 'unavailable' CHECK(credit_value_kind IN ('fixed','conditional','variable','unavailable')),
 weekly_hours numeric(4,1) CHECK(weekly_hours IS NULL OR weekly_hours>=0),
 source_course_kind text,
 attendance_mode text CHECK(attendance_mode IS NULL OR attendance_mode IN ('scheduled','completion_only','not_default_for_cse','confirm_delivery')),
 source_page smallint CHECK(source_page IS NULL OR source_page BETWEEN 1 AND 12),
 source_status text NOT NULL DEFAULT 'unverified' CHECK(source_status IN ('unverified','extracted_pending_revision_check','conflict_review_required','transcription_conflict_resolved_source_text','source_verified')),
 auto_enroll_candidate boolean NOT NULL DEFAULT false,
 source_metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(source_metadata)='object'),
 CHECK(minimum_selections>=0 AND maximum_selections>=minimum_selections AND maximum_selections>=1),
 CHECK(credit_value_kind='unavailable' OR credits IS NOT NULL),
 CHECK((allocation_type='fixed' AND selection_slot IS NULL AND rotation_key IS NULL AND minimum_selections=1 AND maximum_selections=1)
 OR (allocation_type='rotational' AND selection_slot IS NOT NULL AND rotation_key IS NOT NULL)
 OR (allocation_type='elective' AND selection_slot IS NOT NULL AND rotation_key IS NULL)),
 UNIQUE NULLS NOT DISTINCT(branch_id,semester,subject_id,selection_slot),
 UNIQUE(id,branch_id,semester)
);
CREATE TABLE public.student_semesters (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles,
 branch_id uuid NOT NULL REFERENCES public.branches, semester smallint NOT NULL CHECK(semester BETWEEN 1 AND 8),
 start_date date, end_date date, status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
 period_timings jsonb, created_at timestamptz NOT NULL DEFAULT now(), archived_at timestamptz,
 CHECK(end_date IS NULL OR start_date IS NULL OR end_date>=start_date),
 CHECK((status='archived')=(archived_at IS NOT NULL)),
 CHECK(period_timings IS NULL OR jsonb_typeof(period_timings)='object'),
 UNIQUE(id,user_id,branch_id,semester), UNIQUE(id,user_id)
);
CREATE UNIQUE INDEX one_active_semester ON public.student_semesters(user_id) WHERE status='active';
CREATE TABLE public.student_subjects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_semester_id uuid NOT NULL, user_id uuid NOT NULL,
 branch_id uuid NOT NULL, semester smallint NOT NULL, curriculum_id uuid,
 name text NOT NULL CHECK(length(trim(name))>0), code text, short_name text,
 type text NOT NULL CHECK(type IN ('theory','practical','combined','unverified')),
 source text NOT NULL CHECK(source IN ('official','custom')),
 attendance_target numeric(5,2) NOT NULL DEFAULT 75 CHECK(attendance_target BETWEEN 75 AND 100),
 counting_mode text NOT NULL DEFAULT 'per_period' CHECK(counting_mode IN ('per_period','per_session')),
 color text, status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((source='official')=(curriculum_id IS NOT NULL)),
 FOREIGN KEY(student_semester_id,user_id,branch_id,semester) REFERENCES public.student_semesters(id,user_id,branch_id,semester),
 FOREIGN KEY(curriculum_id,branch_id,semester) REFERENCES public.curriculum(id,branch_id,semester),
 UNIQUE(id,student_semester_id,user_id), UNIQUE(id,user_id)
);
CREATE UNIQUE INDEX one_active_official_subject ON public.student_subjects(student_semester_id,curriculum_id) WHERE status='active' AND curriculum_id IS NOT NULL;
CREATE TABLE public.timetable (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_semester_id uuid NOT NULL, student_subject_id uuid NOT NULL, user_id uuid NOT NULL,
 day_of_week smallint NOT NULL CHECK(day_of_week BETWEEN 1 AND 7),
 start_period smallint NOT NULL CHECK(start_period BETWEEN 1 AND 7), end_period smallint NOT NULL CHECK(end_period BETWEEN start_period AND 7),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(student_subject_id,student_semester_id,user_id) REFERENCES public.student_subjects(id,student_semester_id,user_id),
 EXCLUDE USING gist(student_semester_id WITH =,day_of_week WITH =,int4range(start_period,end_period+1) WITH &&)
);
CREATE TABLE public.timetable_exceptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_semester_id uuid NOT NULL, student_subject_id uuid, user_id uuid NOT NULL,
 exception_date date NOT NULL, type text NOT NULL CHECK(type IN ('holiday','cancelled','extra')),
 start_period smallint, end_period smallint, reason text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(student_semester_id,user_id) REFERENCES public.student_semesters(id,user_id),
 FOREIGN KEY(student_subject_id,student_semester_id,user_id) REFERENCES public.student_subjects(id,student_semester_id,user_id),
 CHECK((type='holiday' AND student_subject_id IS NULL AND start_period IS NULL AND end_period IS NULL)
 OR (type IN ('cancelled','extra') AND student_subject_id IS NOT NULL AND start_period IS NOT NULL AND end_period IS NOT NULL AND start_period BETWEEN 1 AND 7 AND end_period BETWEEN start_period AND 7)),
 UNIQUE NULLS NOT DISTINCT(student_semester_id,exception_date,type,student_subject_id,start_period,end_period)
);
CREATE TABLE public.attendance (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_subject_id uuid NOT NULL, student_semester_id uuid NOT NULL, user_id uuid NOT NULL,
 attendance_date date NOT NULL, start_period smallint, end_period smallint, start_time time, end_time time,
 status text NOT NULL CHECK(status IN ('present','absent','cancelled','late','excused')),
 units integer NOT NULL, source text NOT NULL CHECK(source IN ('timetable','manual','legacy')),
 request_key uuid NOT NULL, notes text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 voided_at timestamptz, void_reason text,
 FOREIGN KEY(student_subject_id,student_semester_id,user_id) REFERENCES public.student_subjects(id,student_semester_id,user_id),
 CHECK((start_period IS NULL AND end_period IS NULL) OR (start_period IS NOT NULL AND end_period IS NOT NULL AND start_period BETWEEN 1 AND 7 AND end_period BETWEEN start_period AND 7)),
 CHECK((start_time IS NULL AND end_time IS NULL) OR (start_time IS NOT NULL AND end_time IS NOT NULL AND end_time>start_time)),
 CHECK((status IN ('present','absent','late') AND units>0) OR (status IN ('cancelled','excused') AND units=0)),
 CHECK(source='legacy' OR status NOT IN ('late','excused')),
 CHECK((voided_at IS NULL)=(void_reason IS NULL)),
 UNIQUE(user_id,request_key),
 UNIQUE(id,user_id),
 EXCLUDE USING gist(student_semester_id WITH =,attendance_date WITH =,int4range(start_period,end_period+1) WITH &&)
 WHERE (voided_at IS NULL AND start_period IS NOT NULL)
);
CREATE TABLE public.attendance_baselines (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_subject_id uuid NOT NULL UNIQUE, user_id uuid NOT NULL,
 cutoff_date date NOT NULL, total_classes integer NOT NULL CHECK(total_classes>=0),
 attended_classes integer NOT NULL CHECK(attended_classes BETWEEN 0 AND total_classes),
 updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(student_subject_id,user_id) REFERENCES public.student_subjects(id,user_id), UNIQUE(id,user_id)
);
CREATE TABLE public.attendance_changes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), attendance_id uuid, baseline_id uuid, user_id uuid NOT NULL,
 actor_user_id uuid NOT NULL REFERENCES public.profiles,
 change_type text NOT NULL CHECK(change_type IN ('correction','invalidation','baseline_revision')),
 previous_values jsonb NOT NULL, new_values jsonb NOT NULL, reason text NOT NULL CHECK(length(trim(reason))>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(num_nonnulls(attendance_id,baseline_id)=1),
 FOREIGN KEY(attendance_id,user_id) REFERENCES public.attendance(id,user_id),
 FOREIGN KEY(baseline_id,user_id) REFERENCES public.attendance_baselines(id,user_id)
);
CREATE INDEX curriculum_lookup ON public.curriculum(branch_id,semester);
CREATE INDEX semesters_owner ON public.student_semesters(user_id);
CREATE INDEX subjects_owner ON public.student_subjects(user_id,student_semester_id);
CREATE INDEX timetable_owner ON public.timetable(user_id,student_semester_id);
CREATE INDEX exceptions_owner ON public.timetable_exceptions(user_id,student_semester_id,exception_date);
CREATE INDEX attendance_owner ON public.attendance(user_id,attendance_date);
CREATE INDEX attendance_subject_date ON public.attendance(student_subject_id,attendance_date);
CREATE INDEX baselines_owner ON public.attendance_baselines(user_id);
CREATE INDEX changes_owner ON public.attendance_changes(user_id,created_at);
-- Fail closed: all writes initially denied to API clients except own profile.
-- Later reviewed RPCs will implement semester allocation, corrections and atomic marking.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
CREATE POLICY read_allowed ON public.profiles FOR SELECT TO authenticated USING (id=(select auth.uid()));
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.branches FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.branches TO authenticated;
CREATE POLICY read_allowed ON public.branches FOR SELECT TO authenticated USING (is_active);
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.subjects FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.subjects TO authenticated;
CREATE POLICY read_allowed ON public.subjects FOR SELECT TO authenticated USING (is_active);
ALTER TABLE public.curriculum ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.curriculum FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.curriculum TO authenticated;
CREATE POLICY read_allowed ON public.curriculum FOR SELECT TO authenticated USING (is_active);
ALTER TABLE public.student_semesters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_semesters FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.student_semesters TO authenticated;
CREATE POLICY read_allowed ON public.student_semesters FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
ALTER TABLE public.student_subjects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_subjects FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.student_subjects TO authenticated;
CREATE POLICY read_allowed ON public.student_subjects FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
ALTER TABLE public.timetable ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.timetable FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.timetable TO authenticated;
CREATE POLICY read_allowed ON public.timetable FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
ALTER TABLE public.timetable_exceptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.timetable_exceptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.timetable_exceptions TO authenticated;
CREATE POLICY read_allowed ON public.timetable_exceptions FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.attendance TO authenticated;
CREATE POLICY read_allowed ON public.attendance FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
ALTER TABLE public.attendance_baselines ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_baselines FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.attendance_baselines TO authenticated;
CREATE POLICY read_allowed ON public.attendance_baselines FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
ALTER TABLE public.attendance_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_changes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.attendance_changes TO authenticated;
CREATE POLICY read_allowed ON public.attendance_changes FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
GRANT INSERT(id,full_name,college_name,admission_year,default_attendance_target), UPDATE(full_name,college_name,admission_year,default_attendance_target) ON public.profiles TO authenticated;
CREATE POLICY own_profile_insert ON public.profiles FOR INSERT TO authenticated WITH CHECK(id=(select auth.uid()));
CREATE POLICY own_profile_update ON public.profiles FOR UPDATE TO authenticated USING(id=(select auth.uid())) WITH CHECK(id=(select auth.uid()));
COMMIT;
