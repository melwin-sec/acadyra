"""Viewport regression checks for the static public landing page."""
from playwright.sync_api import expect


def verify_landing_viewport(page, origin):
    assert origin == "http://localhost:3000"
    original = page.viewport_size
    standard = ((360, 640), (375, 667), (390, 844), (400, 645), (430, 932),
                (768, 1024), (1024, 768), (1366, 768), (1440, 900), (844, 390))
    try:
        for theme in ("light", "dark"):
            page.goto(origin + "/")
            page.evaluate("(theme) => localStorage.setItem('acadyra-theme', theme)", theme)
            page.reload()
            expect(page.locator("html")).to_have_attribute("data-theme", theme)
            expect(page.locator("[data-landing='single-screen']")).to_be_visible()
            expect(page.get_by_role("banner").get_by_role("link")).to_have_count(1)
            expect(page.get_by_role("navigation", name="Footer navigation").get_by_role("link")).to_have_count(3)
            expect(page.get_by_role("main").get_by_role("listitem")).to_have_count(4)
            expect(page.get_by_role("main")).not_to_contain_text("Academic intelligence for KTU CSE")
            expect(page.get_by_role("main")).not_to_contain_text("Your attendance, timetable and subjects in one place")
            colors = page.evaluate("""() => {
                const landing = document.querySelector('[data-landing]');
                const color = (selector, property) => getComputedStyle(landing.querySelector(selector))[property];
                return {
                    shell: getComputedStyle(landing).backgroundColor,
                    header: color('header', 'backgroundColor'),
                    footer: color('footer', 'backgroundColor'),
                    preview: color('figure', 'backgroundColor'),
                    text: color('h1', 'color'),
                    violet: color('h1 span', 'color'),
                    button: color('main a', 'backgroundColor')
                };
            }""")
            for area in ("shell", "header", "footer", "preview"):
                assert colors[area] == "rgb(0, 0, 0)", f"Landing {theme} {area} not black: {colors[area]}"
            assert colors["text"] == "rgb(255, 255, 255)"
            assert colors["violet"] == colors["button"] == "rgb(182, 161, 255)"
            for width, height in standard:
                page.set_viewport_size({"width": width, "height": height})
                geometry = page.evaluate("""() => {
                    const root = document.documentElement;
                    const viewport = window.innerHeight;
                    const landing = document.querySelector('[data-landing]');
                    const footer = landing.querySelector('footer').getBoundingClientRect();
                    const nodes = landing.querySelectorAll('header, main h1, main figure, main a, footer nav a, footer p');
                    return {
                        horizontal: root.scrollWidth <= window.innerWidth + 1,
                        vertical: root.scrollHeight <= viewport + 1,
                        footer: Math.abs(footer.bottom - viewport) <= 1,
                        visible: Array.from(nodes).every(node => {
                            const box = node.getBoundingClientRect();
                            return box.width > 0 && box.height > 0 && box.top >= -1 &&
                                box.bottom <= viewport + 1 && box.left >= -1 &&
                                box.right <= window.innerWidth + 1;
                        })
                    };
                }""")
                assert all(geometry.values()), f"Landing {theme} {width}x{height}: {geometry}"
                expect(page.get_by_role("link", name="Get started", exact=True)).to_be_in_viewport()
                for label in ("Privacy Policy", "Terms of Service", "Contact and Support"):
                    expect(page.get_by_role("link", name=label, exact=True)).to_be_in_viewport()
                if width < 768:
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
                            headline: parseFloat(getComputedStyle(h1).fontSize) >= 36,
                            rows: rows.length === 4 && rows.every((r,i) =>
                                near(r.left, rows[0].left) && near(r.width, rows[0].width) &&
                                (i === 0 || r.top >= rows[i-1].bottom - 1)),
                            footer: parseFloat(getComputedStyle(footer.firstElementChild).borderTopWidth) === 0 &&
                                links.every(a => getComputedStyle(a).textDecorationLine === 'none' &&
                                    a.getBoundingClientRect().width >= 44 &&
                                    a.getBoundingClientRect().height >= 44 &&
                                    getComputedStyle(a.querySelector('span')).display === 'none' &&
                                    a.querySelector('span').getBoundingClientRect().width === 0),
                            brand: logo.querySelector('img').getAttribute('src') === '/brand/symbol-inverse.svg' &&
                                logo.innerText.trim() === 'CADYRA'
                        };
                    }""")
                    assert all(mobile.values()), f"Landing mobile {theme} {width}x{height}: {mobile}"
            # Small/short/large-text screens must remain accessible, even if
            # their natural content needs vertical scrolling.
            for width, height in ((320, 568), (320, 320)):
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
        print("Landing viewport: 20 normal-size light/dark checks; mobile refinement, short and large-text fallback passed.", flush=True)
    finally:
        page.set_viewport_size(original)
        page.evaluate("localStorage.removeItem('acadyra-theme')")
