"""AVT-01 real Storage API ownership smoke. Disposable loopback only.

The admin key creates synthetic Auth accounts only; every file operation uses
the ordinary anon API key and the relevant student's actual access token.
Never print tokens, image bytes, user identifiers or response bodies.
"""
import base64
import json
import secrets
import shlex
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid

settings = {}
with open(sys.argv[1], encoding="utf-8") as env:
    for line in env:
        if "=" in line:
            key, value = line.strip().split("=", 1)
            if key in {"API_URL", "ANON_KEY", "SERVICE_ROLE_KEY"}:
                parts = shlex.split(value)
                if len(parts) == 1:
                    settings[key] = parts[0]
api = settings["API_URL"].rstrip("/")
assert api in {"http://localhost:54321", "http://127.0.0.1:54321"}, "Refusing non-local Storage endpoint"
anon, service = settings["ANON_KEY"], settings["SERVICE_ROLE_KEY"]
bucket = "student-avatars"
storage = "/storage/v1"

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise RuntimeError("Unexpected local API redirect")

opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())

def request(path, *, token=None, admin=False, method="GET", payload=None, raw=None, content_type="application/json", upsert=False):
    assert path.startswith(("/auth/v1/", "/rest/v1/", storage+"/"))
    assert not (admin and path.startswith(storage+"/")), "No admin Storage access in this smoke"
    key = service if admin else anon
    headers = {"apikey": key, "Authorization": "Bearer " + (token or key), "Content-Type": content_type}
    if upsert:
        headers["x-upsert"] = "true"
    body = raw if raw is not None else json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(api+path, data=body, headers=headers, method=method)
    try:
        with opener.open(req, timeout=20) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read()

def success(result, label):
    status, body = result
    assert 200 <= status < 300, f"{label}: unexpected HTTP {status}"
    return body

def denied(result, label):
    status, _ = result
    assert 400 <= status < 500, f"{label}: expected client rejection, got HTTP {status}"

def new_student(with_profile=True):
    email = "avatar-" + secrets.token_hex(8) + "@example.com"
    password = secrets.token_urlsafe(24)
    success(request("/auth/v1/admin/users", admin=True, method="POST",
                    payload={"email": email, "password": password, "email_confirm": True}), "synthetic user")
    session = json.loads(success(request("/auth/v1/token?grant_type=password", method="POST",
                                         payload={"email": email, "password": password}), "synthetic login"))
    uid = str(uuid.UUID(session["user"]["id"]))
    token = session["access_token"]
    if with_profile:
        success(request("/rest/v1/profiles", token=token, method="POST",
                        payload={"id": uid, "full_name": "Synthetic avatar student"}), "synthetic profile")
    return uid, token

# Two distinct, valid 8x8 JPEG fixtures. Not real student photos. Storage
# checks declared MIME and size; pixel dimension and decoding checks are AVT-02.
photo_a = base64.b64decode("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCMAriX/9k=")
photo_b = base64.b64decode("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCGAIkH/9k=")
a, at = new_student()
b, bt = new_student()
c, ct = new_student(with_profile=False)
pa, pb, pc = a+"/avatar.jpg", b+"/avatar.jpg", c+"/avatar.jpg"

def upload(path, token, data=photo_a, mime="image/jpeg", upsert=False):
    return request(storage+"/object/"+bucket+"/"+path, method="POST", token=token,
                   raw=data, content_type=mime, upsert=upsert)

def download(path, token=None):
    return request(storage+"/object/authenticated/"+bucket+"/"+path, token=token)

def listing(prefix, token):
    return request(storage+"/object/list/"+bucket, method="POST", token=token,
                   payload={"prefix": prefix, "limit": 100, "offset": 0})

def remove(path, token):
    return request(storage+"/object/"+bucket, method="DELETE", token=token,
                   payload={"prefixes": [path]})

def no_listing(result, label):
    status, body = result
    if 200 <= status < 300:
        assert json.loads(body) == [], f"{label}: unexpected visible objects"
    else:
        denied(result, label)

denied(upload(pa, None), "anonymous upload")
denied(upload(pc, ct), "account without profile")
denied(upload(pb, at), "foreign initial upload")
denied(upload(a+"/extra.jpg", at), "extra object name")
denied(upload(a+"/nested/avatar.jpg", at), "nested object")
denied(upload(a+"/avatar.png", at), "wrong extension")
denied(upload(pa, at, b"not a JPEG", "text/plain"), "disallowed MIME")
denied(upload(pa, at, photo_a + b"\x00" * 262145), "oversize file")
success(upload(pa, at), "owner upload")
success(upload(pb, bt, photo_b), "second owner upload")
assert success(download(pa, at), "owner read") == photo_a
assert success(download(pb, bt), "second owner read") == photo_b
denied(download(pa, None), "anonymous read")
denied(download(pa, bt), "foreign read")
denied(download(pb, at), "reverse foreign read")
denied(request(storage+"/object/public/"+bucket+"/"+pa), "public URL")
denied(request(storage+"/object/sign/"+bucket+"/"+pa, method="POST", token=bt,
               payload={"expiresIn": 60}), "foreign signed URL")
no_listing(listing(a, bt), "foreign list")
no_listing(listing(a, None), "anonymous list")
own = json.loads(success(listing(a, at), "owner list"))
assert [obj["name"] for obj in own] == ["avatar.jpg"], "Unexpected owner object inventory"
denied(upload(pa, bt, photo_b, upsert=True), "foreign replacement")
# A delete may return an empty success response for rows hidden by RLS.
result = remove(pa, bt)
if 200 <= result[0] < 300:
    assert json.loads(result[1]) == [], "Foreign delete returned an object"
else:
    denied(result, "foreign delete")
assert success(download(pa, at), "owner image survives foreign mutations") == photo_a
success(upload(pa, at, photo_b, upsert=True), "owner replacement")
assert success(download(pa, at), "replacement read") == photo_b
assert [obj["name"] for obj in json.loads(success(listing(a, at), "replacement inventory"))] == ["avatar.jpg"]
# Students must not be able to turn the private bucket public.
denied(request(storage+"/bucket/"+bucket, token=at, method="PUT",
               payload={"public": True}), "student bucket configuration change")
success(remove(pa, at), "owner removal")
denied(download(pa, at), "removed photo")
assert success(download(pb, bt), "other student's photo survives") == photo_b
success(remove(pb, bt), "second owner removal")
no_listing(listing(b, bt), "removed object inventory")
print("AVT-01 Storage API passed: owner CRUD, single path, private URL, profile gate, size/MIME limits and cross-student denial.")
