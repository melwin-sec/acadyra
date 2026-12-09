#!/usr/bin/env bash
# CI-only: fixed disposable container, no connection URL or remote host.
set -euo pipefail
p() { docker exec -i foundation-v2-db psql -X -qAt -U postgres -d foundation_test -v ON_ERROR_STOP=1 "$@"; }
p <<'SQL'
INSERT INTO auth.users(id) VALUES ('90000000-0000-0000-0000-000000000001');
INSERT INTO public.profiles(id,full_name) VALUES ('90000000-0000-0000-0000-000000000001','Synthetic concurrent');
INSERT INTO public.branches(id,code,name,is_active) VALUES ('90000000-0000-0000-0000-000000000002','CONCURRENT','Synthetic concurrent',true);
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
