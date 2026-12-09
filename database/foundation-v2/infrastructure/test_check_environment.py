import json
import unittest
from pathlib import Path
from check_environment import validate_environment

class EnvironmentTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(Path(__file__).with_name("target-plan.example.json").read_text())
        self.plan["targets"]["staging"] = {
            "project_ref":"a"*20, "api_origin":"https://"+"a"*20+".supabase.co",
            "app_origin":"https://staging.acadyra-fixture.com"}
        self.env = {
            "ACADYRA_TARGET_ENVIRONMENT":"staging",
            "ACADYRA_TARGET_PROJECT_REF":"a"*20,
            "ACADYRA_TARGET_SUPABASE_URL":"https://"+"a"*20+".supabase.co",
            "ACADYRA_TARGET_APP_ORIGIN":"https://staging.acadyra-fixture.com",
            "ACADYRA_TARGET_SUPABASE_PUBLISHABLE_KEY":"sb_publishable_"+"x"*24,
        }
    def test_matching_fixture(self):
        self.assertEqual(validate_environment(self.plan,self.env),[])
    def test_mismatched_ref_or_url(self):
        for variable in ("ACADYRA_TARGET_PROJECT_REF","ACADYRA_TARGET_SUPABASE_URL","ACADYRA_TARGET_APP_ORIGIN"):
            self.assertTrue(validate_environment(self.plan,{**self.env,variable:"mismatch"}))
    def test_no_privileged_or_legacy_key(self):
        for key in ("","sb_secret_"+"x"*24,"eyJhbGci.abc.def"):
            self.assertTrue(validate_environment(self.plan,{**self.env,"ACADYRA_TARGET_SUPABASE_PUBLISHABLE_KEY":key}))
    def test_unconfigured_production(self):
        self.assertTrue(validate_environment(self.plan,{**self.env,"ACADYRA_TARGET_ENVIRONMENT":"production"}))
    def test_preview_variables_rejected(self):
        self.assertTrue(validate_environment(self.plan,{**self.env,"ACADYRA_FOUNDATION_PREVIEW":"1"}))

if __name__=="__main__":
    unittest.main()
