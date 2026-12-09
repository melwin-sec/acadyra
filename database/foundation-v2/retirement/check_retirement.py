"""Offline review aid; never authorizes or executes a retirement or rollback."""
import argparse
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re

LEGACY = "yydcpkktnfeknzdvzurs"
# Proposed conservative policy. Changes require independent review.
MIN_RETENTION_DAYS = 30
PRE = ("backup_restore_verified","hosted_staging_verified","catalogue_and_mapping_approved",
       "rollback_drill_verified","cutover_approved")
POST = ("final_delta_reconciled","live_acceptance_verified","legacy_writers_isolated",
        "post_cutover_changes_reconciled","stable_monitoring_verified","dependency_review_complete",
        "retention_policy_approved","retirement_review_approved")
GATES = PRE + POST
COUNTS = ("open_incidents","unreconciled_records","active_legacy_writers")
KEYS = ("version","mode","legacy_project_ref","candidate_project_ref","legacy_deployment",
        "candidate_deployment","cutover_at","last_material_incident_at","retention_days",*COUNTS,"evidence")

def exact(value, keys):
    return isinstance(value, dict) and set(value) == set(keys)

def token(value, pattern):
    return isinstance(value, str) and re.fullmatch(pattern, value) is not None

def stamp(value):
    if not token(value, r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z"):
        return None
    try:
        return datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    except ValueError:
        return None

def validate(plan, now):
    errors, blockers = [], []
    if not exact(plan, KEYS):
        return ["Invalid retirement plan fields"], []
    if type(plan["version"]) is not int or plan["version"] != 1 or plan["mode"] != "review-only" or plan["legacy_project_ref"] != LEGACY:
        errors.append("Invalid plan identity or mode")
    ref = plan["candidate_project_ref"]
    if ref is None:
        blockers.append("candidate_project_unconfigured")
    elif not token(ref,r"[a-z0-9]{20}") or ref == LEGACY:
        errors.append("Candidate project must differ from legacy")
    for key in ("legacy_deployment","candidate_deployment"):
        deployment = plan[key]
        if deployment is None:
            blockers.append(key+"_unconfigured")
        elif not exact(deployment,("id","commit")) or not token(deployment["id"],r"dpl_[A-Za-z0-9]{8,100}") or not token(deployment["commit"],r"[0-9a-f]{40}"):
            errors.append("Invalid "+key+" reference")
    if isinstance(plan["legacy_deployment"],dict) and isinstance(plan["candidate_deployment"],dict) and plan["legacy_deployment"].get("id")==plan["candidate_deployment"].get("id"):
        errors.append("Legacy and candidate deployments must differ")
    cutover = stamp(plan["cutover_at"])
    incident = stamp(plan["last_material_incident_at"])
    if plan["cutover_at"] is None:
        blockers.append("cutover_unverified")
    elif cutover is None or cutover > now:
        errors.append("Invalid or future cutover")
    if plan["last_material_incident_at"] is not None and (incident is None or cutover is None or incident < cutover or incident > now):
        errors.append("Invalid material incident time")
    retention = plan["retention_days"]
    stable_since = max(cutover,incident) if cutover and incident else cutover
    review_after = None
    if retention is None:
        blockers.append("retention_not_approved")
    elif type(retention) is not int or not MIN_RETENTION_DAYS <= retention <= 3650:
        errors.append("Retention must be an approved integer of at least 30 days under proposed policy")
    elif stable_since:
        try:
            review_after = stable_since + timedelta(days=retention)
        except OverflowError:
            errors.append("Retention date out of range")
        if review_after and now < review_after:
            blockers.append("observation_window_incomplete")
    for key in COUNTS:
        value = plan[key]
        if value is None:
            blockers.append(key+"_unknown")
        elif type(value) is not int or value < 0:
            errors.append("Invalid "+key)
        elif value:
            blockers.append(key+"_nonzero")
    evidence = plan["evidence"]
    if not exact(evidence,GATES):
        errors.append("Invalid evidence fields")
    else:
        for key,item in evidence.items():
            if item is None:
                blockers.append(key+"_missing")
                continue
            if not exact(item,("record_id","sha256","reviewed_at")) or not token(item["record_id"],r"EV-[A-Z0-9-]{3,60}") or not token(item["sha256"],r"[0-9a-f]{64}") or stamp(item["reviewed_at"]) is None:
                errors.append("Invalid evidence metadata: "+key)
                continue
            reviewed = stamp(item["reviewed_at"])
            if reviewed > now:
                errors.append("Future evidence: "+key)
            if key in PRE and cutover and reviewed > cutover:
                errors.append("Pre-cutover evidence reviewed after cutover: "+key)
            if key in POST and (cutover is None or reviewed < cutover):
                errors.append("Post-cutover evidence without verified cutover: "+key)
            if key in ("stable_monitoring_verified","retirement_review_approved") and (review_after is None or reviewed < review_after):
                errors.append("Final evidence predates observation window: "+key)
            if key in ("post_cutover_changes_reconciled","legacy_writers_isolated","dependency_review_complete") and incident and reviewed < incident:
                errors.append("Evidence predates latest material incident: "+key)
        # Prevent final approval from pre-dating evidence it must review.
        final = evidence.get("retirement_review_approved")
        if isinstance(final,dict) and stamp(final.get("reviewed_at")):
            final_at = stamp(final["reviewed_at"])
            if any(isinstance(item,dict) and stamp(item.get("reviewed_at")) and stamp(item["reviewed_at"]) > final_at for key,item in evidence.items() if key!="retirement_review_approved"):
                errors.append("Retirement review predates required evidence")
    return errors,blockers

def no_duplicates(pairs):
    result={}
    for key,value in pairs:
        if key in result:
            raise ValueError("duplicate field")
        result[key]=value
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan",type=Path)
    parser.add_argument("--as-of",required=True,help="Explicit UTC review time YYYY-MM-DDTHH:MM:SSZ")
    parser.add_argument("--require-review-complete",action="store_true")
    args=parser.parse_args()
    try:
        now=stamp(args.as_of)
        if now is None or args.plan.stat().st_size>65536:
            raise ValueError()
        with args.plan.open(encoding="utf-8") as f:
            errors,blockers=validate(json.load(f,object_pairs_hook=no_duplicates),now)
    except (OSError,ValueError,TypeError,KeyError,AttributeError):
        print("Invalid or unreadable review input (details suppressed).")
        return 1
    for error in errors:print("ERROR: "+error)
    for blocker in blockers:print("BLOCKED: "+blocker)
    if errors:return 1
    print("Offline review metadata valid. Evidence contents, hosted state and authorization NOT verified.")
    return 2 if args.require_review_complete and blockers else 0

if __name__=="__main__":
    raise SystemExit(main())
