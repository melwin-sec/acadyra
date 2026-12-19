import {countsFor,type AttendanceRow,type Baseline} from "./attendance";
/** Read-only breakdown consistent with countsFor's baseline cutoff and void rules. */
export function attendanceProvenance(rows:AttendanceRow[],baseline:Baseline|null){
 const eligible=rows.filter(row=>!row.voided_at&&(!baseline||row.attendance_date>baseline.cutoff_date));
 const present=eligible.filter(row=>row.status==="present"||row.status==="late").reduce((sum,row)=>sum+row.units,0);
 const absent=eligible.filter(row=>row.status==="absent").reduce((sum,row)=>sum+row.units,0);
 const counts=countsFor(rows,baseline);
 return {counts,baselineAttended:baseline?.attended_classes??0,baselineTotal:baseline?.total_classes??0,recordedPresent:present,recordedAbsent:absent,ignoredRows:rows.length-eligible.length,hasBaseline:baseline!==null};
}
