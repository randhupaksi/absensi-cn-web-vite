import axios from "axios";
import { getUserErrorMessage } from "@/lib/user-error-message";
import { apiClient } from "@/services/api/client";
import type {
  AdminAnnouncement,
  AnnouncementDraftPayload,
  AnnouncementPopupClaim,
  RecipientAnnouncement,
} from "@/types/announcement";

type ApiEnvelope<T> = { success: boolean; message: string; data: T };

function errorMessage(error: unknown, role: "admin" | "student" | "staff") {
  return getUserErrorMessage(error, role);
}

function isMissingAnnouncementCollection(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 404;
}

export async function getRecipientAnnouncements() {
  try {
    const response = await apiClient.get<ApiEnvelope<RecipientAnnouncement[]>>(
      "/announcements",
    );
    return response.data.data;
  } catch (error) {
    if (isMissingAnnouncementCollection(error)) return [];
    throw new Error(errorMessage(error, "student"));
  }
}

export async function getRecipientAnnouncement(id: string) {
  try {
    const response = await apiClient.get<ApiEnvelope<RecipientAnnouncement>>(
      `/announcements/${encodeURIComponent(id)}`,
    );
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "student"));
  }
}

export async function revalidateAnnouncementPopup(id: string) {
  try {
    const response = await apiClient.get<ApiEnvelope<RecipientAnnouncement>>(
      `/announcements/${encodeURIComponent(id)}`,
      { timeout: 5_000, skipGlobalStatusHandling: true },
    );
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "student"));
  }
}

export async function markRecipientAnnouncementRead(id: string) {
  try {
    const response = await apiClient.patch<
      ApiEnvelope<RecipientAnnouncement>
    >(`/announcements/${encodeURIComponent(id)}/read`);
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "student"));
  }
}

export async function claimAnnouncementPopup() {
  try {
    const response = await apiClient.post<ApiEnvelope<AnnouncementPopupClaim>>(
      "/announcements/popup-claim",
      undefined,
      { timeout: 5_000, skipGlobalStatusHandling: true },
    );
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "student"));
  }
}

export async function getAdminAnnouncements() {
  try {
    const response = await apiClient.get<ApiEnvelope<AdminAnnouncement[]>>(
      "/admin/announcements",
    );
    return response.data.data;
  } catch (error) {
    if (isMissingAnnouncementCollection(error)) return [];
    throw new Error(errorMessage(error, "admin"));
  }
}

export async function createAdminAnnouncementDraft(
  payload: AnnouncementDraftPayload,
) {
  try {
    const response = await apiClient.post<ApiEnvelope<AdminAnnouncement>>(
      "/admin/announcements",
      payload,
    );
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "admin"));
  }
}

export async function updateAdminAnnouncementDraft(
  id: string,
  payload: AnnouncementDraftPayload,
) {
  try {
    const response = await apiClient.patch<ApiEnvelope<AdminAnnouncement>>(
      `/admin/announcements/${encodeURIComponent(id)}`,
      payload,
    );
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "admin"));
  }
}

export async function publishAdminAnnouncement(id: string) {
  try {
    const response = await apiClient.post<ApiEnvelope<AdminAnnouncement>>(
      `/admin/announcements/${encodeURIComponent(id)}/publish`,
    );
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "admin"));
  }
}

export async function stopAdminAnnouncement(id: string) {
  try {
    const response = await apiClient.post<ApiEnvelope<AdminAnnouncement>>(
      `/admin/announcements/${encodeURIComponent(id)}/stop`,
    );
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "admin"));
  }
}

export async function deleteAdminAnnouncement(id: string) {
  try {
    const response = await apiClient.delete<ApiEnvelope<{ id: string }>>(
      `/admin/announcements/${encodeURIComponent(id)}`,
    );
    return response.data.data;
  } catch (error) {
    throw new Error(errorMessage(error, "admin"));
  }
}
