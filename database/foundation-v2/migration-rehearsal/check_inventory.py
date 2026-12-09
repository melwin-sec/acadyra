"""Verify every repository legacy model has a disposition, never query a database."""
import hashlib
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
def validate(schema, inventory):
    digest = hashlib.sha1(b"blob " + str(len(schema)).encode() + b"\0" + schema).hexdigest()
    if inventory["source_schema_blob"] != digest:
        raise ValueError("Legacy schema changed; review migration mapping")
    names = re.findall(r'@@map\("([^"]+)"\)', schema.decode("utf-8"))
    if len(names) != len(set(names)) or set(names) != set(inventory["tables"]):
        raise ValueError("Legacy table inventory is incomplete")
    allowed = {"identity-map","transform","catalogue-review","partial-review","review-required","preserve-review","reconcile-legacy"}
    for mapping in inventory["tables"].values():
        if set(mapping) != {"disposition","rule"} or mapping["disposition"] not in allowed or not mapping["rule"].strip():
            raise ValueError("Invalid mapping disposition")
    if inventory["scope"] != "synthetic-rehearsal-only":
        raise ValueError("Invalid scope")
    return len(names)

if __name__ == "__main__":
    count = validate((ROOT/"prisma/schema.prisma").read_bytes(),json.loads((HERE/"source-inventory.json").read_text()))
    print(f"{count} legacy application table dispositions reviewed; not a live inventory or release approval.")
