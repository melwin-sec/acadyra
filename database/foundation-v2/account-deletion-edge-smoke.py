"""Exercise actual Edge HTTP handlers against the runner-only Supabase stack.

The positive Google authorization evidence is synthetic SQL, not real OAuth.
Never run this script with a linked or hosted project.
"""
import hashlib
import json
import os
import pathlib
import runpy
import secrets
import shutil
import signal
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid

root = pathlib.Path.cwd().resolve()
runner = pathlib.Path(os.environ["RUNNER_TEMP"]).resolve()
assert os.environ.get("CI") == "true" and root == runner / "foundation-native"
assert not (root / "supabase/.temp/project-ref").exists()
assert not os.environ.get("SUPABASE_ACCESS_TOKEN")
env_path = pathlib.Path(sys.argv[1]).resolve()
assert env_path == runner / "foundation-native.env"

# Retain the full populated-table, concurrency and interrupted-checkpoint suite.
previous = runpy.run_path(str(pathlib.Path(__file__).with_name("account-deletion-native-smoke.py")))
g = previous["g"]
sql, call, storage = previous["sql"], previous["call"], previous["storage"]
anon, service, session_id = previous["anon"], previous["service"], previous["session_id"]
assert g["url"] in ("http://127.0.0.1:54321", "http://localhost:54321")
assert sql("SELECT count(*) FROM foundation_private.next_deletion_job();") == "0"

# Restricted, ephemeral LOGIN roles: each inherits exactly one service role.
roles = {
    "authorizer": "foundation_deletion_authorizer",
    "worker": "foundation_deletion_worker",
    "status": "foundation_deletion_status",
}
urls = {}
for name, group in roles.items():
    role = "deletion_ci_" + name
    password = secrets.token_hex(32)
    # Credentials exist only in the unlinked disposable stack and temp file.
    result = subprocess.run(["docker","exec","-i","supabase_db_foundation-native",
        "psql","-X","-qAt","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],
        input=f"CREATE ROLE {role} LOGIN INHERIT NOBYPASSRLS NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION PASSWORD '{password}'; GRANT {group} TO {role} WITH INHERIT TRUE, SET FALSE;",
        text=True,capture_output=True,timeout=20)
    assert result.returncode == 0, "Disposable service role provisioning failed: " + name
    urls[name] = f"postgresql://{role}:{password}@db:5432/postgres"

for name, group in roles.items():
    for other in roles.values():
        actual = sql(f"SELECT pg_has_role('deletion_ci_{name}','{other}','USAGE');")
        assert actual == ("t" if group == other else "f"), "Unexpected service role membership"
assert sql("SELECT has_function_privilege('deletion_ci_status','foundation_private.deletion_receipt_status(text)','EXECUTE');") == "t"
assert sql("SELECT has_function_privilege('deletion_ci_status','foundation_private.worker_purge(uuid)','EXECUTE');") == "f"
assert sql("SELECT has_function_privilege('deletion_ci_worker','foundation_private.deletion_receipt_status(text)','EXECUTE');") == "f"

# Copy only reviewed services to the runner's unlinked temporary project.
# Do not edit the repository gates or use an environment-variable activation.
source = pathlib.Path(__file__).resolve().parents[2] / "supabase/functions"
dest = root / "supabase/functions"
dest.mkdir(exist_ok=True)
names = ("account-deletion-authorize","account-deletion-worker","account-deletion-status")
for name in names:
    shutil.copytree(source / name, dest / name)
    entry = dest / name / "index.js"
    content = entry.read_text(encoding="utf-8")
    assert content.count("const ENABLED = false;") == 1
    entry.write_text(content.replace("const ENABLED = false;", "const ENABLED = true;"), encoding="utf-8")

config = root / "supabase/config.toml"
with config.open("a", encoding="utf-8") as output:
    for name in names:
        output.write(f'\n[functions.{name}]\nenabled = true\nverify_jwt = {"true" if name.endswith("authorize") else "false"}\nentrypoint = "./functions/{name}/index.js"\n')

worker_token, status_token = secrets.token_hex(32), secrets.token_hex(32)
origin = "http://localhost:3000"
audience = "synthetic.apps.googleusercontent.com"
values = {
    "ACADYRA_DELETION_AUTHORIZER_DATABASE_URL":urls["authorizer"],
    "ACADYRA_DELETION_GOOGLE_CLIENT_ID":audience,
    "ACADYRA_DELETION_APP_ORIGIN":origin,
    "ACADYRA_DELETION_DATABASE_URL":urls["worker"],
    "ACADYRA_DELETION_AUTH_KEY":service,
    "ACADYRA_DELETION_WORKER_TOKEN":worker_token,
    "ACADYRA_DELETION_STATUS_DATABASE_URL":urls["status"],
    "ACADYRA_DELETION_STATUS_TOKEN":status_token,
}
secret_path = root / "deletion-edge.env"
fd = os.open(secret_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
with os.fdopen(fd, "w", encoding="utf-8") as output:
    output.write("".join(f"{key}={value}\n" for key,value in values.items()))

def http(name, bearer, body, content_type="application/json", request_origin=origin, method="POST"):
    headers = {"Authorization":"Bearer "+bearer,"apikey":anon,"Content-Type":content_type,"Origin":request_origin}
    request = urllib.request.Request(g["url"]+"/functions/v1/"+name, data=body, headers=headers, method=method)
    try:
        with g["opener"].open(request,timeout=35) as response:
            return response.status,response.read(),response.headers
    except urllib.error.HTTPError as exc:
        return exc.code,exc.read(),exc.headers

def expect_http(result, code, label):
    assert result[0] == code, f"{label}: expected HTTP {code}, got {result[0]}"
    return result

def status(receipt, expected, bearer=status_token):
    result = expect_http(http(names[2],bearer,receipt.encode(),"text/plain"),200,"Private receipt lookup")
    assert json.loads(result[1]) == {"status":expected}
    assert "no-store" in result[2].get("Cache-Control","")

log_path = runner / "deletion-edge-serve.log"
with log_path.open("wb") as log:
    process = subprocess.Popen(["npx","--yes","supabase@2.122.0","functions","serve","--env-file",str(secret_path)],
        cwd=root,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
    try:
        # A 403 from the enabled status handler confirms runtime startup.
        last = None
        for _ in range(30):
            if process.poll() is not None:
                raise RuntimeError("Disposable Edge runtime exited during startup")
            try:
                last = http(names[2],"invalid",b"a"*64,"text/plain")[0]
                if last == 403:
                    break
            except (OSError, TimeoutError):
                pass
            time.sleep(2)
        else:
            raise RuntimeError(f"Disposable Edge status service not ready; last HTTP status {last}")

        # Valid internal credentials and actual restricted DB login.
        receipt = secrets.token_hex(32)
        digest = hashlib.sha256(receipt.encode()).hexdigest()
        status(receipt,"unknown")
        expect_http(http(names[2],worker_token,receipt.encode(),"text/plain"),403,"Cross-service token")
        expect_http(http(names[2],status_token,b"a"*65,"text/plain"),400,"Oversized receipt")
        expect_http(http(names[1],status_token,b""),403,"Cross-service worker token")
        expect_http(http(names[1],worker_token,b"",method="GET"),403,"Worker method guard")

        email = "edge-deletion-"+secrets.token_hex(8)+"@example.com"
        password = secrets.token_urlsafe(24)
        call("/auth/v1/admin/users",service,payload={"email":email,"password":password,"email_confirm":True},expected=(200,201))
        def login():
            return call("/auth/v1/token?grant_type=password",anon,payload={"email":email,"password":password})
        old = login()
        uid = str(uuid.UUID(old["user"]["id"]))
        token = old["access_token"]
        call("/rest/v1/profiles",anon,token,{"id":uid,"full_name":"Synthetic Edge deletion student"},expected=(201,))
        sub = str(uuid.uuid4())
        sql(f"""INSERT INTO auth.identities(id,user_id,provider_id,provider,identity_data,created_at,updated_at)
VALUES(gen_random_uuid(),'{uid}','{sub}','google',jsonb_build_object('sub','{sub}'),now(),now());""")
        photo = previous["photo"]
        path = "student-avatars/"+uid+"/avatar.jpg"
        assert 200 <= storage("POST","object/"+path,token,raw=photo)[0] < 300
        start = json.dumps({"action":"start"}).encode()
        expect_http(http(names[0],token,start,request_origin="http://invalid.local"),403,"Authorizer origin guard")
        result = expect_http(http(names[0],token,start),200,"Actual authorizer start")
        challenge = json.loads(result[1])
        nonce = str(uuid.UUID(challenge["nonce"]))
        assert challenge == {"nonce":nonce,"googleNonce":hashlib.sha256(nonce.encode()).hexdigest(),"clientId":audience}
        invalid = json.dumps({"action":"authorize","confirmation":"DELETE","nonce":nonce,"googleIdToken":"invalid","receiptHash":digest}).encode()
        expect_http(http(names[0],token,invalid),403,"Malformed provider proof")
        status(receipt,"unknown")
        assert sql(f"SELECT count(*) FROM foundation_private.account_deletion_fence WHERE user_id='{uid}';") == "0"

        # Positive provider evidence deliberately simulated at the existing
        # private authorization boundary; never bypass proof in the handler.
        fresh = login()
        sid = session_id(fresh["access_token"])
        sql(f"SET ROLE foundation_deletion_authorizer; SELECT foundation_private.authorize_google_deletion_with_receipt('{uid}','{sid}','{sub}','{nonce}',clock_timestamp(),'{digest}');")
        status(receipt,"pending")
        foreign = previous["personal_snapshot"](previous["other_id"])
        catalogue = previous["catalogue_snapshot"]()

        # Real worker invocation uses its actual service role, Storage/Auth API,
        # advisory lock, checkpoints and completion receipt trigger.
        expect_http(http(names[1],worker_token,b""),204,"Actual worker processing")
        status(receipt,"complete")
        assert sql(f"SELECT stage FROM foundation_private.account_deletion_fence WHERE user_id='{uid}';") == "complete"
        assert all(not rows for rows in previous["personal_snapshot"](uid).values())
        assert sql(f"SELECT count(*) FROM auth.users WHERE id='{uid}';") == "0"
        assert sql(f"SELECT count(*) FROM auth.sessions WHERE user_id='{uid}';") == "0"
        assert sql(f"SELECT count(*) FROM auth.identities WHERE user_id='{uid}';") == "0"
        assert sql(f"SELECT count(*) FROM storage.objects WHERE bucket_id='student-avatars' AND name='{uid}/avatar.jpg';") == "0"
        # Confirm absence through privileged Storage API as well as metadata.
        previous["denied"](storage("GET","object/authenticated/"+path,service,key=service),"Removed avatar")
        previous["denied"](storage("POST","object/"+path,token,raw=photo),"Fenced Edge avatar recreation")
        assert previous["personal_snapshot"](previous["other_id"]) == foreign
        assert previous["catalogue_snapshot"]() == catalogue
        assert storage("GET","object/authenticated/student-avatars/"+previous["other_path"],previous["other_token"]) == (200,photo)
        expect_http(http(names[1],worker_token,b""),204,"Repeated worker invocation")
        status(receipt,"complete")
        sql(f"UPDATE foundation_private.account_deletion_receipt SET completed_at=clock_timestamp()-interval '31 days' WHERE receipt_hash='{digest}';")
        status(receipt,"unknown")
        expect_http(http(names[1],worker_token,b""),204,"Receipt maintenance")
        assert sql(f"SELECT count(*) FROM foundation_private.account_deletion_receipt WHERE receipt_hash='{digest}';") == "0"
        print("Disposable Edge HTTP rehearsal passed: actual authorizer start and denial, restricted roles, worker, private receipt, Auth and Storage removal, isolation and maintenance. Google positive proof remains synthetic.",flush=True)
    finally:
        if process.poll() is None:
            os.killpg(process.pid,signal.SIGINT)
            try:
                process.wait(timeout=20)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid,signal.SIGKILL)
                process.wait(timeout=10)
        secret_path.unlink(missing_ok=True)
