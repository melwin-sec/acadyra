"""Offline CAT-02B compatibility review. No database or network access."""
import hashlib
import pathlib
import re

root = pathlib.Path(__file__).resolve().parents[3]
old = (root / "supabase/migrations/20261209144012_acadyra_db02_foundation_v2_inactive_cse.sql").read_text()
auth = (root / "supabase/migrations/20261210055401_acadyra_auth04_private_registration_hook.sql").read_text()
local = (root / "database/foundation-v2/operations.sql").read_text()
sql = (root / "database/foundation-v2/cat02b/upgrade-candidate.sql").read_text()

def body(text, name):
    m = re.search(r"CREATE (?:OR REPLACE )?FUNCTION " + re.escape(name) + r"\([\s\S]*?AS \$\$([\s\S]*?)\$\$;", text)
    assert m, name
    return m[1]

assert hashlib.md5(body(old,"foundation_private.mutate").encode()).hexdigest() == "14749ea2afb70b4e3678552bcd435f6d"
assert hashlib.md5(body(old,"foundation_private.request_user_id").encode()).hexdigest() == "839343277c42231adb0502d2bfcbec7e"
assert hashlib.md5(body(old,"public.foundation_mutate").encode()).hexdigest() == "df900b731c5cb98f2d847c5001768958"
assert hashlib.md5(body(old,"public.foundation_rotation_suggestions").encode()).hexdigest() == "095d23c60b0f5d456d13c7a66078f924"
hook = re.search(r"AS \$hook\$([\s\S]*?)\$hook\$;",auth)[1]
assert hashlib.md5(hook.encode()).hexdigest() == "7445150d6d6a8c974f8740b2cb8c3761"
assert body(sql,"foundation_private.mutate") == body(local,"foundation_private.mutate").replace("u uuid := auth.uid();", "u uuid := foundation_private.request_user_id();")
helper = re.search(r"CREATE FUNCTION foundation_private\.assert_semester_manifest[\s\S]*?\n\$manifest\$;", local)[0]
assert sql.split("$helper_ddl$")[1].strip() == helper
assert sql.count("DO $cat02b$")==1 and sql.rstrip().endswith("$cat02b$;")
assert sql.count("$worker_ddl$")==2
assert "auth.uid()" not in sql.split("$worker_ddl$")[1]
# The wrapper itself may only make these two DDL changes, never publish.
wrapper = re.sub(r"\$(helper_ddl|worker_ddl)\$[\s\S]*?\$\1\$", "DDL_BODY", sql)
assert not re.search(r"(?im)^\s*(UPDATE|INSERT|DELETE|TRUNCATE|DROP|ALTER TABLE)\b", wrapper)
assert "REVOKE foundation_writer FROM CURRENT_USER;" in wrapper
assert not re.search(r"(?im)^\s*GRANT .* TO (PUBLIC|anon|authenticated|service_role)\b",wrapper)
print("CAT-02B offline: exact historical hashes, hosted identity adaptation and non-publication envelope verified.")
