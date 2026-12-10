"""Review-only manifest validation; no database or network access."""
import json
import pathlib
import re

root = pathlib.Path(__file__).resolve().parents[3]
base = root / "database/foundation-v2"
review = json.loads((base / "cat03a-s1-s2-publication-review.json").read_text())
candidate = json.loads((root / "data/academic-sources/db01-native/native_candidate.json").read_text())
sql = (base / "cat03b/publication-candidate.sql").read_text()
manifest = json.loads(re.search(r"\$pilot\$(.*?)\$pilot\$",sql,re.S)[1])
assert review["scope"]["approved"] is False
assert manifest == review["proposed_approved_semesters"]
expected = {}
for row in candidate["runtime_rows"]:
    if row["semester"] in (1,2):
        expected.setdefault(str(row["semester"]),{})[row["code"]] = [row["name"],row["type"],row["allocation"],row["slot"],row["rotationKey"],row["min"],row["max"],[]]
assert expected == manifest
assert set(manifest)=={"1","2"}
assert [len(manifest[s]) for s in ("1","2")]==[9,10]
assert len(set(manifest["1"]) | set(manifest["2"]))==15
for s,fixed in (("1",5),("2",6)):
    rows=manifest[s].values()
    assert sum(r[2]=="fixed" for r in rows)==fixed
    assert {r[3] for r in rows if r[2]!="fixed"}=={"science","wellness"}
    assert all(sum(r[3]==slot for r in rows)==2 for slot in ("science","wellness"))
    assert all(r[5:]==[1,1,[]] for r in rows)
assert "UCSEM129" not in manifest["1"] and "UCSEM129" not in manifest["2"]
assert len(re.findall(r"(?im)^\s*UPDATE public\.",sql))==3
assert not re.search(r"(?im)^\s*(INSERT|DELETE|TRUNCATE|DROP|ALTER|GRANT|REVOKE|CREATE)\b",sql)
assert sql.count("DO $publication$")==1 and sql.rstrip().endswith("$publication$;")
print("CAT-03B manifest matches reviewed source and exact activation scope.")
