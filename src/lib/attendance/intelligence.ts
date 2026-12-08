/** Calculations operate on whole attendance units, not assumed lab hours. */
export interface AttendanceTotals {
  attended: number;
  conducted: number;
}

export interface AttendanceIntelligence {
  percentage: number | null;
  meetsTarget: boolean | null;
  safeAbsences: number | null;
  recoveryClasses: number | null;
  recoveryImpossible: boolean;
}

function assertTotals(totals: AttendanceTotals): void {
  if (
    !Number.isSafeInteger(totals.attended) ||
    !Number.isSafeInteger(totals.conducted) ||
    totals.attended < 0 ||
    totals.conducted < totals.attended
  ) {
    throw new RangeError("Attendance totals must be non-negative integers with attended no greater than conducted.");
  }
}

/** Integer targets and BigInt comparisons avoid rounded threshold decisions. */
export function attendanceIntelligence(
  totals: AttendanceTotals | null,
  target: number,
): AttendanceIntelligence {
  if (!Number.isInteger(target) || target < 75 || target > 100) {
    throw new RangeError("Attendance target must be a whole percentage between 75 and 100.");
  }
  if (totals === null) {
    return { percentage: null, meetsTarget: null, safeAbsences: null, recoveryClasses: null, recoveryImpossible: false };
  }
  assertTotals(totals);
  if (totals.conducted === 0) {
    return { percentage: null, meetsTarget: null, safeAbsences: null, recoveryClasses: null, recoveryImpossible: false };
  }
  const a = BigInt(totals.attended);
  const t = BigInt(totals.conducted);
  const r = BigInt(target);
  const hundred = BigInt(100);
  const zero = BigInt(0);
  const one = BigInt(1);
  const excess = hundred * a - r * t;
  const safeAbsences = excess > zero ? Number(excess / r) : 0;
  const recoveryImpossible = target === 100 && excess < zero;
  const deficit = -excess;
  const recoveryClasses = recoveryImpossible
    ? null
    : deficit <= zero
      ? 0
      : Number((deficit + (hundred - r) - one) / (hundred - r));
  return {
    percentage: (totals.attended / totals.conducted) * 100,
    meetsTarget: excess >= zero,
    safeAbsences,
    recoveryClasses,
    recoveryImpossible,
  };
}

export function simulateAttendance(
  totals: AttendanceTotals | null,
  attended: number,
  missed: number,
  target: number,
): AttendanceIntelligence {
  if (!Number.isSafeInteger(attended) || attended < 0 || !Number.isSafeInteger(missed) || missed < 0) {
    throw new RangeError("Future attendance counts must be non-negative integers.");
  }
  if (totals === null) return attendanceIntelligence(null, target);
  assertTotals(totals);
  return attendanceIntelligence({ attended: totals.attended + attended, conducted: totals.conducted + attended + missed }, target);
}
