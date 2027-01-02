"""Timing guard for the existing disposable, authenticated production-build smoke.

Only fixed labels, elapsed times and request counts are emitted. No request URLs,
headers, cookies, response bodies or student data are recorded.
"""
import json
import statistics
import time
from urllib.parse import urlparse

from playwright.sync_api import expect

# Coarse local CI regression ceiling, not a hosted performance SLA.
MAX_MS = 10000
TARGET_MS = 2000
LANDING_HEADING = "Know your attendance. Plan your next leave."
ROUTES = (
    ("Attendance", "/app/attendance", "My attendance — S1", False),
    ("Timetable", "/app/timetable", "My timetable — S1", False),
    ("Subjects", "/app/subjects", "My subjects — S1", False),
    ("Insights", "/app/insights", "My insights — S1", False),
    ("Profile", "/app/profile", "Synthetic Browser A", True),
    ("Settings", "/app/settings", "Settings", True),
    ("Home", "/app", "Welcome, Synthetic Browser A", False),
)


def emit(sample):
    print("NAV_BENCHMARK " + json.dumps(sample, sort_keys=True), flush=True)


def measure_operation(label, operation):
    start = time.perf_counter()
    operation()
    elapsed = round((time.perf_counter() - start) * 1000)
    emit({"operation": label, "elapsed_ms": elapsed, "target_ms": TARGET_MS,
          "budget_ms": MAX_MS, "target_met": elapsed <= TARGET_MS})
    assert elapsed <= MAX_MS, f"{label}: local regression budget exceeded ({elapsed} ms)"


def benchmark_navigation(page, origin):
    assert origin == "http://localhost:3000", "Benchmark requires disposable local origin"
    original_viewport = page.viewport_size
    samples = []
    try:
        for device, width, height in (("mobile", 390, 844), ("desktop", 1440, 900)):
            page.set_viewport_size({"width": width, "height": height})
            # Reset the client router; server/browser caches may already be warm.
            page.reload()
            expect(page.get_by_role("heading", name=ROUTES[-1][2], exact=True)).to_be_visible()
            for phase in ("router-reset", "repeat"):
                for label, path, heading, account in ROUTES:
                    nav = page.get_by_role("navigation", name="Student workspace")
                    source = page.get_by_role("banner") if account else nav
                    link = (page.get_by_role("banner").get_by_role("button", name="Back", exact=True)
                            if label == "Home" else source.get_by_role("link", name=label, exact=True))
                    expect(link).to_be_visible()
                    # Count only same-origin workspace requests. No URL logging.
                    counts = {"workspace_requests": 0, "document_requests": 0, "photo_requests": 0}
                    def record(request):
                        u = urlparse(request.url)
                        if (u.scheme, u.netloc) == ("http", "localhost:3000") and (
                            u.path == "/app" or u.path.startswith("/app/")
                        ):
                            counts["workspace_requests"] += 1
                            if u.path == "/app/profile/avatar":
                                counts["photo_requests"] += 1
                            if request.resource_type == "document":
                                counts["document_requests"] += 1
                    page.on("request", record)
                    start = time.perf_counter()
                    try:
                        link.click()
                        if label == "Home":
                            expect(page).to_have_url(origin + "/app/profile")
                            page.get_by_role("banner").get_by_role("button", name="Back", exact=True).click()
                            expect(page).to_have_url(origin + "/app/insights")
                            nav.get_by_role("link", name="Home", exact=True).click()
                        expect(page).to_have_url(origin + path)
                        expect(page.get_by_role("heading", name=heading, exact=True)).to_be_visible()
                        expect(page).to_have_title("Acadyra")
                        expect(page.get_by_role("banner").get_by_role("button", name="Reload page", exact=True)).to_have_count(0)
                        if account and device == "mobile":
                            expect(nav).not_to_be_visible()
                        else:
                            expect(nav).to_be_visible()
                        banner = page.get_by_role("banner")
                        if account:
                            expect(banner.get_by_role("button", name="Back", exact=True)).to_be_visible()
                            expect(banner.get_by_role("link", name="Profile", exact=True)).to_have_count(0)
                        else:
                            expect(banner.get_by_role("link", name="Profile", exact=True)).to_be_visible()
                        if label == "Profile":
                            expect(banner.get_by_role("link", name="Settings", exact=True)).to_be_visible()
                        else:
                            expect(banner.get_by_role("link", name="Settings", exact=True)).to_have_count(0)
                        if label == "Home":
                            expect(page.get_by_role("region", name="Attendance dashboard")).to_be_visible()
                        if not account:
                            expect(nav.locator('[aria-current="page"]')).to_have_text(label)
                        expect(page.locator(".workspace-placeholder:visible")).to_have_count(0)
                    finally:
                        page.remove_listener("request", record)
                    elapsed = round((time.perf_counter() - start) * 1000)
                    sample = {"device": device, "phase": phase, "destination": label,
                              "elapsed_ms": elapsed, "target_ms": TARGET_MS,
                              "budget_ms": MAX_MS, "target_met": elapsed <= TARGET_MS, **counts}
                    emit(sample)
                    samples.append(sample)
                    assert counts["document_requests"] == 0, f"{device} {label}: unexpected full document navigation"
                    assert elapsed <= MAX_MS, f"{device} {phase} {label}: local regression budget exceeded ({elapsed} ms)"
    finally:
        page.set_viewport_size(original_viewport)
    emit({"summary": "navigation", "sample_count": len(samples),
          "max_ms": max(s["elapsed_ms"] for s in samples),
          "target_met_count": sum(s["target_met"] for s in samples)})
    for device in ("mobile", "desktop"):
        for phase in ("router-reset", "repeat"):
            group = [s for s in samples if s["device"] == device and s["phase"] == phase]
            emit({"summary": "navigation-request-cost", "device": device, "phase": phase,
                  "median_ms": statistics.median(s["elapsed_ms"] for s in group),
                  "workspace_requests": sum(s["workspace_requests"] for s in group),
                  "document_requests": sum(s["document_requests"] for s in group),
                  "photo_requests": sum(s["photo_requests"] for s in group)})


def benchmark_public(page, origin, authenticated=False):
    """Measure public links and both directions of the public/workspace boundary."""
    assert origin == "http://localhost:3000"
    original_viewport = page.viewport_size
    routes = (
        # First follow the landing's essential links; remaining public pages
        # keep the full navigation, so coverage of every destination remains.
        ("Privacy Policy", "/privacy", "Privacy Policy"),
        ("Terms of Service", "/terms", "Terms of Service"),
        ("Contact and Support", "/contact", "Contact and Support"),
        ("Help Center", "/help", "Help Center"),
        ("Home", "/", LANDING_HEADING),
    )
    def visit(link, path, heading):
        link.click()
        expect(page).to_have_url(origin + path)
        expect(page.get_by_role("heading", name=heading, exact=True)).to_be_visible()
        expect(page).to_have_title("Acadyra")
        expect(page.get_by_role("banner").get_by_role("button", name="Reload page", exact=True)).to_have_count(0)
    try:
        for device, width, height in (("mobile", 390, 844), ("desktop", 1440, 900)):
            page.set_viewport_size({"width": width, "height": height})
            if authenticated:
                def resume_workspace():
                    page.goto(origin + "/")
                    expect(page).to_have_url(origin+"/app")
                    expect(page.get_by_role("heading",name="Welcome, Synthetic Browser A",exact=True)).to_be_visible()
                    expect(page.get_by_role("region",name="Attendance dashboard")).to_be_visible()
                    expect(page.get_by_role("navigation",name="Student workspace")).to_be_visible()
                measure_operation(f"{device}-root-to-dashboard", resume_workspace)
            else:
                page.goto(origin + "/")
                expect(page.get_by_role("heading", level=1, name=LANDING_HEADING, exact=True)).to_be_visible()
                for label, path, heading in routes:
                    link = page.get_by_role("navigation", name="Footer navigation").get_by_role("link", name=label, exact=True)
                    measure_operation(f"{device}-public-{label}", lambda: visit(link, path, heading))
                def enter_workspace():
                    visit(page.get_by_role("link",name="Get started",exact=True), "/app", "Sign in")
                measure_operation(f"{device}-landing-to-signin", enter_workspace)
            if authenticated:
                def leave_workspace():
                    visit(page.get_by_role("banner").get_by_role("link", name="Profile", exact=True), "/app/profile", "Synthetic Browser A")
                    visit(page.get_by_role("banner").get_by_role("link", name="Settings", exact=True), "/app/settings", "Settings")
                    visit(page.get_by_role("navigation", name="Account information").get_by_role("link", name="Help Center", exact=True), "/help", "Help Center")
                measure_operation(f"{device}-workspace-to-public-via-settings", leave_workspace)
                page.get_by_role("navigation", name="Footer navigation").get_by_role("link", name="Home", exact=True).click()
                expect(page).to_have_url(origin+"/app")
                expect(page.get_by_role("heading",name="Welcome, Synthetic Browser A",exact=True)).to_be_visible()
                expect(page.get_by_role("region",name="Attendance dashboard")).to_be_visible()
            else:
                for label, path, heading in (
                    ("Register", "/app?mode=register", "Create an account"),
                    ("Forgot password?", "/app?mode=recover", "Reset your password"),
                    ("Sign in", "/app", "Sign in"),
                ):
                    link = page.get_by_role("navigation", name="Authentication").get_by_role("link", name=label, exact=True)
                    measure_operation(f"{device}-entry-{label}", lambda: visit(link, path, heading))
    finally:
        page.set_viewport_size(original_viewport)


def benchmark_constrained_navigation(page, origin):
    """Cold browser/router load and immediate consecutive routes over emulated mobile networking.

    This is not a server cold-start or production network measurement. Resource Timing
    reports observed script transfer/encoded bytes, not the entire deployment bundle.
    """
    assert origin == "http://localhost:3000"
    viewport = page.viewport_size
    session = page.context.new_cdp_session(page)
    samples = []
    documents = []
    def record(request):
        if request.resource_type == "document":
            documents.append(True)
    try:
        page.set_viewport_size({"width":390,"height":844})
        session.send("Network.enable")
        session.send("Network.setCacheDisabled", {"cacheDisabled":True})
        session.send("Network.emulateNetworkConditions", {
            "offline":False, "latency":120,
            "downloadThroughput":200000, "uploadThroughput":93750,
        })
        start = time.perf_counter()
        # An owner-verified header request starts only after React has mounted.
        # It is a readiness proxy, not a pure hydration-duration measurement.
        with page.expect_request(lambda request: request.url == origin + "/app/profile/avatar?size=shortcut" and request.method == "GET", timeout=30000):
            page.reload(wait_until="load", timeout=30000)
            expect(page.get_by_role("heading",name="Welcome, Synthetic Browser A",exact=True)).to_be_visible(timeout=30000)
            expect(page.get_by_role("region",name="Attendance dashboard")).to_be_visible(timeout=30000)
        ready_ms = round((time.perf_counter()-start)*1000)
        metrics = page.evaluate("""() => {
          const nav = performance.getEntriesByType('navigation')[0];
          const scripts = performance.getEntriesByType('resource').filter(entry => {
            const url = new URL(entry.name);
            return url.origin === location.origin && url.pathname.endsWith('.js');
          });
          return { script_count: scripts.length,
            script_encoded_bytes: scripts.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
            script_transfer_bytes: scripts.reduce((sum, entry) => sum + entry.transferSize, 0),
            dom_content_loaded_ms: Math.round(nav?.domContentLoadedEventEnd || 0) };
        }""")
        emit({"operation":"mobile-constrained-browser-reload", "elapsed_ms":ready_ms,
              "latency_ms":120,"download_bytes_per_s":200000,"upload_bytes_per_s":93750, **metrics})
        assert ready_ms <= 30000, "Constrained browser readiness budget exceeded"
        page.on("request",record)
        try:
            for phase in ("first","repeat"):
                for label,path,heading in (
                    ("Attendance","/app/attendance","My attendance — S1"),
                    ("Timetable","/app/timetable","My timetable — S1"),
                    ("Home","/app","Welcome, Synthetic Browser A"),
                ):
                    nav = page.get_by_role("navigation",name="Student workspace")
                    start = time.perf_counter()
                    nav.get_by_role("link",name=label,exact=True).click(timeout=30000)
                    expect(page).to_have_url(origin+path,timeout=30000)
                    expect(page.get_by_role("heading",name=heading,exact=True)).to_be_visible(timeout=30000)
                    expect(nav.locator('[aria-current="page"]')).to_have_text(label,timeout=30000)
                    elapsed = round((time.perf_counter()-start)*1000)
                    sample = {"operation":"mobile-constrained-navigation","phase":phase,"destination":label,"elapsed_ms":elapsed}
                    samples.append(sample)
                    emit(sample)
                    assert elapsed <= 30000, "Constrained navigation budget exceeded"
        finally:
            page.remove_listener("request",record)
        assert not documents, "Constrained client navigation performed a full document reload"
        emit({"summary":"mobile-constrained-navigation","sample_count":len(samples),
              "median_ms":statistics.median(s["elapsed_ms"] for s in samples),
              "max_ms":max(s["elapsed_ms"] for s in samples),"document_requests":len(documents)})
    finally:
        try:
            session.send("Network.emulateNetworkConditions", {
                "offline":False,"latency":0,"downloadThroughput":-1,"uploadThroughput":-1,
            })
            session.send("Network.setCacheDisabled", {"cacheDisabled":False})
        finally:
            session.detach()
            page.set_viewport_size(viewport)
