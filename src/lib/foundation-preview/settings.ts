export function readSettings(form:FormData){
 const name=form.get("name"), college=form.get("college"), admission=form.get("admission_year"), target=form.get("target");
 if(typeof name!=="string"||name.trim().length<2||name.trim().length>100||
    typeof college!=="string"||college.trim().length>150||
    typeof admission!=="string"||(admission!==""&&!/^20\d{2}$/.test(admission))||
    typeof target!=="string"||!/^\d{2,3}(?:\.\d{1,2})?$/.test(target))return null;
 const n=Number(target),year=admission===""?null:Number(admission);
 if(n<75||n>100||(year!==null&&(year<2000||year>new Date().getUTCFullYear()+1)))return null;
 return {full_name:name.trim(),college_name:college.trim()||null,admission_year:year,default_attendance_target:n};
}
