"""Build a review manifest, not executable SQL, from the clean candidate.

No external input, database connection, schema apply, publication or deploy.
"""
import hashlib
import json
from pathlib import Path

FOUNDATION=Path(__file__).resolve().parent.parent
STEPS=(
    ("bootstrap.sql","reviewed database installer"),
    ("writer-role.sql","reviewed database installer"),
    ("writer-auth-grants.sql","authorized Auth function/schema grant owner"),
    ("operations.sql","reviewed database installer"),
)
CHECKS=("infrastructure/assert-security.sql","fresh-install/assert-empty-install.sql")
DRAFTS=("cse-catalogue-draft.json","build-cse-seed.py")

def digest(root,filename):
    p=root/filename
    if p.is_symlink() or not p.resolve().is_relative_to(root.resolve()) or not p.is_file():
        raise ValueError("Missing or unsafe candidate file")
    return {"path":filename,"sha256":hashlib.sha256(p.read_bytes()).hexdigest()}

def build(root=FOUNDATION):
    return {
        "mode":"review-only-not-hosted-migrations",
        "requires_empty_new_target":True,
        "hosted_grant_feasibility_verified":False,
        "steps":[{**digest(root,name),"required_actor":actor} for name,actor in STEPS],
        "read_only_checks":[digest(root,name) for name in CHECKS],
        "draft_catalogue_review_only":[digest(root,name) for name in DRAFTS],
        "catalogue_publication_authorized":False,
        "contains_legacy_data":False,
        "contains_synthetic_fixtures":False,
        "contains_hosted_configuration":False,
    }

if __name__=="__main__":
    print(json.dumps(build(),indent=2))
