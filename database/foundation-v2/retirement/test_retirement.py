import json
import unittest
from pathlib import Path
from check_retirement import validate,stamp,GATES,PRE,LEGACY,no_duplicates
from rollback_review import review_rollback

NOW=stamp("2027-02-15T00:00:00Z")
class RetirementTests(unittest.TestCase):
    def setUp(self):
        self.plan=json.loads(Path(__file__).with_name("retirement-plan.example.json").read_text())
    def complete(self):
        p=self.plan
        p.update(candidate_project_ref="a"*20,legacy_deployment={"id":"dpl_legacyfixture","commit":"1"*40},
                 candidate_deployment={"id":"dpl_candidatefixture","commit":"2"*40},
                 cutover_at="2027-01-01T00:00:00Z",retention_days=30,open_incidents=0,
                 unreconciled_records=0,active_legacy_writers=0)
        p["evidence"]={key:{"record_id":"EV-"+str(i).zfill(3),"sha256":"a"*64,
                            "reviewed_at":"2026-12-31T00:00:00Z" if key in PRE else "2027-02-14T00:00:00Z"}
                       for i,key in enumerate(GATES)}
        return p
    def test_empty_template_blocked(self):
        e,b=validate(self.plan,NOW);self.assertEqual(e,[]);self.assertGreater(len(b),len(GATES))
    def test_complete_metadata_only(self):
        self.assertEqual(validate(self.complete(),NOW),([],[]))
    def test_legacy_ref_blocked(self):
        p=self.complete();p["candidate_project_ref"]=LEGACY
        self.assertTrue(validate(p,NOW)[0])
    def test_same_deployment_blocked(self):
        p=self.complete();p["candidate_deployment"]=p["legacy_deployment"].copy()
        self.assertTrue(validate(p,NOW)[0])
    def test_open_incidents_unreconciled_or_writers_blocked(self):
        for field in ("open_incidents","unreconciled_records","active_legacy_writers"):
            p=self.complete();p[field]=1;self.assertIn(field+"_nonzero",validate(p,NOW)[1])
    def test_short_retention_invalid(self):
        p=self.complete();p["retention_days"]=1;self.assertTrue(validate(p,NOW)[0])
    def test_material_incident_resets_window(self):
        p=self.complete();p["last_material_incident_at"]="2027-02-01T00:00:00Z"
        e,b=validate(p,NOW);self.assertTrue(e);self.assertIn("observation_window_incomplete",b)
    def test_future_cutover_and_evidence_invalid(self):
        p=self.complete();p["cutover_at"]="2027-03-01T00:00:00Z";self.assertTrue(validate(p,NOW)[0])
        p=self.complete();p["evidence"][GATES[-1]]["reviewed_at"]="2027-03-01T00:00:00Z";self.assertTrue(validate(p,NOW)[0])
    def test_missing_evidence_blocked(self):
        p=self.complete();p["evidence"]["backup_restore_verified"]=None;self.assertIn("backup_restore_verified_missing",validate(p,NOW)[1])
    def test_late_pre_cutover_review_invalid(self):
        p=self.complete();p["evidence"]["backup_restore_verified"]["reviewed_at"]="2027-01-02T00:00:00Z";self.assertTrue(validate(p,NOW)[0])
    def test_final_review_cannot_predate_evidence(self):
        p=self.complete();p["evidence"]["retirement_review_approved"]["reviewed_at"]="2027-02-13T00:00:00Z";self.assertTrue(validate(p,NOW)[0])
    def test_bad_metadata_and_duplicate_fields(self):
        p=self.complete();p["evidence"]["backup_restore_verified"]["sha256"]="not a digest";self.assertTrue(validate(p,NOW)[0])
        with self.assertRaises(ValueError):no_duplicates([("mode","review-only"),("mode","delete")])
    def test_unknown_counts_and_boolean_counts(self):
        p=self.complete();p["active_legacy_writers"]=None;self.assertIn("active_legacy_writers_unknown",validate(p,NOW)[1])
        p["active_legacy_writers"]=False;self.assertTrue(validate(p,NOW)[0])

class RollbackTests(unittest.TestCase):
    def args(self):
        return dict(candidate_writes=0,unreconciled_changes=0,both_write_paths_frozen=True,
                    legacy_integrity_verified=True,legacy_release_pair_verified=True,
                    delta_replay_verified=False,incident_owner_approved=True)
    def test_zero_writes_review_only(self):
        self.assertEqual(review_rollback(**self.args()),"review_restore_legacy_pair")
    def test_unknown_or_live_writers_hold(self):
        for updates in ({"candidate_writes":None},{"candidate_writes":True},{"both_write_paths_frozen":False},
                        {"legacy_integrity_verified":False},{"legacy_release_pair_verified":False},{"incident_owner_approved":False}):
            self.assertEqual(review_rollback(**{**self.args(),**updates}),"hold_freeze_and_investigate")
    def test_new_writes_require_verified_replay(self):
        self.assertEqual(review_rollback(**{**self.args(),"candidate_writes":3}),"hold_reconcile_candidate_changes")
        self.assertEqual(review_rollback(**{**self.args(),"candidate_writes":3,"delta_replay_verified":True,"unreconciled_changes":1}),"hold_reconcile_candidate_changes")
        self.assertEqual(review_rollback(**{**self.args(),"candidate_writes":3,"delta_replay_verified":True}),"review_restore_legacy_pair")

if __name__=="__main__":unittest.main()
