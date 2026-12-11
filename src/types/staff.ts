export type StaffRiskStudentRecord = {
  student_id: string;
  student_name: string;
  nis: string;
  class_name: string;
  occurrences: number;
};

export type StaffAttendanceSummary = {
  present: number;
  permission: number;
  sick: number;
  alpha: number;
  repeated_alpha: StaffRiskStudentRecord[];
};

export type StaffHomeroomContext = {
  assignment_id: string;
  teacher_id: string;
  class_id: string;
  class_name: string;
  school_year_id: string;
  school_year_name: string;
  is_active: boolean;
};

import type { AttendanceLocationEvidence } from "@/types/location";

export type StaffSubmission = AttendanceLocationEvidence & {
  id: string;
  student_id: string;
  student_name: string;
  nis: string;
  class_id?: string;
  class_name?: string;
  type: string;
  reason: string;
  attachment?: string;
  status: string;
  reviewed_by?: string;
  reviewed_by_name?: string;
  review_note?: string;
  reviewed_at?: string;
  created_at?: string;
  updated_at?: string;
};

export type StaffSubmissionCounts = {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  with_attachment: number;
};

export type StaffHomeroomDashboard = {
  homeroom: StaffHomeroomContext;
  total_students: number;
  today: StaffAttendanceSummary;
  students_needing_attention: StaffRiskStudentRecord[];
  recent_submissions: StaffSubmission[];
};

export type StaffStudentSummary = {
  id: string;
  user_id: string;
  name: string;
  nis: string;
  nisn?: string;
  gender?: string;
  class_id?: string;
  class_name?: string;
  school_unit_id?: string;
  school_unit_code?: string;
  school_year_id?: string;
  school_year_name?: string;
  membership_id?: string;
  membership_status?: string;
  is_active: boolean;
  present_count: number;
  permission_count: number;
  sick_count: number;
  alpha_count: number;
};

export type StaffAttendanceRecord = AttendanceLocationEvidence & {
  id: string;
  student_id: string;
  student_name: string;
  nis: string;
  gender?: string;
  class_id: string;
  class_name: string;
  school_unit_id: string;
  school_unit_code: string;
  major_id: string;
  major_code: string;
  school_year_id: string;
  school_year_name: string;
  attendance_date: string;
  check_in_at?: string;
  status: string;
  effective_status?: string;
  correction_only?: boolean;
  rapor_correction?: {
    source_status: string;
    effective_status: string;
    source_kind: string;
    reason: string;
    source_reference?: string;
    actor_name?: string;
    applied_at: string;
    digital_conflict?: boolean;
  };
  photo_url?: string;
  notes?: string;
  verified_by?: string;
  verified_by_role?: string;
  verified_at?: string;
  verification_note?: string;
  status_changed?: boolean;
  previous_status?: string;
  status_changed_by?: string;
  status_changed_by_role?: string;
  status_changed_at?: string;
};

export type StaffHomeroomAttendanceOverview = {
  homeroom: StaffHomeroomContext;
  date: string;
  status_filter?: string;
  query?: string;
  summary: StaffAttendanceSummary;
  records: StaffAttendanceRecord[];
};

export type StaffAttendanceReviewPayload = {
  status: string;
  verification_note: string;
};

export type StaffManualAttendancePayload = StaffAttendanceReviewPayload & {
  student_id: string;
  attendance_date: string;
};

export type StaffHomeroomStudentDetail = {
  student: StaffStudentSummary;
  attendance_summary: StaffAttendanceSummary;
  attendance_period?: {
    total: number;
    from_date?: string;
    until_date?: string;
  };
  recent_attendance: StaffAttendanceRecord[];
  recent_submissions: StaffSubmission[];
};

export type StaffHomeroomSubmissionOverview = {
  homeroom: StaffHomeroomContext;
  status_filter?: string;
  type_filter?: string;
  query?: string;
  counts: StaffSubmissionCounts;
  records: StaffSubmission[];
};

export type StaffBKClassSummary = {
  class_id: string;
  class_name: string;
  school_unit_id: string;
  school_unit_code: string;
  school_year_id?: string;
  school_year_name?: string;
};

export type StaffStudentOverviewCounts = {
  total: number;
  active: number;
  need_attention: number;
  total_alpha: number;
  with_counseling_notes: number;
};

export type StaffCounselingNote = {
  id: string;
  student_id: string;
  student_name: string;
  nis: string;
  class_id?: string;
  class_name?: string;
  created_by: string;
  created_by_name?: string;
  title: string;
  note: string;
  created_at?: string;
  updated_at?: string;
};

export type StaffCounselingOverviewCount = {
  total_notes: number;
  students_covered: number;
  classes_covered: number;
  recent_week_notes: number;
};

export type StaffBKDashboard = {
  total_students: number;
  students_need_attention: number;
  total_counseling_notes: number;
  pending_submissions: number;
  today: StaffAttendanceSummary;
  top_risk_students: StaffRiskStudentRecord[];
  recent_submissions: StaffSubmission[];
  recent_counseling_notes: StaffCounselingNote[];
  classes: StaffBKClassSummary[];
};

export type StaffBKStudentsOverview = {
  class_filter?: string;
  risk_filter?: string;
  query?: string;
  counts: StaffStudentOverviewCounts;
  students: StaffStudentSummary[];
  classes: StaffBKClassSummary[];
};

export type StaffBKStudentDetail = {
  student: StaffStudentSummary;
  attendance_summary: StaffAttendanceSummary;
  recent_attendance: StaffAttendanceRecord[];
  recent_submissions: StaffSubmission[];
  counseling_notes: StaffCounselingNote[];
};

export type StaffBKAttendanceOverview = {
  date: string;
  status_filter?: string;
  class_filter?: string;
  query?: string;
  summary: StaffAttendanceSummary;
  records: StaffAttendanceRecord[];
  classes: StaffBKClassSummary[];
};

export type StaffBKCounselingOverview = {
  class_filter?: string;
  student_id?: string;
  query?: string;
  counts: StaffCounselingOverviewCount;
  records: StaffCounselingNote[];
  classes: StaffBKClassSummary[];
  students: StaffStudentSummary[];
};

export type StaffBKSubmissionOverview = {
  status_filter?: string;
  type_filter?: string;
  class_filter?: string;
  query?: string;
  counts: StaffSubmissionCounts;
  records: StaffSubmission[];
  classes: StaffBKClassSummary[];
};

// ─── Guru Mapel Types ───────────────────────────────────────────────────────

export type StaffTeacherMe = {
  user_id: string;
  teacher_id: string;
  name: string;
  username?: string;
  gender?: string;
  is_homeroom_teacher: boolean;
  has_subject_assignments: boolean;
  active_homeroom?: StaffHomeroomContext;
};

export type StaffSubjectSchedule = {
  id: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  class_id: string;
  class_name: string;
  school_unit_id?: string;
  school_unit_code?: string;
  effective_from?: string;
  effective_until?: string;
  is_active: boolean;
};

export type StaffSubjectAssignment = {
  id: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  /** @deprecated Current class data comes from schedules/classes. */
  class_id?: string;
  /** @deprecated Current class data comes from schedules/classes. */
  class_name?: string;
  classes: Array<{
    id: string;
    name: string;
    school_unit_id?: string;
    school_unit_code?: string;
  }>;
  school_year_id: string;
  school_year_name: string;
  school_unit_id: string;
  school_unit_code: string;
  assignment_role: string;
  is_primary: boolean;
  effective_from?: string;
  effective_until?: string;
  is_active: boolean;
  schedules: StaffSubjectSchedule[];
};

export type StaffSubjectCurrentSession = {
  session_id: string;
  assignment: StaffSubjectAssignment;
  schedule_id: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  tanggal: string;
  status: string;
  topic?: string;
  notes?: string;
  opened_at?: string;
  closed_at?: string;
  divalidasi_oleh?: string;
  divalidasi_at?: string;
  opened_late: boolean;
};

export type StaffSubjectScheduleDayStatus = {
  date: string;
  is_school_day: boolean;
  holiday_name?: string;
  holiday_type?: string;
};

export type StaffSubjectAttendanceRecord = {
  student_id: string;
  student_name: string;
  nis: string;
  status_pagi: string;
  status_mapel: string;
  keterangan?: string;
  foto_url?: string;
  is_editable: boolean;
  is_edited: boolean;
  override_id?: string;
  alasan_edit?: string;
};

export type StaffSubjectAttendanceOverview = {
  session: StaffSubjectCurrentSession;
  records: StaffSubjectAttendanceRecord[];
};

export type StaffSubjectValidationPayload = {
  session_id: string;
  topic?: string;
  notes?: string;
  overrides: {
    student_id: string;
    status: string;
    keterangan: string;
    foto_url: string;
    alasan_edit?: string;
  }[];
};

export type StaffSubjectSessionDraftPayload = {
  topic: string;
  notes: string;
  overrides: StaffSubjectValidationPayload["overrides"];
};

export type StaffOpenLateSubjectSessionPayload = {
  assignment_id: string;
  schedule_id: string;
  tanggal: string;
};

export type StaffSubjectOverridePayload = {
  session_id: string;
  student_id: string;
  status: string;
  keterangan: string;
  foto_url: string;
  alasan_koreksi: string;
};

export type StaffSubjectRecapStudentRow = {
  student_id: string;
  student_name: string;
  nis: string;
  class_id: string;
  class_name: string;
  hadir: number;
  izin: number;
  sakit: number;
  alfa: number;
};

export type StaffSubjectRecap = {
  assignment: StaffSubjectAssignment;
  total_pertemuan: number;
  period_start?: string;
  period_end?: string;
  students: StaffSubjectRecapStudentRow[];
};

export type StaffSubjectSessionListItem = {
  session_id: string;
  is_recorded: boolean;
  schedule_id: string;
  class_id: string;
  class_name: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  tanggal: string;
  status: string;
  topic?: string;
  notes?: string;
  opened_at?: string;
  closed_at?: string;
  divalidasi_oleh?: string;
  divalidasi_at?: string;
  can_open_late: boolean;
  opened_late: boolean;
  hadir: number;
  izin: number;
  sakit: number;
  alfa: number;
};

export type StaffSubjectSessionList = {
  assignment: StaffSubjectAssignment;
  sessions: StaffSubjectSessionListItem[];
};
