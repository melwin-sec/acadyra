import json
from pathlib import Path
import tempfile
import unittest
from scan_dependencies import HERE,groups_for,indicators,scan

class InventoryTests(unittest.TestCase):
    def test_known_paths(self):
        inventory=json.loads((HERE/"dependency-inventory.json").read_text())
        self.assertIn("legacy_database",groups_for("src/lib/prisma.ts",inventory["groups"]))
        self.assertIn("legacy_web_and_api",groups_for("src/app/api/v1/attendance/route.ts",inventory["groups"]))
        self.assertIn("foundation_candidate",groups_for("src/app/foundation-preview/page.tsx",inventory["groups"]))
    def test_indicators(self):
        self.assertEqual(set(indicators('import { PrismaClient } from "@prisma/client"; process.env.DATABASE_URL;')),{"prisma_import","legacy_db_variable"})
        self.assertEqual(indicators("public.foundation_mutate()"),[])
    def test_reports_new_dependency_without_source_values(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);(root/"src").mkdir()
            (root/"src/new.ts").write_text('const value = process.env.DATABASE_URL; // synthetic secret-like contents')
            inventory={"scope":"tracked-repository-only","groups":[{"id":"known","paths":[],"prefixes":[]}]}
            result=scan(root,["src/new.ts"],inventory)
            self.assertEqual(result["uncategorized_paths"],["src/new.ts"])
            self.assertNotIn("synthetic secret-like contents",json.dumps(result))
            self.assertFalse(result["retirement_authorized"])
    def test_missing_anchor_requires_review(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                scan(Path(tmp),[],{"scope":"tracked-repository-only","groups":[{"id":"known","paths":["missing.ts"],"prefixes":[]}]})

if __name__=="__main__":unittest.main()
