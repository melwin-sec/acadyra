"""Offline review of a new, empty project. Does not configure or contact it."""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent/"infrastructure"))
from check_plan import LEGACY, REF, POLICIES, exact_keys, valid_origin, no_duplicates

GATES = (
    "owner_fresh_start_confirmed", "empty_target_verified",
    "hosted_installation_verified", "hosted_security_verified",
    "catalogue_approved", "native_runtime_integrated",
    "hosted_student_journey_passed", "launch_approved",
)

def validate(plan):
    errors, blockers = [], []
    if not exact_keys(plan,("version","mode","legacy_disposition","target","auth","data_api","deployment","gates")):
        return ["Invalid fresh-install plan fields"], []
    if type(plan["version"]) is not int or plan["version"] != 1 or plan["mode"] != "fresh-install-review-only":
        errors.append("Invalid fresh-install plan identity")
    if plan["legacy_disposition"] != "deleted-by-owner-no-import":
        errors.append("Fresh-install mode must not include legacy import or recovery")
    for field, expected in POLICIES.items():
        value = plan[field]
        if not exact_keys(value,expected) or any(type(value[k]) is not type(v) or value[k] != v for k,v in expected.items()):
            errors.append("Invalid "+field+" policy")
    if not exact_keys(plan["gates"],GATES) or not all(type(v) is bool for v in plan["gates"].values()):
        errors.append("Invalid fresh-install gate fields")
    else:
        blockers.extend(key for key in GATES if not plan["gates"][key])
    target = plan["target"]
    if not exact_keys(target,("project_ref","api_origin","app_origin")):
        errors.append("Invalid target fields")
        return errors,blockers
    ref,api,app = (target[k] for k in ("project_ref","api_origin","app_origin"))
    if ref is None and api is None and app is None:
        blockers.append("new_target_unconfigured")
    else:
        if not isinstance(ref,str) or not REF.fullmatch(ref) or ref == LEGACY:
            errors.append("Target must be a new valid project reference")
        elif api != "https://"+ref+".supabase.co":
            errors.append("API origin must match project reference")
        if not valid_origin(app):
            errors.append("Application must use an exact HTTPS origin")
    return errors,blockers

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan",type=Path)
    parser.add_argument("--require-launch-review",action="store_true")
    args=parser.parse_args()
    try:
        if args.plan.stat().st_size>65536:
            raise ValueError()
        with args.plan.open(encoding="utf-8") as f:
            errors,blockers=validate(json.load(f,object_pairs_hook=no_duplicates))
    except (OSError,ValueError,TypeError,AttributeError,KeyError):
        print("Invalid or unreadable fresh-install plan (details suppressed).")
        return 1
    for error in errors:print("ERROR: "+error)
    for blocker in blockers:print("BLOCKED: "+blocker)
    if errors:return 1
    print("Fresh-install metadata valid. No hosted state checked; no launch authorized.")
    return 2 if args.require_launch_review and blockers else 0

if __name__=="__main__":
    raise SystemExit(main())
