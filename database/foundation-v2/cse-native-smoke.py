"""Run the existing real Auth smoke, then exercise test-published CSE via the same local API."""
import pathlib
import runpy
import urllib.parse

# Reuse proven loopback-only client and synthetic identities. No external URL accepted.
g = runpy.run_path(str(pathlib.Path(__file__).with_name("native-auth-smoke.py")))
call, mutate, anon = g["call"], g["mutate"], g["anon"]
a_token, b_token = g["a_token"], g["b_token"]
a_old, b_old = g["a_sem"], g["b_sem"]
branch = call("/rest/v1/branches?select=id&code=eq.CSE", anon, a_token)[0]["id"]
rows = call("/rest/v1/curriculum?select=id,semester,allocation_type,selection_slot,subjects(code)&branch_id=eq."+branch, anon, a_token)
assert len(rows) == 61 and {x["semester"] for x in rows} == {1,2,3,4,5}
assert all(x["subjects"] for x in rows)
assert rows == call("/rest/v1/curriculum?select=id,semester,allocation_type,selection_slot,subjects(code)&branch_id=eq."+branch, anon, b_token) or {x["id"] for x in rows} == {x["id"] for x in call("/rest/v1/curriculum?select=id,semester,allocation_type,selection_slot,subjects(code)&branch_id=eq."+branch, anon, b_token)}
def allocate(token, old, codes):
    choices = [x["id"] for x in rows if x["semester"] == 1 and x["subjects"]["code"] in codes]
    assert len(choices) == 2
    sem = mutate(token, "start_semester", {"branch_id": branch, "semester": 1, "choices": choices, "archive_semester_id": old})["semester_id"]
    own = call("/rest/v1/student_subjects?select=code&student_semester_id=eq."+sem, anon, token)
    assert len(own) == 7 and set(codes).issubset({x["code"] for x in own})
    return sem
a_sem = allocate(a_token, a_old, ["GAPHT121","UCHWT127"])
b_sem = allocate(b_token, b_old, ["GXCYT122","UCHUT128"])
assert call("/rest/v1/student_subjects?select=id&student_semester_id=eq."+b_sem, anon, a_token) == []
mutate(a_token, "start_semester", {"branch_id": branch, "semester": 6, "choices": [], "archive_semester_id": a_sem}, expected=(400,))
assert call("/rest/v1/student_semesters?select=status&id=eq."+a_sem, anon, a_token) == [{"status":"active"}]
print("CSE test publication: 61 visible S1–S5 candidates; independent student allocation; S6 blocked.")
