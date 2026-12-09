"""Real disposable Auth API + Mailpit PKCE lifecycle. No browser or hosted requests."""
import base64
import hashlib
import html
import json
import re
import secrets
import shlex
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

settings = {}
for line in open(sys.argv[1], encoding="utf-8"):
    if "=" in line:
        k,v = line.strip().split("=",1)
        if k in {"API_URL","ANON_KEY"}:
            parts = shlex.split(v)
            if len(parts) == 1:
                settings[k] = parts[0]
api = settings["API_URL"].rstrip("/")
assert api in {"http://127.0.0.1:54321","http://localhost:54321"}
anon = settings["ANON_KEY"]
origin = "http://localhost:3000/foundation-preview/callback"
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
def request(url, method="GET", body=None, token=None, expected=(200,)):
    parsed = urllib.parse.urlparse(url)
    assert parsed.scheme == "http" and parsed.hostname in {"127.0.0.1","localhost"} and parsed.port in {54321,54324} and not parsed.username and not parsed.password
    headers = {"Content-Type":"application/json"}
    if parsed.port == 54321:
        headers.update({"apikey":anon,"Authorization":"Bearer "+(token or anon)})
    req = urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,headers=headers,method=method)
    try:
        with opener.open(req,timeout=15) as response:
            status, raw, location = response.status,response.read(),response.headers.get("Location")
    except urllib.error.HTTPError as exc:
        status, raw, location = exc.code,exc.read(),exc.headers.get("Location")
    if status not in expected:
        raise RuntimeError("Unexpected HTTP "+str(status)+" at "+parsed.path)
    return raw,location

def auth(path, body=None, token=None, method="POST", expected=(200,)):
    raw,_ = request(api+"/auth/v1/"+path,method,body,token,expected)
    return json.loads(raw) if raw else {}
def pkce():
    verifier = secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
    return verifier,{"code_challenge":challenge,"code_challenge_method":"s256"}
def redirect_query(intent):
    return urllib.parse.urlencode({"redirect_to":origin+"?intent="+intent})
def email_code(email, intent, link_type):
    query = urllib.parse.urlencode({"query":"to:"+email})
    for _ in range(40):
        raw,_ = request("http://127.0.0.1:54324/view/latest.html?"+query,expected=(200,404))
        for candidate in re.findall(r'href=["\']([^"\']+)["\']',raw.decode(errors="replace")):
            link = html.unescape(candidate)
            parsed = urllib.parse.urlparse(link)
            params = urllib.parse.parse_qs(parsed.query)
            if parsed.path == "/auth/v1/verify" and params.get("type") == [link_type]:
                _,location = request(link,expected=(302,303))
                target = urllib.parse.urlparse(location or "")
                assert target.scheme == "http" and target.netloc == "localhost:3000" and target.path == "/foundation-preview/callback"
                values = urllib.parse.parse_qs(target.query)
                assert values.get("intent") == [intent] and len(values.get("code",[])) == 1
                return values["code"][0]
        time.sleep(0.5)
    raise RuntimeError("Expected local email link was not received")

email = "lifecycle-"+secrets.token_hex(8)+"@example.com"
old = secrets.token_urlsafe(24)
new = secrets.token_urlsafe(24)
verifier,challenge = pkce()
signup = auth("signup?"+redirect_query("confirm"),{"email":email,"password":old,**challenge})
assert not signup.get("access_token") and not signup.get("session")
auth("token?grant_type=password",{"email":email,"password":old},expected=(400,401,403))
code = email_code(email,"confirm","signup")
session = auth("token?grant_type=pkce",{"auth_code":code,"code_verifier":verifier})
assert session["user"]["email_confirmed_at"] and session["user"]["email"] == email
replay = auth("token?grant_type=pkce",{"auth_code":code,"code_verifier":verifier},expected=(404,))
assert replay.get("error_code") == "flow_state_not_found" and not replay.get("access_token"), "Unexpected replay rejection"
uid = session["user"]["id"]
refreshed = auth("token?grant_type=refresh_token",{"refresh_token":session["refresh_token"]})
assert refreshed["user"]["id"] == uid
auth("logout?scope=global",token=refreshed["access_token"],expected=(200,204))
time.sleep(2)
verifier,challenge = pkce()
auth("recover?"+redirect_query("recovery"),{"email":email,**challenge})
code = email_code(email,"recovery","recovery")
recovered = auth("token?grant_type=pkce",{"auth_code":code,"code_verifier":verifier})
assert recovered["user"]["id"] == uid
auth("user",{"password":new},token=recovered["access_token"],method="PUT")
auth("logout?scope=global",token=recovered["access_token"],expected=(200,204))
auth("token?grant_type=password",{"email":email,"password":old},expected=(400,401,403))
login = auth("token?grant_type=password",{"email":email,"password":new})
assert login["user"]["id"] == uid
auth("logout?scope=global",token=login["access_token"],expected=(200,204))
auth("token?grant_type=refresh_token",{"refresh_token":login["refresh_token"]},expected=(400,401,403))
print("Native local Auth lifecycle: confirmation, PKCE replay rejection, refresh, recovery, password update and logout verified.")
