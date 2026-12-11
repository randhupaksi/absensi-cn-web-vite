import type { StaffSubjectAssignment } from "@/types/staff";

export type RaporPeriod = {
  school_year_id: string;
  school_year_name: string;
  semester: 1 | 2;
  period_start: string;
  period_end: string;
  date_from: string;
  date_to: string;
  as_of_date: string;
  is_provisional: boolean;
  is_available: boolean;
};

export type RaporCounts = {
  hadir: number;
  izin: number;
  sakit: number;
  alfa: number;
  perlu_dicek: number;
};

export type RaporHomeroomScope = {
  assignment_id: string;
  class_id: string;
  class_name: string;
  school_year_id: string;
  school_year_name: string;
  start_year: number;
  end_year: number;
  is_active: boolean;
};

export type RaporClassCorrectionHistory = {
  id: string;
  revision: number;
  source_kind: string;
  original_attendance_record_id?: string;
  original_status?: string;
  previous_status?: string;
  new_status: string;
  reason: string;
  source_reference?: string;
  actor_user_id: string;
  actor_name?: string;
  created_at: string;
};

export type RaporClassDay = {
  date: string;
  status: string;
  source: string;
  source_status?: string;
  effective_status?: string;
  attendance_record_id?: string;
  membership_verified: boolean;
  can_correct: boolean;
  digital_conflict: boolean;
  corrections: RaporClassCorrectionHistory[];
};

export type RaporClassStudent = {
  student_id: string;
  student_name: string;
  counts: RaporCounts;
  expected_days: number;
  history_verified: boolean;
  days: RaporClassDay[];
};

export type RaporClassPreview = {
  scope: RaporHomeroomScope;
  period: RaporPeriod;
  counts: RaporCounts;
  expected_attendance_days: number;
  unverified_membership_records: number;
  roster_history_incomplete: boolean;
  students: RaporClassStudent[];
};

export type RaporHomeroomResponse = {
  scopes: RaporHomeroomScope[];
  preview?: RaporClassPreview;
};

export type TeacherRaporOptions = {
  homeroom_scopes: RaporHomeroomScope[];
  subject_assignments: Array<{
    assignment_id: string;
    start_year: number;
    end_year: number;
  }>;
};

export type RaporSubjectSessionStudent = {
  student_id: string;
  status: string;
  source: string;
  verified: boolean;
  history_verified: boolean;
};

export type RaporSubjectSession = {
  session_id?: string;
  is_recorded: boolean;
  schedule_id: string;
  class_id: string;
  class_name: string;
  day: string;
  start_time: string;
  end_time: string;
  date: string;
  status: string;
  counted: boolean;
  cancelled: boolean;
  students: RaporSubjectSessionStudent[];
};

export type RaporSubjectStudent = {
  student_id: string;
  student_name: string;
  class_id: string;
  class_name: string;
  counts: RaporCounts;
  expected_sessions: number;
  history_verified: boolean;
};

export type RaporSubjectRecap = {
  assignment: StaffSubjectAssignment;
  period: RaporPeriod;
  counts: RaporCounts;
  has_schedule_data: boolean;
  schedule_count: number;
  total_sessions: number;
  counted_sessions: number;
  pending_sessions: number;
  cancelled_sessions: number;
  roster_history_incomplete: boolean;
  schedule_history_incomplete: boolean;
  students: RaporSubjectStudent[];
  sessions: RaporSubjectSession[];
};

export type RaporClassCorrectionPayload = {
  request_id: string;
  homeroom_assignment_id: string;
  student_id: string;
  semester: 1 | 2;
  corrections: Array<{
    attendance_date: string;
    status: "hadir" | "izin" | "sakit" | "alfa";
    reason: string;
    source_reference?: string;
  }>;
};
