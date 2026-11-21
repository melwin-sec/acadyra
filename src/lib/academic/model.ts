export type AcademicVerificationStatus =
  | "verified"
  | "unverified"
  | "illustrative"
  | "unavailable";

export type AcademicCatalogueAvailability =
  | "available"
  | "partial"
  | "unavailable";

export interface AcademicSourceReference {
  id: string;
  title: string;
  publisher: string | null;
  url: string | null;
  effectivePeriod: string | null;
}

export interface AcademicFact<Value> {
  value: Value | null;
  verificationStatus: AcademicVerificationStatus;
  sourceIds: readonly string[];
}

export interface AcademicContext {
  scheme: AcademicFact<string>;
  programme: AcademicFact<string>;
  branch: AcademicFact<string>;
  semester: AcademicFact<string>;
}

export interface AcademicScheme {
  id: string;
  code: AcademicFact<string>;
  title: AcademicFact<string>;
  effectivePeriod: AcademicFact<string>;
  verificationStatus: AcademicVerificationStatus;
  sourceIds: readonly string[];
}

export interface AcademicProgramme {
  id: string;
  schemeId: string | null;
  title: AcademicFact<string>;
  branch: AcademicFact<string>;
  effectivePeriod: AcademicFact<string>;
  verificationStatus: AcademicVerificationStatus;
  sourceIds: readonly string[];
}

export interface AcademicSemester {
  id: string;
  programmeId: string;
  number: AcademicFact<number>;
  title: AcademicFact<string>;
  effectivePeriod: AcademicFact<string>;
  verificationStatus: AcademicVerificationStatus;
  sourceIds: readonly string[];
}

export interface AcademicSubject {
  id: string;
  schemeId: string | null;
  programmeId: string | null;
  semesterId: string | null;
  code: AcademicFact<string>;
  title: AcademicFact<string>;
  credits: AcademicFact<number>;
  category: AcademicFact<string>;
  effectivePeriod: AcademicFact<string>;
  verificationStatus: AcademicVerificationStatus;
  sourceIds: readonly string[];
}

export interface AcademicCatalogue {
  availability: AcademicCatalogueAvailability;
  sources: readonly AcademicSourceReference[];
  schemes: readonly AcademicScheme[];
  programmes: readonly AcademicProgramme[];
  semesters: readonly AcademicSemester[];
  subjects: readonly AcademicSubject[];
}
