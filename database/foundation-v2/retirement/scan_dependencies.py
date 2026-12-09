"""Inventory tracked repository dependencies without displaying file contents.

Not a call graph, cloud inventory, proof of no legacy traffic, or removal tool.
Only known indicators in tracked text files are searched. Never read .env files
or ignored local files, never make network calls, never execute repository code.
"""
from pathlib import Path
import json
import re
import subprocess

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
PATTERNS={
    "prisma_import": re.compile(r"@prisma/(?:client|adapter-pg)|(?:@/lib/|\.\.?/)prisma(?:[\"'./])"),
    "legacy_db_variable": re.compile(r"\b(?:DATABASE_URL|MIGRATION_DATABASE_URL)\b"),
    "legacy_auth_variable": re.compile(r"\bNEXT_PUBLIC_SUPABASE_(?:URL|PUBLISHABLE_KEY)\b"),
    "legacy_route": re.compile(r"/api/v1/|/app/attendance|/onboarding/student|/auth/callback"),
}
SCANNABLE={".ts",".tsx",".js",".jsx",".mjs",".cjs",".json",".yml",".yaml",".prisma",".sql"}
def groups_for(path,groups):
    return [g["id"] for g in groups if path in g["paths"] or any(path.startswith(p) for p in g["prefixes"])]

def indicators(content):
    return [name for name,pattern in PATTERNS.items() if pattern.search(content)]

def scan(root,paths,inventory):
    groups=inventory["groups"]
    if inventory["scope"]!="tracked-repository-only" or len({g["id"] for g in groups})!=len(groups):
        raise ValueError("Invalid dependency inventory")
    tracked=set(paths)
    missing=[p for g in groups for p in g["paths"] if p not in tracked]
    if missing or any(not any(p.startswith(prefix) for p in tracked) for g in groups for prefix in g["prefixes"]):
        raise ValueError("Inventory anchors changed; review required")
    coverage={g["id"]:0 for g in groups}
    findings={name:[] for name in PATTERNS}
    uncategorized=[]
    for path in sorted(tracked):
        matched=groups_for(path,groups)
        for group in matched:
            coverage[group]+=1
        # Scan source/config and known SQL only; exclude generated lockfiles,
        # preparation tools, docs, hidden secrets and all other paths.
        candidate=Path(path)
        if candidate.suffix not in SCANNABLE or path=="package-lock.json" or path.startswith("database/foundation-v2/retirement/"):
            continue
        if not (path.startswith(("src/","scripts/","prisma/",".github/workflows/","database/foundation-v2/")) or path in ("package.json","prisma.config.ts","next.config.ts","vercel.json")):
            continue
        full=root/candidate
        if full.is_symlink() or not full.resolve().is_relative_to(root.resolve()) or not full.is_file():
            raise ValueError("Unsafe or missing tracked source path")
        if full.stat().st_size>2_000_000:
            raise ValueError("Oversized tracked source; manual review required")
        content=full.read_text(encoding="utf-8")
        signals=indicators(content)
        for signal in signals:
            findings[signal].append(path)
        if signals and not matched:
            uncategorized.append(path)
    return {"group_counts":coverage,"indicator_paths":findings,"uncategorized_paths":uncategorized,
            "scope":"tracked source indicators only; external review required","retirement_authorized":False}

if __name__=="__main__":
    try:
        tracked=subprocess.check_output(["git","ls-files","-z"],cwd=ROOT).decode("utf-8").split("\0")
        inventory=json.loads((HERE/"dependency-inventory.json").read_text())
        result=scan(ROOT,[p for p in tracked if p],inventory)
        print(json.dumps(result,indent=2,sort_keys=True))
    except (OSError,ValueError,KeyError,TypeError,subprocess.CalledProcessError):
        print("Dependency inventory failed; review tracked source and mapping. Details suppressed.")
        raise SystemExit(1)
