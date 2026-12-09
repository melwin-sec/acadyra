import copy
import json
import unittest
from pathlib import Path
from check_plan import validate, no_duplicates, LEGACY, GATES

HERE = Path(__file__).parent

class PlanTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((HERE/"target-plan.example.json").read_text())

    def configured(self):
        p = copy.deepcopy(self.plan)
        for name, ref in (("staging","a"*20),("production","b"*20)):
            p["targets"][name] = {"project_ref":ref,"api_origin":"https://"+ref+".supabase.co",
                                   "app_origin":"https://"+name+".acadyra-fixture.com"}
        return p

    def test_template_valid_but_blocked(self):
        errors, blockers = validate(self.plan)
        self.assertEqual(errors, [])
        self.assertEqual(len(blockers), 7)

    def test_configured_targets_still_blocked_by_gates(self):
        errors, blockers = validate(self.configured())
        self.assertEqual(errors, [])
        self.assertEqual(set(blockers), set(GATES))

    def test_legacy_target_denied(self):
        p = self.configured()
        p["targets"]["production"].update(project_ref=LEGACY,api_origin="https://"+LEGACY+".supabase.co")
        self.assertTrue(validate(p)[0])

    def test_cross_environment_denied(self):
        p = self.configured()
        p["targets"]["production"] = p["targets"]["staging"].copy()
        self.assertTrue(validate(p)[0])

    def test_api_mismatch_denied(self):
        p = self.configured()
        p["targets"]["production"]["api_origin"] = "https://"+"a"*20+".supabase.co"
        self.assertTrue(validate(p)[0])

    def test_origin_injection_denied(self):
        for origin in ("http://site.com","https://user:password@site.com","https://site.com/path",
                       "https://site.com?next=evil","https://*.site.com","https://127.0.0.1",
                       "https://site.local","https://site.com:443"):
            p = self.configured()
            p["targets"]["production"]["app_origin"] = origin
            self.assertTrue(validate(p)[0], origin)

    def test_unsafe_policies_denied(self):
        for field, key, value in (("auth","allow_anonymous",True),
                                  ("data_api","exposed_schemas",["public","foundation_private"]),
                                  ("deployment","production_branch","develop"),
                                  ("deployment","automatic_feature_deployments",True)):
            p = self.configured()
            p[field][key] = value
            self.assertTrue(validate(p)[0])

    def test_partial_and_extra_fields_denied(self):
        p = self.configured()
        p["targets"]["production"]["api_origin"] = None
        self.assertTrue(validate(p)[0])
        p = self.configured()
        p["targets"]["staging"]["secret"] = "placeholder"
        self.assertTrue(validate(p)[0])

    def test_gates_require_booleans(self):
        p = self.configured()
        p["gates"][GATES[0]] = "yes"
        self.assertTrue(validate(p)[0])

    def test_attested_shape_is_not_release_authorization(self):
        p = self.configured()
        p["gates"] = {k:True for k in GATES}
        self.assertEqual(validate(p), ([],[]))

    def test_duplicate_json_fields(self):
        with self.assertRaises(ValueError):
            no_duplicates([("mode","preparation-only"),("mode","apply")])

    def test_malformed_policies_rejected(self):
        for key in ("auth","data_api","deployment","gates","targets"):
            p = self.configured()
            p[key] = None
            self.assertTrue(validate(p)[0])

if __name__ == "__main__":
    unittest.main()
