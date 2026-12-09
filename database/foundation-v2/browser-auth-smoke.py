"""Real Next.js browser smoke against runner-local Supabase and Mailpit only."""
import html
import os
import pathlib
import re
import secrets
import shlex
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request
from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parents[2]
ORIGIN = "http://localhost:3000"
PATH = "/foundation-preview"
settings = {}
for line in pathlib.Path(sys.argv[1]).read_text(encoding="utf-8").splitlines():
    if "=" in line:
        k, v = line.split("=", 1)
        if k in {"API_URL", "ANON_KEY"}:
            fields = shlex.split(v)
            if len(fields) == 1:
                settings[k] = fields[0]
assert settings["API_URL"] in {"http://localhost:54321", "http://127.0.0.1:54321"}
env = dict(os.environ)
for key in tuple(env):
    if key.startswith(("SUPABASE_", "NEXT_PUBLIC_SUPABASE_", "ACADYRA_FOUNDATION_")) or key in {"DATABASE_URL","MIGRATION_DATABASE_URL","VERCEL","NODE_ENV"}:
        del env[key]
env.update({
    "ACADYRA_FOUNDATION_PREVIEW":"1",
    "ACADYRA_FOUNDATION_URL":settings["API_URL"],
    "ACADYRA_FOUNDATION_ANON_KEY":settings["ANON_KEY"],
    "ACADYRA_FOUNDATION_ORIGIN":ORIGIN,
    "NEXT_PUBLIC_SUPABASE_URL":"https://ci.invalid",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY":"ci-placeholder",
    "NEXT_PUBLIC_SITE_URL":ORIGIN,
    "DATABASE_URL":"postgresql://ci:ci@127.0.0.1:55432/acadyra_test",
    "MIGRATION_DATABASE_URL":"postgresql://ci:ci@127.0.0.1:55432/acadyra_test",
    "NEXT_TELEMETRY_DISABLED":"1",
})
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
def mail_link(email, kind):
    query = urllib.parse.urlencode({"query":"to:"+email})
    for _ in range(40):
        try:
            with opener.open("http://127.0.0.1:54324/view/latest.html?"+query,timeout=5) as response:
                text = response.read().decode(errors="replace")
        except urllib.error.HTTPError as exc:
            if exc.code != 404:
                raise RuntimeError("Local inbox unavailable") from None
            text = ""
        for match in re.findall(r'href=["\']([^"\']+)["\']', text):
            url = html.unescape(match)
            p = urllib.parse.urlparse(url)
            if p.scheme == "http" and p.hostname in {"localhost","127.0.0.1"} and p.port == 54321 and p.path == "/auth/v1/verify" and not p.username and not p.password and urllib.parse.parse_qs(p.query).get("type") == [kind]:
                return url
        time.sleep(.5)
    raise RuntimeError("Local test email not found")

def local_route(route):
    p = urllib.parse.urlparse(route.request.url)
    if p.scheme == "http" and p.hostname in {"localhost","127.0.0.1"} and p.port in {3000,54321,54324} and not p.username and not p.password:
        route.continue_()
    else:
        route.abort()

def register(page, email, password):
    page.goto(ORIGIN+PATH+"?mode=register")
    page.get_by_label("Email",exact=True).fill(email)
    page.get_by_label("Password",exact=True).fill(password)
    page.get_by_label("Confirm password",exact=True).fill(password)
    page.get_by_role("button",name="Request confirmation email").click()
    expect(page.get_by_role("main").get_by_role("status")).to_contain_text("confirmation email")
    page.goto(mail_link(email,"signup"))
    expect(page.get_by_role("heading",name="Create your student profile")).to_be_visible()

def onboard(page,name,science,wellness):
    page.get_by_label("Full name").fill(name)
    page.get_by_role("button",name="Continue",exact=True).click()
    expect(page.get_by_role("heading",name="Academic setup")).to_be_visible()
    for label,code in [("Science subject",science),("Wellness subject",wellness)]:
        select = page.get_by_label(label,exact=True)
        option = select.locator("option").filter(has_text=code)
        select.select_option(value=option.get_attribute("value"))
    page.get_by_role("button",name="Confirm subjects and start semester").click()
    expect(page.get_by_role("heading",name="Welcome, "+name)).to_be_visible()
    expect(page.get_by_text("Semester 1 is active.",exact=False)).to_be_visible()
    expect(page.locator("li").filter(has_text=science)).to_have_count(1)
    expect(page.locator("li").filter(has_text=wellness)).to_have_count(1)

def login(page,email,password,success=True):
    page.goto(ORIGIN+PATH)
    page.get_by_label("Email",exact=True).fill(email)
    page.get_by_label("Password",exact=True).fill(password)
    page.get_by_role("button",name="Sign in",exact=True).click()
    if not success:
        expect(page.get_by_role("main").get_by_role("alert")).to_contain_text("Sign-in failed")

def signout(page):
    page.get_by_role("button",name="Sign out",exact=True).click()
    expect(page.get_by_role("heading",name="Sign in",exact=True)).to_be_visible()

with tempfile.TemporaryFile() as log:
    server = subprocess.Popen(["npm","run","dev","--","--hostname","127.0.0.1","--port","3000"],cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
    try:
        for _ in range(90):
            if server.poll() is not None:
                raise RuntimeError("Local Next.js server exited")
            try:
                with opener.open(ORIGIN+PATH,timeout=5) as response:
                    if response.status == 200:
                        break
            except (OSError,urllib.error.URLError):
                time.sleep(1)
        else:
            raise RuntimeError("Local preview did not start")
        with sync_playwright() as playwright:
            expect.set_options(timeout=20000)
            browser = playwright.chromium.launch()
            a = browser.new_context(viewport={"width":390,"height":844})
            b = browser.new_context()
            a.route("**/*",local_route)
            b.route("**/*",local_route)
            pa,pb = a.new_page(),b.new_page()
            pa.set_default_timeout(20000)
            pb.set_default_timeout(20000)
            pa.goto(ORIGIN+PATH+"/callback?intent=confirm&code=invalid")
            expect(pa.get_by_role("main").get_by_role("alert")).to_contain_text("invalid")
            email_a = "browser-a-"+secrets.token_hex(6)+"@example.com"
            email_b = "browser-b-"+secrets.token_hex(6)+"@example.com"
            old,new,other = [secrets.token_urlsafe(24) for _ in range(3)]
            register(pa,email_a,old)
            onboard(pa,"Synthetic Browser A","GAPHT121","UCHWT127")
            pa.reload()
            expect(pa.get_by_role("heading",name="Welcome, Synthetic Browser A")).to_be_visible()
            cookies = [x for x in a.cookies(ORIGIN+PATH) if x["name"].startswith("acadyra-foundation-preview") and "code-verifier" not in x["name"]]
            assert cookies and all(x["httpOnly"] and x["path"] == PATH for x in cookies)
            assert pa.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Mobile horizontal overflow"
            # CI uses 180-second JWTs to exceed the SDK's early-refresh margin.
            # Wait beyond the expiry; do not weaken the refresh assertion.
            time.sleep(185)
            pa.reload()
            expect(pa.get_by_role("heading",name="Welcome, Synthetic Browser A")).to_be_visible()
            print("Browser post-expiry session remained authenticated.", flush=True)
            refreshed = [x for x in a.cookies(ORIGIN+PATH) if x["name"].startswith("acadyra-foundation-preview") and "code-verifier" not in x["name"]]
            assert refreshed and {x["value"] for x in refreshed} != {x["value"] for x in cookies}, "Session cookie did not refresh"
            register(pb,email_b,other)
            onboard(pb,"Synthetic Browser B","GXCYT122","UCHUT128")
            expect(pb.get_by_text("Synthetic Browser A",exact=False)).to_have_count(0)
            expect(pb.locator("li").filter(has_text="GAPHT121")).to_have_count(0)
            expect(pa.locator("li").filter(has_text="GXCYT122")).to_have_count(0)
            signout(pa)
            pa.goto(ORIGIN+PATH+"?mode=recover")
            pa.get_by_label("Email",exact=True).fill(email_a)
            pa.get_by_role("button",name="Request recovery email").click()
            expect(pa.get_by_role("main").get_by_role("status")).to_contain_text("recovery email")
            pa.goto(mail_link(email_a,"recovery"))
            expect(pa.get_by_role("heading",name="Set a new password")).to_be_visible()
            pa.get_by_label("New password",exact=True).fill(new)
            pa.get_by_label("Confirm new password",exact=True).fill(new)
            pa.get_by_role("button",name="Save password and sign out").click()
            expect(pa.get_by_role("main").get_by_role("status")).to_contain_text("Password saved")
            login(pa,email_a,old,False)
            login(pa,email_a,new)
            expect(pa.get_by_role("heading",name="Welcome, Synthetic Browser A")).to_be_visible()
            expect(pa.locator("li").filter(has_text="GAPHT121")).to_have_count(1)
            # FR-08: exercise the real subject management forms after auth recovery.
            pa.get_by_role("link",name="Manage subjects").click()
            expect(pa.get_by_role("heading",name="My subjects — S1")).to_be_visible()
            assert pa.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Subject page mobile overflow"
            pa.get_by_label("Subject name",exact=True).fill("Synthetic Personal Lab")
            pa.get_by_label("Optional subject code").fill("PRIVATE-LAB")
            pa.get_by_label("Subject type",exact=True).select_option("practical")
            pa.get_by_role("button",name="Add custom subject").click()
            expect(pa.get_by_role("main").get_by_role("status")).to_contain_text("Custom subject added")
            lab = pa.get_by_role("article",name="Synthetic Personal Lab",exact=True)
            lab.get_by_label("Attendance target (%)").fill("85")
            lab.get_by_label("Counting method").select_option("per_session")
            lab.get_by_role("button",name="Save preferences").click()
            expect(pa.get_by_role("main").get_by_role("status")).to_contain_text("preferences saved")
            pa.reload()
            expect(lab.get_by_label("Attendance target (%)")).to_have_value("85")
            expect(lab.get_by_label("Counting method")).to_have_value("per_session")
            pa.get_by_label("Subject name",exact=True).fill("synthetic personal lab")
            pa.get_by_role("button",name="Add custom subject").click()
            expect(pa.get_by_role("main").get_by_role("alert")).to_contain_text("save could not be confirmed")
            expect(lab).to_have_count(1)
            physics = pa.get_by_role("article",name=re.compile("Physics for Information Science",re.I))
            physics.get_by_text("Correct subject choice",exact=True).click()
            replacement = physics.get_by_label("Replacement subject")
            replacement.select_option(value=replacement.locator("option").filter(has_text="GXCYT122").get_attribute("value"))
            physics.get_by_role("checkbox").check()
            physics.get_by_role("button",name="Replace subject").click()
            expect(pa.get_by_role("main").get_by_role("status")).to_contain_text("Choice replaced")
            expect(pa.get_by_role("article",name=re.compile("Chemistry for Information Science",re.I))).to_be_visible()
            expect(pa.get_by_role("article",name=re.compile("Physics for Information Science",re.I))).to_have_count(0)
            expect(pa.get_by_role("heading",name="Archived subjects")).to_be_visible()
            for label,code in [("Science subject — S2","GAPHT121"),("Wellness subject — S2","UCHUT128")]:
                select=pa.get_by_label(label,exact=True)
                option=select.locator("option").filter(has_text=code)
                expect(option).to_contain_text("Suggested from previous semester")
                select.select_option(value=option.get_attribute("value"))
            pa.get_by_role("checkbox",name=re.compile("Archive S1 and start S2")).check()
            pa.get_by_role("button",name="Start next semester").click()
            expect(pa.get_by_role("heading",name="My subjects — S2")).to_be_visible()
            pa.get_by_role("link",name=re.compile("Archived S1")).click()
            expect(pa.get_by_text("Archived semester — read only.",exact=False)).to_be_visible()
            expect(pa.get_by_role("article",name="Synthetic Personal Lab",exact=True)).to_contain_text("85%")
            expect(pa.get_by_role("button",name="Save preferences")).to_have_count(0)
            pb.get_by_role("link",name="Manage subjects").click()
            expect(pb.get_by_role("heading",name="My subjects — S1")).to_be_visible()
            expect(pb.get_by_text("Synthetic Personal Lab",exact=False)).to_have_count(0)
            expect(pb.get_by_role("link",name=re.compile("Archived S1"))).to_have_count(0)
            pa.get_by_role("link",name="Back to foundation preview").click()
            pb.get_by_role("link",name="Back to foundation preview").click()
            expect(pa.get_by_text("Semester 2 is active.",exact=False)).to_be_visible()
            expect(pb.get_by_text("Semester 1 is active.",exact=False)).to_be_visible()
            print("Browser subjects: custom, duplicate denial, preferences, replacement, rollover, read-only history and isolation passed.")
            signout(pa)
            signout(pb)
            browser.close()
            print("Browser auth: email PKCE, onboarding, isolation, mobile width, session refresh, recovery and logout passed.")
    finally:
        import signal
        try:
            os.killpg(server.pid,signal.SIGTERM)
            server.wait(timeout=10)
        except ProcessLookupError:
            pass
        except subprocess.TimeoutExpired:
            os.killpg(server.pid,signal.SIGKILL)
            server.wait()
