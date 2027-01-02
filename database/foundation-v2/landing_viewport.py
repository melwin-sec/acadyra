"""Viewport regression checks for the static public landing page."""
from playwright.sync_api import expect


def verify_landing_viewport(page, origin):
    assert origin == "http://localhost:3000"
    original = page.viewport_size
    standard = ((320, 568), (360, 640), (375, 667), (390, 844), (400, 645), (430, 932),
                (768, 1024), (820, 1180), (1024, 768), (1366, 768), (1440, 900), (844, 390))
    try:
        for theme in ("light", "dark"):
            page.goto(origin + "/")
            page.evaluate("(theme) => localStorage.setItem('acadyra-theme', theme)", theme)
            page.reload()
            expect(page.locator("html")).to_have_attribute("data-theme", theme)
            expect(page.locator("[data-landing='single-screen']")).to_be_visible()
            expect(page.get_by_role("banner").get_by_role("link")).to_have_count(2)
            expect(page.get_by_role("navigation", name="Footer navigation").get_by_role("link")).to_have_count(3)
            expect(page.get_by_role("main").get_by_role("listitem")).to_have_count(3)
            expect(page.get_by_role("heading", name="Know your attendance. Plan your next leave.")).to_be_visible()
            expect(page.get_by_role("main")).to_contain_text("Already mid-semester?")
            theme_button = page.get_by_role("button", name="Switch to " + ("dark" if theme == "light" else "light") + " appearance")
            theme_button.click()
            other = "dark" if theme == "light" else "light"
            expect(page.locator("html")).to_have_attribute("data-theme", other)
            assert page.evaluate("localStorage.getItem('acadyra-theme')") == other
            page.reload()
            expect(page.locator("html")).to_have_attribute("data-theme", other)
            page.get_by_role("button", name="Switch to " + theme + " appearance").click()
            expect(page.locator("html")).to_have_attribute("data-theme", theme)
            expect(page.locator("[data-landing-disclosure]")).to_have_text("Continue with Google. Sign-in uses your email and basic profile to identify your account.")
            expect(page.get_by_role("main")).not_to_contain_text("Academic intelligence for KTU CSE")
            expect(page.get_by_role("main")).not_to_contain_text("Your attendance, timetable and subjects in one place")
            # Keep exact palette assertions, with Playwright's computed-style
            # polling and a separate no-transition requirement for landing controls.
            cta = page.get_by_role("link", name="Get started", exact=True)
            expected_button = "rgb(109, 40, 217)" if theme == "light" else "rgb(124, 58, 237)"
            expect(cta).to_have_css("transition-property", "none")
            expect(cta).to_have_css("background-color", expected_button)
            colors = page.evaluate("""() => {
                const landing = document.querySelector('[data-landing]');
                const color = (selector, property) => getComputedStyle(landing.querySelector(selector))[property];
                return {
                    shell: getComputedStyle(landing).backgroundColor,
                    header: color('header', 'backgroundColor'),
                    footer: color('footer', 'backgroundColor'),
                    preview: color('figure', 'backgroundColor'),
                    text: color('h1', 'color'),
                    violet: color('main p:first-child', 'color'),
                    button: color('main a', 'backgroundColor'),
                    buttonText: color('main a', 'color'),
                    disclosure: color('[data-landing-disclosure]', 'color')
                };
            }""")
            canvas = "rgb(255, 255, 255)" if theme == "light" else "rgb(0, 0, 0)"
            ink = "rgb(0, 0, 0)" if theme == "light" else "rgb(255, 255, 255)"
            accent = "rgb(109, 40, 217)" if theme == "light" else "rgb(167, 139, 250)"
            for area in ("shell", "header", "footer"):
                assert colors[area] == canvas, f"Landing {theme} {area} not {canvas}: {colors[area]}"
            assert colors["preview"] == ("rgb(250, 250, 250)" if theme == "light" else "rgb(17, 17, 17)")
            assert colors["text"] == ink
            assert colors["violet"] == accent
            assert colors["button"] == expected_button, f"Landing {theme} exact palette: {colors}"
            assert colors["buttonText"] == "rgb(255, 255, 255)"
            assert colors["disclosure"] == ("rgb(82, 82, 91)" if theme == "light" else "rgb(181, 181, 191)")
            for width, height in standard:
                page.set_viewport_size({"width": width, "height": height})
                page.wait_for_function("""() => {
                    const shell = document.querySelector('[data-landing]');
                    return Math.abs(parseFloat(shell.style.getPropertyValue('--landing-visible-height')) - window.visualViewport.height) <= 1;
                }""")
                page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
                geometry = page.evaluate("""() => {
                    const root = document.documentElement;
                    const viewport = window.innerHeight;
                    const landing = document.querySelector('[data-landing]');
                    const footer = landing.querySelector('footer').getBoundingClientRect();
                    const nodes = landing.querySelectorAll('header, main h1, [data-landing-disclosure], main figure, main a, footer nav a, footer p');
                    return {
                        horizontal: root.scrollWidth <= window.innerWidth + 1,
                        vertical: root.scrollHeight <= viewport + 1,
                        footer: Math.abs(footer.bottom - viewport) <= 1,
                        dimensions: {
                            viewport, scrollHeight: root.scrollHeight,
                            scrollWidth: root.scrollWidth, scrollY: window.scrollY,
                            visualHeight: window.visualViewport.height,
                            shellHeight: landing.getBoundingClientRect().height,
                            headerHeight: landing.querySelector('header').getBoundingClientRect().height,
                            mainHeight: landing.querySelector('main').getBoundingClientRect().height,
                            previewHeight: landing.querySelector('figure').getBoundingClientRect().height,
                            footerHeight: footer.height, footerBottom: footer.bottom
                        },
                        visible: Array.from(nodes).every(node => {
                            const box = node.getBoundingClientRect();
                            return box.width > 0 && box.height > 0 && box.top >= -1 &&
                                box.bottom <= root.scrollHeight + 1 && box.left >= -1 &&
                                box.right <= window.innerWidth + 1;
                        })
                    };
                }""")
                assert geometry["horizontal"] and geometry["visible"], f"Landing {theme} {width}x{height}: {geometry}"
                if (width, height) in ((390, 844), (430, 932), (768, 1024), (820, 1180), (1024, 768), (1366, 768), (1440, 900)):
                    assert geometry["vertical"] and geometry["footer"], f"Standard viewport {width}x{height}: {geometry}"
                for control in (page.get_by_role("link", name="Get started", exact=True), page.locator("[data-landing-disclosure]")):
                    control.scroll_into_view_if_needed()
                    expect(control).to_be_in_viewport(ratio=1)
                for label in ("Privacy Policy", "Terms of Service", "Contact and Support"):
                    link = page.get_by_role("link", name=label, exact=True)
                    link.scroll_into_view_if_needed()
                    expect(link).to_be_in_viewport(ratio=1)
                page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
                if width < 600:
                    mobile = page.evaluate("""() => {
                        const landing = document.querySelector('[data-landing]');
                        const h1 = landing.querySelector('h1');
                        const cta = landing.querySelector('main a');
                        const logo = landing.querySelector('header a[aria-label="ACADYRA home"]');
                        const card = landing.querySelector('figure');
                        const rows = [...card.querySelectorAll('li')].map(li => li.getBoundingClientRect());
                        const footer = landing.querySelector('footer');
                        const links = [...footer.querySelectorAll('nav a')];
                        const near = (a,b) => Math.abs(a-b) <= 2;
                        return {
                            left: getComputedStyle(h1).textAlign === 'left' &&
                                near(h1.getBoundingClientRect().left, cta.getBoundingClientRect().left) &&
                                near(h1.getBoundingClientRect().left, card.getBoundingClientRect().left) &&
                                near(h1.getBoundingClientRect().left, logo.getBoundingClientRect().left),
                            headline: parseFloat(getComputedStyle(h1).fontSize) >= 30,
                            rows: rows.length === 3 && rows.every((r,i) =>
                                near(r.left, rows[0].left) && near(r.width, rows[0].width) &&
                                (i === 0 || r.top >= rows[i-1].bottom - 1)),
                            footer: parseFloat(getComputedStyle(footer.firstElementChild).borderTopWidth) >= 1 &&
                                links.every(a => getComputedStyle(a).textDecorationLine === 'none' &&
                                    a.getBoundingClientRect().width >= 44 &&
                                    a.getBoundingClientRect().height >= 44 &&
                                    a.innerText.trim().length > 0),
                            brand: logo.querySelector('picture').classList.contains('brand-symbol-auto') &&
                                logo.querySelector('img').getAttribute('src') === '/brand/symbol-primary.svg' &&
                                getComputedStyle(logo.querySelector('img')).content.includes(
                                    document.documentElement.dataset.theme === 'dark' ?
                                        '/brand/symbol-inverse.svg' : '/brand/symbol-primary.svg') &&
                                logo.innerText.trim() === 'Acadyra'
                        };
                    }""")
                    assert all(mobile.values()), f"Landing mobile {theme} {width}x{height}: {mobile}"
            # Small/short/large-text screens must remain accessible, even if
            # their natural content needs vertical scrolling.
            for width, height in ((320, 320),):
                page.set_viewport_size({"width": width, "height": height})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
                terms = page.get_by_role("link", name="Terms of Service", exact=True)
                terms.scroll_into_view_if_needed()
                expect(terms).to_be_in_viewport()
            page.set_viewport_size({"width": 320, "height": 568})
            page.locator("html").evaluate("(node) => node.style.fontSize = '200%'")
            terms = page.get_by_role("link", name="Terms of Service", exact=True)
            terms.scroll_into_view_if_needed()
            expect(terms).to_be_in_viewport()
            page.locator("html").evaluate("(node) => node.style.removeProperty('font-size')")
        page.goto(origin + "/help")
        assert page.evaluate("document.documentElement.scrollHeight > window.innerHeight"), "Help must retain normal scrolling"
        expect(page.locator("[data-landing]")).to_have_count(0)
        print("Landing viewport: 24 normal-size light/dark checks; mobile refinement, short and large-text fallback passed.", flush=True)
    finally:
        page.set_viewport_size(original)
        page.evaluate("localStorage.removeItem('acadyra-theme')")


def verify_installed_landing(page, origin):
    """Touch-mobile emulation plus simulated safe areas, not an actual OS installation."""
    assert origin == "http://localhost:3000"
    page.goto(origin + "/")
    expect(page.locator("html")).to_have_attribute("data-landing-active", "true")
    meta = page.locator('meta[name="viewport"]').get_attribute("content") or ""
    assert all(item in meta for item in ("width=device-width", "initial-scale=1", "viewport-fit=cover"))
    # Owner-requested mobile scale policy; keep all existing reflow and gesture checks.
    assert "maximum-scale=1" in meta and "user-scalable=no" in meta
    # Compare actual preview dimensions and internal spacing before and after
    # simulated installed-window insets at the same viewport.
    def preview_metrics():
        return page.locator("[data-landing] figure").evaluate("""card => {
            const rect = card.getBoundingClientRect();
            const relative = node => {
                const r = node.getBoundingClientRect();
                return [r.left - rect.left, r.top - rect.top, r.width, r.height].map(n => Math.round(n * 100) / 100);
            };
            return {
                size: [rect.width, rect.height].map(n => Math.round(n * 100) / 100),
                heading: relative(card.querySelector('figcaption')),
                rows: [...card.querySelectorAll('li')].map(row => ({
                    row: relative(row),
                    children: [...row.children].map(relative)
                }))
            };
        }""")
    for width, height, top, bottom in ((320, 568, 20, 20), (360, 560, 24, 34),
                                      (400, 645, 44, 34), (390, 844, 47, 34)):
        page.set_viewport_size({"width": width, "height": height})
        page.locator("[data-landing]").evaluate("""node => {
            node.style.setProperty('--landing-safe-top', '0px');
            node.style.setProperty('--landing-safe-bottom', '0px');
        }""")
        page.wait_for_function("""() => Math.abs(
            parseFloat(document.querySelector('[data-landing]').style.getPropertyValue('--landing-visible-height'))
            - window.visualViewport.height) <= 1""")
        page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
        web_preview = preview_metrics()
        page.locator("[data-landing]").evaluate("""(node, insets) => {
            node.style.setProperty('--landing-safe-top', insets[0] + 'px');
            node.style.setProperty('--landing-safe-bottom', insets[1] + 'px');
        }""", [top, bottom])
        page.wait_for_function("""() => Math.abs(
            parseFloat(document.querySelector('[data-landing]').style.getPropertyValue('--landing-visible-height'))
            - window.visualViewport.height) <= 1""")
        geometry = page.evaluate("""() => {
            const shell = document.querySelector('[data-landing]');
            const header = shell.querySelector('header');
            const footer = shell.querySelector('footer');
            const viewport = window.visualViewport;
            const controls = shell.querySelectorAll('header a, main h1, [data-landing-disclosure], main figure, main a, footer p, footer nav a');
            return {
                width: document.documentElement.scrollWidth <= innerWidth + 1,
                height: document.documentElement.scrollHeight <= innerHeight + 1,
                scale: Math.abs(viewport.scale - 1) < .01,
                top: parseFloat(getComputedStyle(header).paddingTop),
                bottom: parseFloat(getComputedStyle(footer).paddingBottom),
                footer: footer.getBoundingClientRect().bottom <= viewport.height + 1,
                controls: Array.from(controls).every(node => {
                    const rect = node.getBoundingClientRect();
                    return rect.top >= -1 && rect.bottom <= document.documentElement.scrollHeight + 1 &&
                        rect.left >= -1 && rect.right <= viewport.width + 1;
                }),
                touch: getComputedStyle(shell).touchAction,
                nativeRefresh: [document.documentElement, document.body, shell].every(node =>
                    getComputedStyle(node).overscrollBehaviorY === 'auto')
            };
        }""")
        assert geometry["top"] == top and geometry["bottom"] == bottom, geometry
        assert geometry["touch"] == "pan-x pan-y", geometry
        assert geometry["nativeRefresh"], "Vertical overscroll must remain browser-controlled"
        assert preview_metrics() == web_preview, f"Preview spacing changed with safe areas at {width}x{height}"
        assert all(geometry[key] for key in ("width", "scale", "controls")), f"Installed viewport {width}x{height}: {geometry}"
        disclosure = page.locator("[data-landing-disclosure]")
        disclosure.scroll_into_view_if_needed()
        expect(disclosure).to_be_in_viewport(ratio=1)
        for label in ("Privacy Policy", "Terms of Service", "Contact and Support"):
            link = page.get_by_role("link", name=label, exact=True)
            link.scroll_into_view_if_needed()
            expect(link).to_be_in_viewport(ratio=1)
        page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
        page.evaluate("window.scrollTo({top: 10000, behavior: 'instant'})")
        assert page.evaluate("Math.abs(scrollY - Math.max(0, document.documentElement.scrollHeight - innerHeight)) <= 1"), "Native scrolling must reach the footer"
        page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
    # Clear simulated insets before leaving; cached DOM may be reused on Back.
    page.locator("[data-landing]:visible").evaluate("""node => {
        node.style.removeProperty('--landing-safe-top');
        node.style.removeProperty('--landing-safe-bottom');
    }""")
    page.get_by_role("link", name="Privacy Policy", exact=True).click()
    expect(page).to_have_url(origin + "/privacy")
    expect(page.get_by_role("heading", name="Privacy Policy", exact=True)).to_be_visible()
    # Next.js Cache Components can retain the previous route in hidden DOM.
    # Assert the visible route and document styles, not removal from the cache.
    expect(page.locator("[data-landing]:visible")).to_have_count(0)
    page.wait_for_function("""() => {
        const root = document.documentElement;
        const style = getComputedStyle(root);
        return !root.hasAttribute('data-landing-active') &&
            style.touchAction === 'auto' && style.overscrollBehavior === 'auto';
    }""")
    assert page.evaluate("document.documentElement.scrollHeight > innerHeight"), "Legal pages must remain scrollable"
    page.evaluate("window.scrollTo({top: 100, behavior: 'instant'})")
    assert page.evaluate("window.scrollY > 0"), "Legal page must actually scroll"
    page.go_back()
    expect(page).to_have_url(origin + "/")
    expect(page.locator("[data-landing]:visible")).to_be_visible()
    expect(page.locator("html")).to_have_attribute("data-landing-active", "true")
    page.wait_for_function("""() => getComputedStyle(document.documentElement).touchAction === 'pan-x pan-y' &&
        [...document.querySelectorAll('[data-landing]')].some(node =>
            node.getClientRects().length && Math.abs(parseFloat(node.style.getPropertyValue('--landing-visible-height'))
            - window.visualViewport.height) <= 1)""")
    expect(page).to_have_title("Acadyra")
    expect(page.get_by_role("banner").get_by_role("button", name="Reload page", exact=True)).to_have_count(0)
    # Browser-native document reload, not a site-provided control.
    page.reload(wait_until="domcontentloaded")
    expect(page).to_have_url(origin + "/")
    expect(page).to_have_title("Acadyra")
    expect(page.locator("html")).to_have_attribute("data-landing-active", "true")
    assert page.evaluate("performance.getEntriesByType('navigation')[0].type === 'reload'")
    expect(page.locator("[data-landing-disclosure]")).to_have_text("Continue with Google. Sign-in uses your email and basic profile to identify your account.")
    page.locator("[data-landing-disclosure]").scroll_into_view_if_needed()
    expect(page.locator("[data-landing-disclosure]")).to_be_in_viewport(ratio=1)
    terms = page.get_by_role("link", name="Terms of Service", exact=True)
    terms.scroll_into_view_if_needed()
    expect(terms).to_be_in_viewport(ratio=1)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    print("Landing installed simulation: four touch viewports, preview spacing parity, cached-route restoration and browser reload passed.", flush=True)
