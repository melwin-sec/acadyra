import json
from pathlib import Path
import unittest
from check_launch import validate, GATES, HERE, LEGACY
from install_manifest import build

class LaunchTests(unittest.TestCase):
    def setUp(self):
        self.plan=json.loads((HERE/"launch-plan.example.json").read_text())

    def configured(self):
        self.plan["target"]={"project_ref":"a"*20,"api_origin":"https://"+"a"*20+".supabase.co","app_origin":"https://acadyra-fixture.com"}
        return self.plan

    def test_blank_target_blocked(self):
        e,b=validate(self.plan);self.assertEqual(e,[]);self.assertEqual(set(b),set(GATES)|{"new_target_unconfigured"})

    def test_new_target_still_requires_gates(self):
        e,b=validate(self.configured());self.assertEqual(e,[]);self.assertEqual(set(b),set(GATES))

    def test_legacy_ref_denied(self):
        p=self.configured();p["target"].update(project_ref=LEGACY,api_origin="https://"+LEGACY+".supabase.co")
        self.assertTrue(validate(p)[0])

    def test_legacy_import_mode_denied(self):
        p=self.configured();p["legacy_disposition"]="restore-old-accounts"
        self.assertTrue(validate(p)[0])

    def test_origin_mismatch_denied(self):
        p=self.configured();p["target"]["api_origin"]="https://"+"b"*20+".supabase.co"
        self.assertTrue(validate(p)[0])

    def test_wildcard_redirect_denied(self):
        p=self.configured();p["auth"]["allow_wildcard_redirects"]=True
        self.assertTrue(validate(p)[0])

    def test_private_schema_denied(self):
        p=self.configured();p["data_api"]["exposed_schemas"].append("foundation_private")
        self.assertTrue(validate(p)[0])

    def test_old_backup_is_not_fresh_gate(self):
        p=self.configured();p["gates"]={key:True for key in GATES}
        self.assertEqual(validate(p),([],[]))
        p["gates"]["backup_restore_verified"]=True
        self.assertTrue(validate(p)[0])

    def test_no_keys_in_plan(self):
        p=self.configured();p["target"]["secret"]="placeholder"
        self.assertTrue(validate(p)[0])

    def test_manifest_contains_only_reviewed_install_steps(self):
        m=build()
        self.assertEqual([s["path"] for s in m["steps"]],["bootstrap.sql","writer-role.sql","writer-auth-grants.sql","operations.sql"])
        self.assertTrue(all(len(s["sha256"])==64 for s in m["steps"]))
        self.assertFalse(m["contains_synthetic_fixtures"])
        self.assertFalse(m["catalogue_publication_authorized"])
        self.assertFalse(m["hosted_grant_feasibility_verified"])
        self.assertNotIn("auth-fixture.sql",json.dumps(m))
        self.assertNotIn("cse-test-publish.sql",json.dumps(m))

if __name__=="__main__":
    unittest.main()
