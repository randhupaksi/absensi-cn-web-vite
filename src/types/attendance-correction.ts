export type AttendanceCorrectionStatus = "hadir" | "izin" | "sakit" | "alfa";

export type AttendanceCorrectionPeriod = {
  class_id: string;
  class_name: string;
  school_year_id: string;
  school_year_name: string;
  semester: 1 | 2;
  period_start: string;
  period_end: string;
  can_submit: boolean;
  unavailable_reason?: string;
};

export type AttendanceCorrectionCandidate = {
  date: string;
  membership_id: string;
  source_kind: string;
  source_status?: AttendanceCorrectionStatus | null;
  effective_status?: AttendanceCorrectionStatus | null;
  is_unconfirmed_alpha: boolean;
  can_submit: boolean;
  block_reason?: string;
  open_request_id?: string;
};

export type AttendanceCorrectionTicketSummary = {
  id: string;
  student_name?: string;
  homeroom_teacher_name?: string;
  class_id: string;
  class_name: string;
  school_year_id: string;
  school_year_name: string;
  semester: 1 | 2;
  reason: string;
  source_reference?: string;
  status: "menunggu" | "sebagian" | "diterima" | "ditolak" | "selesai";
  total_items: number;
  pending_items: number;
  approved_items: number;
  rejected_items: number;
  version: number;
  created_at: string;
  updated_at: string;
};

export type AttendanceCorrectionTicketItem = {
  id: string;
  date: string;
  source_kind: string;
  source_status?: AttendanceCorrectionStatus | null;
  effective_status?: AttendanceCorrectionStatus | null;
  requested_status: AttendanceCorrectionStatus;
  state: "menunggu" | "diterima" | "ditolak";
  decision_note?: string;
  decided_at?: string;
  correction_id?: string;
};

export type AttendanceCorrectionComment = {
  id: string;
  actor_side: "siswa" | "wali_kelas";
  actor_name: string;
  body: string;
  created_at: string;
};

export type AttendanceCorrectionTicketDetail = {
  ticket: AttendanceCorrectionTicketSummary;
  items: AttendanceCorrectionTicketItem[];
  comments: AttendanceCorrectionComment[];
  live_token?: string;
};

export type AttendanceCorrectionCandidatesResponse = {
  periods: AttendanceCorrectionPeriod[];
  candidates: AttendanceCorrectionCandidate[];
};

