export type TimetableView = "week" | "day";

export interface TimetableEntry {
  id: string;
  subjectId: string;
  weekday: number;
  startTime: string;
  endTime: string | null;
  location: string | null;
  origin: "illustrative-demo";
  verificationStatus: "illustrative";
}
