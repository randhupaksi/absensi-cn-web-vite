import { apiClient } from "@/services/api/client";
import type {
  RaporClassCorrectionPayload,
  RaporClassCorrectionHistory,
  RaporHomeroomResponse,
  RaporSubjectRecap,
  TeacherRaporOptions,
} from "@/types/reports";
import { getUserErrorMessage } from "@/lib/user-error-message";

type ApiEnvelope<T> = { success: boolean; message: string; data: T };

function getErrorMessage(error: unknown) {
  return getUserErrorMessage(error, "staff");
}

export async function getTeacherRaporOptions() {
  try {
    const response = await apiClient.get<ApiEnvelope<TeacherRaporOptions>>(
      "/teacher/rapor/options",
      { skipGlobalSystemStatusHandling: true },
    );
    return response.data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function getTeacherRaporSubjectRecap(params: {
  assignment_id: string;
  semester: 1 | 2;
  class_id?: string;
  as_of_date?: string;
}) {
  try {
    const response = await apiClient.get<ApiEnvelope<RaporSubjectRecap>>(
      "/teacher/rapor/mapel",
      { params, skipGlobalSystemStatusHandling: true },
    );
    return response.data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function getTeacherRaporHomeroom(params?: {
  class_id?: string;
  school_year_id?: string;
  semester?: 1 | 2;
  as_of_date?: string;
}) {
  try {
    const response = await apiClient.get<ApiEnvelope<RaporHomeroomResponse>>(
      "/teacher/rapor/kelas",
      { params, skipGlobalSystemStatusHandling: true },
    );
    return response.data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function createTeacherRaporClassCorrections(
  payload: RaporClassCorrectionPayload,
) {
  try {
    const response = await apiClient.post<
      ApiEnvelope<{
        request_id: string;
        corrections: RaporClassCorrectionHistory[];
      }>
    >("/teacher/rapor/kelas/koreksi", payload, {
      skipGlobalSystemStatusHandling: true,
    });
    return response.data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}
