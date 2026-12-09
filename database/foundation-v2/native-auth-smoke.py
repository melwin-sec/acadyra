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
    email = label + "-" + secrets.token_hex(6) + "@example.invalid"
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
call("/rest/v1/rpc/foundation_mutate", anon, a_token, {"p_action": "save_timetable", "p_args": {"semester_id": b_id, "entries": []}}, expected=(403,))
print("Local Auth JWT, profile RLS and RPC access smoke passed.")
