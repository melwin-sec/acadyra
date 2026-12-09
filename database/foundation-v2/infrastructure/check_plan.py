"""Offline validation only. Never connects to or modifies a hosted resource."""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

LEGACY = "yydcpkktnfeknzdvzurs"
REF = re.compile(r"[a-z0-9]{20}\Z")
GATES = ("backup_restore_verified", "catalogue_approved", "hosted_role_grants_verified",
         "staging_acceptance_passed", "production_cutover_approved")
TARGETS = ("staging", "production")
POLICIES = {
    "auth": {"require_email_confirmation": True, "allow_anonymous": False,
             "allow_wildcard_redirects": False, "custom_smtp_required": True},
    "data_api": {"exposed_schemas": ["public"], "private_schema_exposed": False},
    "deployment": {"production_branch": "main", "automatic_feature_deployments": False},
}

def exact_keys(value, keys):
    return isinstance(value, dict) and set(value) == set(keys)

def valid_origin(value):
    if not isinstance(value, str) or len(value) > 253:
        return False
    try:
        p = urlsplit(value)
        host = p.hostname or ""
        labels = host.split(".")
        return (p.scheme == "https" and value == "https://" + host
                and len(labels) >= 2
                and not host.endswith((".localhost", ".local", ".internal", ".invalid", ".test", ".example", ".supabase.co"))
                and all(re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", label) for label in labels)
                and re.fullmatch(r"[a-z][a-z0-9-]+", labels[-1]) is not None)
    except ValueError:
        return False

def validate(plan):
    errors, blockers = [], []
    if not exact_keys(plan, ("version","mode","legacy_project_ref","targets","auth","data_api","deployment","gates")):
        return ["Invalid plan fields"], []
    if type(plan["version"]) is not int or plan["version"] != 1 or plan["mode"] != "preparation-only" or plan["legacy_project_ref"] != LEGACY:
        errors.append("Invalid plan identity or non-preparation mode")
    for field, expected in POLICIES.items():
        value = plan[field]
        if not exact_keys(value, expected) or any(type(value[k]) is not type(v) or value[k] != v for k,v in expected.items()):
            errors.append("Invalid " + field + " policy")
    if not exact_keys(plan["gates"], GATES) or not all(type(v) is bool for v in plan["gates"].values()):
        errors.append("Invalid release-gate fields")
    else:
        blockers.extend(k for k in GATES if not plan["gates"][k])
    if not exact_keys(plan["targets"], TARGETS):
        errors.append("Exactly staging and production targets are required")
        return errors, blockers
    refs, origins = [], []
    for name in TARGETS:
        t = plan["targets"][name]
        if not exact_keys(t, ("project_ref","api_origin","app_origin")):
            errors.append(name + ": invalid target fields")
            continue
        ref, api, app = t["project_ref"], t["api_origin"], t["app_origin"]
        if ref is None and api is None and app is None:
            blockers.append(name + "_target_unconfigured")
            continue
        if not isinstance(ref,str) or not REF.fullmatch(ref) or ref == LEGACY:
            errors.append(name + ": invalid or legacy project reference")
        else:
            refs.append(ref)
            if api != "https://" + ref + ".supabase.co":
                errors.append(name + ": API origin does not match project reference")
        if not valid_origin(app):
            errors.append(name + ": application origin must be an exact HTTPS origin")
        else:
            origins.append(app)
    if len(refs) != len(set(refs)):
        errors.append("Staging and production project references must differ")
    if len(origins) != len(set(origins)):
        errors.append("Staging and production application origins must differ")
    return errors, blockers

def no_duplicates(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate field")
        result[key] = value
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("--require-configured", action="store_true", help="Fail if targets or gates remain unset; not release authorization.")
    args = parser.parse_args()
    try:
        if args.plan.stat().st_size > 65536:
            raise ValueError()
        with args.plan.open(encoding="utf-8") as source:
            plan = json.load(source, object_pairs_hook=no_duplicates)
        errors, blockers = validate(plan)
    except (OSError, ValueError, TypeError, AttributeError, KeyError):
        print("Invalid or unreadable plan (details suppressed).")
        return 1
    for error in errors:
        print("ERROR: " + error)
    for blocker in blockers:
        print("BLOCKED: " + blocker)
    if errors:
        return 1
    print("Offline plan shape valid. No hosted resource contacted. Not a release authorization.")
    return 2 if args.require_configured and blockers else 0

if __name__ == "__main__":
    raise SystemExit(main())
