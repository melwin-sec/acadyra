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

export class AttendanceDateOutsideEnrollmentError extends Error {
  constructor() {
    super("The session date is outside the academic term or enrollment.");
    this.name = "AttendanceDateOutsideEnrollmentError";
  }
}

export class AttendanceRecordNotFoundError extends Error {
  constructor() {
    super("The attendance record was not found.");
    this.name = "AttendanceRecordNotFoundError";
  }
}
