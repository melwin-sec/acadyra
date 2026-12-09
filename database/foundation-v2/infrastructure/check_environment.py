"""Check proposed candidate environment names offline; never print values."""
import argparse
import json
import os
import re
from pathlib import Path
from check_plan import validate, no_duplicates

def validate_environment(plan, environment):
    errors, _ = validate(plan)
    if errors:
        return ["Invalid target plan"]
    name = environment.get("ACADYRA_TARGET_ENVIRONMENT")
    if name not in ("staging", "production"):
        return ["Candidate environment must be staging or production"]
    target = plan["targets"][name]
    if target["project_ref"] is None:
        return ["Selected candidate target is unconfigured"]
    result = []
    for variable, field in (
        ("ACADYRA_TARGET_PROJECT_REF","project_ref"),
        ("ACADYRA_TARGET_SUPABASE_URL","api_origin"),
        ("ACADYRA_TARGET_APP_ORIGIN","app_origin"),
    ):
        if environment.get(variable) != target[field]:
            result.append(variable + " does not match selected target")
    key = environment.get("ACADYRA_TARGET_SUPABASE_PUBLISHABLE_KEY", "")
    if not isinstance(key, str) or not re.fullmatch(r"sb_publishable_[A-Za-z0-9_-]{16,256}", key):
        result.append("Candidate requires a publishable key; secret and legacy JWT keys are rejected")
    if any(environment.get(k) for k in ("ACADYRA_FOUNDATION_PREVIEW","ACADYRA_FOUNDATION_URL","ACADYRA_FOUNDATION_ANON_KEY","ACADYRA_FOUNDATION_ORIGIN")):
        result.append("Local preview variables must be absent from the candidate environment")
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan",type=Path)
    args = parser.parse_args()
    try:
        if args.plan.stat().st_size > 65536:
            raise ValueError()
        with args.plan.open(encoding="utf-8") as f:
            plan = json.load(f,object_pairs_hook=no_duplicates)
        errors = validate_environment(plan, os.environ)
    except (OSError, ValueError, TypeError, KeyError, AttributeError):
        print("Invalid or unreadable plan (details suppressed).")
        return 1
    for error in errors:
        print("ERROR: " + error)
    if errors:
        return 1
    print("Candidate variable shape and declared target match. Key ownership, network, gates and hosted state NOT verified.")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
