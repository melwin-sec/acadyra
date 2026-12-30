/** APJAKTU revised B.Tech S2, AY 2026–27. Transcribed from numbered rows (pp. 3–4).
 * Supplied circular dated 2026-12-29, KTU/ASST3(ACADEMIC)/5074/2023.
 * University plan only: not a college timetable or evidence of attendance.
 */
export const KTU_S2_2027 = {
  published: "2026-12-29",
  academicYear: "2026–27",
  reference: "KTU/ASST3(ACADEMIC)/5074/2023",
  coverageStart: "2027-01-01",
  coverageEnd: "2027-06-30",
  classStart: "2027-01-12",
  classEnd: "2027-05-05",
  examStart: "2027-05-19",
  sourceWarning: "The May 5 row also mentions exams; May 19 is listed separately and in the event summary. Confirm with the university examination notification.",
} as const;

const numbered = [
  [1, [12,13,14,15,18,19,20,21,22]],
  [2, [1,2,3,4,5,8,9,10,11,12,15,16,17,18,19,22,23,24,25,26]],
  [3, [1,2,3,4,5,8,9,11,12,15,16,17,18,19,22,23,24,29,30,31]],
  [4, [1,2,5,6,7,8,9,12,13,16,19,20,21,22,23,26,27,28,29,30]],
  [5, [3,4,5]],
] as const;
export const KTU_S2_CLASS_DATES: readonly string[] = numbered.flatMap(([month, days]) =>
  days.map(day => "2027-" + String(month).padStart(2,"0") + "-" + String(day).padStart(2,"0")));
export const KTU_S2_HOLIDAYS: readonly { date: string; label: string; tentative?: boolean }[] = [
  {date:"2027-01-02",label:"Mannam Jayanti"},
  {date:"2027-01-26",label:"Republic Day"},
  {date:"2027-03-06",label:"Mahashivaratri"},
  {date:"2027-03-10",label:"Id-ul-Fitr (Ramzan)",tentative:true},
  {date:"2027-03-25",label:"Maundy Thursday"},
  {date:"2027-03-26",label:"Good Friday"},
  {date:"2027-04-14",label:"Ambedkar's Birthday"},
  {date:"2027-04-15",label:"Vishu"},
  {date:"2027-05-01",label:"May Day"},
  {date:"2027-05-17",label:"Bakrid"},
  {date:"2027-06-15",label:"Muharram"},
];
export const KTU_S2_EVENTS: readonly { date:string; end?:string; label:string }[] = [
  {date:"2027-01-12",label:"S2 classes commence"},
  {date:"2027-01-13",label:"Semester enrollment begins"},
  {date:"2027-01-18",label:"Semester enrollment ends"},
  {date:"2027-01-19",label:"Course selection and mapping begins"},
  {date:"2027-01-25",end:"2027-01-29",label:"CV camp"},
  {date:"2027-02-01",label:"First advisory meeting deadline"},
  {date:"2027-02-02",label:"Course selection and mapping ends"},
  {date:"2027-02-08",label:"Course selection and mapping corrections deadline"},
  {date:"2027-03-03",label:"First series test completion deadline"},
  {date:"2027-03-05",label:"Exam registration begins"},
  {date:"2027-03-16",label:"Second advisory meeting deadline"},
  {date:"2027-03-18",label:"Exam registration ends"},
  {date:"2027-03-19",label:"KTU midterm syllabus coverage survey"},
  {date:"2027-03-23",label:"College-level exam registration submission deadline"},
  {date:"2027-04-07",label:"KTU syllabus coverage survey 2"},
  {date:"2027-04-21",label:"Second series test completion deadline"},
  {date:"2027-04-22",label:"Mandatory end-semester student feedback"},
  {date:"2027-05-05",label:"Classes end; publish attendance and IA marks"},
  {date:"2027-05-07",label:"Attendance entry deadline on KTU portal"},
  {date:"2027-05-11",label:"Internal marks entry deadline on KTU portal"},
  {date:"2027-05-13",label:"Attendance and internal marks entry without fine deadline"},
  {date:"2027-05-19",label:"End-semester exams commence (source conflict; confirm notification)"},
];
export function ktuS2Available(semester:number, today:string, start:string|null=null, end:string|null=null) {
  return semester===2 && today>=KTU_S2_2027.published && today<=KTU_S2_2027.coverageEnd &&
    (!start || start<=KTU_S2_2027.classEnd) && (!end || end>=KTU_S2_2027.classStart);
}
export function ktuS2Day(date:string) {
  if(date<KTU_S2_2027.coverageStart || date>KTU_S2_2027.coverageEnd) return null;
  const classNumber=KTU_S2_CLASS_DATES.indexOf(date)+1;
  const holiday=KTU_S2_HOLIDAYS.find(h=>h.date===date);
  const events=KTU_S2_EVENTS.filter(e=>e.date<=date && date<=(e.end??e.date));
  const label=classNumber ? "University instructional day "+classNumber+" of "+KTU_S2_CLASS_DATES.length :
    holiday ? holiday.label+(holiday.tentative?" (tentative date)":"") :
    events.some(e=>e.label==="CV camp") ? "CV camp — no numbered classes" :
    date<KTU_S2_2027.classStart ? "Before S2 classes commence" :
    date>KTU_S2_2027.classEnd ? "After scheduled S2 classes conclude" : "No numbered instructional day";
  return {classNumber:classNumber||null,label,holiday,events};
}
