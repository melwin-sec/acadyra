
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "attendance": {
                  Row: {
                    "attendance_date": string,"created_at": string,"end_period": number | null,"end_time": string | null,"id": string,"notes": string | null,"original_request": Json | null,"request_key": string,"session_units": number | null,"source": string,"start_period": number | null,"start_time": string | null,"status": string,"student_semester_id": string,"student_subject_id": string,"units": number,"updated_at": string,"user_id": string,"void_reason": string | null,"voided_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attendance_date": string,"created_at"?: string,"end_period"?: number | null,"end_time"?: string | null,"id"?: string,"notes"?: string | null,"original_request"?: Json | null,"request_key": string,"session_units"?: number | null,"source": string,"start_period"?: number | null,"start_time"?: string | null,"status": string,"student_semester_id": string,"student_subject_id": string,"units": number,"updated_at"?: string,"user_id": string,"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Update: {
                    "attendance_date"?: string,"created_at"?: string,"end_period"?: number | null,"end_time"?: string | null,"id"?: string,"notes"?: string | null,"original_request"?: Json | null,"request_key"?: string,"session_units"?: number | null,"source"?: string,"start_period"?: number | null,"start_time"?: string | null,"status"?: string,"student_semester_id"?: string,"student_subject_id"?: string,"units"?: number,"updated_at"?: string,"user_id"?: string,"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_student_subject_id_student_semester_id_user_id_fkey"
      columns: ["student_subject_id","student_semester_id","user_id"]
isOneToOne: false
      referencedRelation: "student_subjects"
      referencedColumns: ["id","student_semester_id","user_id"]
    }
                  ]
                },"attendance_baselines": {
                  Row: {
                    "attended_classes": number,"cutoff_date": string,"id": string,"student_subject_id": string,"total_classes": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attended_classes": number,"cutoff_date": string,"id"?: string,"student_subject_id": string,"total_classes": number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "attended_classes"?: number,"cutoff_date"?: string,"id"?: string,"student_subject_id"?: string,"total_classes"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_baselines_student_subject_id_user_id_fkey"
      columns: ["student_subject_id","user_id"]
isOneToOne: false
      referencedRelation: "student_subjects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"attendance_changes": {
                  Row: {
                    "actor_user_id": string,"attendance_id": string | null,"baseline_id": string | null,"change_type": string,"created_at": string,"id": string,"new_values": NonNullable<Json>,"previous_values": NonNullable<Json>,"reason": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_user_id": string,"attendance_id"?: string | null,"baseline_id"?: string | null,"change_type": string,"created_at"?: string,"id"?: string,"new_values": NonNullable<Json>,"previous_values": NonNullable<Json>,"reason": string,"user_id": string
                  }
                  Update: {
                    "actor_user_id"?: string,"attendance_id"?: string | null,"baseline_id"?: string | null,"change_type"?: string,"created_at"?: string,"id"?: string,"new_values"?: NonNullable<Json>,"previous_values"?: NonNullable<Json>,"reason"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_changes_actor_user_id_fkey"
      columns: ["actor_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_changes_attendance_id_user_id_fkey"
      columns: ["attendance_id","user_id"]
isOneToOne: false
      referencedRelation: "attendance"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "attendance_changes_baseline_id_user_id_fkey"
      columns: ["baseline_id","user_id"]
isOneToOne: false
      referencedRelation: "attendance_baselines"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"branches": {
                  Row: {
                    "catalogue_metadata": NonNullable<Json>,"catalogue_status": string,"code": string,"id": string,"is_active": boolean,"name": string,"source_file": string | null,"source_sha256": string | null,"source_verification": string
                  }
                  ComputedFields: never
                  Insert: {
                    "catalogue_metadata"?: NonNullable<Json>,"catalogue_status"?: string,"code": string,"id"?: string,"is_active"?: boolean,"name": string,"source_file"?: string | null,"source_sha256"?: string | null,"source_verification"?: string
                  }
                  Update: {
                    "catalogue_metadata"?: NonNullable<Json>,"catalogue_status"?: string,"code"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"source_file"?: string | null,"source_sha256"?: string | null,"source_verification"?: string
                  }
                  Relationships: [
                    
                  ]
                },"curriculum": {
                  Row: {
                    "allocation_type": string,"attendance_mode": string | null,"auto_enroll_candidate": boolean,"branch_id": string,"credit_value_kind": string,"credits": number | null,"id": string,"is_active": boolean,"maximum_selections": number,"minimum_selections": number,"required_companion_ids": (string)[],"rotation_key": string | null,"selection_slot": string | null,"semester": number,"source_course_kind": string | null,"source_metadata": NonNullable<Json>,"source_page": number | null,"source_reference": string,"source_status": string,"subject_id": string,"weekly_hours": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "allocation_type": string,"attendance_mode"?: string | null,"auto_enroll_candidate"?: boolean,"branch_id": string,"credit_value_kind"?: string,"credits"?: number | null,"id"?: string,"is_active"?: boolean,"maximum_selections"?: number,"minimum_selections"?: number,"required_companion_ids"?: (string)[],"rotation_key"?: string | null,"selection_slot"?: string | null,"semester": number,"source_course_kind"?: string | null,"source_metadata"?: NonNullable<Json>,"source_page"?: number | null,"source_reference": string,"source_status"?: string,"subject_id": string,"weekly_hours"?: number | null
                  }
                  Update: {
                    "allocation_type"?: string,"attendance_mode"?: string | null,"auto_enroll_candidate"?: boolean,"branch_id"?: string,"credit_value_kind"?: string,"credits"?: number | null,"id"?: string,"is_active"?: boolean,"maximum_selections"?: number,"minimum_selections"?: number,"required_companion_ids"?: (string)[],"rotation_key"?: string | null,"selection_slot"?: string | null,"semester"?: number,"source_course_kind"?: string | null,"source_metadata"?: NonNullable<Json>,"source_page"?: number | null,"source_reference"?: string,"source_status"?: string,"subject_id"?: string,"weekly_hours"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "curriculum_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "curriculum_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "admission_year": number | null,"college_name": string | null,"created_at": string,"default_attendance_target": number,"full_name": string,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admission_year"?: number | null,"college_name"?: string | null,"created_at"?: string,"default_attendance_target"?: number,"full_name": string,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "admission_year"?: number | null,"college_name"?: string | null,"created_at"?: string,"default_attendance_target"?: number,"full_name"?: string,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"student_semesters": {
                  Row: {
                    "archived_at": string | null,"branch_id": string,"created_at": string,"end_date": string | null,"id": string,"period_timings": Json | null,"semester": number,"start_date": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"branch_id": string,"created_at"?: string,"end_date"?: string | null,"id"?: string,"period_timings"?: Json | null,"semester": number,"start_date"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"branch_id"?: string,"created_at"?: string,"end_date"?: string | null,"id"?: string,"period_timings"?: Json | null,"semester"?: number,"start_date"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_semesters_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_semesters_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"student_subjects": {
                  Row: {
                    "attendance_target": number,"branch_id": string,"code": string | null,"color": string | null,"counting_mode": string,"created_at": string,"curriculum_id": string | null,"id": string,"name": string,"semester": number,"short_name": string | null,"source": string,"status": string,"student_semester_id": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attendance_target"?: number,"branch_id": string,"code"?: string | null,"color"?: string | null,"counting_mode"?: string,"created_at"?: string,"curriculum_id"?: string | null,"id"?: string,"name": string,"semester": number,"short_name"?: string | null,"source": string,"status"?: string,"student_semester_id": string,"type": string,"user_id": string
                  }
                  Update: {
                    "attendance_target"?: number,"branch_id"?: string,"code"?: string | null,"color"?: string | null,"counting_mode"?: string,"created_at"?: string,"curriculum_id"?: string | null,"id"?: string,"name"?: string,"semester"?: number,"short_name"?: string | null,"source"?: string,"status"?: string,"student_semester_id"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_subjects_curriculum_id_branch_id_semester_fkey"
      columns: ["curriculum_id","branch_id","semester"]
isOneToOne: false
      referencedRelation: "curriculum"
      referencedColumns: ["id","branch_id","semester"]
    },{
      foreignKeyName: "student_subjects_student_semester_id_user_id_branch_id_sem_fkey"
      columns: ["student_semester_id","user_id","branch_id","semester"]
isOneToOne: false
      referencedRelation: "student_semesters"
      referencedColumns: ["id","user_id","branch_id","semester"]
    }
                  ]
                },"subjects": {
                  Row: {
                    "code": string,"id": string,"is_active": boolean,"name": string,"short_name": string | null,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"id"?: string,"is_active"?: boolean,"name": string,"short_name"?: string | null,"type": string
                  }
                  Update: {
                    "code"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"short_name"?: string | null,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"timetable": {
                  Row: {
                    "created_at": string,"day_of_week": number,"end_period": number,"id": string,"start_period": number,"student_semester_id": string,"student_subject_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day_of_week": number,"end_period": number,"id"?: string,"start_period": number,"student_semester_id": string,"student_subject_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"day_of_week"?: number,"end_period"?: number,"id"?: string,"start_period"?: number,"student_semester_id"?: string,"student_subject_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "timetable_student_subject_id_student_semester_id_user_id_fkey"
      columns: ["student_subject_id","student_semester_id","user_id"]
isOneToOne: false
      referencedRelation: "student_subjects"
      referencedColumns: ["id","student_semester_id","user_id"]
    }
                  ]
                },"timetable_exceptions": {
                  Row: {
                    "created_at": string,"end_period": number | null,"exception_date": string,"id": string,"reason": string | null,"start_period": number | null,"student_semester_id": string,"student_subject_id": string | null,"type": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_period"?: number | null,"exception_date": string,"id"?: string,"reason"?: string | null,"start_period"?: number | null,"student_semester_id": string,"student_subject_id"?: string | null,"type": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"end_period"?: number | null,"exception_date"?: string,"id"?: string,"reason"?: string | null,"start_period"?: number | null,"student_semester_id"?: string,"student_subject_id"?: string | null,"type"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "timetable_exceptions_student_semester_id_user_id_fkey"
      columns: ["student_semester_id","user_id"]
isOneToOne: false
      referencedRelation: "student_semesters"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "timetable_exceptions_student_subject_id_student_semester_i_fkey"
      columns: ["student_subject_id","student_semester_id","user_id"]
isOneToOne: false
      referencedRelation: "student_subjects"
      referencedColumns: ["id","student_semester_id","user_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "foundation_mutate":
{ Args: { "p_action": string,"p_args": Json }; Returns: Json
                           },
"foundation_rotation_suggestions":
{ Args: { "p_branch": string,"p_semester": number }; Returns: {
              "curriculum_id": string,"rotation_key": string,"subject_code": string,"suggested": boolean
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
