"""Real Next.js browser smoke against runner-local Supabase and Mailpit only."""
import base64
import html
import json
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
from navigation_benchmark import benchmark_navigation, benchmark_public, benchmark_constrained_navigation, measure_operation

ROOT = pathlib.Path(__file__).resolve().parents[2]
ORIGIN = "http://localhost:3000"
PATH = "/app"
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
    if key.startswith(("SUPABASE_", "NEXT_PUBLIC_SUPABASE_", "ACADYRA_FOUNDATION_", "ACADYRA_TARGET_", "ACADYRA_NATIVE_")) or key in {"DATABASE_URL","MIGRATION_DATABASE_URL","VERCEL","VERCEL_ENV","NODE_ENV","NEXT_PUBLIC_SITE_URL"}:
        del env[key]
env.update({
    "ACADYRA_FOUNDATION_PREVIEW":"1",
    "ACADYRA_NATIVE_LOCAL_BUILD_TEST":"1",
    "ACADYRA_FOUNDATION_URL":settings["API_URL"],
    "ACADYRA_FOUNDATION_ANON_KEY":settings["ANON_KEY"],
    "ACADYRA_FOUNDATION_ORIGIN":ORIGIN,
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
    page.goto(ORIGIN+PATH+"/subjects")
    expect(page.get_by_role("heading",name="My subjects — S1")).to_be_visible()
    expect(page.get_by_role("heading",level=2).filter(has_text=science)).to_have_count(1)
    expect(page.get_by_role("heading",level=2).filter(has_text=wellness)).to_have_count(1)
    page.goto(ORIGIN+PATH)
    expect(page.get_by_role("heading",name="Welcome, "+name)).to_be_visible()

def login(page,email,password,success=True):
    page.goto(ORIGIN+PATH)
    page.get_by_label("Email",exact=True).fill(email)
    page.get_by_label("Password",exact=True).fill(password)
    page.get_by_role("button",name="Sign in",exact=True).click()
    if not success:
        expect(page.get_by_role("main").get_by_role("alert")).to_contain_text("Sign-in failed")

def open_settings(page):
    banner = page.get_by_role("banner")
    current = urllib.parse.urlparse(page.url).path
    if current == PATH+"/settings":
        banner.get_by_role("button",name="Back",exact=True).click()
        expect(page).to_have_url(ORIGIN+PATH+"/profile")
    elif current != PATH+"/profile":
        expect(banner.get_by_role("link",name="Settings",exact=True)).to_have_count(0)
        banner.get_by_role("link",name="Profile",exact=True).click()
        expect(page).to_have_url(ORIGIN+PATH+"/profile")
    expect(banner.get_by_role("link",name="Settings",exact=True)).to_be_visible()
    banner.get_by_role("link",name="Settings",exact=True).click()
    expect(page).to_have_url(ORIGIN+PATH+"/settings")
    expect(page.get_by_role("heading",name="Settings",exact=True)).to_be_visible()
    expect(banner.get_by_role("link",name="Settings",exact=True)).to_have_count(0)
    expect(banner.get_by_role("button",name="Back",exact=True)).to_be_visible()
    expect(page.get_by_role("link",name="View student profile",exact=True)).to_be_visible()

def leave_account_for_home(page):
    if urllib.parse.urlparse(page.url).path == PATH+"/settings":
        page.get_by_role("banner").get_by_role("button",name="Back",exact=True).click()
        expect(page).to_have_url(ORIGIN+PATH+"/profile")
    page.get_by_role("banner").get_by_role("button",name="Back",exact=True).click()
    expect(page).to_have_url(ORIGIN+PATH)
    expect(page.get_by_role("navigation",name="Student workspace")).to_be_visible()

def signout(page):
    open_settings(page)
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.get_by_role("button",name="Sign out",exact=True).click()
    expect(page.get_by_role("heading",name="Settings",exact=True)).to_be_visible()
    page.once("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button",name="Sign out",exact=True).click()
    expect(page.get_by_role("heading",name="Sign in",exact=True)).to_be_visible()

with tempfile.TemporaryFile() as log:
    server = subprocess.Popen(["npm","run","start","--","--hostname","127.0.0.1","--port","3000"],cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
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
            # Public notices must work before authentication and at mobile width.
            public_pages = {"/privacy": "Privacy Policy", "/terms": "Terms of Service",
                            "/help": "Help Center", "/contact": "Contact and Support"}

            # UI-10: exercise responsive reflow in both color schemes without changing data.
            def check_reflow(page, label):
                original = page.viewport_size
                try:
                    for width in (320, 360, 375, 390, 430, 768, 1024, 1440):
                        page.set_viewport_size({"width": width, "height": 844})
                        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), f"{label}: horizontal overflow at {width}px"
                    page.set_viewport_size({"width": 844, "height": 390})
                    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), f"{label}: landscape overflow"
                finally:
                    page.set_viewport_size(original)
            for path in ["/", *public_pages]:
                response = pa.goto(ORIGIN+path)
                assert response and response.status == 200, "Public information route unavailable"
                expect(pa).to_have_title("Acadyra")
                expect(pa.get_by_role("banner").get_by_role("button", name="Reload page", exact=True)).to_have_count(0)
                expect(pa.locator('link[rel="icon"][href="/icons/favicon.svg"]')).to_have_count(1)
                footer = pa.get_by_role("navigation", name="Footer navigation")
                for href, title in public_pages.items():
                    link = footer.get_by_role("link", name=title, exact=True)
                    if path == "/" and href == "/help":
                        expect(link).to_have_count(0)
                    else:
                        expect(link).to_have_attribute("href", href)
                if path == "/":
                    expect(footer.get_by_role("link")).to_have_count(3)
                    expect(pa.get_by_role("banner").get_by_role("link", name="Help Center", exact=True)).to_have_count(0)
                if path != "/":
                    expect(pa.get_by_role("heading", name=public_pages[path], exact=True)).to_be_visible()
                widths = pa.evaluate("() => ({viewport: innerWidth, document: document.documentElement.scrollWidth})")
                assert widths["document"] <= widths["viewport"], f"Public route {path} exceeds mobile viewport: {widths}"
                check_reflow(pa, f"Public route {path} exceeds mobile viewport")
            # PUB-07: exercise the new native information navigation on real rendered pages.
            # All requests remain within the existing disposable browser context.
            counts = {"/privacy": 11, "/terms": 11, "/contact": 7, "/help": 14}
            try:
                pa.emulate_media(reduced_motion="reduce")
                for theme in ("light", "dark"):
                    pa.evaluate("(theme) => localStorage.setItem('acadyra-theme', theme)", theme)
                    for path, count in counts.items():
                        response = pa.goto(ORIGIN+path)
                        assert response and response.status == 200
                        expect(pa.locator("html")).to_have_attribute("data-theme", theme)
                        main = pa.get_by_role("main")
                        topics = main.get_by_role("navigation", name="On this page")
                        content = main.locator("#public-content")
                        expect(main.get_by_role("heading", level=1)).to_have_count(1)
                        expect(topics.get_by_text(f"{count} sections", exact=True)).to_be_visible()
                        links = topics.locator('ul a[href^="#"]')
                        expect(links).to_have_count(count)
                        ids = links.evaluate_all("(els) => els.map(el => el.getAttribute('href').slice(1))")
                        assert len(set(ids)) == count
                        for section_id in ids:
                            expect(content.locator("h2#" + section_id)).to_have_count(1)
                        check_reflow(pa, f"PUB-07 {theme} {path}")
                        skip = topics.get_by_role("link", name="Skip to page content")
                        skip.focus()
                        skip.press("Enter")
                        expect(pa).to_have_url(ORIGIN+path+"#public-content")
                        expect(content).to_be_focused()
                        back = main.get_by_role("link", name="Back to page topics")
                        back.focus()
                        back.press("Enter")
                        expect(pa).to_have_url(ORIGIN+path+"#public-topics")
                        expect(topics).to_be_focused()
                        last = links.last
                        last.focus()
                        last.press("Enter")
                        expect(pa).to_have_url(ORIGIN+path+"#"+ids[-1])
                        expect(content.locator("h2#" + ids[-1])).to_be_focused()
                        # Computed foreground/background contrast on navigation actions.
                        result = main.evaluate("""main => {
                          function lum(color) {
                            const rgb = color.match(/[0-9.]+/g).slice(0,3).map(v => Number(v)/255);
                            return rgb.map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)
                              .reduce((sum,v,i)=>sum+v*[0.2126,0.7152,0.0722][i],0);
                          }
                          function background(el) {
                            for (let node=el; node; node=node.parentElement) {
                              const bg = getComputedStyle(node).backgroundColor;
                              if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
                            }
                            throw Error('Expected opaque information-page background');
                          }
                          const actions = main.querySelectorAll('#public-topics a, a[href="#public-topics"], nav[aria-label="Related information"] a, a[href^="mailto:"]');
                          return [...actions].map(el=>{
                            const x=lum(getComputedStyle(el).color), y=lum(background(el));
                            return {ratio:(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05),
                                    height:el.getBoundingClientRect().height,
                                    touchTarget:!el.closest('section') || el.getAttribute('href').startsWith('mailto:') && main.dataset.infoPage === 'contact'};
                          });
                        }""")
                        assert result and all(x["ratio"] >= 4.5 for x in result), f"PUB-07 {theme} {path}: action contrast"
                        assert all(x["height"] >= 44 for x in result if x["touchTarget"]), f"PUB-07 {theme} {path}: action target"
                        expect(main.locator("form")).to_have_count(0)
                        if path == "/contact":
                            subjects = ["Sign-in issue", "Attendance discrepancy", "Technical or accessibility issue", "Privacy request", "Security concern", "Feedback"]
                            expected = ["mailto:acadyra.support@gmail.com"] + ["mailto:acadyra.support@gmail.com?subject="+urllib.parse.quote(s) for s in subjects]
                            assert main.locator('a[href^="mailto:"]').evaluate_all("(els) => els.map(el => el.getAttribute('href'))") == expected
                            pa.set_viewport_size({"width": 1440, "height": 900})
                            cards = content.locator('section[aria-labelledby="choose-the-right-support-request"] li')
                            expect(cards).to_have_count(6)
                            boxes = cards.evaluate_all("(els) => els.map(el => ({top:el.getBoundingClientRect().top,left:el.getBoundingClientRect().left}))")
                            assert all(abs(boxes[i]["top"]-boxes[i+1]["top"]) < 1 and boxes[i]["left"] < boxes[i+1]["left"] for i in (0,2,4)), "PUB-07 contact topic rows misaligned"
                            pa.set_viewport_size({"width": 390, "height": 844})
                pa.emulate_media(forced_colors="active")
                for path in counts:
                    pa.goto(ORIGIN+path)
                    assert pa.evaluate("matchMedia('(forced-colors: active)').matches")
                    expect(pa.get_by_role("navigation", name="On this page").get_by_role("link", name="Skip to page content")).to_be_visible()
                    check_reflow(pa, f"PUB-07 forced colors {path}")
            finally:
                pa.emulate_media(forced_colors="none", reduced_motion="no-preference")
                pa.evaluate("localStorage.removeItem('acadyra-theme')")
                pa.set_viewport_size({"width":390,"height":844})
            print("PUB-07 public navigation: all four routes, light/dark and forced-color reflow, keyboard anchors, action contrast, mailto destinations and contact alignment passed.", flush=True)
            from landing_viewport import verify_landing_viewport, verify_installed_landing
            verify_landing_viewport(pa, ORIGIN)
            mobile_context = browser.new_context(viewport={"width":400,"height":645},
                                                 is_mobile=True, has_touch=True, device_scale_factor=2)
            try:
                mobile_context.route("**/*", local_route)
                mobile_page = mobile_context.new_page()
                mobile_page.set_default_timeout(20000)
                verify_installed_landing(mobile_page, ORIGIN)
            finally:
                mobile_context.close()
            # Verify served install metadata and icon responses, not only files on disk.
            manifest_response = pa.request.get(ORIGIN+"/manifest.webmanifest")
            assert manifest_response.status == 200
            manifest = manifest_response.json()
            assert (manifest["name"],manifest["short_name"],manifest["display"],manifest["start_url"],manifest["scope"]) == ("Acadyra","Acadyra","standalone","/app","/")
            for icon in manifest["icons"]:
                response = pa.request.get(ORIGIN+icon["src"])
                assert response.status == 200 and response.body().startswith(b"\x89PNG\r\n\x1a\n")
            print("PSE-05 install manifest and icon HTTP responses passed.", flush=True)
            benchmark_public(pa, ORIGIN)
            response = pa.goto(ORIGIN+"/uxv2-regression-page-not-found")
            assert response and response.status == 404, "Missing public route must return 404"
            expect(pa.get_by_role("main").get_by_role("link",name="Help Center",exact=True)).to_have_attribute("href","/help")
            pa.goto(ORIGIN+"/contact")
            expect(pa.get_by_role("link", name="acadyra.support@gmail.com", exact=True)).to_have_attribute("href","mailto:acadyra.support@gmail.com")
            pa.evaluate("localStorage.setItem('acadyra-theme','dark')")
            pa.reload()
            expect(pa.locator("html")).to_have_attribute("data-theme","dark")
            pa.evaluate("localStorage.removeItem('acadyra-theme')")
            pa.goto(ORIGIN+PATH)
            expect(pa.get_by_role("navigation",name="Footer navigation").get_by_role("link",name="Privacy Policy",exact=True)).to_be_visible()
            callback_response = pa.request.get(ORIGIN+PATH+"/callback?intent=confirm&code=invalid",max_redirects=0)
            # Diagnostic metadata only; never print callback URL, headers, body or tokens.
            assert callback_response.status == 303, f"Invalid PKCE callback returned HTTP {callback_response.status}, expected 303"
            assert callback_response.headers.get("referrer-policy") == "no-referrer", "PKCE callback referrer protection lost"
            pa.goto(ORIGIN+PATH+"/callback?intent=confirm&code=invalid")
            expect(pa.get_by_role("main").get_by_role("alert")).to_contain_text("invalid")
            email_a = "browser-a-"+secrets.token_hex(6)+"@example.com"
            email_b = "browser-b-"+secrets.token_hex(6)+"@example.com"
            old,new,other = [secrets.token_urlsafe(24) for _ in range(3)]
            register(pa,email_a,old)
            onboard(pa,"Synthetic Browser A","GAPHT121","UCHWT127")
            # Reopen a closed app page, then simulate browser restart using only
            # persistent cookies. Never print or write session state to disk.
            def assert_resumed(page):
                expect(page).to_have_url(ORIGIN+PATH)
                expect(page.get_by_role("heading",name="Welcome, Synthetic Browser A",exact=True)).to_be_visible()
                expect(page.get_by_role("region",name="Attendance dashboard")).to_be_visible()
                expect(page.get_by_role("heading",name="Sign in",exact=True)).to_have_count(0)
            pa.close()
            pa = a.new_page()
            pa.set_default_timeout(20000)
            pa.goto(ORIGIN+"/")
            assert_resumed(pa)
            state = a.storage_state()
            persistent = [cookie for cookie in state["cookies"] if cookie["expires"] > time.time()]
            auth_cookies = [cookie for cookie in state["cookies"] if cookie["name"] == "acadyra-foundation-preview" or re.fullmatch(r"acadyra-foundation-preview\.\d+",cookie["name"])]
            assert auth_cookies and all(cookie["httpOnly"] and cookie["path"] == PATH and cookie["expires"] > time.time() for cookie in auth_cookies), "Auth cookies must be persistent and scoped"
            a.close()
            a = browser.new_context(viewport={"width":390,"height":844},storage_state={"cookies":persistent,"origins":[]})
            del state, persistent, auth_cookies
            a.route("**/*",local_route)
            pa = a.new_page()
            pa.set_default_timeout(20000)
            pa.goto(ORIGIN+manifest["start_url"])
            assert_resumed(pa)
            # Older standalone installations can still launch the former root.
            legacy = a.new_page()
            try:
                legacy.add_init_script("""Object.defineProperty(navigator, 'standalone', {value: true});""")
                legacy.goto(ORIGIN+"/",wait_until="commit")
                assert_resumed(legacy)
                # Replacement must not leave the old landing as a back entry.
                # Do not assume browser-specific initial about:blank history size.
                history_session = a.new_cdp_session(legacy)
                try:
                    history = history_session.send("Page.getNavigationHistory")
                    assert all(entry["url"] != ORIGIN+"/" for entry in history["entries"][:history["currentIndex"]])
                finally:
                    history_session.detach()
            finally:
                legacy.close()
            # Signed-in ordinary browser root must redirect before rendering landing.
            hint_name = "acadyra-resume-acadyra-foundation-preview"
            # A framework may serialize a same-origin Location as /app rather
            # than an absolute URL. Require the same temporary HTTP redirect,
            # with no client-side fallback allowed for this assertion.
            assert any(c["name"] == hint_name and c["path"] == "/" and c["httpOnly"] and c["value"] == "1" for c in a.cookies()), "Persistent root resume hint missing"
            response = pa.request.get(ORIGIN+"/",max_redirects=0)
            location = response.headers.get("location","")
            assert response.status == 307, f"Returning root expected HTTP 307, got {response.status}"
            assert location and urllib.parse.urljoin(ORIGIN+"/",location) == ORIGIN+PATH, "Returning root redirect did not target the configured same-origin app entry"
            assert "no-store" in response.headers.get("cache-control",""), "Returning root redirect must not be cached"
            pa.goto(ORIGIN+"/")
            assert_resumed(pa)
            # An old account with only its original scoped session cookies
            # discovers the existing session on its first root visit.
            a.clear_cookies(name=hint_name)
            assert not any(c["name"] == hint_name for c in a.cookies())
            pa.goto(ORIGIN+"/",wait_until="commit")
            assert_resumed(pa)
            assert any(c["name"] == hint_name and c["path"] == "/" and c["httpOnly"] and c["value"] == "1" for c in a.cookies())
            # A hint alone is not authentication; a fresh visitor has no session.
            guest_resume = browser.new_context(viewport={"width":390,"height":844})
            try:
                guest_resume.route("**/*",local_route)
                guest_page = guest_resume.new_page()
                guest_page.goto(ORIGIN+"/")
                expect(guest_page.get_by_role("link",name="Get started",exact=True)).to_be_visible()
                status = guest_page.request.get(ORIGIN+PATH+"/session-status")
                assert status.status == 401 and "no-store" in status.headers.get("cache-control","")
            finally:
                guest_resume.close()
            # Copy only the server-issued non-secret navigation hint, never an
            # auth cookie. Keep HTTP and browser cases isolated: an API request
            # shares its context's cookie jar and must not affect the browser case.
            hint_fixture = [c for c in a.cookies() if c["name"] == hint_name]
            assert len(hint_fixture) == 1 and hint_fixture[0]["value"] == "1"
            assert hint_fixture[0]["path"] == "/" and hint_fixture[0]["httpOnly"]

            def seed_hint(context):
                context.add_cookies(hint_fixture)
                assert len(context.cookies()) == 1 and context.cookies()[0]["name"] == hint_name, "Hint-only fixture must contain no auth cookies"

            def expires_hint(response):
                for header in response.headers_array:
                    if header["name"].lower() != "set-cookie":
                        continue
                    name, *attributes = header["value"].split(";")
                    if name != hint_name + "=":
                        continue
                    attributes = {part.strip().lower() for part in attributes}
                    if {"path=/", "httponly", "max-age=0", "expires=thu, 01 jan 1970 00:00:00 gmt"} <= attributes:
                        return True
                return False

            def assert_hint_removed(context, message):
                # Only report non-secret hint metadata, not any auth cookies.
                remaining = [c for c in context.cookies() if c["name"] == hint_name]
                assert not remaining, message + ": " + repr([
                    {k:c[k] for k in ("domain","path","expires","httpOnly","secure")}
                    for c in remaining
                ])

            hint_http = browser.new_context(viewport={"width":390,"height":844})
            try:
                seed_hint(hint_http)
                response = hint_http.request.get(ORIGIN+"/",max_redirects=0)
                assert response.status == 307, f"Hint-only root expected HTTP 307, got {response.status}"
                assert urllib.parse.urljoin(ORIGIN+"/",response.headers.get("location","")) == ORIGIN+PATH
                assert "no-store" in response.headers.get("cache-control","")
                # Exercise the document response separately from browser
                # navigation. Keep a real HTTP expiry assertion on /app.
                entry = hint_http.request.get(ORIGIN+PATH,max_redirects=0)
                assert entry.status == 200 and "no-store" in entry.headers.get("cache-control","")
                assert expires_hint(entry), "Hint-only app document did not return a cookie expiry"
                assert_hint_removed(hint_http, "App document expiry was not applied")
                # The probe must itself receive a hint, not merely test a jar
                # from which the previous request already removed it.
                seed_hint(hint_http)
                status = hint_http.request.get(ORIGIN+PATH+"/session-status",max_redirects=0)
                assert status.status == 401 and "no-store" in status.headers.get("cache-control","")
                assert not status.body(), "Unauthenticated session probe must not expose data"
                assert expires_hint(status), "Hint-only session probe did not return a cookie expiry"
                assert_hint_removed(hint_http, "Session probe expiry was not applied")
            finally:
                hint_http.close()

            forged_resume = browser.new_context(viewport={"width":390,"height":844})
            try:
                forged_resume.route("**/*",local_route)
                seed_hint(forged_resume)
                forged_page = forged_resume.new_page()
                response = forged_page.goto(ORIGIN+"/")
                expect(forged_page).to_have_url(ORIGIN+PATH)
                expect(forged_page.get_by_role("heading",name="Sign in",exact=True)).to_be_visible()
                expect(forged_page.get_by_role("navigation",name="Student workspace")).to_have_count(0)
                assert response and response.status == 200
                # Give the browser a bounded interval to settle response
                # cookies. Never clear them manually or use the probe to make
                # the document-navigation assertion pass.
                deadline = time.monotonic() + 5
                while any(c["name"] == hint_name for c in forged_resume.cookies()) and time.monotonic() < deadline:
                    forged_page.wait_for_timeout(50)
                assert_hint_removed(forged_resume, "Unauthenticated navigation hint was not cleared by browser navigation (independent HTTP expiry checks passed)")
                status = forged_page.request.get(ORIGIN+PATH+"/session-status")
                assert status.status == 401 and "no-store" in status.headers.get("cache-control","")
                forged_page.goto(ORIGIN+"/")
                expect(forged_page.get_by_role("link",name="Get started",exact=True)).to_be_visible()
            finally:
                forged_resume.close()
            print("Session resume: ordinary root redirect, legacy session migration, installed reopen and hint-only denial passed.",flush=True)
            benchmark_public(pa, ORIGIN, authenticated=True)
            benchmark_navigation(pa, ORIGIN)
            benchmark_constrained_navigation(pa, ORIGIN)
            # A browser-native full reload must preserve the signed-in route and session.
            expect(pa.get_by_role("banner").get_by_role("button", name="Reload page", exact=True)).to_have_count(0)
            pa.reload(wait_until="domcontentloaded")
            expect(pa).to_have_url(ORIGIN + "/app")
            expect(pa).to_have_title("Acadyra")
            expect(pa.get_by_role("heading", name="Welcome, Synthetic Browser A", exact=True)).to_be_visible()
            expect(pa.get_by_role("region", name="Attendance dashboard")).to_be_visible()
            assert pa.evaluate("performance.getEntriesByType('navigation')[0].type === 'reload'")
            print("Acadyra title and native signed-in reload passed.", flush=True)
            expect(pa.get_by_role("navigation",name="Footer navigation")).to_have_count(0)
            dock = pa.get_by_role("navigation",name="Student workspace")
            expect(dock.get_by_role("link",name="Settings",exact=True)).to_have_count(0)
            expect(dock.get_by_role("link",name="Profile",exact=True)).to_have_count(0)
            profile_shortcut = pa.get_by_role("banner").get_by_role("link",name="Profile",exact=True)
            expect(profile_shortcut).to_be_visible()
            expect(profile_shortcut).to_have_text("")
            expect(profile_shortcut.locator("svg")).to_have_count(1)
            expect(profile_shortcut).to_have_css("text-decoration-line","none")
            profile_shortcut.click()
            expect(pa.get_by_role("heading",name="Synthetic Browser A",exact=True)).to_be_visible()
            expect(pa.get_by_role("heading",name="Academic overview",exact=True)).to_be_visible()
            profile_main = pa.get_by_role("main")
            for value in ("B.Tech", "Computer Science and Engineering", "Semester 1", email_a):
                expect(profile_main.get_by_text(value,exact=True)).to_be_visible()
            for absent in ("College", "Admission year", "Not provided", "Default attendance target", "Account preferences"):
                expect(profile_main.get_by_text(absent,exact=True)).to_have_count(0)
            expect(profile_main.get_by_role("link",name="Edit profile",exact=True)).to_be_visible()
            expect(profile_main.get_by_role("link",name="Manage subjects and semester",exact=True)).to_have_count(0)
            expect(profile_main.get_by_role("button",name="Add photo",exact=True)).to_have_count(0)
            check_reflow(pa, "Profile page mobile overflow")
            expect(pa.get_by_role("banner").get_by_role("link",name="Profile",exact=True)).to_have_count(0)
            expect(pa.get_by_role("navigation",name="Student workspace")).not_to_be_visible()
            expect(pa.locator(".account-page-header")).to_have_css("border-bottom-width","0px")
            for role, name in (("button","Back"), ("link","Settings")):
                shortcut = pa.get_by_role("banner").get_by_role(role,name=name,exact=True)
                expect(shortcut).to_be_visible()
                expect(shortcut).to_have_css("border-top-width","0px")
                expect(shortcut).to_have_css("background-color","rgba(0, 0, 0, 0)")
                expect(shortcut).to_have_text("")
                expect(shortcut.locator("svg")).to_have_count(1)
                expect(shortcut).to_have_css("text-decoration-line","none")
                assert shortcut.evaluate("(el) => el.getBoundingClientRect().width >= 44 && el.getBoundingClientRect().height >= 44")
            open_settings(pa)
            expect(pa.get_by_role("heading",name="Settings",exact=True)).to_be_visible()
            expect(pa.get_by_role("main").get_by_role("button",name="Delete account",exact=True)).to_have_count(0)
            # The candidate must remain unavailable even when called directly.
            blocked = pa.request.post(ORIGIN+PATH+"/settings/deletion/authorize", data={"action":"start"}, headers={"Origin":ORIGIN,"Content-Type":"application/json"})
            assert blocked.status == 503, f"Disabled deletion endpoint returned {blocked.status}"
            assert blocked.headers.get("cache-control","").find("no-store") >= 0
            receipt_blocked = pa.request.post(ORIGIN+"/account-deletion-status/check", data="a"*64, headers={"Origin":ORIGIN,"Content-Type":"text/plain"})
            assert receipt_blocked.status == 503, f"Disabled receipt endpoint returned {receipt_blocked.status}"
            assert "no-store" in receipt_blocked.headers.get("cache-control","")
            assert receipt_blocked.json() == {"status":"unknown"}
            expect(pa.get_by_role("main").get_by_text("Synthetic Browser A",exact=True)).to_be_visible()
            expect(pa.get_by_role("main").get_by_text("Version "+json.loads((ROOT/"package.json").read_text())["version"],exact=True)).to_be_visible()
            check_reflow(pa, "Settings page mobile overflow")
            expect(pa.get_by_role("navigation",name="Account information").get_by_role("link",name="Terms of Service",exact=True)).to_have_attribute("href","/terms")
            expect(pa.get_by_role("navigation",name="Account information").get_by_role("link",name="Privacy Policy",exact=True)).to_have_attribute("href","/privacy")
            expect(pa.get_by_role("main").get_by_label("College (optional)")).to_have_count(0)
            target = pa.get_by_label("Default attendance target (%)")
            target.fill("85.25")
            pa.get_by_role("button",name="Save attendance preference").click()
            expect(pa.get_by_role("main").get_by_role("status").filter(has_text="Attendance preference saved")).to_be_visible()
            expect(target).to_have_value("85.25")
            pa.get_by_role("main").get_by_role("link",name="View student profile",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile")
            pa.get_by_role("main").get_by_role("link",name="Edit profile",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile/edit")
            expect(pa.get_by_role("heading",name="Edit profile",exact=True)).to_be_attached()
            expect(pa.get_by_role("main").get_by_text("Computer Science and Engineering",exact=True)).to_be_visible()
            expect(pa.get_by_role("main").get_by_text("B.Tech",exact=True)).to_be_visible()
            expect(pa.get_by_role("main").get_by_text(email_a,exact=True)).to_be_visible()
            expect(pa.get_by_role("navigation",name="Student workspace")).not_to_be_visible()
            pa.set_viewport_size({"width":1280,"height":900})
            expect(pa.get_by_role("navigation",name="Student workspace")).to_be_visible()
            check_reflow(pa, "Edit Profile desktop overflow")
            pa.set_viewport_size({"width":390,"height":844})
            check_reflow(pa, "Edit Profile mobile overflow")
            pa.get_by_role("main").get_by_label("College (optional)").fill("Synthetic College")
            pa.once("dialog", lambda dialog: dialog.dismiss())
            pa.get_by_role("banner").get_by_role("button",name="Back",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile/edit")
            expect(pa.get_by_role("main").get_by_label("College (optional)")).to_have_value("Synthetic College")
            # A rejected save preserves the draft; a confirmed discard must
            # restore persisted values even if React retains the old route.
            pa.get_by_role("main").get_by_label("Full name",exact=True).fill("   ")
            pa.get_by_role("main").get_by_role("button",name="Save changes",exact=True).click()
            expect(pa.get_by_role("main").locator(".edit-details-form").get_by_role("alert")).to_contain_text("Check your personal details")
            expect(pa.get_by_role("main").get_by_label("College (optional)")).to_have_value("Synthetic College")
            pa.once("dialog", lambda dialog: dialog.accept())
            pa.get_by_role("banner").get_by_role("button",name="Back",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile")
            pa.get_by_role("main").get_by_role("link",name="Edit profile",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile/edit")
            expect(pa.get_by_role("main").get_by_label("Full name",exact=True)).to_have_value("Synthetic Browser A")
            expect(pa.get_by_role("main").get_by_label("College (optional)")).to_have_value("")
            expect(pa.get_by_role("main").locator(".edit-details-form").get_by_role("alert")).to_have_count(0)
            expect(pa.get_by_role("main").get_by_role("button",name="Save changes",exact=True)).to_be_disabled()
            pa.get_by_role("main").get_by_label("College (optional)").fill("Synthetic College")
            print("PSE-05 retained editor: error preserves draft, cancelled navigation preserves draft, confirmed discard resets persisted values.", flush=True)
            def save_profile():
                with pa.expect_request(lambda request: request.method=="POST" and
                                       urllib.parse.urlparse(request.url).path=="/app/profile/edit",
                                       timeout=20000):
                    pa.get_by_role("button",name="Save changes",exact=True).click()
                expect(pa).to_have_url(ORIGIN+PATH+"/profile")
                expect(pa.get_by_role("main").get_by_text("Synthetic College",exact=True)).to_be_visible()

            def reload_profile():
                pa.reload()
                expect(pa.get_by_role("main").get_by_text("Synthetic College",exact=True)).to_be_visible()

            measure_operation("mobile-profile-save", save_profile)
            measure_operation("mobile-profile-reload", reload_profile)
            open_settings(pa)
            expect(pa.get_by_label("Default attendance target (%)")).to_have_value("85.25")
            pa.get_by_label("Default attendance target (%)").fill("75")
            pa.get_by_role("button",name="Save attendance preference").click()
            expect(pa.get_by_role("main").get_by_role("status").filter(has_text="Attendance preference saved")).to_be_visible()
            leave_account_for_home(pa)
            overview = pa.get_by_role("region",name="Attendance dashboard")
            expect(overview).not_to_contain_text("Overall attendance")
            expect(pa.get_by_role("region",name="Active academic subjects")).to_contain_text("Not started")
            expect(overview).to_contain_text("7 without counted attendance")
            expect(pa.get_by_role("navigation",name="Student workspace").locator('[aria-current="page"]')).to_have_text("Home")
            # Cached routes can retain hidden DOM; assert the accessible current-page UI.
            expect(pa.get_by_role("banner").get_by_label("Appearance",exact=True)).to_have_count(0)
            expect(pa.get_by_role("group",name="Appearance",exact=True)).to_have_count(0)
            open_settings(pa)
            expect(pa.get_by_role("heading",name="Settings",exact=True)).to_be_visible()
            appearance = pa.get_by_role("group",name="Appearance",exact=True)
            expect(appearance).to_be_visible()
            pa.emulate_media(color_scheme="light")
            appearance.get_by_text("System",exact=True).click()
            expect(appearance.get_by_role("radio",name="System",exact=True)).to_be_checked()
            expect(pa.locator("html")).to_have_attribute("data-theme","light")
            pa.emulate_media(color_scheme="dark")
            expect(pa.locator("html")).to_have_attribute("data-theme","dark")
            appearance.get_by_text("Dark",exact=True).click()
            expect(pa.locator("html")).to_have_attribute("data-theme","dark")
            pa.reload()
            expect(appearance.get_by_role("radio",name="Dark",exact=True)).to_be_checked()
            expect(pa.locator("html")).to_have_attribute("data-theme","dark")
            leave_account_for_home(pa)
            expect(pa.get_by_role("region",name="Attendance dashboard")).to_be_visible()
            expect(pa.get_by_role("group",name="Appearance",exact=True)).to_have_count(0)
            expect(pa.locator("html")).to_have_attribute("data-theme","dark")
            assert pa.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Dashboard mobile dark theme overflow"
            # UI-03: verify the real authenticated server-rendered dashboard
            # with synthetic records at all required responsive breakpoints.
            for width in (320, 360, 375, 390, 430, 768, 1024, 1440):
                pa.set_viewport_size({"width":width,"height":844})
                expect(pa.get_by_role("region",name="Attendance dashboard")).to_be_visible()
                expect(pa.get_by_role("region",name="Today's marking progress")).to_be_visible()
                expect(pa.get_by_role("navigation",name="Student workspace")).to_be_visible()
                assert pa.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), (
                    "UI-03 dashboard horizontal overflow at "+str(width)+"px"
                )
            pa.set_viewport_size({"width":390,"height":844})
            open_settings(pa)
            expect(pa).to_have_url(ORIGIN+PATH+"/settings")
            expect(pa.get_by_role("heading",name="Settings",exact=True)).to_be_visible()
            # Verify clean browser history traversal, distinct from the app Back button.
            pa.go_back()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile")
            expect(pa.get_by_role("main").get_by_role("link",name="Edit profile",exact=True)).to_be_visible()
            pa.go_forward()
            expect(pa).to_have_url(ORIGIN+PATH+"/settings")
            expect(appearance).to_be_visible()
            # A real keyboard radio interaction must update selection and theme.
            appearance.get_by_role("radio",name="Dark",exact=True).focus()
            appearance.get_by_role("radio",name="Dark",exact=True).press("ArrowLeft")
            expect(appearance.get_by_role("radio",name="Light",exact=True)).to_be_checked()
            expect(pa.locator("html")).to_have_attribute("data-theme","light")
            def check_appearance_contrast():
                # Native computed colors: test normal text, selected border and
                # unselected control boundary in both approved color schemes.
                result = appearance.evaluate("""group => {
                    function luminance(color) {
                        const rgb = color.match(/[\\d.]+/g).slice(0,3).map(v => Number(v)/255);
                        return rgb.map(v => v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)
                            .reduce((sum,v,i)=>sum+v*[0.2126,0.7152,0.0722][i],0);
                    }
                    function contrast(a,b) {
                        const x=luminance(a), y=luminance(b);
                        return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
                    }
                    return [...group.querySelectorAll('label span')].map(span=>{
                        const css=getComputedStyle(span);
                        return {text:contrast(css.color,css.backgroundColor),edge:contrast(css.borderTopColor,css.backgroundColor),
                                selected:span.previousElementSibling.checked,underline:css.textDecorationLine.includes('underline'),accent:css.color===css.borderTopColor};
                    });
                }""")
                assert len(result)==3 and sum(x["selected"] for x in result)==1
                assert all(x["text"]>=4.5 and x["edge"]>=3 for x in result), result
                assert all(not x["underline"] and x["accent"] for x in result if x["selected"]), result
            check_appearance_contrast()
            check_reflow(pa, "Settings light theme")
            appearance.get_by_text("Dark",exact=True).click()
            expect(pa.locator("html")).to_have_attribute("data-theme","dark")
            check_appearance_contrast()
            check_reflow(pa, "Settings dark theme")
            # Simulate storage denied/quota failure without changing browser
            # security configuration or storing any sensitive state.
            pa.evaluate("""() => {
                const original=Storage.prototype.setItem;
                window.__restoreThemeStorage=()=>{Storage.prototype.setItem=original;delete window.__restoreThemeStorage;};
                Storage.prototype.setItem=function(key,value){
                    if(key==='acadyra-theme')throw new DOMException('Synthetic blocked storage','QuotaExceededError');
                    return original.call(this,key,value);
                };
            }""")
            try:
                appearance.get_by_text("Light",exact=True).click()
                expect(appearance.get_by_role("radio",name="Light",exact=True)).to_be_checked()
                expect(pa.locator("html")).to_have_attribute("data-theme","light")
                pa.emulate_media(color_scheme="dark")
                expect(pa.locator("html")).to_have_attribute("data-theme","light")
            finally:
                pa.evaluate("window.__restoreThemeStorage()")
            appearance.get_by_text("Dark",exact=True).click()
            expect(pa.locator("html")).to_have_attribute("data-theme","dark")
            appearance.get_by_text("Light",exact=True).click()
            expect(appearance.get_by_role("radio",name="Light",exact=True)).to_be_checked()
            expect(pa.locator("html")).to_have_attribute("data-theme","light")
            assert pa.evaluate("localStorage.getItem('acadyra-theme')") == "light"
            print("PSE-05 final account checks: browser Back/Forward, keyboard theme, light/dark contrast, reflow and blocked-storage fallback passed.", flush=True)
            leave_account_for_home(pa)
            # The theme is already light before navigation completes. Wait for
            # the actual destination and visible content before reloading.
            expect(pa).to_have_url(ORIGIN+PATH)
            expect(pa.get_by_role("heading",name="Welcome, Synthetic Browser A")).to_be_visible()
            expect(pa.get_by_role("group",name="Appearance",exact=True)).to_have_count(0)
            expect(pa.locator("html")).to_have_attribute("data-theme","light")

            pa.reload()
            expect(pa).to_have_url(ORIGIN+PATH)
            expect(pa.get_by_role("heading",name="Welcome, Synthetic Browser A")).to_be_visible()
            expect(pa.locator("html")).to_have_attribute("data-theme","light")
            cookies = [x for x in a.cookies(ORIGIN+PATH) if x["name"].startswith("acadyra-foundation-preview") and "code-verifier" not in x["name"]]
            assert cookies and all(x["httpOnly"] and x["path"] == PATH for x in cookies)
            assert pa.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Mobile horizontal overflow"
            check_reflow(pa, "Mobile horizontal overflow")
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
            pb.get_by_role("banner").get_by_role("link",name="Profile",exact=True).click()
            expect(pb.get_by_role("heading",name="Synthetic Browser B",exact=True)).to_be_visible()
            expect(pb.get_by_text("Synthetic Browser A",exact=False)).to_have_count(0)
            # AVT-02: use actual browser session cookies and the local app API.
            # Generate a tiny valid non-personal RGB PNG with the standard library.
            import struct
            import zlib
            def avatar_png(rgb):
                def chunk(kind, data):
                    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)
                return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 2, 2, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress((b"\0" + bytes(rgb)*2)*2)) + chunk(b"IEND", b"")
            avatar_url = ORIGIN+PATH+"/profile/avatar"
            avatar_headers = {"Origin": ORIGIN, "Content-Type": "image/png"}
            guest = playwright.request.new_context()
            try:
                assert guest.get(avatar_url).status == 401
            finally:
                guest.dispose()
            assert pa.request.get(avatar_url).status == 404
            assert pb.request.get(avatar_url).status == 404
            assert pa.request.post(avatar_url, data=avatar_png((120,40,180)), headers=avatar_headers).status == 204
            first = pa.request.get(avatar_url)
            assert first.status == 200 and first.headers["content-type"] == "image/jpeg"
            assert "no-store" in first.headers["cache-control"]
            first_bytes = first.body()
            assert first_bytes.startswith(b"\xff\xd8") and len(first_bytes) <= 262144
            assert pb.request.get(avatar_url).status == 404
            assert pa.request.post(avatar_url, data=b"invalid", headers=avatar_headers).status == 415
            assert pa.request.delete(avatar_url, headers={"Origin":"https://foreign.invalid"}).status == 403
            assert pa.request.get(avatar_url).status == 200
            assert pb.request.post(avatar_url, data=avatar_png((20,160,80)), headers=avatar_headers).status == 204
            assert pb.request.get(avatar_url).body() != first_bytes
            assert pa.request.post(avatar_url, data=avatar_png((220,100,30)), headers=avatar_headers).status == 204
            assert pa.request.get(avatar_url).body() != first_bytes
            assert pa.request.delete(avatar_url, headers={"Origin":ORIGIN}).status == 204
            assert pa.request.get(avatar_url).status == 404 and pb.request.get(avatar_url).status == 200
            assert pb.request.delete(avatar_url, headers={"Origin":ORIGIN}).status == 204
            assert pb.request.get(avatar_url).status == 404
            print("AVT-02 avatar endpoint: real sessions, owner CRUD, isolation, origin checks and private JPEG passed.", flush=True)
            # AVT-03: real photo editor, no direct API mutation for UI steps.
            pa.goto(ORIGIN+PATH+"/profile")
            expect(pa.get_by_role("button",name="Add photo",exact=True)).to_have_count(0)
            pa.get_by_role("link",name="Edit profile",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile/edit")
            pb.get_by_role("link",name="Edit profile",exact=True).click()
            expect(pb).to_have_url(ORIGIN+PATH+"/profile/edit")
            editor_a = pa.get_by_role("main").get_by_role("group",name="Profile photo",exact=True)
            editor_b = pb.get_by_role("main").get_by_role("group",name="Profile photo",exact=True)
            add_a = editor_a.get_by_role("button", name="Add photo", exact=True)
            add_b = editor_b.get_by_role("button", name="Add photo", exact=True)
            expect(add_a).to_be_enabled()
            expect(add_b).to_be_enabled()
            expect(editor_a.get_by_test_id("profile-initial")).to_be_visible()
            picker = editor_a.get_by_label("Choose profile photo")
            picker.set_input_files({"name":"bad.svg","mimeType":"image/svg+xml","buffer":b"<svg/>"})
            expect(editor_a.get_by_role("alert")).to_contain_text("Choose a JPEG, PNG or WebP image")
            picker.set_input_files({"name":"synthetic.png","mimeType":"image/png","buffer":avatar_png((120,40,180))})
            expect(editor_a.get_by_role("img",name="New photo preview")).to_be_visible()
            assert pa.request.get(avatar_url).status == 404, "Preview must not upload"
            check_reflow(pa, "Photo preview mobile overflow")
            editor_a.get_by_role("button",name="Cancel preview",exact=True).click()
            expect(editor_a.get_by_role("img",name="New photo preview")).to_have_count(0)
            assert pa.request.get(avatar_url).status == 404
            picker.set_input_files({"name":"synthetic.png","mimeType":"image/png","buffer":avatar_png((120,40,180))})
            editor_a.get_by_role("button",name="Save photo",exact=True).click()
            expect(editor_a.get_by_role("status")).to_have_text("Photo saved.")
            expect(editor_a.get_by_role("img",name="Profile photo",exact=True)).to_be_visible()
            assert editor_a.get_by_role("img",name="Profile photo",exact=True).get_attribute("src").startswith("data:image/jpeg;base64,")
            stored = pa.request.get(avatar_url)
            assert stored.status == 200
            stored_bytes = stored.body()
            assert pb.request.get(avatar_url).status == 404
            expect(add_b).to_be_enabled()
            pa.reload()
            expect(editor_a.get_by_role("img",name="Profile photo",exact=True)).to_be_visible()
            expect(editor_a.get_by_role("button",name="Change photo",exact=True)).to_be_enabled()
            picker.set_input_files({"name":"replacement.png","mimeType":"image/png","buffer":avatar_png((20,160,80))})
            editor_a.get_by_role("button",name="Save photo",exact=True).click()
            expect(editor_a.get_by_role("status")).to_have_text("Photo saved.")
            assert pa.request.get(avatar_url).body() != stored_bytes
            editor_a.get_by_role("button",name="Remove photo",exact=True).click()
            editor_a.get_by_role("button",name="Cancel removal",exact=True).click()
            assert pa.request.get(avatar_url).status == 200
            editor_a.get_by_role("button",name="Remove photo",exact=True).click()
            editor_a.get_by_role("button",name="Confirm removal",exact=True).click()
            expect(editor_a.get_by_role("status")).to_have_text("Photo removed.")
            expect(editor_a.get_by_test_id("profile-initial")).to_be_visible()
            assert pa.request.get(avatar_url).status == 404 and pb.request.get(avatar_url).status == 404
            print("AVT-03 profile editor passed: preview/cancel, save, reload, replace, confirmed removal, reflow and isolation.", flush=True)
            # AVT-04: real synthetic editor operations, no personal data in timings.
            started = time.perf_counter()
            picker.set_input_files({"name":"audit.png","mimeType":"image/png","buffer":avatar_png((80,90,200))})
            expect(editor_a.get_by_role("img",name="New photo preview")).to_be_visible()
            expect(editor_a.get_by_role("button",name="Save photo",exact=True)).to_be_focused()
            preview_ms = round((time.perf_counter()-started)*1000)
            pa.once("dialog", lambda dialog: dialog.accept())
            pa.get_by_role("banner").get_by_role("button",name="Back",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile")
            pa.get_by_role("link",name="Edit profile",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile/edit")
            expect(add_a).to_be_enabled()
            expect(editor_a.get_by_role("img",name="New photo preview")).not_to_be_visible()
            assert pa.request.get(avatar_url).status == 404
            picker.set_input_files({"name":"audit.png","mimeType":"image/png","buffer":avatar_png((80,90,200))})
            started = time.perf_counter()
            editor_a.get_by_role("button",name="Save photo",exact=True).click()
            expect(editor_a.get_by_role("status")).to_have_text("Photo saved.")
            save_ms = round((time.perf_counter()-started)*1000)
            # An unavailable GET must not be treated as a missing photo.
            pa.route(avatar_url, lambda route: route.fulfill(status=503,content_type="application/json",body='{"error":"unavailable"}'))
            try:
                pa.reload()
                expect(editor_a.get_by_role("alert")).to_contain_text("Photo unavailable")
                expect(editor_a.get_by_role("button",name="Add photo",exact=True)).to_have_count(0)
            finally:
                pa.unroute(avatar_url)
            started = time.perf_counter()
            editor_a.get_by_role("button",name="Retry photo",exact=True).click()
            expect(editor_a.get_by_role("img",name="Profile photo",exact=True)).to_be_visible()
            retry_ms = round((time.perf_counter()-started)*1000)
            # Read-only views must recover from a transient photo outage without
            # exposing mutation controls, and keep their route-specific sizing.
            def photo_face_size(page, rem):
                face = page.get_by_role("main").locator(".profile-photo-face")
                expect(face).to_be_visible()
                assert face.evaluate("(el, rem) => Math.abs(el.getBoundingClientRect().width - rem * parseFloat(getComputedStyle(document.documentElement).fontSize)) < 1", rem)
            photo_face_size(pa, 6)
            pa.route(avatar_url, lambda route: route.fulfill(status=503,content_type="application/json",body='{"error":"unavailable"}'))
            try:
                pa.get_by_role("banner").get_by_role("button",name="Back",exact=True).click()
                expect(pa).to_have_url(ORIGIN+PATH+"/profile")
                readonly = pa.get_by_role("main").get_by_role("group",name="Profile photo",exact=True)
                expect(readonly.get_by_role("alert")).to_contain_text("Photo unavailable")
                expect(readonly.get_by_role("button",name="Retry photo",exact=True)).to_be_visible()
                expect(readonly.get_by_role("button",name="Change photo",exact=True)).to_have_count(0)
                photo_face_size(pa, 7)
                check_reflow(pa, "Read-only profile outage")
            finally:
                pa.unroute(avatar_url)
            readonly.get_by_role("button",name="Retry photo",exact=True).click()
            expect(readonly.get_by_role("img",name="Profile photo",exact=True)).to_be_visible()
            pa.route(avatar_url, lambda route: route.fulfill(status=503,content_type="application/json",body='{"error":"unavailable"}'))
            try:
                open_settings(pa)
                expect(readonly.get_by_role("alert")).to_contain_text("Photo unavailable")
                expect(readonly.get_by_role("button",name="Retry photo",exact=True)).to_be_visible()
                expect(pa.get_by_role("main").get_by_role("link",name="View student profile")).to_be_visible()
                photo_face_size(pa, 3.5)
                check_reflow(pa, "Read-only settings outage")
            finally:
                pa.unroute(avatar_url)
            readonly.get_by_role("button",name="Retry photo",exact=True).click()
            expect(readonly.get_by_role("img",name="Profile photo",exact=True)).to_be_visible()
            expect(readonly.get_by_role("button",name="Remove photo",exact=True)).to_have_count(0)
            pa.get_by_role("main").get_by_role("link",name="View student profile",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile")
            expect(readonly.get_by_role("img",name="Profile photo",exact=True)).to_be_visible()
            photo_face_size(pa, 7)
            pa.get_by_role("main").get_by_role("link",name="Edit profile",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile/edit")
            expect(editor_a.get_by_role("img",name="Profile photo",exact=True)).to_be_visible()
            photo_face_size(pa, 6)
            print("PSE-05 account photo: read-only recovery, persisted photo across all three routes and stable mobile sizing.", flush=True)
            # The same confirmed private photo must appear in the existing top-right shortcut.
            full_photo_src = editor_a.get_by_role("img",name="Profile photo",exact=True).get_attribute("src")
            thumbnail = pa.request.get(avatar_url+"?size=shortcut")
            assert thumbnail.status == 200
            assert "no-store" in thumbnail.headers["cache-control"]
            full_bytes = base64.b64decode(full_photo_src.split(",",1)[1])
            thumbnail_bytes = thumbnail.body()
            assert len(thumbnail_bytes) < len(full_bytes), "Shortcut rendition must reduce this fixture's payload"
            saved_photo_src = "data:image/jpeg;base64," + base64.b64encode(thumbnail_bytes).decode("ascii")
            print("NAV_BENCHMARK " + json.dumps({"operation":"profile-shortcut-payload","full_bytes":len(full_bytes),"shortcut_bytes":len(thumbnail_bytes)}), flush=True)
            pa.goto(ORIGIN+PATH)
            shortcut = pa.get_by_role("banner").get_by_role("link",name="Profile",exact=True)
            ring = shortcut.locator("[data-profile-shortcut-photo]")
            expect(ring).to_be_visible()
            expect(ring.locator("img")).to_have_attribute("src", saved_photo_src)
            expect(ring.locator("img")).to_have_js_property("naturalWidth",112)
            expect(ring.locator("img")).to_have_js_property("naturalHeight",112)
            expect(shortcut).to_have_text("")
            expect(shortcut).to_have_css("text-decoration-line","none")
            expect(ring).to_have_css("border-top-left-radius","50%")
            # The neutral and selected face use the same fixed geometry.
            def shortcut_size(link):
                frame = link.locator("[data-profile-shortcut-frame]")
                expect(frame).to_be_visible()
                expect(frame).to_have_css("width","34px")
                expect(frame).to_have_css("height","34px")
                expect(frame.locator("img, svg")).to_have_css("width","28px")
                expect(frame.locator("img, svg")).to_have_css("height","28px")
                box = link.bounding_box()
                assert box and box["width"] >= 44 and box["height"] >= 44
            shortcut_size(shortcut)
            shortcut.focus()
            shortcut.press("Tab")
            pa.keyboard.press("Shift+Tab")
            expect(shortcut).to_be_focused()
            shortcut_size(shortcut)
            # The two browser contexts intentionally use different themes.
            # Verify the approved violet independently in each, not A's ink in B.
            def shortcut_selected_color(page, link, theme):
                expect(page.locator("html")).to_have_attribute("data-theme", theme)
                ink = {"light": "rgb(109, 40, 217)", "dark": "rgb(167, 139, 250)"}[theme]
                expect(page.get_by_role("navigation",name="Student workspace").locator('[aria-current="page"]')).to_have_css("color", ink)
                expect(link.locator("[data-profile-shortcut-frame]")).to_have_css("border-top-color", ink)
            shortcut_selected_color(pa, shortcut, "light")
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Timetable",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/timetable")
            expect(ring.locator("img")).to_have_attribute("src", saved_photo_src)
            # Separate student has no photo, so only the original glyph may appear.
            pb.goto(ORIGIN+PATH)
            other_shortcut = pb.get_by_role("banner").get_by_role("link",name="Profile",exact=True)
            expect(other_shortcut.locator("[data-profile-shortcut-default]")).to_be_visible()
            expect(other_shortcut.locator("img")).to_have_count(0)
            shortcut_size(other_shortcut)
            other_shortcut.focus()
            other_shortcut.press("Tab")
            pb.keyboard.press("Shift+Tab")
            expect(other_shortcut).to_be_focused()
            shortcut_selected_color(pb, other_shortcut, "dark")
            shortcut_size(other_shortcut)
            shortcut.click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile")
            expect(pa.get_by_role("banner").get_by_role("link",name="Settings",exact=True).locator("svg")).to_be_visible()
            pa.get_by_role("main").get_by_role("link",name="Edit profile",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile/edit")
            expect(editor_a.get_by_role("img",name="Profile photo",exact=True)).to_be_visible()
            print("Profile shortcut: circular owner photo, violet focus ring, navigation persistence and other-student fallback passed.", flush=True)
            wrong_owner = {"X-Acadyra-Avatar-Owner":"00000000-0000-4000-8000-000000000000","Origin":ORIGIN}
            assert pa.request.get(avatar_url,headers=wrong_owner).status == 409
            assert pa.request.get(avatar_url+"?size=shortcut",headers=wrong_owner).status == 409
            assert pb.request.get(avatar_url+"?size=shortcut").status == 404
            assert pa.request.delete(avatar_url,headers=wrong_owner).status == 409
            assert pb.request.get(avatar_url).status == 404
            started = time.perf_counter()
            editor_a.get_by_role("button",name="Remove photo",exact=True).click()
            expect(editor_a.get_by_role("button",name="Confirm removal",exact=True)).to_be_focused()
            editor_a.get_by_role("button",name="Confirm removal",exact=True).click()
            expect(editor_a.get_by_role("status")).to_have_text("Photo removed.")
            remove_ms = round((time.perf_counter()-started)*1000)
            expect(add_a).to_be_focused()
            pa.get_by_role("banner").get_by_role("button",name="Back",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/profile")
            pa.get_by_role("banner").get_by_role("button",name="Back",exact=True).click()
            expect(pa).to_have_url(ORIGIN+PATH+"/timetable")
            expect(shortcut.locator("[data-profile-shortcut-default]")).to_be_visible()
            expect(shortcut.locator("img")).to_have_count(0)
            shortcut_size(shortcut)
            print(f"AVT-04 editor audit passed: preview={preview_ms}ms save={save_ms}ms retry={retry_ms}ms remove={remove_ms}ms; route reset, keyboard focus, stale-owner rejection and outage recovery.", flush=True)
            pb.goto(ORIGIN+PATH+"/subjects")
            expect(pb.get_by_role("heading",name="My subjects — S1")).to_be_visible()
            expect(pb.get_by_role("heading",level=2).filter(has_text="GXCYT122")).to_have_count(1)
            expect(pb.get_by_role("heading",level=2).filter(has_text="GAPHT121")).to_have_count(0)
            pa.goto(ORIGIN+PATH+"/subjects")
            expect(pa.get_by_role("heading",name="My subjects — S1")).to_be_visible()
            expect(pa.get_by_role("heading",level=2).filter(has_text="GAPHT121")).to_have_count(1)
            expect(pa.get_by_role("heading",level=2).filter(has_text="GXCYT122")).to_have_count(0)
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
            pa.goto(ORIGIN+PATH+"/subjects")
            expect(pa.get_by_role("heading",name="My subjects — S1")).to_be_visible()
            expect(pa.get_by_role("heading",level=2).filter(has_text="GAPHT121")).to_have_count(1)
            # FR-08: exercise the real subject management forms after auth recovery.
            pa.goto(ORIGIN+PATH)
            expect(pa.get_by_role("heading",name="Welcome, Synthetic Browser A")).to_be_visible()
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Subjects",exact=True).click()
            expect(pa.get_by_role("heading",name="My subjects — S1")).to_be_visible()
            assert pa.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Subject page mobile overflow"
            check_reflow(pa, "Subject page mobile overflow")
            expect(pa.get_by_label("Subject name",exact=True)).not_to_be_visible()
            pa.get_by_role("link",name="Add personal subject",exact=True).click()
            pa.get_by_label("Subject name",exact=True).fill("Synthetic Personal Lab")
            pa.get_by_label("Optional subject code").fill("PRIVATE-LAB")
            pa.get_by_label("Subject type",exact=True).select_option("practical")
            pa.get_by_role("button",name="Add custom subject").click()
            expect(pa.get_by_role("main").get_by_role("status")).to_contain_text("Custom subject added")
            lab = pa.get_by_role("article",name="Synthetic Personal Lab",exact=True)
            expect(lab.get_by_label("Attendance target (%)")).not_to_be_visible()
            lab.get_by_role("link",name="Open details for Synthetic Personal Lab",exact=True).click()
            lab.get_by_text("Edit preferences",exact=True).click()
            lab.get_by_label("Attendance target (%)").fill("85")
            lab.get_by_label("Counting method").select_option("per_session")
            lab.get_by_role("button",name="Save preferences").click()
            expect(pa.get_by_role("main").get_by_role("status")).to_contain_text("preferences saved")
            pa.reload()
            lab.get_by_role("link",name="Open details for Synthetic Personal Lab",exact=True).click()
            lab.get_by_text("Edit preferences",exact=True).click()
            expect(lab.get_by_label("Attendance target (%)")).to_have_value("85")
            expect(lab.get_by_label("Counting method")).to_have_value("per_session")
            pa.locator(".subject-back-link").click()
            pa.get_by_role("link",name="Add personal subject",exact=True).click()
            pa.get_by_label("Subject name",exact=True).fill("synthetic personal lab")
            pa.get_by_role("button",name="Add custom subject").click()
            expect(pa.get_by_role("main").get_by_role("alert")).to_contain_text("save could not be confirmed")
            expect(lab).to_have_count(1)
            physics = pa.get_by_role("article",name=re.compile("Physics for Information Science",re.I))
            physics.get_by_role("link",name=re.compile("Open details for Physics for Information Science",re.I)).click()
            physics.get_by_text("Correct subject choice",exact=True).click()
            replacement = physics.get_by_label("Replacement subject")
            replacement.select_option(value=replacement.locator("option").filter(has_text="GXCYT122").get_attribute("value"))
            physics.get_by_role("checkbox").check()
            physics.get_by_role("button",name="Replace subject").click()
            expect(pa.get_by_role("main").get_by_role("status")).to_contain_text("Choice replaced")
            expect(pa.get_by_role("article",name=re.compile("Chemistry for Information Science",re.I))).to_be_visible()
            expect(pa.get_by_role("article",name=re.compile("Physics for Information Science",re.I))).to_have_count(0)
            expect(pa.get_by_role("heading",name="Archived subjects")).to_be_visible()
            # FR-09: exercise real schedule forms while student A still owns the S1 lab.
            from datetime import datetime, timedelta
            from zoneinfo import ZoneInfo
            today = datetime.now(ZoneInfo("Asia/Kolkata")).date()
            sunday = (today + timedelta(days=(6-today.weekday()) % 7 + 7)).isoformat()
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Timetable",exact=True).click()
            expect(pa.get_by_role("heading",name="My timetable — S1")).to_be_visible()
            # Use a real document navigation to verify its HTTP policy, then
            # deliberately send a native form POST (no React/fetch interception).
            document = pa.reload()
            assert document and document.headers.get("referrer-policy") == "same-origin", "Incorrect timetable document policy"
            expect(pa.get_by_role("heading",name="My timetable — S1")).to_be_visible()
            probe = ORIGIN+PATH+"/timetable?origin-probe=1"
            # Intercept ONLY this synthetic request. Never submit it to the app.
            pa.route(probe, lambda route: route.fulfill(status=204,body=""))
            try:
                with pa.expect_request(lambda req: req.url==probe and req.method=="POST") as observed:
                    pa.evaluate("""url => {
                        const frame = document.createElement('iframe');
                        frame.name = 'native-origin-probe';
                        frame.hidden = true;
                        document.body.append(frame);
                        const form = document.createElement('form');
                        form.method = 'POST';
                        form.action = url;
                        form.target = frame.name;
                        document.body.append(form);
                        HTMLFormElement.prototype.submit.call(form);
                        form.remove();
                    }""",probe)
                assert observed.value.header_value("origin") == ORIGIN, "Native same-origin form sent an invalid Origin"
                print("Browser native form POST preserved same-origin Origin; callback remains no-referrer.",flush=True)
            finally:
                pa.unroute(probe)
                pa.evaluate("document.querySelector('iframe[name=native-origin-probe]')?.remove()")
            # Diagnostic metadata only: never log a body, cookie, token or URL.
            def timetable_post(request):
                if request.method=="POST" and request.url.startswith(ORIGIN+PATH+"/timetable"):
                    origin=request.header_value("origin")
                    category="same-origin" if origin==ORIGIN else "null" if origin=="null" else "missing" if origin is None else "other"
                    print("Timetable POST origin: "+category,flush=True)
            pa.on("request",timetable_post)
            expect(pa.get_by_label("Weekly day",exact=True)).not_to_be_visible()
            expect(pa.get_by_label("Period 2 start",exact=True)).not_to_be_visible()
            pa.get_by_role("button",name="Edit Timetable",exact=True).click()
            editor = pa.get_by_role("region",name="Weekly timetable editor")
            sunday_card = editor.get_by_role("region",name="Sunday",exact=True)
            def timetable_notice(message):
                expect(pa.get_by_role("main").get_by_role("status").filter(has_text=message)).to_be_visible()
            def choose_subject(control,code):
                locator = pa.get_by_label(control,exact=True)
                option = locator.locator("option").filter(has_text=code)
                locator.select_option(value=option.get_attribute("value"))
            pa.get_by_label("Weekly day",exact=True).select_option("7")
            choose_subject("Weekly subject","PRIVATE-LAB")
            pa.get_by_label("Weekly start period",exact=True).select_option("2")
            pa.get_by_label("Weekly end period",exact=True).select_option("4")
            pa.get_by_role("button",name="Add class to draft").click()
            expect(sunday_card).to_contain_text("P2–P4")
            choose_subject("Weekly subject","GXCYT122")
            expect(editor.get_by_role("alert")).to_contain_text("overlaps")
            expect(pa.get_by_role("button",name="Add class to draft")).to_be_disabled()
            pa.get_by_role("button",name="Save weekly timetable").click()
            timetable_notice("Weekly timetable saved.")
            pa.reload()
            pa.get_by_role("button",name="Edit Timetable",exact=True).click()
            expect(sunday_card).to_contain_text("Synthetic Personal Lab")
            sunday_card.get_by_role("button",name="Edit class").click()
            pa.get_by_label("Weekly end period",exact=True).select_option("5")
            pa.get_by_role("button",name="Apply class edit").click()
            expect(sunday_card).to_contain_text("P2–P5")
            pa.get_by_role("button",name="Discard draft").click()
            expect(sunday_card).to_contain_text("P2–P4")
            pa.get_by_role("button",name="Period timings",exact=True).click()
            pa.get_by_label("Period 2 start",exact=True).fill("09:00")
            pa.get_by_label("Period 2 end",exact=True).fill("10:00")
            pa.get_by_label("Period 4 start",exact=True).fill("11:00")
            pa.get_by_label("Period 4 end",exact=True).fill("12:00")
            def save_period_timings():
                pa.get_by_role("button",name="Save period timings").click()
                timetable_notice("Period timings saved.")
            measure_operation("mobile-save-period-timings", save_period_timings)
            pa.get_by_role("button",name="Overview",exact=True).click()
            pa.get_by_label("Schedule date",exact=True).fill(sunday)
            daily = pa.get_by_role("list",name="Effective daily classes")
            date_documents = []
            def record_date_document(request):
                if request.resource_type == "document":
                    date_documents.append(True)
            def switch_timetable_date():
                pa.get_by_role("button",name="View date").click()
                expect(pa).to_have_url(ORIGIN+PATH+"/timetable?date="+sunday)
                expect(daily).to_contain_text("Synthetic Personal Lab")
                expect(daily).to_contain_text("09:00–12:00")
            pa.on("request", record_date_document)
            try:
                measure_operation("mobile-timetable-date-switch", switch_timetable_date)
            finally:
                pa.remove_listener("request", record_date_document)
            assert not date_documents, "Timetable date navigation performed a full document reload"
            pa.get_by_role("button",name="Cancel scheduled class",exact=True).click()
            timetable_notice("Schedule exception saved.")
            expect(pa.get_by_role("list",name="Cancelled classes")).to_contain_text("Synthetic Personal Lab")
            choose_subject("Extra subject","GXCYT122")
            pa.get_by_label("Extra start period",exact=True).select_option("2")
            pa.get_by_label("Extra end period",exact=True).select_option("3")
            def save_extra_class():
                pa.get_by_role("button",name="Save extra class").click()
                timetable_notice("Schedule exception saved.")
            measure_operation("mobile-save-extra-class", save_extra_class)
            expect(daily).to_contain_text("Extra class")
            def remove_exception(button):
                row=pa.get_by_role("listitem").filter(has=pa.get_by_role("button",name=button,exact=True))
                row.get_by_role("checkbox").check()
                row.get_by_role("button",name=button,exact=True).click()
            remove_exception("Restore scheduled class")
            expect(pa.get_by_role("main").get_by_role("alert")).to_contain_text("conflicts")
            remove_exception("Remove extra class")
            timetable_notice("Schedule exception removed.")
            expect(pa.get_by_role("button",name="Remove extra class",exact=True)).to_have_count(0)
            remove_exception("Restore scheduled class")
            timetable_notice("Schedule exception removed.")
            expect(pa.get_by_role("button",name="Restore scheduled class",exact=True)).to_have_count(0)
            expect(daily).to_contain_text("Synthetic Personal Lab")
            pa.get_by_role("button",name="Mark date as holiday").click()
            timetable_notice("Schedule exception saved.")
            expect(pa.get_by_text("Holiday — no planned classes.",exact=True)).to_be_visible()
            expect(daily).to_have_count(0)
            remove_exception("Remove holiday")
            timetable_notice("Schedule exception removed.")
            expect(pa.get_by_role("button",name="Remove holiday",exact=True)).to_have_count(0)
            expect(pa.get_by_text("Holiday — no planned classes.",exact=True)).to_have_count(0)
            expect(daily).to_contain_text("Synthetic Personal Lab")
            # An empty week needs explicit confirmation; discard rather than erase the fixture.
            pa.get_by_role("button",name="Edit Timetable",exact=True).click()
            sunday_card.get_by_role("button",name="Remove class").click()
            expect(pa.get_by_role("button",name="Save weekly timetable")).to_be_disabled()
            pa.get_by_role("button",name="Discard draft").click()
            expect(sunday_card).to_contain_text("P2–P4")
            assert pa.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Timetable mobile overflow"
            check_reflow(pa, "Timetable mobile overflow")
            pb.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Timetable",exact=True).click()
            expect(pb.get_by_role("heading",name="My timetable — S1")).to_be_visible()
            expect(pb.get_by_text("Synthetic Personal Lab",exact=False)).to_have_count(0)
            expect(pb.get_by_role("region",name="Sunday",exact=True)).to_contain_text("No classes")
            pb.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Home",exact=True).click()
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Subjects",exact=True).click()
            expect(pa.get_by_role("heading",name="My subjects — S1")).to_be_visible()
            # FR-10: use the preceding Sunday, never a future attendance date.
            past_sunday = (today - timedelta(days=(today.weekday()+1)%7+7)).isoformat()
            cutoff = (datetime.fromisoformat(past_sunday).date()-timedelta(days=1)).isoformat()
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Attendance",exact=True).click()
            expect(pa.get_by_role("heading",name="My attendance — S1")).to_be_visible()
            pa.get_by_label("Attendance date",exact=True).fill(past_sunday)
            pa.get_by_role("button",name="View attendance date").click()
            expect(pa.get_by_text("No attendance recorded for this date.",exact=True)).to_be_visible()
            summary = pa.get_by_role("article",name="Synthetic Personal Lab attendance summary",exact=True)
            def attendance_notice(message):
                expect(pa.get_by_role("main").get_by_role("status").filter(has_text=message)).to_be_visible()
            summary.get_by_text("Enter previous attendance baseline",exact=True).click()
            summary.get_by_label("Baseline cutoff date").fill(cutoff)
            expect(pa.get_by_role("heading",name="Joining mid-semester?")).to_be_visible()
            summary.get_by_label("Ezygo attendance percentage (optional)",exact=True).fill("75.00")
            summary.get_by_label("Total counted units").fill("4")
            expect(summary.get_by_text("Suggested attended count:",exact=False)).to_be_visible()
            summary.get_by_role("button",name="Use suggested count",exact=True).click()
            expect(summary.get_by_label("Attended units",exact=True)).to_have_value("3")
            expect(summary.get_by_text("Acadyra starting attendance:",exact=False)).to_contain_text("75.00%")
            summary.get_by_role("checkbox").check()
            summary.get_by_role("button",name="Save baseline").click()
            attendance_notice("Attendance baseline saved.")
            expect(summary).to_contain_text("3 attended / 4 counted units")
            expect(summary).to_contain_text("Recovery units: 3")
            expect(summary).to_contain_text("75% reference target")
            expect(summary).to_contain_text("85% reference target")
            expect(summary).to_contain_text("Attendance threshold met")
            expect(pa.get_by_role("heading",name="Semester overview")).to_have_count(0)
            recording=pa.get_by_role("region",name="Attendance recording")
            expect(recording.get_by_label("Outcome P2",exact=True)).to_have_value("")
            expect(recording.get_by_role("button",name="Save attendance",exact=True)).to_be_disabled()
            recording.get_by_label("Outcome P2",exact=True).select_option("present")
            choose_subject("Manual attendance subject","GXCYT122")
            recording.get_by_label("Manual start period",exact=True).select_option("5")
            recording.get_by_label("Manual end period",exact=True).select_option("5")
            recording.get_by_role("button",name="Add manual class").click()
            recording.get_by_label("Outcome P5",exact=True).select_option("absent")
            recording.get_by_label("Manual start period",exact=True).select_option("6")
            recording.get_by_label("Manual end period",exact=True).select_option("6")
            recording.get_by_role("button",name="Add manual class").click()
            expect(recording.get_by_label("Outcome P6",exact=True)).to_have_value("")
            recording.get_by_role("checkbox").check()
            recording.get_by_role("button",name="Save attendance",exact=True).click()
            attendance_notice("Attendance batch saved.")
            expect(summary).to_contain_text("4 attended / 5 counted units")
            expect(pa.get_by_role("article",name=re.compile("Chemistry for Information Science.* P6"))).to_have_count(0)
            labmark=pa.get_by_role("article",name="Synthetic Personal Lab P2",exact=True)
            expect(labmark).to_contain_text("present · 1 stored units · timetable")
            expect(pa.get_by_role("article",name=re.compile("Chemistry for Information Science.* P5"))).to_contain_text("absent · 1 stored units · manual")
            pa.reload()
            expect(summary).to_contain_text("4 attended / 5 counted units")
            # The simulator labels inputs using the subject counting mode.
            attendance_url = pa.url
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Insights",exact=True).click()
            expect(pa.get_by_role("heading",name="My insights — S1")).to_be_visible()
            check_reflow(pa, "Insights page mobile overflow")
            expect(pa.get_by_role("region",name="Historical attendance trends")).to_be_visible()
            planner = pa.get_by_role("article",name="Synthetic Personal Lab attendance summary",exact=True)
            planner.get_by_label(re.compile(r"^Future attended (periods|sessions)$")).fill("2")
            expect(planner.get_by_role("status")).to_contain_text("85.71%")
            planner.get_by_role("button",name="Reset scenario").click()
            expect(planner.get_by_label(re.compile(r"^Future attended (periods|sessions)$"))).to_have_value("0")
            expect(planner.get_by_role("status")).to_contain_text("80.00%")
            planner.get_by_role("button",name=re.compile("^Miss classes")).click()
            expect(planner.get_by_role("region",name="Smart leave planner")).to_be_visible()
            planner.get_by_label(re.compile(r"^Planned missed (periods|sessions)$")).fill("1")
            expect(planner.get_by_role("status")).to_contain_text("66.66%")
            planner.get_by_role("button",name=re.compile("^Recover")).click()
            expect(planner.get_by_role("region",name="Attendance recovery planner")).to_be_visible()
            planner.get_by_label(re.compile(r"^Remaining available (periods|sessions)$")).fill("2")
            expect(planner.get_by_role("status")).to_contain_text("85.71%")
            planner.get_by_role("button",name=re.compile("^Compare goals")).click()
            expect(planner.get_by_role("region",name="Attendance goal simulator")).to_be_visible()
            planner.get_by_role("button",name=re.compile(r"^What if\?")).click()
            expect(planner.get_by_label(re.compile(r"^Future attended (periods|sessions)$"))).to_have_value("0")
            expect(planner.get_by_role("status")).to_contain_text("80.00%")
            check_reflow(pa, "Insights planner mobile overflow")
            pa.goto(attendance_url)
            labmark.get_by_text("Correct or void record",exact=True).click()
            labmark.get_by_label("Corrected outcome",exact=True).select_option("absent")
            labmark.get_by_label("Correction reason").fill("Synthetic outcome correction")
            labmark.get_by_role("checkbox",name="Confirm correction.").check()
            labmark.get_by_role("button",name="Save correction").click()
            attendance_notice("Attendance corrected.")
            expect(summary).to_contain_text("3 attended / 5 counted units")
            expect(labmark).to_contain_text("absent · 1 stored units")
            # Open details only if the navigation closed them.
            details=labmark.locator("details")
            if details.get_attribute("open") is None:
                labmark.get_by_text("Correct or void record",exact=True).click()
            labmark.get_by_label("Void reason").fill("Synthetic invalid record")
            labmark.get_by_role("checkbox",name=re.compile("Confirm voiding")).check()
            labmark.get_by_role("button",name="Void attendance record").click()
            attendance_notice("Attendance record voided.")
            expect(summary).to_contain_text("3 attended / 4 counted units")
            expect(labmark).to_contain_text("Voided")
            expect(pa.get_by_text("Synthetic outcome correction",exact=True)).to_be_visible()
            expect(pa.get_by_text("Synthetic invalid record",exact=True)).to_be_visible()
            assert pa.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Attendance mobile overflow"
            check_reflow(pa, "Attendance mobile overflow")
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Home",exact=True).click()
            expect(pa.get_by_role("heading",name="Welcome, Synthetic Browser A")).to_be_visible()
            expect(overview).not_to_contain_text("Overall attendance")
            expect(pa.locator("[data-home-overview]")).to_have_count(3)
            expect(pa.locator('[data-home-overview="attendance"]')).to_be_visible()
            expect(pa.locator('[data-home-overview="timetable"]')).to_be_visible()
            expect(pa.locator('[data-home-overview="subjects"]')).to_be_visible()
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Attendance",exact=True).click()
            pa.wait_for_url("**/app/attendance")
            expect(pa.get_by_role("heading",name="My attendance — S1")).to_be_visible()
            summaries=pa.get_by_role("region",name="Subject attendance summaries")
            lab_summary=summaries.get_by_role("article",name="Synthetic Personal Lab attendance summary",exact=True)
            expect(lab_summary.locator(".attendance-percentage")).to_have_text("75.00%")
            chemistry=summaries.get_by_role("article",name="Chemistry for Information Science attendance summary",exact=True)
            expect(chemistry.locator(".attendance-percentage")).to_have_text("0.00%")
            expect(summaries.locator(".attendance-percentage").filter(has_text="60.00%")).to_have_count(0)
            expect(lab_summary.locator(".attendance-target-grid > div").filter(has_text="85%")).to_contain_text("Recovery units: 3")
            expect(lab_summary).to_contain_text("Below target")
            expect(pa.get_by_role("navigation",name="Student workspace").locator('[aria-current="page"]')).to_have_text("Attendance")

            pb.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Attendance",exact=True).click()
            expect(pb.get_by_role("heading",name="My attendance — S1")).to_be_visible()
            expect(pb.get_by_text("Synthetic Personal Lab",exact=False)).to_have_count(0)
            expect(pb.get_by_text("No corrections or baseline revisions.",exact=True)).to_be_visible()
            pb.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Home",exact=True).click()
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Subjects",exact=True).click()
            expect(pa.get_by_role("heading",name="My subjects — S1")).to_be_visible()
            pa.goto(ORIGIN+PATH+"/settings")
            pa.get_by_role("link",name="Manage semester",exact=True).click()
            expect(pa.get_by_role("heading",name="Manage semester",exact=True)).to_be_visible()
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
            pa.get_by_role("link",name="Open details for Synthetic Personal Lab",exact=True).click()
            expect(pa.get_by_role("article",name="Synthetic Personal Lab",exact=True)).to_contain_text("85%")
            expect(pa.get_by_role("button",name="Save preferences")).to_have_count(0)
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Timetable",exact=True).click()
            expect(pa.get_by_role("heading",name="Archived weekly timetable")).to_be_visible()
            expect(pa.get_by_text("P2–P4 Synthetic Personal Lab",exact=True)).to_be_visible()
            expect(pa.get_by_role("button",name="Save weekly timetable")).to_have_count(0)
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Attendance",exact=True).click()
            expect(pa.get_by_role("heading",name="My attendance — S1")).to_be_visible()
            expect(pa.get_by_text("Archived semester — read only.",exact=True)).to_be_visible()
            expect(pa.get_by_role("button",name="Save attendance",exact=True)).to_have_count(0)
            expect(pa.get_by_role("button",name="Save baseline")).to_have_count(0)
            expect(pa.get_by_role("article",name="Synthetic Personal Lab attendance summary",exact=True)).to_contain_text("3 attended / 4 counted units")
            expect(pa.get_by_text("Synthetic outcome correction",exact=True)).to_be_visible()
            print("Browser attendance: baseline, atomic mixed batch, stored units, simulation, correction, void, audit, archive and isolation passed.",flush=True)
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Subjects",exact=True).click()
            print("Browser timetable: Sunday lab, overlap, persistence, timings, exceptions, restoration conflict, archive and isolation passed.")

            pb.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Subjects",exact=True).click()
            expect(pb.get_by_role("heading",name="My subjects — S1")).to_be_visible()
            expect(pb.get_by_text("Synthetic Personal Lab",exact=False)).to_have_count(0)
            expect(pb.get_by_role("link",name=re.compile("Archived S1"))).to_have_count(0)
            pa.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Home",exact=True).click()
            pb.get_by_role("navigation",name="Student workspace").get_by_role("link",name="Home",exact=True).click()
            expect(pa.get_by_text("Semester 2 is active.",exact=False)).to_be_visible()
            expect(pb.get_by_text("Semester 1 is active.",exact=False)).to_be_visible()
            expect(overview).not_to_contain_text("Overall attendance")
            expect(pa.get_by_role("region",name="Active academic subjects")).to_contain_text("Not started")
            pa.get_by_text("Archived semesters",exact=True).click()
            archive_link=pa.get_by_role("link",name=re.compile("View archived S1 attendance"))
            archive_href=archive_link.get_attribute("href")
            assert archive_href and archive_href.startswith(PATH+"/attendance?history=")
            pb.goto(ORIGIN+archive_href)
            expect(pb.get_by_role("main").get_by_role("alert")).to_contain_text("Archived semester unavailable")
            expect(pb.get_by_text("Synthetic Personal Lab",exact=False)).to_have_count(0)
            pb.goto(ORIGIN+PATH)
            print("Browser integrated dashboard: independent subject totals, priorities, theme persistence, navigation, rollover and foreign archive denial passed.",flush=True)
            print("Browser subjects: custom, duplicate denial, preferences, replacement, rollover, read-only history and isolation passed.")
            signout(pa)
            signout(pb)
            pa.close()
            pa = a.new_page()
            pa.set_default_timeout(20000)
            pa.goto(ORIGIN+manifest["start_url"])
            expect(pa.get_by_role("heading",name="Sign in",exact=True)).to_be_visible()
            expect(pa.get_by_role("navigation",name="Student workspace")).to_have_count(0)
            assert not any(c["name"] == hint_name for c in a.cookies())
            pa.goto(ORIGIN+"/")
            expect(pa.get_by_role("link",name="Get started",exact=True)).to_be_visible()
            assert pa.request.get(ORIGIN+PATH+"/session-status").status == 401
            for route in ("/subjects","/timetable","/attendance","/insights","/profile","/settings","/profile/edit"):
                pa.goto(ORIGIN+PATH+route)
                expect(pa.get_by_role("heading",name="Sign in",exact=True)).to_be_visible()
                expect(pa.get_by_text("Synthetic Personal Lab",exact=False)).to_have_count(0)
            print("Browser direct private-route access after sign-out denied.",flush=True)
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
