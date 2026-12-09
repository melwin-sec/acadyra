"""Pure rollback decision table; no network, shell, or mutation."""
from typing import Literal

Decision=Literal["hold_freeze_and_investigate","hold_reconcile_candidate_changes","review_restore_legacy_pair"]

def review_rollback(*, candidate_writes:int|None, unreconciled_changes:int|None,
                    both_write_paths_frozen:bool, legacy_integrity_verified:bool,
                    legacy_release_pair_verified:bool, delta_replay_verified:bool,
                    incident_owner_approved:bool)->Decision:
    # Counts must be positively known. True is not an acceptable count.
    if any(type(n) is not int or n<0 for n in (candidate_writes,unreconciled_changes)):
        return "hold_freeze_and_investigate"
    if not all(flag is True for flag in (both_write_paths_frozen,legacy_integrity_verified,legacy_release_pair_verified,incident_owner_approved)):
        return "hold_freeze_and_investigate"
    if unreconciled_changes or (candidate_writes and delta_replay_verified is not True):
        return "hold_reconcile_candidate_changes"
    # Eligible only for manual review: never an execution/approval result.
    return "review_restore_legacy_pair"
