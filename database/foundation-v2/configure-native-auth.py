"""Configure ONLY the newly initialized, unlinked runner-local Supabase project."""
import pathlib
import re
import sys
import tomllib

root = pathlib.Path(sys.argv[1]).resolve()
assert root.name == "foundation-native" and not (root / "supabase/.temp/project-ref").exists()
path = root / "supabase/config.toml"
text = path.read_text(encoding="utf-8")
def change(section, key, value):
    global text
    pattern = r"(?m)^\[" + re.escape(section) + r"\]\s*\n(?:(?!^\[).*(?:\n|$))*"
    match = re.search(pattern, text)
    if not match:
        raise RuntimeError("Missing local config section " + section)
    body, count = re.subn(r"(?m)^" + re.escape(key) + r"\s*=.*$", lambda _: key + " = " + value, match.group())
    if count != 1:
        raise RuntimeError("Missing or duplicate local config key " + key)
    text = text[:match.start()] + body + text[match.end():]
change("auth", "site_url", '"http://localhost:3000"')
change("auth", "additional_redirect_urls", '["http://localhost:3000/foundation-preview/callback?intent=confirm", "http://localhost:3000/foundation-preview/callback?intent=recovery"]')
# Short expiry and sufficient local mail capacity for deterministic browser tests.
change("auth", "jwt_expiry", "180")
change("auth.rate_limit", "email_sent", "100")
change("auth.email", "enable_confirmations", "true")
change("auth.email", "max_frequency", '"1s"')
config = tomllib.loads(text)
assert config["auth"]["email"]["enable_confirmations"] is True
assert not config["auth"]["email"].get("smtp",{}).get("enabled",False)
path.write_text(text, encoding="utf-8")
