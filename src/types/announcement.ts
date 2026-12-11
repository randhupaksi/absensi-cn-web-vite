export type AnnouncementAudience = "STUDENT" | "TEACHER" | "BOTH";
export type AnnouncementCategory = "SCHOOL_INFO" | "FEATURE_UPDATE";
export type AnnouncementStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "LIVE"
  | "ENDED"
  | "STOPPED";
export type AnnouncementValidityMode = "LIMITED" | "PERMANENT";
export type AnnouncementCTAKey = "DASHBOARD" | "SUPPORT" | "STUDENT_HISTORY";

export type AnnouncementCTA = {
  label: string;
  target_url: string;
};

export type AnnouncementDraftPayload = {
  title: string;
  body: string;
  audience: AnnouncementAudience;
  category: AnnouncementCategory;
  validity_mode: AnnouncementValidityMode;
  starts_at: string | null;
  ends_at: string | null;
  popup_limit: number;
  cta_key?: AnnouncementCTAKey;
  cta_label?: string;
};

export type AdminAnnouncement = AnnouncementDraftPayload & {
  id: string;
  status: AnnouncementStatus;
  created_by: string;
  created_at: string;
  published_by?: string | null;
  published_by_name?: string | null;
  published_at?: string | null;
  stopped_by?: string | null;
  stopped_by_name?: string | null;
  stopped_at?: string | null;
};

export type RecipientAnnouncement = {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  validity_mode: AnnouncementValidityMode;
  starts_at: string;
  ends_at: string | null;
  published_at: string;
  published_by_name?: string | null;
  status: "LIVE" | "ENDED";
  cta?: AnnouncementCTA;
  read_at?: string | null;
};

export type AnnouncementPopupClaim = {
  available: boolean;
  claim_id?: string;
  slot?: number;
  announcement?: RecipientAnnouncement;
};
