"""Disposable native Auth and SQL deletion rehearsal; provider proof is synthetic."""
import base64
import concurrent.futures
import json
import pathlib
import runpy
import subprocess
import uuid
import secrets
import urllib.request
import urllib.error

# Existing smoke validates the loopback API and creates two isolated students.
g = runpy.run_path(str(pathlib.Path(__file__).with_name("native-auth-smoke.py")))
call, anon, service = g["call"], g["anon"], g["service"]
other_id, other_token = g["b_id"], g["b_token"]
def sql(statement, success=True):
    result = subprocess.run(["docker","exec","-i","supabase_db_foundation-native","psql","-X","-qAt","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"], input=statement,text=True,capture_output=True,timeout=20)
    if success and result.returncode:
        raise RuntimeError("Disposable deletion SQL failed: "+result.stderr)
    if not success:
        assert result.returncode != 0
    return result.stdout.strip()
def session_id(token):
    payload=token.split(".")[1]
    return str(uuid.UUID(json.loads(base64.urlsafe_b64decode(payload+"="*(-len(payload)%4)))["session_id"]))
email="deletion-"+secrets.token_hex(8)+"@example.com"
password=secrets.token_urlsafe(24)
call("/auth/v1/admin/users",service,payload={"email":email,"password":password,"email_confirm":True},expected=(200,201))
def login():
    return call("/auth/v1/token?grant_type=password",anon,payload={"email":email,"password":password})
old=login()
u=str(uuid.UUID(old["user"]["id"]))
s=session_id(old["access_token"])
call("/rest/v1/profiles",anon,old["access_token"],{"id":u,"full_name":"Synthetic deletion student"},expected=(201,))
photo=base64.b64decode("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCMAriX/9k=")
def storage(method, path, token, payload=None, raw=None, key=None):
    headers={"apikey":key or anon,"Authorization":"Bearer "+token,"Content-Type":"image/jpeg" if raw is not None else "application/json","x-upsert":"true"}
    req=urllib.request.Request(g["url"]+"/storage/v1/"+path,method=method,headers=headers,
        data=raw if raw is not None else json.dumps(payload).encode() if payload is not None else None)
    try:
        with g["opener"].open(req,timeout=20) as response:
            return response.status,response.read()
    except urllib.error.HTTPError as exc:
        return exc.code,exc.read()
def denied(result, label):
    status, _ = result
    assert 400 <= status < 500, f"{label}: expected authorization rejection, got HTTP {status}"
bucket="student-avatars"
own_path=u+"/avatar.jpg"
other_path=other_id+"/avatar.jpg"
assert 200<=storage("POST","object/"+bucket+"/"+own_path,old["access_token"],raw=photo)[0]<300
assert 200<=storage("POST","object/"+bucket+"/"+other_path,other_token,raw=photo)[0]<300
sql(f"SELECT foundation_private.start_google_deletion('{u}','{s}');",False)
# Synthetic linked Google identity; no external provider account or token.
sub=str(uuid.uuid4())
sql(f"""INSERT INTO auth.identities(id,user_id,provider_id,provider,identity_data,created_at,updated_at)
VALUES(gen_random_uuid(),'{u}','{sub}','google',jsonb_build_object('sub','{sub}'),now(),now());""")
nonce=str(uuid.UUID(sql(f"SET ROLE foundation_deletion_authorizer; SELECT foundation_private.start_google_deletion('{u}','{s}');")))
new=login()
ns=session_id(new["access_token"])
other_session=session_id(other_token)
def preflight(session,subject,challenge,at="clock_timestamp()"):
    return f"SET ROLE foundation_deletion_authorizer; SELECT foundation_private.verify_google_deletion_proof('{u}','{session}','{subject}','{challenge}',{at});"
sql(preflight(s,sub,nonce))
sql(preflight(other_session,sub,nonce),False)
sql(preflight(ns,sub,nonce),False)
sql(preflight(s,str(uuid.uuid4()),nonce),False)
sql(preflight(s,sub,str(uuid.uuid4())),False)
sql(preflight(s,sub,nonce,"clock_timestamp()-interval '10 minutes'"),False)
sql(preflight(s,sub,nonce,"clock_timestamp()+interval '1 minute'"),False)
sql(preflight(s,sub,nonce).replace("foundation_deletion_authorizer","authenticated"),False)
def authorize(session,subject,challenge):
    return f"SET ROLE foundation_deletion_authorizer; SELECT foundation_private.authorize_google_deletion('{u}','{session}','{subject}','{challenge}',clock_timestamp());"
sql(authorize(other_session,sub,nonce),False)
sql(authorize(ns,str(uuid.uuid4()),nonce),False)
sql(authorize(ns,sub,str(uuid.uuid4())),False)
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    futures=[pool.submit(sql,authorize(ns,sub,nonce)) for _ in range(2)]
    outcomes=[]
    for future in futures:
        try:
            future.result()
            outcomes.append(True)
        except RuntimeError:
            outcomes.append(False)
assert sorted(outcomes)==[False,True], "Concurrent authorization must consume exactly once"
sql(preflight(s,sub,nonce),False)
assert call("/rest/v1/profiles?select=id",anon,old["access_token"])==[]
assert call("/rest/v1/profiles?select=id",anon,other_token)==[{"id":other_id}]
def admin(method,body=None):
    req=urllib.request.Request(g["url"]+"/auth/v1/admin/users/"+u,method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"apikey":service,"Authorization":"Bearer "+service,"Content-Type":"application/json"})
    with g["opener"].open(req,timeout=15) as response:
        assert response.status in (200,204)
admin("PUT",{"ban_duration":"876000h"})
sql(f"SET ROLE foundation_deletion_worker; SELECT foundation_private.worker_revoke_sessions('{u}');")
assert sql(f"SELECT count(*) FROM auth.sessions WHERE user_id='{u}';")=="0"
call("/auth/v1/token?grant_type=refresh_token",anon,payload={"refresh_token":old["refresh_token"]},expected=(400,401,403))
# A stale JWT must not read or replace the avatar once the fence is set.
denied(storage("GET","object/authenticated/"+bucket+"/"+own_path,old["access_token"]), "Fenced avatar read")
denied(storage("POST","object/"+bucket+"/"+own_path,old["access_token"],raw=photo), "Fenced avatar replacement")
# Confirm the original object remains readable by the privileged cleanup service.
assert storage("GET","object/authenticated/"+bucket+"/"+own_path,service,key=service)==(200,photo)
# The worker cannot purge while the authorized avatar still exists.
sql(f"SET ROLE foundation_deletion_worker; SELECT foundation_private.worker_purge('{u}');",False)
assert sql(f"SELECT stage FROM foundation_private.account_deletion_fence WHERE user_id='{u}';")=="sessions-revoked"
# Service-role removal via Storage API only; repeat to exercise retry safety.
for _ in range(2):
    assert 200<=storage("DELETE","object/"+bucket,service,payload={"prefixes":[own_path]},key=service)[0]<300
assert storage("GET","object/authenticated/"+bucket+"/"+other_path,other_token)==(200,photo)
denied(storage("POST","object/"+bucket+"/"+own_path,old["access_token"],raw=photo), "Fenced avatar recreation")
sql(f"SET ROLE foundation_deletion_worker; SELECT foundation_private.worker_purge('{u}');")
# New connection simulates a worker restart after a durable checkpoint.
assert sql(f"SELECT stage FROM foundation_private.account_deletion_fence WHERE user_id='{u}';")=="records-purged"
admin("DELETE")
sql(f"SET ROLE foundation_deletion_worker; SELECT foundation_private.worker_checkpoint('{u}','records-purged','auth-removed');")
sql(f"SET ROLE foundation_deletion_worker; SELECT foundation_private.worker_verify_complete('{u}');")
assert sql(f"SELECT stage FROM foundation_private.account_deletion_fence WHERE user_id='{u}';")=="complete"
assert sql(f"SELECT count(*) FROM public.profiles WHERE id='{u}';")=="0"
assert call("/rest/v1/profiles?select=id",anon,other_token)==[{"id":other_id}]
assert storage("GET","object/authenticated/"+bucket+"/"+other_path,other_token)==(200,photo)
assert sql(f"SELECT count(*) FROM storage.objects WHERE bucket_id='{bucket}' AND name='{own_path}';")=="0"
print("Native deletion Storage: stale JWT denial, cleanup prerequisite, repeat removal and foreign avatar preservation verified.")
print("Native deletion: concurrent authorization, residual JWT fence, session revocation and interrupted checkpoint recovery verified.")
