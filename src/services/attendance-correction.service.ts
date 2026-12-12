import { getUserErrorDetails, getUserErrorMessage } from "@/lib/user-error-message";
import { apiClient } from "@/services/api/client";
import type {
  AttendanceCorrectionCandidatesResponse,
  AttendanceCorrectionStatus,
  AttendanceCorrectionTicketDetail,
  AttendanceCorrectionTicketSummary,
} from "@/types/attendance-correction";

type ApiEnvelope<T> = { success: boolean; message: string; data: T };

export class TeacherAttendanceCorrectionRequestLookupError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "TeacherAttendanceCorrectionRequestLookupError";
  }
}

export class TeacherAttendanceCorrectionDecisionError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "TeacherAttendanceCorrectionDecisionError";
  }
}

function errorMessage(error: unknown, audience: "student" | "staff") {
  return getUserErrorMessage(error, audience);
}

export async function getStudentAttendanceCorrectionCandidates(params?: {
  class_id?: string;
  school_year_id?: string;
  semester?: 1 | 2;
}) {
  try {
    const response = await apiClient.get<
      ApiEnvelope<AttendanceCorrectionCandidatesResponse>
    >("/student/attendance/correction-candidates", { params });
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "student"));
  }
}

export async function getStudentAttendanceCorrectionRequests() {
  try {
    const response = await apiClient.get<
      ApiEnvelope<AttendanceCorrectionTicketSummary[]>
    >("/student/attendance/correction-requests");
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "student"));
  }
}

export async function createStudentAttendanceCorrectionRequest(payload: {
  request_key: string;
  class_id: string;
  school_year_id: string;
  semester: 1 | 2;
  reason: string;
  source_reference?: string;
  items: Array<{ date: string; status: AttendanceCorrectionStatus }>;
}) {
  try {
    const response = await apiClient.post<
      ApiEnvelope<AttendanceCorrectionTicketDetail>
    >("/student/attendance/correction-requests", payload);
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "student"));
  }
}

export async function getStudentAttendanceCorrectionRequest(id: string) {
  try {
    const response = await apiClient.get<
      ApiEnvelope<AttendanceCorrectionTicketDetail>
    >(`/student/attendance/correction-requests/${encodeURIComponent(id)}`);
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "student"));
  }
}

export async function addStudentAttendanceCorrectionComment(
  id: string,
  payload: { request_key: string; body: string },
) {
  try {
    const response = await apiClient.post<
      ApiEnvelope<AttendanceCorrectionTicketDetail>
    >(
      `/student/attendance/correction-requests/${encodeURIComponent(id)}/comments`,
      payload,
    );
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "student"));
  }
}

export async function getTeacherAttendanceCorrectionRequests(status = "") {
  try {
    const response = await apiClient.get<
      ApiEnvelope<AttendanceCorrectionTicketSummary[]>
    >("/teacher/homeroom/attendance-correction-requests", {
      params: status ? { status } : undefined,
    });
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "staff"));
  }
}

export async function getTeacherAttendanceCorrectionRequest(id: string) {
  try {
    const response = await apiClient.get<
      ApiEnvelope<AttendanceCorrectionTicketDetail>
    >(
      `/teacher/homeroom/attendance-correction-requests/${encodeURIComponent(id)}`,
    );
    return response.data.data;
  } catch (error) {
    const details = getUserErrorDetails(error, "staff");
    throw new TeacherAttendanceCorrectionRequestLookupError(
      details.message,
      details.status,
    );
  }
}

export async function addTeacherAttendanceCorrectionComment(
  id: string,
  payload: { request_key: string; body: string },
) {
  try {
    const response = await apiClient.post<
      ApiEnvelope<AttendanceCorrectionTicketDetail>
    >(
      `/teacher/homeroom/attendance-correction-requests/${encodeURIComponent(id)}/comments`,
      payload,
    );
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "staff"));
  }
}

export async function decideTeacherAttendanceCorrectionRequest(
  id: string,
  payload: {
    request_key: string;
    expected_version: number;
    approve_item_ids: string[];
    reject_items: Array<{ item_id: string; reason: string }>;
  },
) {
  try {
    const response = await apiClient.post<
      ApiEnvelope<AttendanceCorrectionTicketDetail>
    >(
      `/teacher/homeroom/attendance-correction-requests/${encodeURIComponent(id)}/decisions`,
      payload,
    );
    return response.data.data;
  } catch (error) {
    const details = getUserErrorDetails(error, "staff");
    throw new TeacherAttendanceCorrectionDecisionError(
      details.message,
      details.status,
    );
  }
}

