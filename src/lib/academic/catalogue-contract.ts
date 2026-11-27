export type CatalogueVerificationStatus =
  | "verified"
  | "pending"
  | "disputed"
  | "rejected"
  | "unverified"
  | "unavailable";

export interface CatalogueSource {
  id: string;
  name: string;
  url: string | null;
}

export interface CatalogueRevision {
  id: string;
  version: number;
  publishedAt: string | null;
  verificationStatus: CatalogueVerificationStatus;
  sources: CatalogueSource[];
}

export interface CatalogueRegulation {
  id: string;
  code: string;
  name: string;
  effectiveFrom: string;
  verificationStatus: CatalogueVerificationStatus;
  sources: CatalogueSource[];
}

export interface CatalogueProgramme {
  id: string;
  code: string;
  name: string;
  universityName: string;
  verificationStatus: CatalogueVerificationStatus;
  sources: CatalogueSource[];
}

export interface CatalogueBranch {
  id: string;
  code: string;
  name: string;
  verificationStatus: CatalogueVerificationStatus;
  sources: CatalogueSource[];
  revisions: CatalogueRevision[];
}

export interface CatalogueSemester {
  number: number;
  verificationStatus: CatalogueVerificationStatus;
  sources: CatalogueSource[];
}

export interface CatalogueSubject {
  id: string;
  code: string;
  name: string;
  credits: number;
  semester: number;
  isMandatory: boolean;
  effectiveFrom: string;
  category: null;
  categoryVerificationStatus: "unavailable";
  verificationStatus: CatalogueVerificationStatus;
  verification: {
    identity: CatalogueVerificationStatus;
    curriculum: CatalogueVerificationStatus;
    regulation: CatalogueVerificationStatus;
  };
  sources: CatalogueSource[];
}

export interface CatalogueListResponse<T> {
  data: T[];
  meta: {
    count: number;
    availability: "available" | "unavailable";
  };
}

export interface CatalogueErrorResponse {
  error: {
    code: string;
    message: string;
  };
}
