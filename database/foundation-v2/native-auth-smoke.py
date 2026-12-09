"""Exercise real local Supabase Auth and PostgREST; never accepts a remote URL."""
import json
import secrets
import shlex
import sys
import urllib.error
import urllib.parse
import urllib.request

settings = {}
for line in open(sys.argv[1], encoding="utf-8"):
    if "=" not in line:
        continue
    key, value = line.strip().split("=", 1)
    if key in {"API_URL", "ANON_KEY", "SERVICE_ROLE_KEY"}:
        parts = shlex.split(value)
        if len(parts) == 1:
            settings[key] = parts[0]
url = settings["API_URL"].rstrip("/")
parsed = urllib.parse.urlparse(url)
if parsed.scheme != "http" or parsed.hostname not in {"localhost", "127.0.0.1"} or parsed.port != 54321 or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment:
    raise RuntimeError("Refusing non-local Supabase endpoint")
anon = settings["ANON_KEY"]
service = settings["SERVICE_ROLE_KEY"]
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise RuntimeError("Unexpected local API redirect")

opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())

def call(path, key, bearer=None, payload=None, expected=(200,)):
    req = urllib.request.Request(url + path, data=None if payload is None else json.dumps(payload).encode(), headers={"apikey": key, "Authorization": "Bearer " + (bearer or key), "Content-Type": "application/json", "Prefer": "return=representation"})
    try:
        with opener.open(req, timeout=15) as resp:
            status = resp.status
            raw = resp.read()
    except urllib.error.HTTPError as exc:
        status = exc.code
        raw = exc.read()
    if status not in expected:
        # Never print tokens or raw Auth responses.
        raise RuntimeError(f"{path.split('?')[0]} returned unexpected HTTP {status}")
    return json.loads(raw) if raw else None

def create_student(label):
    email = label + "-" + secrets.token_hex(6) + "@example.com"
    password = secrets.token_urlsafe(24)
    call("/auth/v1/admin/users", service, payload={"email": email, "password": password, "email_confirm": True}, expected=(200, 201))
    login = call("/auth/v1/token?grant_type=password", anon, payload={"email": email, "password": password})
    user_id, token = login["user"]["id"], login["access_token"]
    call("/rest/v1/profiles", anon, token, {"id": user_id, "full_name": "Synthetic student " + label}, expected=(201,))
    return user_id, token

a_id, a_token = create_student("A")
b_id, b_token = create_student("B")
rows = call("/rest/v1/profiles?select=id", anon, a_token)
assert rows == [{"id": a_id}], "Cross-student profile read"
call("/rest/v1/profiles?select=id", anon, expected=(401, 403))
call("/rest/v1/rpc/foundation_mutate", anon, payload={"p_action": "start_semester", "p_args": {}}, expected=(401, 403, 404))
def mutate(token, action, args, expected=(200,)):
    return call("/rest/v1/rpc/foundation_mutate", anon, token, {"p_action": action, "p_args": args}, expected=expected)

# The branch and fixed course are installed from synthetic SQL fixtures, not from a live catalogue.
setup = {"branch_id": "80000000-0000-0000-0000-000000000001", "semester": 1, "choices": []}
a_sem = mutate(a_token, "start_semester", setup)["semester_id"]
b_sem = mutate(b_token, "start_semester", setup)["semester_id"]
a_subject = call("/rest/v1/student_subjects?select=id", anon, a_token)[0]["id"]
b_subject = call("/rest/v1/student_subjects?select=id", anon, b_token)[0]["id"]
assert a_subject != b_subject and a_sem != b_sem
assert call("/rest/v1/student_semesters?select=id", anon, a_token) == [{"id": a_sem}]
mutate(a_token, "save_timetable", {"semester_id": b_sem, "entries": []}, expected=(403,))
mutate(a_token, "save_timetable", {"semester_id": a_sem, "entries": [{"subject_id": b_subject, "day": 1, "start_period": 1, "end_period": 1}]}, expected=(400,))
assert call("/rest/v1/timetable?select=id", anon, a_token) == []
mutate(a_token, "save_timetable", {"semester_id": a_sem, "entries": [{"subject_id": a_subject, "day": 1, "start_period": 1, "end_period": 1}]})
args = {"semester_id": a_sem, "date": "2026-01-02", "entries": [{"subject_id": a_subject, "start_period": 1, "end_period": 1, "status": "present", "request_key": "80000000-0000-0000-0000-000000000004"}]}
assert mutate(a_token, "mark_attendance", args) == mutate(a_token, "mark_attendance", args)
assert len(call("/rest/v1/attendance?select=id", anon, a_token)) == 1
assert call("/rest/v1/attendance?select=id", anon, b_token) == []
call("/rest/v1/attendance", anon, a_token, {"user_id": a_id}, expected=(403,))
call("/rest/v1/rpc/mutate", anon, a_token, {"p_action": "start_semester", "p_args": setup}, expected=(404,))
print("Local Auth JWT, positive RPC, retry, RLS and direct-write denial smoke passed.")
