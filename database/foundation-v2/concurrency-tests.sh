#!/usr/bin/env bash
# CI-only: fixed disposable container, no connection URL or remote host.
set -euo pipefail
p() { docker exec -i foundation-v2-db psql -X -qAt -U postgres -d foundation_test -v ON_ERROR_STOP=1 "$@"; }
p <<'SQL'
INSERT INTO auth.users(id) VALUES ('90000000-0000-0000-0000-000000000001');
INSERT INTO public.profiles(id,full_name) VALUES ('90000000-0000-0000-0000-000000000001','Synthetic concurrent');
INSERT INTO public.branches(id,code,name,is_active,catalogue_status,source_file,source_sha256,source_verification) VALUES ('90000000-0000-0000-0000-000000000002','CONCURRENT','Synthetic concurrent',true,'verified','synthetic-fixture',repeat('0',64),'hash_matched');
INSERT INTO public.student_semesters(id,user_id,branch_id,semester) VALUES ('90000000-0000-0000-0000-000000000003','90000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000002',1);
INSERT INTO public.student_subjects(id,student_semester_id,user_id,branch_id,semester,name,type,source) VALUES ('90000000-0000-0000-0000-000000000004','90000000-0000-0000-0000-000000000003','90000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000002',1,'Synthetic subject','theory','custom');
SQL
auth="SET ROLE authenticated; SET request.jwt.claim.sub='90000000-0000-0000-0000-000000000001'; SET statement_timeout='20s';"
mark="SELECT public.foundation_mutate('mark_attendance','{\"semester_id\":\"90000000-0000-0000-0000-000000000003\",\"date\":\"2026-01-02\",\"entries\":[{\"subject_id\":\"90000000-0000-0000-0000-000000000004\",\"start_period\":1,\"end_period\":1,\"status\":\"present\",\"request_key\":\"90000000-0000-0000-0000-000000000005\"}]}');"
baseline="SELECT public.foundation_mutate('save_baseline','{\"semester_id\":\"90000000-0000-0000-0000-000000000003\",\"subject_id\":\"90000000-0000-0000-0000-000000000004\",\"cutoff_date\":\"2026-01-02\",\"total\":1,\"attended\":1}');"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# Hold A open on a second advisory lock until B is observed waiting on the
# student's mutation lock. Poll with a deadline; no timing-based assertion.
docker exec -i foundation-v2-db psql -X -qAt -U postgres -d foundation_test -v ON_ERROR_STOP=1 -c "SELECT pg_advisory_lock(90210); SELECT pg_sleep(60);" >"$tmp/gate" 2>&1 &
gate=$!
for i in $(seq 1 100); do
  if [ "$(p -c "SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND objid=90210 AND granted")" = 1 ]; then break; fi
  sleep .1
done
[ "$(p -c "SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND objid=90210 AND granted")" = 1 ]
p -c "$auth SET application_name='foundation-race-a'; BEGIN; $mark SELECT pg_advisory_xact_lock(90210); COMMIT;" >"$tmp/a" 2>&1 &
a=$!
for i in $(seq 1 100); do
  if [ "$(p -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='foundation-race-a' AND wait_event_type='Lock' AND wait_event='advisory'")" = 1 ]; then break; fi
  sleep .1
done
[ "$(p -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='foundation-race-a' AND wait_event_type='Lock' AND wait_event='advisory'")" = 1 ]
p -c "$auth SET application_name='foundation-race-b'; $mark" >"$tmp/b" 2>&1 &
b=$!
for i in $(seq 1 100); do
  if [ "$(p -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='foundation-race-b' AND wait_event_type='Lock' AND wait_event='advisory'")" = 1 ]; then break; fi
  sleep .1
done
[ "$(p -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='foundation-race-b' AND wait_event_type='Lock' AND wait_event='advisory'")" = 1 ]
# Release gate by terminating only the disposable fixture connection.
p -c "SELECT pg_terminate_backend(pid) FROM pg_locks WHERE locktype='advisory' AND objid=90210 AND granted;" >/dev/null
wait "$gate" || true
wait "$a" || { cat "$tmp/a"; exit 1; }
wait "$b" || { cat "$tmp/b"; exit 1; }
grep -o '{"attendance_ids":.*}' "$tmp/a" >"$tmp/ra"
grep -o '{"attendance_ids":.*}' "$tmp/b" >"$tmp/rb"
cmp "$tmp/ra" "$tmp/rb"
[ "$(p -c 'SELECT count(*) FROM public.attendance')" = 1 ]
if p -c "$auth $baseline" >"$tmp/baseline" 2>&1; then
  echo 'Overlapping baseline accepted' >&2; exit 1
fi
grep -q 'Baseline overlaps attendance' "$tmp/baseline"
echo 'Concurrent identical retries and baseline conflict passed.'

# Run a genuine two-session race with A holding the student mutation lock.
# B must wait, then fail with the expected conflict after A commits.
race_reject() {
  local first="$1" second="$2" message="$3"
  p -c "SELECT pg_advisory_lock(90211); SELECT pg_sleep(60);" >"$tmp/gate2" 2>&1 &
  local gate_pid=$!
  local i
  for i in $(seq 1 100); do
    if [ "$(p -c "SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND objid=90211 AND granted")" = 1 ]; then break; fi
    sleep .1
  done
  [ "$(p -c "SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND objid=90211 AND granted")" = 1 ]
  p -c "$auth SET application_name='foundation-conflict-a'; BEGIN; $first SELECT pg_advisory_xact_lock(90211); COMMIT;" >"$tmp/conflict-a" 2>&1 &
  local a_pid=$!
  for i in $(seq 1 100); do
    if [ "$(p -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='foundation-conflict-a' AND wait_event_type='Lock' AND wait_event='advisory'")" = 1 ]; then break; fi
    sleep .1
  done
  [ "$(p -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='foundation-conflict-a' AND wait_event_type='Lock' AND wait_event='advisory'")" = 1 ]
  p -c "$auth SET application_name='foundation-conflict-b'; $second" >"$tmp/conflict-b" 2>&1 &
  local b_pid=$!
  for i in $(seq 1 100); do
    if [ "$(p -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='foundation-conflict-b' AND wait_event_type='Lock' AND wait_event='advisory'")" = 1 ]; then break; fi
    sleep .1
  done
  [ "$(p -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='foundation-conflict-b' AND wait_event_type='Lock' AND wait_event='advisory'")" = 1 ]
  p -c "SELECT pg_terminate_backend(pid) FROM pg_locks WHERE locktype='advisory' AND objid=90211 AND granted;" >/dev/null
  wait "$gate_pid" || true
  wait "$a_pid" || { cat "$tmp/conflict-a"; exit 1; }
  if wait "$b_pid"; then echo 'Conflicting mutation unexpectedly committed' >&2; exit 1; fi
  grep -q "$message" "$tmp/conflict-b" || { cat "$tmp/conflict-b"; exit 1; }
}
# Use separate fixture subjects so the preceding successful retry remains intact.
p <<'SQL'
INSERT INTO public.student_subjects(id,student_semester_id,user_id,branch_id,semester,name,type,source) VALUES
('90000000-0000-0000-0000-000000000006','90000000-0000-0000-0000-000000000003','90000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000002',1,'Synthetic race baseline','theory','custom'),
('90000000-0000-0000-0000-000000000007','90000000-0000-0000-0000-000000000003','90000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000002',1,'Synthetic race attendance','theory','custom');
INSERT INTO public.subjects(id,code,name,type,is_active) VALUES ('90000000-0000-0000-0000-000000000010','CONCURRENT-FIXED','Synthetic rollover subject','theory',true);
-- Only this disposable synthetic rollover row is verified for allocation.
INSERT INTO public.curriculum(branch_id,semester,subject_id,allocation_type,source_reference,is_active,source_status) VALUES ('90000000-0000-0000-0000-000000000002',2,'90000000-0000-0000-0000-000000000010','fixed','synthetic',true,'source_verified');
-- Synthetic approval fixture only: snapshot the expected rows BEFORE tampering tests.
UPDATE public.branches b SET catalogue_metadata=jsonb_set(b.catalogue_metadata,'{approved_semesters}',
 (SELECT jsonb_object_agg(semester::text,expected) FROM (
  SELECT c.semester,jsonb_object_agg(t.code,jsonb_build_array(t.name,t.type,c.allocation_type,c.selection_slot,c.rotation_key,c.minimum_selections,c.maximum_selections,to_jsonb(c.required_companion_ids))) AS expected
  FROM public.curriculum c JOIN public.subjects t ON t.id=c.subject_id
  WHERE c.branch_id=b.id AND c.is_active AND t.is_active GROUP BY c.semester
 ) x),true)
WHERE b.code='CONCURRENT';
SQL
make_mark() {
  local sub="$1" key="$2" date="$3"
  printf '%s' "SELECT public.foundation_mutate('mark_attendance','{\"semester_id\":\"90000000-0000-0000-0000-000000000003\",\"date\":\"$date\",\"entries\":[{\"subject_id\":\"$sub\",\"start_period\":2,\"end_period\":2,\"status\":\"present\",\"request_key\":\"$key\"}]}');"
}
make_baseline() {
  local sub="$1" date="$2"
  printf '%s' "SELECT public.foundation_mutate('save_baseline','{\"semester_id\":\"90000000-0000-0000-0000-000000000003\",\"subject_id\":\"$sub\",\"cutoff_date\":\"$date\",\"total\":1,\"attended\":1}');"
}
s6=90000000-0000-0000-0000-000000000006
s7=90000000-0000-0000-0000-000000000007
race_reject "$(make_baseline "$s6" 2026-01-03)" "$(make_mark "$s6" 90000000-0000-0000-0000-000000000008 2026-01-03)" 'Attendance overlaps baseline'
race_reject "$(make_mark "$s7" 90000000-0000-0000-0000-000000000009 2026-01-04)" "$(make_baseline "$s7" 2026-01-04)" 'Baseline overlaps attendance'
rollover="SELECT public.foundation_mutate('start_semester','{\"branch_id\":\"90000000-0000-0000-0000-000000000002\",\"semester\":2,\"choices\":[],\"archive_semester_id\":\"90000000-0000-0000-0000-000000000003\"}');"
race_reject "$rollover" "$(make_mark "$s7" 90000000-0000-0000-0000-000000000011 2026-01-05)" 'Active semester not found'
[ "$(p -c 'SELECT count(*) FROM public.attendance')" = 2 ]
[ "$(p -c 'SELECT count(*) FROM public.attendance_baselines')" = 1 ]
[ "$(p -c "SELECT count(*) FROM public.student_semesters WHERE status='active'")" = 1 ]
echo 'Concurrent baseline/attendance in both orders and rollover conflict passed.'
