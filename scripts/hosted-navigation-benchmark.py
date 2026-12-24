"""Opt-in, local, read-only hosted navigation timing for an authorized test user.

Run in a fresh headed browser context. Sign in with Google manually. Never
record credentials, cookies, query strings, browser state, traces or screenshots.
Only fixed labels, device dimensions and elapsed milliseconds are emitted.
"""
import argparse
import json
import re
import time
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ORIGIN = "https://acadyra.vercel.app"
ROUTES = (
    ("Attendance", "/app/attendance", r"^My attendance", False),
    ("Timetable", "/app/timetable", r"^My timetable", False),
    ("Subjects", "/app/subjects", r"^My subjects", False),
    ("Insights", "/app/insights", r"^My insights", False),
    ("Profile", "/app/profile", r"^Academic overview$", True),
    ("Settings", "/app/settings", r"^Settings$", True),
    ("Home", "/app", r"^Welcome,", False),
)


def emit(label, start, end=None, **fields):
    print(json.dumps({"operation": label, "elapsed_ms": round(((time.perf_counter() if end is None else end)-start)*1000), **fields}), flush=True)


def ready(page):
    page.get_by_role("region", name="Attendance dashboard").wait_for(state="visible")
    page.get_by_role("navigation", name="Student workspace").wait_for(state="visible")


def benchmark(page):
    # Measure signed-out landing and entry before starting the OAuth flow.
    start = time.perf_counter()
    page.goto(ORIGIN+"/", wait_until="domcontentloaded")
    page.get_by_role("heading", level=1).wait_for(state="visible")
    emit("public-landing", start)
    start = time.perf_counter()
    page.get_by_role("link", name="Get started", exact=True).click()
    button = page.get_by_role("button", name="Continue with Google", exact=True)
    button.wait_for(state="visible")
    emit("landing-to-google-entry", start)
    events = {}
    def observe(request):
        if not request.is_navigation_request():
            return
        url = urlsplit(request.url)
        if url.scheme == "https" and url.hostname == "accounts.google.com":
            events.setdefault("google", time.perf_counter())
        if url.scheme == "https" and url.netloc == "acadyra.vercel.app" and url.path == "/app/callback":
            events.setdefault("callback", time.perf_counter())
    page.on("request", observe)
    print("Complete sign-in manually with an existing, authorized test account. No automated credential input.", flush=True)
    start = time.perf_counter()
    try:
        button.click()
        page.get_by_role("region", name="Attendance dashboard").wait_for(state="visible", timeout=300000)
        ready(page)
    finally:
        page.remove_listener("request", observe)
    end = time.perf_counter()
    emit("google-flow-total-including-human-interaction", start, end)
    if "google" in events:
        emit("app-click-to-google-navigation-request", start, events["google"])
    if "callback" in events:
        emit("app-callback-request-to-dashboard-ready", events["callback"], end)
    if "google" in events and "callback" in events:
        emit("provider-and-human-interaction-interval", events["google"], events["callback"])
    if "callback" not in events:
        print(json.dumps({"operation":"oauth-callback","status":"not-observed"}), flush=True)

    for device,width,height in (("mobile",390,844),("desktop",1440,900)):
        page.set_viewport_size({"width":width,"height":height})
        # Router reset, not a guaranteed cold browser/server.
        page.goto(ORIGIN+"/app", wait_until="domcontentloaded")
        ready(page)
        for phase in ("router-reset","repeat"):
            for label,path,heading,account in ROUTES:
                nav=page.get_by_role("navigation",name="Student workspace")
                link=(page.get_by_role("banner") if account else nav).get_by_role("link",name=label,exact=True)
                start=time.perf_counter()
                link.click()
                page.wait_for_url(ORIGIN+path)
                page.get_by_role("heading",name=re.compile(heading)).wait_for(state="visible")
                nav.wait_for(state="visible")
                if label=="Home":
                    emit("home-shell-ready",start,device=device,phase=phase)
                    ready(page)
                emit(label,start,device=device,phase=phase)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", default=None, choices=["chrome","msedge"], help="Use an installed browser if required by Google")
    parser.add_argument("--authorized-test-account", action="store_true", required=True, help="Confirm you are permitted to use the hosted test account")
    args=parser.parse_args()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=False, **({"channel":args.channel} if args.channel else {}))
            try:
                context=browser.new_context(viewport={"width":1280,"height":900})
                try:
                    page=context.new_page()
                    page.set_default_timeout(20000)
                    benchmark(page)
                finally:
                    context.close()
            finally:
                browser.close()
    except Exception:
        # Never print Playwright exceptions: they can contain auth callback URLs
        # or personal locator text. Fail with a fixed diagnostic.
        print(json.dumps({"status":"incomplete","reason":"browser, sign-in, or page readiness failed; inspect locally without sharing secrets"}),flush=True)
        return 1
    return 0


if __name__=="__main__":
    raise SystemExit(main())
