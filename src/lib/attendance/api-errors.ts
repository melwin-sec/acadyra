export class AttendanceSubjectNotFoundError extends Error {
  constructor() {
    super("The student subject enrollment was not found.");
    this.name = "AttendanceSubjectNotFoundError";
  }
}

export class AttendanceSessionCancelledError extends Error {
  constructor() {
    super("The class session has been cancelled.");
    this.name = "AttendanceSessionCancelledError";
  }
}

export class AttendanceFutureDateError extends Error {
  constructor() {
    super("Attendance cannot be recorded for a future date.");
    this.name = "AttendanceFutureDateError";
  }
}

export class DuplicateAttendanceError extends Error {
  constructor() {
    super("Attendance is already recorded for this subject, date and period.");
    this.name = "DuplicateAttendanceError";
  }
}

export class AttendanceSelectionPendingError extends Error {
  constructor() {
    super(
      "Finish your current semester subject choices before marking attendance.",
    );
    this.name = "AttendanceSelectionPendingError";
  }
}

export class AttendanceRecordNotFoundError extends Error {
  constructor() {
    super("The attendance record was not found.");
    this.name = "AttendanceRecordNotFoundError";
  }
}
export class AttendanceBaselineOverlapError extends Error {
  constructor() {
    super("This date is included in your attendance baseline. Choose a date after the cutoff.");
  }
}
