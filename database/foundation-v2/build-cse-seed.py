"""Compile a reproducible INACTIVE seed for isolated CI; never connects to a DB."""
import hashlib
import json
import pathlib
import re
import sys
import uuid

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
NS = uuid.UUID("578a260b-cd35-4c78-a837-66d229e40e0c")
ROTATIONS = {
    "first-year-science": ({1, 2}, {"GAPHT121", "GXCYT122"}, "science"),
    "first-year-wellness": ({1, 2}, {"UCHWT127", "UCHUT128"}, "wellness"),
    "second-year-hmc": ({3, 4}, {"UCHUT346", "UCHUT347"}, "hmc"),
}

def require(condition, message):
    if not condition:
        raise ValueError(message)

def uid(key):
    return str(uuid.uuid5(NS, key))

def q(value):
    return "NULL" if value is None else "'" + str(value).replace("'", "''") + "'"

def load():
    data = json.loads((HERE / "cse-catalogue-draft.json").read_text(encoding="utf-8"))
    require(data["status"] == "draft" and data["branch"] == "CSE" and data["scheme"] == 2024, "Only draft CSE 2024 permitted")
    require(data["input"]["path"] == "data/academic-catalogue/ktu-2024-cse.json", "Unexpected source")
    raw = (ROOT / data["input"]["path"]).read_bytes()
    blob = hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
    require(blob == data["input"]["gitBlob"], "Source changed; repeat catalogue audit")
    original = json.loads(raw)
    require([s["semester"] for s in data["semesters"]] == list(range(1, 9)), "Eight ordered semesters required")
    subjects = {}
    for s, source in zip(data["semesters"], original["semesters"], strict=True):
        n = s["semester"]
        require(n == source["semester"] and s["publication"] == "blocked" and bool(s["blockers"]), "Draft publication gate missing")
        src = {r["code"]: r["name"] for r in source["subjects"]}
        normalized = s["rows"] + s["excluded"]
        require(len(normalized) == len(src) and {r["code"]: r["name"] for r in normalized} == src, f"S{n} source coverage mismatch")
        groups = {}
        for r in s["rows"]:
            code = r["code"]
            require(re.fullmatch(r"[A-Z][A-Z0-9]{2,9}", code) and not code.endswith("N") and not code.startswith("OECST"), "Invalid student course code")
            require(r["type"] in {"theory", "practical", "combined"} and r["typeStatus"] in {"source_text_reviewed", "provisional_requires_ltp_review"}, "Course type missing")
            require(r["allocation"] in {"fixed", "rotational", "elective"} and r["min"] == r["max"] == 1 and bool(r["source"]), "Invalid allocation")
            if r["allocation"] == "fixed":
                require(r["slot"] is None and r["rotationKey"] is None, "Fixed subject has choice slot")
            elif r["allocation"] == "rotational":
                key = r["rotationKey"]
                require(key in ROTATIONS and n in ROTATIONS[key][0] and code in ROTATIONS[key][1] and r["slot"] == ROTATIONS[key][2], "Invalid rotation")
            else:
                eligible = [g for g in source["choiceGroups"] if g["code"] == r["slot"] and g["code"].startswith("PECST") and code in g["optionCodes"]]
                require(len(eligible) == 1 and r["rotationKey"] is None, "Ineligible elective")
            if r["slot"]:
                groups.setdefault(r["slot"], []).append(code)
            previous = subjects.setdefault(code, (r["name"], r["type"]))
            require(previous == (r["name"], r["type"]), "Inconsistent shared course")
        for key, (sems, codes, slot) in ROTATIONS.items():
            if n in sems:
                require(set(groups.get(slot, [])) == codes, "Incomplete rotation")
        for g in source["choiceGroups"]:
            if g["code"].startswith("PECST"):
                require(set(groups.get(g["code"], [])) == set(g["optionCodes"]), "Incomplete programme elective")
        for e in s["excluded"]:
            code = e["code"]
            reason = "combined_alternative_codes" if "/" in code else "outbound_open_elective" if code.startswith("OECST") else "online_course_not_regular_attendance" if code in {"UCSEM129", "UCHUM506"} else None
            require(reason is not None and e["reason"] == reason, "Unexpected exclusion")
    return data, subjects

def compile_sql(data, subjects):
    branch = uid("branch:CSE")
    out = ["-- Inactive candidate only. Execute only in disposable CI.", "BEGIN;", "SET LOCAL standard_conforming_strings=on;",
           """DO $$ BEGIN
 IF current_setting('foundation.disposable_seed',true) IS DISTINCT FROM 'ci-only' THEN RAISE EXCEPTION 'Explicit disposable CI seed session required'; END IF;
 IF current_database() NOT IN ('foundation_test','postgres') OR to_regprocedure('public.foundation_mutate(text,jsonb)') IS NULL OR (SELECT count(*) FROM pg_tables WHERE schemaname='public')<>11 THEN RAISE EXCEPTION 'Foundation test schema required'; END IF;
 IF EXISTS(SELECT 1 FROM public.branches WHERE code='CSE') THEN RAISE EXCEPTION 'Refusing to replace existing CSE catalogue'; END IF;
END $$;""",
           f"INSERT INTO public.branches(id,code,name,is_active) VALUES ({q(branch)},'CSE','Computer Science and Engineering',false);"]
    for code, (name, kind) in sorted(subjects.items()):
        out.append(f"INSERT INTO public.subjects(id,code,name,type,is_active) VALUES ({q(uid('subject:'+code))},{q(code)},{q(name)},{q(kind)},false);")
    for s in data["semesters"]:
        for row in s["rows"]:
            n = s["semester"]
            code = row["code"]
            values = [uid(f"curriculum:CSE:{n}:{code}"), branch, n, uid("subject:"+code), row["allocation"], row["slot"], row["rotationKey"], row["source"], 1, 1]
            out.append("INSERT INTO public.curriculum(id,branch_id,semester,subject_id,allocation_type,selection_slot,rotation_key,source_reference,minimum_selections,maximum_selections,is_active) VALUES (" + ",".join(q(v) for v in values) + ",false);")
    out.append("COMMIT;")
    return "\n".join(out)+"\n"

if __name__ == "__main__":
    data, subjects = load()
    if len(sys.argv) == 2 and sys.argv[1] == "--sql":
        sys.stdout.write(compile_sql(data, subjects))
    elif len(sys.argv) == 1:
        print(json.dumps({"status": "draft", "subjects": len(subjects), "rows": sum(len(s["rows"]) for s in data["semesters"]), "excluded": sum(len(s["excluded"]) for s in data["semesters"])}, sort_keys=True))
    else:
        raise SystemExit("Usage: python3 build-cse-seed.py [--sql]")
